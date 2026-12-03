// The advertising price list — ONE store, ONE vocabulary.
//
// Six advertising services are sold on the site, and each of them keeps its OWN
// price list: a length in days and the price of that length. Nothing is shared
// between two services, so the price of VIP can never move when the price of
// ТОП changes, and switching one service off leaves the other five on sale.
//
//   vip          VIP-об’явлення        перший ряд головної сторінки
//   top          ТОП-об’явлення        перші позиції каталогу та рекомендацій
//   bump         Підняття об’явлення   разове підняття у видачі
//   highlight    Виділення об’явлення  кольорове виділення картки
//   site_banner  Банери на сайті       платні смуги на сторінках
//   tv_banner    Тов-баннер            верхня смуга головної сторінки
//
// TWO BOOKS, ONE ROW PER THING:
//   `promotionPricing`  — one row per service: is it on sale, in what order;
//   `promotionTariffs`  — one row per service AND length («VIP, 7 днів»).
// The pair (service, days) is unique: a second row for the same pair would be a
// second price for the same thing, so normalisation keeps exactly one.
//
// This module is PURE — the defaults, the rules and the normalisation, never a
// fetch. `server-promo-pricing.js` validates and stores, the panel edits, the
// buyer's screens read, and all three call the functions below, so the price
// the owner saves is exactly the price the checkout charges.

import { durationLabel } from './promotions.js'

export const PRICING_CURRENCY = 'UAH'

// A length is a whole number of days, a price a whole number of hryvnias. The
// ceilings are the same order of magnitude the site already uses, so a typo in
// the panel («1490000») is refused instead of being charged to a seller.
export const PRICING_MIN_DAYS = 1
export const PRICING_MAX_DAYS = 365
export const PRICING_MAX_PRICE = 1000000

/** How many changes the journal keeps. Enough to answer «who moved this price». */
export const PRICING_HISTORY_LIMIT = 500

/**
 * The six services, in the order the panel and the site list them.
 *
 * `lockedDays` is `null` for a service whose list of lengths the owner manages
 * himself, and an exact set of lengths for a service sold ONLY in those
 * lengths — the «тов-баннер» is sold for 1, 2, 3, 4, 5, 15 and 30 days, so its
 * seven rows always exist and no other length can be added to it.
 *
 * `defaults` are the starting prices of a fresh installation. They are anchored
 * to the numbers the site already charges today (VIP 149 ₴ / 7 днів, ТОП 79 ₴ /
 * 7 днів, виділення 59 ₴ / 7 днів, банер на головній 900 ₴ / тиждень), so
 * seeding changes nobody's price on the day the panel arrives.
 */
export const PRICING_SERVICES = [
  {
    code: 'vip',
    label: 'VIP-об’явлення',
    shortLabel: 'VIP',
    hint: 'Перший ряд головної сторінки',
    lockedDays: null,
    defaults: [
      { days: 3, price: 79 },
      { days: 7, price: 149 },
      { days: 14, price: 249 },
      { days: 30, price: 449 },
    ],
  },
  {
    code: 'top',
    label: 'ТОП-об’явлення',
    shortLabel: 'ТОП',
    hint: 'Перші позиції каталогу та рекомендацій',
    lockedDays: null,
    defaults: [
      { days: 3, price: 49 },
      { days: 7, price: 79 },
      { days: 14, price: 149 },
      { days: 30, price: 249 },
    ],
  },
  {
    code: 'bump',
    label: 'Підняття об’явлення',
    shortLabel: 'Підняття',
    hint: 'Разова послуга: підняти об’явлення у видачі',
    lockedDays: null,
    defaults: [
      { days: 1, price: 25 },
      { days: 3, price: 49 },
      { days: 7, price: 99 },
      { days: 14, price: 169 },
      { days: 30, price: 299 },
    ],
  },
  {
    code: 'highlight',
    label: 'Виділення об’явлення',
    shortLabel: 'Виділення',
    hint: 'Кольорове виділення картки в каталозі',
    lockedDays: null,
    defaults: [
      { days: 3, price: 39 },
      { days: 7, price: 59 },
      { days: 14, price: 99 },
      { days: 30, price: 179 },
    ],
  },
  {
    code: 'site_banner',
    label: 'Банери на сайті',
    shortLabel: 'Банери',
    hint: 'Платні смуги на сторінках сайту',
    lockedDays: null,
    defaults: [
      { days: 7, price: 900 },
      { days: 14, price: 1800 },
      { days: 30, price: 3600 },
    ],
  },
  {
    code: 'tv_banner',
    label: 'Тов-баннер',
    shortLabel: 'Тов-баннер',
    hint: 'Верхня смуга головної сторінки',
    // Sold ONLY in these seven lengths, each with its own price.
    lockedDays: [1, 2, 3, 4, 5, 15, 30],
    defaults: [
      { days: 1, price: 150 },
      { days: 2, price: 280 },
      { days: 3, price: 400 },
      { days: 4, price: 520 },
      { days: 5, price: 640 },
      { days: 15, price: 1700 },
      { days: 30, price: 3200 },
    ],
  },
]

