import Image from 'next/image'
import Link from 'next/link'

import type { Locale } from '@/i18n/config'
import { firstImage } from '@/lib/content'
import type { Boat } from '@/payload-types'
import { dateRange } from '@/site/format'
import { getDict } from '@/site/i18n'

// Short specs line: "28 m · 10 cabins · 20 guests"
export function boatSpecs(locale: Locale, boat: Boat) {
  const t = getDict(locale).boats
  return [
    boat.length,
    boat.cabins ? t.cabinsN(boat.cabins) : null,
    boat.guests ? t.guestsN(boat.guests) : null,
  ].filter(Boolean) as string[]
}

// A boat or resort on /boats and on trip pages: photo, type, name, home port and specs
export function BoatCard({
  locale,
  boat,
  next,
}: {
  locale: Locale
  boat: Boat
  // Next open departure on this boat, if any
  next?: { startDate: string; endDate?: string | null } | null
}) {
  const t = getDict(locale)
  const img = firstImage(boat.gallery)
  const href = `/${locale}/boats/${boat.slug}`
  const specs = boatSpecs(locale, boat)
  return (
    <article className="tc">
      <Link className="ph" href={href} tabIndex={-1}>
        {img && (
          <Image
            src={img.url!}
            alt={img.alt ?? ''}
            fill
            sizes="(max-width: 700px) 100vw, 400px"
            style={{ objectFit: 'cover' }}
          />
        )}
        <span className="bdg">{t.boats.type[boat.type]}</span>
      </Link>
      <div className="tb">
        {boat.location && <p className="pl">{boat.location}</p>}
        <h3>
          <Link href={href}>{boat.name}</Link>
        </h3>
        {boat.summary && <p className="dt">{boat.summary}</p>}
        {specs.length > 0 && <p className="rt">{specs.join(' · ')}</p>}
        {next && (
          <p className="rt">
            {t.trips.nextDate} {dateRange(locale, next.startDate, next.endDate)}
          </p>
        )}
      </div>
    </article>
  )
}
