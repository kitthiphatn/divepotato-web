import type { CollectionConfig } from 'payload'

import { allow, allowAll } from '../access/permissions'
import { hiddenFromNonAdmins } from '../access/roles'
import { GROUPS } from './groups'

// Promo codes for trip/course bookings, shop orders or both. Uses are counted from the bookings
// and orders that carry the code (expired and cancelled ones don't count), so nothing drifts.
export const DiscountCodes: CollectionConfig = {
  slug: 'discount-codes',
  labels: {
    singular: { th: 'โค้ดส่วนลด', en: 'Discount code' },
    plural: { th: 'โค้ดส่วนลด', en: 'Discount codes' },
  },
  admin: {
    useAsTitle: 'code',
    group: GROUPS.shop,
    hidden: hiddenFromNonAdmins,
    defaultColumns: ['code', 'kind', 'value', 'appliesTo', 'active'],
  },
  access: {
    read: allow('products', 'bookings.manage'),
    create: allow('products'),
    update: allow('products'),
    delete: allowAll('products', 'delete'),
  },
  hooks: {
    beforeChange: [
      ({ data }) => ({
        ...data,
        code: typeof data.code === 'string' ? data.code.trim().toUpperCase() : data.code,
      }),
    ],
  },
  fields: [
    {
      name: 'code',
      label: { th: 'โค้ด', en: 'Code' },
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    { name: 'label', label: { th: 'คำอธิบาย', en: 'Description' }, type: 'text' },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          label: { th: 'ประเภท', en: 'Type' },
          type: 'select',
          required: true,
          defaultValue: 'percent',
          options: [
            { label: { th: 'ลดเป็น %', en: 'Percent' }, value: 'percent' },
            { label: { th: 'ลดเป็นบาท', en: 'Amount (THB)' }, value: 'amount' },
          ],
        },
        {
          name: 'value',
          label: { th: 'ส่วนลด', en: 'Value' },
          type: 'number',
          required: true,
          min: 0,
        },
        {
          name: 'appliesTo',
          label: { th: 'ใช้กับ', en: 'Applies to' },
          type: 'select',
          required: true,
          defaultValue: 'all',
          options: [
            { label: { th: 'ทุกอย่าง', en: 'Everything' }, value: 'all' },
            { label: { th: 'ทริปและคอร์ส', en: 'Trips and courses' }, value: 'bookings' },
            { label: { th: 'ร้านค้า', en: 'Shop' }, value: 'shop' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'minSpend',
          label: { th: 'ยอดขั้นต่ำ (บาท)', en: 'Minimum spend' },
          type: 'number',
          min: 0,
        },
        {
          name: 'maxUses',
          label: { th: 'ใช้ได้สูงสุด (ครั้ง)', en: 'Max uses' },
          type: 'number',
          min: 0,
        },
        { name: 'startsAt', label: { th: 'เริ่ม', en: 'Starts' }, type: 'date' },
        { name: 'endsAt', label: { th: 'สิ้นสุด', en: 'Ends' }, type: 'date' },
      ],
    },
    {
      name: 'active',
      label: { th: 'เปิดใช้', en: 'Active' },
      type: 'checkbox',
      defaultValue: true,
    },
  ],
}
