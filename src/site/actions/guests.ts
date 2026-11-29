'use server'

import config from '@payload-config'
import { getPayload } from 'payload'

import { isLocale, type Locale } from '@/i18n/config'
import { bookingFromLink } from '@/lib/payments/link'
import { CERT_LEVELS, HEALTH_KEYS, HEALTH_Q, SUIT_SIZES, type HealthKey } from '@/site/guests'
import { clientIp, rateLimiter, str } from '@/site/forms'
import { getDict } from '@/site/i18n'

export type GuestInput = {
  name: string
  certLevel: string
  certNo: string
  suitSize: string
  shoeSize: string
  health: Partial<Record<HealthKey, boolean>>
  healthNote: string
}

export type GuestResult = { ok: true } | { ok: false; error: string; index?: number }

const limited = rateLimiter(20, 10 * 60_000)

// Saves the guest details (names, certification, sizes, health answers) from the link in the
// pay page / reminder email. Only paid bookings, and the number of guests can't change here.
export async function saveGuestsAction(
  localeRaw: string,
  code: string,
  token: string,
  guests: GuestInput[],
  agreed: boolean,
): Promise<GuestResult> {
  const locale: Locale = isLocale(localeRaw) ? localeRaw : 'th'
  const g = getDict(locale).guests
  if (!agreed) return { ok: false, error: g.errAgree }
  if (limited(await clientIp())) return { ok: false, error: g.errServer }
  const payload = await getPayload({ config })
  const b = await bookingFromLink(payload, str(code, 40), str(token, 100))
  if (!b || !['paid', 'completed', 'pending_review'].includes(b.status))
    return { ok: false, error: g.errClosed }
  const current = b.participants ?? []
  if (!Array.isArray(guests) || guests.length !== current.length)
    return { ok: false, error: g.errServer }

  const participants = []
  for (let i = 0; i < current.length; i++) {
    const x = guests[i]
    const name = str(x?.name, 100)
    if (name.length < 2) return { ok: false, error: g.errName, index: i }
    const yes = HEALTH_KEYS.filter((k) => x?.health?.[k] === true)
    const note = str(x?.healthNote, 300)
    participants.push({
      ...current[i],
      name,
      certLevel: (CERT_LEVELS as readonly string[]).includes(x?.certLevel)
        ? (x.certLevel as (typeof CERT_LEVELS)[number])
        : null,
      certNo: str(x?.certNo, 40) || null,
      suitSize: (SUIT_SIZES as readonly string[]).includes(x?.suitSize)
        ? (x.suitSize as (typeof SUIT_SIZES)[number])
        : null,
      shoeSize: str(x?.shoeSize, 10) || null,
      healthOk: yes.length === 0,
      healthNotes:
        [yes.length ? `ตอบ "ใช่": ${yes.map((k) => HEALTH_Q.th[k]).join(', ')}` : '', note]
          .filter(Boolean)
          .join(' · ')
          .slice(0, 500) || null,
    })
  }
  try {
    await payload.update({
      collection: 'bookings',
      id: b.id,
      data: {
        participants,
        guestFormAt: new Date().toISOString(),
        timeline: [
          ...(b.timeline ?? []),
          { at: new Date().toISOString(), event: 'guest form filled (website)' },
        ],
      },
      overrideAccess: true,
    })
    return { ok: true }
  } catch (err) {
    console.error('Guest form failed', err)
    return { ok: false, error: g.errServer }
  }
}
