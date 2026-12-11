import type { Locale } from '@/i18n/config'
import type { NavItem } from '@/site/components/Header'
import { getDict } from '@/site/i18n'

// The pages of the site map, in the design's order. Custom pages the shop chose to show in the
// menu go just before Contact.
export function navItems(locale: Locale, extra: { slug: string; label: string }[] = []): NavItem[] {
  const t = getDict(locale).nav
  const p = (s: string) => `/${locale}${s}`
  return [
    { key: 'home', href: p(''), label: t.home },
    { key: 'courses', href: p('/courses'), label: t.courses },
    { key: 'trips', href: p('/trips'), label: t.trips },
    { key: 'boats', href: p('/boats'), label: t.boats },
    { key: 'equipment', href: p('/equipment'), label: t.equipment },
    { key: 'about', href: p('/about'), label: t.about },
    { key: 'articles', href: p('/articles'), label: t.articles },
    ...extra.map((x) => ({ key: `page-${x.slug}`, href: p(`/${x.slug}`), label: x.label })),
    { key: 'contact', href: p('/contact'), label: t.contact },
  ]
}
