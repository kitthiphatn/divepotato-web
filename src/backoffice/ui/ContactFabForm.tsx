'use client'

import Link from 'next/link'
import { useRef, useState, useTransition } from 'react'

import {
  FAB_DEFAULT_LABEL,
  FAB_FROM_SHOP,
  fabHref,
  fabLabel,
  type FabChannel,
  type FabKind,
  type FabSettings,
} from '@/site/contactFab'
import { FabBadge } from '@/site/components/ContactFab'

import { fetchLinkIconAction } from '../actions/media'
import { saveContactFabAction } from '../actions/site'
import type { MediaItem } from '../data'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { BO } from '../nav'
import { WebsiteHead } from './fields'
import { MediaPicker, useLibrary } from './MediaPicker'
import { useToast } from './Toast'

const KIND_NAME: Record<FabKind, [string, string]> = {
  line: ['LINE', 'LINE'],
  phone: ['โทรศัพท์', 'Phone'],
  whatsapp: ['WhatsApp', 'WhatsApp'],
  messenger: ['Messenger (Facebook)', 'Messenger (Facebook)'],
  facebook: ['Facebook', 'Facebook'],
  instagram: ['Instagram', 'Instagram'],
  email: ['อีเมล', 'Email'],
  link: ['ลิงก์อื่น', 'Custom link'],
}

const PLACEHOLDER: Record<FabKind, string> = {
  line: 'https://lin.ee/...',
  phone: '081 234 5678',
  whatsapp: '+66 81 234 5678',
  messenger: 'https://m.me/yourpage',
  facebook: 'https://facebook.com/...',
  instagram: 'https://instagram.com/...',
  email: 'hello@example.com',
  link: 'https://...',
}

// Strip the "(placeholder)"-style notes the seed adds to contact details
const clean = (v: string) => v.replace(/\s*\([^)]*\)\s*$/, '').trim()

