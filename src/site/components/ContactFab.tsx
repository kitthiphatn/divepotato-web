'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { MailIcon, PhoneIcon, SocialIcon } from '@/site/icons'

export type ContactKind = 'line' | 'phone' | 'whatsapp' | 'facebook' | 'instagram' | 'email'
export type ContactItem = { kind: ContactKind; href: string; label: string }

const SOCIAL: Partial<Record<ContactKind, string>> = {
  line: 'LINE',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  instagram: 'Instagram',
}

const HIDE_ON = /^\/(th|en)\/(cart|checkout|pay)(\/|$)/

function Icon({ kind }: { kind: ContactKind }) {
  if (kind === 'phone') return <PhoneIcon />
  if (kind === 'email') return <MailIcon />
  return <SocialIcon name={SOCIAL[kind] ?? ''} />
}

// Floating contact button, bottom right on phones. Tapping it fans out the shop's contact
// channels (LINE, phone, ...) with a short staggered animation; tapping outside closes it.
export function ContactFab({
  items,
  labels,
}: {
  items: ContactItem[]
  labels: { open: string; close: string }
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
  if (items.length === 0 || HIDE_ON.test(pathname)) return null

  return (
    <div className={`cfab${open ? ' open' : ''}`}>
      {open && (
        <button className="cfab-scrim" aria-label={labels.close} onClick={() => setOpen(false)} />
      )}
      <ul className="cfab-list" id="cfab-list" hidden={!open}>
        {items.map((it, i) => (
          // The channel nearest the button appears first
          <li key={it.kind} style={{ animationDelay: `${(items.length - 1 - i) * 40}ms` }}>
            <a
              href={it.href}
              target={it.kind === 'phone' || it.kind === 'email' ? undefined : '_blank'}
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
            >
              <span className="cfab-label">{it.label}</span>
              <span className={`cfab-ico ${it.kind}`}>
                <Icon kind={it.kind} />
              </span>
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
