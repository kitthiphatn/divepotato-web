import { randomBytes } from 'node:crypto'

import { applyDiscount } from '../lib/discounts'
import { shopDay } from '../lib/dates'
import { emailCustomer, lineTeam, siteUrl } from '../lib/notify'

import type {
  BasePayload,
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  PayloadRequest,
} from 'payload'

// Statuses that take a seat for good; `hold` only reserves one until it expires, and
// `pending_review` (a transfer slip waiting for staff) holds it until staff approve or reject
export const SEAT_STATUSES = ['paid', 'completed'] as const

type Rel = number | { id: number } | null | undefined
export const relId = (v: Rel): number | null =>
  v && typeof v === 'object' ? v.id : typeof v === 'number' ? v : null

const countOf = (v: unknown) => (Array.isArray(v) ? v.length : 0)

// DP-YYMM-NNNN, numbered per month
async function nextCode(req: PayloadRequest) {
  const now = new Date()
  const prefix = `DP-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}-`
  const last = await req.payload.find({
    collection: 'bookings',
    where: { code: { like: prefix } },
    sort: '-code',
    limit: 1,
    depth: 0,
    req,
    overrideAccess: true,
  })
  const n = last.docs[0] ? Number(last.docs[0].code?.slice(prefix.length)) || 0 : 0
  return `${prefix}${String(n + 1).padStart(4, '0')}`
}

// Code, pay-link token, money, hold expiry and timeline. Totals always come from the departure's trip/course
// price × participants; customers always pay the full total.
export const prepareBooking: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  const next = { ...data }
  const settings = await req.payload.findGlobal({
    slug: 'booking-settings',
    req,
    overrideAccess: true,
    depth: 0,
  })

  if (operation === 'create' && !next.code) next.code = await nextCode(req)
  // Unguessable part of the customer's pay link
  if (operation === 'create' && !next.payToken)
    next.payToken = randomBytes(18).toString('base64url')

  const departureId = relId(next.departure ?? originalDoc?.departure)
  const participants = next.participants ?? originalDoc?.participants
  if (departureId) {
    const departure = await req.payload.findByID({
      collection: 'departures',
      id: departureId,
      depth: 1,
      draft: true,
      req,
      overrideAccess: true,
    })
    const offering = departure.kind === 'course' ? departure.course : departure.trip
    const price = offering && typeof offering === 'object' ? (offering.price ?? 0) : 0
    const base = price * countOf(participants)

    // Rental gear: price per day × days × quantity, priced from the rental list
    const days = Math.max(
      1,
      Math.round(
        (Date.parse(`${shopDay(departure.endDate || departure.startDate)}T00:00:00Z`) -
          Date.parse(`${shopDay(departure.startDate)}T00:00:00Z`)) /
          864e5,
      ) + 1,
    )
    const lines = (next.rentalLines ?? originalDoc?.rentalLines ?? []) as {
      item: Rel
      qty?: number | null
      size?: string | null
      lineTotal?: number | null
    }[]
    const itemIds = [...new Set(lines.map((l) => relId(l.item)).filter((x): x is number => !!x))]
    const items = itemIds.length
      ? await req.payload.find({
          collection: 'rental-items',
          where: { id: { in: itemIds } },
          pagination: false,
          depth: 0,
          req,
          overrideAccess: true,
        })
      : { docs: [] }
    const perDay = new Map(items.docs.map((i) => [i.id, i.pricePerDay ?? 0]))
    next.rentalLines = lines.map((l) => {
      const qty = Math.max(1, Math.floor(l.qty ?? 1))
      return { ...l, qty, lineTotal: (perDay.get(relId(l.item) ?? 0) ?? 0) * days * qty }
    })
    next.rentalTotal = next.rentalLines.reduce(
      (s: number, l: { lineTotal: number }) => s + l.lineTotal,
      0,
    )

    // Discount code: priced when the code is set or changed, kept (capped) afterwards so a code
    // that ends later doesn't change a booking already made
    // The code takes money off the trip/course price, not the rental gear
    const sub = base
    const code = next.discountCode ?? originalDoc?.discountCode
    if (!code) next.discount = 0
    else if (operation === 'create' || code !== originalDoc?.discountCode) {
      const d = await applyDiscount(req.payload, code, 'bookings', sub, true)
      next.discount = d.ok ? d.amount : 0
      if (!d.ok) next.discountCode = null
    } else next.discount = Math.min(originalDoc?.discount ?? 0, sub)
    next.total = base + next.rentalTotal - (next.discount ?? 0)
  }

  const status = next.status ?? originalDoc?.status
  if (status !== 'hold' && status !== 'expired') {
    // Only a held seat has an expiry
    next.holdExpiresAt = null
  } else if (status === 'hold' && !(next.holdExpiresAt ?? originalDoc?.holdExpiresAt)) {
    next.holdExpiresAt = new Date(Date.now() + (settings.holdMinutes ?? 15) * 60_000).toISOString()
  }

  // Record status changes on the booking's own timeline
  const timeline = Array.isArray(next.timeline)
    ? [...next.timeline]
    : [...(originalDoc?.timeline ?? [])]
  const at = new Date().toISOString()
  const by = req.user?.id ?? null
  if (operation === 'create' && timeline.length === 0) {
    timeline.push({ at, event: `created (${status})`, by })
  } else if (
    operation === 'update' &&
    originalDoc?.status &&
    next.status &&
    next.status !== originalDoc.status
  ) {
    timeline.push({ at, event: `status: ${originalDoc.status} → ${next.status}`, by })
  }
  next.timeline = timeline

  return next
}