// Floating contact button: on/off, phones and/or computers, and its channels (order, link,
// TH/EN label). A preview shows the opened button as visitors see it.
export function ContactFabForm({
  lang,
  enabled: initialEnabled,
  value,
  shop: rawShop,
  library,
}: {
  lang: Lang
  enabled: boolean
  value: FabSettings
  shop: Record<string, string>
  library: MediaItem[]
}) {
  const L = translator(lang)
  const toast = useToast()
  const [pending, start] = useTransition()
  const [enabled, setEnabled] = useState(initialEnabled)
  const [v, setV] = useState(value)
  const [pv, setPv] = useState<'th' | 'en'>(lang)
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const dragRef = useRef<number | null>(null)
  const media = useLibrary(library)
  // Row whose icon picker is open, and rows fetching their icon (keyed by the link fetched)
  const [picking, setPicking] = useState<number | null>(null)
  const [fetching, setFetching] = useState<Record<string, boolean>>({})
  // Links already tried automatically, so leaving the field again doesn't retry a site that failed
  const tried = useRef(new Set<string>())
  const shop = Object.fromEntries(Object.entries(rawShop).map(([k, x]) => [k, clean(x)]))

  const setCh = (fn: (xs: FabChannel[]) => FabChannel[]) =>
    setV((o) => ({ ...o, channels: fn(o.channels) }))
  const patch = (i: number, p: Partial<FabChannel>) =>
    setCh((xs) => xs.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const moveTo = (from: number, to: number) =>
    setCh((xs) => {
      if (to < 0 || to >= xs.length || from === to) return xs
      const next = [...xs]
      const [x] = next.splice(from, 1)
      next.splice(to, 0, x)
      return next
    })
  const addLink = () =>
    setCh((xs) => [...xs, { kind: 'link', on: true, value: '', th: '', en: '', icon: null }])
  const remove = (i: number) => setCh((xs) => xs.filter((_, k) => k !== i))

  // Fetch the favicon of a custom link and set it on the row that still has that link.
  // `auto`: after leaving the link field; stays quiet when the site has no icon.
  const fetchIcon = async (link: string, auto: boolean) => {
    const url = link.trim()
    if (!/^https?:\/\/\S+$/i.test(url)) {
      if (!auto)
        toast(L('ใส่ลิงก์ที่ขึ้นต้นด้วย https:// ก่อน', 'Enter an https:// link first'), false)
      return
    }
    tried.current.add(url)
    setFetching((f) => ({ ...f, [url]: true }))
    const r = await fetchLinkIconAction(url)
    setFetching((f) => ({ ...f, [url]: false }))
    if (r.ok && r.item) {
      const item = r.item
      media.add(item)
      setCh((xs) =>
        xs.map((x) =>
          x.kind === 'link' && x.value.trim() === url
            ? { ...x, icon: { id: item.id, url: item.url, fill: true } }
            : x,
        ),
      )
    }
    if (!auto || r.ok) toast(r.message, r.ok)
  }

  const save = () =>
    start(async () => {
      const r = await saveContactFabAction(enabled, v)
      toast(r.message, r.ok)
    })

  const live = v.channels.filter((c) => c.on && fabHref(c, shop))

  return (
    <>
      <WebsiteHead
        lang={lang}
        tab="fab"
        lede={L(
          'ปุ่มกลมมุมขวาล่าง กดแล้วแสดงช่องทางติดต่อร้าน',
          'The round button at the bottom right that opens the shop’s contact channels',
        )}
        acts={
          <button className="btn y" type="button" disabled={pending} onClick={save}>
            <Icon name="check" />
            {L('บันทึกและเผยแพร่', 'Save & publish')}
          </button>
        }
      />

      <div className="fabg">
        <div className="fabf">
          <section className="card fsec">
            <h3>{L('การแสดงผล', 'Display')}</h3>
            <label className="switch">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              <i />
              <span>{L('แสดงปุ่มติดต่อลอย', 'Show the floating contact button')}</span>
            </label>
            <div className="fabw">
              <label className="chk">
                <input
                  type="checkbox"
                  disabled={!enabled}
                  checked={v.mobile}
                  onChange={(e) => setV((o) => ({ ...o, mobile: e.target.checked }))}
                />
                <span>{L('บนมือถือ', 'On phones')}</span>
              </label>
              <label className="chk">
                <input
                  type="checkbox"
                  disabled={!enabled}
                  checked={v.desktop}
                  onChange={(e) => setV((o) => ({ ...o, desktop: e.target.checked }))}
                />
                <span>
                  {L('บนคอมพิวเตอร์/แท็บเล็ต (จอกว้าง)', 'On computers/tablets (wide screens)')}
                </span>
              </label>
            </div>
            <p className="hint">
              {L(
                'ปุ่มจะซ่อนเองในหน้าตะกร้า ชำระเงิน และหน้าจ่ายเงิน',
                'The button hides itself on the cart, checkout and payment pages',
              )}
            </p>
          </section>

          <section className="card fsec">
            <h3>{L('ช่องทางติดต่อ', 'Contact channels')}</h3>
            <p className="hint">
              {L(
                'เปิด/ปิดแต่ละช่องทาง ลาก ⋮⋮ หรือกดลูกศรเพื่อเรียง (บนสุด = อยู่ไกลปุ่มที่สุด) ช่องลิงก์ว่างไว้ = ใช้จาก',
                'Turn each channel on or off; drag ⋮⋮ or use the arrows to reorder (top = farthest from the button). Leave a link empty to use',
              )}{' '}
              <Link href={`${BO}/website?tab=site`}>{L('ข้อมูลร้าน', 'Shop info')}</Link>
            </p>
            <div className="mnul">
              {v.channels.map((c, i) => {
                const from = FAB_FROM_SHOP[c.kind]
                const shopVal = from ? shop[from] : ''
                const href = fabHref(c, shop)
                return (
                  <div
                    key={`${c.kind}${i}`}
                    className={`mnur fabr pb${c.on ? '' : ' off'}${drag === i ? ' drag' : ''}${
                      over === i && drag !== null && drag !== i
                        ? drag < i
                          ? ' dropb'
                          : ' dropa'
                        : ''
                    }`}
                    onDragOver={(e) => {
                      if (dragRef.current === null) return
                      e.preventDefault()
                      if (over !== i) setOver(i)
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      const f = dragRef.current
                      if (f !== null) moveTo(f, i)
                      dragRef.current = null
                      setDrag(null)
                      setOver(null)
                    }}
                  >
                    <span
                      className="grip"
                      aria-hidden="true"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move'
                        e.dataTransfer.setData('text/plain', String(i))
                        dragRef.current = i
                        setDrag(i)
                      }}
                      onDragEnd={() => {
                        dragRef.current = null
                        setDrag(null)
                        setOver(null)
                      }}
                    >
                      ⋮⋮
                    </span>
                    <div className="mnuw">
                      <div className="fabh">
                        <FabBadge kind={c.kind} src={c.icon?.url} fill={c.icon?.fill} />
                        <b>{L(...KIND_NAME[c.kind])}</b>
                        <label className="switch sm">
                          <input
                            type="checkbox"
                            checked={c.on}
                            aria-label={L('แสดงช่องทางนี้', 'Show this channel')}
                            onChange={(e) => patch(i, { on: e.target.checked })}
                          />
                          <i />
                        </label>
                      </div>
                      <input
                        className="inp"
                        aria-label={L('ลิงก์ / เบอร์ / อีเมล', 'Link / number / email')}
                        placeholder={
                          shopVal
                            ? `${L('จากข้อมูลร้าน', 'From Shop info')}: ${shopVal}`
                            : PLACEHOLDER[c.kind]
                        }
                        spellCheck={false}
                        value={c.value}
                        onChange={(e) => patch(i, { value: e.target.value })}
                        onBlur={(e) => {
                          const url = e.target.value.trim()
                          if (c.kind === 'link' && !c.icon && url && !tried.current.has(url))
                            void fetchIcon(url, true)
                        }}
                      />
                      {c.kind === 'link' && (
                        <div className="fabicon">
                          <button
                            type="button"
                            className="btn o sm"
                            disabled={!!fetching[c.value.trim()]}
                            onClick={() => void fetchIcon(c.value, false)}
                          >
                            <Icon name="download" />
                            {fetching[c.value.trim()]
                              ? L('กำลังดึง…', 'Fetching…')
                              : L('ดึงจากเว็บ', 'Fetch from site')}
                          </button>
                          <button type="button" className="btn o sm" onClick={() => setPicking(i)}>
                            <Icon name="image" />
                            {L('อัปโหลดเอง', 'Upload')}
                          </button>
                          {c.icon && (
                            <button
                              type="button"
                              className="ibtn"
                              title={L('ใช้ไอคอนลิงก์ปกติ', 'Use the plain link icon')}
                              aria-label={L('ใช้ไอคอนลิงก์ปกติ', 'Use the plain link icon')}
                              onClick={() => patch(i, { icon: null })}
                            >
                              <Icon name="x" />
                            </button>
                          )}
                        </div>
                      )}
                      <div className="mnun">
                        <input
                          className="inp"
                          aria-label={L('ชื่อปุ่ม (ไทย)', 'Label (Thai)')}
                          placeholder={`TH · ${FAB_DEFAULT_LABEL[c.kind].th}`}
                          value={c.th}
                          maxLength={40}
                          onFocus={() => setPv('th')}
                          onChange={(e) => patch(i, { th: e.target.value })}
                        />
                        <input
                          className="inp"
                          aria-label={L('ชื่อปุ่ม (อังกฤษ)', 'Label (English)')}
                          placeholder={`EN · ${FAB_DEFAULT_LABEL[c.kind].en}`}
                          value={c.en}
                          maxLength={40}
                          onFocus={() => setPv('en')}
                          onChange={(e) => patch(i, { en: e.target.value })}
                        />
                      </div>
                      {c.on && !href && (
                        <small className="fabwarn">
                          {c.kind === 'messenger'
                            ? L(
                                'ใส่ลิงก์ m.me หรือชื่อเพจ Facebook ไม่งั้นช่องทางนี้จะไม่แสดง',
                                'Add an m.me link or the Facebook page name, or this channel stays hidden',
                              )
                            : L(
                                'ยังไม่มีลิงก์ที่ใช้ได้ ช่องทางนี้จะไม่แสดง',
                                'No usable link yet, so this channel stays hidden',
                              )}
                        </small>
                      )}
                    </div>
                    <span className="blact">
                      <button
                        type="button"
                        className="ibtn"
                        disabled={i === 0}
                        aria-label={L('ย้ายขึ้น', 'Move up')}
                        onClick={() => moveTo(i, i - 1)}
                      >
                        <Icon name="back" className="up" />
                      </button>
                      <button
                        type="button"
                        className="ibtn"
                        disabled={i === v.channels.length - 1}
                        aria-label={L('ย้ายลง', 'Move down')}
                        onClick={() => moveTo(i, i + 1)}
                      >
                        <Icon name="back" className="down" />
                      </button>
                      {c.kind === 'link' && (
                        <button
                          type="button"
                          className="ibtn"
                          aria-label={L('ลบลิงก์นี้', 'Remove this link')}
                          onClick={() => remove(i)}
                        >
                          <Icon name="trash" />
                        </button>
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
            <button type="button" className="btn" style={{ marginTop: 12 }} onClick={addLink}>
              <Icon name="plus" />
              {L('เพิ่มลิงก์อื่น', 'Add a custom link')}
            </button>
          </section>
        </div>

        <aside className="card fabpv" aria-label={L('ตัวอย่าง', 'Preview')}>
          <span className="site">
            {L('ตัวอย่างตอนกดปุ่ม', 'Preview when opened')}
            <span className="seg">
              {(['th', 'en'] as const).map((l) => (
                <button key={l} type="button" aria-pressed={pv === l} onClick={() => setPv(l)}>
                  {l.toUpperCase()}
                </button>
              ))}
            </span>
          </span>
          <div className="fabscr">
            {enabled && live.length > 0 ? (
              <ul>
                {live.map((c, i) => (
                  <li key={`${c.kind}${i}`}>
                    <span className="cfab-label">{fabLabel(c, pv)}</span>
                    <FabBadge kind={c.kind} src={c.icon?.url} fill={c.icon?.fill} />
                  </li>
                ))}
                <li>
                  <span className="fabbtn" aria-hidden="true">
                    ✕
                  </span>
                </li>
              </ul>
            ) : (
              <p className="muted small">
                {enabled
                  ? L('ยังไม่มีช่องทางที่แสดง ปุ่มจะไม่ขึ้น', 'No channel to show, so no button')
                  : L('ปิดปุ่มอยู่', 'The button is off')}
              </p>
            )}
          </div>
        </aside>
      </div>
      {picking !== null && v.channels[picking] && (
        <MediaPicker
          lang={lang}
          library={media.lib}
          onUploaded={media.add}
          selected={v.channels[picking].icon ? [v.channels[picking].icon!.id] : []}
          onChange={(ids) => {
            const m = ids[0] ? media.byId.get(ids[0]) : undefined
            patch(picking, { icon: m ? { id: m.id, url: m.url } : null })
          }}
          onClose={() => setPicking(null)}
          title={L('ไอคอนของลิงก์', 'Link icon')}
          hint={L(
            'รูปสี่เหลี่ยมจัตุรัส พื้นใสหรือพื้นขาว จะแสดงในวงกลมสีขาว',
            'A square picture, transparent or white background. It shows in a white circle',
          )}
          size="128 × 128"
        />
      )}
    </>
  )
}
