import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { isLocale } from '@/i18n/config'
import { bahtText } from '@/site/bahttext'
import { DocBar } from '@/site/components/DocBar'
import { dateRange, longDate } from '@/site/format'
import { getDict } from '@/site/i18n'

import { amount, loadBookingDoc } from '../docs'

type Props = {
  params: Promise<{ locale: string; code: string }>
  searchParams: Promise<Record<string, string | undefined>>
}

export const metadata: Metadata = { robots: { index: false, follow: false } }

// /<locale>/pay/<code>/receipt?t=<token>: an A4 receipt for a paid booking. Not a tax invoice: the
// shop's VAT status isn't settled yet, so it carries no VAT line and no tax ID.
export default async function ReceiptPage({ params, searchParams }: Props) {
  const { locale, code: raw } = await params
  if (!isLocale(locale)) notFound()
  const code = decodeURIComponent(raw)
  const token = (await searchParams).t ?? ''
  const d = await loadBookingDoc(locale, code, token)
  if (!d) notFound()
  const x = getDict(locale).doc
  const { b, dep, offering, shop, payment, customer } = d
  const payHref = `/${locale}/pay/${encodeURIComponent(code)}?t=${encodeURIComponent(token)}`
  const method = payment?.method ? (x.methods[payment.method] ?? '') : ''
  const issued = payment?.createdAt ?? b.updatedAt
  const unit = d.pax ? d.tripTotal / d.pax : d.tripTotal
  const rentalLines = d.rentals.length
    ? d.rentals
    : d.rentalTotal > 0
      ? [{ name: '', size: '', qty: 1, total: d.rentalTotal }]
      : []
  const subtotal = d.tripTotal + d.rentalTotal
  const total = b.total ?? 0

  return (
    <section className="sec bdoc-wrap">
      <DocBar backHref={payHref} back={x.back} print={x.print} />
      <article className="bdoc rct">
        <header className="rct-top">
          <div className="rct-shop">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shop.logo} alt="" width={60} height={60} />
            <div>
              <b>{shop.name}</b>
              {shop.address && <span className="pre">{shop.address}</span>}
              <span>
                {[shop.phone, shop.email, 'divepotato.com'].filter(Boolean).join(' · ')}
              </span>
            </div>
          </div>
          <div className="rct-title">
            <h1>{x.receipt}</h1>
            <span>{x.receiptEn}</span>
            <em>{x.original}</em>
          </div>
        </header>

        <div className="rct-meta">
          <div>
            <small>{x.receivedFrom}</small>
            <b>{customer?.name ?? '-'}</b>
            <span>{[customer?.email, customer?.phone].filter(Boolean).join(' · ')}</span>
          </div>
          <dl>
            <dt>{x.no}</dt>
            <dd className="num">RC-{(b.code ?? '').replace(/^DP-/, '')}</dd>
            <dt>{x.issued}</dt>
            <dd>{longDate(locale, issued)}</dd>
            <dt>{x.bookingRef}</dt>
            <dd className="num">{b.code}</dd>
          </dl>
        </div>

        <table className="bdoc-t rct-t">
          <thead>
            <tr>
              <th>#</th>
              <th>{x.item}</th>
              <th className="r">{x.qty}</th>
              <th className="r">{x.unit}</th>
              <th className="r">{x.lineTotal}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>
                <b>{offering?.title ?? b.code}</b>
                {dep && <small>{dateRange(locale, dep.startDate, dep.endDate)}</small>}
              </td>
              <td className="r">{d.pax || 1}</td>
              <td className="r">{amount(unit)}</td>
              <td className="r">{amount(d.tripTotal)}</td>
            </tr>
            {rentalLines.map((l, i) => (
              <tr key={i}>
                <td>{i + 2}</td>
                <td>
                  <b>
                    {x.rental} {l.name}
                  </b>
                  {l.size && <small>{l.size}</small>}
                </td>
                <td className="r">{l.qty}</td>
                <td className="r">{amount(l.qty ? l.total / l.qty : l.total)}</td>
                <td className="r">{amount(l.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="rct-sum">
          <div className="rct-pay">
            <small>{x.paidBy}</small>
            <b>{method || '-'}</b>
            {payment?.ref && (
              <span>
                {x.ref} {payment.ref}
              </span>
            )}
          </div>
          <div className="rct-tot">
            <div>
              <span>{x.subtotal}</span>
              <span>{amount(subtotal)}</span>
            </div>
            {d.discount > 0 && (
              <div>
                <span>
                  {x.discount}
                  {b.discountCode ? ` (${b.discountCode})` : ''}
                </span>
                <span>-{amount(d.discount)}</span>
              </div>
            )}
            <div className="big">
              <span>{x.total}</span>
              <span>฿{amount(total)}</span>
            </div>
            {locale === 'th' && <p className="words">({bahtText(total)})</p>}
          </div>
        </div>

        <footer className="rct-foot">
          <p>{x.receiptNote}</p>
          <div className="sign">
            <span />
            <small>{x.receivedBy}</small>
          </div>
        </footer>
      </article>
    </section>
  )
}
