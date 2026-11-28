// Server-side helpers for the backoffice: Payload client, signed-in user, language and theme.
// Every page and server action goes through `requireUser`, and passes the user with
// `overrideAccess: false` to the Local API so the collection access rules apply.
import config from '@payload-config'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { roleDef, type Perm, type RoleDef } from '@/access/permissions'
import { ADMIN, type Role } from '@/access/roles'
import type { User } from '@/payload-types'

import { isLang, LANG_COOKIE, THEME_COOKIE, translator, type Lang } from './i18n'
import { BO, homeFor, meets, type Need } from './nav'

export type { Need }

export const payloadClient = () => getPayload({ config })

export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value
  return isLang(v) ? v : 'th'
}

export async function getTheme(): Promise<'light' | 'dark' | null> {
  const v = (await cookies()).get(THEME_COOKIE)?.value
  return v === 'light' || v === 'dark' ? v : null
}

export async function currentUser() {
  const payload = await payloadClient()
  const { user } = await payload.auth({ headers: await headers() })
  return { payload, user: (user as User | null) ?? null }
}

export type Session = {
  payload: Awaited<ReturnType<typeof payloadClient>>
  user: User
  role: Role
  // The role's names and ticked permissions (admin: all)
  roleInfo: RoleDef
  isAdmin: boolean
  can: (perm: Perm) => boolean
  lang: Lang
  L: ReturnType<typeof translator>
  // Local API options that apply the signed-in user's access rules
  as: { user: User; overrideAccess: false }
}

export async function sessionFor(user: User | null): Promise<Omit<Session, 'lang' | 'L'> | null> {
  if (!user) return null
  const payload = await payloadClient()
  const def = await roleDef(payload, user)
  if (!def) return null
  const perms = new Set(def.perms)
  return {
    payload,
    user,
    role: def.key,
    roleInfo: def,
    isAdmin: def.key === ADMIN,
    can: (p) => def.key === ADMIN || perms.has(p),
    as: { user, overrideAccess: false },
  }
}

// For pages: redirect to the login page when signed out, and to the role's home page when the
// role can't use this screen
export async function requireUser(need?: Need): Promise<Session> {
  const { user } = await currentUser()
  if (!user) redirect(`${BO}/login`)
  const base = await sessionFor(user)
  if (!base) redirect(`${BO}/login?error=role`)
  if (!meets(base, need)) redirect(homeFor(base))
  const lang = await getLang()
  return { ...base, lang, L: translator(lang) }
}

export type ActionResult = { ok: boolean; message: string; id?: number | string; redirect?: string }

// For server actions: same check, but returns an error instead of redirecting
export async function actionUser(need?: Need): Promise<Session | ActionResult> {
  const { user } = await currentUser()
  const lang = await getLang()
  const L = translator(lang)
  if (!user) return { ok: false, message: L('กรุณาเข้าสู่ระบบอีกครั้ง', 'Please sign in again') }
  const base = await sessionFor(user)
  if (!base || !meets(base, need))
    return { ok: false, message: L('บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้', 'Your role cannot do this') }
  return { ...base, lang, L }
}

export const isSession = (s: Session | ActionResult): s is Session => 'payload' in s

// Deleting also needs the `delete` permission on top of the area's own permission
export const deleteDenied = (s: Session): ActionResult | null =>
  s.can('delete')
    ? null
    : { ok: false, message: s.L('บทบาทนี้ไม่มีสิทธิ์ลบข้อมูล', 'Your role cannot delete records') }

// For route handlers (exports): same check, but answers 401 when signed out and 403 when the
// role can't use the screen, instead of redirecting
export async function routeUser(need?: Need): Promise<Session | Response> {
  const { user } = await currentUser()
  if (!user) return new Response('Unauthorized', { status: 401 })
  const base = await sessionFor(user)
  if (!base || !meets(base, need)) return new Response('Forbidden', { status: 403 })
  const lang = await getLang()
  return { ...base, lang, L: translator(lang) }
}

// A readable message from a Payload error (validation, access)
export function errorMessage(err: unknown, L: ReturnType<typeof translator>) {
  const e = err as {
    status?: number
    message?: string
    data?: { errors?: { message?: string; path?: string }[] }
  }
  if (e?.status === 403) return L('บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้', 'Your role cannot do this')
  const first = e?.data?.errors?.[0]
  if (first?.message) return `${first.path ? `${first.path}: ` : ''}${first.message}`
  return e?.message || L('บันทึกไม่สำเร็จ ลองอีกครั้ง', 'Could not save, please try again')
}
