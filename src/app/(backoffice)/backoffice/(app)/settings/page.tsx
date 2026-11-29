import type { Metadata } from 'next'

import { allRoles, PERM_INFO } from '@/access/permissions'
import { isProvider, keyStatus, webhookUrls } from '@/lib/payments/config'
import { PAY_METHODS } from '@/lib/payments/types'
import { lexicalToText } from '@/backoffice/richtext'
import { requireUser } from '@/backoffice/server'
import { SettingsForm, type RoleOption, type StaffRow } from '@/backoffice/ui/Settings'

export const metadata: Metadata = { title: 'ตั้งค่า · Settings' }

export default async function SettingsPage() {
  const s = await requireUser('admin')
  const { L } = s
  const loc = (locale: 'th' | 'en') => ({ locale, fallbackLocale: false as const, depth: 0 })
  const [th, en, users, roles] = await Promise.all([
    s.payload.findGlobal({ slug: 'booking-settings', ...loc('th'), ...s.as }),
    s.payload.findGlobal({ slug: 'booking-settings', ...loc('en'), ...s.as }),
    s.payload.find({ collection: 'users', pagination: false, depth: 0, sort: 'name', ...s.as }),
    allRoles(s.payload),
  ])
  const roleOrder = roles.map((r) => r.key)
  // A short line per role from its ticked permissions, e.g. "Bookings, Customers"
  const roleOptions: RoleOption[] = roles.map((r) => {
    if (r.key === 'admin')
      return {
        ...r,
        summary: ['ทำได้ทุกอย่าง รวมถึงการเงินและตั้งค่า', 'Everything, incl. money & settings'],
      }
    const names = r.perms.map((p) => PERM_INFO[p])
    return {
      key: r.key,
      th: r.th,
      en: r.en,
      summary: names.length
        ? [names.map((n) => n.th).join(', '), names.map((n) => n.en).join(', ')]
        : ['ยังไม่ได้ติ๊กสิทธิ์', 'Nothing ticked yet'],
    }
  })
  const staff: StaffRow[] = users.docs
    .map((u) => ({
      id: u.id,
      name: u.name ?? '',
      email: u.email,
      username: u.username ?? '',
      role: u.role,
      me: u.id === s.user.id,
    }))
    .sort((a, b) => roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role))

  return (
    <>
      <div className="ph">
        <div>
          <h1>{L('ตั้งค่า', 'Settings')}</h1>
          <p className="lede">
            {L(
              'กติกาการจอง การรับเงิน การจัดส่งสินค้า การแจ้งเตือน และทีมงาน',
              'Booking rules, payments, shop delivery, notifications and team',
            )}
          </p>
        </div>
      </div>
      <SettingsForm
        lang={s.lang}
        staff={staff}
        roleOptions={roleOptions}
        payKeys={keyStatus()}
        webhooks={webhookUrls()}
        value={{
          holdMinutes: th.holdMinutes ?? 15,
          cancellation: {
            th: lexicalToText(th.cancellationPolicy),
            en: lexicalToText(en.cancellationPolicy),
          },
          cancellationDirty: { th: false, en: false },
          paymentProvider: isProvider(th.paymentProvider) ? th.paymentProvider : 'demo',
          payMethods: th.payMethods?.length ? th.payMethods : [...PAY_METHODS],
          bankName: th.bankName ?? '',
          accountName: th.accountName ?? '',
          accountNumber: th.accountNumber ?? '',
          pickupEnabled: th.pickupEnabled ?? true,
          shippingEnabled: th.shippingEnabled ?? true,
          shippingFee: th.shippingFee ?? 100,
          freeShippingMin: th.freeShippingMin ?? 0,
          lineChannelToken: th.lineChannelToken ?? '',
          lineTarget: th.lineTarget ?? '',
          notifyEmail: th.notifyEmail ?? '',
          dailySummary: th.dailySummary !== false,
          dailySummaryHour: th.dailySummaryHour ?? 18,
          reminderDays: th.reminderDays ?? 3,
        }}
      />
    </>
  )
}
