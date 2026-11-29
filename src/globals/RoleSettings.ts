import type { GlobalConfig } from 'payload'

import { clearRolesCache } from '../access/permissions'
import { adminOnly } from '../access/roles'
import { GROUPS } from '../collections/groups'

// The non-admin roles and the permissions ticked for each, edited on
// /backoffice/settings/roles. Stored as one list: [{ key, th, en, perms: [...] }]. The admin role
// is not stored: it always has everything. See src/access/permissions.ts.
export const RoleSettings: GlobalConfig = {
  slug: 'role-settings',
  label: { th: 'บทบาทและสิทธิ์', en: 'Roles & permissions' },
  admin: {
    group: GROUPS.system,
    description: {
      th: 'แก้ที่หลังบ้าน > ตั้งค่า > บทบาทและสิทธิ์ (ติ๊กสิทธิ์ได้ง่ายกว่า)',
      en: 'Edit in the backoffice under Settings > Roles & permissions (easier tick boxes)',
    },
  },
  access: { read: adminOnly, update: adminOnly },
  hooks: {
    // Access checks cache the roles for a few seconds; drop the cache so a change applies at once
    afterChange: [
      ({ doc }) => {
        clearRolesCache()
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'roles',
      label: { th: 'บทบาท', en: 'Roles' },
      type: 'json',
    },
  ],
}