export const PRICING_SERVICE_CODES = PRICING_SERVICES.map((service) => service.code)

/** The definition of one service, or null for an unknown code. */
export const pricingServiceDef = (code) =>
  PRICING_SERVICES.find((service) => service.code === String(code ?? '').trim()) || null

/** A stable id for one row of the price list — one per service and length. */
export const tariffId = (serviceCode, days) => `${String(serviceCode).trim()}-${Math.round(Number(days) || 0)}`

// ---------------------------------------------------------------------------
// Small, forgiving readers. A hand-edited db.json or a half-filled form must
// never leave the site with a negative price, a zero-day tariff or NaN.
// ---------------------------------------------------------------------------

const clean = (value) => String(value ?? '').trim()

function wholeNumber(value, fallback, min, max) {
  if (value === null || value === '' || value === undefined) return fallback
  const parsed = Math.round(Number(value))
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

/** A stored (or submitted) length → a usable number of days, 0 when unusable. */
export const normalizeDays = (value) =>
  wholeNumber(value, 0, 0, PRICING_MAX_DAYS) > 0 ? wholeNumber(value, 0, 0, PRICING_MAX_DAYS) : 0

/** A stored (or submitted) price → a whole number of hryvnias, never negative. */
export const normalizePrice = (value) => wholeNumber(value, 0, 0, PRICING_MAX_PRICE)

/** «7 днів» / «1 день» — one length as every screen prints it. */
export const dayLabel = (days) => durationLabel(normalizeDays(days))

/** «149 ₴» — one price as every screen prints it. */
export const priceLabel = (price) =>
  `${normalizePrice(price).toLocaleString('uk-UA')} ₴`

// ---------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------

/**
 * One stored service → the row every screen can trust. An unknown code is not
 * a service: `null`, so a stale row in db.json cannot invent a seventh one.
 */
export function normalizePricingService(row = {}) {
  const def = pricingServiceDef(row.code ?? row.id ?? row.slug)
  if (!def) return null
  return {
    id: def.code,
    code: def.code,
    label: clean(row.label) || def.label,
    shortLabel: def.shortLabel,
    hint: def.hint,
    currency: PRICING_CURRENCY,
    // A service is on sale unless it was explicitly switched off.
    enabled: row.enabled !== false,
    sortOrder: wholeNumber(row.sortOrder, 0, 0, 9999),
    lockedDays: def.lockedDays ? [...def.lockedDays] : null,
    updatedAt: row.updatedAt || null,
  }
}

/**
 * One stored tariff → the row every screen can trust, or `null` when the pair
 * (service, days) is unusable. A second row for the same pair is dropped by
 * `normalizePricingState`, not here.
 */
export function normalizePricingTariff(row = {}, serviceCode = '') {
  const code = clean(serviceCode || row.serviceCode || row.code)
  const def = pricingServiceDef(code)
  if (!def) return null
  const days = normalizeDays(row.days ?? row.durationDays)
  if (!days) return null
  return {
    id: tariffId(def.code, days),
    serviceCode: def.code,
    days,
    price: normalizePrice(row.price),
    label: dayLabel(days),
    active: row.active !== false,
    sortOrder: days,
    updatedAt: row.updatedAt || null,
  }
}

/**
 * The whole price list in one comparable shape.
 *
 * `fillDefaults` says what to do with a service that has NO rows at all: a
 * fresh installation fills in the starting prices, a saved store keeps exactly
 * what the owner saved (an emptied list stays empty). A «тов-баннер» always has
 * its seven lengths — the set is fixed, so a missing one is filled in rather
 * than left as a hole in the price list.
 */
export function normalizePricingState(input, { fillDefaults = false } = {}) {
  const rawServices = Array.isArray(input?.services) ? input.services : []
  const rawTariffs = Array.isArray(input?.tariffs) ? input.tariffs : []

  // ONE row per service: the later row wins, an unknown code is dropped.
  const storedServices = new Map()
  for (const row of rawServices) {
    const service = normalizePricingService(row)
    if (service) storedServices.set(service.code, service)
  }

  const services = PRICING_SERVICES.map((def, index) => {
    const stored = storedServices.get(def.code)
    return {
      ...(stored || normalizePricingService({ code: def.code })),
      // The name and the hint belong to the code, not to a stored copy: a panel
      // that renames a service would otherwise rename it on the buyer's screen.
      label: def.label,
      shortLabel: def.shortLabel,
      hint: def.hint,
      sortOrder: index + 1,
      lockedDays: def.lockedDays ? [...def.lockedDays] : null,
      updatedAt: stored?.updatedAt || null,
    }
  })

  // ONE row per (service, length): two rows for «VIP, 7 днів» would be two
  // prices for one thing, so the later row replaces the earlier one.
  const byKey = new Map()
  for (const row of rawTariffs) {
    const tariff = normalizePricingTariff(row, row?.serviceCode ?? row?.code)
    if (tariff) byKey.set(`${tariff.serviceCode}|${tariff.days}`, tariff)
  }

  const tariffs = []
  for (const def of PRICING_SERVICES) {
    const own = [...byKey.values()]
      .filter((tariff) => tariff.serviceCode === def.code)
      .sort((a, b) => a.days - b.days)

    if (def.lockedDays) {
      // A fixed set of lengths: every one of them is present, none other.
      for (const days of def.lockedDays) {
        const found = own.find((tariff) => tariff.days === days)
        const fallback = def.defaults.find((row) => row.days === days)
        tariffs.push(
          found ||
            normalizePricingTariff(
              { days, price: fallback?.price || 0 },
              def.code,
            ),
        )
      }
      continue
    }

    if (own.length) {
      tariffs.push(...own)
      continue
    }

    // No rows at all for this service: a fresh store gets its starting prices,
    // a saved store keeps the emptiness (the owner emptied it on purpose).
    if (fillDefaults) {
      tariffs.push(
        ...def.defaults.map((row) => normalizePricingTariff(row, def.code)),
      )
    }
  }

  tariffs.sort(
    (a, b) =>
      PRICING_SERVICE_CODES.indexOf(a.serviceCode) -
        PRICING_SERVICE_CODES.indexOf(b.serviceCode) || a.days - b.days,
  )

  return { services, tariffs }
}

/** The price list of a fresh installation, stamped with the moment it was made. */
export function defaultPricingState(now = new Date().toISOString()) {
  const state = normalizePricingState({ services: [], tariffs: [] }, { fillDefaults: true })
  return {
    services: state.services.map((service) => ({ ...service, updatedAt: now })),
    tariffs: state.tariffs.map((tariff) => ({ ...tariff, updatedAt: now })),
  }
}

/** Is this store completely unseeded? */
export const pricingIsEmpty = (input) =>
  !Array.isArray(input?.services) || !Array.isArray(input?.tariffs) ||
  (input.services.length === 0 && input.tariffs.length === 0)

// ---------------------------------------------------------------------------
// Validation — what the panel sends before it is stored
// ---------------------------------------------------------------------------

/**
 * Checks a submitted price list. The answer is either `{ ok: true }` or a
 * sentence the panel can print as it is — duplicates, an unknown service, a
 * length the «тов-баннер» is not sold in, a price outside the range.
 *
 * Only the arrays that are present are checked, so one service can be saved on
 * its own without sending the other five.
 */
export function validatePricingInput(input) {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Немає даних для збереження' }
  }

  if (input.services !== undefined) {
    if (!Array.isArray(input.services)) {
      return { ok: false, error: 'Перелік послуг має бути списком' }
    }
    const seen = new Set()
    for (const row of input.services) {
      const def = pricingServiceDef(row?.code ?? row?.id)
      if (!def) {
        return { ok: false, error: `Невідома рекламна послуга: ${clean(row?.code ?? row?.id) || '—'}` }
      }
      if (seen.has(def.code)) {
        return { ok: false, error: `Послуга «${def.label}» надіслана двічі` }
      }
      seen.add(def.code)
    }
  }

  if (input.tariffs !== undefined) {
    if (!Array.isArray(input.tariffs)) {
      return { ok: false, error: 'Перелік тарифів має бути списком' }
    }
    const seen = new Set()
    for (const row of input.tariffs) {
      const def = pricingServiceDef(row?.serviceCode ?? row?.code)
      if (!def) {
        return { ok: false, error: `Тариф невідомої послуги: ${clean(row?.serviceCode) || '—'}` }
      }
      const days = Number(row?.days ?? row?.durationDays)
      if (!Number.isFinite(days) || Math.round(days) < PRICING_MIN_DAYS || Math.round(days) > PRICING_MAX_DAYS) {
        return {
          ok: false,
          error: `«${def.label}»: строк має бути цілим числом від ${PRICING_MIN_DAYS} до ${PRICING_MAX_DAYS} днів`,
        }
      }
      const whole = Math.round(days)
      if (def.lockedDays && !def.lockedDays.includes(whole)) {
        return {
          ok: false,
          error: `«${def.label}» продається лише на ${def.lockedDays.join(', ')} днів`,
        }
      }
      const price = Number(row?.price)
      if (!Number.isFinite(price) || price < 0 || Math.round(price) > PRICING_MAX_PRICE) {
        return {
          ok: false,
          error: `«${def.label}», ${dayLabel(whole)}: ціна має бути числом від 0 до ${PRICING_MAX_PRICE.toLocaleString('uk-UA')} ₴`,
        }
      }
      const key = `${def.code}|${whole}`
      if (seen.has(key)) {
        return {
          ok: false,
          error: `«${def.label}»: тариф на ${dayLabel(whole)} уже є — дублювати не можна`,
        }
      }
      seen.add(key)
    }
  }

  return { ok: true }
}

