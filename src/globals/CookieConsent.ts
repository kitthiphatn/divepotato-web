import type { GlobalConfig } from 'payload'

import { allow } from '../access/permissions'
import { hiddenFromNonAdmins } from '../access/roles'
import { GROUPS } from '../collections/groups'
import { revalidateSite } from '../lib/revalidate'

export const CookieConsent: GlobalConfig = {
  slug: 'cookie-consent',
  label: { th: 'แบนเนอร์คุกกี้', en: 'Cookie banner' },
  admin: { group: GROUPS.settings, hidden: hiddenFromNonAdmins },
  access: { read: () => true, update: allow('website') },
  hooks: {
    afterChange: [revalidateSite],
  },
  fields: [
    {
      name: 'message',
      label: { th: 'ข้อความ', en: 'Message' },
      type: 'textarea',
      localized: true,
    },
    {
      name: 'policyUrl',
      label: { th: 'ลิงก์นโยบายความเป็นส่วนตัว', en: 'Privacy policy link' },
      type: 'text',
    },
  ],
}
