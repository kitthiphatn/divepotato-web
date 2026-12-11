import Image from 'next/image'
import Link from 'next/link'

import type { Locale } from '@/i18n/config'
import { mediaOf, type Site } from '@/lib/content'
import { videoEmbed } from '@/lib/pageSlugs'
import type { Page } from '@/payload-types'
import { cleanContact, isExternal, localHref, telHref } from '@/site/format'
import { getDict } from '@/site/i18n'
import { RichText } from '@/site/RichText'

type Row = NonNullable<Page['layout']>[number]

// A link typed in the backoffice, as an <a> for outside sites and a <Link> for site paths
function Go({
  href,
  className,
  children,
}: {
  href: string
  className: string
  children: React.ReactNode
}) {
  return isExternal(href) || /^(mailto|tel):/i.test(href) ? (
    <a
      className={className}
      href={href}
      {...(isExternal(href) ? { target: '_blank', rel: 'noopener' } : {})}
    >
      {children}
    </a>
  ) : (
    <Link className={className} href={href}>
      {children}
    </Link>
  )
}

// The blocks of a free page, in the design-11 look of the other pages. The first hero is the
// page's <h1>; when the page has no hero, the page title is shown as a plain heading instead.
export function PageBlocks({
  locale,
  page,
  site,
}: {
  locale: Locale
  page: Page
  site: Site | null
}) {
  const t = getDict(locale)
  const blocks = page.layout ?? []
  const firstHero = blocks.findIndex((b) => b.blockType === 'hero')
  const phone = cleanContact(site?.settings.contact?.phone)
  const lineUrl = site?.settings.contact?.lineUrl
  const lineHref = lineUrl && /^https?:\/\//i.test(lineUrl) ? lineUrl : null
  // Plain sections alternate white and grey so neighbouring blocks stay apart; a hero or a
  // dark call-to-action resets the pattern so the next one starts white
  const grey = blocks.reduce<{ on: boolean[]; last: boolean }>(
    (acc, b) => {
      if (b.blockType === 'hero' || b.blockType === 'cta')
        return { on: [...acc.on, false], last: true }
      const g = !acc.last
      return { on: [...acc.on, g], last: g }
    },
    { on: [], last: true },
  ).on

  return (
    <>
      {firstHero < 0 && (
        <section className="pi">
          <div className="w">
            <ol className="crumbs">
              <li>
                <Link href={`/${locale}`}>{t.common.home}</Link>
              </li>
              <li>{page.title}</li>
            </ol>
            <h1 className="dsp">{page.title}</h1>
          </div>
        </section>
      )}
      {blocks.map((b: Row, i) => {
        const key = b.id ?? i
        const sec = () => `sec tight${grey[i] ? ' gry' : ''}`
        switch (b.blockType) {
          case 'hero': {
            const img = mediaOf(b.image)
            const href = localHref(locale, b.buttonLink)
            const H = i === firstHero ? 'h1' : 'h2'
            return (
              <section key={key} className="hero phero short pgh">
                <div className="bgp">
                  {img && (
                    <Image
                      src={img.url!}
                      alt={img.alt ?? ''}
                      fill
                      priority={i === 0}
                      sizes="100vw"
                      style={{ objectFit: 'cover' }}
                    />
                  )}
                </div>
                <div className="scr" />
                <div className="stx">
                  {i === firstHero && (
                    <ol className="crumbs">
                      <li>
                        <Link href={`/${locale}`}>{t.common.home}</Link>
                      </li>
                      <li>{page.title}</li>
                    </ol>
                  )}
                  <H className="ttl dsp">{b.title || page.title}</H>
                  {b.subtitle && <p className="sub">{b.subtitle}</p>}
                  {href && b.buttonLabel && (
                    <div className="act" style={{ justifyContent: 'center', marginTop: 28 }}>
                      <Go className="pill y" href={href}>
                        {b.buttonLabel}
                      </Go>
                    </div>
                  )}
                </div>
              </section>
            )
          }
          case 'richText':
            return (
              <section key={key} className={sec()}>
                <div className="w" style={{ maxWidth: 860 }}>
                  <RichText data={b.content} />
                </div>
              </section>
            )
          case 'imageText': {
            const img = mediaOf(b.image)
            const href = localHref(locale, b.buttonLink)
            return (
              <section key={key} className={sec()}>
                <div className={`w pgit${b.imageSide === 'right' ? ' r' : ''}`}>
                  <div className="pgim">
                    {img && (
                      <Image
                        src={img.url!}
                        alt={img.alt ?? ''}
                        fill
                        sizes="(max-width: 860px) 100vw, 600px"
                        style={{ objectFit: 'cover' }}
                      />
                    )}
                  </div>
                  <div>
                    {b.heading && <h2 className="h3">{b.heading}</h2>}
                    {b.text && <p className="pgtx">{b.text}</p>}
                    {href && b.buttonLabel && (
                      <div className="act" style={{ marginTop: 24 }}>
                        <Go className="pill y" href={href}>
                          {b.buttonLabel}
                        </Go>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )
          }
          case 'gallery': {
            const imgs = (b.images ?? [])
              .map(mediaOf)
              .filter((m): m is NonNullable<typeof m> => !!m?.url)
            if (!imgs.length) return null
            return (
              <section key={key} className={sec()}>
                <div className="w">
                  {b.heading && <h2 className="h3 pgc">{b.heading}</h2>}
                  <div className="pggal">
                    {imgs.map((m) => (
                      <a key={m.id} href={m.url!} target="_blank" rel="noopener" className="pggi">
                        <Image
                          src={m.url!}
                          alt={m.alt ?? ''}
                          fill
                          sizes="(max-width: 640px) 50vw, 400px"
                          style={{ objectFit: 'cover' }}
                        />
                      </a>
                    ))}
                  </div>
                </div>
              </section>
            )
          }
          case 'cards': {
            // Cards left empty in the editor are skipped
            const items = (b.items ?? []).filter((c) => c.title || c.text || mediaOf(c.image))
            if (!items.length) return null
            return (
              <section key={key} className={sec()}>
                <div className="w">
                  {b.heading && <h2 className="h3 pgc">{b.heading}</h2>}
                  <div className="ag bord" style={{ marginTop: b.heading ? 36 : 0 }}>
                    {items.map((c, j) => {
                      const img = mediaOf(c.image)
                      const href = localHref(locale, c.link)
                      const body = (
                        <>
                          <div className="ph">
                            {img && (
                              <Image
                                src={img.url!}
                                alt={img.alt ?? ''}
                                fill
                                sizes="(max-width: 700px) 100vw, 400px"
                                style={{ objectFit: 'cover' }}
                              />
                            )}
                          </div>
                          <div className="ab2">
                            {c.title && <h3>{c.title}</h3>}
                            {c.text && <p className="x">{c.text}</p>}
                            {href && <span className="more">{t.common.more} →</span>}
                          </div>
                        </>
                      )
                      return href ? (
                        <Go key={c.id ?? j} className="ac" href={href}>
                          {body}
                        </Go>
                      ) : (
                        <div key={c.id ?? j} className="ac">
                          {body}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </section>
            )
          }
          case 'cta': {
            const buttons = (b.buttons ?? []).flatMap((x, j) => {
              const href =
                x.kind === 'line'
                  ? lineHref
                  : x.kind === 'phone'
                    ? phone
                      ? telHref(phone)
                      : null
                    : localHref(locale, x.link)
              const label =
                x.label || (x.kind === 'line' ? 'LINE' : x.kind === 'phone' ? phone : '')
              return href && label ? [{ id: x.id ?? String(j), href, label }] : []
            })
            return (
              <section key={key} className="sec tight blk">
                <div className="w intro">
                  {b.heading && <h2 className="h2 dsp">{b.heading}</h2>}
                  {b.text && (
                    <p className="pgtx" style={{ color: '#a1a1a6', marginTop: 16 }}>
                      {b.text}
                    </p>
                  )}
                  {buttons.length > 0 && (
                    <div className="act" style={{ justifyContent: 'center', marginTop: 32 }}>
                      {buttons.map((x, j) => (
                        <Go key={x.id} className={`pill ${j === 0 ? 'y' : 'wh'}`} href={x.href}>
                          {x.label}
                        </Go>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )
          }
          case 'faq': {
            const items = (b.items ?? []).filter((q) => q.question && q.answer)
            if (!items.length) return null
            return (
              <section key={key} className={sec()}>
                <div className="w">
                  <div className="intro">
                    <h2 className="h2 dsp">{b.heading || t.home.faqH}</h2>
                  </div>
                  <div className="faq">
                    {items.map((q, j) => (
                      <details key={q.id ?? j}>
                        <summary>{q.question}</summary>
                        <p>{q.answer}</p>
                      </details>
                    ))}
                  </div>
                </div>
              </section>
            )
          }
          case 'video': {
            const src = videoEmbed(b.url ?? '')
            if (!src) return null
            return (
              <section key={key} className={sec()}>
                <div className="w" style={{ maxWidth: 960 }}>
                  <div className="pgvid">
                    <iframe
                      src={src}
                      title={b.caption || page.title}
                      loading="lazy"
                      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                      allowFullScreen
                    />
                  </div>
                  {b.caption && <p className="pgcap">{b.caption}</p>}
                </div>
              </section>
            )
          }
          default:
            return null
        }
      })}
    </>
  )
}

// FAQ questions of the page, for FAQPage structured data
export const pageFaqs = (page: Page) =>
  (page.layout ?? []).flatMap((b) =>
    b.blockType === 'faq' ? (b.items ?? []).filter((q) => q.question && q.answer) : [],
  )
