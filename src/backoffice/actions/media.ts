'use server'

// Photo upload for the backoffice media picker. The file goes through the Local API as the
// signed-in user, so the Media collection's own config (storage folder, MEDIA_DIR, sharp) applies.
import type { MediaItem } from '../data'
import { mediaUrl } from '../data'
import { readFab } from '@/site/contactFab'

import { fetchSiteIcon, IconError } from '../favicon'
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, UPLOAD_EXTS, UPLOAD_TYPES } from '../uploads'
import { actionUser, deleteDenied, errorMessage, isSession, type ActionResult } from '../server'

export type UploadResult = ActionResult & { item?: MediaItem }

export async function uploadMediaAction(form: FormData): Promise<UploadResult> {
  const s = await actionUser('website')
  if (!isSession(s)) return s
  const { L } = s
  const file = form.get('file')
  const altTh = String(form.get('altTh') ?? '').trim()
  const altEn = String(form.get('altEn') ?? '').trim()
  if (!(file instanceof File) || file.size === 0)
    return { ok: false, message: L('เลือกไฟล์รูปก่อน', 'Choose a photo first') }
  if (!UPLOAD_TYPES.includes(file.type))
    return {
      ok: false,
      message: L(`รองรับเฉพาะไฟล์ ${UPLOAD_EXTS}`, `Use one of these file types: ${UPLOAD_EXTS}`),
    }
  if (file.size > MAX_UPLOAD_BYTES)
    return {
      ok: false,
      message: L(`ไฟล์ใหญ่เกิน ${MAX_UPLOAD_MB} MB`, `The file is larger than ${MAX_UPLOAD_MB} MB`),
    }
  if (!altTh && !altEn) return { ok: false, message: L('ใส่คำอธิบายรูป', 'Enter the alt text') }
  if (altTh.length > 200 || altEn.length > 200)
    return { ok: false, message: L('คำอธิบายรูปยาวเกินไป', 'The alt text is too long') }

  try {
    const doc = await s.payload.create({
      collection: 'media',
      locale: 'th',
      data: { alt: altTh || altEn },
      file: {
        data: Buffer.from(await file.arrayBuffer()),
        mimetype: file.type,
        name: file.name || 'photo',
        size: file.size,
      },
      ...s.as,
    })
    await s.payload.update({
      collection: 'media',
      id: doc.id,
      locale: 'en',
      data: { alt: altEn || altTh },
      ...s.as,
    })
    return {
      ok: true,
      id: doc.id,
      message: L('อัปโหลดรูปแล้ว', 'Photo uploaded'),
      item: {
        id: doc.id,
        url: mediaUrl(doc) ?? '',
        alt: s.lang === 'en' ? altEn || altTh : altTh || altEn,
        filename: doc.filename ?? '',
      },
    }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

// Alt text in Thai and English for one photo (Website section: admin and editor)
export async function updateMediaAltAction(
  id: number,
  altTh: string,
  altEn: string,
): Promise<ActionResult> {
  const s = await actionUser('website')
  if (!isSession(s)) return s
  const { L } = s
  const th = altTh.trim()
  const en = altEn.trim()
  if (!th && !en) return { ok: false, message: L('ใส่คำอธิบายรูป', 'Enter the alt text') }
  if (th.length > 200 || en.length > 200)
    return { ok: false, message: L('คำอธิบายรูปยาวเกินไป', 'The alt text is too long') }
  try {
    await s.payload.update({
      collection: 'media',
      id,
      locale: 'th',
      data: { alt: th || en },
      ...s.as,
    })
    await s.payload.update({
      collection: 'media',
      id,
      locale: 'en',
      data: { alt: en || th },
      ...s.as,
    })
    return { ok: true, id, message: L('บันทึกคำอธิบายรูปแล้ว', 'Alt text saved') }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

export type MediaUse = { where: string; href: string | null }
export type UsageResult = ActionResult & { uses?: MediaUse[] }

// Where a photo is still used: fields that point at Media in collections and globals. Photos
// placed inside rich text bodies (articles, trip descriptions, About) are not checked.
export async function mediaUsageAction(id: number): Promise<UsageResult> {
  const s = await actionUser('website')
  if (!isSession(s)) return s
  const { L } = s
  const uses: MediaUse[] = []
  const BO = '/backoffice'
  const opts = { depth: 0, limit: 20, pagination: false as const, locale: s.lang, ...s.as }
  try {
    const [trips, courses, posts, products, sites, boats, payments] = await Promise.all([
      s.payload.find({
        collection: 'trips',
        draft: true,
        where: { or: [{ gallery: { in: [id] } }, { 'seo.image': { equals: id } }] },
        select: { title: true },
        ...opts,
      }),
      s.payload.find({
        collection: 'courses',
        draft: true,
        where: { or: [{ gallery: { in: [id] } }, { 'seo.image': { equals: id } }] },
        select: { title: true },
        ...opts,
      }),
      s.payload.find({
        collection: 'posts',
        draft: true,
        where: { or: [{ cover: { equals: id } }, { 'seo.image': { equals: id } }] },
        select: { title: true },
        ...opts,
      }),
      s.payload.find({
        collection: 'products',
        draft: true,
        where: { images: { in: [id] } },
        select: { title: true },
        ...opts,
      }),
      s.payload.find({
        collection: 'dive-sites',
        where: { image: { equals: id } },
        select: { name: true },
        ...opts,
      }),
      s.payload.find({
        collection: 'boats',
        where: { or: [{ gallery: { in: [id] } }, { cabinPlan: { equals: id } }] },
        select: { name: true },
        ...opts,
      }),
      s.payload.find({
        collection: 'payments',
        where: { slip: { equals: id } },
        select: { booking: true, ref: true },
        ...opts,
      }),
    ])
    for (const d of trips.docs)
      uses.push({ where: `${L('ทริป', 'Trip')}: ${d.title}`, href: `${BO}/trips/trip/${d.id}` })
    for (const d of courses.docs)
      uses.push({
        where: `${L('คอร์ส', 'Course')}: ${d.title}`,
        href: `${BO}/trips/course/${d.id}`,
      })
    for (const d of posts.docs)
      uses.push({
        where: `${L('บทความ', 'Article')}: ${d.title}`,
        href: `${BO}/website/articles/${d.id}`,
      })
    for (const d of products.docs)
      uses.push({ where: `${L('สินค้า', 'Product')}: ${d.title}`, href: `${BO}/shop/${d.id}` })
    for (const d of sites.docs)
      uses.push({ where: `${L('จุดดำน้ำ', 'Dive site')}: ${d.name}`, href: `${BO}/trips/sites` })
    for (const d of boats.docs)
      uses.push({
        where: `${L('เรือ/รีสอร์ต', 'Boat/resort')}: ${d.name}`,
        href: `${BO}/trips/boats/${d.id}`,
      })
    for (const d of payments.docs)
      uses.push({
        where: `${L('สลิปการชำระเงิน', 'Payment slip')} #${d.id}`,
        href: `${BO}/bookings?open=${typeof d.booking === 'object' ? d.booking?.id : d.booking}`,
      })

    // Globals: read both languages because the popup images are per language
    const gl = (locale: 'th' | 'en') => ({
      depth: 0,
      locale,
      fallbackLocale: false as const,
      ...s.as,
    })
    const [site, home, about, popTh, popEn] = await Promise.all([
      s.payload.findGlobal({ slug: 'site-settings', ...gl('th') }),
      s.payload.findGlobal({ slug: 'home-sections', ...gl('th') }),
      s.payload.findGlobal({ slug: 'about-page', ...gl('th') }),
      s.payload.findGlobal({ slug: 'popup', ...gl('th') }),
      s.payload.findGlobal({ slug: 'popup', ...gl('en') }),
    ])
    const is = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : v) === id
    const web = (tab: string) => `${BO}/website?tab=${tab}`
    if (is(site.logo) || is(site.favicon) || is(site.hero?.background))
      uses.push({
        where: L('ข้อมูลร้าน (โลโก้/รูป)', 'Shop info (logo/images)'),
        href: web('site'),
      })
    if ((home.heroSlides ?? []).some((r) => is(r.image)))
      uses.push({ where: L('สไลด์หน้าแรก', 'Home slides'), href: web('slides') })
    if (is(about.image) || is(about.seo?.image))
      uses.push({ where: L('หน้าเกี่ยวกับเรา', 'About page'), href: web('about') })
    if (
      [...(popTh.slides ?? []), ...(popEn.slides ?? [])].some(
        (r) => is(r.image) || is(r.mobileImage),
      )
    )
      uses.push({ where: L('ป๊อปอัป', 'Popup'), href: web('popup') })
    if (readFab(site.contactFab).channels.some((c) => c.icon?.id === id))
      uses.push({
        where: L('ไอคอนในปุ่มติดต่อลอย', 'Floating contact button icon'),
        href: web('fab'),
      })
    return { ok: true, message: '', uses }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}

// Deleting a photo needs the website and delete permissions
export async function deleteMediaAction(id: number): Promise<ActionResult> {
  const s = await actionUser('website')
  if (!isSession(s)) return s
  const denied = deleteDenied(s)
  if (denied) return denied
  try {
    await s.payload.delete({ collection: 'media', id, ...s.as })
    return { ok: true, id, message: s.L('ลบรูปแล้ว', 'Photo deleted') }
  } catch (err) {
    return { ok: false, message: errorMessage(err, s.L) }
  }
}

// The icon of a website (its favicon), saved to Media for a custom link on the floating contact
// button. Fails with a message when the site has no usable icon; the button then keeps the
// plain link icon.
export async function fetchLinkIconAction(
  link: string,
): Promise<UploadResult & { fill?: boolean }> {
  const s = await actionUser('website')
  if (!isSession(s)) return s
  const { L } = s
  if (!/^https?:\/\/\S+$/i.test(link.trim()))
    return {
      ok: false,
      message: L('ใส่ลิงก์ที่ขึ้นต้นด้วย https:// ก่อน', 'Enter an https:// link first'),
    }
  let icon: Awaited<ReturnType<typeof fetchSiteIcon>>
  try {
    icon = await fetchSiteIcon(link)
  } catch (err) {
    const code = err instanceof IconError ? err.code : 'unreachable'
    const msg = {
      url: L('ลิงก์นี้ใช้ไม่ได้', 'This link is not valid'),
      blocked: L('ดึงไอคอนจากลิงก์นี้ไม่ได้', 'Icons can’t be fetched from this link'),
      unreachable: L(
        'เปิดเว็บนี้ไม่ได้ ลองใหม่หรืออัปโหลดไอคอนเอง',
        'Couldn’t reach this site. Try again or upload an icon',
      ),
      none: L(
        'เว็บนี้ไม่มีไอคอนที่ใช้ได้ ใช้ไอคอนลิงก์ปกติแทน หรืออัปโหลดเอง',
        'This site has no usable icon. The plain link icon stays, or upload one',
      ),
    }[code]
    return { ok: false, message: msg }
  }
  const alt = `${icon.host} icon`
  try {
    const doc = await s.payload.create({
      collection: 'media',
      locale: 'th',
      data: { alt },
      file: {
        data: icon.png,
        mimetype: 'image/png',
        name: `icon-${icon.host.replace(/[^a-z0-9.-]/gi, '')}.png`,
        size: icon.png.length,
      },
      ...s.as,
    })
    await s.payload.update({
      collection: 'media',
      id: doc.id,
      locale: 'en',
      data: { alt },
      ...s.as,
    })
    return {
      ok: true,
      id: doc.id,
      message: L('ดึงไอคอนจากเว็บแล้ว', 'Icon fetched from the site'),
      fill: true,
      item: { id: doc.id, url: mediaUrl(doc) ?? '', alt, filename: doc.filename ?? '' },
    }
  } catch (err) {
    return { ok: false, message: errorMessage(err, L) }
  }
}
