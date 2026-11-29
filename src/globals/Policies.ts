import type { GlobalConfig } from 'payload'

import { allow } from '../access/permissions'
import { hiddenFromNonAdmins } from '../access/roles'
import { GROUPS } from '../collections/groups'
import { revalidateSite } from '../lib/revalidate'

// Privacy policy (PDPA) and terms of use pages. The cancellation policy lives in Booking settings.
// Plain text: a blank line starts a new paragraph, a line starting with "## " is a heading.
export const Policies: GlobalConfig = {
  slug: 'policies',
  label: { th: 'หน้านโยบาย', en: 'Policies' },
  admin: { group: GROUPS.settings, hidden: hiddenFromNonAdmins },
  access: { read: () => true, update: allow('website') },
  hooks: { afterChange: [revalidateSite] },
  fields: [
    {
      name: 'privacy',
      label: { th: 'นโยบายความเป็นส่วนตัว', en: 'Privacy policy' },
      type: 'textarea',
      localized: true,
    },
    {
      name: 'terms',
      label: { th: 'เงื่อนไขการใช้บริการ', en: 'Terms of use' },
      type: 'textarea',
      localized: true,
    },
    { name: 'updatedOn', label: { th: 'ปรับปรุงล่าสุด', en: 'Last updated' }, type: 'date' },
  ],
}
