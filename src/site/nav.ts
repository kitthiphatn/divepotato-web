import type { Locale } from '@/i18n/config'
import type { NavItem } from '@/site/components/Header'
import { getDict } from '@/site/i18n'
import { MENU_PAGES, orderMenu, pageKey, readMenu } from '@/site/menu'

const PATH: Record<(typeof MENU_PAGES)[number], string> = {
  home: '',
  courses: '/courses',
  trips: '/trips',
  boats: '/boats',
  equipment: '/equipment',
  about: '/about',
  articles: '/articles',
  contact: '/contact',
}

// The pages of the site map. Default: the design's order, with custom pages the shop chose to
// show in the menu just before Contact. The shop can reorder, hide and rename them in the
// backoffice (Site settings `menu`).
export function navItems(
  locale: Locale,
  extra: { id: number; slug: string; label: string }[] = [],
  menu?: unknown,
): NavItem[] {
  const t = getDict(locale).nav
  const p = (s: string) => `/${locale}${s}`
  const site = MENU_PAGES.map((k) => ({ key: k as string, href: p(PATH[k]), label: t[k] }))
  const pages = extra.map((x) => ({ key: pageKey(x.id), href: p(`/${x.slug}`), label: x.label }))
  const available = [...site.slice(0, -1), ...pages, site[site.length - 1]]
  const saved = readMenu(menu)
  const byKey = new Map(saved.map((e) => [e.key, e]))
  return orderMenu(available, saved).flatMap((it) => {
    const e = byKey.get(it.key)
    if (e?.hidden) return []
    return [{ ...it, label: e?.[locale] || it.label }]
  })
}
