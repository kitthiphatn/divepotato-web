'use client'

// Small form pieces shared by the website, dive-site and rental screens: the TH/EN tabs, a
// photo field that opens the media picker, a numbered form section and the Website sub-tabs.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'

import type { MediaItem } from '../data'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { BO, WEB_GROUPS, type WebTab } from '../nav'
import { MediaPicker, SizeNote, type useLibrary } from './MediaPicker'

export type Loc = 'th' | 'en'
export type Pair = { th: string; en: string }
export const emptyPair = (): Pair => ({ th: '', en: '' })

type Library = ReturnType<typeof useLibrary>

export function LocTabs({ tl, onChange }: { tl: Loc; onChange: (l: Loc) => void }) {
  return (
    <div className="tabs" role="tablist">
      <button type="button" aria-pressed={tl === 'th'} onClick={() => onChange('th')}>
        ภาษาไทย
      </button>
      <button type="button" aria-pressed={tl === 'en'} onClick={() => onChange('en')}>
        English
      </button>
    </div>
  )
}

export function Section({
  no,
  title,
  hint,
  id,
  children,
  aside,
}: {
  no?: number
  title: string
  hint?: string
  id?: string
  children: ReactNode
  aside?: ReactNode
}) {
  return (
    <section className="card fsec" id={id}>
      <div className="ch">
        <h3>
          {no ? <span className="no">{no}</span> : null}
          {title}
        </h3>
        {aside}
      </div>
      {hint && <p className="hint">{hint}</p>}
      {children}
    </section>
  )
}

// A photo slot: thumbnail plus "pick or upload" and "remove" buttons, using the shared picker
export function PhotoField({
  lang,
  label,
  value,
  onChange,
  media,
  hint,
  size,
  ratio = 'wide',
  pickerTitle,
}: {
  lang: Lang
  label: string
  value: number | null
  onChange: (id: number | null) => void
  media: Library
  hint?: string
  // Recommended pixel size, e.g. "1920 × 1080": shown in red under the slot and in the picker
  size?: string
  ratio?: 'wide' | 'square' | 'tall'
  pickerTitle?: string
}) {
  const L = translator(lang)
  const [open, setOpen] = useState(false)
  const m: MediaItem | undefined = value ? media.byId.get(value) : undefined
  return (
    <div className="phfield">
      <span className="field" style={{ marginBottom: 6 }}>
        <span>{label}</span>
      </span>
      <div className="covpick">
        <button type="button" className={`cvb r-${ratio}`} onClick={() => setOpen(true)}>
          {m ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.url} alt={m.alt} />
          ) : (
            <span className="noimg">
              <Icon name="image" />
            </span>
          )}
          <span className="sr">{label}</span>
        </button>
        <span className="cvact">
          <button className="btn o sm" type="button" onClick={() => setOpen(true)}>
            <Icon name="image" />
            {m ? L('เปลี่ยนรูป', 'Change') : L('เลือกหรืออัปโหลดรูป', 'Pick or upload')}
          </button>
          {value ? (
            <button className="btn t sm" type="button" onClick={() => onChange(null)}>
              <Icon name="x" />
              {L('เอารูปออก', 'Remove')}
            </button>
          ) : null}
        </span>
      </div>
      <SizeNote lang={lang} size={size} />
      {hint && <p className="hint small">{hint}</p>}
      {open && (
        <MediaPicker
          lang={lang}
          library={media.lib}
          onUploaded={media.add}
          selected={value ? [value] : []}
          onChange={(ids) => onChange(ids[0] ?? null)}
          onClose={() => setOpen(false)}
          title={pickerTitle ?? label}
          hint={hint}
          size={size}
        />
      )}
    </div>
  )
}

// Character counter shown next to a label (same as the article editor)
export const Count = ({ s, max }: { s: string; max: number }) => (
  <em className={`cnt${s.length > max ? ' over' : ''}`}>
    {s.length}/{max}
  </em>
)

// ---------- Website sub-tabs ----------

