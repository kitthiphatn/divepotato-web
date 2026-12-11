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

// A YouTube or Vimeo link as an embeddable player URL (null when it isn't one)
export function videoEmbed(url: string): string | null {
  const u = url.trim()
  const yt =
    u.match(
      /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i,
    )?.[1] ?? null
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt}`
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i)?.[1]
  if (vm) return `https://player.vimeo.com/video/${vm}`
  return null
}
