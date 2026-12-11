'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition, type ReactNode } from 'react'

import { isReservedPageSlug, PAGE_SEO_LIMITS, videoEmbed } from '@/lib/pageSlugs'

import { deletePageAction, savePageAction } from '../actions/pages'
import { plainInline, type Block } from '../blocks'
import type { MediaItem } from '../data'
import { slugify } from '../format'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { BO } from '../nav'
import {
  newButton,
  newCard,
  newFaq,
  newPageBlock,
  PAGE_BLOCK_LABEL,
  PAGE_BLOCK_TYPES,
  type PageBlock,
  type PageBlockType,
  type PageInput,
} from '../pages'
import { BlockEditor, BlocksPreview, InlineText } from './BlockEditor'
import { Count, LocTabs, PhotoField, type Loc, type Pair } from './fields'
import { MediaPicker, SizeNote, useLibrary } from './MediaPicker'
import { useToast } from './Toast'

type Library = ReturnType<typeof useLibrary>
const LIST = `${BO}/website?tab=pages`

// Free-page builder: page details, a stack of blocks (add, reorder by drag or arrows, copy,
// remove, fold) and the search snippet, with a live preview of the page on the right.
export function PageEditor({
  lang,
  value,
  library,
  canDelete,
}: {
  lang: Lang
  value: PageInput
  library: MediaItem[]
  canDelete: boolean
}) {
  const L = translator(lang)
  const toast = useToast()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [v, setV] = useState(value)
  const [tl, setTl] = useState<Loc>(lang)
  const [slugAuto, setSlugAuto] = useState(!value.id && !value.slug)
  const [folded, setFolded] = useState<string[]>([])
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  // The dragged block's index, read in the drop handler (state may not have re-rendered yet)
  const dragRef = useRef<number | null>(null)
  const [dirty, setDirty] = useState(false)
  const media = useLibrary(library)

  const patch = (p: Partial<PageInput>) => {
    setDirty(true)
    setV((o) => ({ ...o, ...p }))
  }
  const setPair = (k: 'title' | 'seoTitle' | 'seoDescription' | 'navLabel', text: string) => {
    setDirty(true)
    setV((o) => ({
      ...o,
      [k]: { ...o[k], [tl]: text },
      ...(k === 'title' && tl === 'en' && slugAuto ? { slug: slugify(text) } : {}),
    }))
  }
  const setBlock = (key: string, next: PageBlock) =>
    patch({ blocks: v.blocks.map((b) => (b.key === key ? next : b)) })
  const moveTo = (from: number, to: number) => {
    if (to < 0 || to >= v.blocks.length || from === to) return
    const next = [...v.blocks]
    const [b] = next.splice(from, 1)
    next.splice(to, 0, b)
    patch({ blocks: next })
  }
  const addBlock = (type: PageBlockType) => {
    const b = newPageBlock(type)
    patch({ blocks: [...v.blocks, b] })
    requestAnimationFrame(() =>
      document
        .getElementById(`pb-${b.key}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    )
  }
  const copyBlock = (i: number) => {
    // A copy is a new row: fresh keys and no stored ids
    const src = v.blocks[i]
    const fresh = newPageBlock(src.type)
    const clone = JSON.parse(JSON.stringify(src)) as PageBlock
    const rekey = <T extends { key: string; id: string | null }>(xs: T[]) =>
      xs.map((x) => ({ ...x, key: `${fresh.key}${x.key}`, id: null }))
    const copy = { ...clone, key: fresh.key, id: null } as PageBlock
    if (copy.type === 'cards' || copy.type === 'faq')
      copy.items = rekey(copy.items as never) as never
    if (copy.type === 'cta') copy.buttons = rekey(copy.buttons)
    const next = [...v.blocks]
    next.splice(i + 1, 0, copy)
    patch({ blocks: next })
  }
  const removeBlock = (key: string) => patch({ blocks: v.blocks.filter((b) => b.key !== key) })
  const toggleFold = (key: string) =>
    setFolded((f) => (f.includes(key) ? f.filter((x) => x !== key) : [...f, key]))

  const save = () =>
    start(async () => {
      const r = await savePageAction(v)
      toast(r.message, r.ok)
      if (!r.ok) return
      setDirty(false)
      if (r.redirect) {
        if (!v.id) router.replace(r.redirect)
        else router.refresh()
      }
    })

  const remove = () => {
    if (!v.id) return
    if (!window.confirm(L('ลบหน้านี้ถาวร?', 'Delete this page for good?'))) return
    start(async () => {
      const r = await deletePageAction(v.id!)
      toast(r.message, r.ok)
      if (r.ok) router.replace(r.redirect ?? LIST)
    })
  }

  const heading =
    (lang === 'en' ? v.title.en || v.title.th : v.title.th || v.title.en) ||
    L('หน้าใหม่', 'New page')
  const saveLabel = v.published
    ? L('บันทึกและเผยแพร่', 'Save & publish')
    : L('บันทึกฉบับร่าง', 'Save draft')
  const reserved = v.slug && isReservedPageSlug(v.slug)
  const slugChanged = Boolean(v.id && v.savedSlug && v.slug && v.slug !== v.savedSlug)
  const seoTitle = v.seoTitle[tl] || v.title[tl] || v.title.th
  const seoDesc = v.seoDescription[tl]
  const previewHref = v.id ? `/${tl}/preview/page/${v.id}` : null
  const liveHref = v.published && v.savedSlug ? `/${tl}/${v.savedSlug}` : null

  return (
    <>
      <Link className="back" href={LIST}>
        <Icon name="back" />
        {L('หน้าที่สร้างเอง', 'Custom pages')}
      </Link>
      <div className="ph" style={{ marginTop: 4 }}>
        <div>
          <h1>{heading}</h1>
          <p className="lede">
            {L(
              'เพิ่มบล็อกแล้วเรียงลำดับได้ตามใจ ตัวอย่างด้านขวาเปลี่ยนตามทันที',
              'Add blocks in any order; the preview on the right updates as you type',
            )}
          </p>
        </div>
        <div className="acts">
          {previewHref && (
            <a
              className="btn o"
              href={previewHref}
              target="_blank"
              rel="noreferrer"
              title={
                dirty
                  ? L(
                      'แสดงฉบับที่บันทึกล่าสุด กดบันทึกก่อน',
                      'Shows the last saved version; save first',
                    )
                  : undefined
              }
            >
              <Icon name="eye" />
              {L('ดูหน้าจริง', 'Preview page')}
            </a>
          )}
          <button className="btn y" type="button" disabled={pending} onClick={save}>
            <Icon name="check" />
            {saveLabel}
          </button>
        </div>
      </div>

      <div className="edit art pged">
        <div className="forms">
          <section className="card fsec">
            <h3>
              <span className="no">1</span>
              {L('ข้อมูลหน้า', 'Page details')}
            </h3>
            <p className="hint">
              {L(
                'ชื่อหน้า ลิงก์ และการแสดงในเมนู · เนื้อหาเขียนได้ทั้งไทยและอังกฤษ',
                'Title, link and menu · write Thai and English',
              )}
            </p>
            <LocTabs tl={tl} onChange={setTl} />
            <label className="field">
              <span>
                {L('ชื่อหน้า', 'Page title')} ({tl.toUpperCase()})
              </span>
              <input
                className="inp"
                value={v.title[tl]}
                placeholder={tl === 'en' ? v.title.th : ''}
                onChange={(e) => setPair('title', e.target.value)}
              />
            </label>
            <label className="field">
              <span>{L('ลิงก์ของหน้า', 'Page link')}</span>
              <span className="slugin">
                <em>divepotato.com/{tl}/</em>
                <input
                  className="inp"
                  value={v.slug}
                  placeholder={L('สร้างจากชื่อภาษาอังกฤษ', 'From the English title')}
                  onChange={(e) => {
                    setSlugAuto(false)
                    patch({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })
                  }}
                />
              </span>
            </label>
            {reserved && (
              <p className="banner red small" style={{ marginBottom: 12 }}>
                <Icon name="alert" />
                {L(
                  `/${v.slug} เป็นหน้าที่เว็บไซต์ใช้อยู่แล้ว ตั้งชื่ออื่น`,
                  `/${v.slug} is already used by the site; pick another`,
                )}
              </p>
            )}
            {slugChanged && !reserved && (
              <p className="banner amb small" style={{ marginBottom: 12 }}>
                <Icon name="link" />
                {L(
                  `ลิงก์เดิม /${v.savedSlug} จะพาไปหน้าใหม่ให้อัตโนมัติ`,
                  `The old link /${v.savedSlug} will redirect here`,
                )}
              </p>
            )}
            <div className="pgsw">
              <label className="switch">
                <input
                  type="checkbox"
                  checked={v.published}
                  onChange={(e) => patch({ published: e.target.checked })}
                />
                <i />
                <span>{L('เผยแพร่บนเว็บไซต์', 'Publish on website')}</span>
              </label>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={v.showInNav}
                  onChange={(e) => patch({ showInNav: e.target.checked })}
                />
                <i />
                <span>{L('แสดงในเมนูด้านบน', 'Show in the top menu')}</span>
              </label>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={v.noindex}
                  onChange={(e) => patch({ noindex: e.target.checked })}
                />
                <i />
                <span>
                  {L('ไม่ให้ Google เก็บหน้านี้ (noindex)', 'Hide from Google (noindex)')}
                </span>
              </label>
            </div>
            {v.showInNav && (
              <div className="f2" style={{ marginTop: 12 }}>
                <label className="field">
                  <span>
                    {L('ชื่อในเมนู', 'Menu label')} ({tl.toUpperCase()}){' '}
                    <Count s={v.navLabel[tl]} max={30} />
                  </span>
                  <input
                    className="inp"
                    maxLength={30}
                    value={v.navLabel[tl]}
                    placeholder={v.title[tl] || v.title.th}
                    onChange={(e) => setPair('navLabel', e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>{L('ลำดับในเมนู (น้อยมาก่อน)', 'Menu order (low first)')}</span>
                  <input
                    className="inp"
                    type="number"
                    value={v.navOrder}
                    onChange={(e) => patch({ navOrder: Number(e.target.value) || 0 })}
                  />
                </label>
              </div>
            )}
            {liveHref && (
              <p className="hint small" style={{ marginTop: 10 }}>
                {L('หน้านี้อยู่ที่', 'Live at')}{' '}
                <a href={liveHref} target="_blank" rel="noreferrer">
                  {liveHref}
                </a>
              </p>
            )}
          </section>

          <section className="card fsec">
            <h3>
              <span className="no">2</span>
              {L('บล็อกเนื้อหา', 'Content blocks')}
            </h3>
            <p className="hint">
              {L(
                'ลากที่หัวบล็อกหรือกดลูกศรเพื่อเรียงลำดับ · ภาษาที่กำลังแก้:',
                'Drag a block by its header or use the arrows to reorder · editing:',
              )}{' '}
              <b>{tl === 'th' ? 'ภาษาไทย' : 'English'}</b>
            </p>
            <LocTabs tl={tl} onChange={setTl} />
            <div className="pbs">
              {v.blocks.length === 0 && (
                <p className="muted small blempty">
                  {L('ยังไม่มีบล็อก · เลือกบล็อกด้านล่าง', 'No blocks yet · pick one below')}
                </p>
              )}
              {v.blocks.map((b, i) => {
                const [th, en, ic] = PAGE_BLOCK_LABEL[b.type]
                const open = !folded.includes(b.key)
                return (
                  <div
                    key={b.key}
                    id={`pb-${b.key}`}
                    className={`pb${drag === i ? ' drag' : ''}${
                      over === i && drag !== null && drag !== i
                        ? drag < i
                          ? ' dropb'
                          : ' dropa'
                        : ''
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
                    <div
                      className="pbh"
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
                      <span className="grip" aria-hidden="true">
                        ⋮⋮
                      </span>
                      <button
                        type="button"
                        className="pbt"
                        aria-expanded={open}
                        onClick={() => toggleFold(b.key)}
                      >
                        <Icon name={ic} />
                        <b>
                          {i + 1}. {L(th, en)}
                        </b>
                        <small className="muted">{blockSummary(b, tl)}</small>
                      </button>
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
                          disabled={i === v.blocks.length - 1}
                          aria-label={L('ย้ายลง', 'Move down')}
                          onClick={() => moveTo(i, i + 1)}
                        >
                          <Icon name="back" className="down" />
                        </button>
                        <button
                          type="button"
                          className="ibtn"
                          aria-label={L('ทำสำเนาบล็อก', 'Duplicate block')}
                          title={L('ทำสำเนา', 'Duplicate')}
                          onClick={() => copyBlock(i)}
                        >
                          <Icon name="copy" />
                        </button>
                        <button
                          type="button"
                          className="ibtn"
                          aria-label={L('ลบบล็อก', 'Remove block')}
                          title={L('ลบ', 'Remove')}
                          onClick={() => removeBlock(b.key)}
                        >
                          <Icon name="trash" />
                        </button>
                      </span>
                    </div>
                    {open && (
                      <div className="pbb">
                        <BlockFields
                          lang={lang}
                          tl={tl}
                          b={b}
                          media={media}
                          onChange={(n) => setBlock(b.key, n)}
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            <p className="field" style={{ margin: '18px 0 8px' }}>
              <span>{L('เพิ่มบล็อก', 'Add a block')}</span>
            </p>
            <div className="pbadd">
              {PAGE_BLOCK_TYPES.map((k) => {
                const [th, en, ic, hth, hen] = PAGE_BLOCK_LABEL[k]
                return (
                  <button key={k} type="button" onClick={() => addBlock(k)}>
                    <Icon name={ic} />
                    <b>{L(th, en)}</b>
                    <small>{L(hth, hen)}</small>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="card fsec">
            <h3>
              <span className="no">3</span>
              SEO
            </h3>
            <p className="hint">
              {L(
                'ข้อความที่ขึ้นบน Google · ต้องใส่คำอธิบายทั้งไทยและอังกฤษก่อนเผยแพร่',
                'What Google shows · a Thai and English description is required to publish',
              )}{' '}
              · {tl === 'th' ? 'ภาษาไทย' : 'English'}
            </p>
            <LocTabs tl={tl} onChange={setTl} />
            <label className="field">
              <span>
                {L('หัวข้อบน Google', 'Search title')}{' '}
                <Count s={v.seoTitle[tl]} max={PAGE_SEO_LIMITS.title} />
              </span>
              <input
                className="inp"
                maxLength={70}
                value={v.seoTitle[tl]}
                placeholder={v.title[tl] || v.title.th}
                onChange={(e) => setPair('seoTitle', e.target.value)}
              />
            </label>
            <label className="field">
              <span>
                {L('คำอธิบายบน Google', 'Search description')} *{' '}
                <Count s={v.seoDescription[tl]} max={PAGE_SEO_LIMITS.description} />
              </span>
              <textarea
                className="inp"
                rows={3}
                maxLength={170}
                value={v.seoDescription[tl]}
                placeholder={L(
                  'สรุปหน้านี้ 1-2 ประโยค ประมาณ 120-160 ตัวอักษร',
                  'Sum up the page in 1-2 sentences, about 120-160 characters',
                )}
                onChange={(e) => setPair('seoDescription', e.target.value)}
              />
            </label>
            <PhotoField
              lang={lang}
              label={L('รูปตอนแชร์ลิงก์ (Facebook, LINE)', 'Share image (Facebook, LINE)')}
              value={v.seoImage}
              onChange={(id) => patch({ seoImage: id })}
              media={media}
              size="1200 × 630"
              hint={L(
                'เว้นว่างได้ ระบบจะใช้รูปแบนเนอร์แรกของหน้า',
                'Optional; the first banner photo is used',
              )}
            />
            <div className="serp">
              <small>
                divepotato.com › {tl} › {v.slug || '…'}
              </small>
              <b>{seoTitle || L('ชื่อหน้า', 'Page title')}</b>
              <span>{seoDesc || L('(ยังไม่มีคำอธิบาย)', '(no description yet)')}</span>
            </div>
          </section>

          <div className="savebar">
            {v.id && canDelete && (
              <button className="btn t" type="button" disabled={pending} onClick={remove}>
                <Icon name="trash" />
                {L('ลบหน้านี้', 'Delete page')}
              </button>
            )}
            <button className="btn y lg" type="button" disabled={pending} onClick={save}>
              <Icon name="check" />
              {saveLabel}
            </button>
          </div>
        </div>

        <aside className="prev">
          <p className="lab">
            <Icon name="eye" />
            {L('ตัวอย่างหน้า', 'Page preview')} · {tl.toUpperCase()}
          </p>
          <div className="artpv pgpv">
            {!v.published && (
              <span className="pill st-hold pgdraft">{tl === 'en' ? 'Draft' : 'ฉบับร่าง'}</span>
            )}
            {v.blocks.length === 0 && (
              <p className="muted small" style={{ padding: 24 }}>
                …
              </p>
            )}
            {v.blocks.map((b) => (
              <BlockPreview
                key={b.key}
                b={b}
                tl={tl}
                byId={media.byId}
                title={v.title[tl] || v.title.th}
              />
            ))}
          </div>
        </aside>
      </div>
    </>
  )
}

// ---------- one block's fields ----------

const tx = (p: Pair, tl: Loc) => p[tl]

function BlockFields({
  lang,
  tl,
  b,
  media,
  onChange,
}: {
  lang: Lang
  tl: Loc
  b: PageBlock
  media: Library
  onChange: (b: PageBlock) => void
}) {
  const L = translator(lang)
  const U = tl.toUpperCase()
  const [gallery, setGallery] = useState(false)
  // Text input for one localized field of this block
  const text = (label: string, val: Pair, set: (p: Pair) => void, area = false, ph = '') => (
    <label className="field">
      <span>
        {label} ({U})
      </span>
      {area ? (
        <textarea
          className="inp"
          rows={3}
          value={tx(val, tl)}
          placeholder={tl === 'en' ? val.th : ph}
          onChange={(e) => set({ ...val, [tl]: e.target.value })}
        />
      ) : (
        <input
          className="inp"
          value={tx(val, tl)}
          placeholder={tl === 'en' ? val.th : ph}
          onChange={(e) => set({ ...val, [tl]: e.target.value })}
        />
      )}
    </label>
  )
  const linkInput = (val: string, set: (s: string) => void, label = L('ลิงก์', 'Link')) => (
    <label className="field">
      <span>{label}</span>
      <input
        className="inp"
        value={val}
        placeholder="/trips · https://…"
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )

  switch (b.type) {
    case 'hero':
      return (
        <>
          <PhotoField
            lang={lang}
            label={L('รูปพื้นหลัง', 'Background photo')}
            value={b.image}
            onChange={(image) => onChange({ ...b, image })}
            media={media}
            size="1920 × 1080"
          />
          {text(L('หัวข้อ', 'Title'), b.title, (title) => onChange({ ...b, title }))}
          {text(
            L('ข้อความรอง', 'Subtitle'),
            b.subtitle,
            (subtitle) => onChange({ ...b, subtitle }),
            true,
          )}
          <div className="f2">
            {text(L('ข้อความปุ่ม', 'Button label'), b.buttonLabel, (buttonLabel) =>
              onChange({ ...b, buttonLabel }),
            )}
            {linkInput(
              b.buttonLink,
              (buttonLink) => onChange({ ...b, buttonLink }),
              L('ลิงก์ปุ่ม', 'Button link'),
            )}
          </div>
        </>
      )
    case 'richText':
      return (
        <BlockEditor
          key={tl}
          lang={lang}
          label={L('ตัวแก้ไขข้อความ', 'Text editor')}
          blocks={b.content[tl]}
          onChange={(blocks: Block[]) =>
            onChange({ ...b, content: { ...b.content, [tl]: blocks } })
          }
          media={media}
        />
      )
    case 'imageText':
      return (
        <>
          <div className="f2">
            <PhotoField
              lang={lang}
              label={L('รูป', 'Photo')}
              value={b.image}
              onChange={(image) => onChange({ ...b, image })}
              media={media}
              size="1200 × 900"
            />
            <label className="field">
              <span>{L('รูปอยู่ด้าน', 'Photo side')}</span>
              <select
                className="inp"
                value={b.imageSide}
                onChange={(e) =>
                  onChange({ ...b, imageSide: e.target.value === 'right' ? 'right' : 'left' })
                }
              >
                <option value="left">{L('ซ้าย', 'Left')}</option>
                <option value="right">{L('ขวา', 'Right')}</option>
              </select>
            </label>
          </div>
          {text(L('หัวข้อ', 'Heading'), b.heading, (heading) => onChange({ ...b, heading }))}
          {text(L('ข้อความ', 'Text'), b.text, (t) => onChange({ ...b, text: t }), true)}
          <div className="f2">
            {text(L('ข้อความปุ่ม', 'Button label'), b.buttonLabel, (buttonLabel) =>
              onChange({ ...b, buttonLabel }),
            )}
            {linkInput(
              b.buttonLink,
              (buttonLink) => onChange({ ...b, buttonLink }),
              L('ลิงก์ปุ่ม', 'Button link'),
            )}
          </div>
        </>
      )
    case 'gallery':
      return (
        <>
          {text(L('หัวข้อ (ไม่ใส่ก็ได้)', 'Heading (optional)'), b.heading, (heading) =>
            onChange({ ...b, heading }),
          )}
          <div className="pggal">
            {b.images.map((id) => {
              const m = media.byId.get(id)
              return (
                <span key={id} className="pggi">
                  {m ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.url} alt={m.alt} />
                  ) : (
                    <span className="noimg">#{id}</span>
                  )}
                  <button
                    type="button"
                    className="ibtn"
                    aria-label={L('เอารูปออก', 'Remove photo')}
                    onClick={() => onChange({ ...b, images: b.images.filter((x) => x !== id) })}
                  >
                    <Icon name="x" />
                  </button>
                </span>
              )
            })}
            <button type="button" className="pggadd" onClick={() => setGallery(true)}>
              <Icon name="plus" />
              {L('เลือกรูป', 'Pick photos')}
            </button>
          </div>
          <SizeNote lang={lang} size="1600 × 1200" />
          {gallery && (
            <MediaPicker
              lang={lang}
              library={media.lib}
              onUploaded={media.add}
              multiple
              selected={b.images}
              onChange={(images) => onChange({ ...b, images })}
              onClose={() => setGallery(false)}
              title={L('รูปในแกลเลอรี', 'Gallery photos')}
              hint={L(
                'กดเลือกได้หลายรูป กดอีกครั้งเพื่อเอาออก',
                'Tap to add several; tap again to remove',
              )}
            />
          )}
        </>
      )
    case 'cards':
      return (
        <>
          {text(L('หัวข้อ (ไม่ใส่ก็ได้)', 'Heading (optional)'), b.heading, (heading) =>
            onChange({ ...b, heading }),
          )}
          <Rows
            lang={lang}
            items={b.items}
            onChange={(items) => onChange({ ...b, items })}
            add={newCard}
            addLabel={L('เพิ่มการ์ด', 'Add card')}
            render={(c, set) => (
              <>
                <PhotoField
                  lang={lang}
                  label={L('รูปการ์ด', 'Card photo')}
                  value={c.image}
                  onChange={(image) => set({ ...c, image })}
                  media={media}
                  size="800 × 600"
                />
                {text(L('หัวข้อการ์ด', 'Card title'), c.title, (title) => set({ ...c, title }))}
                {text(L('ข้อความสั้น', 'Short text'), c.text, (t) => set({ ...c, text: t }), true)}
                {linkInput(c.link, (link) => set({ ...c, link }))}
              </>
            )}
          />
        </>
      )
    case 'cta':
      return (
        <>
          {text(L('หัวข้อ', 'Heading'), b.heading, (heading) => onChange({ ...b, heading }))}
          {text(L('ข้อความ', 'Text'), b.text, (t) => onChange({ ...b, text: t }), true)}
          <Rows
            lang={lang}
            items={b.buttons}
            max={3}
            onChange={(buttons) => onChange({ ...b, buttons })}
            add={() => newButton('link')}
            addLabel={L('เพิ่มปุ่ม', 'Add button')}
            render={(c, set) => (
              <div className="f3">
                <label className="field">
                  <span>{L('ชนิดปุ่ม', 'Button kind')}</span>
                  <select
                    className="inp"
                    value={c.kind}
                    onChange={(e) => set({ ...c, kind: e.target.value as typeof c.kind })}
                  >
                    <option value="link">{L('ลิงก์ (เช่น หน้าจอง)', 'Link (e.g. booking)')}</option>
                    <option value="line">{L('แชต LINE ของร้าน', 'Shop LINE chat')}</option>
                    <option value="phone">{L('โทรหาร้าน', 'Call the shop')}</option>
                  </select>
                </label>
                {text(L('ข้อความปุ่ม', 'Label'), c.label, (label) => set({ ...c, label }))}
                {c.kind === 'link' ? (
                  linkInput(c.link, (link) => set({ ...c, link }))
                ) : (
                  <p className="hint small" style={{ alignSelf: 'center' }}>
                    {c.kind === 'line'
                      ? L('ใช้ลิงก์ LINE จากข้อมูลร้าน', 'Uses the LINE link from Shop info')
                      : L('ใช้เบอร์โทรจากข้อมูลร้าน', 'Uses the phone from Shop info')}
                  </p>
                )}
              </div>
            )}
          />
        </>
      )
    case 'faq':
      return (
        <>
          {text(
            L('หัวข้อ', 'Heading'),
            b.heading,
            (heading) => onChange({ ...b, heading }),
            false,
            L('คำถามที่พบบ่อย', 'FAQ'),
          )}
          <Rows
            lang={lang}
            items={b.items}
            onChange={(items) => onChange({ ...b, items })}
            add={newFaq}
            addLabel={L('เพิ่มคำถาม', 'Add question')}
            render={(c, set) => (
              <>
                {text(L('คำถาม', 'Question'), c.question, (question) => set({ ...c, question }))}
                {text(L('คำตอบ', 'Answer'), c.answer, (answer) => set({ ...c, answer }), true)}
              </>
            )}
          />
        </>
      )
    case 'video': {
      const bad = b.url.trim() && !videoEmbed(b.url)
      return (
        <>
          <label className="field">
            <span>{L('ลิงก์ YouTube หรือ Vimeo', 'YouTube or Vimeo link')}</span>
            <input
              className="inp"
              value={b.url}
              placeholder="https://www.youtube.com/watch?v=…"
              onChange={(e) => onChange({ ...b, url: e.target.value })}
            />
          </label>
          {bad && (
            <p className="banner red small" style={{ marginBottom: 12 }}>
              <Icon name="alert" />
              {L('ลิงก์นี้ไม่ใช่วิดีโอ YouTube หรือ Vimeo', 'This is not a YouTube or Vimeo link')}
            </p>
          )}
          {text(L('คำบรรยาย (ไม่ใส่ก็ได้)', 'Caption (optional)'), b.caption, (caption) =>
            onChange({ ...b, caption }),
          )}
        </>
      )
    }
  }
}

// A small list of rows inside a block (cards, buttons, questions) with move and remove
function Rows<T extends { key: string }>({
  lang,
  items,
  onChange,
  add,
  addLabel,
  render,
  max,
}: {
  lang: Lang
  items: T[]
  onChange: (items: T[]) => void
  add: () => T
  addLabel: string
  render: (item: T, set: (item: T) => void) => ReactNode
  max?: number
}) {
  const L = translator(lang)
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  return (
    <div className="pbrows">
      {items.map((it, i) => (
        <div key={it.key} className="pbrow">
          <div className="pbrh">
            <b>#{i + 1}</b>
            <span className="blact">
              <button
                type="button"
                className="ibtn"
                disabled={i === 0}
                aria-label={L('ย้ายขึ้น', 'Move up')}
                onClick={() => move(i, -1)}
              >
                <Icon name="back" className="up" />
              </button>
              <button
                type="button"
                className="ibtn"
                disabled={i === items.length - 1}
                aria-label={L('ย้ายลง', 'Move down')}
                onClick={() => move(i, 1)}
              >
                <Icon name="back" className="down" />
              </button>
              <button
                type="button"
                className="ibtn"
                aria-label={L('ลบ', 'Remove')}
                onClick={() => onChange(items.filter((x) => x.key !== it.key))}
              >
                <Icon name="trash" />
              </button>
            </span>
          </div>
          {render(it, (n) => onChange(items.map((x) => (x.key === it.key ? n : x))))}
        </div>
      ))}
      {(!max || items.length < max) && (
        <button type="button" className="btn g sm" onClick={() => onChange([...items, add()])}>
          <Icon name="plus" />
          {addLabel}
        </button>
      )}
    </div>
  )
}

// One line under a folded block's name, so a long page stays easy to scan
function blockSummary(b: PageBlock, tl: Loc): string {
  const pick = (p: Pair) => p[tl] || p.th || p.en
  switch (b.type) {
    case 'hero':
      return pick(b.title)
    case 'richText':
      return plainInline(b.content[tl].find((x) => x.kind !== 'img')?.text ?? '').slice(0, 60)
    case 'imageText':
      return pick(b.heading)
    case 'gallery':
      return `${b.images.length} 📷 ${pick(b.heading)}`
    case 'cards':
      return `${b.items.length} × ${pick(b.heading)}`
    case 'cta':
      return pick(b.heading)
    case 'faq':
      return `${b.items.length} × ${pick(b.heading)}`
    case 'video':
      return b.url
  }
}

// ---------- live preview ----------

function BlockPreview({
  b,
  tl,
  byId,
  title,
}: {
  b: PageBlock
  tl: Loc
  byId: Map<number, MediaItem>
  title: string
}) {
  const pick = (p: Pair) => p[tl] || p.th
  const img = (id: number | null) => (id ? byId.get(id) : undefined)
  switch (b.type) {
    case 'hero': {
      const m = img(b.image)
      return (
        <div className="pv-hero" style={m ? { backgroundImage: `url(${m.url})` } : undefined}>
          <h1>{pick(b.title) || title}</h1>
          {pick(b.subtitle) && <p>{pick(b.subtitle)}</p>}
          {pick(b.buttonLabel) && <span className="pv-btn">{pick(b.buttonLabel)}</span>}
        </div>
      )
    }
    case 'richText':
      return (
        <div className="pv-sec prose">
          <BlocksPreview blocks={b.content[tl]} byId={byId} />
        </div>
      )
    case 'imageText': {
      const m = img(b.image)
      return (
        <div className={`pv-sec pv-it${b.imageSide === 'right' ? ' r' : ''}`}>
          {m ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.url} alt={m.alt} />
          ) : (
            <span className="noimg">
              <Icon name="image" />
            </span>
          )}
          <div>
            {pick(b.heading) && <h3>{pick(b.heading)}</h3>}
            {pick(b.text) && <p>{pick(b.text)}</p>}
            {pick(b.buttonLabel) && <span className="pv-btn">{pick(b.buttonLabel)}</span>}
          </div>
        </div>
      )
    }
    case 'gallery':
      return (
        <div className="pv-sec">
          {pick(b.heading) && <h3>{pick(b.heading)}</h3>}
          <div className="pv-gal">
            {b.images.map((id) => {
              const m = img(id)
              // eslint-disable-next-line @next/next/no-img-element
              return m ? <img key={id} src={m.url} alt={m.alt} /> : null
            })}
          </div>
        </div>
      )
    case 'cards':
      return (
        <div className="pv-sec">
          {pick(b.heading) && <h3>{pick(b.heading)}</h3>}
          <div className="pv-cards">
            {b.items.map((c) => {
              const m = img(c.image)
              return (
                <div key={c.key}>
                  {m ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.url} alt={m.alt} />
                  ) : (
                    <span className="noimg">
                      <Icon name="image" />
                    </span>
                  )}
                  <b>{pick(c.title)}</b>
                  {pick(c.text) && <small>{pick(c.text)}</small>}
                </div>
              )
            })}
          </div>
        </div>
      )
    case 'cta':
      return (
        <div className="pv-sec">
          <div className="pv-cta">
            {pick(b.heading) && <h3>{pick(b.heading)}</h3>}
            {pick(b.text) && <p>{pick(b.text)}</p>}
            <div>
              {b.buttons.map((x, i) => (
                <span key={x.key} className={`pv-btn${i > 0 ? ' wh' : ''}`}>
                  {pick(x.label) || (x.kind === 'line' ? 'LINE' : x.kind === 'phone' ? '☎' : '…')}
                </span>
              ))}
            </div>
          </div>
        </div>
      )
    case 'faq':
      return (
        <div className="pv-sec">
          <h3>{pick(b.heading) || (tl === 'en' ? 'FAQ' : 'คำถามที่พบบ่อย')}</h3>
          {b.items.map((q) => (
            <details key={q.key} className="pv-q">
              <summary>{pick(q.question) || '…'}</summary>
              <p>
                <InlineText text={pick(q.answer)} />
              </p>
            </details>
          ))}
        </div>
      )
    case 'video': {
      const src = videoEmbed(b.url)
      return (
        <div className="pv-sec">
          <div className="pv-vid">
            {src ? (
              <iframe src={src} title={pick(b.caption) || 'Video'} loading="lazy" allowFullScreen />
            ) : (
              <span className="noimg">
                <Icon name="play" />
              </span>
            )}
          </div>
          {pick(b.caption) && <small className="muted">{pick(b.caption)}</small>}
        </div>
      )
    }
  }
}
