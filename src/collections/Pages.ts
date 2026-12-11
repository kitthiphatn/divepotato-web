import type { Block, CollectionConfig, Field } from 'payload'

import { allow } from '../access/permissions'
import { hiddenFromNonAdmins } from '../access/roles'
import { isReservedPageSlug, PAGE_SLUG_RE } from '../lib/pageSlugs'
import { GROUPS } from './groups'
import { contentHooks, publishedOrStaff, seoField } from './shared'

// The building blocks of a free page. The block list itself is shared by both languages (same
// order and photos); the words inside each block are localized.
const text = (name: string, th: string, en: string, extra: Partial<Field> = {}): Field =>
  ({ name, label: { th, en }, type: 'text', localized: true, ...extra }) as Field
const area = (name: string, th: string, en: string): Field => ({
  name,
  label: { th, en },
  type: 'textarea',
  localized: true,
})
const link = (name = 'link'): Field => ({
  name,
  label: { th: 'ลิงก์', en: 'Link' },
  type: 'text',
  admin: { placeholder: '/trips หรือ https://…' },
})
const image = (name = 'image', required = false): Field => ({
  name,
  label: { th: 'รูป', en: 'Image' },
  type: 'upload',
  relationTo: 'media',
  required,
})

export const PAGE_BLOCKS: Block[] = [
  {
    slug: 'hero',
    labels: {
      singular: { th: 'แบนเนอร์ใหญ่', en: 'Hero banner' },
      plural: { th: 'แบนเนอร์', en: 'Heroes' },
    },
    fields: [
      image('image'),
      text('title', 'หัวข้อ', 'Title'),
      area('subtitle', 'ข้อความรอง', 'Subtitle'),
      text('buttonLabel', 'ข้อความปุ่ม', 'Button label'),
      link('buttonLink'),
    ],
  },
  {
    slug: 'richText',
    labels: { singular: { th: 'ข้อความ', en: 'Text' }, plural: { th: 'ข้อความ', en: 'Text' } },
    fields: [
      {
        name: 'content',
        label: { th: 'เนื้อหา', en: 'Content' },
        type: 'richText',
        localized: true,
      },
    ],
  },
  {
    slug: 'gallery',
    labels: {
      singular: { th: 'แกลเลอรีรูป', en: 'Gallery' },
      plural: { th: 'แกลเลอรี', en: 'Galleries' },
    },
    fields: [
      text('heading', 'หัวข้อ', 'Heading'),
      {
        name: 'images',
        label: { th: 'รูป', en: 'Images' },
        type: 'upload',
        relationTo: 'media',
        hasMany: true,
      },
    ],
  },
  {
    slug: 'imageText',
    labels: {
      singular: { th: 'รูปคู่ข้อความ', en: 'Image + text' },
      plural: { th: 'รูปคู่ข้อความ', en: 'Image + text' },
    },
    fields: [
      image('image'),
      {
        name: 'imageSide',
        label: { th: 'รูปอยู่ด้าน', en: 'Image side' },
        type: 'select',
        defaultValue: 'left',
        options: [
          { label: { th: 'ซ้าย', en: 'Left' }, value: 'left' },
          { label: { th: 'ขวา', en: 'Right' }, value: 'right' },
        ],
      },
      text('heading', 'หัวข้อ', 'Heading'),
      area('text', 'ข้อความ', 'Text'),
      text('buttonLabel', 'ข้อความปุ่ม', 'Button label'),
      link('buttonLink'),
    ],
  },
  {
    slug: 'cards',
    labels: {
      singular: { th: 'การ์ดลิงก์', en: 'Link cards' },
      plural: { th: 'การ์ดลิงก์', en: 'Link cards' },
    },
    fields: [
      text('heading', 'หัวข้อ', 'Heading'),
      {
        name: 'items',
        label: { th: 'การ์ด', en: 'Cards' },
        type: 'array',
        fields: [
          image('image'),
          text('title', 'หัวข้อ', 'Title'),
          area('text', 'ข้อความ', 'Text'),
          link('link'),
        ],
      },
    ],
  },
  {
    slug: 'cta',
    labels: {
      singular: { th: 'ปุ่มจอง/ติดต่อ', en: 'Book / contact' },
      plural: { th: 'ปุ่มจอง/ติดต่อ', en: 'Book / contact' },
    },
    fields: [
      text('heading', 'หัวข้อ', 'Heading'),
      area('text', 'ข้อความ', 'Text'),
      {
        name: 'buttons',
        label: { th: 'ปุ่ม', en: 'Buttons' },
        type: 'array',
        maxRows: 3,
        fields: [
          {
            name: 'kind',
            label: { th: 'ชนิด', en: 'Kind' },
            type: 'select',
            defaultValue: 'link',
            options: [
              { label: { th: 'ลิงก์', en: 'Link' }, value: 'link' },
              { label: 'LINE', value: 'line' },
              { label: { th: 'โทร', en: 'Phone' }, value: 'phone' },
            ],
          },
          text('label', 'ข้อความปุ่ม', 'Label'),
          link('link'),
        ],
      },
    ],
  },
  {
    slug: 'faq',
    labels: {
      singular: { th: 'คำถามที่พบบ่อย', en: 'FAQ' },
      plural: { th: 'คำถามที่พบบ่อย', en: 'FAQs' },
    },
    fields: [
      text('heading', 'หัวข้อ', 'Heading'),
      {
        name: 'items',
        label: { th: 'คำถาม', en: 'Questions' },
        type: 'array',
        fields: [text('question', 'คำถาม', 'Question'), area('answer', 'คำตอบ', 'Answer')],
      },
    ],
  },
  {
    slug: 'video',
    labels: { singular: { th: 'วิดีโอ', en: 'Video' }, plural: { th: 'วิดีโอ', en: 'Videos' } },
    fields: [
      {
        name: 'url',
        label: { th: 'ลิงก์ YouTube หรือ Vimeo', en: 'YouTube or Vimeo link' },
        type: 'text',
      },
      text('caption', 'คำบรรยาย', 'Caption'),
    ],
  },
]

