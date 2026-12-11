'use server'

// Boats & resorts: add, edit and delete through the Local API as the signed-in user
import { revalidatePath } from 'next/cache'

import { slugify } from '../format'
import { BO } from '../nav'
import { actionUser, deleteDenied, errorMessage, isSession, type ActionResult } from '../server'

type Pair = { th: string; en: string }
export type BoatInput = {
  id: number | null
  slug: string
  type: 'boat' | 'resort'
  published: boolean
  sortOrder: number
  name: Pair
  location: Pair
  summary: Pair
  description: Pair
  // One facility per line
  facilities: Pair
  length: string
  cabins: number | null
  guests: number | null
  gallery: number[]
  cabinPlan: number | null
}

const opt = (v: string) => v.trim() || null
const num = (v: number | null) =>
  v === null || !Number.isFinite(v) || v < 0 ? null : Math.round(v)
const lines = (v: string) =>
  v
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((text) => ({ text }))

export async function saveBoatAction(v: BoatInput): Promise<ActionResult> {
  const s = await actionUser('catalog')
  if (!isSession(s)) return s
  const { L } = s
  const nameTh = v.name.th.trim() || v.name.en.trim()
  if (!nameTh) return { ok: false, message: L('ใส่ชื่อเรือหรือรีสอร์ต', 'Enter a name') }
  const slug =
    v.slug.trim() ||
    slugify(v.name.en || '') ||
    slugify(v.name.th || '') ||
    `boat-${Math.random().toString(36).slice(2, 8)}`
  const th = {
    slug,
    type: v.type,
    published: v.published,
    sortOrder: Math.round(Number(v.sortOrder) || 0),
    name: nameTh,
    location: opt(v.location.th),
    summary: opt(v.summary.th),
    description: opt(v.description.th),
    facilities: lines(v.facilities.th),
    length: opt(v.length),
    cabins: num(v.cabins),
    guests: num(v.guests),
    gallery: v.gallery,
    cabinPlan: v.cabinPlan,
  }
  try {
    const doc = v.id
      ? await s.payload.update({ collection: 'boats', id: v.id, locale: 'th', data: th, ...s.as })
      : await s.payload.create({ collection: 'boats', locale: 'th', data: th, ...s.as })
    await s.payload.update({
      collection: 'boats',
      id: doc.id,
      locale: 'en',
      data: {
        name: v.name.en.trim() || nameTh,
        location: opt(v.location.en),
        summary: opt(v.summary.en),
        description: opt(v.description.en),
        facilities: lines(v.facilities.en),
      },
      ...s.as,
    })
    revalidatePath(BO, 'layout')
    return {
      ok: true,
      id: doc.id,
      message: v.id ? L('บันทึกแล้ว', 'Saved') : L('เพิ่มแล้ว', 'Added'),
      redirect: `${BO}/trips/boats/${doc.id}`,
    }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

// Departures that sailed on the boat keep their dates and bookings; they just lose the boat
export async function deleteBoatAction(id: number): Promise<ActionResult> {
  const s = await actionUser('catalog')
  if (!isSession(s)) return s
  const denied = deleteDenied(s)
  if (denied) return denied
  try {
    await s.payload.update({
      collection: 'departures',
      where: { boat: { equals: id } },
      data: { boat: null },
      overrideAccess: true,
    })
    await s.payload.delete({ collection: 'boats', id, ...s.as })
    revalidatePath(BO, 'layout')
    return {
      ok: true,
      message: s.L('ลบแล้ว', 'Deleted'),
      redirect: `${BO}/trips/boats`,
    }
  } catch (err) {
    return { ok: false, message: errorMessage(err, s.L) }
  }
}
