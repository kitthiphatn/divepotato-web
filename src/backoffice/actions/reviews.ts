'use server'

// Customer reviews (home page) and the policy pages, through the Local API as the user
import { revalidatePath } from 'next/cache'

import { BO } from '../nav'
import { actionUser, errorMessage, isSession, type ActionResult } from '../server'

export type ReviewInput = {
  id: number | null
  name: string
  text: { th: string; en: string }
  about: { th: string; en: string }
  rating: number
  source: 'google' | 'facebook' | 'line' | 'other'
  published: boolean
  order: number
}

export async function saveReviewAction(v: ReviewInput): Promise<ActionResult> {
  const s = await actionUser('website')
  if (!isSession(s)) return s
  const { L } = s
  const name = v.name.trim().slice(0, 80)
  const textTh = v.text.th.trim() || v.text.en.trim()
  if (!name) return { ok: false, message: L('ใส่ชื่อลูกค้า', 'Enter the name') }
  if (!textTh) return { ok: false, message: L('ใส่ข้อความรีวิว', 'Enter the review') }
  const rating = Math.min(5, Math.max(1, Math.round(Number(v.rating) || 5)))
  const source = (['google', 'facebook', 'line', 'other'] as const).includes(v.source)
    ? v.source
    : 'other'
  try {
    const base = {
      name,
      rating,
      source,
      published: v.published !== false,
      order: Math.round(Number(v.order) || 0),
    }
    const doc = v.id
      ? await s.payload.update({
          collection: 'reviews',
          id: v.id,
          locale: 'th',
          data: { ...base, text: textTh.slice(0, 1000), about: v.about.th.trim() || null },
          ...s.as,
        })
      : await s.payload.create({
          collection: 'reviews',
          locale: 'th',
          data: { ...base, text: textTh.slice(0, 1000), about: v.about.th.trim() || null },
          ...s.as,
        })
    await s.payload.update({
      collection: 'reviews',
      id: doc.id,
      locale: 'en',
      data: {
        text: (v.text.en.trim() || textTh).slice(0, 1000),
        about: v.about.en.trim() || v.about.th.trim() || null,
      },
      ...s.as,
    })
    revalidatePath(BO, 'layout')
    return { ok: true, id: doc.id, message: L('บันทึกรีวิวแล้ว', 'Review saved') }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

export async function deleteReviewAction(id: number): Promise<ActionResult> {
  const s = await actionUser('website')
  if (!isSession(s)) return s
  try {
    await s.payload.delete({ collection: 'reviews', id, ...s.as })
    revalidatePath(BO, 'layout')
    return { ok: true, message: s.L('ลบรีวิวแล้ว', 'Review deleted') }
  } catch (err) {
    return { ok: false, message: errorMessage(err, s.L) }
  }
}

export type PoliciesInput = {
  privacy: { th: string; en: string }
  terms: { th: string; en: string }
}

export async function savePoliciesAction(v: PoliciesInput): Promise<ActionResult> {
  const s = await actionUser('website')
  if (!isSession(s)) return s
  const cut = (x: string) => x.replace(/\r\n/g, '\n').trim().slice(0, 30000) || null
  try {
    const updatedOn = new Date().toISOString()
    await s.payload.updateGlobal({
      slug: 'policies',
      locale: 'th',
      data: { privacy: cut(v.privacy.th), terms: cut(v.terms.th), updatedOn },
      ...s.as,
    })
    await s.payload.updateGlobal({
      slug: 'policies',
      locale: 'en',
      data: { privacy: cut(v.privacy.en), terms: cut(v.terms.en) },
      ...s.as,
    })
    revalidatePath(BO, 'layout')
    return { ok: true, message: s.L('บันทึกและเผยแพร่แล้ว', 'Saved and published') }
  } catch (err) {
    return { ok: false, message: errorMessage(err, s.L) }
  }
}
