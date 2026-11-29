'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { isOneSize } from '@/backoffice/shop'
import type { Locale } from '@/i18n/config'
import { addToCart, announceAdded, useCart } from '@/site/cart'
import { getDict } from '@/site/i18n'
import { BagIcon } from '@/site/icons'

type Size = { id: number; size: string; price: number; stock: number }

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`

// Buy straight from a product card in the gear list: pick a size, add one to the cart (the slide-in
// "added" notice shows and the shopper stays on the list), or open the product page for more photos and details. Stock here comes from the
// cached list; the cart and checkout check it again on the server.
export function CardBuy({
  locale,
  product,
  sizes,
  href,
}: {
  locale: Locale
  product: { slug: string; title: string; image: string | null }
  sizes: Size[]
  href: string
}) {
  const t = getDict(locale)
  const g = t.gear
  const cart = useCart()
  const room = (s: Size) => s.stock - (cart.find((l) => l.variant === s.id)?.qty ?? 0)
  const single = sizes.length === 1
  const [pick, setPick] = useState<number | null>(single ? sizes[0].id : null)
  const [nudge, setNudge] = useState(false)
  // Briefly shows "added" on the button itself
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setDone(false), 1800)
    return () => clearTimeout(t)
  }, [done])
  const chosen = sizes.find((s) => s.id === pick) ?? null
  const allOut = sizes.length > 0 && sizes.every((s) => s.stock <= 0)
  const prices = sizes.map((s) => s.price)
  const min = prices.length ? Math.min(...prices) : null
  const shown = chosen
    ? baht(chosen.price)
    : min !== null
      ? `${prices.some((p) => p !== min) ? `${t.common.from} ` : ''}${baht(min)}`
      : ''

  const add = () => {
    if (!chosen) {
      setNudge(true)
      return
    }
    if (room(chosen) < 1) return
    addToCart({
      variant: chosen.id,
      qty: 1,
      title: product.title,
      size: chosen.size,
      price: chosen.price,
      slug: product.slug,
      image: product.image,
    })
    setDone(true)
    announceAdded({ title: product.title, size: chosen.size, image: product.image, qty: 1 })
  }

  return (
    <>
      {sizes.length > 0 && !(single && isOneSize(sizes[0].size)) && (
        <div
          className={`sz pick${nudge && !chosen ? ' nudge' : ''}`}
          role="radiogroup"
          aria-label={g.chooseSize}
        >
          {sizes.map((s) => {
            const out = s.stock <= 0
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={pick === s.id}
                className={out ? 'out' : undefined}
                disabled={out}
                title={out ? g.outOfStock : undefined}
                onClick={() => {
                  setPick(s.id)
                  setNudge(false)
                }}
              >
                {s.size}
              </button>
            )
          })}
        </div>
      )}
      {nudge && !chosen && (
        <p className="sznote" role="status">
          {g.chooseSize}
        </p>
      )}
      <p className="num pr">{shown}</p>
      <div className="acts">
        {allOut ? (
          <span className="c">{g.outOfStock}</span>
        ) : (
          <button
            className={`pill y sm${done ? ' done' : ''}`}
            type="button"
            disabled={!!chosen && room(chosen) < 1}
            title={chosen && room(chosen) < 1 ? g.maxed : undefined}
            onClick={add}
          >
            {done ? <span aria-hidden="true">✓</span> : <BagIcon />}
            {done ? g.added : g.addToCart}
          </button>
        )}
        <Link className="pill o sm" href={href}>
          {t.common.more}
        </Link>
      </div>
    </>
  )
}
