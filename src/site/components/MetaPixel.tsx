'use client'

import { useEffect } from 'react'

import { CONSENT_CHANGE_EVENT, readConsent, type Consent } from '@/site/consent'

type FbWindow = Window & {
  fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean }
}

// Meta (Facebook) Pixel, ID from site settings, loaded only once the visitor allows marketing
// cookies (PDPA). Counts page views, including client-side page changes.
export function MetaPixel({ id }: { id: string }) {
  useEffect(() => {
    const w = window as FbWindow
    let lastPath = ''
    const track = () => {
      if (location.pathname !== lastPath && w.fbq) {
        lastPath = location.pathname
        w.fbq('track', 'PageView')
      }
    }
    const apply = (consent: Consent | null) => {
      if (!consent?.marketing) {
        w.fbq?.('consent', 'revoke')
        return
      }
      if (!w.fbq) {
        const q: unknown[] = []
        const f = ((...a: unknown[]) => q.push(a)) as NonNullable<FbWindow['fbq']>
        f.queue = q
        w.fbq = f
        const s = document.createElement('script')
        s.async = true
        s.src = 'https://connect.facebook.net/en_US/fbevents.js'
        document.head.appendChild(s)
        w.fbq('init', id)
      }
      w.fbq('consent', 'grant')
      track()
    }
    apply(readConsent())
    const onChange = (e: Event) => apply((e as CustomEvent<Consent>).detail)
    window.addEventListener(CONSENT_CHANGE_EVENT, onChange)
    const timer = setInterval(track, 1000)
    return () => {
      window.removeEventListener(CONSENT_CHANGE_EVENT, onChange)
      clearInterval(timer)
    }
  }, [id])
  return null
}
