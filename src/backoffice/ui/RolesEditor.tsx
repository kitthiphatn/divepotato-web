'use client'

import { useRouter } from 'next/navigation'
import { Fragment, useState, useTransition } from 'react'

import {
  GROUP_LABEL,
  PERM_INFO,
  PERMS,
  type Perm,
  type PermGroup,
  type RoleDef,
} from '@/access/permissions'

import { saveRolesAction, type RoleInput } from '../actions/settings'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { Modal } from './Modal'
import { useToast } from './Toast'

type Row = Omit<RoleInput, 'perms'> & { perms: Perm[] }
const GROUPS: PermGroup[] = ['daily', 'content', 'danger']

// The roles table: one row per permission, one column per role. Admin is shown first and locked
// (it always has everything). Built-in roles can be renamed but not removed; a custom role can be
// removed when nobody has it.
export function RolesEditor({
  lang,
  roles,
  counts,
  builtIn,
}: {
  lang: Lang
  roles: RoleDef[]
  counts: Record<string, number>
  builtIn: string[]
}) {
  const L = translator(lang)
  const toast = useToast()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [rows, setRows] = useState<Row[]>(() => roles.map((r) => ({ ...r, perms: [...r.perms] })))
  const [dirty, setDirty] = useState(false)
  // Name dialog: a new role (index -1) or renaming the role at `i`
  const [naming, setNaming] = useState<{ i: number; th: string; en: string } | null>(null)

  const change = (next: Row[]) => {
    setRows(next)
    setDirty(true)
  }
  const toggle = (i: number, p: Perm) =>
    change(
      rows.map((r, j) =>
        j !== i
          ? r
          : { ...r, perms: r.perms.includes(p) ? r.perms.filter((x) => x !== p) : [...r.perms, p] },
      ),
    )
  // Tick or clear a whole permission row across every role
  const toggleRow = (p: Perm) => {
    const all = rows.every((r) => r.perms.includes(p))
    change(
      rows.map((r) => ({
        ...r,
        perms: all
          ? r.perms.filter((x) => x !== p)
          : r.perms.includes(p)
            ? r.perms
            : [...r.perms, p],
      })),
    )
  }
  const remove = (i: number) => change(rows.filter((_, j) => j !== i))
  const name = (r: { th: string; en: string }) => L(r.th || r.en, r.en || r.th)

  const saveName = () => {
    if (!naming) return
    const th = naming.th.trim()
    const en = naming.en.trim()
    if (!th && !en) return toast(L('ใส่ชื่อบทบาท', 'Enter a role name'), false)
    if (naming.i < 0)
      change([...rows, { key: '', th: th || en, en: en || th, perms: [], isNew: true }])
    else change(rows.map((r, j) => (j === naming.i ? { ...r, th: th || en, en: en || th } : r)))
    setNaming(null)
  }

  const save = () =>
    start(async () => {
      const res = await saveRolesAction(rows)
      toast(res.message, res.ok)
      if (res.ok) {
        setDirty(false)
        router.refresh()
      }
    })

  return (
    <>
      <div className="rtools">
        <p className="hint">
          {L(
            'กดชื่อสิทธิ์เพื่อติ๊กหรือล้างทั้งแถว · บทบาทตั้งต้นเปลี่ยนชื่อได้แต่ลบไม่ได้',
            'Tap a permission name to tick or clear its row · built-in roles can be renamed, not removed',
          )}
        </p>
        <button
          className="btn o"
          type="button"
          disabled={pending}
          onClick={() => setNaming({ i: -1, th: '', en: '' })}
        >
          <Icon name="plus" />
          {L('เพิ่มบทบาท', 'Add role')}
        </button>
      </div>
      <div className="card p0 rolesbox">
        <div className="rgwrap">
          <table className="rgrid">
            <caption className="sr">{L('สิทธิ์ของแต่ละบทบาท', 'Permissions by role')}</caption>
            <thead>
              <tr>
                <th scope="col" className="rp">
                  {L('สิทธิ์', 'Permission')}
                </th>
                <th scope="col" className="rc adm">
                  <span className="rn">{L('ผู้ดูแลระบบ', 'Admin')}</span>
                  <small>
                    {L(`${counts.admin ?? 0} คน`, `${counts.admin ?? 0} people`)} ·{' '}
                    {L('ทุกสิทธิ์', 'everything')}
                  </small>
                </th>
                {rows.map((r, i) => {
                  const n = r.isNew ? 0 : (counts[r.key] ?? 0)
                  const fixed = builtIn.includes(r.key)
                  return (
                    <th scope="col" className="rc" key={r.key || `new-${i}`}>
                      <span className="rn">{name(r)}</span>
                      <small>{r.isNew ? L('ใหม่', 'new') : L(`${n} คน`, `${n} people`)}</small>
                      <span className="ra">
                        <button
                          className="ibtn"
                          type="button"
                          title={L('เปลี่ยนชื่อ', 'Rename')}
                          aria-label={L(`เปลี่ยนชื่อบทบาท ${name(r)}`, `Rename role ${name(r)}`)}
                          onClick={() => setNaming({ i, th: r.th, en: r.en })}
                        >
                          <Icon name="edit" />
                        </button>
                        {!fixed && (
                          <button
                            className="ibtn"
                            type="button"
                            disabled={n > 0}
                            title={
                              n > 0
                                ? L('มีทีมงานใช้บทบาทนี้อยู่ ลบไม่ได้', 'In use, cannot remove')
                                : L('ลบบทบาท', 'Remove role')
                            }
                            aria-label={L(`ลบบทบาท ${name(r)}`, `Remove role ${name(r)}`)}
                            onClick={() => remove(i)}
                          >
                            <Icon name="trash" />
                          </button>
                        )}
                      </span>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {GROUPS.map((g) => (
                <Fragment key={g}>
                  <tr className="rg">
                    <th scope="colgroup" colSpan={rows.length + 2}>
                      {L(GROUP_LABEL[g][0], GROUP_LABEL[g][1])}
                    </th>
                  </tr>
                  {PERMS.filter((p) => PERM_INFO[p].group === g).map((p) => {
                    const info = PERM_INFO[p]
                    return (
                      <tr key={p}>
                        <th scope="row" className="rp">
                          <button
                            type="button"
                            className="rpn"
                            title={L('ติ๊ก/ล้างทั้งแถว', 'Tick or clear the whole row')}
                            onClick={() => toggleRow(p)}
                          >
                            {L(info.th, info.en)}
                          </button>
                          <small>{L(info.dth, info.den)}</small>
                        </th>
                        <td className="rc adm">
                          <Icon name="check" />
                          <span className="sr">{L('ได้', 'Yes')}</span>
                        </td>
                        {rows.map((r, i) => (
                          <td className="rc" key={r.key || `new-${i}`}>
                            <input
                              type="checkbox"
                              checked={r.perms.includes(p)}
                              disabled={pending}
                              aria-label={`${name(r)}: ${L(info.th, info.en)}`}
                              onChange={() => toggle(i, p)}
                            />
                          </td>
                        ))}
                      </tr>
                    )
                  })}
                </Fragment>
              ))}
              <tr className="rg">
                <th scope="colgroup" colSpan={rows.length + 2}>
                  {L('เฉพาะผู้ดูแลระบบ', 'Admin only')}
                </th>
              </tr>
              <tr>
                <th scope="row" className="rp">
                  <span className="rpn">
                    {L('ตั้งค่า ทีมงาน และสิทธิ์', 'Settings, team and permissions')}
                  </span>
                  <small>
                    {L(
                      'ตั้งค่าการจองและการรับเงิน เพิ่มทีมงาน กำหนดบทบาท และดูบันทึกการแก้ไข ให้ได้เฉพาะผู้ดูแลระบบ เพื่อไม่ให้ใครเพิ่มสิทธิ์ให้ตัวเองได้',
                      'Booking and payment settings, team, roles and the audit log stay with admins so nobody can raise their own access',
                    )}
                  </small>
                </th>
                <td className="rc adm">
                  <Icon name="check" />
                  <span className="sr">{L('ได้', 'Yes')}</span>
                </td>
                {rows.map((r, i) => (
                  <td className="rc no" key={r.key || `new-${i}`}>
                    <span aria-hidden>–</span>
                    <span className="sr">{L('ไม่ได้', 'No')}</span>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {dirty && (
        <div className="savebar">
          <button className="btn y lg" type="button" disabled={pending} onClick={save}>
            <Icon name="check" />
            {L('บันทึกสิทธิ์', 'Save permissions')}
          </button>
        </div>
      )}

      {naming && (
        <Modal
          onClose={() => setNaming(null)}
          label={naming.i < 0 ? L('เพิ่มบทบาท', 'Add role') : L('เปลี่ยนชื่อบทบาท', 'Rename role')}
        >
          <h3>
            {naming.i < 0 ? L('เพิ่มบทบาท', 'Add a role') : L('เปลี่ยนชื่อบทบาท', 'Rename role')}
          </h3>
          <p className="s">
            {naming.i < 0
              ? L(
                  'เช่น แคชเชียร์ หรือ ผู้จัดการร้าน แล้วติ๊กสิทธิ์ในคอลัมน์ใหม่',
                  'For example Cashier or Shop manager, then tick its permissions in the new column',
                )
              : L(
                  'ชื่อที่ทีมงานเห็นในเมนูและหน้าตั้งค่า',
                  'The name the team sees in the menu and settings',
                )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              saveName()
            }}
          >
            <label className="field">
              <span>{L('ชื่อภาษาไทย', 'Thai name')}</span>
              <input
                className="inp"
                value={naming.th}
                autoFocus
                maxLength={40}
                onChange={(e) => setNaming((x) => x && { ...x, th: e.target.value })}
              />
            </label>
            <label className="field">
              <span>{L('ชื่อภาษาอังกฤษ', 'English name')}</span>
              <input
                className="inp"
                value={naming.en}
                maxLength={40}
                onChange={(e) => setNaming((x) => x && { ...x, en: e.target.value })}
              />
            </label>
            <div className="acts">
              <button className="btn o" type="button" onClick={() => setNaming(null)}>
                {L('ยกเลิก', 'Cancel')}
              </button>
              <button className="btn y" type="submit">
                <Icon name="check" />
                {naming.i < 0 ? L('เพิ่มบทบาท', 'Add role') : L('ตกลง', 'OK')}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
