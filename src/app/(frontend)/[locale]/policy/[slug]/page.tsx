import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { isLocale, type Locale } from '@/i18n/config'
import { getPolicies, getSite } from '@/lib/content'
import { PageIntro } from '@/site/components/PageIntro'
import { PlainDoc } from '@/site/components/PlainDoc'
import { cleanContact } from '@/site/format'
import { getDict } from '@/site/i18n'
import { DEFAULT_POLICY, POLICY_SLUGS, type PolicySlug } from '@/site/policies'
import { RichText } from '@/site/RichText'
import { pageMeta } from '@/site/seo'

type Props = { params: Promise<{ locale: string; slug: string }> }

export function generateStaticParams() {
  return ['th', 'en'].flatMap((locale) => POLICY_SLUGS.map((slug) => ({ locale, slug })))
}

const isSlug = (s: string): s is PolicySlug => (POLICY_SLUGS as readonly string[]).includes(s)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale) || !isSlug(slug)) return {}
  const t = getDict(locale)
  return pageMeta({
    locale,
    path: `/policy/${slug}`,
    title: t.policy[slug],
    description: t.policy[slug],
  })
}

// /<locale>/policy/privacy | terms | cancellation
export default async function PolicyPage({ params }: Props) {
  const { locale, slug } = await params
  if (!isLocale(locale) || !isSlug(slug)) notFound()
  const t = getDict(locale)
  const [site, policies] = await Promise.all([getSite(locale), getPolicies(locale)])
  const c = site?.settings.contact
  const shop = site?.settings.siteName || 'Dive Potato'
  const contact = [
    c?.address,
    cleanContact(c?.phone),
    c?.email,
    c?.lineId && `LINE ${cleanContact(c.lineId)}`,
  ]
    .filter(Boolean)
    .join('\n')
  const fill = (s: string) => s.replaceAll('{shop}', shop).replaceAll('{contact}', contact)

  let body: React.ReactNode
  if (slug === 'cancellation') {
    body = site?.cancellationPolicy ? (
      <RichText data={site.cancellationPolicy} />
    ) : (
      <p className="muted">{t.policy.soon}</p>
    )
  } else {
    const text = policies?.[slug]?.trim() || DEFAULT_POLICY[locale as Locale][slug]
    body = <PlainDoc text={fill(text)} />
  }

  return (
    <>
      <PageIntro locale={locale} eb={t.policy.eb} title={t.policy[slug]} lede="" />
      <section className="sec">
        <div className="w pol">
          {body}
          {policies?.updatedOn && slug !== 'cancellation' && (
            <p className="muted pupd">
              {t.policy.updated}{' '}
              {new Date(policies.updatedOn).toLocaleDateString(
                locale === 'th' ? 'th-TH' : 'en-GB',
                {
                  dateStyle: 'long',
                  timeZone: 'Asia/Bangkok',
                },
              )}
            </p>
          )}
        </div>
      </section>
    </>
  )
}
