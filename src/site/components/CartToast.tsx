'use client'

import { useEffect, useRef, useState } from 'react'

import { isOneSize } from '@/backoffice/shop'
import type { Locale } from '@/i18n/config'
import { onCartAdded, openCartDrawer, type AddedNotice } from '@/site/cart'
import { getDict } from '@/site/i18n'
import { GearIcon } from '@/site/icons'

const SHOW_MS = 3500

// Small "added to cart" notice after adding an item. The shopper stays where they were; the
// notice offers the cart but doesn't open it. Hides by itself, stays while hovered or focused.
export function CartToast({ locale }: { locale: Locale }) {
  const t = getDict(locale)
  const [item, setItem] = useState<(AddedNotice & { key: number }) | null>(null)
  const [hold, setHold] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => onCartAdded((n) => setItem({ ...n, key: Date.now() })), [])

  useEffect(() => {
    if (!item || hold) return
    timer.current = setTimeout(() => setItem(null), SHOW_MS)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [item, hold])

  return (
    <div className="ctoastw" role="status" aria-live="polite">
      {item && (
        <div
          key={item.key}
          className="ctoast"
          onMouseEnter={() => setHold(true)}
          onMouseLeave={() => setHold(false)}
          onFocus={() => setHold(true)}
          onBlur={() => setHold(false)}
        >
          <span className="cim">
            {item.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image} alt="" />
            ) : (
              <GearIcon />
            )}
          </span>
          <div className="ct-i">
            <b>
              <span className="ck" aria-hidden="true">
                ✓
              </span>{' '}
              {t.gear.added}
            </b>
            <small>
              {[
                item.title,
                item.size && !isOneSize(item.size) && `${t.cart.size} ${item.size}`,
                item.qty > 1 && `× ${item.qty}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
          </div>
          <button
            type="button"
            className="pill k sm"
            onClick={() => {
              setItem(null)
              setHold(false)
              openCartDrawer()
            }}
          >
            {t.gear.viewCart}
          </button>
          <button
            type="button"
            className="shx"
            aria-label={t.popup.close}
            onClick={() => {
              setItem(null)
              setHold(false)
            }}
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}
