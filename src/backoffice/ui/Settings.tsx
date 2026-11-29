'use client'

import Link from 'next/link'
import { useEffect, useState, useTransition } from 'react'

import {
  createStaffAction,
  saveSettingsAction,
  setPasswordAction,
  setRoleAction,
  setUsernameAction,
  type SettingsInput,
  type StaffInput,
  testDailySummaryAction,
} from '../actions/settings'
import type { PayMethod, ProviderId } from '@/lib/payments/types'
import { normalizeUsername, usernameFromEmail } from '@/lib/username'

import { initials } from '../format'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { BO } from '../nav'
import { Modal } from './Modal'
import { useToast } from './Toast'

// A readable temporary password, e.g. "reef-7342-manta"
const WORDS = ['reef', 'manta', 'turtle', 'coral', 'shark', 'wave', 'ocean', 'whale']
function tempPassword() {
  const w = () => WORDS[Math.floor(Math.random() * WORDS.length)]
  return `${w()}-${Math.floor(1000 + Math.random() * 9000)}-${w()}`
}
const blankStaff = (): StaffInput => ({
  name: '',
  email: '',
  username: '',
  role: 'staff',
  password: tempPassword(),
})

type KeyStatus = Record<'omise' | 'stripe', { public: boolean; secret: boolean }>

const ENV_NAMES = {
  omise: { public: 'OMISE_PUBLIC_KEY', secret: 'OMISE_SECRET_KEY' },
  stripe: { public: 'STRIPE_PUBLISHABLE_KEY', secret: 'STRIPE_SECRET_KEY' },
}
const PROVIDER_CARDS: {
  id: ProviderId
  icon: string
  th: string
  en: string
  dth: string
  den: string
}[] = [
  {
    id: 'demo',
    icon: 'sparkle',
    th: 'เดโม',
    en: 'Demo',
    dth: 'จำลองการชำระเงิน ไม่ตัดเงินจริง สำหรับทดลองระบบ',
    den: 'Simulated payments, no real money, for trying the flow',
  },
  {
    id: 'omise',
    icon: 'card',
    th: 'Omise',
    en: 'Omise',
    dth: 'บัตรและ QR พร้อมเพย์ ยืนยันอัตโนมัติ',
    den: 'Card and PromptPay QR, confirmed automatically',
  },
  {
    id: 'stripe',
    icon: 'globe',
    th: 'Stripe',
    en: 'Stripe',
    dth: 'บัตรและ QR พร้อมเพย์ ยืนยันอัตโนมัติ',
    den: 'Card and PromptPay QR, confirmed automatically',
  },
]
const METHODS: { id: PayMethod; th: string; en: string }[] = [
  { id: 'card', th: 'บัตรเครดิต/เดบิต', en: 'Credit/debit card' },
  {
    id: 'promptpay',
    th: 'QR พร้อมเพย์ (ยืนยันอัตโนมัติ)',
    en: 'PromptPay QR (confirmed automatically)',
  },
  {
    id: 'transfer',
    th: 'โอนเงินแล้วแนบสลิป (ทีมงานตรวจ)',
    en: 'Bank transfer with slip (staff check)',
  },
]

export type RoleOption = { key: string; th: string; en: string; summary: [string, string] }

export type StaffRow = {
  id: number
  name: string
  email: string
  username: string
  role: string
  me: boolean
}

const TABS = [
  { key: 'book', icon: 'ticket', th: 'การจองและการยกเลิก', en: 'Booking & cancellation' },
  { key: 'pay', icon: 'wallet', th: 'ช่องทางรับเงิน', en: 'Payment channels' },
  { key: 'ship', icon: 'bag', th: 'ร้านค้าและการจัดส่ง', en: 'Shop & delivery' },
  { key: 'notify', icon: 'chat', th: 'การแจ้งเตือน', en: 'Notifications' },
  { key: 'team', icon: 'users', th: 'ทีมงาน', en: 'Team' },
] as const
type TabKey = (typeof TABS)[number]['key']