// Seats taken (booked) and reserved (held) on a departure, counted from its bookings
export async function countSeats(payload: BasePayload, departureId: number, req?: PayloadRequest) {
  const { docs } = await payload.find({
    collection: 'bookings',
    where: { departure: { equals: departureId } },
    pagination: false,
    depth: 0,
    req,
    overrideAccess: true,
  })
  const now = Date.now()
  let booked = 0
  let held = 0
  for (const b of docs) {
    const n = countOf(b.participants)
    if ((SEAT_STATUSES as readonly string[]).includes(b.status)) booked += n
    else if (b.status === 'pending_review') held += n
    else if (b.status === 'hold' && (!b.holdExpiresAt || new Date(b.holdExpiresAt).getTime() > now))
      held += n
  }
  return { booked, held }
}

// Recount seats on a departure from its bookings (recounting avoids drift from missed updates)
export async function syncDepartureSeats(req: PayloadRequest, departureId: number) {
  const { booked, held } = await countSeats(req.payload, departureId, req)
  const before = await req.payload
    .findByID({ collection: 'departures', id: departureId, depth: 0, req, overrideAccess: true })
    .catch(() => null)
  // `context` is merged into the shared request context, so restore the flag afterwards;
  // otherwise the booking's own audit entry (written after this hook) would be skipped too
  const previous = req.context.skipAudit
  try {
    await req.payload.update({
      collection: 'departures',
      id: departureId,
      data: { seatsBooked: booked, seatsHeld: held },
      req,
      overrideAccess: true,
      context: { skipAudit: true },
    })
  } finally {
    req.context.skipAudit = previous
  }
  // A full departure just got seats back: tell the team and the waitlist
  if (before && before.status === 'open') {
    const cap = before.capacity ?? 0
    const wasLeft = cap - (before.seatsBooked ?? 0) - (before.seatsHeld ?? 0)
    const nowLeft = cap - booked - held
    if (wasLeft <= 0 && nowLeft > 0) void notifyWaitlist(req.payload, before, nowLeft)
  }
}

