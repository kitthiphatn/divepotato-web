'use client'

import { useState } from 'react'

import type { Locale } from '@/i18n/config'
import { saveGuestsAction, type GuestInput } from '@/site/actions/guests'
import { CERT_LEVELS, HEALTH_KEYS, HEALTH_Q, SUIT_SIZES } from '@/site/guests'
import { getDict } from '@/site/i18n'

export type GuestSeed = {
  name: string
  certLevel: string | null
  certNo: string | null
  suitSize: string | null
  shoeSize: string | null
}

// Names, certification, sizes and a short health check for every guest on a booking
export function GuestForm({
  locale,
  code,
  token,
  seed,
  doneBefore,
}: {
  locale: Locale
  code: string
  token: string
  seed: GuestSeed[]
  doneBefore: boolean
}) {
  const g = getDict(locale).guests
  const q = HEALTH_Q[locale]
  const [guests, setGuests] = useState<GuestInput[]>(() =>
    seed.map((s) => ({
      name: s.name,
      certLevel: s.certLevel ?? '',
      certNo: s.certNo ?? '',
      suitSize: s.suitSize ?? '',
      shoeSize: s.shoeSize ?? '',
      health: {},
      healthNote: '',
    })),
  )
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<{ error: string; index?: number } | null>(null)
  const [done, setDone] = useState(false)
  const set = (i: number, patch: Partial<GuestInput>) =>
    setGuests((all) => all.map((x, j) => (j === i ? { ...x, ...patch } : x)))

  if (done)
    return (
      <div className="paydone" role="status">
        <div className="ck2">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            aria-hidden="true"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <h2>{g.doneT}</h2>
        <p>{g.doneP}</p>
      </div>
    )

  return (
    <form
      className="gform"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setErr(null)
        const r = await saveGuestsAction(locale, code, token, guests, agreed).catch(() => null)
        setBusy(false)
        if (r?.ok) {
          setDone(true)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        } else setErr(r && !r.ok ? r : { error: g.errServer })
      }}
    >
      {doneBefore && <p className="gnote">{g.again}</p>}
      {guests.map((x, i) => (
        <fieldset className="gcard" key={i} aria-invalid={err?.index === i || undefined}>
          <legend>
            {g.guest} {i + 1}
          </legend>
          <label className="fld">
            <span>{g.name}</span>
            <input
              className="inp"
              value={x.name}
              onChange={(e) => set(i, { name: e.target.value })}
              required
              minLength={2}
              maxLength={100}
            />
          </label>
          <div className="f2">
            <label className="fld">
              <span>{g.cert}</span>
              <select
                className="inp"
                value={x.certLevel}
                onChange={(e) => set(i, { certLevel: e.target.value })}
              >
                <option value="">{g.choose}</option>
                {CERT_LEVELS.map((c) => (
                  <option key={c} value={c}>
                    {g.levels[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="fld">
              <span>{g.certNo}</span>
              <input
                className="inp"
                value={x.certNo}
                onChange={(e) => set(i, { certNo: e.target.value })}
                maxLength={40}
              />
            </label>
          </div>
          <div className="f2">
            <label className="fld">
              <span>{g.suit}</span>
              <select
                className="inp"
                value={x.suitSize}
                onChange={(e) => set(i, { suitSize: e.target.value })}
              >
                <option value="">{g.choose}</option>
                {SUIT_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="fld">
              <span>{g.shoe}</span>
              <input
                className="inp"
                value={x.shoeSize}
                onChange={(e) => set(i, { shoeSize: e.target.value })}
                maxLength={10}
                inputMode="numeric"
                placeholder="40"
              />
            </label>
          </div>
          <div className="hq">
            <b>{g.healthT}</b>
            <p>{g.healthP}</p>
            {HEALTH_KEYS.map((k) => (
              <div className="hrow" key={k} role="radiogroup" aria-label={q[k]}>
                <span>{q[k]}</span>
                <span className="yn">
                  {([false, true] as const).map((v) => (
                    <label key={String(v)} className={x.health[k] === v ? 'on' : undefined}>
                      <input
                        type="radio"
                        name={`h-${i}-${k}`}
                        checked={x.health[k] === v}
                        onChange={() => set(i, { health: { ...x.health, [k]: v } })}
                        required
                      />
                      {v ? g.yes : g.no}
                    </label>
                  ))}
                </span>
              </div>
            ))}
            <label className="fld">
              <span>{g.healthNote}</span>
              <input
                className="inp"
                value={x.healthNote}
                onChange={(e) => set(i, { healthNote: e.target.value })}
                maxLength={300}
              />
            </label>
          </div>
        </fieldset>
      ))}
      <label className="agree">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          required
        />
        <span>{g.agree}</span>
      </label>
      {err && (
        <p className="err" role="alert">
          {err.index !== undefined ? `${g.guest} ${err.index + 1}: ` : ''}
          {err.error}
        </p>
      )}
      <button className="pill y full" type="submit" disabled={busy}>
        {busy ? g.saving : g.save}
      </button>
    </form>
  )
}
