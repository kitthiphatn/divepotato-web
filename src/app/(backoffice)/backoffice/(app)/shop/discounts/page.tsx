import type { Metadata } from 'next'

import { ymd } from '@/backoffice/format'
import { shopTabs } from '@/backoffice/shop'
import { requireUser } from '@/backoffice/server'
import { DiscountsManager, type DiscountRow } from '@/backoffice/ui/Discounts'
import { SubTabs } from '@/backoffice/ui/fields'

export const metadata: Metadata = { title: 'โค้ดส่วนลด · Discount codes' }

// /backoffice/shop/discounts: promo codes for bookings and shop orders
export default async function DiscountsPage() {
  const s = await requireUser('products')
  const { L } = s
  const { docs } = await s.payload.find({
    collection: 'discount-codes',
    sort: '-createdAt',
    pagination: false,
    depth: 0,
    ...s.as,
  })
  // Uses: bookings and orders carrying the code, except expired or cancelled ones
  const codes = docs.map((d) => d.code)
  const live = { status: { not_in: ['expired', 'cancelled'] } }
  const [b, o] = codes.length
    ? await Promise.all([
        s.payload.find({
          collection: 'bookings',
          where: { and: [{ discountCode: { in: codes } }, live] },
          pagination: false,
          depth: 0,
          select: { discountCode: true },
          overrideAccess: true,
        }),
        s.payload.find({
          collection: 'orders',
          where: { and: [{ discountCode: { in: codes } }, live] },
          pagination: false,
          depth: 0,
          select: { discountCode: true },
          overrideAccess: true,
        }),
      ])
    : [{ docs: [] }, { docs: [] }]
  const used = new Map<string, number>()
  for (const x of [...b.docs, ...o.docs])
    if (x.discountCode) used.set(x.discountCode, (used.get(x.discountCode) ?? 0) + 1)
  const items: DiscountRow[] = docs.map((d) => ({
    id: d.id,
    code: d.code,
    label: d.label ?? '',
    kind: d.kind,
    value: d.value,
    appliesTo: d.appliesTo,
    minSpend: d.minSpend ?? 0,
    maxUses: d.maxUses ?? 0,
    startsOn: d.startsAt ? ymd(d.startsAt) : '',
    endsOn: d.endsAt ? ymd(d.endsAt) : '',
    active: d.active !== false,
    used: used.get(d.code) ?? 0,
  }))
  return (
    <>
      <div className="ph">
        <div>
          <h1>{L('ร้านค้า', 'Shop')}</h1>
          <p className="lede">
            {L('โค้ดส่วนลดสำหรับการจองและร้านค้า', 'Discount codes for bookings and the shop')}
          </p>
        </div>
      </div>
      <SubTabs items={shopTabs(L, s, 'discounts')} />
      <DiscountsManager
        lang={s.lang}
        items={items}
        canDelete={s.can('delete')}
        today={ymd(new Date())}
      />
    </>
  )
}
