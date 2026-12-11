// Background jobs in the one long-running Node server (started from instrumentation.ts):
// - the daily LINE summary of tomorrow's departures for the team
// - the reminder email to paid customers a few days before they travel (with the guest-form link)
// Every 10 minutes it checks what is due; markers in the database stop anything being sent twice,
// even across restarts.
import config from '@payload-config'
import { getPayload, type BasePayload } from 'payload'

import { dayStart, shopDay } from '@/lib/dates'
import { emailCustomer, lineTeam, siteUrl } from '@/lib/notify'
import type { Booking, Customer, Departure } from '@/payload-types'

const EVERY = 10 * 60_000
const g = globalThis as unknown as { __dpJobs?: ReturnType<typeof setInterval> }

export function startJobs() {
  if (g.__dpJobs || process.env.DP_JOBS === 'off') return
  g.__dpJobs = setInterval(() => void tick(), EVERY)
  setTimeout(() => void tick(), 30_000)
}

const shopHour = () =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Bangkok',
      hour: '2-digit',
      hour12: false,
    }).format(new Date()),
  )

const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

async function tick() {
  try {
    const payload = await getPayload({ config })
    const s = await payload.findGlobal({ slug: 'booking-settings', depth: 0, overrideAccess: true })
    const today = shopDay(new Date())
    const hour = shopHour()
    if (
      s.dailySummary !== false &&
      hour >= (s.dailySummaryHour ?? 18) &&
      s.lastSummaryDay !== today
    ) {
      // Mark first so a slow LINE call never sends it twice
      await payload.updateGlobal({
        slug: 'booking-settings',
        data: { lastSummaryDay: today },
        overrideAccess: true,
        context: { skipAudit: true },
      })
      await sendDailySummary(payload, addDays(today, 1))
    }
    if ((s.reminderDays ?? 3) > 0 && hour >= 9 && hour < 21)
      await sendReminders(payload, s.reminderDays ?? 3)
  } catch (err) {
    console.error('Background job failed', err)
  }
}

type Row = { dep: Departure; bookings: Booking[] }

async function departuresOn(payload: BasePayload, ymd: string): Promise<Row[]> {
  const from = dayStart(ymd)
  const to = dayStart(addDays(ymd, 1))
  const deps = await payload.find({
    collection: 'departures',
    where: { and: [{ startDate: { greater_than_equal: from } }, { startDate: { less_than: to } }] },
    sort: 'startDate',
    pagination: false,
    depth: 1,
    locale: 'th',
    overrideAccess: true,
  })
  const rows: Row[] = []
  for (const dep of deps.docs) {
    const b = await payload.find({
      collection: 'bookings',
      where: {
        and: [{ departure: { equals: dep.id } }, { status: { in: ['paid', 'completed'] } }],
      },
      pagination: false,
      depth: 1,
      overrideAccess: true,
    })
    rows.push({ dep, bookings: b.docs })
  }
  return rows
}

// The team's list for one day: departures, guests, sizes, rental gear and health flags
export async function buildDailySummary(payload: BasePayload, ymd: string) {
  const rows = await departuresOn(payload, ymd)
  if (!rows.length) return `📋 สรุปวันที่ ${ymd}\nไม่มีรอบออกเดินทาง`
  const out = [`📋 สรุปรายชื่อ วันที่ ${ymd}`]
  for (const { dep, bookings } of rows) {
    const pax = bookings.reduce((n, b) => n + (b.participants?.length ?? 0), 0)
    out.push(
      '',
      `🚤 ${dep.title ?? ''}${typeof dep.boat === 'object' && dep.boat ? ` · ${dep.boat.name}` : ''} (${pax}/${dep.capacity ?? '-'} คน)`,
    )
    for (const b of bookings) {
      const c = typeof b.customer === 'object' ? (b.customer as Customer) : null
      out.push(
        `• ${b.code} ${c?.name ?? ''} ${c?.phone ?? ''}${b.guestFormAt ? '' : ' ⚠️ยังไม่กรอกข้อมูล'}`,
      )
      for (const p of b.participants ?? []) {
        const bits = [
          p.certLevel?.toUpperCase(),
          p.suitSize && `ชุด ${p.suitSize}`,
          p.shoeSize && `ฟิน ${p.shoeSize}`,
        ]
          .filter(Boolean)
          .join(' ')
        out.push(
          `   - ${p.name}${bits ? ` (${bits})` : ''}${p.healthOk === false && b.guestFormAt ? ' 🩺ต้องดูสุขภาพ' : ''}`,
        )
      }
      for (const r of b.rentalLines ?? []) {
        const it = typeof r.item === 'object' ? r.item : null
        out.push(`   🎒 เช่า ${it?.name ?? 'อุปกรณ์'}${r.size ? ` ${r.size}` : ''} × ${r.qty ?? 1}`)
      }
    }
  }
  return out.join('\n')
}

export async function sendDailySummary(payload: BasePayload, ymd: string) {
  return lineTeam(payload, await buildDailySummary(payload, ymd))
}

async function sendReminders(payload: BasePayload, days: number) {
  const target = addDays(shopDay(new Date()), days)
  const rows = await departuresOn(payload, target)
  const url = siteUrl()
  for (const { dep, bookings } of rows) {
    for (const b of bookings) {
      if (b.reminderSentAt) continue
      const c = typeof b.customer === 'object' ? (b.customer as Customer) : null
      const th = !(c?.notes ?? '').includes('(EN)')
      const lang = th ? 'th' : 'en'
      const link = `${url}/${lang}/pay/${encodeURIComponent(b.code ?? '')}/guests?t=${encodeURIComponent(b.payToken ?? '')}`
      // Marked even without an email address, so staff can see who still needs a call
      await emailCustomer(
        payload,
        c?.email,
        th
          ? `อีก ${days} วันเดินทาง: ${dep.title ?? ''}`
          : `${days} days to go: ${dep.title ?? ''}`,
        th
          ? `สวัสดีคุณ ${c?.name ?? ''}\n\nอีก ${days} วันจะถึงวันเดินทาง ${dep.title ?? ''} (${target}) แล้ว\nรหัสการจอง ${b.code}\n\n${b.guestFormAt ? 'ได้รับข้อมูลผู้เดินทางแล้ว ขอบคุณครับ' : `กรุณากรอกข้อมูลผู้เดินทาง (สุขภาพ ไซซ์ บัตรดำน้ำ) ที่ลิงก์นี้\n${link}`}\n\nมีคำถามทักมาทาง LINE ได้เลย\nDive Potato`
          : `Hi ${c?.name ?? ''}\n\nYour trip ${dep.title ?? ''} (${target}) is ${days} days away.\nBooking ${b.code}\n\n${b.guestFormAt ? 'We have your guest details, thank you.' : `Please fill in the guest details (health, sizes, certification) here:\n${link}`}\n\nQuestions? Message us on LINE.\nDive Potato`,
      )
      await payload.update({
        collection: 'bookings',
        id: b.id,
        data: { reminderSentAt: new Date().toISOString() },
        overrideAccess: true,
        context: { skipAudit: true },
      })
    }
  }
}
