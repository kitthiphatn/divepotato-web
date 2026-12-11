import config from '@payload-config'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { meets } from '@/backoffice/nav'
import { currentUser, sessionFor } from '@/backoffice/server'
import { isLocale } from '@/i18n/config'
import { getSite } from '@/lib/content'
import type { Page } from '@/payload-types'
import { PageBlocks } from '@/site/components/PageBlocks'

type Props = { params: Promise<{ locale: string; id: string }> }

// Staff only, always fresh, never indexed
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Preview', robots: { index: false, follow: false } }

// The last saved version of a free page (draft or live) with the site's header and footer,
// opened from the backoffice page editor's "Preview page" button
export default async function PagePreview({ params }: Props) {
  const { locale, id } = await params
  if (!isLocale(locale) || !/^\d+$/.test(id)) notFound()
  const { user } = await currentUser()
  const s = user ? await sessionFor(user) : null
  if (!s || !meets(s, 'website')) redirect('/backoffice/login')
  const payload = await getPayload({ config })
  const page = (await payload
    .findByID({ collection: 'pages', id: Number(id), draft: true, locale, depth: 2 })
    .catch(() => null)) as Page | null
  if (!page) notFound()
  const site = await getSite(locale)
  return (
    <>
      <div className="pgpvbar">
        {page._status === 'published'
          ? 'Preview'
          : locale === 'th'
            ? 'ตัวอย่าง · ฉบับร่าง ยังไม่แสดงบนเว็บไซต์'
            : 'Preview · draft, not on the website yet'}
      </div>
      <PageBlocks locale={locale} page={page} site={site} />
    </>
  )
}
