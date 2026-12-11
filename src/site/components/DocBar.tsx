'use client'

import Link from 'next/link'

// The bar above a booking voucher or receipt: back to the booking and print (hidden on paper)
export function DocBar({ backHref, back, print }: { backHref: string; back: string; print: string }) {
  return (
    <div className="bdoc-bar">
      <Link className="pill o" href={backHref}>
        {back}
      </Link>
      <button className="pill y" type="button" onClick={() => window.print()}>
        {print}
      </button>
    </div>
  )
}
