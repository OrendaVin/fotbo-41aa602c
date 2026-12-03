// РЕКЛАМА › ЦІНИ ТА ТАРИФИ — the price list AS THE PANEL EDITS IT: the draft,
// the rules that decide whether a draft may be saved, and the sentence that says
// WHAT the save will change.
//
// Kept out of the screen on purpose: the store holds whole numbers, the owner
// types strings, and every comparison between the two happens here. That makes
// the rules testable on their own (see tmp/pricing-panel-render.mjs) and keeps
// AdsPricingPanel.jsx a screen and nothing else.
//
//   draftOf(store, code)        → what the boxes show for one service
//   isDirty(store, code, draft) → is there anything to save?
//   validateDraft(draft, def)   → which box is wrong, and the sentence explaining it
//   draftChanges(...)           → what the save moves: prices, added and removed lengths
//
// NO DUPLICATES. A length is the identity of a tariff, so two rows with the same
// number of days are refused here before the server refuses them too. The
// «тов-баннер» — sold only for 1, 2, 3, 4, 5, 15 and 30 days — cannot receive a
// length outside that set, because its rows are printed, not typed.
//
// SIX INDEPENDENT LISTS. Every function here works on ONE service code: nothing
// in this module can read or change another service, so an edit on the VIP tab
// has no way of touching ТОП, підняття, виділення or the banners.

import {
  PRICING_MAX_DAYS,
  PRICING_MAX_PRICE,
  PRICING_MIN_DAYS,
  PRICING_SERVICES,
  dayLabel,
  normalizeDays,
} from '../../lib/promotionPricing.js'

// Rows are identified by a local uid, not by their length: the owner may change
// «7 днів» into «10 днів», and the row must keep its focus and its error while it
// does. The pair (service, days) only becomes the identity at save time.
let rowSeed = 0
export const newRowUid = () => `tariff-row-${(rowSeed += 1)}`

/** The saved store → the editable draft of ONE service. */
export function draftOf(state, code) {
  const service = (state?.services || []).find((row) => row.code === code)
  const tariffs = (state?.tariffs || [])
    .filter((row) => row.serviceCode === code)
    .slice()
    .sort((a, b) => a.days - b.days)
  return {
    enabled: service ? service.enabled !== false : true,
    rows: tariffs.map((row) => ({
      uid: newRowUid(),
      days: String(row.days),
      price: String(row.price),
      active: row.active !== false,
    })),
  }
}

/** The saved store → a draft for every service, always all six of them. */
export function draftsOf(state) {
  const drafts = {}
  for (const def of PRICING_SERVICES) drafts[def.code] = draftOf(state, def.code)
  return drafts
}

/** A price box → a whole number of hryvnias, `null` when empty, NaN when junk. */
export function parsePrice(value) {
  const raw = String(value ?? '').trim().replace(/\s/g, '').replace(',', '.')
  if (raw === '') return null
  const number = Number(raw)
  return Number.isFinite(number) ? Math.round(number) : NaN
}

const savedRows = (state, code) =>
  (state?.tariffs || [])
    .filter((row) => row.serviceCode === code)
    .map((row) => ({ days: row.days, price: row.price, active: row.active !== false }))
    .sort((a, b) => a.days - b.days)

const draftRows = (draft) =>
  (draft?.rows || [])
    .map((row) => ({
      days: normalizeDays(row.days),
      price: parsePrice(row.price),
      active: row.active !== false,
    }))
    .sort((a, b) => a.days - b.days)

const sameRows = (a, b) =>
  a.length === b.length &&
  a.every((row, i) => row.days === b[i].days && row.price === b[i].price && row.active === b[i].active)

/** The saved price of one length, or null when this length is not for sale yet. */
export function savedTariffOf(state, code, days) {
  const wanted = normalizeDays(days)
  if (!wanted) return null
  return savedRows(state, code).find((row) => row.days === wanted) || null
}

/** Is there anything in this tab the owner has not saved yet? */
export function isDirty(state, code, draft) {
  if (!state || !draft) return false
  const service = (state.services || []).find((row) => row.code === code)
  const enabled = service ? service.enabled !== false : true
  return draft.enabled !== enabled || !sameRows(savedRows(state, code), draftRows(draft))
}

/**
 * The panel's own verdict on a draft, before anything is sent.
 *
 * Returns `rowErrors` keyed by row uid — so the message lands under the box that
 * is wrong — and one sentence for the save bar.
 */
