import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import type { BoatInput } from '@/backoffice/actions/boats'
import { mediaLibrary, relId } from '@/backoffice/data'
import { ymd } from '@/backoffice/format'
import { requireUser } from '@/backoffice/server'
import { BoatEditor, type BoatDeparture } from '@/backoffice/ui/BoatEditor'

export const metadata: Metadata = { title: 'แก้ไขเรือ/รีสอร์ต · Edit boat or resort' }

const ids = (v: unknown) =>
  (Array.isArray(v) ? v : []).map((m) => relId(m)).filter((x): x is number => Boolean(x))
const lines = (v: { text: string }[] | null | undefined) => (v ?? []).map((r) => r.text).join('\n')

export default async function BoatEditPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireUser('catalog')
  const { id } = await params
  if (id !== 'new' && !/^\d+$/.test(id)) notFound()
  const library = await mediaLibrary(s)

  let value: BoatInput = {
    id: null,
    slug: '',
    type: 'boat',
    published: true,
    sortOrder: 0,
    name: { th: '', en: '' },
    location: { th: '', en: '' },
    summary: { th: '', en: '' },
    description: { th: '', en: '' },
    facilities: { th: '', en: '' },
    length: '',
    cabins: null,
    guests: null,
    gallery: [],
    cabinPlan: null,
  }
  let departures: BoatDeparture[] = []

  if (id !== 'new') {
    const read = (locale: 'th' | 'en') =>
      s.payload
        .findByID({
          collection: 'boats',
          id: Number(id),
          depth: 0,
          locale,
          fallbackLocale: false,
          ...s.as,
        })
        .catch(() => null)
    const [th, en] = await Promise.all([read('th'), read('en')])
    if (!th || !en) notFound()
    value = {
      id: th.id,
      slug: th.slug,
      type: th.type,
      published: th.published !== false,
      sortOrder: th.sortOrder ?? 0,
      name: { th: th.name ?? '', en: en.name ?? '' },
      location: { th: th.location ?? '', en: en.location ?? '' },
      summary: { th: th.summary ?? '', en: en.summary ?? '' },
      description: { th: th.description ?? '', en: en.description ?? '' },
      facilities: { th: lines(th.facilities), en: lines(en.facilities) },
      length: th.length ?? '',
      cabins: th.cabins ?? null,
      guests: th.guests ?? null,
      gallery: ids(th.gallery),
      cabinPlan: relId(th.cabinPlan),
    }
    // Upcoming and recent departures on this boat, for roles that can read departures
    const seesDepartures =
      s.can('bookings.view') || s.can('departures.edit') || s.can('departures.create')
    if (seesDepartures) {
      const deps = await s.payload.find({
        collection: 'departures',
        where: { boat: { equals: th.id } },
        sort: '-startDate',
        limit: 50,
        depth: 0,
        ...s.as,
      })
      departures = deps.docs.map((d) => ({
        id: d.id,
        name: d.title?.split(' · ')[0] || `#${d.id}`,
        start: ymd(d.startDate),
      }))
    }
  }

  return (
    <BoatEditor
      lang={s.lang}
      value={value}
      library={library}
      departures={departures}
      canDelete={s.can('delete')}
    />
  )
}