// ---------------------------------------------------------------------------
// Reading one price out of the store
// ---------------------------------------------------------------------------

/** Every tariff of one service, shortest first. */
export const tariffsFor = (state, code) =>
  (Array.isArray(state?.tariffs) ? state.tariffs : [])
    .filter((tariff) => tariff.serviceCode === String(code))
    .sort((a, b) => a.days - b.days)

/** The tariffs of one service that are actually on sale. */
export const activeTariffsFor = (state, code) =>
  tariffsFor(state, code).filter((tariff) => tariff.active)

/** One service as the buyer's screens need it: on sale, with its live prices. */
export function pricingServiceOf(state, code) {
  const def = pricingServiceDef(code)
  if (!def) return null
  const service = (state?.services || []).find((row) => row.code === def.code) ||
    normalizePricingService({ code: def.code })
  const tariffs = activeTariffsFor(state, def.code).map((tariff) => ({
    ...tariff,
    priceLabel: priceLabel(tariff.price),
  }))
  return {
    ...service,
    tariffs,
    fromPrice: tariffs.length ? Math.min(...tariffs.map((row) => row.price)) : null,
    // A service is buyable only when it is switched on AND has at least one
    // length on sale — otherwise a screen would offer a button that charges 0.
    onSale: service.enabled && tariffs.length > 0,
  }
}

