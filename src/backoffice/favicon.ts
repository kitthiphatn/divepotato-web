// Fetches the icon of a website (for custom links on the floating contact button) and returns
// it as a 128 × 128 PNG. Server only. The URL comes from staff, but the request still runs on our
// server, so only public http(s) addresses are fetched: no private, loopback or link-local hosts,
// a short timeout, a few redirects (each checked again) and small size limits.
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

import sharp, { type Sharp } from 'sharp'

const TIMEOUT_MS = 6000
const MAX_HTML = 512 * 1024
const MAX_IMAGE = 1024 * 1024
const MAX_REDIRECTS = 4
const OUT = 128
// Smaller icons look blurry when shown at button size, so they are skipped
const MIN_SIZE = 32
const UA = 'Mozilla/5.0 (compatible; DivePotatoIconFetcher/1.0)'

export class IconError extends Error {
  constructor(
    readonly code: 'url' | 'blocked' | 'unreachable' | 'none',
    message: string,
  ) {
    super(message)
  }
}

function privateV4(ip: string) {
  const [a, b] = ip.split('.').map(Number)
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19))
  )
}

function privateIp(ip: string) {
  if (isIP(ip) === 4) return privateV4(ip)
  const v = ip.toLowerCase()
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return privateV4(mapped[1])
  return (
    v === '::' ||
    v === '::1' ||
    v.startsWith('fc') ||
    v.startsWith('fd') ||
    v.startsWith('fe8') ||
    v.startsWith('fe9') ||
    v.startsWith('fea') ||
    v.startsWith('feb') ||
    v.startsWith('ff')
  )
}

async function checkHost(u: URL) {
  if (u.protocol !== 'https:' && u.protocol !== 'http:')
    throw new IconError('url', 'only http(s) links')
  if (u.username || u.password) throw new IconError('url', 'no credentials in links')
  if (u.port && u.port !== '80' && u.port !== '443') throw new IconError('blocked', 'port')
  const host = u.hostname.replace(/^\[|\]$/g, '')
  if (/^localhost$|\.local$|\.internal$/i.test(host)) throw new IconError('blocked', 'local host')
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
  if (!addrs.length || addrs.some((a) => privateIp(a.address)))
    throw new IconError('blocked', 'private address')
}

