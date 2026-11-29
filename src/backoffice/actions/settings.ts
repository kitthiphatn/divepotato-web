'use server'

// Booking settings (seat hold, cancellation policy, payment provider and methods, bank
// account for transfers, shop delivery rules, LINE settings stored for later) and staff roles. Admin only, saved through the Local API as the signed-in admin.
import { revalidatePath } from 'next/cache'

import { PAY_METHODS, PROVIDERS, type PayMethod, type ProviderId } from '@/lib/payments/types'
import { isValidUsername, normalizeUsername, USERNAME_MAX } from '@/lib/username'
import {
  allRoles,
  BUILT_IN_KEYS,
  clearRolesCache,
  isPerm,
  loadRoles,
  type RoleDef,
} from '@/access/permissions'
import { ADMIN } from '@/access/roles'

import { BO } from '../nav'
import { textToLexical } from '../richtext'
import { actionUser, errorMessage, isSession, type ActionResult, type Session } from '../server'

export type SettingsInput = {
  holdMinutes: number
  cancellation: { th: string; en: string }
  cancellationDirty: { th: boolean; en: boolean }
  paymentProvider: ProviderId
  payMethods: PayMethod[]
  bankName: string
  accountName: string
  accountNumber: string
  pickupEnabled: boolean
  shippingEnabled: boolean
  shippingFee: number
  freeShippingMin: number
  lineChannelToken: string
  lineTarget: string
  notifyEmail: string
  dailySummary: boolean
  dailySummaryHour: number
  reminderDays: number
}

const opt = (v: string) => v.trim() || null

