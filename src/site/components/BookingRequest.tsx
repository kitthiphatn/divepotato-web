'use client'

import { startTransition, useActionState, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import {
  checkDiscountAction,
  joinWaitlist,
  requestBooking,
  type BookingRequestState,
  type WaitlistState,
} from '@/site/actions/booking'

export type BookingOffering = {
  kind: 'trip' | 'course'
  title: string
  subtitle?: string | null
  price: number
  departures: { id: number; label: string; left: number; days: number; leftLabel: string }[]
  rentals?: { id: number; name: string; perDay: number; sizes: string[] }[]
}

export type BookingLabels = {
  kicker: string
  close: string
  dep: string
  people: string
  minus: string
  plus: string
  name: string
  phone: string
  email: string
  line: string
  note: string
  notePh: string
  price: string
  total: string
  submit: string
  sending: string
  fine: string
  doneT: string
  doneP: string
  ref: string
  done: string
  noOpen: string
  full: string
  askLine: string
  call: string
  rentT: string
  rentP: string
  // "{p}" stands for the price
  perDay: string
  size: string
  rentals: string
  code: string
  codePh: string
  apply: string
  remove: string
  discount: string
  fullPick: string
  // "{n}" stands for the seats
  lastSeats: string
  waitT: string
  waitP: string
  waitSubmit: string
  waitDoneT: string
  waitDoneP: string
}

export type BookingContact = { lineUrl: string | null; phoneHref: string | null }

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`

// "จอง" button: opens the booking sheet. The server action holds the seats and the sheet then
// sends the customer to the pay page to pay in full.
export function BookButton({
  offering,
  labels,
  contact,
  locale,
  children,
  className = 'pill k sm',
  departureId,
}: {
  offering: BookingOffering
  labels: BookingLabels
  contact: BookingContact
  locale: string
  children: React.ReactNode
  className?: string
  departureId?: number
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button ref={trigger} type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      {/* Portalled to <body> so the card or sticky bar it opens from can't restyle or clip it */}
      {open &&
        createPortal(
          <BookingSheet
            offering={offering}
            labels={labels}
            contact={contact}
            locale={locale}
            departureId={departureId}
            onClose={() => {
              setOpen(false)
              trigger.current?.focus({ preventScroll: true })
            }}
          />,
          document.body,
        )}
    </>
  )
}

function BookingSheet({
  offering,
  labels: t,
  contact,
  locale,
  departureId,
  onClose,
}: {
  offering: BookingOffering
  labels: BookingLabels
  contact: BookingContact
  locale: string
  departureId?: number
  onClose: () => void
}) {
  const id = useId()
  const deps = offering.departures
  const first = deps.find((d) => d.id === departureId) ?? deps.find((d) => d.left > 0) ?? deps[0]
  const [dep, setDep] = useState<number | null>(first?.id ?? null)
  const [pax, setPax] = useState(1)
  const [state, action, pending] = useActionState<BookingRequestState, FormData>(
    requestBooking,
    null,
  )
  const [wState, wAction, wPending] = useActionState<WaitlistState, FormData>(joinWaitlist, null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const payUrl = state?.ok ? state.payUrl : undefined
  const chosen = deps.find((d) => d.id === dep) ?? null
  const waiting = !!chosen && chosen.left <= 0
  const max = waiting ? 20 : Math.min(20, chosen?.left ?? 1)
  const people = Math.min(pax, Math.max(1, max))
  const days = chosen?.days ?? 1
  const base = offering.price * people

  // Rental picks: item id -> one size per unit ('' when the item has no sizes)
  const rentalItems = offering.rentals ?? []
  const [rent, setRent] = useState<Record<number, string[]>>({})
  const setQty = (itemId: number, sizes: string[], qty: number) =>
    setRent((r) => {
      const cur = r[itemId] ?? []
      const next =
        qty > cur.length
          ? [...cur, ...Array(qty - cur.length).fill(sizes[0] ?? '')]
          : cur.slice(0, qty)
      return { ...r, [itemId]: next }
    })
  const rentLines = rentalItems.flatMap((it) => {
    const units = (rent[it.id] ?? []).slice(0, people)
    const counts = new Map<string, number>()
    for (const sz of units) counts.set(sz, (counts.get(sz) ?? 0) + 1)
    return [...counts].map(([size, qty]) => ({ item: it.id, qty, size, perDay: it.perDay }))
  })
  const rentalTotal = rentLines.reduce((s, l) => s + l.qty * l.perDay * days, 0)

  // Discount code, checked on the server against the trip/course price
  const [codeIn, setCodeIn] = useState('')
  const [code, setCode] = useState<{ code: string; amount: number } | null>(null)
  const [codeErr, setCodeErr] = useState('')
  const [checking, setChecking] = useState(false)
  const check = async (raw: string, sub: number) => {
    if (!raw.trim()) return
    setChecking(true)
    const r = await checkDiscountAction(locale, raw, 'bookings', sub).catch(() => null)
    setChecking(false)
    if (r?.ok) {
      setCode({ code: r.code, amount: r.amount })
      setCodeErr('')
    } else {
      setCode(null)
      setCodeErr(r && !r.ok ? r.error : '')
    }
  }
  // The amount depends on the number of people: ask again when it changes
  const applied = code?.code
  useEffect(() => {
    // The state is set after the server answers, not synchronously in the effect
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (applied) void check(applied, base)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, applied])
  const discount = code ? Math.min(code.amount, base) : 0
  const total = base + rentalTotal - discount

  useEffect(() => {
    closeBtn.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  // Off to the pay page (a full load, so it opens at the top with the sheet's scroll lock
  // gone); the button keeps saying "sending" until it opens
  useEffect(() => {
    if (payUrl) window.location.assign(payUrl)
  }, [payUrl])

  const done = state?.ok === true && !payUrl
  const waitDone = wState?.ok === true
  const err = waiting ? (wState && !wState.ok ? wState : null) : state && !state.ok ? state : null
  const bad = (f: string) => (err?.field === f ? true : undefined)
  const priceText = (n: number) => t.perDay.replace('{p}', baht(n))

  return (
    <div className="ov" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        onSubmit={(e) => {
          // Sent by hand so React doesn't clear the fields when the server returns an error
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          startTransition(() => (waiting ? wAction(data) : action(data)))
        }}
      >
        <div className="shh">
          <span className="k">{t.kicker}</span>
          <button
            ref={closeBtn}
            className="shx"
            type="button"
            onClick={onClose}
            aria-label={t.close}
          >
            ×
          </button>
        </div>
        <h3 id={`${id}-t`}>{offering.title}</h3>
        {offering.subtitle && <p className="s">{offering.subtitle}</p>}

        {done || waitDone ? (
          <div className="okk" role="status">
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
            <h4>{waitDone ? t.waitDoneT : t.doneT}</h4>
            {done && state.code && (
              <p>
                {t.ref} <b className="num">{state.code}</b>
              </p>
            )}
            <p>{waitDone ? t.waitDoneP : t.doneP}</p>
            <div className="alt">
              {contact.lineUrl && (
                <a
                  className="pill o sm"
                  href={contact.lineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t.askLine}
                </a>
              )}
            </div>
            <button className="pill k full" type="button" onClick={onClose}>
              {t.done}
            </button>
          </div>
        ) : deps.length === 0 ? (
          <div className="okk">
            <p>{t.noOpen}</p>
            <div className="alt">
              {contact.lineUrl && (
                <a
                  className="pill y"
                  href={contact.lineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t.askLine}
                </a>
              )}
              {contact.phoneHref && (
                <a className="pill o" href={contact.phoneHref}>
                  {t.call}
                </a>
              )}
            </div>
          </div>
        ) : (
          <>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="pax" value={people} />
            {!waiting && (
              <>
                <input
                  type="hidden"
                  name="rentals"
                  value={JSON.stringify(
                    rentLines.map(({ item, qty, size }) => ({ item, qty, size })),
                  )}
                />
                <input type="hidden" name="discount" value={code?.code ?? ''} />
              </>
            )}
            <div className="hp" aria-hidden="true">
              <label>
                Website
                <input type="text" name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>

            <span className="lbl" id={`${id}-d`}>
              {t.dep}
            </span>
            <div className="dts" role="radiogroup" aria-labelledby={`${id}-d`}>
              {deps.map((d) => (
                <label className={`opt${d.left <= 0 ? ' wl' : ''}`} key={d.id}>
                  <span>{d.label}</span>
                  <span className="r">
                    <small className={d.left > 0 && d.left <= 3 ? 'last' : undefined}>
                      {d.left <= 0
                        ? t.fullPick
                        : d.left <= 3
                          ? t.lastSeats.replace('{n}', String(d.left))
                          : d.leftLabel}
                    </small>
                    <input
                      type="radio"
                      name="departure"
                      value={d.id}
                      checked={dep === d.id}
                      onChange={() => setDep(d.id)}
                      required
                    />
                  </span>
                </label>
              ))}
            </div>

            {waiting && (
              <div className="wlbox">
                <b>{t.waitT}</b>
                <p>{t.waitP}</p>
              </div>
            )}

            <div className="ppl">
              <span>{t.people}</span>
              <div className="stepper">
                <button
                  type="button"
                  aria-label={t.minus}
                  disabled={people <= 1}
                  onClick={() => setPax(Math.max(1, people - 1))}
                >
                  −
                </button>
                <output aria-live="polite">{people}</output>
                <button
                  type="button"
                  aria-label={t.plus}
                  disabled={people >= max}
                  onClick={() => setPax(Math.min(max, people + 1))}
                >
                  +
                </button>
              </div>
            </div>

            <label className="fld">
              <span>{t.name}</span>
              <input
                className="inp"
                name="name"
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
                aria-invalid={bad('name')}
              />
            </label>
            <div className="f2">
              <label className="fld">
                <span>{t.phone}</span>
                <input
                  className="inp"
                  name="phone"
                  type="tel"
                  required
                  inputMode="tel"
                  maxLength={30}
                  pattern="\+?[0-9][0-9 \(\)\-]{6,18}[0-9]"
                  autoComplete="tel"
                  aria-invalid={bad('phone')}
                />
              </label>
              <label className="fld">
                <span>{t.line}</span>
                <input
                  className="inp"
                  name="lineId"
                  maxLength={41}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={bad('lineId')}
                />
              </label>
            </div>
            <label className="fld">
              <span>{t.email}</span>
              <input
                className="inp"
                name="email"
                type="email"
                maxLength={120}
                autoComplete="email"
                aria-invalid={bad('email')}
              />
            </label>

            {!waiting && (
              <>
                <label className="fld">
                  <span>{t.note}</span>
                  <textarea
                    className="inp"
                    name="note"
                    maxLength={1000}
                    rows={2}
                    placeholder={t.notePh}
                  />
                </label>

                {rentalItems.length > 0 && (
                  <fieldset className="rent">
                    <legend>{t.rentT}</legend>
                    <p className="rp">{t.rentP}</p>
                    {rentalItems.map((it) => {
                      const units = (rent[it.id] ?? []).slice(0, people)
                      return (
                        <div className="ritem" key={it.id}>
                          <div className="rh">
                            <span>
                              <b>{it.name}</b>
                              <small>{priceText(it.perDay)}</small>
                            </span>
                            <div className="stepper sm">
                              <button
                                type="button"
                                aria-label={`${t.minus} ${it.name}`}
                                disabled={units.length < 1}
                                onClick={() => setQty(it.id, it.sizes, units.length - 1)}
                              >
                                −
                              </button>
                              <output aria-live="polite">{units.length}</output>
                              <button
                                type="button"
                                aria-label={`${t.plus} ${it.name}`}
                                disabled={units.length >= people}
                                onClick={() => setQty(it.id, it.sizes, units.length + 1)}
                              >
                                +
                              </button>
                            </div>
                          </div>
                          {it.sizes.length > 0 && units.length > 0 && (
                            <div className="rsz">
                              {units.map((sz, i) => (
                                <label key={i}>
                                  <span>
                                    {t.size}
                                    {units.length > 1 ? ` ${i + 1}` : ''}
                                  </span>
                                  <select
                                    className="inp"
                                    value={sz}
                                    onChange={(e) =>
                                      setRent((r) => ({
                                        ...r,
                                        [it.id]: units.map((u, j) =>
                                          j === i ? e.target.value : u,
                                        ),
                                      }))
                                    }
                                  >
                                    {it.sizes.map((s) => (
                                      <option key={s} value={s}>
                                        {s}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </fieldset>
                )}

                <div className="codef">
                  <label className="fld">
                    <span>{t.code}</span>
                    {code ? (
                      <span className="codeok">
                        <b className="num">{code.code}</b>
                        <button
                          type="button"
                          className="ulnk"
                          onClick={() => {
                            setCode(null)
                            setCodeIn('')
                          }}
                        >
                          {t.remove}
                        </button>
                      </span>
                    ) : (
                      <span className="coderow">
                        <input
                          className="inp"
                          value={codeIn}
                          onChange={(e) => setCodeIn(e.target.value.toUpperCase())}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              void check(codeIn, base)
                            }
                          }}
                          maxLength={30}
                          placeholder={t.codePh}
                          autoCapitalize="characters"
                          aria-invalid={codeErr || bad('discount') ? true : undefined}
                        />
                        <button
                          type="button"
                          className="pill o sm"
                          disabled={!codeIn.trim() || checking}
                          onClick={() => void check(codeIn, base)}
                        >
                          {t.apply}
                        </button>
                      </span>
                    )}
                  </label>
                  {codeErr && <p className="cnote">{codeErr}</p>}
                </div>

                <dl className="sum">
                  <div>
                    <dt>
                      {t.price} × {people}
                    </dt>
                    <dd className="num">{baht(base)}</dd>
                  </div>
                  {rentalTotal > 0 && (
                    <div>
                      <dt>{t.rentals}</dt>
                      <dd className="num">{baht(rentalTotal)}</dd>
                    </div>
                  )}
                  {discount > 0 && (
                    <div className="disc">
                      <dt>{t.discount}</dt>
                      <dd className="num">−{baht(discount)}</dd>
                    </div>
                  )}
                  <div className="due">
                    <dt>{t.total}</dt>
                    <dd className="num">{baht(total)}</dd>
                  </div>
                </dl>
              </>
            )}

            {err && (
              <p className="err" role="alert">
                {err.error}
              </p>
            )}
            {waiting ? (
              <button className="pill k full" type="submit" disabled={wPending || !dep}>
                {wPending ? t.sending : t.waitSubmit}
              </button>
            ) : (
              <>
                <button
                  className="pill y full"
                  type="submit"
                  disabled={pending || !dep || !!payUrl}
                >
                  {pending || payUrl ? t.sending : t.submit}
                </button>
                <p className="sfine">{t.fine}</p>
              </>
            )}
          </>
        )}
      </form>
    </div>
  )
}
