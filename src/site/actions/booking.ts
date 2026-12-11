'use server'

import config from '@payload-config'
import { getPayload } from 'payload'

import { expireStaleHolds, withSeatLock } from '@/hooks/bookings'
import { isLocale, type Locale } from '@/i18n/config'
import { dayStart, shopDay } from '@/lib/dates'
import { applyDiscount, cleanCode, type DiscountResult } from '@/lib/discounts'
import { payPath } from '@/lib/payments/link'
import { clientIp, EMAIL, PHONE, rateLimiter, str } from '@/site/forms'
import { getDict } from '@/site/i18n'

export type BookingRequestState =
  | { ok: true; code: string | null; payUrl?: string }
  | { ok: false; error: string; field?: string }
  | null

// 20 requests per IP per 10 minutes: high enough for many phones behind one mobile-network IP
// on a busy booking day, low enough to stop a script
const limited = rateLimiter(20, 10 * 60_000)

const LINE_ID = /^@?[A-Za-z0-9._-]{2,40}$/

// Booking from a trip or course page. Records the customer and a booking on `hold`, which keeps
// its seats for the minutes set in Booking settings, and returns the pay link (/pay/<code>?t=…)
// where the customer pays the full amount by card, PromptPay QR or bank transfer. A hold nobody pays
// is marked expired the next time someone books, opens a pay page or staff open the bookings
// list, which gives the seats back.
export async function requestBooking(
  _prev: BookingRequestState,
  form: FormData,
): Promise<BookingRequestState> {
  const localeRaw = str(form.get('locale'), 4)
  const locale: Locale = isLocale(localeRaw) ? localeRaw : 'th'
  const e = getDict(locale).booking.errors

  // Honeypot: people never see this field; bots that fill it get a quiet "thank you"
  if (str(form.get('website'), 200)) return { ok: true, code: null }

  const name = str(form.get('name'), 100)
  const phone = str(form.get('phone'), 30)
  const email = str(form.get('email'), 120).toLowerCase()
  const lineId = str(form.get('lineId'), 50)
  const note =
    typeof form.get('note') === 'string' ? String(form.get('note')).trim().slice(0, 1000) : ''
  const pax = Number(form.get('pax'))
  const departureId = Number(form.get('departure'))
  const code = cleanCode(form.get('discount'))
  const rentals = parseRentals(form.get('rentals'))

  if (name.length < 2) return { ok: false, error: e.name, field: 'name' }
  if (!PHONE.test(phone)) return { ok: false, error: e.phone, field: 'phone' }
  if (email && !EMAIL.test(email)) return { ok: false, error: e.email, field: 'email' }
  if (lineId && !LINE_ID.test(lineId)) return { ok: false, error: e.line, field: 'lineId' }
  if (!Number.isInteger(pax) || pax < 1 || pax > 20)
    return { ok: false, error: e.pax, field: 'pax' }
  if (!Number.isInteger(departureId) || departureId < 1)
    return { ok: false, error: e.departure, field: 'departure' }

  // Counted once the form is valid, so a typo doesn't use up someone's tries
  if (limited(await clientIp())) return { ok: false, error: e.rate }

  try {
    const payload = await getPayload({ config })
    return await withSeatLock(departureId, async (): Promise<BookingRequestState> => {
      // Give back seats from holds that ran out before counting what's left
      await expireStaleHolds(payload, departureId)
      const dep = await payload
        .findByID({ collection: 'departures', id: departureId, depth: 0, overrideAccess: true })
        .catch(() => null)
      const today = dayStart(shopDay(new Date()))
      if (!dep || dep.status !== 'open' || new Date(dep.startDate).toISOString() < today)
        return { ok: false, error: e.departure, field: 'departure' }
      const left = Math.max(0, (dep.capacity ?? 0) - (dep.seatsBooked ?? 0) - (dep.seatsHeld ?? 0))
      if (pax > left) return { ok: false, error: e.seats(left), field: 'pax' }

      // Rental lines: only items offered online, never more units than people or stock
      const rentalLines: { item: number; qty: number; size?: string }[] = []
      if (rentals.length) {
        const items = await payload.find({
          collection: 'rental-items',
          where: { id: { in: [...new Set(rentals.map((r) => r.item))] } },
          pagination: false,
          depth: 0,
          overrideAccess: true,
        })
        const byId = new Map(items.docs.map((i) => [i.id, i]))
        const used = new Map<number, number>()
        for (const r of rentals) {
          const it = byId.get(r.item)
          if (!it || it.online === false) continue
          const sizes = (it.sizes ?? '')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
          const size = sizes.length ? (sizes.includes(r.size) ? r.size : sizes[0]) : undefined
          const room = Math.min(pax, it.stock ?? 0) - (used.get(it.id) ?? 0)
          const qty = Math.min(r.qty, room)
          if (qty < 1) continue
          used.set(it.id, (used.get(it.id) ?? 0) + qty)
          rentalLines.push({ item: it.id, qty, size })
        }
      }

      // The discount code is checked again here (uses, dates, minimum) before the booking is made
      let discountCode: string | undefined
      if (code) {
        const offeringId = dep.kind === 'course' ? dep.course : dep.trip
        const off = offeringId
          ? await payload
              .findByID({
                collection: dep.kind === 'course' ? 'courses' : 'trips',
                id: typeof offeringId === 'object' ? offeringId.id : offeringId,
                depth: 0,
                overrideAccess: true,
              })
              .catch(() => null)
          : null
        const sub = (off?.price ?? 0) * pax
        const d = await applyDiscount(payload, code, 'bookings', sub)
        if (!d.ok) return { ok: false, error: discountError(locale, d), field: 'discount' }
        discountCode = d.code
      }

      const customer = await payload.create({
        collection: 'customers',
        data: {
          name,
          phone,
          email: email || undefined,
          lineId: lineId || undefined,
          notes: `${locale === 'th' ? 'จองผ่านเว็บไซต์' : 'Website booking'} (${locale.toUpperCase()})${note ? `\n${note}` : ''}`,
        },
        overrideAccess: true,
      })
      const booking = await payload.create({
        collection: 'bookings',
        data: {
          status: 'hold',
          source: 'website',
          departure: dep.id,
          rentalLines,
          discountCode,
          customer: customer.id,
          // Names of the other guests and health forms come later, when the team confirms
          participants: Array.from({ length: pax }, (_, i) => ({
            name: i === 0 ? name : `${locale === 'th' ? 'ผู้เดินทาง' : 'Guest'} ${i + 1}`,
            healthOk: false,
          })),
          timeline: [
            {
              at: new Date().toISOString(),
              event: 'website booking (hold)',
              note:
                [lineId && `LINE ${lineId}`, note].filter(Boolean).join(' · ').slice(0, 500) ||
                undefined,
            },
          ],
        },
        overrideAccess: true,
      })
      return {
        ok: true,
        code: booking.code ?? null,
        payUrl:
          booking.code && booking.payToken
            ? payPath(locale, booking.code, booking.payToken)
            : undefined,
      }
    })
  } catch (err) {
    console.error('Booking request failed', err)
    return { ok: false, error: e.server }
  }
}

