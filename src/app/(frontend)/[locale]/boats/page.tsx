import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { isLocale } from '@/i18n/config'
import { departuresOnBoat, firstImage, getSite, listBoats, listDepartures } from '@/lib/content'
import { BoatCard } from '@/site/components/BoatCard'
import { PageIntro } from '@/site/components/PageIntro'
import { getDict } from '@/site/i18n'
import { pageMeta } from '@/site/seo'

// The type filter comes from the query string, so this list is rendered per request
export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const TYPES = ['boat', 'resort'] as const

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const t = getDict(locale)
  const [site, boats] = await Promise.all([getSite(locale), listBoats(locale)])
  return pageMeta({
    locale,
    path: '/boats',
    title: t.boats.title,
    description: t.boats.lede,
    image: boats.map((b) => firstImage(b.gallery)).find(Boolean) ?? site?.settings.hero?.background,
  })
}

export default async function BoatsPage({ params, searchParams }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const sp = await searchParams
  const t = getDict(locale)
  const [boats, departures] = await Promise.all([listBoats(locale), listDepartures('all')])
  const raw = Array.isArray(sp.type) ? sp.type[0] : sp.type
  const type = (TYPES as readonly string[]).includes(raw ?? '') ? raw! : ''
  // Only offer the filter when both kinds exist
  const kinds = TYPES.filter((k) => boats.some((b) => b.type === k))
  const shown = boats.filter((b) => !type || b.type === type)

  return (
    <>
      <PageIntro locale={locale} eb={t.boats.eb} title={t.boats.title} lede={t.boats.lede} />
      <section className="sec tight">
        <div className="w">
          {kinds.length > 1 && (
            <div className="flt">
              <nav className="chips c" aria-label={t.boats.title}>
                <Link
                  href={`/${locale}/boats`}
                  aria-current={!type ? 'true' : undefined}
                  scroll={false}
                >
                  {t.common.all}
                </Link>
                {kinds.map((k) => (
                  <Link
                    key={k}
                    href={`/${locale}/boats?type=${k}`}
                    aria-current={type === k ? 'true' : undefined}
                    scroll={false}
                  >
                    {t.boats.type[k]}
                  </Link>
                ))}
              </nav>
            </div>
          )}
          {shown.length > 0 ? (
            <div className="tg">
              {shown.map((b) => (
                <BoatCard
                  key={b.id}
                  locale={locale}
                  boat={b}
                  next={departuresOnBoat(departures, b.id)[0]}
                />
              ))}
            </div>
          ) : (
            <p className="empty">{t.boats.none}</p>
          )}
        </div>
      </section>
    </>
  )
}
