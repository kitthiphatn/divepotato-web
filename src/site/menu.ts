// Top menu set up in the backoffice (Website › Top menu): the order of the menu items, which
// ones are hidden and optional TH/EN names. Saved as a list in Site settings `menu`.
// Shared by the site (nav.ts), the backoffice screen and its save action, so keep it free of
// server-only imports.

// The site's own pages, in the design's default order. Custom pages go just before Contact.
export const MENU_PAGES = [
  'home',
  'courses',
  'trips',
  'boats',
  'equipment',
  'about',
  'articles',
  'contact',
] as const
export type MenuPage = (typeof MENU_PAGES)[number]

// One saved row. `key` is a site page (above) or `page:<id>` for a custom page from the page
// builder. Empty names fall back to the default name of the page.
export type MenuEntry = { key: string; hidden: boolean; th: string; en: string }

export const pageKey = (id: number | string) => `page:${id}`
export const isMenuPage = (k: string): k is MenuPage =>
  (MENU_PAGES as readonly string[]).includes(k)

// Cleans whatever is stored (or sent from the browser) into a list of valid rows, once per key
export function readMenu(raw: unknown): MenuEntry[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: MenuEntry[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    const key = typeof o.key === 'string' ? o.key : ''
    if (!(isMenuPage(key) || /^page:\d+$/.test(key)) || seen.has(key)) continue
    seen.add(key)
    const txt = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 40) : '')
    out.push({ key, hidden: o.hidden === true, th: txt(o.th), en: txt(o.en) })
  }
  return out
}

// Puts the available items (default order) into the saved order. Items the shop never placed,
// e.g. a page ticked "show in menu" later, keep their default spot: before Contact.
export function orderMenu<T extends { key: string }>(available: T[], saved: MenuEntry[]): T[] {
  if (saved.length === 0) return available
  const byKey = new Map(available.map((x) => [x.key, x]))
  const placed = saved.flatMap((e) => byKey.get(e.key) ?? [])
  const placedKeys = new Set(placed.map((x) => x.key))
  const rest = available.filter((x) => !placedKeys.has(x.key))
  if (rest.length === 0) return placed
  const contactAt = placed.findIndex((x) => x.key === 'contact')
  const at = contactAt === -1 ? placed.length : contactAt
  const late = rest.filter((x) => x.key === 'contact')
  const early = rest.filter((x) => x.key !== 'contact')
  return [...placed.slice(0, at), ...early, ...placed.slice(at), ...late]
}