export function validateDraft(draft, def) {
  const rowErrors = {}
  let error = ''

  if (!def) return { rowErrors, error: '' }
  if (!draft || !draft.rows.length) {
    return { rowErrors, error: 'Додайте хоча б один тариф — інакше послугу нема за що продавати' }
  }

  const seen = new Map()
  for (const row of draft.rows) {
    const errors = {}
    const days = normalizeDays(row.days)

    if (!days) {
      errors.days = `Строк — ціле число від ${PRICING_MIN_DAYS} до ${PRICING_MAX_DAYS} днів`
    } else if (def.lockedDays && !def.lockedDays.includes(days)) {
      errors.days = `«${def.shortLabel}» продається лише на ${def.lockedDays.join(', ')} днів`
    } else if (seen.has(days)) {
      errors.days = `Тариф на ${dayLabel(days)} уже є — дублювати не можна`
    }

    const price = parsePrice(row.price)
    if (price === null) {
      errors.price = 'Вкажіть ціну'
    } else if (!Number.isFinite(price) || price < 0 || price > PRICING_MAX_PRICE) {
      errors.price = `Ціна — від 0 до ${PRICING_MAX_PRICE.toLocaleString('uk-UA')} ₴`
    }

    if (days && !errors.days) seen.set(days, row.uid)
    if (Object.keys(errors).length) {
      rowErrors[row.uid] = errors
      if (!error) error = errors.days || errors.price
    }
  }

  return { rowErrors, error }
}

/** The payload of one save: whole numbers only, one row per length. */
export function toPayload(draft) {
  return {
    enabled: draft.enabled !== false,
    tariffs: (draft.rows || []).map((row) => ({
      days: normalizeDays(row.days),
      price: parsePrice(row.price),
      active: row.active !== false,
    })),
  }
}

// ---------------------------------------------------------------------------
// What this save will actually change — shown BEFORE the owner presses save
// ---------------------------------------------------------------------------

/**
 * The difference between the saved list of ONE service and its draft.
 *
 * The owner should never have to remember what they typed: the save bar prints
 * «7 днів 149 ₴ → 111 ₴» before the press, and a row that already carries a
 * different saved price says so next to the box.
 */
export function draftChanges(state, code, draft) {
  const saved = savedRows(state, code)
  const next = draftRows(draft)
  const savedByDay = new Map(saved.map((row) => [row.days, row]))
  const nextByDay = new Map(next.filter((row) => row.days).map((row) => [row.days, row]))

  const price = []
  const added = []
  const removed = []
  const off = []
  const on = []

  for (const [days, row] of nextByDay) {
    const before = savedByDay.get(days)
    if (!before) {
      added.push({ days, price: row.price, active: row.active })
      continue
    }
    if (Number.isFinite(row.price) && row.price !== before.price) {
      price.push({ days, from: before.price, to: row.price })
    }
    if (before.active && !row.active) off.push(days)
    if (!before.active && row.active) on.push(days)
  }

  for (const row of saved) {
    if (!nextByDay.has(row.days)) removed.push({ days: row.days, price: row.price })
  }

  const service = (state?.services || []).find((row) => row.code === code)
  const wasEnabled = service ? service.enabled !== false : true
  const isEnabled = draft?.enabled !== false

  price.sort((a, b) => a.days - b.days)
  added.sort((a, b) => a.days - b.days)
  removed.sort((a, b) => a.days - b.days)

  const total = price.length + added.length + removed.length + off.length + on.length +
    (wasEnabled !== isEnabled ? 1 : 0)

  return {
    price,
    added,
    removed,
    off: off.sort((a, b) => a - b),
    on: on.sort((a, b) => a - b),
    serviceOff: wasEnabled && !isEnabled,
    serviceOn: !wasEnabled && isEnabled,
    total,
  }
}

/**
 * The same difference as one sentence for the save bar: «7 днів 149 ₴ → 111 ₴ ·
 * додано 1 тариф · прибрано 1». Empty string when nothing moves.
 */
export function changesSummary(changes) {
  if (!changes || !changes.total) return ''
  const parts = []

  if (changes.price.length) {
    const first = changes.price.slice(0, 3).map((row) => `${dayLabel(row.days)} ${row.from} ₴ → ${row.to} ₴`)
    const rest = changes.price.length - first.length
    parts.push(`ціна: ${first.join(', ')}${rest > 0 ? ` та ще ${rest}` : ''}`)
  }
  if (changes.added.length) parts.push(`додано тарифів: ${changes.added.length}`)
  if (changes.removed.length) parts.push(`прибрано тарифів: ${changes.removed.length}`)
  if (changes.off.length) parts.push(`вимкнено: ${changes.off.map(dayLabel).join(', ')}`)
  if (changes.on.length) parts.push(`увімкнено: ${changes.on.map(dayLabel).join(', ')}`)
  if (changes.serviceOff) parts.push('послугу вимкнено для продажу')
  if (changes.serviceOn) parts.push('послугу відкрито для продажу')

  return parts.join(' · ')
}
