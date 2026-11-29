import config from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { isLocale } from '@/i18n/config'
import { bookingFromLink } from '@/lib/payments/link'
import type { Course, Departure, Trip } from '@/payload-types'
import { GuestForm } from '@/site/components/GuestForm'
import { dateRange } from '@/site/format'
import { getDict } from '@/site/i18n'

type Props = {
  params: Promise<{ locale: string; code: string }>
  searchParams: Promise<Record<string, string | undefined>>
}

export const metadata: Metadata = { robots: { index: false, follow: false } }

// /<locale>/pay/<code>/guests?t=<token>: guest details and health check before the trip
export default async function GuestsPage({ params, searchParams }: Props) {
  const { locale, code: raw } = await params
  if (!isLocale(locale)) notFound()
  const code = decodeURIComponent(raw)
  const token = (await searchParams).t ?? ''
  const payload = await getPayload({ config })
  const found = await bookingFromLink(payload, code, token)
  if (!found) notFound()
  const b = await payload.findByID({
    collection: 'bookings',
    id: found.id,
    depth: 2,
    locale,
    overrideAccess: true,
  })
  const g = getDict(locale).guests
  const dep = typeof b.departure === 'object' ? (b.departure as Departure) : null
  const rel = dep ? (dep.kind === 'course' ? dep.course : dep.trip) : null
  const offering = rel && typeof rel === 'object' ? (rel as Trip | Course) : null
  const open = ['paid', 'completed', 'pending_review'].includes(b.status)

  return (
    <section className="sec payp">
      <div className="w gwrap">
        <div className="payh">
          <span className="eb">{g.eb}</span>
          <h1 className="dsp">{offering?.title ?? b.code}</h1>
          <p className="muted">
            {b.code}
            {dep ? ` · ${dateRange(locale, dep.startDate, dep.endDate)}` : ''}
          </p>
          <p className="gintro">{g.intro}</p>
        </div>
        {open ? (
          <GuestForm
            locale={locale}
            code={code}
            token={token}
            doneBefore={!!b.guestFormAt}
            seed={(b.participants ?? []).map((p) => ({
              name: p.name,
              certLevel: p.certLevel ?? null,
              certNo: p.certNo ?? null,
              suitSize: p.suitSize ?? null,
              shoeSize: p.shoeSize ?? null,
            }))}
          />
        ) : (
          <div className="paydone off">
            <p>{g.errClosed}</p>
          </div>
        )}
      </div>
    </section>
  )
}