type RentalPick = { item: number; qty: number; size: string }

// The sheet sends its rental picks as JSON: [{ item, qty, size }]
function parseRentals(raw: FormDataEntryValue | null): RentalPick[] {
  if (typeof raw !== 'string' || !raw) return []
  try {
    const v = JSON.parse(raw.slice(0, 4000)) as unknown
    if (!Array.isArray(v)) return []
    return v.slice(0, 30).flatMap((r) => {
      const item = Number(r?.item)
      const qty = Math.floor(Number(r?.qty))
      const size = typeof r?.size === 'string' ? r.size.trim().slice(0, 20) : ''
      return Number.isInteger(item) && item > 0 && qty > 0
        ? [{ item, qty: Math.min(qty, 20), size }]
        : []
    })
  } catch {
    return []
  }
}

function discountError(locale: Locale, d: Extract<DiscountResult, { ok: false }>) {
  const e = getDict(locale).discount
  if (d.reason === 'min') return e.min(d.min ?? 0)
  return e[d.reason]
}

export type DiscountCheck =
  { ok: true; code: string; amount: number } | { ok: false; error: string }

// "ใช้โค้ด" in the booking sheet and checkout: how much the code takes off this subtotal
const checks = rateLimiter(30, 10 * 60_000)
export async function checkDiscountAction(
  localeRaw: string,
  raw: string,
  scope: 'bookings' | 'shop',
  subtotal: number,
): Promise<DiscountCheck> {
  const locale: Locale = isLocale(localeRaw) ? localeRaw : 'th'
  if (checks(await clientIp())) return { ok: false, error: getDict(locale).discount.rate }
  const payload = await getPayload({ config })
  const d = await applyDiscount(
    payload,
    raw,
    scope === 'shop' ? 'shop' : 'bookings',
    Math.max(0, Math.round(Number(subtotal) || 0)),
  )
  return d.ok
    ? { ok: true, code: d.code, amount: d.amount }
    : { ok: false, error: discountError(locale, d) }
}

export type WaitlistState = { ok: true } | { ok: false; error: string; field?: string } | null

const waitLimited = rateLimiter(10, 10 * 60_000)

// "แจ้งเตือนเมื่อมีที่ว่าง" on a full departure
export async function joinWaitlist(_prev: WaitlistState, form: FormData): Promise<WaitlistState> {
  const localeRaw = str(form.get('locale'), 4)
  const locale: Locale = isLocale(localeRaw) ? localeRaw : 'th'
  const e = getDict(locale).booking.errors
  if (str(form.get('website'), 200)) return { ok: true }
  const name = str(form.get('name'), 100)
  const phone = str(form.get('phone'), 30)
  const email = str(form.get('email'), 120).toLowerCase()
  const lineId = str(form.get('lineId'), 50)
  const pax = Number(form.get('pax'))
  const departureId = Number(form.get('departure'))
  if (name.length < 2) return { ok: false, error: e.name, field: 'name' }
  if (!PHONE.test(phone)) return { ok: false, error: e.phone, field: 'phone' }
  if (email && !EMAIL.test(email)) return { ok: false, error: e.email, field: 'email' }
  if (lineId && !LINE_ID.test(lineId)) return { ok: false, error: e.line, field: 'lineId' }
  if (!Number.isInteger(pax) || pax < 1 || pax > 20)
    return { ok: false, error: e.pax, field: 'pax' }
  if (!Number.isInteger(departureId) || departureId < 1) return { ok: false, error: e.departure }
  if (waitLimited(await clientIp())) return { ok: false, error: e.rate }
  try {
    const payload = await getPayload({ config })
    const dep = await payload
      .findByID({ collection: 'departures', id: departureId, depth: 0, overrideAccess: true })
      .catch(() => null)
    if (!dep || dep.status === 'closed') return { ok: false, error: e.departure }
    await payload.create({
      collection: 'waitlist',
      data: {
        departure: dep.id,
        name,
        phone,
        email: email || undefined,
        lineId: lineId || undefined,
        pax,
        locale,
      },
      overrideAccess: true,
    })
    return { ok: true }
  } catch (err) {
    console.error('Waitlist failed', err)
    return { ok: false, error: e.server }
  }
}
