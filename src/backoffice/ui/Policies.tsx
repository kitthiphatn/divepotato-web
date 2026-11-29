'use client'

import { useState, useTransition } from 'react'

import { savePoliciesAction, type PoliciesInput } from '../actions/reviews'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { LocTabs, WebsiteHead, type Loc } from './fields'
import { useToast } from './Toast'

// Privacy policy and terms of use (TH/EN plain text). Starts from the template text; the
// cancellation policy is edited in Settings → Booking.
export function PoliciesForm({ lang, value }: { lang: Lang; value: PoliciesInput }) {
  const L = translator(lang)
  const toast = useToast()
  const [pending, start] = useTransition()
  const [v, setV] = useState(value)
  const [tl, setTl] = useState<Loc>(lang)
  const set = (k: keyof PoliciesInput, x: string) =>
    setV((o) => ({ ...o, [k]: { ...o[k], [tl]: x } }))
  const save = () =>
    start(async () => {
      const r = await savePoliciesAction(v)
      toast(r.message, r.ok)
    })

  return (
    <>
      <WebsiteHead
        lang={lang}
        tab="policies"
        lede={L(
          'นโยบายความเป็นส่วนตัวและเงื่อนไขการใช้บริการ (ลิงก์อยู่ท้ายเว็บ) นโยบายการยกเลิกแก้ได้ที่ ตั้งค่า → การจอง',
          'Privacy policy and terms of use (linked in the footer). The cancellation policy is in Settings → Booking',
        )}
        acts={
          <button className="btn y" type="button" disabled={pending} onClick={save}>
            <Icon name="check" />
            {L('บันทึกและเผยแพร่', 'Save & publish')}
          </button>
        }
      />
      <section className="card fsec" style={{ maxWidth: 900 }}>
        <p className="hint" style={{ marginTop: 0 }}>
          {L(
            'ข้อความตั้งต้นเป็นแม่แบบ ควรให้ร้านตรวจทานก่อนใช้จริง · บรรทัดว่างขึ้นย่อหน้าใหม่ · ขึ้นต้นด้วย "## " เป็นหัวข้อ · "- " เป็นข้อย่อย · {shop} และ {contact} จะแทนด้วยชื่อร้านและช่องทางติดต่อ',
            'The starting text is a template; have it checked before going live · blank line = new paragraph · "## " = heading · "- " = bullet · {shop} and {contact} are filled in automatically',
          )}
        </p>
        <LocTabs tl={tl} onChange={setTl} />
        <label className="field">
          <span>
            {L('นโยบายความเป็นส่วนตัว', 'Privacy policy')} ({tl.toUpperCase()})
          </span>
          <textarea
            className="inp mono"
            rows={16}
            value={v.privacy[tl]}
            onChange={(e) => set('privacy', e.target.value)}
          />
        </label>
        <label className="field">
          <span>
            {L('เงื่อนไขการใช้บริการ', 'Terms of use')} ({tl.toUpperCase()})
          </span>
          <textarea
            className="inp mono"
            rows={16}
            value={v.terms[tl]}
            onChange={(e) => set('terms', e.target.value)}
          />
        </label>
        <p className="hint">
          <a
            className="ulnk"
            href={`/${tl}/policy/privacy`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {L('ดูหน้าเว็บจริง', 'View on the website')} ↗
          </a>
        </p>
      </section>
    </>
  )
}
