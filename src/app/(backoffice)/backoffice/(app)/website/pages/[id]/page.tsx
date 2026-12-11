import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { mediaLibrary } from '@/backoffice/data'
import { emptyPage, pageToInput } from '@/backoffice/pages'
import { requireUser } from '@/backoffice/server'
import { PageEditor } from '@/backoffice/ui/PageEditor'

export const metadata: Metadata = { title: 'แก้ไขหน้าเว็บ · Edit page' }

// /backoffice/website/pages/new and /backoffice/website/pages/[id]
export default async function PageEditPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireUser('website')
  const { id } = await params
  if (id !== 'new' && !/^\d+$/.test(id)) notFound()
  const library = await mediaLibrary(s)

  let value = emptyPage()
  if (id !== 'new') {
    const read = (locale: 'th' | 'en') =>
      s.payload
        .findByID({
          collection: 'pages',
          id: Number(id),
          draft: true,
          depth: 0,
          locale,
          fallbackLocale: false,
          ...s.as,
        })
        .catch(() => null)
    const [th, en] = await Promise.all([read('th'), read('en')])
    if (!th || !en) notFound()
    value = pageToInput(th, en)
  }

  return (
    <PageEditor
      key={value.id ?? 'new'}
      lang={s.lang}
      value={value}
      library={library}
      canDelete={s.can('delete')}
    />
  )
}
