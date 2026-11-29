import type { Metadata } from 'next'
import Link from 'next/link'

import { BUILT_IN_KEYS, loadRoles } from '@/access/permissions'
import { Icon } from '@/backoffice/icons'
import { BO } from '@/backoffice/nav'
import { requireUser } from '@/backoffice/server'
import { RolesEditor } from '@/backoffice/ui/RolesEditor'

export const metadata: Metadata = { title: 'บทบาทและสิทธิ์ · Roles & permissions' }

// /backoffice/settings/roles: a table of permissions (rows) by role (columns). The admin ticks
// what each role may do and saves; the admin role always has everything (admins only)
export default async function RolesPage() {
  const s = await requireUser('admin')
  const { L } = s
  const [roles, users] = await Promise.all([
    loadRoles(s.payload),
    s.payload.find({
      collection: 'users',
      pagination: false,
      depth: 0,
      select: { role: true },
      ...s.as,
    }),
  ])
  const counts: Record<string, number> = {}
  for (const u of users.docs) counts[u.role] = (counts[u.role] ?? 0) + 1

  return (
    <>
      <Link className="back" href={`${BO}/settings#set-staff`}>
        <Icon name="back" />
        {L('ตั้งค่า', 'Settings')}
      </Link>
      <div className="ph" style={{ marginTop: 4 }}>
        <div>
          <h1>{L('บทบาทและสิทธิ์', 'Roles & permissions')}</h1>
          <p className="lede">
            {L(
              'ติ๊กว่าแต่ละบทบาททำอะไรได้ แล้วกดบันทึก ทีมงานจะเห็นเมนูตามสิทธิ์ที่ติ๊กไว้ทันที ผู้ดูแลระบบมีทุกสิทธิ์เสมอ',
              'Tick what each role can do, then save. Team members see the menus their role allows right away. Admins always have everything',
            )}
          </p>
        </div>
      </div>
      <RolesEditor lang={s.lang} roles={roles} counts={counts} builtIn={BUILT_IN_KEYS} />
    </>
  )
}
