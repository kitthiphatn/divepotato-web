'use server'

// Free pages (Website › Pages). Thai is saved first, then English with the same block and row
// ids, through the Local API as the signed-in user. A changed slug keeps the old one in
// `oldSlugs`, so links already shared keep working (the site redirects them).
import { revalidatePath } from 'next/cache'

import { isReservedPageSlug, PAGE_SLUG_RE, videoEmbed } from '@/lib/pageSlugs'
import type { Page } from '@/payload-types'

import { blocksText, blocksToLexical } from '../blocks'
import { slugify } from '../format'
import { BO } from '../nav'
import type { PageBlock, PageInput } from '../pages'
import { actionUser, deleteDenied, errorMessage, isSession, type ActionResult } from '../server'

type Loc = 'th' | 'en'
const LIMITS = { seoTitle: 70, seoDescription: 170, navLabel: 30 }
const LINK_RE = /^(https?:\/\/|mailto:|tel:|\/|#)/i
const t = (s: string) => s.trim() || null
const pick = (p: { th: string; en: string }, loc: Loc) => (loc === 'th' ? t(p.th) : t(p.en))

// One block as stored, in one language. `ids` are the row ids Thai got, reused for English.
type Ids = { id?: string | null; sub?: (string | null | undefined)[] }
function blockData(b: PageBlock, loc: Loc, ids: Ids): Record<string, unknown> {
  const id = ids.id ? { id: ids.id } : b.id ? { id: b.id } : {}
  const sid = (i: number, own: string | null) => {
    const v = ids.sub?.[i] ?? own
    return v ? { id: v } : {}
  }
  switch (b.type) {
    case 'hero':
      return {
        ...id,
        blockType: 'hero',
        image: b.image,
        title: pick(b.title, loc),
        subtitle: pick(b.subtitle, loc),
        buttonLabel: pick(b.buttonLabel, loc),
        buttonLink: t(b.buttonLink),
      }
    case 'richText':
      return { ...id, blockType: 'richText', content: blocksToLexical(b.content[loc]) }
    case 'imageText':
      return {
        ...id,
        blockType: 'imageText',
        image: b.image,
        imageSide: b.imageSide,
        heading: pick(b.heading, loc),
        text: pick(b.text, loc),
        buttonLabel: pick(b.buttonLabel, loc),
        buttonLink: t(b.buttonLink),
      }
    case 'gallery':
      return { ...id, blockType: 'gallery', heading: pick(b.heading, loc), images: b.images }
    case 'cards':
      return {
        ...id,
        blockType: 'cards',
        heading: pick(b.heading, loc),
        items: b.items.map((c, i) => ({
          ...sid(i, c.id),
          image: c.image,
          title: pick(c.title, loc),
          text: pick(c.text, loc),
          link: t(c.link),
        })),
      }
    case 'cta':
      return {
        ...id,
        blockType: 'cta',
        heading: pick(b.heading, loc),
        text: pick(b.text, loc),
        buttons: b.buttons.map((c, i) => ({
          ...sid(i, c.id),
          kind: c.kind,
          label: pick(c.label, loc),
          link: t(c.link),
        })),
      }
    case 'faq':
      return {
        ...id,
        blockType: 'faq',
        heading: pick(b.heading, loc),
        items: b.items.map((c, i) => ({
          ...sid(i, c.id),
          question: pick(c.question, loc),
          answer: pick(c.answer, loc),
        })),
      }
    case 'video':
      return { ...id, blockType: 'video', url: t(b.url), caption: pick(b.caption, loc) }
  }
}

// Plain checks before anything is written. Returns a message, or null when the page is fine.
function problem(v: PageInput, L: (th: string, en: string) => string): string | null {
  for (const [i, b] of v.blocks.entries()) {
    const n = i + 1
    const links: string[] =
      b.type === 'hero' || b.type === 'imageText'
        ? [b.buttonLink]
        : b.type === 'cards'
          ? b.items.map((c) => c.link)
          : b.type === 'cta'
            ? b.buttons.filter((x) => x.kind === 'link').map((x) => x.link)
            : []
    if (links.some((x) => x.trim() && !LINK_RE.test(x.trim())))
      return L(
        `บล็อกที่ ${n}: ลิงก์ต้องขึ้นต้นด้วย / หรือ https://`,
        `Block ${n}: links must start with / or https://`,
      )
    if (b.type === 'video' && b.url.trim() && !videoEmbed(b.url))
      return L(
        `บล็อกที่ ${n}: ใส่ลิงก์ YouTube หรือ Vimeo`,
        `Block ${n}: use a YouTube or Vimeo link`,
      )
    if (b.type === 'gallery' && b.images.length > 30)
      return L(`บล็อกที่ ${n}: แกลเลอรีใส่ได้ไม่เกิน 30 รูป`, `Block ${n}: 30 photos at most`)
    if (b.type === 'cta' && b.buttons.length > 3)
      return L(`บล็อกที่ ${n}: ใส่ปุ่มได้ไม่เกิน 3 ปุ่ม`, `Block ${n}: 3 buttons at most`)
  }
  for (const loc of ['th', 'en'] as const) {
    if (v.seoTitle[loc].length > LIMITS.seoTitle)
      return L('หัวข้อบน Google ยาวเกิน 70 ตัวอักษร', 'Search title is over 70 characters')
    if (v.seoDescription[loc].length > LIMITS.seoDescription)
      return L(
        'คำอธิบายบน Google ยาวเกิน 170 ตัวอักษร',
        'Search description is over 170 characters',
      )
    if (v.navLabel[loc].length > LIMITS.navLabel)
      return L('ชื่อในเมนูยาวเกิน 30 ตัวอักษร', 'Menu label is over 30 characters')
  }
  if (!v.published) return null
  // A live page needs what search engines and visitors read first
  if (!v.title.en.trim())
    return L('ใส่ชื่อหน้าภาษาอังกฤษก่อนเผยแพร่', 'Enter the English title before publishing')
  if (!v.seoDescription.th.trim() || !v.seoDescription.en.trim())
    return L(
      'ใส่คำอธิบายบน Google ทั้งไทยและอังกฤษก่อนเผยแพร่',
      'Enter the search description in Thai and English before publishing',
    )
  const hasContent = v.blocks.some((b) =>
    b.type === 'richText'
      ? blocksText(b.content.th).trim() || b.content.th.some((x) => x.kind === 'img' && x.media)
      : true,
  )
  if (!hasContent)
    return L(
      'เพิ่มเนื้อหาอย่างน้อยหนึ่งบล็อกก่อนเผยแพร่',
      'Add at least one block before publishing',
    )
  return null
}

export async function savePageAction(v: PageInput): Promise<ActionResult> {
  const s = await actionUser('website')
  if (!isSession(s)) return s
  const { L } = s
  const titleTh = v.title.th.trim() || v.title.en.trim()
  if (!titleTh) return { ok: false, message: L('ใส่ชื่อหน้า', 'Enter a page title') }
  const slug = (
    v.slug.trim() ||
    slugify(v.title.en) ||
    `page-${Date.now().toString(36)}`
  ).toLowerCase()
  if (!PAGE_SLUG_RE.test(slug))
    return {
      ok: false,
      message: L('ลิงก์ใช้ได้เฉพาะ a-z, 0-9 และ -', 'The URL may use a-z, 0-9 and - only'),
    }
  if (isReservedPageSlug(slug))
    return {
      ok: false,
      message: L(
        `/${slug} เป็นหน้าที่เว็บไซต์ใช้อยู่แล้ว ตั้งชื่ออื่น`,
        `/${slug} is already used by the site; pick another`,
      ),
    }
  const bad = problem(v, L)
  if (bad) return { ok: false, message: bad }

  try {
    const taken = await s.payload.find({
      collection: 'pages',
      where: { slug: { equals: slug }, ...(v.id ? { id: { not_equals: v.id } } : {}) },
      limit: 1,
      depth: 0,
      draft: true,
      ...s.as,
    })
    if (taken.docs.length)
      return {
        ok: false,
        message: L(`มีหน้าที่ใช้ลิงก์ /${slug} อยู่แล้ว`, `Another page already uses /${slug}`),
      }

    // Keep the previous slug so old links redirect; drop the new slug if it was an old one
    let oldSlugs: { slug: string }[] | undefined
    if (v.id) {
      const cur = (await s.payload.findByID({
        collection: 'pages',
        id: v.id,
        draft: true,
        depth: 0,
        ...s.as,
      })) as Page
      const prev = (cur.oldSlugs ?? []).map((r) => r.slug)
      const next = cur.slug && cur.slug !== slug ? [...prev, cur.slug] : prev
      oldSlugs = [...new Set(next)].filter((x) => x !== slug).map((x) => ({ slug: x }))
    }

    const status = v.published ? ('published' as const) : ('draft' as const)
    const th = {
      _status: status,
      slug,
      title: titleTh,
      noindex: v.noindex,
      showInNav: v.showInNav,
      navLabel: t(v.navLabel.th),
      navOrder: Number.isFinite(v.navOrder) ? v.navOrder : 0,
      ...(oldSlugs ? { oldSlugs } : {}),
      layout: v.blocks.map((b) => blockData(b, 'th', {})),
      seo: {
        title: t(v.seoTitle.th),
        description: t(v.seoDescription.th),
        image: v.seoImage,
      },
    }
    const doc = (
      v.id
        ? await s.payload.update({
            collection: 'pages',
            id: v.id,
            locale: 'th',
            depth: 0,
            data: th as never,
            ...s.as,
          })
        : await s.payload.create({
            collection: 'pages',
            locale: 'th',
            depth: 0,
            data: th as never,
            ...s.as,
          })
    ) as Page
    const rows = doc.layout ?? []
    await s.payload.update({
      collection: 'pages',
      id: doc.id,
      locale: 'en',
      depth: 0,
      data: {
        _status: status,
        title: v.title.en.trim() || titleTh,
        navLabel: t(v.navLabel.en),
        layout: v.blocks.map((b, i) => {
          const row = rows[i] as
            | {
                id?: string | null
                items?: { id?: string | null }[]
                buttons?: { id?: string | null }[]
              }
            | undefined
          const sub = (row?.items ?? row?.buttons ?? []).map((r) => r.id)
          return blockData(b, 'en', { id: row?.id, sub })
        }),
        seo: {
          title: t(v.seoTitle.en),
          description: t(v.seoDescription.en),
          image: v.seoImage,
        },
      } as never,
      ...s.as,
    })
    revalidatePath(BO, 'layout')
    revalidatePath('/', 'layout')
    return {
      ok: true,
      id: doc.id,
      redirect: `${BO}/website/pages/${doc.id}`,
      message: v.published
        ? L('บันทึกและเผยแพร่หน้าแล้ว', 'Page saved and published')
        : L('บันทึกฉบับร่างแล้ว · ยังไม่แสดงบนเว็บไซต์', 'Draft saved · not on the website yet'),
    }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

export async function deletePageAction(id: number): Promise<ActionResult> {
  const s = await actionUser('website')
  if (!isSession(s)) return s
  const denied = deleteDenied(s)
  if (denied) return denied
  try {
    await s.payload.delete({ collection: 'pages', id, ...s.as })
    revalidatePath(BO, 'layout')
    revalidatePath('/', 'layout')
    return {
      ok: true,
      redirect: `${BO}/website?tab=pages`,
      message: s.L('ลบหน้าแล้ว', 'Page deleted'),
    }
  } catch (err) {
    return { ok: false, message: errorMessage(err, s.L) }
  }
}
