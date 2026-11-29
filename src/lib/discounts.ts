import type { BasePayload } from 'payload'

export type DiscountScope = 'bookings' | 'shop'
export type DiscountResult =
  | { ok: true; code: string; amount: number; label: string }
  | { ok: false; reason: 'unknown' | 'expired' | 'scope' | 'min' | 'used'; min?: number }

export const cleanCode = (v: unknown) =>
  typeof v === 'string' ? v.trim().toUpperCase().replace(/\s+/g, '').slice(0, 30) : ''

// Bookings and orders that count as a use of a code: everything except expired or cancelled ones
async function usesOf(payload: BasePayload, code: string) {
  const [b, o] = await Promise.all([
    payload.count({
      collection: 'bookings',
      where: {
        and: [{ discountCode: { equals: code } }, { status: { not_in: ['expired', 'cancelled'] } }],
      },
      overrideAccess: true,
    }),
    payload.count({
      collection: 'orders',
      where: {
        and: [{ discountCode: { equals: code } }, { status: { not_in: ['expired', 'cancelled'] } }],
      },
      overrideAccess: true,
    }),
  ])
  return b.totalDocs + o.totalDocs
}

// Checks a code against a subtotal and returns the baht off (never more than the subtotal).
// `ignoreUse` skips the max-uses check when re-pricing a booking that already carries the code.
export async function applyDiscount(
  payload: BasePayload,
  raw: unknown,
  scope: DiscountScope,
  subtotal: number,
  ignoreUse = false,
): Promise<DiscountResult> {
  const code = cleanCode(raw)
  if (!code) return { ok: false, reason: 'unknown' }
  const { docs } = await payload.find({
    collection: 'discount-codes',
    where: { code: { equals: code } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const d = docs[0]
  if (!d || !d.active) return { ok: false, reason: 'unknown' }
  const now = Date.now()
  if (
    (d.startsAt && new Date(d.startsAt).getTime() > now) ||
    (d.endsAt && new Date(d.endsAt).getTime() < now)
  )
    return { ok: false, reason: 'expired' }
  if (d.appliesTo !== 'all' && d.appliesTo !== scope) return { ok: false, reason: 'scope' }
  if (d.minSpend && subtotal < d.minSpend) return { ok: false, reason: 'min', min: d.minSpend }
  if (!ignoreUse && d.maxUses && (await usesOf(payload, code)) >= d.maxUses)
    return { ok: false, reason: 'used' }
  const off = d.kind === 'percent' ? Math.round((subtotal * Math.min(100, d.value)) / 100) : d.value
  return {
    ok: true,
    code,
    amount: Math.max(0, Math.min(subtotal, Math.round(off))),
    label: d.label ?? '',
  }
}
