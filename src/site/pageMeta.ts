import type { Metadata } from 'next'

import type { Locale } from '@/i18n/config'
import { mediaOf, type Site } from '@/lib/content'
import type { Page } from '@/payload-types'
import { pageFaqs } from '@/site/components/PageBlocks'
import { absUrl, pageMeta } from '@/site/seo'

// Metadata of a free page: its SEO fields, canonical + hreflang, and noindex when asked
export function freePageMeta(
  locale: Locale,
  page: Page,
  opts: { noindex?: boolean } = {},
): Metadata {
  const firstHero = (page.layout ?? []).find((b) => b.blockType === 'hero')
  const meta = pageMeta({
    locale,
    path: `/${page.slug}`,
    title: page.title,
    seo: page.seo,
    image: firstHero && 'image' in firstHero ? firstHero.image : null,
  })
  return page.noindex || opts.noindex
    ? { ...meta, robots: { index: false, follow: !opts.noindex } }
    : meta
}

// WebPage (published by the shop's Organization) plus FAQPage when the page has questions
export function freePageLd(locale: Locale, page: Page, site: Site | null) {
  const siteName = site?.settings.siteName || 'Dive Potato Scuba Diving'
  const url = absUrl(`/${locale}/${page.slug}`)
  const org = {
    '@type': 'Organization',
    name: siteName,
    url: absUrl(`/${locale}`),
    logo: absUrl(mediaOf(site?.settings.logo)?.url ?? '/site/logo.webp'),
  }
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'WebPage',
      '@id': url,
      url,
      name: page.seo?.title || page.title,
      description: page.seo?.description || undefined,
      inLanguage: locale,
      dateModified: page.updatedAt,
      publisher: org,
    },
  ]
  const faqs = pageFaqs(page)
  if (faqs.length)
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((q) => ({
        '@type': 'Question',
        name: q.question,
        acceptedAnswer: { '@type': 'Answer', text: q.answer },
      })),
    })
  return { '@context': 'https://schema.org', '@graph': graph }
}
