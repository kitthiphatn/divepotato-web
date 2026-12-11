import config from '@payload-config'
import { getPayload } from 'payload'

import type { Locale } from '@/i18n/config'
import { getSite, mediaOf } from '@/lib/content'
import { bookingFromLink } from '@/lib/payments/link'
import type { Course, Customer, Departure, Payment, RentalItem, Trip } from '@/payload-types'

// The booking voucher and receipt (/pay/<code>/voucher, /pay/<code>/receipt): only for whoever holds
// the pay link, and only once the booking is paid. Everything the two documents print, loaded once.
export async function loadBookingDoc(locale: Locale, code: string, token: string) {
  const payload = await getPayload({ config })
  const found = await bookingFromLink(payload, code, token)
  if (!found) return null
  const [b, payments, site] = await Promise.all([
    payload.findByID({ collection: 'bookings', id: found.id, depth: 2, locale, overrideAccess: true }),
    payload.find({
      collection: 'payments',
      where: { booking: { equals: found.id } },
      sort: '-createdAt',
      pagination: false,
      depth: 0,
      overrideAccess: true,
    }),
    getSite(locale),
  ])
  if (!['paid', 'completed'].includes(b.status)) return null

  const dep = typeof b.departure === 'object' ? (b.departure as Departure) : null
  const rel = dep ? (dep.kind === 'course' ? dep.course : dep.trip) : null
  const offering = rel && typeof rel === 'object' ? (rel as Trip | Course) : null
  const customer = typeof b.customer === 'object' ? (b.customer as Customer) : null
  const ok = payments.docs.filter((x) => x.status === 'succeeded')
  const paid = ok.reduce((s, x) => s + (x.kind === 'refund' ? -x.amount : x.amount), 0)
  const payment: Payment | null = ok.find((x) => x.kind !== 'refund') ?? null

  const pax = b.participants?.length ?? 0
  const rentals = (b.rentalLines ?? []).map((l) => ({
    name: typeof l.item === 'object' ? ((l.item as RentalItem).name ?? '') : '',
    size: l.size ?? '',
    qty: l.qty ?? 1,
    total: l.lineTotal ?? 0,
  }))
  const rentalTotal = b.rentalTotal ?? 0
  const discount = b.discount ?? 0
  // The seat price is what is left of the total once rentals and the discount are taken out
  const tripTotal = Math.max(0, (b.total ?? 0) - rentalTotal + discount)

  const s = site?.settings
  return {
    b,
    dep,
    offering,
    customer,
    payment,
    paid,
    pax,
    rentals,
    rentalTotal,
    discount,
    tripTotal,
    cancellation: site?.cancellationPolicy ?? null,
    shop: {
      name: s?.siteName || 'Dive Potato',
      logo: mediaOf(s?.logo)?.url ?? '/site/logo.webp',
      address: s?.contact?.address ?? '',
      phone: s?.contact?.phone ?? '',
      email: s?.contact?.email ?? '',
      lineId: s?.contact?.lineId ?? '',
    },
  }
}

export type BookingDoc = NonNullable<Awaited<ReturnType<typeof loadBookingDoc>>>

// 7400 -> "7,400.00"
export const amount = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
