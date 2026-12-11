// Free pages (Website › Pages): the editor's view of a page and its blocks, and the conversion
// from the stored TH and EN documents. Shared by the server page, the save action and the editor.
import type { Page } from '@/payload-types'

import { blockKey, lexicalToBlocks, newBlock, type Block } from './blocks'

type Pair = { th: string; en: string }
const P = (th?: string | null, en?: string | null): Pair => ({ th: th ?? '', en: en ?? '' })

export const PAGE_BLOCK_TYPES = [
  'hero',
  'richText',
  'imageText',
  'gallery',
  'cards',
  'cta',
  'faq',
  'video',
] as const
export type PageBlockType = (typeof PAGE_BLOCK_TYPES)[number]

// [Thai, English, icon, one-line hint]
export const PAGE_BLOCK_LABEL: Record<PageBlockType, [string, string, string, string, string]> = {
  hero: [
    'แบนเนอร์ใหญ่',
    'Hero banner',
    'image',
    'รูปเต็มจอพร้อมหัวข้อและปุ่ม',
    'Full-width photo with a title and button',
  ],
  richText: [
    'ข้อความ',
    'Text',
    'edit',
    'ย่อหน้า หัวข้อ รายการ และรูปในเนื้อหา',
    'Paragraphs, headings, lists and photos',
  ],
  imageText: [
    'รูปคู่ข้อความ',
    'Image + text',
    'grid',
    'รูปด้านหนึ่ง ข้อความอีกด้าน',
    'A photo beside some text',
  ],
  gallery: ['แกลเลอรีรูป', 'Gallery', 'image', 'ตารางรูปหลายรูป', 'A grid of photos'],
  cards: [
    'การ์ดลิงก์',
    'Link cards',
    'link',
    'การ์ดมีรูป หัวข้อ และลิงก์',
    'Cards with a photo, title and link',
  ],
  cta: [
    'ปุ่มจอง/ติดต่อ',
    'Book / contact',
    'phone',
    'กล่องเด่นพร้อมปุ่มจอง LINE หรือโทร',
    'A highlighted box with book, LINE or call buttons',
  ],
  faq: [
    'คำถามที่พบบ่อย',
    'FAQ',
    'chat',
    'คำถาม-คำตอบ แบบกดเปิดปิด',
    'Questions and answers that fold open',
  ],
  video: ['วิดีโอ', 'Video', 'play', 'วิดีโอจาก YouTube หรือ Vimeo', 'A YouTube or Vimeo video'],
}

export type CardItem = {
  key: string
  id: string | null
  image: number | null
  title: Pair
  text: Pair
  link: string
}
export type CtaButton = {
  key: string
  id: string | null
  kind: 'link' | 'line' | 'phone'
  label: Pair
  link: string
}
export type FaqItem = { key: string; id: string | null; question: Pair; answer: Pair }

type Base = { key: string; id: string | null }
export type PageBlock = Base &
  (
    | {
        type: 'hero'
        image: number | null
        title: Pair
        subtitle: Pair
        buttonLabel: Pair
        buttonLink: string
      }
    | { type: 'richText'; content: { th: Block[]; en: Block[] } }
    | {
        type: 'imageText'
        image: number | null
        imageSide: 'left' | 'right'
        heading: Pair
        text: Pair
        buttonLabel: Pair
        buttonLink: string
      }
    | { type: 'gallery'; heading: Pair; images: number[] }
    | { type: 'cards'; heading: Pair; items: CardItem[] }
    | { type: 'cta'; heading: Pair; text: Pair; buttons: CtaButton[] }
    | { type: 'faq'; heading: Pair; items: FaqItem[] }
    | { type: 'video'; url: string; caption: Pair }
  )

export type PageInput = {
  id: number | null
  published: boolean
  slug: string
  // The slug when the editor opened, so a change can leave a redirect behind
  savedSlug: string
  noindex: boolean
  showInNav: boolean
  navLabel: Pair
  navOrder: number
  title: Pair
  seoTitle: Pair
  seoDescription: Pair
  seoImage: number | null
  blocks: PageBlock[]
}

const empty = (): Pair => ({ th: '', en: '' })
export const newCard = (): CardItem => ({
  key: blockKey(),
  id: null,
  image: null,
  title: empty(),
  text: empty(),
  link: '',
})
export const newButton = (kind: CtaButton['kind'] = 'link'): CtaButton => ({
  key: blockKey(),
  id: null,
  kind,
  label: empty(),
  link: '',
})
export const newFaq = (): FaqItem => ({
  key: blockKey(),
  id: null,
  question: empty(),
  answer: empty(),
})

export function newPageBlock(type: PageBlockType): PageBlock {
  const b = { key: blockKey(), id: null }
  switch (type) {
    case 'hero':
      return {
        ...b,
        type,
        image: null,
        title: empty(),
        subtitle: empty(),
        buttonLabel: empty(),
        buttonLink: '',
      }
    case 'richText':
      return { ...b, type, content: { th: [newBlock('p')], en: [newBlock('p')] } }
    case 'imageText':
      return {
        ...b,
        type,
        image: null,
        imageSide: 'left',
        heading: empty(),
        text: empty(),
        buttonLabel: empty(),
        buttonLink: '',
      }
    case 'gallery':
      return { ...b, type, heading: empty(), images: [] }
    case 'cards':
      return { ...b, type, heading: empty(), items: [newCard(), newCard(), newCard()] }
    case 'cta':
      return {
        ...b,
        type,
        heading: empty(),
        text: empty(),
        buttons: [newButton('link'), newButton('line')],
      }
    case 'faq':
      return { ...b, type, heading: empty(), items: [newFaq()] }
    case 'video':
      return { ...b, type, url: '', caption: empty() }
  }
}

