import type { Access, Payload } from 'payload'

import { ADMIN, roleOf } from './roles'

// What a role can do in the backoffice. The admin role always has every permission and is the
// only one that manages settings, users and roles; the others get the permissions an admin
// ticks on /backoffice/settings/roles (stored in the `role-settings` global).
export const PERMS = [
  'bookings.view',
  'bookings.manage',
  'customers',
  'departures.edit',
  'departures.create',
  'orders',
  'catalog',
  'products',
  'website',
  'delete',
] as const
export type Perm = (typeof PERMS)[number]

export const isPerm = (v: unknown): v is Perm => (PERMS as readonly unknown[]).includes(v)

export type PermGroup = 'daily' | 'content' | 'danger'

// Labels and one-line descriptions for the roles page, grouped as they are shown
export const PERM_INFO: Record<
  Perm,
  { group: PermGroup; th: string; en: string; dth: string; den: string }
> = {
  'bookings.view': {
    group: 'daily',
    th: 'ดูการจองและรอบออกเดินทาง',
    en: 'View bookings and departures',
    dth: 'หน้าวันนี้ ปฏิทินรอบออกเดินทาง และใบรายชื่อผู้ร่วมทริป',
    den: 'Today, the departures calendar and trip manifests',
  },
  'bookings.manage': {
    group: 'daily',
    th: 'จัดการการจองและการชำระเงิน',
    en: 'Manage bookings and payments',
    dth: 'รับจอง แก้ไขการจอง ตรวจสลิป บันทึกการชำระเงิน ส่งออกรายงาน',
    den: 'Take and change bookings, check slips, record payments, export reports',
  },
  customers: {
    group: 'daily',
    th: 'ข้อมูลลูกค้า',
    en: 'Customers',
    dth: 'ดู เพิ่ม และแก้ไขข้อมูลลูกค้า',
    den: 'View, add and edit customers',
  },
  'departures.edit': {
    group: 'daily',
    th: 'แก้ไขรอบออกเดินทาง',
    en: 'Edit departures',
    dth: 'ที่นั่ง เรือ สถานะ และหมายเหตุของรอบที่มีอยู่',
    den: 'Seats, boat, status and notes of existing departures',
  },
  'departures.create': {
    group: 'daily',
    th: 'เพิ่มรอบออกเดินทางใหม่',
    en: 'Add departures',
    dth: 'เปิดรอบทริปหรือคอร์สใหม่ให้ลูกค้าจอง',
    den: 'Open new trip or course dates for booking',
  },
  orders: {
    group: 'daily',
    th: 'คำสั่งซื้อร้านค้า',
    en: 'Shop orders',
    dth: 'ตรวจสลิป แพ็กของ จัดส่ง และส่งออกรายการคำสั่งซื้อ',
    den: 'Check slips, pack, ship and export shop orders',
  },
  catalog: {
    group: 'content',
    th: 'ทริป คอร์ส และจุดดำน้ำ',
    en: 'Trips, courses and dive sites',
    dth: 'เพิ่มและแก้ไขรายละเอียด ราคา และรูปของทริปและคอร์ส',
    den: 'Add and edit trip and course details, prices and photos',
  },
  products: {
    group: 'content',
    th: 'สินค้าและอุปกรณ์ให้เช่า',
    en: 'Products and rental gear',
    dth: 'เพิ่มและแก้ไขสินค้า ไซซ์ สต็อก และอุปกรณ์ให้เช่า',
    den: 'Add and edit products, sizes, stock and rental gear',
  },
  website: {
    group: 'content',
    th: 'หน้าเว็บไซต์และบทความ',
    en: 'Website and articles',
    dth: 'สไลด์หน้าแรก บทความ FAQ ประกาศ ป๊อปอัป และคลังรูปภาพ',
    den: 'Home slides, articles, FAQ, announcements, popup and the photo library',
  },
  delete: {
    group: 'danger',
    th: 'ลบข้อมูล',
    en: 'Delete records',
    dth: 'ลบการจอง ลูกค้า การชำระเงิน คำสั่งซื้อ รอบออกเดินทาง สินค้า และรูปภาพ (ในหมวดที่มีสิทธิ์)',
    den: 'Delete bookings, customers, payments, orders, departures, products and photos (in areas the role can use)',
  },
}

