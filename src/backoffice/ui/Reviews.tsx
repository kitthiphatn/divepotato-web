'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { deleteReviewAction, saveReviewAction, type ReviewInput } from '../actions/reviews'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { LocTabs, WebsiteHead, type Loc } from './fields'
import { Modal } from './Modal'
import { useToast } from './Toast'

export type ReviewRow = ReviewInput & { id: number }

const SOURCES = ['google', 'facebook', 'line', 'other'] as const

// Customer reviews shown on the home page: list, tap to edit (TH/EN text), add, delete
export function ReviewsManager({ lang, reviews }: { lang: Lang; reviews: ReviewRow[] }) {
  const L = translator(lang)
  const toast = useToast()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [edit, setEdit] = useState<ReviewInput | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)
  const [tl, setTl] = useState<Loc>(lang)
  const src = { google: 'Google', facebook: 'Facebook', line: 'LINE', other: L('อื่นๆ', 'Other') }
  const open = (v: ReviewInput) => {
    setConfirmDel(false)
    setTl(lang)
    setEdit(v)
  }
  const set = (p: Partial<ReviewInput>) => setEdit((e) => e && { ...e, ...p })
  const done = (r: { ok: boolean; message: string }) => {
    toast(r.message, r.ok)
    if (r.ok) {
      setEdit(null)
      router.refresh()
    }
  }

  return (
    <>
      <WebsiteHead
        lang={lang}
        tab="reviews"
        lede={L(
          'รีวิวจากลูกค้าที่แสดงบนหน้าแรก คัดลอกมาจาก Google, Facebook หรือ LINE ได้',
          'Customer reviews on the home page, copied from Google, Facebook or LINE',
        )}
        acts={
          <button
            className="btn y"
            type="button"
            onClick={() =>
              open({
                id: null,
                name: '',
                text: { th: '', en: '' },
                about: { th: '', en: '' },
                rating: 5,
                source: 'google',
                published: true,
                order: ((reviews.at(-1)?.order ?? 0) as number) + 10,
              })
            }
          >
            <Icon name="plus" />
            {L('เพิ่มรีวิว', 'Add review')}
          </button>
        }
      />
      <div className="card p0" style={{ maxWidth: 900 }}>
        <div className="rows">
          {reviews.length === 0 && (
            <div className="empty">{L('ยังไม่มีรีวิว เพิ่มรีวิวแรกได้เลย', 'No reviews yet')}</div>
          )}
          {reviews.map((r) => (
            <div
              key={r.id}
              className="row revrow"
              role="button"
              tabIndex={0}
              onClick={() => open(r)}
              onKeyDown={(e) => e.key === 'Enter' && open(r)}
            >
              <span className="c2" style={{ paddingLeft: 0 }}>
                <b>
                  {r.name} <span className="stars">{'★'.repeat(r.rating)}</span>
                </b>
                <small className="clamp">
                  {lang === 'en' ? r.text.en || r.text.th : r.text.th}
                </small>
              </span>
              <span className="tagc">{src[r.source]}</span>
              <span className={`pill ${r.published ? 'st-paid' : 'st-cancelled'}`}>
                {r.published ? L('แสดง', 'Shown') : L('ซ่อน', 'Hidden')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {edit && (
        <Modal onClose={() => setEdit(null)} label={L('รีวิวลูกค้า', 'Review')}>
          <h3>{edit.id ? L('แก้ไขรีวิว', 'Edit review') : L('เพิ่มรีวิว', 'Add review')}</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              start(async () => done(await saveReviewAction(edit)))
            }}
          >
            <div className="f2">
              <label className="field">
                <span>{L('ชื่อลูกค้า', 'Name')}</span>
                <input
                  className="inp"
                  value={edit.name}
                  autoFocus
                  onChange={(e) => set({ name: e.target.value })}
                />
              </label>
              <label className="field">
                <span>{L('ดาว', 'Stars')}</span>
                <select
                  className="inp"
                  value={edit.rating}
                  onChange={(e) => set({ rating: Number(e.target.value) })}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {'★'.repeat(n)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <LocTabs tl={tl} onChange={setTl} />
            <label className="field">
              <span>
                {L('ข้อความรีวิว', 'Review')} ({tl.toUpperCase()})
              </span>
              <textarea
                className="inp"
                rows={4}
                value={edit.text[tl]}
                onChange={(e) => set({ text: { ...edit.text, [tl]: e.target.value } })}
              />
            </label>
            <label className="field">
              <span>
                {L('ทริป/คอร์สที่ไป (ไม่บังคับ)', 'Trip or course (optional)')} ({tl.toUpperCase()})
              </span>
              <input
                className="inp"
                value={edit.about[tl]}
                onChange={(e) => set({ about: { ...edit.about, [tl]: e.target.value } })}
              />
            </label>
            <div className="f2">
              <label className="field">
                <span>{L('ที่มา', 'Source')}</span>
                <select
                  className="inp"
                  value={edit.source}
                  onChange={(e) => set({ source: e.target.value as ReviewInput['source'] })}
                >
                  {SOURCES.map((x) => (
                    <option key={x} value={x}>
                      {src[x]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{L('ลำดับ', 'Order')}</span>
                <input
                  className="inp num"
                  type="number"
                  value={edit.order}
                  onChange={(e) => set({ order: Number(e.target.value) })}
                />
              </label>
            </div>
            <label className="chk">
              <input
                type="checkbox"
                checked={edit.published}
                onChange={(e) => set({ published: e.target.checked })}
              />
              <span>{L('แสดงบนเว็บ', 'Show on the website')}</span>
            </label>
            <div className="acts">
              {edit.id &&
                (confirmDel ? (
                  <button
                    className="btn red"
                    type="button"
                    disabled={pending}
                    onClick={() => start(async () => done(await deleteReviewAction(edit.id!)))}
                    style={{ marginRight: 'auto' }}
                  >
                    <Icon name="trash" />
                    {L('ยืนยันลบ', 'Confirm delete')}
                  </button>
                ) : (
                  <button
                    className="btn t"
                    type="button"
                    onClick={() => setConfirmDel(true)}
                    style={{ marginRight: 'auto' }}
                  >
                    <Icon name="trash" />
                    {L('ลบ', 'Delete')}
                  </button>
                ))}
              <button className="btn o" type="button" onClick={() => setEdit(null)}>
                {L('ยกเลิก', 'Cancel')}
              </button>
              <button className="btn y" type="submit" disabled={pending}>
                <Icon name="check" />
                {L('บันทึก', 'Save')}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
