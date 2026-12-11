// Messages to the shop team (LINE Messaging API push to the user/group ID in Booking settings)
// and emails to customers (Payload's email; without an email adapter Payload only logs them).
// Uses fetch only, so no extra library.
import type { BasePayload } from 'payload'

export const siteUrl = () => (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')

export async function lineTeam(
  payload: BasePayload,
  text: string,
): Promise<{ ok: boolean; error?: string }> {
  const s = await payload.findGlobal({ slug: 'booking-settings', depth: 0, overrideAccess: true })
  const token = s.lineChannelToken?.trim()
  const to = s.lineTarget?.trim()
  if (!token || !to) return { ok: false, error: 'LINE token or target not set' }
  try {
    const res = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      // LINE allows 5000 characters per text message
      body: JSON.stringify({ to, messages: [{ type: 'text', text: text.slice(0, 4900) }] }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      payload.logger.warn(`LINE push failed ${res.status} ${body.slice(0, 200)}`)
      return { ok: false, error: `LINE ${res.status}` }
    }
    return { ok: true }
  } catch (err) {
    payload.logger.warn(`LINE push failed: ${String(err)}`)
    return { ok: false, error: String(err) }
  }
}

export async function emailCustomer(
  payload: BasePayload,
  to: string | null | undefined,
  subject: string,
  text: string,
): Promise<boolean> {
  if (!to) return false
  try {
    await payload.sendEmail({ to, subject, text })
    return true
  } catch (err) {
    payload.logger.warn(`Email to customer failed: ${String(err)}`)
    return false
  }
}