// Runs after the seat update, outside the request's transaction, so a slow LINE call never holds
// up the booking
async function notifyWaitlist(
  payload: BasePayload,
  dep: { id: number; title?: string | null; startDate: string },
  left: number,
) {
  try {
    const { docs } = await payload.find({
      collection: 'waitlist',
      where: { and: [{ departure: { equals: dep.id } }, { status: { equals: 'waiting' } }] },
      sort: 'createdAt',
      limit: 50,
      depth: 0,
      overrideAccess: true,
    })
    if (!docs.length) return
    const day = shopDay(dep.startDate)
    const list = docs
      .map(
        (w, i) =>
          `${i + 1}. ${w.name} (${w.pax ?? 1} คน) ${w.phone}${w.lineId ? ` LINE ${w.lineId}` : ''}`,
      )
      .join('\n')
    await lineTeam(
      payload,
      `🔔 มีที่ว่าง ${left} ที่: ${dep.title ?? ''} ${day}\nรายชื่อรอคิว ${docs.length} คน\n${list}`,
    )
    const url = siteUrl()
    for (const w of docs) {
      const th = w.locale !== 'en'
      const sent = await emailCustomer(
        payload,
        w.email,
        th
          ? `มีที่ว่างแล้ว: ${dep.title ?? ''} ${day}`
          : `A seat opened: ${dep.title ?? ''} ${day}`,
        th
          ? `สวัสดีคุณ ${w.name}\n\nรอบ ${dep.title ?? ''} วันที่ ${day} ที่คุณลงชื่อรอคิวไว้ มีที่ว่างแล้ว ${left} ที่\nจองได้ที่ ${url}/th หรือทักทีมงานทาง LINE\n\nDive Potato`
          : `Hi ${w.name}\n\nA seat opened on ${dep.title ?? ''} (${day}), which you joined the waitlist for. ${left} seat(s) left.\nBook at ${url}/en or message us on LINE.\n\nDive Potato`,
      )
      await payload.update({
        collection: 'waitlist',
        id: w.id,
        data: { status: 'notified', notifiedAt: new Date().toISOString() },
        overrideAccess: true,
        context: { skipAudit: true, emailed: sent },
      })
    }
  } catch (err) {
    payload.logger.warn(`Waitlist notice failed: ${String(err)}`)
  }
}

export const syncSeatsAfterChange: CollectionAfterChangeHook = async ({
  doc,
  operation,
  previousDoc,
  req,
}) => {
  const now = relId(doc.departure)
  const before = relId(previousDoc?.departure)
  const changed =
    operation === 'create' ||
    doc.status !== previousDoc?.status ||
    countOf(doc.participants) !== countOf(previousDoc?.participants) ||
    now !== before
  if (!changed) return doc
  for (const id of new Set([now, before])) if (id) await syncDepartureSeats(req, id)
  return doc
}

export const syncSeatsAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  const id = relId(doc.departure)
  if (id) await syncDepartureSeats(req, id)
  return doc
}

// Counting a departure's free seats and creating the booking happen one at a time per departure
// (the site runs as a single Node process), so a rush of bookings can't sell the same seat twice.
// Other departures are not held up.
const g = globalThis as unknown as { __seatLocks?: Map<number, Promise<unknown>> }
export async function withSeatLock<T>(departureId: number, fn: () => Promise<T>): Promise<T> {
  const locks = (g.__seatLocks ??= new Map())
  const run = (locks.get(departureId) ?? Promise.resolve()).catch(() => null).then(fn)
  const tail = run.catch(() => null)
  locks.set(departureId, tail)
  void tail.then(() => locks.get(departureId) === tail && locks.delete(departureId))
  return run
}

// Mark `hold` bookings whose hold has run out as `expired`; the seat hook then gives their seats
// back. There is no background job: this runs when a booking is requested, when a pay page
// loads and when staff open the bookings list. Optionally limited to one departure.
export async function expireStaleHolds(payload: BasePayload, departureId?: number) {
  const { docs } = await payload.find({
    collection: 'bookings',
    where: {
      and: [
        { status: { equals: 'hold' } },
        { holdExpiresAt: { less_than: new Date().toISOString() } },
        ...(departureId ? [{ departure: { equals: departureId } }] : []),
      ],
    },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  for (const b of docs) {
    try {
      await payload.update({
        collection: 'bookings',
        id: b.id,
        data: { status: 'expired' },
        overrideAccess: true,
      })
    } catch (err) {
      payload.logger.error({ err }, `Could not expire hold ${b.code}`)
    }
  }
  return docs.length
}
