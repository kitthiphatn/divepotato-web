// Fonts the shop can pick for the public site (Website > Shop info). Each one is self-hosted
// through @fontsource and free for commercial web use (SIL Open Font License). To offer another
// font: add its @fontsource package, import its weights in (frontend)/globals.css and the
// backoffice layout, then add it here.
const FALLBACK = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"

export const SITE_FONTS = {
  anuphan: { label: 'Anuphan', stack: `'Anuphan', ${FALLBACK}` },
  'ibm-plex-sans-thai': { label: 'IBM Plex Sans Thai', stack: `'IBM Plex Sans Thai', ${FALLBACK}` },
} as const

export type SiteFont = keyof typeof SITE_FONTS
export const DEFAULT_FONT: SiteFont = 'anuphan'
export const SITE_FONT_KEYS = Object.keys(SITE_FONTS) as SiteFont[]

export const isSiteFont = (v: unknown): v is SiteFont =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(SITE_FONTS, v)

export const fontStack = (v: unknown) => SITE_FONTS[isSiteFont(v) ? v : DEFAULT_FONT].stack
