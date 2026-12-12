'use client'

import { useSyncExternalStore } from 'react'

import type { Locale } from '@/i18n/config'

import { THEME_KEY } from '@/site/theme'

// Light/dark switch for the public site (see src/site/theme.ts)

const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
const isDark = () => document.documentElement.dataset.theme === 'dark'

function setDark(on: boolean) {
  const root = document.documentElement
  if (on) root.dataset.theme = 'dark'
  else delete root.dataset.theme
  try {
    localStorage.setItem(THEME_KEY, on ? 'dark' : 'light')
  } catch {}
  listeners.forEach((l) => l())
}

export function ThemeToggle({ locale }: { locale: Locale }) {
  const dark = useSyncExternalStore(subscribe, isDark, () => false)
  const label =
    locale === 'en'
      ? dark
        ? 'Switch to light mode'
        : 'Switch to dark mode'
      : dark
        ? 'เปลี่ยนเป็นโหมดสว่าง'
        : 'เปลี่ยนเป็นโหมดมืด'
  return (
    <button
      type="button"
      className="thm"
      aria-label={label}
      title={label}
      aria-pressed={dark}
      onClick={() => setDark(!dark)}
    >
      {dark ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7Z" />
        </svg>
      )}
    </button>
  )
}
