// Floating contact button, set up in the backoffice (Website › Floating contact button) and saved
// in Site settings `contactFab` (on/off stays in `lineFloat`). Shared by the site layout, the
// backoffice screen and its save action, so keep it free of server-only imports.

export const FAB_KINDS = [
  'line',
  'phone',
  'whatsapp',
  'messenger',
  'facebook',
  'instagram',
  'email',
  'link',
] as const
export type FabKind = (typeof FAB_KINDS)[number]

// A custom link's own icon: a photo in Media, fetched from the link's website (its favicon) or
// picked by the shop. The URL is kept too so the site needs no extra lookup.
// `fill`: a fetched icon, already laid out for the round button (own background, padding);
// an uploaded picture is shown smaller on white.
export type FabIconRef = { id: number; url: string; fill?: boolean }

// One channel. `value` is the link, number or address; empty = take it from Shop info.
// Empty labels use the default label of the channel. `icon` is only used by custom links.
export type FabChannel = {
  kind: FabKind
  on: boolean
  value: string
  th: string
  en: string
  icon: FabIconRef | null
}
export type FabSettings = { mobile: boolean; desktop: boolean; channels: FabChannel[] }

// The labels a channel gets when the shop leaves its own empty
export const FAB_DEFAULT_LABEL: Record<FabKind, { th: string; en: string }> = {
  line: { th: 'สอบถามทาง LINE', en: 'Ask on LINE' },
  phone: { th: 'โทรหาเรา', en: 'Call us' },
  whatsapp: { th: 'WhatsApp', en: 'WhatsApp' },
  messenger: { th: 'Messenger', en: 'Messenger' },
  facebook: { th: 'Facebook', en: 'Facebook' },
  instagram: { th: 'Instagram', en: 'Instagram' },
  email: { th: 'ส่งอีเมล', en: 'Email us' },
  link: { th: 'ลิงก์', en: 'Link' },
}

// Channels with a Shop info field to fall back on (Messenger and custom links need their own)
export const FAB_FROM_SHOP: Partial<Record<FabKind, string>> = {
  line: 'lineUrl',
  phone: 'phone',
  whatsapp: 'whatsappUrl',
  facebook: 'facebookUrl',
  instagram: 'instagramUrl',
  email: 'email',
}

const isKind = (k: unknown): k is FabKind => (FAB_KINDS as readonly unknown[]).includes(k)

// Before the shop saves this screen: the channels the button always had, phones only
export const defaultFab = (): FabSettings => ({
  mobile: true,
  desktop: false,
  channels: FAB_KINDS.filter((k) => k !== 'link').map((kind) => ({
    kind,
    on: kind !== 'messenger',
    value: '',
    th: '',
    en: '',
    icon: null,
  })),
})

function readIcon(v: unknown): FabIconRef | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const id = Number(o.id)
  const url = typeof o.url === 'string' ? o.url.trim() : ''
  if (!Number.isInteger(id) || id <= 0) return null
  // Media URLs are site paths (or https when Media lives on a CDN)
  if (!/^(\/(?!\/)|https:\/\/)\S{1,500}$/.test(url)) return null
  return o.fill === true ? { id, url, fill: true } : { id, url }
}

// Cleans whatever is stored (or sent from the browser). Custom links may repeat; other
// channels appear once. Missing channels are added at the end, switched off.
export function readFab(raw: unknown): FabSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaultFab()
  const o = raw as Record<string, unknown>
  const txt = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
  const seen = new Set<FabKind>()
  const channels: FabChannel[] = []
  for (const r of Array.isArray(o.channels) ? o.channels : []) {
    if (!r || typeof r !== 'object') continue
    const c = r as Record<string, unknown>
    if (!isKind(c.kind) || (c.kind !== 'link' && seen.has(c.kind))) continue
    seen.add(c.kind)
    channels.push({
      kind: c.kind,
      on: c.on === true,
      value: txt(c.value, 300),
      th: txt(c.th, 40),
      en: txt(c.en, 40),
      icon: c.kind === 'link' ? readIcon(c.icon) : null,
    })
    if (channels.length >= 20) break
  }
  for (const kind of FAB_KINDS) {
    if (kind !== 'link' && !seen.has(kind))
      channels.push({ kind, on: false, value: '', th: '', en: '', icon: null })
  }
  return { mobile: o.mobile !== false, desktop: o.desktop === true, channels }
}

const web = (u: string) => (/^https?:\/\/\S+$/i.test(u) ? u : null)

// The link a channel opens, or null when there is nothing usable to link to.
// `shop` is Shop info contact (cleaned of seed notes).
export function fabHref(c: FabChannel, shop: Record<string, string>): string | null {
  const from = FAB_FROM_SHOP[c.kind]
  const v = c.value || (from ? (shop[from] ?? '') : '')
  if (!v) return null
  switch (c.kind) {
    case 'phone':
      return /\d{3,}/.test(v) ? `tel:${v.replace(/[^\d+]/g, '')}` : null
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? `mailto:${v}` : null
    case 'whatsapp':
      // A plain number becomes a wa.me link
      if (/^\+?[\d\s-]{6,}$/.test(v)) return `https://wa.me/${v.replace(/\D/g, '')}`
      return web(v)
    case 'messenger':
      // A Facebook page name also works: m.me/<name>
      if (/^[\w.-]{3,}$/.test(v)) return `https://m.me/${v}`
      return web(v)
    default:
      return web(v)
  }
}

// The label shown for a channel: the shop's own, else the default (a custom link falls back to
// its Thai label, since it has no default)
export const fabLabel = (c: FabChannel, locale: 'th' | 'en') =>
  c[locale] || (c.kind === 'link' ? c.th : '') || FAB_DEFAULT_LABEL[c.kind][locale]
