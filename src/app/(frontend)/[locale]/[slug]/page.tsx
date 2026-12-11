import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { isLocale } from '@/i18n/config'
import { getPage, getSite, pageMovedFrom } from '@/lib/content'
import { PAGE_SLUG_RE } from '@/lib/pageSlugs'
import { PageBlocks } from '@/site/components/PageBlocks'
import { freePageLd, freePageMeta } from '@/site/pageMeta'
import { jsonLd } from '@/site/seo'

type Props = { params: Promise<{ locale: string; slug: string }> }

// Rendered on first request, then cached like the other pages (see the locale layout)
export function generateStaticParams() {
  return [] as { locale: string; slug: string }[]
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale) || !PAGE_SLUG_RE.test(slug)) return {}
  const page = await getPage(locale, slug)
  return page ? freePageMeta(locale, page) : {}
}

// A page the shop built in the backoffice (Website › Custom pages). Built-in pages such as
// /trips have their own folders, which Next.js matches before this one.
export default async function FreePage({ params }: Props) {
  const { locale, slug } = await params
  if (!isLocale(locale) || !PAGE_SLUG_RE.test(slug)) notFound()
  const [page, site] = await Promise.all([getPage(locale, slug), getSite(locale)])
  if (!page) {
    // An old link of a page whose slug changed
    const moved = await pageMovedFrom(slug)
    if (moved && moved !== slug) permanentRedirect(`/${locale}/${moved}`)
    notFound()
  }
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(freePageLd(locale, page, site))}
      />
      <PageBlocks locale={locale} page={page} site={site} />
    </>
  )
}
