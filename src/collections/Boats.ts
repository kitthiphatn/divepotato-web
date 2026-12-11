import type { Access, CollectionConfig } from 'payload'

import { allow } from '../access/permissions'
import { hiddenFromNonAdmins } from '../access/roles'
import { auditAfterChange, auditAfterDelete } from '../hooks/audit'
import { revalidateDeleted, revalidateDoc } from '../lib/revalidate'
import { GROUPS } from './groups'
import { galleryField, lineListField, slugField } from './shared'

export const BOAT_TYPES = ['boat', 'resort'] as const
export type BoatType = (typeof BOAT_TYPES)[number]

// Visitors see boats marked "show on website"; signed-in staff see all of them
const shownOrStaff: Access = ({ req }) => (req.user ? true : { published: { equals: true } })

// The shop's boats and resorts, shown on /boats. Departures name the boat they sail on, so a
// boat page lists its open dates and a trip page shows the boats it runs on.
export const Boats: CollectionConfig = {
  slug: 'boats',
  labels: {
    singular: { th: 'เรือ/รีสอร์ต', en: 'Boat or resort' },
    plural: { th: 'เรือและรีสอร์ต', en: 'Boats & resorts' },
  },
  admin: {
    useAsTitle: 'name',
    group: GROUPS.catalog,
    hidden: hiddenFromNonAdmins,
    defaultColumns: ['name', 'type', 'published'],
  },
  access: {
    read: shownOrStaff,
    create: allow('catalog'),
    update: allow('catalog'),
    delete: allow('catalog'),
  },
  defaultSort: 'sortOrder',
  hooks: {
    afterChange: [revalidateDoc, auditAfterChange],
    afterDelete: [revalidateDeleted, auditAfterDelete],
  },
  fields: [
    {
      name: 'name',
      label: { th: 'ชื่อ', en: 'Name' },
      type: 'text',
      required: true,
      localized: true,
    },
    slugField,
    {
      name: 'type',
      label: { th: 'ประเภท', en: 'Type' },
      type: 'select',
      required: true,
      defaultValue: 'boat',
      options: [
        { label: { th: 'เรือ', en: 'Boat' }, value: 'boat' },
        { label: { th: 'รีสอร์ต/ที่พัก', en: 'Resort' }, value: 'resort' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'published',
      label: { th: 'แสดงบนเว็บไซต์', en: 'Show on the website' },
      type: 'checkbox',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'sortOrder',
      label: { th: 'ลำดับการแสดง', en: 'Sort order' },
      type: 'number',
      defaultValue: 0,
      admin: { position: 'sidebar' },
    },
    {
      name: 'location',
      label: { th: 'ท่าเรือ/ที่ตั้ง', en: 'Home port / location' },
      type: 'text',
      localized: true,
      admin: { placeholder: 'Chumphon / Koh Tao' },
    },
    {
      name: 'summary',
      label: { th: 'คำโปรย', en: 'Summary' },
      type: 'textarea',
      localized: true,
      maxLength: 300,
    },
    {
      name: 'description',
      label: { th: 'รายละเอียด', en: 'Description' },
      type: 'textarea',
      localized: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'length',
          label: { th: 'ขนาด', en: 'Size' },
          type: 'text',
          admin: { placeholder: '28 m' },
        },
        {
          name: 'cabins',
          label: { th: 'จำนวนห้อง/ห้องพัก', en: 'Cabins / rooms' },
          type: 'number',
          min: 0,
        },
        {
          name: 'guests',
          label: { th: 'รับได้ (คน)', en: 'Guests (berths)' },
          type: 'number',
          min: 0,
        },
      ],
    },
    lineListField('facilities', { th: 'สิ่งอำนวยความสะดวก', en: 'Facilities' }),
    galleryField,
    {
      name: 'cabinPlan',
      label: { th: 'ผังห้อง/ผังเรือ', en: 'Cabin / deck plan' },
      type: 'upload',
      relationTo: 'media',
    },
  ],
}