export function SettingsForm({
  lang,
  value,
  staff,
  roleOptions,
  payKeys,
  webhooks,
}: {
  lang: Lang
  value: SettingsInput
  staff: StaffRow[]
  roleOptions: RoleOption[]
  payKeys: KeyStatus
  webhooks: { omise: string; stripe: string }
}) {
  const L = translator(lang)
  const toast = useToast()
  const [pending, start] = useTransition()
  const [v, setV] = useState(value)
  const [roles, setRoles] = useState(() => Object.fromEntries(staff.map((u) => [u.id, u.role])))
  const [tl, setTl] = useState<'th' | 'en'>(lang)
  // One category at a time; the choice survives a reload through the URL hash (#pay, #team, …)
  const [tab, setTab] = useState<TabKey>('book')
  useEffect(() => {
    // After hydration, so the server and first client render agree
    const h = window.location.hash.slice(1)
    if (!TABS.some((x) => x.key === h)) return
    const id = requestAnimationFrame(() => setTab(h as TabKey))
    return () => cancelAnimationFrame(id)
  }, [])
  const pickTab = (k: TabKey) => {
    setTab(k)
    window.history.replaceState(null, '', `#${k}`)
  }
  const set = <K extends keyof SettingsInput>(k: K, x: SettingsInput[K]) =>
    setV((o) => ({ ...o, [k]: x }))
  const text = (k: keyof SettingsInput) => ({
    value: v[k] as string,
    onChange: (e: { target: { value: string } }) => set(k, e.target.value as never),
  })
  const testSummary = () =>
    start(async () => {
      const r = await testDailySummaryAction()
      toast(r.message, r.ok)
    })
  const [invite, setInvite] = useState<StaffInput | null>(null)
  // The username follows the email's local part until the admin types their own
  const [usernameTyped, setUsernameTyped] = useState(false)
  const [reset, setReset] = useState<{ u: StaffRow; password: string } | null>(null)
  const [rename, setRename] = useState<{ u: StaffRow; username: string } | null>(null)
  const openInvite = () => {
    setUsernameTyped(false)
    setInvite(blankStaff())
  }
  const addStaff = () =>
    invite &&
    start(async () => {
      const r = await createStaffAction(invite)
      toast(r.message, r.ok)
      if (r.ok) setInvite(null)
    })
  const saveUsername = () =>
    rename &&
    start(async () => {
      const r = await setUsernameAction(rename.u.id, rename.username)
      toast(r.message, r.ok)
      if (r.ok) setRename(null)
    })
  const savePassword = () =>
    reset &&
    start(async () => {
      const r = await setPasswordAction(reset.u.id, reset.password)
      toast(r.message, r.ok)
      if (r.ok) setReset(null)
    })
  const providerOk =
    v.paymentProvider === 'demo' ||
    (payKeys[v.paymentProvider].public && payKeys[v.paymentProvider].secret)
  const soon = <span className="soon">{L('เร็วๆ นี้', 'Coming soon')}</span>

  const save = () =>
    start(async () => {
      const r = await saveSettingsAction(v)
      toast(r.message, r.ok)
      if (r.ok) setV((o) => ({ ...o, cancellationDirty: { th: false, en: false } }))
    })

  const changeRole = (u: StaffRow, role: string) => {
    const prev = roles[u.id]
    setRoles((r) => ({ ...r, [u.id]: role }))
    start(async () => {
      const r = await setRoleAction(u.id, role)
      toast(r.message, r.ok)
      if (!r.ok) setRoles((x) => ({ ...x, [u.id]: prev }))
    })
  }

  const toggles: [string, string, string, string][] = [
    ['มีการจองใหม่', 'New booking', 'แจ้งกลุ่มทีมงานทันที', 'Notify the staff group right away'],
    ['ลูกค้าส่งสลิป', 'Slip uploaded', 'แจ้งให้ตรวจสลิป', 'Ask staff to review'],
  ]

  return (
    <div className="set">
      <nav className="snav" aria-label={L('หมวดการตั้งค่า', 'Settings sections')}>
        {TABS.map((x) => (
          <button
            key={x.key}
            type="button"
            className={tab === x.key ? 'on' : ''}
            aria-pressed={tab === x.key}
            onClick={() => pickTab(x.key)}
          >
            <Icon name={x.icon} />
            {L(x.th, x.en)}
          </button>
        ))}
        <hr />
        <Link href={`${BO}/settings/roles`}>
          <Icon name="users" />
          {L('บทบาทและสิทธิ์', 'Roles & permissions')}
        </Link>
        <Link href={`${BO}/settings/audit`}>
          <Icon name="list" />
          {L('บันทึกการแก้ไข', 'Audit log')}
        </Link>
      </nav>
      <div className="sets">
        <section className="card fsec" id="set-book" hidden={tab !== 'book'}>
          <h3>{L('การจอง', 'Booking')}</h3>
          <p className="hint">
            {L(
              'ลูกค้าจองแล้วชำระเต็มจำนวนบนเว็บ ระบบกันที่นั่งไว้ระหว่างรอชำระ',
              'Customers book and pay in full on the website; seats are held while they pay',
            )}
          </p>
          <div className="f3">
            <label className="field">
              <span>{L('จองที่นั่งไว้ระหว่างรอชำระ', 'Hold seats while paying')}</span>
              <div className="unit">
                <input
                  className="inp num"
                  type="number"
                  min={1}
                  value={v.holdMinutes}
                  onChange={(e) => set('holdMinutes', Number(e.target.value))}
                />
                <em>{L('นาที', 'min')}</em>
              </div>
            </label>
          </div>
        </section>

        <section className="card fsec" id="set-cancel" hidden={tab !== 'book'}>
          <h3>{L('นโยบายการยกเลิก', 'Cancellation policy')}</h3>
          <p className="hint">
            {L('แสดงให้ลูกค้าเห็นก่อนชำระเงิน', 'Shown to customers before they pay')}
          </p>
          <div className="tabs" role="tablist">
            <button type="button" aria-pressed={tl === 'th'} onClick={() => setTl('th')}>
              ภาษาไทย
            </button>
            <button type="button" aria-pressed={tl === 'en'} onClick={() => setTl('en')}>
              English
            </button>
          </div>
          <label className="field">
            <span className="sr">{L('นโยบายการยกเลิก', 'Cancellation policy')}</span>
            <textarea
              className="inp"
              rows={5}
              value={v.cancellation[tl]}
              onChange={(e) =>
                setV((o) => ({
                  ...o,
                  cancellation: { ...o.cancellation, [tl]: e.target.value },
                  cancellationDirty: { ...o.cancellationDirty, [tl]: true },
                }))
              }
            />
          </label>
          <p className="hint">
            {L('ข้อความธรรมดา บรรทัดละย่อหน้า', 'Plain text, one paragraph per line')}
          </p>
        </section>

        <section className="card fsec" id="set-pay" hidden={tab !== 'pay'}>
          <h3>{L('ช่องทางรับชำระเงิน', 'Payment channels')}</h3>
          <p className="hint">
            {L(
              'ลูกค้าชำระเต็มจำนวนบนหน้าเว็บหลังกดจอง คีย์ของ Omise และ Stripe ตั้งในไฟล์ .env บนเซิร์ฟเวอร์',
              'Customers pay in full on the website after booking. Omise and Stripe keys are set in the server .env file',
            )}
          </p>
          <div className="conn" role="radiogroup" aria-label={L('ผู้ให้บริการ', 'Provider')}>
            {PROVIDER_CARDS.map((p) => {
              const keys = p.id === 'demo' ? null : payKeys[p.id]
              const env = p.id === 'demo' ? null : ENV_NAMES[p.id]
              return (
                <label key={p.id} className={`cc${v.paymentProvider === p.id ? ' on' : ''}`}>
                  <input
                    type="radio"
                    className="sr"
                    name="paymentProvider"
                    checked={v.paymentProvider === p.id}
                    onChange={() => set('paymentProvider', p.id)}
                  />
                  <span className="ci">
                    <Icon name={p.icon} />
                  </span>
                  <b>{L(p.th, p.en)}</b>
                  <p>{L(p.dth, p.den)}</p>
                  {keys && env ? (
                    <span className="keys">
                      {(['public', 'secret'] as const).map((k) => (
                        <span
                          key={k}
                          className={`pill nodot ${keys[k] ? 'st-paid' : 'st-cancelled'}`}
                        >
                          {env[k]} {keys[k] ? L('ตั้งแล้ว', 'set') : L('ยังไม่ตั้ง', 'missing')}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="pill nodot st-review">
                      {L('ไม่ต้องใช้คีย์', 'No keys needed')}
                    </span>
                  )}
                </label>
              )
            })}
          </div>
          {v.paymentProvider === 'demo' ? (
            <div className="banner y">
              <Icon name="alert" />
              <span>
                {L(
                  'โหมดเดโม: ลูกค้าเห็นแบบฟอร์มจำลอง ไม่มีการตัดเงินจริง ใช้บัตรทดสอบ 4242 4242 4242 4242 เปลี่ยนเป็น Omise หรือ Stripe ก่อนเปิดใช้งานจริง',
                  'Demo mode: customers see a simulated form and no money is taken. Test card 4242 4242 4242 4242. Switch to Omise or Stripe before going live.',
                )}
              </span>
            </div>
          ) : (
            !providerOk && (
              <div className="banner red">
                <Icon name="alert" />
                <span>
                  {L(
                    `ยังไม่ได้ตั้งคีย์ ${ENV_NAMES[v.paymentProvider].public} และ ${ENV_NAMES[v.paymentProvider].secret} ในไฟล์ .env หน้าชำระเงินจะซ่อนบัตรและ QR จนกว่าจะตั้งคีย์และรีสตาร์ตเว็บ`,
                    `${ENV_NAMES[v.paymentProvider].public} and ${ENV_NAMES[v.paymentProvider].secret} are not set in .env. The pay page hides card and QR until both are set and the site is restarted.`,
                  )}
                </span>
              </div>
            )
          )}

          <span className="lbl2">{L('ช่องทางที่เปิดให้ลูกค้า', 'Methods offered')}</span>
          {METHODS.map((m) => (
            <label key={m.id} className="chk">
              <input
                type="checkbox"
                checked={v.payMethods.includes(m.id)}
                onChange={(e) =>
                  set(
                    'payMethods',
                    e.target.checked
                      ? [...v.payMethods, m.id]
                      : v.payMethods.filter((x) => x !== m.id),
                  )
                }
              />
              <span>
                {L(m.th, m.en)}
                {m.id !== 'transfer' && !providerOk && (
                  <small className="muted">
                    {' '}
                    · {L('ซ่อนอยู่ ยังไม่มีคีย์', 'hidden, no keys')}
                  </small>
                )}
              </span>
            </label>
          ))}

          <div className="f3" style={{ marginTop: 18 }}>
            <label className="field">
              <span>{L('ธนาคาร', 'Bank')}</span>
              <input
                className="inp"
                {...text('bankName')}
                placeholder={L('เช่น กสิกรไทย', 'e.g. Kasikornbank')}
              />
            </label>
            <label className="field">
              <span>{L('ชื่อบัญชี', 'Account name')}</span>
              <input className="inp" {...text('accountName')} />
            </label>
            <label className="field">
              <span>{L('เลขที่บัญชี', 'Account number')}</span>
              <input className="inp num" inputMode="numeric" {...text('accountNumber')} />
            </label>
          </div>
          {v.payMethods.includes('transfer') && !v.accountNumber.trim() && (
            <p className="hint warn">
              <Icon name="alert" />{' '}
              {L(
                'ใส่เลขที่บัญชีก่อน ไม่อย่างนั้นหน้าชำระเงินจะไม่แสดงการโอนเงิน',
                'Add the account number, otherwise the pay page hides bank transfer',
              )}
            </p>
          )}

          <span className="lbl2">
            {L('Webhook สำหรับแดชบอร์ดผู้ให้บริการ', 'Webhooks for the provider dashboards')}
          </span>
          <dl className="kv" style={{ marginTop: 8 }}>
            <dt>Omise</dt>
            <dd className="num">{webhooks.omise}</dd>
            <dt>Stripe</dt>
            <dd className="num">
              {webhooks.stripe}
              <br />
              <small className="muted">
                payment_intent.succeeded, payment_intent.payment_failed, payment_intent.canceled
              </small>
            </dd>
          </dl>
        </section>

        <section className="card fsec" id="set-ship" hidden={tab !== 'ship'}>
          <h3>{L('ร้านค้าออนไลน์: การจัดส่ง', 'Online shop: delivery')}</h3>
          <p className="hint">
            {L(
              'ตัวเลือกที่ลูกค้าเห็นในหน้าชำระเงินของร้านค้า ลูกค้าจ่ายเต็มจำนวน ไม่มีมัดจำ',
              'What customers can choose at the shop checkout. Shop orders are paid in full',
            )}
          </p>
          <label className="chk">
            <input
              type="checkbox"
              checked={v.pickupEnabled}
              onChange={(e) => set('pickupEnabled', e.target.checked)}
            />
            <span>{L('รับสินค้าที่ร้าน (ฟรี)', 'Pick up at the shop (free)')}</span>
          </label>
          <label className="chk">
            <input
              type="checkbox"
              checked={v.shippingEnabled}
              onChange={(e) => set('shippingEnabled', e.target.checked)}
            />
            <span>{L('ส่งไปรษณีย์', 'Ship by post')}</span>
          </label>
          <div className="f3" style={{ marginTop: 12 }}>
            <label className="field">
              <span>{L('ค่าส่ง', 'Shipping fee')}</span>
              <div className="unit">
                <input
                  className="inp num"
                  type="number"
                  min={0}
                  value={v.shippingFee}
                  disabled={!v.shippingEnabled}
                  onChange={(e) => set('shippingFee', Number(e.target.value))}
                />
                <em>{L('บาท', 'THB')}</em>
              </div>
            </label>
            <label className="field">
              <span>{L('ส่งฟรีเมื่อซื้อครบ (0 = ไม่มี)', 'Free shipping from (0 = never)')}</span>
              <div className="unit">
                <input
                  className="inp num"
                  type="number"
                  min={0}
                  value={v.freeShippingMin}
                  disabled={!v.shippingEnabled}
                  onChange={(e) => set('freeShippingMin', Number(e.target.value))}
                />
                <em>{L('บาท', 'THB')}</em>
              </div>
            </label>
          </div>
          {!v.pickupEnabled && !v.shippingEnabled && (
            <p className="hint warn">
              <Icon name="alert" />{' '}
              {L(
                'ปิดทั้งสองแบบ ลูกค้าจะสั่งซื้อออนไลน์ไม่ได้',
                'Both are off, so customers cannot order online',
              )}
            </p>
          )}
        </section>

        <section className="card fsec" id="set-line" hidden={tab !== 'notify'}>
          <h3>{L('การแจ้งเตือน LINE', 'LINE notifications')}</h3>
          <p className="hint">
            {L(
              'ใส่ token ของ LINE Official Account (Messaging API) และ ID ของกลุ่มทีมงาน ระบบจะส่งสรุปรายชื่อและแจ้งเมื่อมีที่ว่างจากรายชื่อรอคิว',
              'Enter the LINE Official Account (Messaging API) token and the team group ID for the daily summary and waitlist alerts',
            )}
          </p>
          <label className="field">
            <span>LINE channel access token</span>
            <input
              className="inp"
              type="password"
              autoComplete="new-password"
              spellCheck={false}
              {...text('lineChannelToken')}
            />
          </label>
          <div className="f2">
            <label className="field">
              <span>
                {L('LINE ผู้รับแจ้งเตือน (user/group ID)', 'LINE target (user/group ID)')}
              </span>
              <input className="inp" spellCheck={false} {...text('lineTarget')} />
            </label>
            <label className="field">
              <span>{L('อีเมลรับแจ้งเตือน', 'Notification email')}</span>
              <input className="inp" type="email" {...text('notifyEmail')} />
            </label>
          </div>
          <div className="tog">
            <span>
              <b>
                {L(
                  'ส่งสรุปรายชื่อของพรุ่งนี้เข้า LINE ทุกวัน',
                  "Daily LINE summary of tomorrow's guests",
                )}
              </b>
              <span>
                {L(
                  'รายชื่อลูกค้า ไซซ์ อุปกรณ์เช่า และคนที่ต้องดูเรื่องสุขภาพ',
                  'Guests, sizes, rental gear and health flags',
                )}
              </span>
            </span>
            <label className="switch">
              <input
                type="checkbox"
                checked={v.dailySummary}
                onChange={(e) => set('dailySummary', e.target.checked)}
              />
              <i />
              <span className="sr">{L('สรุปรายวัน', 'Daily summary')}</span>
            </label>
          </div>
          <div className="f2">
            <label className="field">
              <span>{L('เวลาส่งสรุป (โมง)', 'Send at (hour)')}</span>
              <select
                className="inp"
                value={v.dailySummaryHour}
                onChange={(e) => set('dailySummaryHour', Number(e.target.value))}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>
                {L('อีเมลเตือนลูกค้าก่อนเดินทาง (วัน)', 'Email customers before the trip (days)')}
              </span>
              <select
                className="inp"
                value={v.reminderDays}
                onChange={(e) => set('reminderDays', Number(e.target.value))}
              >
                <option value={0}>{L('ปิด', 'Off')}</option>
                {[1, 2, 3, 4, 5, 7].map((d) => (
                  <option key={d} value={d}>
                    {L(`${d} วันก่อน`, `${d} days before`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="hint">
            {L(
              'อีเมลเตือนมีลิงก์ให้ลูกค้ากรอกข้อมูลสุขภาพ ไซซ์ และบัตรดำน้ำ (ต้องตั้งค่าเซิร์ฟเวอร์อีเมลก่อนจึงจะส่งออกจริง)',
              'The reminder links to the guest form (health, sizes, certification). Needs an email server set up before it actually sends.',
            )}
          </p>
          <button className="btn o sm" type="button" disabled={pending} onClick={testSummary}>
            {L(
              'ส่งสรุปของพรุ่งนี้เข้า LINE ตอนนี้ (ทดสอบ)',
              "Send tomorrow's summary to LINE now (test)",
            )}
          </button>
          <div style={{ marginTop: 10 }}>
            {toggles.map(([th, en, dth, den]) => (
              <div key={en} className="tog">
                <span>
                  <b>
                    {L(th, en)} {soon}
                  </b>
                  <span>{L(dth, den)}</span>
                </span>
                <label className="switch">
                  <input type="checkbox" disabled />
                  <i />
                  <span className="sr">{L(th, en)}</span>
                </label>
              </div>
            ))}
          </div>
        </section>

        <section className="card fsec" id="set-staff" hidden={tab !== 'team'}>
          <div className="ch" style={{ marginBottom: 4 }}>
            <h3>{L('ทีมงานและสิทธิ์', 'Staff & roles')}</h3>
            <button className="btn g sm" type="button" onClick={openInvite}>
              <Icon name="plus" />
              {L('เพิ่มทีมงาน', 'Add staff')}
            </button>
          </div>
          <ul className="staff">
            {staff.map((u) => (
              <li key={u.id}>
                <span className="who">
                  <span className={`av${u.me ? ' y' : ''}`}>{initials(u.name || u.email)}</span>
                  <span>
                    <b>
                      {u.name || u.email}
                      {u.me ? ` (${L('คุณ', 'you')})` : ''}
                    </b>
                    <small>
                      {u.username ? (
                        <>
                          <span className="uname">@{u.username}</span> · {u.email}
                        </>
                      ) : (
                        u.email
                      )}
                    </small>
                  </span>
                </span>
                <span className="sact">
                  <button
                    className="ibtn"
                    type="button"
                    title={L('แก้ชื่อผู้ใช้', 'Edit username')}
                    aria-label={L(
                      `แก้ชื่อผู้ใช้ของ ${u.name || u.email}`,
                      `Edit the username for ${u.name || u.email}`,
                    )}
                    onClick={() =>
                      setRename({ u, username: u.username || usernameFromEmail(u.email) })
                    }
                  >
                    <Icon name="edit" />
                  </button>
                  {!u.me && (
                    <button
                      className="ibtn"
                      type="button"
                      title={L('ตั้งรหัสผ่านใหม่', 'Set a new password')}
                      aria-label={L(
                        `ตั้งรหัสผ่านใหม่ให้ ${u.name || u.email}`,
                        `Set a new password for ${u.name || u.email}`,
                      )}
                      onClick={() => setReset({ u, password: tempPassword() })}
                    >
                      <Icon name="refund" />
                    </button>
                  )}
                  <select
                    className="inp"
                    value={roles[u.id] ?? u.role}
                    disabled={u.me || pending}
                    aria-label={L(`บทบาทของ ${u.name || u.email}`, `Role for ${u.name || u.email}`)}
                    onChange={(e) => changeRole(u, e.target.value)}
                  >
                    {roleOptions.map((r) => (
                      <option key={r.key} value={r.key}>
                        {L(r.th, r.en)}
                      </option>
                    ))}
                  </select>
                </span>
              </li>
            ))}
          </ul>
          <div className="roles">
            {roleOptions.map((r) => (
              <div key={r.key}>
                <b>{L(r.th, r.en)}</b>
                {L(r.summary[0], r.summary[1])}
              </div>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 12 }}>
            <Link href={`${BO}/settings/roles`}>
              {L(
                'กำหนดว่าแต่ละบทบาททำอะไรได้ หรือเพิ่มบทบาทใหม่',
                'Set what each role can do, or add a role',
              )}
            </Link>
          </p>
        </section>

        <section className="card fsec" id="set-audit" hidden={tab !== 'team'}>
          <div className="ch" style={{ marginBottom: 4 }}>
            <h3>{L('บันทึกการแก้ไข', 'Audit log')}</h3>
            <Link className="btn g sm" href={`${BO}/settings/audit`}>
              <Icon name="list" />
              {L('เปิดบันทึก', 'Open log')}
            </Link>
          </div>
          <p className="hint">
            {L(
              'ดูว่าใครสร้าง แก้ไข หรือลบการจอง การชำระเงิน รอบออกเดินทาง และทริป เมื่อไร',
              'See who created, changed or deleted bookings, payments, departures and trips, and when',
            )}
          </p>
        </section>

        <div className="savebar" hidden={tab === 'team'}>
          <button className="btn y lg" type="button" disabled={pending} onClick={save}>
            <Icon name="check" />
            {L('บันทึกการตั้งค่า', 'Save settings')}
          </button>
        </div>
      </div>

      {invite && (
        <Modal onClose={() => setInvite(null)} label={L('เพิ่มทีมงาน', 'Add staff')}>
          <h3>{L('เพิ่มทีมงาน', 'Add a team member')}</h3>
          <p className="s">
            {L(
              'สร้างบัญชีพร้อมรหัสผ่านชั่วคราว แล้วส่งให้ทีมงานเข้าสู่ระบบที่ /backoffice',
              'Creates an account with a temporary password; send it to them to sign in at /backoffice',
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              addStaff()
            }}
          >
            <label className="field">
              <span>{L('ชื่อ', 'Name')}</span>
              <input
                className="inp"
                value={invite.name}
                autoFocus
                required
                onChange={(e) => setInvite((x) => x && { ...x, name: e.target.value })}
              />
            </label>
            <label className="field">
              <span>{L('อีเมล', 'Email')}</span>
              <input
                className="inp"
                type="email"
                value={invite.email}
                required
                autoComplete="off"
                onChange={(e) => {
                  const email = e.target.value
                  setInvite(
                    (x) =>
                      x && {
                        ...x,
                        email,
                        username: usernameTyped ? x.username : usernameFromEmail(email),
                      },
                  )
                }}
              />
            </label>
            <label className="field">
              <span>{L('ชื่อผู้ใช้', 'Username')}</span>
              <input
                className="inp"
                value={invite.username}
                required
                maxLength={32}
                pattern="[a-z0-9._\-]+"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => {
                  setUsernameTyped(true)
                  setInvite((x) => x && { ...x, username: normalizeUsername(e.target.value) })
                }}
              />
              <small className="hint">
                {L(
                  'ใช้เข้าสู่ระบบแทนอีเมลได้ · a-z พิมพ์เล็ก ตัวเลข และ . _ -',
                  'Signs in instead of the email · lowercase a-z, 0-9 and . _ -',
                )}
              </small>
            </label>
            <label className="field">
              <span>{L('บทบาท', 'Role')}</span>
              <select
                className="inp"
                value={invite.role}
                onChange={(e) => setInvite((x) => x && { ...x, role: e.target.value })}
              >
                {roleOptions.map((r) => (
                  <option key={r.key} value={r.key}>
                    {L(r.th, r.en)} · {L(r.summary[0], r.summary[1])}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{L('รหัสผ่านชั่วคราว', 'Temporary password')}</span>
              <span className="unit pw">
                <input
                  className="inp"
                  value={invite.password}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  spellCheck={false}
                  onChange={(e) => setInvite((x) => x && { ...x, password: e.target.value })}
                />
                <button
                  className="btn t sm"
                  type="button"
                  onClick={() => setInvite((x) => x && { ...x, password: tempPassword() })}
                >
                  {L('สุ่มใหม่', 'New')}
                </button>
              </span>
            </label>
            <div className="acts">
              <button className="btn o" type="button" onClick={() => setInvite(null)}>
                {L('ยกเลิก', 'Cancel')}
              </button>
              <button className="btn y" type="submit" disabled={pending}>
                <Icon name="plus" />
                {L('เพิ่มทีมงาน', 'Add staff')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {rename && (
        <Modal onClose={() => setRename(null)} label={L('แก้ชื่อผู้ใช้', 'Edit username')}>
          <h3>{L('แก้ชื่อผู้ใช้', 'Edit username')}</h3>
          <p className="s">
            {rename.u.name || rename.u.email} ·{' '}
            {L(
              'ใช้ชื่อผู้ใช้ใหม่หรืออีเมลเดิมเข้าสู่ระบบได้',
              'They can sign in with the new username or their email',
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              saveUsername()
            }}
          >
            <label className="field">
              <span>{L('ชื่อผู้ใช้', 'Username')}</span>
              <input
                className="inp"
                value={rename.username}
                autoFocus
                required
                maxLength={32}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) =>
                  setRename((x) => x && { ...x, username: normalizeUsername(e.target.value) })
                }
              />
              <small className="hint">
                {L('a-z พิมพ์เล็ก ตัวเลข และ . _ -', 'Lowercase a-z, 0-9 and . _ -')}
              </small>
            </label>
            <div className="acts">
              <button className="btn o" type="button" onClick={() => setRename(null)}>
                {L('ยกเลิก', 'Cancel')}
              </button>
              <button className="btn y" type="submit" disabled={pending}>
                <Icon name="check" />
                {L('บันทึกชื่อผู้ใช้', 'Save username')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {reset && (
        <Modal onClose={() => setReset(null)} label={L('ตั้งรหัสผ่านใหม่', 'New password')}>
          <h3>{L('ตั้งรหัสผ่านใหม่', 'Set a new password')}</h3>
          <p className="s">
            {reset.u.name || reset.u.email} ·{' '}
            {L(
              'ส่งรหัสนี้ให้ทีมงาน แล้วให้เข้าสู่ระบบด้วยรหัสใหม่',
              'Send this to them; they sign in with it',
            )}
          </p>
          <label className="field">
            <span>{L('รหัสผ่านชั่วคราว', 'Temporary password')}</span>
            <input
              className="inp"
              value={reset.password}
              minLength={8}
              autoComplete="new-password"
              spellCheck={false}
              onChange={(e) => setReset((x) => x && { ...x, password: e.target.value })}
            />
          </label>
          <div className="acts">
            <button className="btn o" type="button" onClick={() => setReset(null)}>
              {L('ยกเลิก', 'Cancel')}
            </button>
            <button className="btn y" type="button" disabled={pending} onClick={savePassword}>
              <Icon name="check" />
              {L('บันทึกรหัสผ่าน', 'Save password')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