export async function saveSettingsAction(v: SettingsInput): Promise<ActionResult> {
  const s = await actionUser('admin')
  if (!isSession(s)) return s
  const { L } = s
  const holdMinutes = Math.round(Number(v.holdMinutes))
  if (!(holdMinutes >= 1 && holdMinutes <= 1440))
    return {
      ok: false,
      message: L('เวลาจองที่นั่งต้องอยู่ระหว่าง 1-1440 นาที', 'Seat hold must be 1-1440 minutes'),
    }
  const email = v.notifyEmail.trim()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { ok: false, message: L('อีเมลแจ้งเตือนไม่ถูกต้อง', 'Invalid notification email') }
  if (!PROVIDERS.includes(v.paymentProvider))
    return { ok: false, message: L('เลือกผู้ให้บริการรับชำระเงิน', 'Choose a payment provider') }
  const payMethods = PAY_METHODS.filter((m) => v.payMethods.includes(m))
  if (!payMethods.length)
    return {
      ok: false,
      message: L('เปิดอย่างน้อยหนึ่งช่องทางชำระเงิน', 'Turn on at least one payment method'),
    }
  const shippingFee = Math.round(Number(v.shippingFee))
  const freeShippingMin = Math.round(Number(v.freeShippingMin) || 0)
  if (!(shippingFee >= 0 && shippingFee <= 100000) || !(freeShippingMin >= 0))
    return { ok: false, message: L('ค่าส่งไม่ถูกต้อง', 'Invalid shipping fee') }
  const policy = (locale: 'th' | 'en') =>
    v.cancellationDirty[locale] ? { cancellationPolicy: textToLexical(v.cancellation[locale]) } : {}
  try {
    await s.payload.updateGlobal({
      slug: 'booking-settings',
      locale: 'th',
      depth: 0,
      data: {
        holdMinutes,
        ...policy('th'),
        paymentProvider: v.paymentProvider,
        payMethods,
        bankName: opt(v.bankName),
        accountName: opt(v.accountName),
        accountNumber: opt(v.accountNumber),
        pickupEnabled: Boolean(v.pickupEnabled),
        shippingEnabled: Boolean(v.shippingEnabled),
        shippingFee,
        freeShippingMin,
        lineChannelToken: opt(v.lineChannelToken),
        lineTarget: opt(v.lineTarget),
        notifyEmail: email || null,
        dailySummary: v.dailySummary !== false,
        dailySummaryHour: Math.min(23, Math.max(0, Math.round(Number(v.dailySummaryHour) || 0))),
        reminderDays: Math.min(14, Math.max(0, Math.round(Number(v.reminderDays) || 0))),
      },
      ...s.as,
    })
    if (v.cancellationDirty.en)
      await s.payload.updateGlobal({
        slug: 'booking-settings',
        locale: 'en',
        depth: 0,
        data: policy('en'),
        ...s.as,
      })
    revalidatePath(BO, 'layout')
    return { ok: true, message: L('บันทึกการตั้งค่าแล้ว', 'Settings saved') }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

const roleKeys = async (s: Session) => (await allRoles(s.payload)).map((r) => r.key)

export async function setRoleAction(userId: number, role: string): Promise<ActionResult> {
  const s = await actionUser('admin')
  if (!isSession(s)) return s
  const { L } = s
  if (!(await roleKeys(s)).includes(role))
    return { ok: false, message: L('ไม่มีบทบาทนี้', 'Unknown role') }
  if (userId === s.user.id)
    return {
      ok: false,
      message: L('เปลี่ยนบทบาทของตัวเองไม่ได้', "You can't change your own role"),
    }
  try {
    const u = await s.payload.update({
      collection: 'users',
      id: userId,
      data: { role },
      depth: 0,
      ...s.as,
    })
    revalidatePath(BO, 'layout')
    return {
      ok: true,
      message: L(
        `เปลี่ยนบทบาทของ ${u.name || u.email} แล้ว`,
        `Role updated for ${u.name || u.email}`,
      ),
    }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

export type StaffInput = {
  name: string
  email: string
  username: string
  role: string
  password: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Checks a username's characters and that no other account uses it; returns an error message
async function usernameProblem(s: Session, username: string, exceptId?: number) {
  const { L } = s
  if (!username) return L('ใส่ชื่อผู้ใช้', 'Enter a username')
  if (!isValidUsername(username))
    return L(
      `ชื่อผู้ใช้ใช้ได้เฉพาะ a-z พิมพ์เล็ก ตัวเลข และ . _ - (ไม่เกิน ${USERNAME_MAX} ตัว)`,
      `Usernames use lowercase a-z, 0-9 and . _ - only (up to ${USERNAME_MAX} characters)`,
    )
  const taken = await s.payload.count({
    collection: 'users',
    where: {
      username: { equals: username },
      ...(exceptId ? { id: { not_equals: exceptId } } : {}),
    },
    ...s.as,
  })
  if (taken.totalDocs) return L('ชื่อผู้ใช้นี้มีคนใช้แล้ว', 'This username is already taken')
  return null
}

// Admins add a team member with a temporary password (shared with them in person or on LINE)
export async function createStaffAction(v: StaffInput): Promise<ActionResult> {
  const s = await actionUser('admin')
  if (!isSession(s)) return s
  const { L } = s
  const name = v.name.trim()
  const email = v.email.trim().toLowerCase()
  const username = normalizeUsername(v.username)
  if (!name) return { ok: false, message: L('ใส่ชื่อ', 'Enter a name') }
  if (!EMAIL_RE.test(email)) return { ok: false, message: L('อีเมลไม่ถูกต้อง', 'Invalid email') }
  if (!(await roleKeys(s)).includes(v.role))
    return { ok: false, message: L('เลือกบทบาท', 'Pick a role') }
  if (v.password.length < 8)
    return {
      ok: false,
      message: L('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร', 'Use at least 8 characters'),
    }
  try {
    const taken = await s.payload.count({
      collection: 'users',
      where: { email: { equals: email } },
      ...s.as,
    })
    if (taken.totalDocs)
      return { ok: false, message: L('อีเมลนี้มีบัญชีแล้ว', 'This email already has an account') }
    const problem = await usernameProblem(s, username)
    if (problem) return { ok: false, message: problem }
    const u = await s.payload.create({
      collection: 'users',
      data: { name, email, username, role: v.role, password: v.password },
      depth: 0,
      ...s.as,
    })
    revalidatePath(BO, 'layout')
    return {
      ok: true,
      id: u.id,
      message: L(`เพิ่ม ${name} เข้าทีมแล้ว`, `${name} added to the team`),
    }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

// Admins rename an account's username (the email stays as it is and still works to sign in)
export async function setUsernameAction(userId: number, value: string): Promise<ActionResult> {
  const s = await actionUser('admin')
  if (!isSession(s)) return s
  const { L } = s
  const username = normalizeUsername(value)
  try {
    const problem = await usernameProblem(s, username, userId)
    if (problem) return { ok: false, message: problem }
    const u = await s.payload.update({
      collection: 'users',
      id: userId,
      data: { username },
      depth: 0,
      ...s.as,
    })
    revalidatePath(BO, 'layout')
    return {
      ok: true,
      message: L(
        `${u.name || u.email} เข้าสู่ระบบด้วย ${u.username} ได้แล้ว`,
        `${u.name || u.email} can now sign in as ${u.username}`,
      ),
    }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

// Admins set a new temporary password for someone who forgot theirs
export async function setPasswordAction(userId: number, password: string): Promise<ActionResult> {
  const s = await actionUser('admin')
  if (!isSession(s)) return s
  const { L } = s
  if (password.length < 8)
    return {
      ok: false,
      message: L('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร', 'Use at least 8 characters'),
    }
  try {
    const u = await s.payload.update({
      collection: 'users',
      id: userId,
      data: { password },
      depth: 0,
      ...s.as,
    })
    return {
      ok: true,
      message: L(
        `ตั้งรหัสผ่านใหม่ให้ ${u.name || u.email} แล้ว`,
        `New password set for ${u.name || u.email}`,
      ),
    }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

export type RoleInput = { key: string; th: string; en: string; perms: string[]; isNew?: boolean }

// A role key from its English (or Thai) name: "Front desk" -> "front-desk"
const keyFrom = (v: RoleInput) => {
  const base = (v.en || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return /^[a-z]/.test(base) ? base.slice(0, 24) : `role-${Date.now().toString(36)}`
}

// Admins save the whole roles table from /backoffice/settings/roles: names and ticked permissions
// of every non-admin role, new roles, and removed custom roles (only when nobody has them)
export async function saveRolesAction(input: RoleInput[]): Promise<ActionResult> {
  const s = await actionUser(ADMIN)
  if (!isSession(s)) return s
  const { L } = s
  const before = await loadRoles(s.payload)
  const out: RoleDef[] = []
  const keys = new Set<string>([ADMIN])
  for (const r of input) {
    const th = r.th.trim()
    const en = r.en.trim()
    if (!th && !en)
      return { ok: false, message: L('ตั้งชื่อบทบาทให้ครบ', 'Give every role a name') }
    let key = r.isNew ? keyFrom(r) : r.key
    if (r.isNew) {
      let n = 2
      const base = key
      while (keys.has(key) || before.some((b) => b.key === key)) key = `${base}-${n++}`
    } else if (!before.some((b) => b.key === key)) {
      return {
        ok: false,
        message: L(
          'ข้อมูลบทบาทเปลี่ยนไปแล้ว รีเฟรชหน้าแล้วลองใหม่',
          'Roles changed, reload and try again',
        ),
      }
    }
    if (keys.has(key)) continue
    keys.add(key)
    out.push({ key, th: th || en, en: en || th, perms: r.perms.filter(isPerm) })
  }
  // Built-in roles can't be removed; a custom role can only go when no account uses it
  const removed = before.filter((b) => !keys.has(b.key))
  for (const r of removed) {
    if (BUILT_IN_KEYS.includes(r.key))
      return { ok: false, message: L('ลบบทบาทตั้งต้นไม่ได้', "Built-in roles can't be removed") }
    const used = await s.payload.count({
      collection: 'users',
      where: { role: { equals: r.key } },
      ...s.as,
    })
    if (used.totalDocs)
      return {
        ok: false,
        message: L(
          `ยังมีทีมงาน ${used.totalDocs} คนใช้บทบาท "${r.th}" อยู่ เปลี่ยนบทบาทของเขาก่อนแล้วค่อยลบ`,
          `${used.totalDocs} team member(s) still have "${r.en}". Change their role first`,
        ),
      }
  }
  try {
    await s.payload.updateGlobal({ slug: 'role-settings', data: { roles: out }, depth: 0, ...s.as })
    clearRolesCache()
    revalidatePath(BO, 'layout')
    return { ok: true, message: L('บันทึกบทบาทและสิทธิ์แล้ว', 'Roles and permissions saved') }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

// "ส่งทดสอบ": sends tomorrow's summary to the LINE target now
export async function testDailySummaryAction(): Promise<ActionResult> {
  const s = await actionUser('admin')
  if (!isSession(s)) return s
  const { sendDailySummary } = await import('@/lib/jobs')
  const tomorrow = new Date(Date.now() + 864e5)
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(tomorrow)
  const r = await sendDailySummary(s.payload, ymd)
  return r.ok
    ? { ok: true, message: s.L('ส่งสรุปเข้า LINE แล้ว', 'Summary sent to LINE') }
    : {
        ok: false,
        message: s.L(
          `ส่งไม่สำเร็จ: ${r.error ?? ''} (บันทึก token และ ID ก่อนกดทดสอบ)`,
          `Not sent: ${r.error ?? ''} (save the token and ID first)`,
        ),
      }
}
