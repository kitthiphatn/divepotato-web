import type { CollectionConfig } from 'payload'

import { allow } from '../access/permissions'
import { hiddenFromNonAdmins } from '../access/roles'
import { GROUPS } from './groups'
import { contentHooks } from './shared'

// Customer reviews shown on the home page (typed in by the shop, e.g. from Google or LINE)
export const Reviews: CollectionConfig = {
  slug: 'reviews',
  labels: {
    singular: { th: 'รีวิวลูกค้า', en: 'Review' },
    plural: { th: 'รีวิวลูกค้า', en: 'Reviews' },
  },
  admin: {
    useAsTitle: 'name',
    group: GROUPS.content,
    hidden: hiddenFromNonAdmins,
    defaultColumns: ['name', 'rating', 'source', 'published', 'order'],
  },
  access: {
    read: () => true,
    create: allow('website'),
    update: allow('website'),
    delete: allow('website'),
  },
  hooks: contentHooks,
  defaultSort: 'order',
  fields: [
    { name: 'name', label: { th: 'ชื่อลูกค้า', en: 'Name' }, type: 'text', required: true },
    {
      name: 'text',
      label: { th: 'ข้อความรีวิว', en: 'Review' },
      type: 'textarea',
      required: true,
      localized: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'rating',
          label: { th: 'ดาว', en: 'Stars' },
          type: 'number',
          min: 1,
          max: 5,
          defaultValue: 5,
        },
        {
          name: 'about',
          label: { th: 'ทริป/คอร์สที่ไป', en: 'Trip or course' },
          type: 'text',
          localized: true,
        },
        {
          name: 'source',
          label: { th: 'ที่มา', en: 'Source' },
          type: 'select',
          defaultValue: 'google',
          options: [
            { label: 'Google', value: 'google' },
            { label: 'Facebook', value: 'facebook' },
            { label: 'LINE', value: 'line' },
            { label: { th: 'อื่นๆ', en: 'Other' }, value: 'other' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'published',
          label: { th: 'แสดงบนเว็บ', en: 'Show on site' },
          type: 'checkbox',
          defaultValue: true,
        },
        { name: 'order', label: { th: 'ลำดับ', en: 'Order' }, type: 'number', defaultValue: 0 },
      ],
    },
  ],
}
