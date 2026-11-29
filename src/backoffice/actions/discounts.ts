'use server'

// Discount codes: add, edit, switch on/off and admin-only delete, through the Local API as the user
import { revalidatePath } from 'next/cache'

import { dayStart } from '@/lib/dates'
import { cleanCode } from '@/lib/discounts'

import { BO } from '../nav'
import { actionUser, deleteDenied, errorMessage, isSession, type ActionResult } from '../server'

export type DiscountInput = {
  id: number | null
  code: string
  label: string
  kind: 'percent' | 'amount'
  value: number
  appliesTo: 'all' | 'bookings' | 'shop'
  minSpend: number
  maxUses: number
  startsOn: string
  endsOn: string
  active: boolean
}

const YMD = /^\d{4}-\d{2}-\d{2}$/

export async function saveDiscountAction(v: DiscountInput): Promise<ActionResult> {
  const s = await actionUser('products')
  if (!isSession(s)) return s
  const { L } = s
  const code = cleanCode(v.code)
  if (!/^[A-Z0-9_-]{3,30}$/.test(code))
    return {
      ok: false,
      message: L('โค้ดใช้ได้เฉพาะ A-Z 0-9 - _ ยาว 3-30 ตัว', 'Code: 3-30 of A-Z 0-9 - _'),
    }
  const value = Number(v.value)
  if (!Number.isFinite(value) || value <= 0 || (v.kind === 'percent' && value > 100))
    return { ok: false, message: L('ส่วนลดไม่ถูกต้อง', 'Invalid discount value') }
  if (v.startsOn && v.endsOn && v.startsOn > v.endsOn)
    return { ok: false, message: L('วันสิ้นสุดต้องหลังวันเริ่ม', 'End date must be after start') }
  const data = {
    code,
    label: v.label.trim().slice(0, 120) || null,
    kind: v.kind === 'amount' ? ('amount' as const) : ('percent' as const),
    value,
    appliesTo: (['all', 'bookings', 'shop'] as const).includes(v.appliesTo)
      ? v.appliesTo
      : ('all' as const),
    minSpend: Math.max(0, Math.round(Number(v.minSpend) || 0)) || null,
    maxUses: Math.max(0, Math.round(Number(v.maxUses) || 0)) || null,
    startsAt: YMD.test(v.startsOn) ? dayStart(v.startsOn) : null,
    // Ends at the end of that day (shop time)
    endsAt: YMD.test(v.endsOn)
      ? new Date(new Date(dayStart(v.endsOn)).getTime() + 864e5 - 1000).toISOString()
      : null,
    active: v.active !== false,
  }
  try {
    const doc = v.id
      ? await s.payload.update({ collection: 'discount-codes', id: v.id, data, ...s.as })
      : await s.payload.create({ collection: 'discount-codes', data, ...s.as })
    revalidatePath(BO, 'layout')
    return { ok: true, id: doc.id, message: L('บันทึกโค้ดแล้ว', 'Code saved') }
  } catch (err) {
    const msg = String(err)
    if (/unique|already/i.test(msg))
      return { ok: false, message: L('มีโค้ดนี้อยู่แล้ว', 'This code already exists') }
    return { ok: false, message: errorMessage(err, L) }
  }
}

export async function deleteDiscountAction(id: number): Promise<ActionResult> {
  const s = await actionUser('products')
  if (!isSession(s)) return s
  const denied = deleteDenied(s)
  if (denied) return denied
  try {
    await s.payload.delete({ collection: 'discount-codes', id, ...s.as })
    revalidatePath(BO, 'layout')
    return { ok: true, message: s.L('ลบโค้ดแล้ว', 'Code deleted') }
  } catch (err) {
    return { ok: false, message: errorMessage(err, s.L) }
  }
}