export const emptyPage = (): PageInput => ({
  id: null,
  published: false,
  slug: '',
  savedSlug: '',
  noindex: false,
  showInNav: false,
  navLabel: empty(),
  navOrder: 0,
  title: empty(),
  seoTitle: empty(),
  seoDescription: empty(),
  seoImage: null,
  blocks: [newPageBlock('hero'), newPageBlock('richText')],
})

const rel = (v: unknown): number | null =>
  typeof v === 'number'
    ? v
    : v && typeof v === 'object' && 'id' in v
      ? Number((v as { id: number }).id)
      : null

type Layout = NonNullable<Page['layout']>
type Row = Layout[number]

// The TH and EN documents of one page, merged into the editor's view. Block rows of both
// languages share ids (the list is not localized), so EN text is matched by id.
export function pageToInput(th: Page, en: Page): PageInput {
  const enById = new Map<string, Row>((en.layout ?? []).map((r) => [r.id ?? '', r]))
  const sub = <T extends { id?: string | null }>(
    list: T[] | null | undefined,
    other: T[] | null | undefined,
  ) => {
    const m = new Map((other ?? []).map((r) => [r.id ?? '', r]))
    return (list ?? []).map((r) => [r, m.get(r.id ?? '')] as const)
  }
  const blocks: PageBlock[] = (th.layout ?? []).flatMap((r): PageBlock[] => {
    const e = enById.get(r.id ?? '') as typeof r | undefined
    const b = { key: blockKey(), id: r.id ?? null }
    switch (r.blockType) {
      case 'hero': {
        const x = e as typeof r | undefined
        return [
          {
            ...b,
            type: 'hero',
            image: rel(r.image),
            title: P(r.title, x?.title),
            subtitle: P(r.subtitle, x?.subtitle),
            buttonLabel: P(r.buttonLabel, x?.buttonLabel),
            buttonLink: r.buttonLink ?? '',
          },
        ]
      }
      case 'richText': {
        const x = e as typeof r | undefined
        const a = lexicalToBlocks(r.content).blocks
        const z = lexicalToBlocks(x?.content).blocks
        return [
          {
            ...b,
            type: 'richText',
            content: { th: a.length ? a : [newBlock('p')], en: z.length ? z : [newBlock('p')] },
          },
        ]
      }
      case 'imageText': {
        const x = e as typeof r | undefined
        return [
          {
            ...b,
            type: 'imageText',
            image: rel(r.image),
            imageSide: r.imageSide === 'right' ? 'right' : 'left',
            heading: P(r.heading, x?.heading),
            text: P(r.text, x?.text),
            buttonLabel: P(r.buttonLabel, x?.buttonLabel),
            buttonLink: r.buttonLink ?? '',
          },
        ]
      }
      case 'gallery': {
        const x = e as typeof r | undefined
        return [
          {
            ...b,
            type: 'gallery',
            heading: P(r.heading, x?.heading),
            images: (r.images ?? []).map(rel).filter((n): n is number => n != null),
          },
        ]
      }
      case 'cards': {
        const x = e as typeof r | undefined
        return [
          {
            ...b,
            type: 'cards',
            heading: P(r.heading, x?.heading),
            items: sub(r.items, x?.items).map(([c, ce]) => ({
              key: blockKey(),
              id: c.id ?? null,
              image: rel(c.image),
              title: P(c.title, ce?.title),
              text: P(c.text, ce?.text),
              link: c.link ?? '',
            })),
          },
        ]
      }
      case 'cta': {
        const x = e as typeof r | undefined
        return [
          {
            ...b,
            type: 'cta',
            heading: P(r.heading, x?.heading),
            text: P(r.text, x?.text),
            buttons: sub(r.buttons, x?.buttons).map(([c, ce]) => ({
              key: blockKey(),
              id: c.id ?? null,
              kind: c.kind === 'line' || c.kind === 'phone' ? c.kind : 'link',
              label: P(c.label, ce?.label),
              link: c.link ?? '',
            })),
          },
        ]
      }
      case 'faq': {
        const x = e as typeof r | undefined
        return [
          {
            ...b,
            type: 'faq',
            heading: P(r.heading, x?.heading),
            items: sub(r.items, x?.items).map(([c, ce]) => ({
              key: blockKey(),
              id: c.id ?? null,
              question: P(c.question, ce?.question),
              answer: P(c.answer, ce?.answer),
            })),
          },
        ]
      }
      case 'video': {
        const x = e as typeof r | undefined
        return [{ ...b, type: 'video', url: r.url ?? '', caption: P(r.caption, x?.caption) }]
      }
      default:
        return []
    }
  })
  return {
    id: th.id,
    published: th._status === 'published',
    slug: th.slug ?? '',
    savedSlug: th.slug ?? '',
    noindex: Boolean(th.noindex),
    showInNav: Boolean(th.showInNav),
    navLabel: P(th.navLabel, en.navLabel),
    navOrder: th.navOrder ?? 0,
    title: P(th.title, en.title),
    seoTitle: P(th.seo?.title, en.seo?.title),
    seoDescription: P(th.seo?.description, en.seo?.description),
    seoImage: rel(th.seo?.image),
    blocks,
  }
}
