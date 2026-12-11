// Free pages (the `pages` collection) live at /<locale>/<slug>. A slug may not take a path the
// site already uses, or the built-in page would hide the free page (or the other way round).
export const RESERVED_PAGE_SLUGS = [
  // Built-in site pages under /<locale>/
  'about',
  'articles',
  'boats',
  'cart',
  'checkout',
  'contact',
  'courses',
  'equipment',
  'pay',
  'policy',
  'trips',
  'preview',
  // Paths a visitor might expect, or that would be confusing as a free page
  'home',
  'index',
  'news',
  'blog',
  'search',
  'login',
  'account',
  // System paths
  'admin',
  'api',
  'backoffice',
  'webhooks',
  'site',
  'media',
  'sitemap',
  'robots',
  'th',
  'en',
] as const

export const PAGE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const isReservedPageSlug = (slug: string) =>
  (RESERVED_PAGE_SLUGS as readonly string[]).includes(slug)

// Search snippet lengths the editor counts against (Google cuts longer text)
export const PAGE_SEO_LIMITS = { title: 60, description: 160 } as const
