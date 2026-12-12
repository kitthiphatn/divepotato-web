'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { MailIcon, PhoneIcon, SocialIcon } from '@/site/icons'

import type { FabKind } from '@/site/contactFab'

export type ContactKind = FabKind
// `icon`: a custom link's own icon (its website's favicon or one the shop uploaded)
export type ContactItem = {
  kind: ContactKind
  href: string
  label: string
  icon?: string
  iconFill?: boolean
}

const SOCIAL: Partial<Record<ContactKind, string>> = {
  line: 'LINE',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  instagram: 'Instagram',
}

const HIDE_ON = /^\/(th|en)\/(cart|checkout|pay)(\/|$)/

// The round icon of a channel. A custom link with its own icon shows that picture on white; if
// the picture fails to load it falls back to the plain link icon.
export function FabBadge({
  kind,
  src,
  fill,
}: {
  kind: ContactKind
  src?: string | null
  fill?: boolean
}) {
  const [broken, setBroken] = useState<string | null>(null)
  const pic = kind === 'link' && src && broken !== src ? src : null
  return (
    <span className={`cfab-ico ${kind}${pic ? ' pic' : ''}${pic && fill ? ' fill' : ''}`}>
      {pic ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pic} alt="" loading="lazy" onError={() => setBroken(pic)} />
      ) : (
        <FabIcon kind={kind} />
      )}
    </span>
  )
}

export function FabIcon({ kind }: { kind: ContactKind }) {
  if (kind === 'phone') return <PhoneIcon />
  if (kind === 'email') return <MailIcon />
  if (kind === 'messenger')
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2.5C6.6 2.5 2.5 6.5 2.5 11.6c0 2.7 1.1 5 3 6.6v3.3l3-1.7c1.1.3 2.2.5 3.5.5 5.4 0 9.5-4 9.5-9.1S17.4 2.5 12 2.5Zm1 12.2-2.4-2.6-4.7 2.6 5.2-5.5 2.5 2.6 4.6-2.6-5.2 5.5Z" />
      </svg>
    )
  if (kind === 'link')
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
        <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
      </svg>
    )
  return <SocialIcon name={SOCIAL[kind] ?? ''} />
}

// Floating contact button, bottom right (on phones and/or wider screens, as set in the backoffice). Tapping it fans out the shop's contact
// channels (LINE, phone, ...) with a short staggered animation; tapping outside closes it.
export function ContactFab({
  items,
  labels,
  mobile = true,
  desktop = false,
}: {
  items: ContactItem[]
  labels: { open: string; close: string }
  mobile?: boolean
  desktop?: boolean
}) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname() ?? ''

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Cart, checkout and payment pages end in buttons and form fields at the bottom of the screen;
  // the button would cover them, and the shopper is already busy paying
  if (items.length === 0 || (!mobile && !desktop) || HIDE_ON.test(pathname)) return null

  return (
    <div className={`cfab${mobile ? ' m' : ''}${desktop ? ' d' : ''}${open ? ' open' : ''}`}>
      {open && (
        <button className="cfab-scrim" aria-label={labels.close} onClick={() => setOpen(false)} />
      )}
      <ul className="cfab-list" id="cfab-list" hidden={!open}>
        {items.map((it, i) => (
          // The channel nearest the button appears first
          <li key={`${it.kind}${i}`} style={{ animationDelay: `${(items.length - 1 - i) * 40}ms` }}>
            <a
              href={it.href}
              target={it.kind === 'phone' || it.kind === 'email' ? undefined : '_blank'}
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
            >
              <span className="cfab-label">{it.label}</span>
              <FabBadge kind={it.kind} src={it.icon} fill={it.iconFill} />
            </a>
          </li>
        ))}
      </ul>
      <button
        className="cfab-btn"
        aria-expanded={open}
        aria-controls="cfab-list"
        aria-label={open ? labels.close : labels.open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          {open ? (
            <path d="M6 6l12 12M18 6 6 18" />
          ) : (
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12ZM8.5 12h.01M12 12h.01M15.5 12h.01" />
          )}
        </svg>
      </button>
    </div>
  )
}
