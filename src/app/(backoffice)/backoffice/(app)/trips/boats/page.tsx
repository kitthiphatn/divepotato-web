import type { Metadata } from 'next'
import Link from 'next/link'

import { mediaUrl } from '@/backoffice/data'
import { Icon } from '@/backoffice/icons'
import { BO } from '@/backoffice/nav'
import { requireUser } from '@/backoffice/server'
import { Img } from '@/backoffice/ui/bits'
import { TripsTabs } from '@/backoffice/ui/TripsTabs'
import type { Media } from '@/payload-types'

export const metadata: Metadata = { title: 'เรือและรีสอร์ต · Boats & resorts' }

// /backoffice/trips/boats: the boats and resorts shown on the website's Boat & Resort page
export default async function BoatsPage() {
  const s = await requireUser('catalog')
  const { L, lang } = s
  const boats = await s.payload.find({
    collection: 'boats',
    pagination: false,
    sort: 'sortOrder',
    depth: 1,
    locale: lang,
    ...s.as,
  })
  return (
    <>
      <div className="ph">
        <div>
          <h1>{L('ทริปและคอร์ส', 'Trips & courses')}</h1>
          <p className="lede">
            {L(
              'เรือและรีสอร์ตที่แสดงในหน้า Boat & Resort และในรอบออกเดินทาง',
              'Boats and resorts shown on the Boat & Resort page and on departures',
            )}
          </p>
        </div>
        <div className="acts">
          <Link className="btn y" href={`${BO}/trips/boats/new`}>
            <Icon name="plus" />
            {L('เพิ่มเรือ/รีสอร์ต', 'New boat or resort')}
          </Link>
        </div>
      </div>
      <TripsTabs L={L} on="boats" />
      <div className="tgrid">
        {boats.docs.map((b) => {
          const specs = [
            b.length,
            b.cabins ? L(`${b.cabins} ห้อง`, `${b.cabins} cabins`) : '',
            b.guests ? L(`${b.guests} คน`, `${b.guests} guests`) : '',
          ].filter(Boolean)
          return (
            <Link key={b.id} className="tcard" href={`${BO}/trips/boats/${b.id}`}>
              <div className="im">
                <Img src={mediaUrl((b.gallery ?? [])[0] as Media)} />
                <span className="tagc">
                  {b.type === 'resort' ? L('รีสอร์ต', 'Resort') : L('เรือ', 'Boat')}
                </span>
                {b.published ? (
                  <span className="pill st-paid">{L('แสดงบนเว็บ', 'Live')}</span>
                ) : (
                  <span className="pill st-hold" style={{ background: '#fff' }}>
                    {L('ซ่อนอยู่', 'Hidden')}
                  </span>
                )}
              </div>
              <div className="bd">
                <span className="pl">{b.location || '—'}</span>
                <h3>{b.name}</h3>
                {specs.length > 0 && <p className="clamp2">{specs.join(' · ')}</p>}
              </div>
            </Link>
          )
        })}
        <Link className="tcard add" href={`${BO}/trips/boats/new`}>
          <span className="ic">
            <Icon name="plus" />
          </span>
          {L('เพิ่มเรือหรือรีสอร์ต', 'Add a boat or resort')}
        </Link>
      </div>
    </>
  )
}