/** Every service with its live prices, in the owner's order. */
export const pricingServicesOf = (state) =>
  (state?.services || [])
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((service) => pricingServiceOf(state, service.code))
    .filter(Boolean)

/**
 * The price of one purchase: what it costs to buy `days` of `code`.
 *
 * `null` when that length is not on sale — a checkout must then refuse the
 * purchase instead of charging a fallback price nobody set.
 */
export function priceOf(state, code, days) {
  const def = pricingServiceDef(code)
  if (!def) return null
  const service = (state?.services || []).find((row) => row.code === def.code)
  if (service && service.enabled === false) return null
  const wanted = normalizeDays(days)
  const tariff = activeTariffsFor(state, def.code).find((row) => row.days === wanted)
  if (tariff) return tariff.price
  return null
}

/** The tariff a screen should preselect: the cheapest one, or the given length. */
export function defaultTariff(state, code, preferredDays = 0) {
  const list = activeTariffsFor(state, code)
  if (!list.length) return null
  const wanted = normalizeDays(preferredDays)
  return list.find((tariff) => tariff.days === wanted) || list[0]
}

// ---------------------------------------------------------------------------
// What changed — the journal the panel and the owner can trust
// ---------------------------------------------------------------------------

/**
 * Every price that actually moved between two states. Only rows that exist in
 * BOTH are compared: a new length is not a price change, it is a new tariff,
 * and it is already visible in the list itself.
 */