// Pages the shop builds itself in the backoffice (Website › Pages), served at /<locale>/<slug>
export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: {
    singular: { th: 'หน้าเว็บ', en: 'Page' },
    plural: { th: 'หน้าเว็บ', en: 'Pages' },
  },
  admin: {
    useAsTitle: 'title',
    group: GROUPS.content,
    hidden: hiddenFromNonAdmins,
    defaultColumns: ['title', 'slug', '_status'],
  },
  access: {
    read: publishedOrStaff,
    create: allow('website'),
    update: allow('website'),
    delete: allow('website'),
  },
  versions: { drafts: true },
  hooks: contentHooks,
  fields: [
    {
      name: 'title',
      label: { th: 'ชื่อหน้า', en: 'Title' },
      type: 'text',
      required: true,
      localized: true,
    },
    {
      name: 'slug',
      label: { th: 'ชื่อในลิงก์ (slug)', en: 'URL slug' },
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { position: 'sidebar' },
      validate: (value: unknown) => {
        if (typeof value !== 'string' || !PAGE_SLUG_RE.test(value))
          return 'ใช้ได้เฉพาะ a-z, 0-9 และ - (Use a-z, 0-9 and - only)'
        if (isReservedPageSlug(value))
          return 'ชื่อนี้ระบบใช้อยู่แล้ว (This path is used by the site)'
        return true
      },
    },
    {
      // Earlier slugs of this page: visitors on an old link are sent to the current one
      name: 'oldSlugs',
      label: { th: 'ลิงก์เดิม', en: 'Old slugs' },
      type: 'array',
      admin: { position: 'sidebar', readOnly: true },
      fields: [{ name: 'slug', type: 'text', required: true, index: true }],
    },
    {
      name: 'noindex',
      label: { th: 'ไม่ให้ Google เก็บหน้านี้', en: 'Hide from search engines' },
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    {
      name: 'showInNav',
      label: { th: 'แสดงในเมนู', en: 'Show in the menu' },
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    {
      name: 'navLabel',
      label: { th: 'ชื่อในเมนู', en: 'Menu label' },
      type: 'text',
      localized: true,
      admin: {
        position: 'sidebar',
        description: { th: 'เว้นว่างได้ ใช้ชื่อหน้าแทน', en: 'Optional; the title is used' },
      },
    },
    {
      name: 'navOrder',
      label: { th: 'ลำดับในเมนู', en: 'Menu order' },
      type: 'number',
      defaultValue: 0,
      admin: { position: 'sidebar' },
    },
    {
      name: 'layout',
      label: { th: 'บล็อกเนื้อหา', en: 'Content blocks' },
      type: 'blocks',
      blocks: PAGE_BLOCKS,
    },
    seoField,
  ],
}
