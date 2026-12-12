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

// A page the site always has (home, trips, ...): edited on its own screen, not with blocks
export type BuiltinRow = {
  key: string
  title: string
  path: string
  inMenu: boolean
  edit: string
  editLabel: string
}

// Website › Pages: every page of the site in one place. Pages the shop built are edited here with
// blocks; the site's own pages link to the screen where their content lives.
export function PagesList({
  lang,
  pages,
  builtins,
}: {
  lang: Lang
  pages: PageRow[]
  builtins: BuiltinRow[]
}) {
  const L = translator(lang)
  return (
    <>
      <WebsiteHead
        lang={lang}
        tab="pages"
        lede={L(
          'ทุกหน้าของเว็บในที่เดียว หน้าที่สร้างเองแก้ได้ที่นี่ ส่วนหน้าหลักของเว็บกดไปแก้ในเมนูของมัน',
          'Every page of the site in one place. Edit your own pages here; the main pages open the screen where they are edited',
        )}
        acts={
          <Link className="btn y" href={`${BO}/website/pages/new`}>
            <Icon name="plus" />
            {L('สร้างหน้าใหม่', 'New page')}
          </Link>
        }
      />
      <h3 className="pgh">{L('หน้าที่สร้างเอง', 'Your own pages')}</h3>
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

      <h3 className="pgh">{L('หน้าหลักของเว็บ', 'Main pages of the site')}</h3>
      <p className="hint" style={{ marginTop: -4 }}>
        {L(
          'หน้าเหล่านี้ดึงข้อมูลจากระบบ (ทริป คอร์ส สินค้า ฯลฯ) จึงแก้ในเมนูของมันเอง ส่วนชื่อ ลำดับ และการซ่อนในเมนู แก้ที่',
          'These pages show data from the system (trips, courses, products, ...), so they are edited on their own screens. Names, order and hiding in the menu are set in',
        )}{' '}
        <Link href={`${BO}/website?tab=menu`}>{L('เมนูด้านบน', 'Top menu')}</Link>
      </p>
      <div className="card p0">
        <div className="rows">
          <div className="row arow head">
            <span />
            <span>{L('ชื่อหน้า', 'Title')}</span>
            <span>{L('ลิงก์', 'Link')}</span>
            <span>{L('แก้เนื้อหาที่', 'Edit in')}</span>
            <span>{L('เมนู', 'Menu')}</span>
            <span />
          </div>
          {builtins.map((p) => (
            <Link key={p.key} className="row arow" href={p.edit}>
              <span className="noimg sm" aria-hidden="true">
                <Icon name="globe" />
              </span>
              <span className="c2" style={{ paddingLeft: 0 }}>
                <b>{p.title}</b>
                <small className="muted show-m"> · {p.editLabel}</small>
              </span>
              <span className="hide-m muted">{p.path}</span>
              <span className="amt hide-m">
                <small>{p.editLabel}</small>
              </span>
              <span className="st">
                {p.key === 'policy' ? (
                  <span className="pill">{L('ท้ายเว็บ', 'Footer')}</span>
                ) : p.inMenu ? (
                  <span className="pill st-paid">{L('อยู่ในเมนู', 'In menu')}</span>
                ) : (
                  <span className="pill st-hold">{L('ซ่อน', 'Hidden')}</span>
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