export function priceChanges(before, after) {
  const previous = new Map(
    (before?.tariffs || []).map((tariff) => [`${tariff.serviceCode}|${tariff.days}`, tariff]),
  )
  const changes = []
  for (const tariff of after?.tariffs || []) {
    const old = previous.get(`${tariff.serviceCode}|${tariff.days}`)
    if (!old || old.price === tariff.price) continue
    changes.push({
      serviceCode: tariff.serviceCode,
      days: tariff.days,
      oldPrice: old.price,
      newPrice: tariff.price,
    })
  }
  return changes
}

/** One line for the audit log: which services gained and lost prices. */
export function pricingAuditLine(before, after, changes) {
  const previous = new Map((before?.tariffs || []).map((t) => [`${t.serviceCode}|${t.days}`, t]))
  const next = new Map((after?.tariffs || []).map((t) => [`${t.serviceCode}|${t.days}`, t]))

  const added = [...next.keys()].filter((key) => !previous.has(key))
  const removed = [...previous.keys()].filter((key) => !next.has(key))
  const parts = []

  if (changes.length) {
    parts.push(
      changes
        .slice(0, 6)
        .map((change) => {
          const def = pricingServiceDef(change.serviceCode)
          return `${def?.shortLabel || change.serviceCode} ${dayLabel(change.days)}: ${change.oldPrice} → ${change.newPrice} ₴`
        })
        .join(', ') + (changes.length > 6 ? ` та ще ${changes.length - 6}` : ''),
    )
  }
  if (added.length) {
    parts.push(
      `додано тарифів: ${added.length} (${added
        .slice(0, 4)
        .map((key) => {
          const [code, days] = key.split('|')
          const def = pricingServiceDef(code)
          return `${def?.shortLabel || code} ${dayLabel(days)}`
        })
        .join(', ')}${added.length > 4 ? '…' : ''})`,
    )
  }
  if (removed.length) parts.push(`прибрано тарифів: ${removed.length}`)

  const off = (after?.services || [])
    .filter((service) => service.enabled === false)
    .map((service) => service.shortLabel)

  if (off.length) parts.push(`вимкнено: ${off.join(', ')}`)

  return parts.length ? parts.join(' · ') : 'Ціни без змін'
}
