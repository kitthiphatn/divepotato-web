'use client'

import { useEffect } from 'react'

// Rows that scroll sideways (filter chips, settings categories, website tabs) hide their
// scrollbar, so on phones nothing shows there is more. This marks each such row with
// data-fade="l" / "r" / "lr" for the side(s) that still have content, and the CSS fades that edge.
const ROWS = '.chips, .snav, .seg.wtabs, [data-hscroll]'

function mark(el: HTMLElement) {
  const max = el.scrollWidth - el.clientWidth
  const l = el.scrollLeft > 2
  const r = max > 2 && el.scrollLeft < max - 2
  const v = `${l ? 'l' : ''}${r ? 'r' : ''}`
  if (v) {
    if (el.dataset.fade !== v) el.dataset.fade = v
  } else if (el.dataset.fade) delete el.dataset.fade
}

export function useScrollFade(key: string) {
  useEffect(() => {
    let frame = 0
    const all = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() =>
        document.querySelectorAll<HTMLElement>(ROWS).forEach(mark),
      )
    }
    const onScroll = (e: Event) => {
      const t = e.target
      if (t instanceof HTMLElement && t.matches(ROWS)) mark(t)
    }
    all()
    // Rows appear when data loads or a tab changes; sizes change on rotate/resize
    const mo = new MutationObserver(all)
    mo.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', all)
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(frame)
      mo.disconnect()
      window.removeEventListener('resize', all)
      document.removeEventListener('scroll', onScroll, { capture: true })
    }
  }, [key])
}
