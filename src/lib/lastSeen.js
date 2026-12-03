// Presence & registration wording — ONE place that turns the two dates every
// person carries (`registeredAt`, `lastSeenAt`) into the short Ukrainian lines
// the site and the owner's panel show next to a name.
//
// Everything here is derived from the timestamps on every call, so a person who
// closes the tab turns red by itself, without a page reload and without the
// server having to write anything.

import { formatDateUk, formatDateTimeUk, isOnlineNow, relativeTimeUk } from './format.js'

/** 'online' | 'offline' | 'never' — the three states a person can be in. */
export function presenceState(row) {
  if (isOnlineNow(row)) return 'online'
  return row?.lastSeenAt ? 'offline' : 'never'
}

/** «На сайті» / «Був(ла) 5 хв тому» / «Ще не заходив(ла)». */
export function lastSeenLabel(row) {
  const state = presenceState(row)
  if (state === 'online') return 'На сайті'
  if (state === 'offline') return `Був(ла) ${relativeTimeUk(row.lastSeenAt)}`
  return 'Ще не заходив(ла)'
}

/** The exact moment, for a tooltip: «Останній раз на сайті: 13.11.2026, 14:32». */
export function lastSeenTitle(row) {
  if (!row?.lastSeenAt) return 'Ще жодного разу не заходив(ла) на сайт'
  return `Останній раз на сайті: ${formatDateTimeUk(row.lastSeenAt)}`
}

/** «Зареєстрований 13.11.2026» — the registration date, or a dash when unknown. */
export function registeredLabel(row, { short = false } = {}) {
  const value = row?.registeredAt || row?.createdAt
  if (!value) return short ? 'Дата реєстрації невідома' : 'Дата реєстрації невідома'
  return `${short ? 'з' : 'Зареєстрований'} ${formatDateUk(value)}`
}

/** The registration moment with the time, for a detail card. */
export function registeredTitle(row) {
  const value = row?.registeredAt || row?.createdAt
  return value ? `Зареєстрований: ${formatDateTimeUk(value)}` : 'Дата реєстрації невідома'
}

/** «ОК» from «Олена Коваль» — the fallback when a person has no photo. */
export function initialsOf(name) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!words.length) return '?'
  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
}