const WEB_TAB_LABEL: Record<WebTab, [string, string, string]> = {
  slides: ['สไลด์หน้าแรก', 'Home slides', 'image'],
  home: ['หน้าแรก', 'Home page', 'globe'],
  pages: ['หน้าที่สร้างเอง', 'Custom pages', 'file'],
  menu: ['เมนูด้านบน', 'Top menu', 'list'],
  articles: ['News', 'News', 'edit'],
  ann: ['แถบประกาศ', 'Announcement', 'mega'],
  popup: ['ป๊อปอัป', 'Popup', 'sparkle'],
  about: ['เกี่ยวกับเรา', 'About us', 'heart'],
  faq: ['คำถามที่พบบ่อย', 'FAQs', 'chat'],
  reviews: ['รีวิวลูกค้า', 'Reviews', 'star'],
  policies: ['หน้านโยบาย', 'Policies', 'shield'],
  cookie: ['แบนเนอร์คุกกี้', 'Cookie banner', 'alert'],
  site: ['ข้อมูลร้าน', 'Shop info', 'sliders'],
  fab: ['ปุ่มติดต่อลอย', 'Floating contact button', 'chat'],
  media: ['คลังรูป', 'Media', 'image'],
}

// Page header of the Website section. The section's tabs live in the left sidebar
// (WebsiteFrame); `tab` is kept so every screen still says which tab it is.
export function WebsiteHead({
  lang,
  acts,
  lede,
}: {
  lang: Lang
  tab: WebTab
  acts?: ReactNode
  lede?: string
}) {
  const L = translator(lang)
  return (
    <div className="ph">
      <div>
        <h1>{L('หน้าเว็บไซต์', 'Website')}</h1>
        <p className="lede">
          {lede ?? L('แก้ไขสิ่งที่ลูกค้าเห็นบนเว็บไซต์', 'Edit what customers see on the website')}
        </p>
      </div>
      {acts && <div className="acts">{acts}</div>}
    </div>
  )
}

// Website section layout: a grouped left sidebar (each group folds open/closed) next to the
// current tab's screen. On narrow screens the sidebar becomes one dropdown.
export function WebsiteFrame({
  lang,
  tab,
  children,
}: {
  lang: Lang
  tab: WebTab
  children: ReactNode
}) {
  const L = translator(lang)
  const router = useRouter()
  const active = WEB_GROUPS.find((g) => g.tabs.includes(tab))?.key
  const [closed, setClosed] = useState<string[]>([])
  const toggle = (k: string) =>
    setClosed((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]))
  const href = (k: WebTab) => `${BO}/website?tab=${k}`

  return (
    <div className="wlay">
      <nav className="wnav" aria-label={L('ส่วนของเว็บไซต์', 'Website sections')}>
        {WEB_GROUPS.map((g) => {
          // The group holding the current tab always stays open
          const here = g.key === active
          const open = here || !closed.includes(g.key)
          return (
            <div key={g.key} className={`wg${open ? ' open' : ''}`}>
              <button
                type="button"
                className="wgh"
                aria-expanded={open}
                disabled={here}
                onClick={() => toggle(g.key)}
              >
                <span>{L(g.th, g.en)}</span>
                <Icon name="chev" />
              </button>
              {open && (
                <div className="wgl">
                  {g.tabs.map((k) => {
                    const [th, en, ic] = WEB_TAB_LABEL[k]
                    return (
                      <Link
                        key={k}
                        href={href(k)}
                        scroll={false}
                        aria-current={tab === k ? 'page' : undefined}
                      >
                        <Icon name={ic} />
                        {L(th, en)}
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </nav>
      <label className="wsel">
        <span className="sr">{L('ส่วนของเว็บไซต์', 'Website section')}</span>
        <select value={tab} onChange={(e) => router.push(href(e.target.value as WebTab))}>
          {WEB_GROUPS.map((g) => (
            <optgroup key={g.key} label={L(g.th, g.en)}>
              {g.tabs.map((k) => (
                <option key={k} value={k}>
                  {L(WEB_TAB_LABEL[k][0], WEB_TAB_LABEL[k][1])}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="wmain">{children}</div>
    </div>
  )
}

// Section sub-tabs for Trips, Shop and Bookings (links between sibling pages)
export function SubTabs({
  items,
}: {
  items: { href: string; label: string; icon: string; on: boolean }[]
}) {
  return (
    <div className="seg lgs wtabs" role="tablist" style={{ marginBottom: 20 }}>
      {items.map((t) => (
        <Link key={t.href} href={t.href} aria-pressed={t.on} role="button">
          <Icon name={t.icon} />
          {t.label}
        </Link>
      ))}
    </div>
  )
}
