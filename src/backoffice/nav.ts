import type { Perm } from '@/access/permissions'
import { ADMIN } from '@/access/roles'

// What a screen or action needs: a permission, any of several, or the admin role
export type Need = Perm | Perm[] | typeof ADMIN
export type Can = { isAdmin: boolean; can: (perm: Perm) => boolean }

export const meets = (s: Can, need?: Need) => {
  if (!need || s.isAdmin) return true
  if (need === ADMIN) return false
  return (Array.isArray(need) ? need : [need]).some((p) => s.can(p))
}

export const BO = '/backoffice'

export type NavKey =
  'today' | 'bookings' | 'departures' | 'customers' | 'trips' | 'website' | 'shop' | 'settings'

export type NavItem = {
  key: NavKey
  href: string
  icon: string
  th: string
  en: string
  short?: readonly [string, string]
  group: 0 | 1 | 2
  need: Need
}

// Left nav as in the prototype. Each item names the permission(s) that let a role use it.
export const NAV: NavItem[] = [
  {
    key: 'today',
    href: BO,
    icon: 'today',
    th: 'วันนี้',
    en: 'Today',
    group: 0,
    need: 'bookings.view',
  },
  {
    key: 'bookings',
    href: `${BO}/bookings`,
    icon: 'ticket',
    th: 'การจอง',
    en: 'Bookings',
    group: 0,
    need: 'bookings.manage',
  },
  {
    key: 'departures',
    href: `${BO}/departures`,
    icon: 'cal',
    th: 'รอบออกเดินทาง',
    en: 'Departures',
    short: ['รอบเดินทาง', 'Departures'],
    group: 0,
    need: ['bookings.view', 'departures.edit', 'departures.create'],
  },
  {
    key: 'customers',
    href: `${BO}/customers`,
    icon: 'users',
    th: 'ลูกค้า',
    en: 'Customers',
    group: 0,
    need: 'customers',
  },
  {
    key: 'trips',
    href: `${BO}/trips`,
    icon: 'map',
    th: 'ทริปและคอร์ส',
    en: 'Trips & courses',
    short: ['ทริป/คอร์ส', 'Trips'],
    group: 1,
    need: 'catalog',
  },
  {
    key: 'website',
    href: `${BO}/website`,
    icon: 'globe',
    th: 'หน้าเว็บไซต์',
    en: 'Website',
    short: ['เว็บไซต์', 'Website'],
    group: 1,
    need: 'website',
  },
  {
    key: 'shop',
    href: `${BO}/shop`,
    icon: 'bag',
    th: 'ร้านค้า',
    en: 'Shop',
    group: 1,
    // Orders, products and rental gear are separate tabs, each behind its own permission
    need: ['orders', 'products'],
  },
  {
    key: 'settings',
    href: `${BO}/settings`,
    icon: 'sliders',
    th: 'ตั้งค่า',
    en: 'Settings',
    group: 2,
    need: ADMIN,
  },
]

// Tabs of the Website section (/backoffice/website?tab=...)
export const WEB_TABS = [
  'slides',
  'home',
  'articles',
  'ann',
  'popup',
  'about',
  'faq',
  'reviews',
  'policies',
  'cookie',
  'site',
  'media',
] as const
export type WebTab = (typeof WEB_TABS)[number]

export const navFor = (s: Can) => NAV.filter((n) => meets(s, n.need))

// Where a role lands after signing in: Today when it can see bookings, else its first screen.
// A role with nothing ticked has no screen, so it goes back to the login page with a message.
export const homeFor = (s: Can) => navFor(s)[0]?.href ?? `${BO}/login?error=role`

export function navKeyOf(pathname: string): NavKey {
  const seg = pathname.replace(/^\/backoffice\/?/, '').split('/')[0]
  return (NAV.find((n) => n.key === seg)?.key ?? 'today') as NavKey
}
