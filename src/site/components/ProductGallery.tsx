'use client'

import Image from 'next/image'
import { useCallback, useEffect, useRef, useState } from 'react'

type Pic = { id: number | string; url: string; alt: string }

// Product photos: swipe (or drag the trackpad) between them on a scroll-snap track, which gives the
// phone's own smooth momentum; arrows and thumbnails glide to a photo. The current photo follows
// the scroll position, so swiping, arrows, thumbnails and the dots always agree.
export function ProductGallery({
  images,
  labels,
}: {
  images: Pic[]
  labels: { prev: string; next: string; goTo: string }
}) {
  const track = useRef<HTMLDivElement>(null)
  const [i, setI] = useState(0)
  const n = images.length

  const go = useCallback(
    (k: number) => {
      const el = track.current
      if (!el) return
      const to = Math.max(0, Math.min(n - 1, k))
      el.scrollTo({ left: to * el.clientWidth, behavior: 'smooth' })
    },
    [n],
  )

  useEffect(() => {
    const el = track.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() =>
        setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))),
      )
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div className="pgal">
      <div
        className="pgal-track"
        ref={track}
        tabIndex={0}
        aria-roledescription="carousel"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault()
            go(i + 1)
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault()
            go(i - 1)
          }
        }}
      >
        {images.map((m, k) => (
          <figure key={m.id} className="pgal-slide" aria-label={`${k + 1} / ${n}`}>
            <Image
              src={m.url}
              alt={m.alt}
              fill
              priority={k === 0}
              sizes="(max-width: 860px) 100vw, 640px"
              style={{ objectFit: 'cover' }}
              draggable={false}
            />
          </figure>
        ))}
      </div>
      {n > 1 && (
        <>
          <button
            type="button"
            className="pgal-nav prev"
            aria-label={labels.prev}
            disabled={i <= 0}
            onClick={() => go(i - 1)}
          >
            ‹
          </button>
          <button
            type="button"
            className="pgal-nav next"
            aria-label={labels.next}
            disabled={i >= n - 1}
            onClick={() => go(i + 1)}
          >
            ›
          </button>
          <div className="pgal-dots" aria-hidden="true">
            {images.map((m, k) => (
              <span key={m.id} className={k === i ? 'on' : undefined} />
            ))}
          </div>
          <div className="pgal-thumbs">
            {images.map((m, k) => (
              <button
                key={m.id}
                type="button"
                aria-label={`${labels.goTo} ${k + 1}`}
                aria-current={k === i ? 'true' : undefined}
                onClick={() => go(k)}
              >
                <Image src={m.url} alt="" fill sizes="96px" style={{ objectFit: 'cover' }} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