export const GROUP_LABEL: Record<PermGroup, readonly [string, string]> = {
  daily: ['งานประจำวัน', 'Daily work'],
  content: ['เนื้อหาและสินค้า', 'Content and products'],
  danger: ['สิทธิ์พิเศษ', 'Special'],
}

export type RoleDef = { key: string; th: string; en: string; perms: Perm[] }

// The built-in roles. Their keys are fixed (they can't be deleted) but an admin can rename them
// and change their ticks. These defaults match what each role could do before the roles page.
export const BUILT_IN_ROLES: RoleDef[] = [
  {
    key: 'editor',
    th: 'บรรณาธิการ',
    en: 'Editor',
    perms: ['catalog', 'products', 'website'],
  },
  {
    key: 'staff',
    th: 'พนักงาน',
    en: 'Staff',
    perms: ['bookings.view', 'bookings.manage', 'customers', 'departures.edit', 'orders'],
  },
  { key: 'guide', th: 'ไกด์/ครู', en: 'Guide', perms: ['bookings.view'] },
]
export const BUILT_IN_KEYS = [ADMIN, ...BUILT_IN_ROLES.map((r) => r.key)]

export const ADMIN_ROLE = { key: ADMIN, th: 'ผู้ดูแลระบบ', en: 'Admin', perms: [...PERMS] }

// Cleans what is stored in the global: drops unknown permissions, duplicate or invalid keys and
// any entry for the admin role, and puts back a built-in role that went missing
export function normalizeRoles(raw: unknown): RoleDef[] {
  const list = Array.isArray(raw) ? raw : []
  const seen = new Set<string>([ADMIN])
  const out: RoleDef[] = []
  for (const r of list) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    const key = typeof o.key === 'string' ? o.key.trim() : ''
    if (!/^[a-z][a-z0-9_-]{1,31}$/.test(key) || seen.has(key)) continue
    seen.add(key)
    const builtIn = BUILT_IN_ROLES.find((b) => b.key === key)
    out.push({
      key,
      th: (typeof o.th === 'string' && o.th.trim()) || builtIn?.th || key,
      en: (typeof o.en === 'string' && o.en.trim()) || builtIn?.en || key,
      perms: Array.isArray(o.perms) ? PERMS.filter((p) => (o.perms as unknown[]).includes(p)) : [],
    })
  }
  for (const b of BUILT_IN_ROLES) if (!seen.has(b.key)) out.push({ ...b, perms: [...b.perms] })
  return out
}

// The roles are read on every access check, so they are cached for a few seconds in this
// process and dropped as soon as the global is saved (see RoleSettings' afterChange hook)
const TTL_MS = 5_000
let cache: { at: number; roles: RoleDef[] } | null = null

export const clearRolesCache = () => {
  cache = null
}

export async function loadRoles(payload: Payload): Promise<RoleDef[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.roles
  let raw: unknown = null
  try {
    const g = await payload.findGlobal({ slug: 'role-settings', depth: 0, overrideAccess: true })
    raw = (g as { roles?: unknown }).roles
  } catch {
    // Before the migration has run there is no table yet: fall back to the built-in roles
  }
  const roles = normalizeRoles(raw)
  cache = { at: Date.now(), roles }
  return roles
}

// Every role, admin first, for pickers and labels
export async function allRoles(payload: Payload): Promise<RoleDef[]> {
  return [ADMIN_ROLE, ...(await loadRoles(payload))]
}

export async function roleDef(payload: Payload, user: unknown): Promise<RoleDef | null> {
  const key = roleOf(user)
  if (!key) return null
  if (key === ADMIN) return ADMIN_ROLE
  return (await loadRoles(payload)).find((r) => r.key === key) ?? null
}

export async function permsOf(payload: Payload, user: unknown): Promise<Set<Perm>> {
  const def = await roleDef(payload, user)
  return new Set(def?.perms ?? [])
}

// Collection/global access: allowed when the user has any of these permissions
export const allow =
  (...perms: Perm[]): Access =>
  async ({ req: { user, payload } }) => {
    if (!user) return false
    const mine = await permsOf(payload, user)
    return perms.some((p) => mine.has(p))
  }

// Allowed only when the user has every one of these permissions (e.g. an area plus `delete`)
export const allowAll =
  (...perms: Perm[]): Access =>
  async ({ req: { user, payload } }) => {
    if (!user) return false
    const mine = await permsOf(payload, user)
    return perms.every((p) => mine.has(p))
  }
