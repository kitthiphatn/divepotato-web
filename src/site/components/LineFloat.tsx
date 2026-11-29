import { LineIcon } from '@/site/icons'

// Round LINE chat button, bottom right, on phones only (CSS hides it on wider screens)
export function LineFloat({ href, label }: { href: string; label: string }) {
  return (
    <a
      className="lfloat"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
    >
      <LineIcon />
    </a>
  )
}
