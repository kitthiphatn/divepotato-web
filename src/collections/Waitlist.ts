import type { CollectionConfig } from 'payload'

import { allow, allowAll } from '../access/permissions'
import { hiddenFromNonAdmins } from '../access/roles'
import { GROUPS } from './groups'

// "Tell me when a seat opens" on a full departure. Staff see the list per departure and are told on
// LINE when seats free up; people who left an email get one too.
export const Waitlist: CollectionConfig = {
  slug: 'waitlist',
  labels: {
    singular: { th: 'รายชื่อรอคิว', en: 'Waitlist entry' },
    plural: { th: 'รายชื่อรอคิว', en: 'Waitlist' },
  },
  admin: {
    useAsTitle: 'name',
    group: GROUPS.bookings,
    hidden: hiddenFromNonAdmins,
    defaultColumns: ['name', 'phone', 'departure', 'pax', 'status', 'createdAt'],
  },
  access: {
    read: allow('bookings.view', 'bookings.manage'),
    create: allow('bookings.manage'),
    update: allow('bookings.manage'),
    delete: allowAll('bookings.manage', 'delete'),
  },
  defaultSort: 'createdAt',
  fields: [
    {
      name: 'departure',
      label: { th: 'รอบออกเดินทาง', en: 'Departure' },
      type: 'relationship',
      relationTo: 'departures',
      required: true,
      index: true,
    },
    { name: 'name', label: { th: 'ชื่อ', en: 'Name' }, type: 'text', required: true },
    {
      type: 'row',
      fields: [
        { name: 'phone', label: { th: 'โทร', en: 'Phone' }, type: 'text', required: true },
        { name: 'lineId', label: 'LINE', type: 'text' },
        { name: 'email', label: { th: 'อีเมล', en: 'Email' }, type: 'email' },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'pax',
          label: { th: 'จำนวนคน', en: 'People' },
          type: 'number',
          min: 1,
          max: 20,
          defaultValue: 1,
        },
        {
          name: 'status',
          label: { th: 'สถานะ', en: 'Status' },
          type: 'select',
          defaultValue: 'waiting',
          options: [
            { label: { th: 'รอคิว', en: 'Waiting' }, value: 'waiting' },
            { label: { th: 'แจ้งแล้ว', en: 'Notified' }, value: 'notified' },
            { label: { th: 'จองแล้ว', en: 'Booked' }, value: 'booked' },
            { label: { th: 'ยกเลิก', en: 'Cancelled' }, value: 'cancelled' },
          ],
        },
        { name: 'locale', type: 'text', admin: { hidden: true } },
      ],
    },
    { name: 'notifiedAt', label: { th: 'แจ้งเมื่อ', en: 'Notified at' }, type: 'date' },
  ],
}
