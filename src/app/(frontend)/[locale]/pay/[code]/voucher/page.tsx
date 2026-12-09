import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { isLocale } from '@/i18n/config'
import { RichText } from '@/site/RichText'
import { DocBar } from '@/site/components/DocBar'
import { dateRange, longDate, money } from '@/site/format'
import { getDict } from '@/site/i18n'

import { loadBookingDoc } from '../docs'

type Props = {
  params: Promise<{ locale: string; code: string }>
  searchParams: Promise<Record<string, string | undefined>>
}

export const metadata: Metadata = { robots: { index: false, follow: false } }

// /<locale>/pay/<code>/voucher?t=<token>: the booking voucher a paid customer keeps or prints
export default async function VoucherPage({ params, searchParams }: Props) {
  const { locale, code: raw } = await params
  if (!isLocale(locale)) notFound()
  const code = decodeURIComponent(raw)
  const token = (await searchParams).t ?? ''
  const d = await loadBookingDoc(locale, code, token)
  if (!d) notFound()
  const t = getDict(locale)
  const x = t.doc
  const { b, dep, offering, shop, payment } = d
  const payHref = `/${locale}/pay/${encodeURIComponent(code)}?t=${encodeURIComponent(token)}`
  const people = (b.participants ?? []).filter((p) => p.name?.trim())
  const method = payment?.method ? (x.methods[payment.method] ?? '') : ''

  return (
    <section className="sec bdoc-wrap">
      <DocBar backHref={payHref} back={x.back} print={x.print} />
      <article className="bdoc vch">
        <header className="vch-top">
          <div className="vch-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shop.logo} alt="" width={52} height={52} />
            <div>
              <b>{shop.name}</b>
              <span>divepotato.com</span>
            </div>
          </div>
          <div className="vch-code">
            <span>{x.voucher}</span>
            <b className="num">{b.code}</b>
          </div>
        </header>
        <div className="vch-band" />

        <div className="vch-head">
          <span className="vch-ok">✓ {x.paidFull}</span>
          <h1>{offering?.title ?? b.code}</h1>
          <p className="muted">{x.showCode}</p>
        </div>

        <dl className="vch-facts">
          <div>
            <dt>{x.date}</dt>
            <dd>{dep ? dateRange(locale, dep.startDate, dep.endDate) : '-'}</dd>
          </div>
          <div>
            <dt>{x.divers}</dt>
            <dd>
              {d.pax} {x.people}
            </dd>
          </div>
          <div>
            <dt>{x.amountPaid}</dt>
            <dd>{money(d.paid)}</dd>
          </div>
        </dl>

        <h2>{x.participants}</h2>
        {people.length ? (
          <table className="bdoc-t">
            <thead>
              <tr>
                <th>#</th>
                <th>{x.name}</th>
                <th>{x.cert}</th>
                <th>{x.sizes}</th>
                <th>{x.rentals}</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p, i) => (
                <tr key={p.id ?? i}>
                  <td>{i + 1}</td>
                  <td>
                    <b>{p.name}</b>
                  </td>
                  <td>{p.certLevel ? (t.guests.levels[p.certLevel] ?? p.certLevel) : '-'}</td>
                  <td>{[p.suitSize, p.shoeSize].filter(Boolean).join(' · ') || '-'}</td>
                  <td>
                    {(p.rentals ?? [])
                      .map((r) => (typeof r === 'object' && r ? r.name : ''))
                      .filter(Boolean)
                      .join(', ') || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">
            {x.noNames} ·{' '}
            <Link href={`/${locale}/pay/${encodeURIComponent(code)}/guests?t=${encodeURIComponent(token)}`}>
              {x.fillGuests}
            </Link>
          </p>
        )}

        <div className="vch-cols">
          <div>
            <h2>{x.bring}</h2>
            <ul>
              <li>{x.bring1}</li>
              <li>{x.bring2}</li>
              <li>{x.bring3}</li>
            </ul>
          </div>
          {d.cancellation ? (
            <div>
              <h2>{x.cancellation}</h2>
              <RichText data={d.cancellation} className="prose sm" />
            </div>
          ) : null}
        </div>

        <div className="vch-paid">
          <span>
            {x.amountPaid}
            {method ? ` · ${method}` : ''}
            {payment?.createdAt ? ` · ${longDate(locale, payment.createdAt)}` : ''}
          </span>
          <b>{money(d.paid)}</b>
        </div>

        <footer className="vch-foot">
          <span>
            {x.contact}
            {shop.lineId ? ` · LINE ${shop.lineId}` : ''}
            {shop.phone ? ` · ${shop.phone}` : ''}
          </span>
          <b>{x.tagline}</b>
        </footer>
      </article>
    </section>
  )
}
