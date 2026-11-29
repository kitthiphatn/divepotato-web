import type { Locale } from '@/i18n/config'
import { departuresFor, seatsLeft, type RentalOption, type Site } from '@/lib/content'
import type { Course, Departure, Trip } from '@/payload-types'

import type { BookingContact, BookingLabels, BookingOffering } from './components/BookingRequest'
import { cleanContact, dateRange, departureDays, telHref } from './format'
import { getDict } from './i18n'

// Serializable props for the booking-request sheet of one trip or course
export function tripOffering(
  locale: Locale,
  trip: Trip,
  all: Departure[],
  rentals: RentalOption[] = [],
): BookingOffering {
  const t = getDict(locale)
  return {
    kind: 'trip',
    title: trip.title,
    subtitle: t.trips.type[trip.type] ?? null,
    price: trip.price ?? 0,
    departures: departuresFor(all, 'trip', trip.id).map((d) => depRow(locale, d)),
    rentals,
  }
}

export function courseOffering(
  locale: Locale,
  course: Course,
  all: Departure[],
  rentals: RentalOption[] = [],
): BookingOffering {
  const t = getDict(locale)
  return {
    kind: 'course',
    title: course.title,
    subtitle: [course.padiCode, course.days ? t.common.days(course.days) : null]
      .filter(Boolean)
      .join(' · '),
    price: course.price ?? 0,
    departures: departuresFor(all, 'course', course.id).map((d) => depRow(locale, d)),
    rentals,
  }
}

function depRow(locale: Locale, d: Departure) {
  const left = seatsLeft(d)
  return {
    id: d.id,
    label: dateRange(locale, d.startDate, d.endDate),
    left,
    days: departureDays(d),
    leftLabel: getDict(locale).booking.left(left),
  }
}

export function bookingLabels(locale: Locale, kind: 'trip' | 'course'): BookingLabels {
  const t = getDict(locale)
  const b = t.booking
  return {
    kicker: b.kicker[kind],
    close: b.close,
    dep: b.dep,
    people: b.people,
    minus: b.minus,
    plus: b.plus,
    name: b.name,
    phone: b.phone,
    email: b.email,
    line: b.line,
    note: b.note,
    notePh: b.notePh,
    price: b.price,
    total: b.total,
    submit: b.submit,
    sending: b.sending,
    fine: b.fine,
    doneT: b.doneT,
    doneP: b.doneP,
    ref: b.ref,
    done: b.done,
    noOpen: b.noOpen,
    full: t.common.full,
    askLine: t.common.askLine,
    call: t.common.call,
    rentT: b.rentT,
    rentP: b.rentP,
    perDay: b.perDay('{p}'),
    size: b.size,
    rentals: b.rentals,
    code: b.code,
    codePh: b.codePh,
    apply: b.apply,
    remove: b.remove,
    discount: b.discount,
    fullPick: b.fullPick,
    lastSeats: b.lastSeats(9).replace('9', '{n}'),
    waitT: b.waitT,
    waitP: b.waitP,
    waitSubmit: b.waitSubmit,
    waitDoneT: b.waitDoneT,
    waitDoneP: b.waitDoneP,
  }
}

export function bookingContact(site: Site | null): BookingContact {
  const c = site?.settings.contact
  const phone = cleanContact(c?.phone)
  return {
    lineUrl: c?.lineUrl && /^https?:\/\//i.test(c.lineUrl) ? c.lineUrl : null,
    phoneHref: phone ? telHref(phone) : null,
  }
}
