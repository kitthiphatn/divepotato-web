'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { deleteDiscountAction, saveDiscountAction, type DiscountInput } from '../actions/discounts'
import { money } from '../format'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { Modal } from './Modal'
import { useToast } from './Toast'

export type DiscountRow = DiscountInput & { id: number; used: number }

const EMPTY: DiscountInput = {
  id: null,
  code: '',
  label: '',
  kind: 'percent',
  value: 10,
  appliesTo: 'all',
  minSpend: 0,
  maxUses: 0,
  startsOn: '',
  endsOn: '',
  active: true,
}

// Discount codes for bookings and the shop: list with uses, tap to edit
export function DiscountsManager({
  lang,
  items,
  canDelete,
  today,
}: {
  lang: Lang
  items: DiscountRow[]
  canDelete: boolean
  today: string
}) {
  const L = translator(lang)
  const toast = useToast()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [edit, setEdit] = useState<DiscountInput | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)
  const scope = {
    all: L('ทุกอย่าง', 'Everything'),
    bookings: L('ทริป/คอร์ส', 'Trips/courses'),
    shop: L('ร้านค้า', 'Shop'),
  }
  const open = (v: DiscountInput) => {
    setConfirmDel(false)
    setEdit(v)
  }
  const state = (r: DiscountRow) =>
    !r.active
      ? ['st-cancelled', L('ปิดอยู่', 'Off')]
      : r.endsOn && r.endsOn < today
        ? ['st-expired', L('หมดอายุ', 'Ended')]
        : r.startsOn && r.startsOn > today
          ? ['st-hold', L('ยังไม่เริ่ม', 'Scheduled')]
          : r.maxUses && r.used >= r.maxUses
            ? ['st-expired', L('ใช้ครบแล้ว', 'Used up')]
            : ['st-paid', L('ใช้ได้', 'Active')]
  const save = () =>
    edit &&
    start(async () => {
      const r = await saveDiscountAction(edit)
      toast(r.message, r.ok)
      if (r.ok) {
        setEdit(null)
        router.refresh()
      }
    })
  const remove = () =>
    edit?.id &&
    start(async () => {
      const r = await deleteDiscountAction(edit.id!)
      toast(r.message, r.ok)
      if (r.ok) {
        setEdit(null)
        router.refresh()
      }
    })
  const set = (patch: Partial<DiscountInput>) => setEdit((x) => x && { ...x, ...patch })

  return (
    <>
      <div className="sumchips" style={{ marginBottom: 18 }}>
        <span className="tagc">
          {items.length} {L('โค้ด', 'codes')}
        </span>
        <button
          className="btn y sm"
          type="button"
          style={{ marginLeft: 'auto' }}
          onClick={() => open(EMPTY)}
        >
          <Icon name="plus" />
          {L('เพิ่มโค้ด', 'Add code')}
        </button>
      </div>
      <div className="card p0">
        <div className="rows">
          <div className="row drow head">
            <span>{L('โค้ด', 'Code')}</span>
            <span>{L('ส่วนลด', 'Discount')}</span>
            <span>{L('ใช้ไป', 'Used')}</span>
            <span>{L('สถานะ', 'Status')}</span>
          </div>
          {items.length === 0 && (
            <div className="empty">{L('ยังไม่มีโค้ดส่วนลด', 'No discount codes yet')}</div>
          )}
          {items.map((r) => {
            const [cls, label] = state(r)
            return (
              <div
                key={r.id}
                className="row drow"
                role="button"
                tabIndex={0}
                onClick={() => open(r)}
                onKeyDown={(e) => e.key === 'Enter' && open(r)}
              >
                <span className="c2" style={{ paddingLeft: 0 }}>
                  <b className="num">{r.code}</b>
                  <small>{[scope[r.appliesTo], r.label].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="amt">
                  <b className="num">{r.kind === 'percent' ? `${r.value}%` : money(r.value)}</b>
                  {r.minSpend > 0 && (
                    <small>{L(`ขั้นต่ำ ${money(r.minSpend)}`, `Min ${money(r.minSpend)}`)}</small>
                  )}
                </span>
                <span className="num">
                  {r.used}
                  {r.maxUses ? ` / ${r.maxUses}` : ''}
                </span>
                <span>
                  <span className={`pill ${cls}`}>{label}</span>
                </span>
              </div>
            )
          })}
        </div>
        <p className="hint" style={{ padding: '14px 22px' }}>
          {L(
            'ลูกค้าใส่โค้ดได้ตอนจองทริป/คอร์ส และตอนชำระเงินในร้านค้า การจองที่หมดเวลาหรือยกเลิกไม่นับเป็นการใช้',
            'Customers enter codes when booking and at shop checkout. Expired or cancelled bookings do not count as uses',
          )}
        </p>
      </div>

      {edit && (
        <Modal
          onClose={() => setEdit(null)}
          label={edit.id ? L('แก้ไขโค้ด', 'Edit code') : L('เพิ่มโค้ด', 'Add code')}
        >
          <h3>
            {edit.id
              ? L('แก้ไขโค้ดส่วนลด', 'Edit discount code')
              : L('เพิ่มโค้ดส่วนลด', 'Add discount code')}
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <div className="f2">
              <label className="field">
                <span>{L('โค้ด', 'Code')}</span>
                <input
                  className="inp num"
                  value={edit.code}
                  autoFocus
                  placeholder="SUMMER10"
                  onChange={(e) => set({ code: e.target.value.toUpperCase() })}
                />
              </label>
              <label className="field">
                <span>{L('คำอธิบาย (เห็นเฉพาะร้าน)', 'Note (staff only)')}</span>
                <input
                  className="inp"
                  value={edit.label}
                  onChange={(e) => set({ label: e.target.value })}
                />
              </label>
            </div>
            <div className="f2">
              <label className="field">
                <span>{L('ประเภท', 'Type')}</span>
                <select
                  className="inp"
                  value={edit.kind}
                  onChange={(e) => set({ kind: e.target.value as DiscountInput['kind'] })}
                >
                  <option value="percent">{L('ลดเป็น %', 'Percent')}</option>
                  <option value="amount">{L('ลดเป็นบาท', 'Amount (THB)')}</option>
                </select>
              </label>
              <label className="field">
                <span>{L('ส่วนลด', 'Value')}</span>
                <span className="unit">
                  <input
                    className="inp num"
                    type="number"
                    min={1}
                    max={edit.kind === 'percent' ? 100 : undefined}
                    value={edit.value}
                    onChange={(e) => set({ value: Number(e.target.value) })}
                  />
                  <em>{edit.kind === 'percent' ? '%' : L('บาท', 'THB')}</em>
                </span>
              </label>
            </div>
            <label className="field">
              <span>{L('ใช้กับ', 'Applies to')}</span>
              <select
                className="inp"
                value={edit.appliesTo}
                onChange={(e) => set({ appliesTo: e.target.value as DiscountInput['appliesTo'] })}
              >
                <option value="all">{scope.all}</option>
                <option value="bookings">{scope.bookings}</option>
                <option value="shop">{scope.shop}</option>
              </select>
            </label>
            <div className="f2">
              <label className="field">
                <span>{L('ยอดขั้นต่ำ (0 = ไม่มี)', 'Minimum spend (0 = none)')}</span>
                <input
                  className="inp num"
                  type="number"
                  min={0}
                  value={edit.minSpend}
                  onChange={(e) => set({ minSpend: Number(e.target.value) })}
                />
              </label>
              <label className="field">
                <span>{L('ใช้ได้สูงสุด (0 = ไม่จำกัด)', 'Max uses (0 = unlimited)')}</span>
                <input
                  className="inp num"
                  type="number"
                  min={0}
                  value={edit.maxUses}
                  onChange={(e) => set({ maxUses: Number(e.target.value) })}
                />
              </label>
            </div>
            <div className="f2">
              <label className="field">
                <span>{L('เริ่มใช้ (ว่าง = ทันที)', 'Starts (empty = now)')}</span>
                <input
                  className="inp"
                  type="date"
                  value={edit.startsOn}
                  onChange={(e) => set({ startsOn: e.target.value })}
                />
              </label>
              <label className="field">
                <span>{L('ใช้ได้ถึง (ว่าง = ไม่หมดอายุ)', 'Ends (empty = never)')}</span>
                <input
                  className="inp"
                  type="date"
                  value={edit.endsOn}
                  onChange={(e) => set({ endsOn: e.target.value })}
                />
              </label>
            </div>
            <label className="chk">
              <input
                type="checkbox"
                checked={edit.active}
                onChange={(e) => set({ active: e.target.checked })}
              />
              <span>{L('เปิดใช้โค้ดนี้', 'Code is active')}</span>
            </label>
            <div className="acts">
              {edit.id &&
                canDelete &&
                (confirmDel ? (
                  <button
                    className="btn red"
                    type="button"
                    disabled={pending}
                    onClick={remove}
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
