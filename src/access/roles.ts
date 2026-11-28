import type { Access, FieldAccess } from 'payload'

// A user's role is a key: `admin` (everything, fixed), a built-in role (editor, staff, guide) or
// one an admin added on /backoffice/settings/roles. What each non-admin role may do is a set of
// ticked permissions, see ./permissions.ts.
export const ADMIN = 'admin'
export type Role = string

export function roleOf(user: unknown): Role | null {
  const role = (user as { role?: unknown } | null | undefined)?.role
  return typeof role === 'string' && role ? role : null
}

export const isAdmin = (user: unknown): boolean => roleOf(user) === ADMIN

export const adminOnly: Access = ({ req: { user } }) => isAdmin(user)
export const anyUser: Access = ({ req: { user } }) => Boolean(user)
export const nobody: Access = () => false

export const adminField: FieldAccess = ({ req: { user } }) => isAdmin(user)

// Admin `hidden` for collections in the Payload panel (/admin), which only admins can open; the
// team works in /backoffice
export const hiddenFromNonAdmins = ({ user }: { user: unknown }) => !isAdmin(user)
