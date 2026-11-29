'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useId, useRef, useState } from 'react'

import { isOneSize } from '@/backoffice/shop'
import type { Locale } from '@/i18n/config'
import type { QuoteLine } from '@/site/actions/shop'
import { cartCount, onCartDrawerOpen, setCartQty, useCart } from '@/site/cart'
import { getDict } from '@/site/i18n'

import { baht, LineImage, useQuote } from './CartView'

// Slide-in cart from the right: the page the shopper was on stays underneath. Quantities, remove,
// subtotal, then checkout or the full cart page. Closes on ×, the backdrop, Esc or navigation.
export function CartDrawer({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  useEffect(() => onCartDrawerOpen(() => setOpen(true)), [])
  if (!open) return null
  return <Drawer locale={locale} onClose={close} />
}

function Drawer({ locale, onClose }: { locale: Locale; onClose: () => void }) {
  const t = getDict(locale)
  const c = t.cart
  const id = useId()
  const lines = useCart()
  const { quote, trimmed } = useQuote(locale, lines)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const path = usePathname()
  const startPath = useRef(path)

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    closeBtn.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      back?.focus?.()
    }
  }, [onClose])

  // A link inside (product, checkout, cart page) moves to another page: close behind it
  useEffect(() => {
    if (path !== startPath.current) onClose()
  }, [path, onClose])

  const q = new Map<number, QuoteLine>((quote?.lines ?? []).map((l) => [l.variant, l]))
  const isOut = (v: number) => {
    const x = q.get(v)
    return x?.issue === 'gone' || x?.issue === 'soldout'
  }
  const blocked = lines.some((l) => isOut(l.variant))
  const subtotal = lines.reduce(
    (s, l) => (isOut(l.variant) ? s : s + (q.get(l.variant)?.price ?? l.price) * l.qty),
    0,
  )
  const freeMin = quote?.rules.ship && quote.rules.freeMin > 0 ? quote.rules.freeMin : 0
  const count = cartCount(lines)

  return (
    <div className="ov cdov" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="cdrawer" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`}>
        <header className="cdh">
          <h2 id={`${id}-t`}>
            {c.title}
            {count > 0 && <span className="num"> ({count})</span>}
          </h2>
          <button
            ref={closeBtn}
            className="shx"
            type="button"
            onClick={onClose}
            aria-label={t.popup.close}
          >
            ×
          </button>
        </header>

        {!lines.length ? (
          <div className="cempty cdempty">
            <h3>{c.empty}</h3>
            <p>{c.emptyP}</p>
            <Link className="pill k" href={`/${locale}/equipment`}>
              {c.browse}
            </Link>
          </div>
        ) : (
          <>
            <ul className="clines cdlines">
              {lines.map((l) => {
                const x = q.get(l.variant)
                const out = isOut(l.variant)
                const price = x?.price || l.price
                const max = x ? Math.max(x.available, 0) : l.qty
                return (
                  <li key={l.variant} className={out ? 'out' : undefined}>
                    <LineImage src={x?.image ?? l.image} />
                    <div className="cl-i">
                      <Link href={`/${locale}/equipment/${l.slug}`} className="cl-t">
                        {x?.title || l.title}
                      </Link>
                      <small>
                        {[l.size && !isOneSize(l.size) && `${c.size} ${l.size}`, baht(price)]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                      {out ? (
                        <p className="obadge">{x?.issue === 'gone' ? c.gone : c.soldOut}</p>
                      ) : (
                        trimmed[l.variant] !== undefined && (
                          <p className="cnote">{c.reduced(trimmed[l.variant])}</p>
                        )
                      )}
                      <div className="crow">
                        {!out && (
                          <div className="stepper">
                            <button
                              type="button"
                              aria-label={t.gear.minus}
                              disabled={l.qty <= 1}
                              onClick={() => setCartQty(l.variant, l.qty - 1)}
                            >
                              −
                            </button>
                            <output aria-live="polite">{l.qty}</output>
                            <button
                              type="button"
                              aria-label={t.gear.plus}
                              disabled={l.qty >= max}
                              onClick={() => setCartQty(l.variant, l.qty + 1)}
                            >
                              +
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          className={out ? 'pill o sm crm' : 'ulnk'}
                          onClick={() => setCartQty(l.variant, 0)}
                        >
                          {out ? c.removeItem : c.remove}
                        </button>
                      </div>
                    </div>
                    <b className="num cprice">{out ? '–' : baht(price * l.qty)}</b>
                  </li>
                )
              })}
            </ul>
            <footer className="cdf">
              <div className="cdsub">
                <span>{c.subtotal}</span>
                <b className="num">{baht(subtotal)}</b>
              </div>
              <p className="sfine">
                {c.shipNote}
                {freeMin ? ` · ${c.freeFrom(baht(freeMin))}` : ''}
              </p>
              {blocked && (
                <p className="cblock" role="status">
                  {c.removeOut}
                </p>
              )}
              {blocked ? (
                <button className="pill y full" type="button" disabled>
                  {c.checkout}
                </button>
              ) : (
                <Link className="pill y full" href={`/${locale}/checkout`}>
                  {c.checkout}
                </Link>
              )}
              <div className="cdlinks">
                <button type="button" className="ulnk" onClick={onClose}>
                  {c.more}
                </button>
                <Link className="ulnk" href={`/${locale}/cart`}>
                  {t.gear.viewCart}
                </Link>
              </div>
            </footer>
          </>
        )}
      </aside>
    </div>
  )
}
