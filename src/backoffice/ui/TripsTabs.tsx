import type { Tr } from '../i18n'
import { BO } from '../nav'
import { SubTabs } from './fields'

// Sub-tabs of the Trips section: trips & courses, dive sites, boats & resorts
export function TripsTabs({ L, on }: { L: Tr; on: 'trips' | 'sites' | 'boats' }) {
  return (
    <SubTabs
      items={[
        {
          href: `${BO}/trips`,
          label: L('ทริปและคอร์ส', 'Trips & courses'),
          icon: 'map',
          on: on === 'trips',
        },
        {
          href: `${BO}/trips/sites`,
          label: L('จุดดำน้ำ', 'Dive sites'),
          icon: 'mask',
          on: on === 'sites',
        },
        {
          href: `${BO}/trips/boats`,
          label: L('เรือและรีสอร์ต', 'Boats & resorts'),
          icon: 'boat',
          on: on === 'boats',
        },
      ]}
    />
  )
}
