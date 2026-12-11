'use client'

import Link from 'next/link'
import { useRef, useState, useTransition } from 'react'

import type { MenuEntry } from '@/site/menu'

import { saveMenuAction } from '../actions/site'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { BO } from '../nav'
import { WebsiteHead } from './fields'
import { useToast } from './Toast'

export type MenuItem = {
  key: string
  kind: 'site' | 'page'
  // Default names, used when the shop leaves its own name empty
  name: { th: string; en: string }
  path: string
}

// Top menu of the website: drag (or use the arrows) to reorder, the eye to hide or show,
// and optional TH/EN names. A preview shows the menu as visitors will see it.
export function MenuEditor({
  lang,
  items,
  rows: initial,
}: {
  lang: Lang
  items: MenuItem[]
  rows: MenuEntry[]
}) {
  const L = translator(lang)
  const toast = useToast()
  const [pending, start] = useTransition()
  const [rows, setRows] = useState(initial)
  const [pv, setPv] = useState<'th' | 'en'>(lang)
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  // The dragged row's index, read in the drop handler (state may not have re-rendered yet)
  const dragRef = useRef<number | null>(null)
  const byKey = new Map(items.map((i) => [i.key, i]))

  const moveTo = (from: number, to: number) =>
    setRows((xs) => {
      if (to < 0 || to >= xs.length || from === to) return xs
      const next = [...xs]
      const [x] = next.splice(from, 1)
      next.splice(to, 0, x)
      return next
    })
  const patch = (i: number, p: Partial<MenuEntry>) =>
    setRows((xs) => xs.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const reset = () => setRows(items.map((it) => ({ key: it.key, hidden: false, th: '', en: '' })))

  const save = () =>
    start(async () => {
      const r = await saveMenuAction(rows)
      toast(r.message, r.ok)
    })

  const shown = rows.filter((r) => !r.hidden)
  const label = (r: MenuEntry, l: 'th' | 'en') => r[l] || byKey.get(r.key)?.name[l] || r.key

  return (
    <>
      <WebsiteHead
        lang={lang}
        tab="menu"
        lede={L(
          'เรียงลำดับ ซ่อน/แสดง และตั้งชื่อเมนูด้านบนของเว็บไซต์ (ใช้กับเมนูมือถือและ footer ด้วย)',
          'Order, hide/show and rename the website’s top menu (also used by the phone menu and footer)',
        )}
        acts={
          <>
            <button className="btn" type="button" disabled={pending} onClick={reset}>
              {L('คืนค่าเริ่มต้น', 'Reset to default')}
            </button>
            <button className="btn y" type="button" disabled={pending} onClick={save}>
              <Icon name="check" />
              {L('บันทึกและเผยแพร่', 'Save & publish')}
            </button>
          </>
        }
      />

      <section className="card fsec mnu" style={{ maxWidth: 880 }}>
        <div className="mnupv" aria-label={L('ตัวอย่างเมนู', 'Menu preview')}>
          <span className="site">
            {L('ตัวอย่างเมนู', 'Menu preview')}
            <span className="seg">
              {(['th', 'en'] as const).map((l) => (
                <button key={l} type="button" aria-pressed={pv === l} onClick={() => setPv(l)}>
                  {l.toUpperCase()}
                </button>
              ))}
            </span>
          </span>
          <nav>
            {shown.length ? (
              shown.map((r) => <span key={r.key}>{label(r, pv)}</span>)
            ) : (
              <em className="muted">{L('ไม่มีเมนูที่แสดง', 'No items shown')}</em>
            )}
          </nav>
        </div>

        <p className="muted small">
          {L(
            'ลากที่ ⋮⋮ หรือกดลูกศรเพื่อเรียงลำดับ · ช่องชื่อว่างไว้ = ใช้ชื่อเดิม · หน้าที่สร้างเองจะมาที่นี่เมื่อเผยแพร่และติ๊ก "แสดงในเมนู" ในหน้านั้น',
            'Drag ⋮⋮ or use the arrows to reorder · Leave a name empty to keep the default · Custom pages appear here once published with "Show in menu" ticked',
          )}{' '}
          <Link href={`${BO}/website?tab=pages`}>
            {L('ไปที่หน้าที่สร้างเอง', 'Go to custom pages')}
          </Link>
        </p>

        <div className="mnul">
          {rows.map((r, i) => {
            const it = byKey.get(r.key)
            if (!it) return null
            return (
              <div
                key={r.key}
                className={`mnur pb${r.hidden ? ' off' : ''}${drag === i ? ' drag' : ''}${
                  over === i && drag !== null && drag !== i ? (drag < i ? ' dropb' : ' dropa') : ''
                }`}
                onDragOver={(e) => {
                  if (dragRef.current === null) return
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  if (over !== i) setOver(i)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  const from = dragRef.current
                  if (from !== null) moveTo(from, i)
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
                  <b>
                    {it.name[lang]}
                    <small className="muted">
                      {' '}
                      · {it.kind === 'page' ? L('หน้าที่สร้างเอง', 'Custom page') : it.path}
                    </small>
                  </b>
                  <div className="mnun">
                    <input
                      className="inp"
                      aria-label={L('ชื่อเมนู (ไทย)', 'Menu name (Thai)')}
                      placeholder={`TH · ${it.name.th}`}
                      value={r.th}
                      maxLength={40}
                      onFocus={() => setPv('th')}
                      onChange={(e) => patch(i, { th: e.target.value })}
                    />
                    <input
                      className="inp"
                      aria-label={L('ชื่อเมนู (อังกฤษ)', 'Menu name (English)')}
                      placeholder={`EN · ${it.name.en}`}
                      value={r.en}
                      maxLength={40}
                      onFocus={() => setPv('en')}
                      onChange={(e) => patch(i, { en: e.target.value })}
                    />
                  </div>
                </div>
                <span className="blact">
                  <button
                    type="button"
                    className="ibtn"
                    aria-pressed={!r.hidden}
                    aria-label={
                      r.hidden
                        ? L('แสดงเมนูนี้', 'Show this item')
                        : L('ซ่อนเมนูนี้', 'Hide this item')
                    }
                    title={
                      r.hidden
                        ? L('ซ่อนอยู่ · กดเพื่อแสดง', 'Hidden · click to show')
                        : L('แสดงอยู่ · กดเพื่อซ่อน', 'Shown · click to hide')
                    }
                    onClick={() => patch(i, { hidden: !r.hidden })}
                  >
                    <Icon name="eye" />
                  </button>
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
                    disabled={i === rows.length - 1}
                    aria-label={L('ย้ายลง', 'Move down')}
                    onClick={() => moveTo(i, i + 1)}
                  >
                    <Icon name="back" className="down" />
                  </button>
                </span>
              </div>
            )
          })}
        </div>
      </section>
    </>
  )
}