// GET with redirects followed by hand (so every hop is checked) and the body capped at `max`
async function get(url: URL, max: number): Promise<{ url: URL; type: string; body: Buffer }> {
  let cur = url
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await checkHost(cur)
    const res = await fetch(cur, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': UA, accept: '*/*' },
    })
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      await res.body?.cancel()
      if (!loc) break
      cur = new URL(loc, cur)
      continue
    }
    if (!res.ok || !res.body) {
      await res.body?.cancel()
      throw new IconError('unreachable', `HTTP ${res.status}`)
    }
    const len = Number(res.headers.get('content-length') ?? 0)
    if (len > max) {
      await res.body.cancel()
      throw new IconError('none', 'too large')
    }
    const chunks: Uint8Array[] = []
    let size = 0
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > max) {
        await reader.cancel()
        // An HTML page cut short still has its <head>; an image cut short is useless
        if (max === MAX_HTML) break
        throw new IconError('none', 'too large')
      }
      chunks.push(value)
    }
    return { url: cur, type: res.headers.get('content-type') ?? '', body: Buffer.concat(chunks) }
  }
  throw new IconError('unreachable', 'too many redirects')
}

type Candidate = { href: URL; score: number }

const attr = (tag: string, name: string) =>
  tag
    .match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))
    ?.slice(1)
    .find((x) => x !== undefined)

// Icons the page declares, best first: big touch icons, then sized icons, then SVG, then the rest
export function iconCandidates(html: string, base: URL): Candidate[] {
  const out: Candidate[] = []
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = (attr(tag, 'rel') ?? '').toLowerCase()
    const href = attr(tag, 'href')
    if (!href || !/(^|\s)(icon|apple-touch-icon|apple-touch-icon-precomposed)(\s|$)/.test(rel))
      continue
    let u: URL
    try {
      u = new URL(href.replace(/&amp;/g, '&'), base)
    } catch {
      continue
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') continue
    const sizes = (attr(tag, 'sizes') ?? '').toLowerCase()
    const type = (attr(tag, 'type') ?? '').toLowerCase()
    const px = Math.max(0, ...[...sizes.matchAll(/(\d+)x\d+/g)].map((m) => Number(m[1])))
    let score: number
    if (rel.includes('apple-touch-icon')) score = px || 180
    else if (sizes === 'any' || type.includes('svg') || /\.svg(\?|$)/i.test(u.pathname)) score = 150
    else score = px || 32
    // Past 256 px there is nothing to gain and more to download
    if (score > 256) score = 256 - score / 1000
    out.push({ href: u, score })
  }
  out.sort((a, b) => b.score - a.score)
  return out
}

// ---------- .ico ----------
// sharp reads PNG/JPEG/WebP/GIF/SVG but not ICO, so the largest image in an .ico is taken out:
// modern icons store PNG inside; older ones store a 24/32-bit bitmap, decoded here to RGBA.

function fromIco(buf: Buffer): { png?: Buffer; raw?: { data: Buffer; w: number; h: number } } {
  if (buf.length < 6 || buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) return {}
  const n = buf.readUInt16LE(4)
  let best: { w: number; off: number; size: number } | null = null
  for (let i = 0; i < n; i++) {
    const e = 6 + i * 16
    if (e + 16 > buf.length) break
    const w = buf[e] || 256
    const size = buf.readUInt32LE(e + 8)
    const off = buf.readUInt32LE(e + 12)
    if (off + size > buf.length) continue
    if (!best || w > best.w) best = { w, off, size }
  }
  if (!best) return {}
  const img = buf.subarray(best.off, best.off + best.size)
  if (img.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { png: img }
  // BITMAPINFOHEADER: height counts the colour rows and the AND mask rows together
  if (img.length < 40) return {}
  const w = img.readInt32LE(4)
  const h = Math.abs(img.readInt32LE(8)) / 2
  const bpp = img.readUInt16LE(14)
  const hdr = img.readUInt32LE(0)
  if ((bpp !== 32 && bpp !== 24) || w <= 0 || h <= 0 || w > 256 || h > 256) return {}
  const stride = Math.ceil((w * bpp) / 32) * 4
  const maskStride = Math.ceil(w / 32) * 4
  const maskOff = hdr + stride * h
  if (img.length < maskOff) return {}
  const out = Buffer.alloc(w * h * 4)
  let anyAlpha = false
  for (let y = 0; y < h; y++) {
    const row = hdr + (h - 1 - y) * stride
    for (let x = 0; x < w; x++) {
      const p = row + x * (bpp / 8)
      const o = (y * w + x) * 4
      out[o] = img[p + 2]
      out[o + 1] = img[p + 1]
      out[o + 2] = img[p]
      out[o + 3] = bpp === 32 ? img[p + 3] : 255
      if (bpp === 32 && img[p + 3]) anyAlpha = true
    }
  }
  // 24-bit (or 32-bit with an empty alpha channel): transparency comes from the AND mask
  if ((bpp === 24 || !anyAlpha) && img.length >= maskOff + maskStride * h) {
    for (let y = 0; y < h; y++) {
      const row = maskOff + (h - 1 - y) * maskStride
      for (let x = 0; x < w; x++) {
        const bit = (img[row + (x >> 3)] >> (7 - (x & 7))) & 1
        out[(y * w + x) * 4 + 3] = bit ? 0 : 255
      }
    }
  }
  return { raw: { data: out, w, h } }
}

const isIco = (b: Buffer, type: string) =>
  /icon/i.test(type) || (b.length > 4 && b.readUInt32LE(0) === 0x00010000)

const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 }

// Turns an icon into the picture for a round button: the mark trimmed, centred and given room
// around it. An icon drawn on a solid square (X, Tripadvisor, most touch icons) keeps that colour
// as the whole background, so the button becomes a circle of the brand colour; an icon on
// transparent stays transparent (the button shows it on white).
async function compose(img: Sharp): Promise<Buffer> {
  const { data, info } = await img
    .ensureAlpha()
    .resize(256, 256, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const px = (x: number, y: number) => {
    const o = (y * w + x) * 4
    return [data[o], data[o + 1], data[o + 2], data[o + 3]]
  }
  const corners = [px(0, 0), px(w - 1, 0), px(0, h - 1), px(w - 1, h - 1)]
  const solid =
    corners.every((c) => c[3] >= 250) &&
    [0, 1, 2].every(
      (k) => Math.max(...corners.map((c) => c[k])) - Math.min(...corners.map((c) => c[k])) < 24,
    )
  const bg = solid ? { r: corners[0][0], g: corners[0][1], b: corners[0][2], alpha: 1 } : CLEAR
  const raw = { raw: { width: w, height: h, channels: 4 as const } }
  let mark: Buffer
  try {
    mark = await sharp(data, raw).trim({ background: bg, threshold: 20 }).png().toBuffer()
  } catch {
    // Nothing to trim (or the whole picture is one colour)
    mark = await sharp(data, raw).png().toBuffer()
  }
  const size = Math.round(OUT * (solid ? 0.56 : 0.72))
  const fitted = await sharp(mark)
    .resize(size, size, { fit: 'contain', background: bg })
    .png()
    .toBuffer()
  return sharp({ create: { width: OUT, height: OUT, channels: 4, background: bg } })
    .composite([{ input: fitted, gravity: 'center' }])
    .png()
    .toBuffer()
}

// Any icon file → button picture (PNG), or null when it is not an image we can read or is too small
async function toPng(body: Buffer, type: string): Promise<Buffer | null> {
  try {
    let img: Sharp
    if (isIco(body, type)) {
      const ico = fromIco(body)
      if (ico.png) img = sharp(ico.png)
      else if (ico.raw)
        img = sharp(ico.raw.data, { raw: { width: ico.raw.w, height: ico.raw.h, channels: 4 } })
      else return null
    } else {
      // SVG is drawn large enough to stay sharp; everything else keeps its own pixels
      img = sharp(body, { density: 300, limitInputPixels: 4096 * 4096 })
    }
    const meta = await img.metadata()
    const isSvg = meta.format === 'svg'
    if (!isSvg && Math.min(meta.width ?? 0, meta.height ?? 0) < MIN_SIZE) return null
    return await compose(img)
  } catch {
    return null
  }
}

// The link's icon as a PNG, trying the icons its page declares and then /favicon.ico
export async function fetchSiteIcon(link: string): Promise<{ png: Buffer; host: string }> {
  let start: URL
  try {
    start = new URL(link.trim())
  } catch {
    throw new IconError('url', 'bad url')
  }
  let page: Awaited<ReturnType<typeof get>> | null = null
  try {
    page = await get(start, MAX_HTML)
  } catch (err) {
    if (err instanceof IconError && err.code !== 'unreachable') throw err
  }
  const base = page?.url ?? start
  const html = page && /html/i.test(page.type) ? page.body.toString('utf8') : ''
  const tried = new Set<string>()
  const list = [
    ...iconCandidates(html, base),
    { href: new URL('/favicon.ico', base), score: 0 },
  ].slice(0, 6)
  for (const c of list) {
    if (tried.has(c.href.href)) continue
    tried.add(c.href.href)
    try {
      const r = await get(c.href, MAX_IMAGE)
      const png = await toPng(r.body, r.type)
      if (png) return { png, host: base.hostname.replace(/^www\./, '') }
    } catch (err) {
      if (err instanceof IconError && (err.code === 'blocked' || err.code === 'url')) continue
    }
  }
  if (!page) throw new IconError('unreachable', 'site not reachable')
  throw new IconError('none', 'no usable icon')
}
