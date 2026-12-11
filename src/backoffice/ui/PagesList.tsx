'use client'

import Link from 'next/link'

import { fd } from '../format'
import { translator, type Lang } from '../i18n'
import { Icon } from '../icons'
import { BO } from '../nav'
import { WebsiteHead } from './fields'

export type PageRow = {
  id: number
  title: string
  slug: string
  published: boolean
  noindex: boolean
  showInNav: boolean
  blocks: number
  updated: string
}

// Website › Custom pages: every page the shop built, with its link and status
export function PagesList({ lang, pages }: { lang: Lang; pages: PageRow[] }) {
  const L = translator(lang)
  return (
    <>
      <WebsiteHead
        lang={lang}
        tab="pages"
        lede={L(
          'สร้างหน้าใหม่ได้เอง เช่น หน้าโปรโมชั่น หรือหน้าแนะนำจุดดำน้ำ โดยเอาบล็อกมาเรียงต่อกัน',
          'Build your own pages, such as a promotion or a dive-spot guide, by stacking blocks',
        )}
        acts={
          <Link className="btn y" href={`${BO}/website/pages/new`}>
            <Icon name="plus" />
            {L('สร้างหน้าใหม่', 'New page')}
          </Link>
        }
      />
      <div className="card p0">
        <div className="rows">
          <div className="row arow head">
            <span />
            <span>{L('ชื่อหน้า', 'Title')}</span>
            <span>{L('ลิงก์', 'Link')}</span>
            <span>{L('แก้ไขล่าสุด', 'Updated')}</span>
            <span>{L('สถานะ', 'Status')}</span>
            <span />
          </div>
          {pages.length === 0 && (
            <div className="empty">
              {L(
                'ยังไม่มีหน้าที่สร้างเอง · กด "สร้างหน้าใหม่"',
                'No custom pages yet · press "New page"',
              )}
            </div>
          )}
          {pages.map((p) => (
            <Link key={p.id} className="row arow" href={`${BO}/website/pages/${p.id}`}>
              <span className="noimg sm" aria-hidden="true">
                <Icon name="file" />
              </span>
              <span className="c2" style={{ paddingLeft: 0 }}>
                <b>{p.title}</b>
                <small className="muted">
                  {' '}
                  · {L(`${p.blocks} บล็อก`, `${p.blocks} blocks`)}
                  {p.showInNav ? ` · ${L('อยู่ในเมนู', 'in menu')}` : ''}
                  {p.noindex ? ` · noindex` : ''}
                </small>
              </span>
              <span className="hide-m muted">/{p.slug}</span>
              <span className="amt">
                <small>{p.updated ? fd(p.updated, lang) : ''}</small>
              </span>
              <span className="st">
                {p.published ? (
                  <span className="pill st-paid">{L('เผยแพร่', 'Live')}</span>
                ) : (
                  <span className="pill st-hold">{L('ฉบับร่าง', 'Draft')}</span>
                )}
              </span>
              <span className="chev">
                <Icon name="chev" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </>
  )
}
