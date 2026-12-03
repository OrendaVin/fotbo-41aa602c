// The shop prices everything in hryvnia, so the money helper speaks hryvnia by
// default: a caller that forgets the currency must never print a dollar sign.
export const formatPrice = (value, currency = 'UAH', locale = 'uk-UA') =>
  new Intl.NumberFormat(locale, { style: 'currency', currency }).format(Number(value) || 0)

export const formatDate = (value, locale = 'uk-UA') =>
  new Date(value).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' })

// ---- Dates & presence -------------------------------------------------------
// The admin panel shows two things about a person: WHEN they registered and
// WHETHER they are on the site right now. Both are formatted here so the list,
// the buyer screen and the seller screen read exactly the same.

/** 13.11.2026, 14:32 — a full moment, Ukrainian order. */
export function formatDateTimeUk(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** 13.11.2026 — the date alone. */
export function formatDateUk(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** «щойно», «5 хв тому», «2 год тому», «учора», «3 дн тому», далі — дата. */
export function relativeTimeUk(value) {
  if (!value) return 'ніколи'
  const time = new Date(value).getTime()
  if (Number.isNaN(time)) return String(value)

  const seconds = Math.max(0, Math.round((Date.now() - time) / 1000))
  if (seconds < 60) return 'щойно'

  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} хв тому`

  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} год тому`

  const days = Math.round(hours / 24)
  if (days === 1) return 'учора'
  if (days < 7) return `${days} дн тому`

  return formatDateUk(value)
}

/** A person counts as «на сайті» when their last heartbeat is inside this window. */
export const ONLINE_WINDOW_MS = 2 * 60 * 1000

/** True when the row was seen on the site within the online window. Recomputed
 *  from `lastSeenAt` on every call, so a closed tab goes grey by itself. */
export function isOnlineNow(row) {
  const last = row?.lastSeenAt ? new Date(row.lastSeenAt).getTime() : 0
  if (last) return Date.now() - last < ONLINE_WINDOW_MS
  return Boolean(row?.isOnline)
}

// ---- Ukrainian phone numbers ------------------------------------------------
// Every phone field on the site starts with +380 and accepts exactly 9 digits
// after the country code. The helpers below keep the prefix in place while the
// visitor types, so the number can never be saved in a broken format.
export const UA_PHONE_PREFIX = '+380'

// The 9 subscriber digits, whatever the visitor typed (380…, 38…, 0…, +380…).
export function uaPhoneDigits(value) {
  let rest = String(value || '').replace(/\D/g, '')
  if (rest.startsWith('380')) rest = rest.slice(3)
  else if (rest.startsWith('38')) rest = rest.slice(2)
  else if (rest.startsWith('0')) rest = rest.slice(1)
  return rest.slice(0, 9)
}

// "+380 67 123 45 67" — the prefix is always present, even for an empty field.
export function formatUaPhone(value) {
  const digits = uaPhoneDigits(value)
  const groups = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)]
    .filter(Boolean)
    .join(' ')
  return groups ? `${UA_PHONE_PREFIX} ${groups}` : `${UA_PHONE_PREFIX} `
}

export const isValidUaPhone = (value) => uaPhoneDigits(value).length === 9
