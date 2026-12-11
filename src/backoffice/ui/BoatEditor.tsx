'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { deleteBoatAction, saveBoatAction, type BoatInput } from '../actions/boats'
import type { MediaItem } from '../data'
import { fdy } from '../format'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { BO } from '../nav'
import { LocTabs, PhotoField, type Loc } from './fields'
import { MediaPicker, SizeNote, useLibrary } from './MediaPicker'
import { useToast } from './Toast'

export type BoatDeparture = { id: number; name: string; start: string }

// One boat or resort: basics, TH/EN texts, specs, facilities, photos and the cabin plan.
// The right column previews the card shown on /boats and lists the departures that use it.
export function BoatEditor({
  lang,
  value,
  library,
  departures,
  canDelete,
}: {
  lang: Lang
  value: BoatInput
  library: MediaItem[]
  departures: BoatDeparture[]
  canDelete: boolean
}) {
  const L = translator(lang)
  const toast = useToast()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [v, setV] = useState(value)
  const [tl, setTl] = useState<Loc>(lang)
  const [picker, setPicker] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const media = useLibrary(library)
  const photos = v.gallery.map((id) => media.byId.get(id)).filter((m): m is MediaItem => !!m)
  const cover = photos[0]
  const en = tl === 'en'
  const isResort = v.type === 'resort'

  const patch = (p: Partial<BoatInput>) => setV((o) => ({ ...o, ...p }))
  const setLoc = (
    k: 'name' | 'location' | 'summary' | 'description' | 'facilities',
    text: string,
  ) => setV((o) => ({ ...o, [k]: { ...o[k], [tl]: text } }))
  const numOrNull = (x: string) => (x.trim() === '' ? null : Number(x))

  const save = () =>
    start(async () => {
      const r = await saveBoatAction(v)
      toast(r.message, r.ok)
      if (!r.ok) return
      if (!v.id && r.redirect) router.replace(r.redirect)
      else router.refresh()
    })
  const remove = () =>
    start(async () => {
      if (!v.id) return
      const r = await deleteBoatAction(v.id)
      toast(r.message, r.ok)
      if (r.ok && r.redirect) router.replace(r.redirect)
    })

  const heading =
    (lang === 'en' ? v.name.en || v.name.th : v.name.th || v.name.en) ||
    L('เรือ/รีสอร์ตใหม่', 'New boat or resort')
  const saveLabel = L('บันทึก', 'Save')

  return (
    <>
      <Link className="back" href={`${BO}/trips/boats`}>
        <Icon name="back" />
        {L('เรือและรีสอร์ต', 'Boats & resorts')}
      </Link>
      <div className="ph" style={{ marginTop: 4 }}>
        <div>
          <h1>{heading}</h1>
          <p className="lede">
            {L(
              'ข้อมูลนี้แสดงในหน้า Boat & Resort และในหน้าทริปที่ใช้เรือลำนี้',
              'Shown on the Boat & Resort page and on trips that use it',
            )}
          </p>
        </div>
        <div className="acts">
          <Link className="btn o" href={`${BO}/trips/boats`}>
            {L('ยกเลิก', 'Cancel')}
          </Link>
          <button className="btn y" type="button" disabled={pending} onClick={save}>
            <Icon name="check" />
            {saveLabel}
          </button>
        </div>
      </div>
      <div className="edit">
        <div className="forms">
          <section className="card fsec">
            <h3>
              <span className="no">1</span>
              {L('ข้อมูลพื้นฐาน', 'Basics')}
            </h3>
            <p className="hint">{L('ประเภท ลิงก์ และลำดับการแสดง', 'Type, link and order')}</p>
            <div className="f3">
              <label className="field">
                <span>{L('ประเภท', 'Type')}</span>
                <select
                  className="inp"
                  value={v.type}
                  onChange={(e) => patch({ type: e.target.value as BoatInput['type'] })}
                >
                  <option value="boat">{L('เรือ', 'Boat')}</option>
                  <option value="resort">{L('รีสอร์ต/ที่พัก', 'Resort')}</option>
                </select>
              </label>
              <label className="field">
                <span>{L('ชื่อในลิงก์ (slug)', 'URL slug')}</span>
                <input
                  className="inp"
                  value={v.slug}
                  placeholder={L('สร้างจากชื่ออังกฤษ', 'From the English name')}
                  onChange={(e) =>
                    patch({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })
                  }
                />
              </label>
              <label className="field">
                <span>{L('ลำดับการแสดง', 'Sort order')}</span>
                <input
                  className="inp num"
                  type="number"
                  value={v.sortOrder}
                  onChange={(e) => patch({ sortOrder: Number(e.target.value) || 0 })}
                />
              </label>
            </div>
            <div style={{ marginTop: 18 }}>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={v.published}
                  onChange={(e) => patch({ published: e.target.checked })}
                />
                <i />
                <span>{L('แสดงบนหน้าเว็บไซต์', 'Show on website')}</span>
              </label>
            </div>
          </section>

          <section className="card fsec">
            <h3>
              <span className="no">2</span>
              {L('ชื่อและรายละเอียด', 'Name & description')}
            </h3>
            <p className="hint">
              {L(
                'กรอกทั้งภาษาไทยและอังกฤษ ลูกค้าจะเห็นตามภาษาที่เลือก',
                'Fill in Thai and English; customers see their language',
              )}
            </p>
            <LocTabs tl={tl} onChange={setTl} />
            <div className="f2">
              <label className="field">
                <span>
                  {L('ชื่อ', 'Name')} ({tl.toUpperCase()})
                </span>
                <input
                  className="inp"
                  value={v.name[tl]}
                  onChange={(e) => setLoc('name', e.target.value)}
                />
              </label>
              <label className="field">
                <span>
                  {isResort ? L('ที่ตั้ง', 'Location') : L('ท่าเรือ', 'Home port')} (
                  {tl.toUpperCase()})
                </span>
                <input
                  className="inp"
                  value={v.location[tl]}
                  placeholder={isResort ? 'Koh Tao' : 'Thap Lamu, Phang Nga'}
                  onChange={(e) => setLoc('location', e.target.value)}
                />
              </label>
            </div>
            <label className="field">
              <span>
                {L('คำโปรยสั้น ๆ', 'Short tagline')} ({tl.toUpperCase()})
              </span>
              <input
                className="inp"
                maxLength={300}
                value={v.summary[tl]}
                onChange={(e) => setLoc('summary', e.target.value)}
              />
            </label>
            <label className="field">
              <span>
                {L('รายละเอียด', 'Description')} ({tl.toUpperCase()})
              </span>
              <textarea
                className="inp"
                rows={6}
                value={v.description[tl]}
                placeholder={L(
                  'เว้นบรรทัดเพื่อขึ้นย่อหน้าใหม่',
                  'Leave an empty line between paragraphs',
                )}
                onChange={(e) => setLoc('description', e.target.value)}
              />
            </label>
          </section>

          <section className="card fsec">
            <h3>
              <span className="no">3</span>
              {L('ขนาดและสิ่งอำนวยความสะดวก', 'Size & facilities')}
            </h3>
            <p className="hint">{L('เว้นว่างช่องที่ไม่มีได้', 'Leave out what does not apply')}</p>
            <div className="f3">
              <label className="field">
                <span>{L('ขนาด', 'Size')}</span>
                <input
                  className="inp"
                  value={v.length}
                  placeholder={isResort ? '2 rai' : '28 m'}
                  onChange={(e) => patch({ length: e.target.value })}
                />
              </label>
              <label className="field">
                <span>{isResort ? L('จำนวนห้องพัก', 'Rooms') : L('จำนวนห้อง', 'Cabins')}</span>
                <input
                  className="inp num"
                  type="number"
                  min={0}
                  value={v.cabins ?? ''}
                  onChange={(e) => patch({ cabins: numOrNull(e.target.value) })}
                />
              </label>
              <label className="field">
                <span>{L('รับได้ (คน)', 'Guests')}</span>
                <input
                  className="inp num"
                  type="number"
                  min={0}
                  value={v.guests ?? ''}
                  onChange={(e) => patch({ guests: numOrNull(e.target.value) })}
                />
              </label>
            </div>
            <label className="field">
              <span>
                {L('สิ่งอำนวยความสะดวก (บรรทัดละ 1 อย่าง)', 'Facilities (one per line)')} (
                {tl.toUpperCase()})
              </span>
              <textarea
                className="inp"
                rows={5}
                value={v.facilities[tl]}
                placeholder={L('ห้องแอร์\nไนตรอกซ์\nดาดฟ้าอาบแดด', 'Air-con\nNitrox\nSun deck')}
                onChange={(e) => setLoc('facilities', e.target.value)}
              />
            </label>
          </section>

          <section className="card fsec">
            <h3>
              <span className="no">4</span>
              {L('รูปภาพ', 'Photos')}
            </h3>
            <p className="hint">
              {L('แตะรูปเพื่อตั้งเป็นรูปปก', 'Tap a photo to make it the cover')}
            </p>
            <div className="pgrid">
              {photos.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  className={i === 0 ? 'cv' : ''}
                  data-cv={L('รูปปก', 'Cover')}
                  onClick={() => {
                    if (i === 0) return
                    patch({ gallery: [p.id, ...v.gallery.filter((x) => x !== p.id)] })
                    toast(L('ตั้งเป็นรูปปกแล้ว', 'Cover photo updated'))
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={p.alt} />
                </button>
              ))}
              <button className="up" type="button" onClick={() => setPicker(true)}>
                <span>
                  <Icon name="image" />
                  {L('เลือกหรืออัปโหลดรูป', 'Pick or upload')}
                </span>
              </button>
            </div>
            <SizeNote lang={lang} size="1600 × 900" />
            <div style={{ marginTop: 18 }}>
              <PhotoField
                lang={lang}
                label={
                  isResort ? L('ผังห้องพัก/แผนที่', 'Room plan / map') : L('ผังเรือ', 'Deck plan')
                }
                value={v.cabinPlan}
                media={media}
                size="1600 × 1000"
                onChange={(id) => patch({ cabinPlan: id })}
              />
            </div>
          </section>

          {v.id && canDelete && (
            <section className="card fsec">
              <h3>{L('ลบเรือ/รีสอร์ตนี้', 'Delete this boat or resort')}</h3>
              <p className="hint">
                {L(
                  'รอบออกเดินทางและการจองยังอยู่ครบ แค่จะไม่มีชื่อเรือนี้อีก',
                  'Departures and bookings stay; they just no longer name this boat',
                )}
              </p>
              {confirmDel && departures.length > 0 && (
                <p className="banner red small">
                  <Icon name="alert" />
                  {L(
                    `รอบออกเดินทาง ${departures.length} รอบจะไม่มีชื่อเรือนี้อีก`,
                    `${departures.length} departure(s) will no longer name this boat`,
                  )}
                </p>
              )}
              {confirmDel ? (
                <button className="btn red" type="button" disabled={pending} onClick={remove}>
                  <Icon name="trash" />
                  {L('ยืนยันลบ', 'Confirm delete')}
                </button>
              ) : (
                <button className="btn t" type="button" onClick={() => setConfirmDel(true)}>
                  <Icon name="trash" />
                  {L('ลบ', 'Delete')}
                </button>
              )}
            </section>
          )}

          <div className="savebar">
            <button className="btn y lg" type="button" disabled={pending} onClick={save}>
              <Icon name="check" />
              {saveLabel}
            </button>
          </div>
        </div>

        <aside className="prev">
          <p className="lab">
            <Icon name="eye" />
            {L('ตัวอย่างบนเว็บไซต์', 'Website preview')} · {tl.toUpperCase()}
          </p>
          <div className="webcard">
            <div className="im">
              {cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cover.url} alt={cover.alt} />
              ) : (
                <span className="noimg" style={{ position: 'absolute', inset: 0 }}>
                  <Icon name="image" />
                </span>
              )}
              <span className="bdg">
                {isResort ? (en ? 'Resort' : 'รีสอร์ต') : en ? 'Boat' : 'เรือ'}
              </span>
            </div>
            <div className="bd">
              <span className="pl">{v.location[tl] || v.location.th}</span>
              <h4>{v.name[tl] || v.name.th || (en ? 'Untitled' : 'ยังไม่มีชื่อ')}</h4>
              <p className="s">{v.summary[tl]}</p>
              <div className="fx">
                {[
                  v.length,
                  v.cabins ? `${v.cabins} ${en ? (isResort ? 'rooms' : 'cabins') : 'ห้อง'}` : '',
                  v.guests ? `${v.guests} ${en ? 'guests' : 'คน'}` : '',
                ]
                  .filter(Boolean)
                  .map((x, i) => (
                    <span key={i}>{x}</span>
                  ))}
              </div>
            </div>
          </div>
          <p className="lab" style={{ marginTop: 22 }}>
            <Icon name="cal" />
            {L('รอบออกเดินทางที่ใช้', 'Departures using it')}
          </p>
          {departures.length > 0 ? (
            <ul className="itin">
              {departures.slice(0, 12).map((d) => (
                <li key={d.id}>
                  <b>{fdy(d.start, lang)}</b>
                  <Link href={`${BO}/departures/${d.id}`}>{d.name}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint small">
              {L(
                'ยังไม่มีรอบ เลือกเรือลำนี้ได้ในหน้าแก้ไขรอบออกเดินทาง',
                'None yet; pick this boat when editing a departure',
              )}
            </p>
          )}
        </aside>
      </div>

      {picker && (
        <MediaPicker
          lang={lang}
          multiple
          library={media.lib}
          onUploaded={media.add}
          selected={v.gallery}
          onChange={(gallery) => patch({ gallery })}
          onClose={() => setPicker(false)}
          title={L('เลือกรูปจากคลังรูป', 'Pick photos from media')}
          hint={L(
            'แตะเพื่อเพิ่มหรือเอาออก รูปแรกคือรูปปก',
            'Tap to add or remove; the first photo is the cover',
          )}
          size="1600 × 900"
        />
      )}
    </>
  )
}
