import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { isLocale } from '@/i18n/config'
import {
  departuresOnBoat,
  firstImage,
  getBoat,
  getSite,
  listCourses,
  listDepartures,
  listRentals,
  listTrips,
  mediaOf,
} from '@/lib/content'
import type { Media } from '@/payload-types'
import { bookingContact } from '@/site/booking'
import { boatSpecs } from '@/site/components/BoatCard'
import type { BookCtx } from '@/site/components/cards'
import { Schedule } from '@/site/components/Schedule'
import { getDict } from '@/site/i18n'
import { absUrl, jsonLd, pageMeta } from '@/site/seo'

type Props = { params: Promise<{ locale: string; slug: string }> }

// Rendered on first request, then cached like the other pages (see the locale layout)
export function generateStaticParams() {
  return [] as { locale: string; slug: string }[]
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale)) return {}
  const boat = await getBoat(locale, slug)
  if (!boat) return {}
  return pageMeta({
    locale,
    path: `/boats/${boat.slug}`,
    title: boat.name,
    description: boat.summary,
    image: firstImage(boat.gallery),
  })
}

const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)

export default async function BoatPage({ params }: Props) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  const [boat, site, all, trips, courses] = await Promise.all([
    getBoat(locale, slug),
    getSite(locale),
    listDepartures('all'),
    listTrips(locale),
    listCourses(locale),
  ])
  if (!boat) notFound()
  const t = getDict(locale)
  const ctx: BookCtx = {
    locale,
    contact: bookingContact(site),
    departures: all,
    rentals: await listRentals(locale),
  }
  const tripById = new Map(trips.map((x) => [x.id, x]))
  const courseById = new Map(courses.map((x) => [x.id, x]))
  const idOf = (v: unknown) =>
    v && typeof v === 'object' ? (v as { id: number }).id : (v as number | null)
  // Only departures of published trips/courses can be booked here
  const rows = departuresOnBoat(all, boat.id).flatMap((dep) => {
    const trip = dep.kind === 'trip' ? tripById.get(idOf(dep.trip) ?? -1) : undefined
    const course = dep.kind === 'course' ? courseById.get(idOf(dep.course) ?? -1) : undefined
    return trip || course ? [{ dep, trip, course }] : []
  })
  const gallery = (boat.gallery ?? []).map(mediaOf).filter((m): m is Media => Boolean(m?.url))
  const hero = gallery[0]
  const plan = mediaOf(boat.cabinPlan)
  const facilities = boat.facilities ?? []
  const specs = boatSpecs(locale, boat)
  const lineUrl = ctx.contact.lineUrl
  const resort = boat.type === 'resort'

  const ld = {
    '@context': 'https://schema.org',
    '@type': resort ? 'Resort' : 'Product',
    name: boat.name,
    description: boat.summary || undefined,
    image: gallery.map((m) => absUrl(m.url!)),
    url: absUrl(`/${locale}/boats/${boat.slug}`),
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <section className="hero phero short">
        <div className="bgp">
          {hero && (
            <Image
              src={hero.url!}
              alt={hero.alt ?? ''}
              fill
              priority
              sizes="100vw"
              style={{ objectFit: 'cover' }}
            />
          )}
        </div>
        <div className="scr" />
        <div className="stx">
          <ol className="crumbs">
            <li>
              <Link href={`/${locale}`}>{t.common.home}</Link>
            </li>
            <li>
              <Link href={`/${locale}/boats`}>{t.nav.boats}</Link>
            </li>
          </ol>
          <h1 className="ttl dsp">{boat.name}</h1>
          {boat.summary && <p className="sub">{boat.summary}</p>}
        </div>
      </section>

      <div className="w">
        <dl className="facts" style={{ '--n': 4 } as React.CSSProperties}>
          <div>
            <dt>{t.boats.location}</dt>
            <dd>{boat.location || t.boats.type[boat.type]}</dd>
          </div>
          <div>
            <dt>{t.boats.size}</dt>
            <dd>{boat.length || '–'}</dd>
          </div>
          <div>
            <dt>{t.boats.cabins}</dt>
            <dd className="num">{boat.cabins ?? '–'}</dd>
          </div>
          <div>
            <dt>{t.boats.guests}</dt>
            <dd className="num">{boat.guests ?? '–'}</dd>
          </div>
        </dl>
      </div>

      <section className="sec tight">
        <div className="w dl">
          <div>
            {boat.description && (
              <div className="block">
                {paragraphs(boat.description).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            )}

            {facilities.length > 0 && (
              <div className="block">
                <h2>{t.boats.facilities}</h2>
                <ul className="ck" style={{ marginTop: 16 }}>
                  {facilities.map((f) => (
                    <li key={f.id}>{f.text}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="block" id="schedule">
              <h2>{t.boats.schedule}</h2>
              <p className="lede">{t.boats.scheduleLede}</p>
              {rows.length > 0 ? (
                <Schedule ctx={ctx} rows={rows} wide />
              ) : (
                <div className="sch-empty">
                  <span>{t.boats.noDepartures}</span>
                  {lineUrl && (
                    <a
                      className="pill y sm"
                      href={lineUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t.common.askLine}
                    </a>
                  )}
                </div>
              )}
            </div>

            {plan && (
              <div className="block">
                <h2>{t.boats.plan}</h2>
                <figure className="bplan" style={{ marginTop: 20 }}>
                  <Image
                    src={plan.url!}
                    alt={plan.alt || t.boats.plan}
                    width={plan.width ?? 1600}
                    height={plan.height ?? 1000}
                    sizes="(max-width: 900px) 100vw, 760px"
                    style={{ width: '100%', height: 'auto' }}
                  />
                </figure>
              </div>
            )}

            {gallery.length > 1 && (
              <div className="block">
                <h2>{t.trips.gallery}</h2>
                <div className="gl2" style={{ marginTop: 20 }}>
                  {gallery.map((m) => (
                    <figure key={m.id}>
                      <Image
                        src={m.url!}
                        alt={m.alt ?? ''}
                        fill
                        sizes="(max-width: 700px) 50vw, 260px"
                        style={{ objectFit: 'cover' }}
                      />
                    </figure>
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside>
            <div className="box">
              <div className="pr">
                <span className="fr">{t.boats.type[boat.type]}</span>
                <b>{boat.name}</b>
              </div>
              {specs.length > 0 && <p className="sub">{specs.join(' · ')}</p>}
              {rows.length > 0 && (
                <a className="pill y" href="#schedule">
                  {t.boats.schedule}
                </a>
              )}
              {lineUrl && (
                <div className="alt">
                  <a className="pill o" href={lineUrl} target="_blank" rel="noopener noreferrer">
                    {t.common.askLine}
                  </a>
                </div>
              )}
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}
