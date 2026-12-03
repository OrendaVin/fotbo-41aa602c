// ── WHAT A STRIP COSTS — one banner, one price, frozen with the banner ──────
//
// A banner sold from «Банерна реклама» has a price, and that price is never
// typed into the panel's HTML: it comes from the price list the owner already
// edits in «Ціни та знижки» — the `promotionPricing` + `promotionTariffs` rows
// of the «Банери на сайті» service — with the live campaigns (`adPromotions`)
// applied on top by the very function the checkout charges with
// (`resolveAdPrice`, src/lib/adPromotions.js).
//
// NOTHING NEW IS INVENTED HERE. This module is a READER and a SETTLER:
//
//   bannerTerms(db)          every length on sale for a banner, with the price
//                            of this moment (base, discount, final);
//   quoteBannerPrice(db, …)  the price of ONE length, resolved through
//                            `resolveAdPrice` so a campaign can never be
//                            applied twice or missed;
//   termDaysForWindow(…)     how many days the owner's two dates add up to;
//   applyBannerPricing(row)  the price written ONTO the banner row;
//   bannerPricingOf(row)     the price READ BACK off a stored row.
//
// WHY THE PRICE IS FROZEN INTO THE BANNER, NOT COMPUTED ON READ.
//
//   The price list is a living thing: the owner raises 900 ₴ to 1200 ₴, a
//   campaign ends on Tuesday, a length disappears. A banner that was sold for
//   900 ₴ must still say 900 ₴ a year later — otherwise the history, the
//   invoice behind it and the owner's own memory disagree with the panel. So
//   the numbers are COPIED onto the row (`priceBase`, `discountAmount`,
//   `discountPercent`, `priceFinal`, `priceSnapshot`) at every save, and the
//   panel prints the copy. The copy is refreshed only when the form is saved,
//   and every refresh is a line of the banner's history.
//
// TWO SOURCES, ONE ANSWER. `priceSource` says which one produced the amount:
//
//   'price-list'  the tariff of the banner's length, minus the campaign;
//   'manual'      the owner's own price for this placement («індивідуальна
//                 вартість»), which wins over the tariff and is kept as
//                 `priceOverride` beside it — the tariff stays visible, so the
//                 panel can show what was overridden rather than pretending
//                 the price list said it.
//
// The banner's own `price` column keeps the FINAL amount, because that is what
// the table, the order and the old screens already read. Nothing about VIP/ТОП,
// the checkout, the receipts or the payment engine is touched: this module only
// reads their price list and writes six numbers onto an advertising banner.
//
// Pure: no fetch, no React, no database write. The server calls
// `applyBannerPricing()` before it stores a row and `bannerPricingOf()` when it
// answers; the panel calls the same two and can never print a different figure.

import {
  PRICING_CURRENCY,
  activeTariffsFor,
  dayLabel,
  normalizeDays,
  normalizePrice,
  normalizePricingState,
  priceLabel,
  pricingServiceDef,
  tariffId,
} from './promotionPricing.js'
import { buildAdPriceSnapshot, normalizeAdPromotions, resolveAdPrice } from './adPromotions.js'
import { parseMoment } from './bannerSchedule.js'

/** Where the price list and the campaigns already live. Read, never written here. */
export const BANNER_PRICE_COLLECTIONS = {
  services: 'promotionPricing',
  tariffs: 'promotionTariffs',
  campaigns: 'adPromotions',
}

/** The service a banner of the site's pages is sold under («Банери на сайті»). */
export const BANNER_PRICE_SERVICE = 'site_banner'

export const BANNER_PRICE_CURRENCY = PRICING_CURRENCY

export const BANNER_PRICE_SERVICE_LABEL =
  pricingServiceDef(BANNER_PRICE_SERVICE)?.label || 'Банери на сайті'

/** Which of the two places the amount came from. */
export const BANNER_PRICE_SOURCES = {
  LIST: 'price-list',
  MANUAL: 'manual',
}

export const BANNER_PRICE_SOURCE_LABELS = {
  [BANNER_PRICE_SOURCES.LIST]: 'За тарифом',
  [BANNER_PRICE_SOURCES.MANUAL]: 'Індивідуальна ціна',
}

/** «7 днів» — the longest a banner may be sold for, in days. */
export const BANNER_TERM_MAX_DAYS = 365

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * How far past a whole number of days a window may be before the next day is
 * charged — one minute, because the form's two date boxes only hold minutes
 * (see termDaysForWindow).
 */
const WINDOW_SLACK_MS = 60 * 1000

const text = (value) => (value == null ? '' : String(value).trim())

/**
 * «Найближчий тариф» — the sentence the panel prints when the owner's period is
 * not one of the lengths on sale. Kept in the module so the form and a future
 * invoice cannot word it differently.
 */
export const BANNER_TERM_NOTE = {
  noTerms:
    'У «Цінах та знижках» не задано жодного строку для банерів на сайті — ціну взяти нема звідки.',
  noDays: 'Строк показу не визначено: оберіть дату завершення, і ціна порахується сама.',
  rounded: 'Період не збігається з жодним тарифом — ціна береться за найближчий строк.',
  longer: 'Період довший за найдовший тариф — ціна береться за найдовший строк.',
  // An edited banner whose period has already run out: the dates are there, they
  // are simply in the past, and the price list has nothing to price.
  expired:
    'Строк показу вже минув — ціна не рахується, поки ви не зміните дату завершення.',
}

// ---------------------------------------------------------------------------
// Reading the store the owner already has
// ---------------------------------------------------------------------------

/** The price list (`promotionPricing` + `promotionTariffs`) as one comparable state. */
export function bannerPricingState(db = {}) {
  const services = Array.isArray(db?.[BANNER_PRICE_COLLECTIONS.services])
    ? db[BANNER_PRICE_COLLECTIONS.services]
    : []
  const tariffs = Array.isArray(db?.[BANNER_PRICE_COLLECTIONS.tariffs])
    ? db[BANNER_PRICE_COLLECTIONS.tariffs]
    : []
  // `fillDefaults: false` — a store the owner emptied stays empty. Selling a
  // banner at a price nobody set is worse than saying «ціни не задано».
  return normalizePricingState({ services, tariffs }, { fillDefaults: false })
}

/** Every stored campaign, normalised — a row that does not parse is dropped. */
export function bannerCampaigns(db = {}) {
  return normalizeAdPromotions(db?.[BANNER_PRICE_COLLECTIONS.campaigns])
}

/** «18%» of a discount — the number a summary strip prints. */
const percentOf = (base, discount) => {
  const whole = Math.max(0, Math.round(Number(base) || 0))
  const off = Math.max(0, Math.round(Number(discount) || 0))
  if (whole <= 0 || off <= 0) return 0
  return Math.round((off / whole) * 100)
}

// ---------------------------------------------------------------------------
// The lengths on sale, priced for this moment
// ---------------------------------------------------------------------------

/**
 * Every length of the banner service that is on sale right now, with the price
 * of this moment.
 *
 * One tariff → one quote through `resolveAdPrice()`, so the campaign rule (the
 * ONE best campaign, never two) is the same rule the checkout applies. A length
 * the owner switched off is not in this list: it cannot be bought, so it must not
 * be offered.
 */
export function bannerTerms(db = {}, { now = Date.now() } = {}) {
  const state = bannerPricingState(db)
  const promotions = bannerCampaigns(db)
  const service = state.services.find((row) => row.code === BANNER_PRICE_SERVICE)
  const enabled = service ? service.enabled !== false : true

  const terms = activeTariffsFor(state, BANNER_PRICE_SERVICE).map((tariff) => {
    const days = normalizeDays(tariff.days)
    const quote = resolveAdPrice({
      basePrice: tariff.price,
      serviceKey: BANNER_PRICE_SERVICE,
      planId: tariff.id || tariffId(BANNER_PRICE_SERVICE, days),
      days,
      promotions,
      now,
    })
    return {
      days,
      label: dayLabel(days),
      planId: tariff.id || tariffId(BANNER_PRICE_SERVICE, days),
      basePrice: quote.basePrice,
      basePriceLabel: quote.basePriceLabel,
      finalPrice: quote.finalPrice,
      finalPriceLabel: quote.finalPriceLabel,
      discountAmount: quote.discountAmount,
      discountLabel: quote.discountLabel,
      discountPercent: percentOf(quote.basePrice, quote.discountAmount),
      hasDiscount: Boolean(quote.hasDiscount),
      badge: quote.badge || '',
      promotionId: quote.promotionId || '',
      promotionTitle: quote.promotionTitle || '',
      promotionEndsLabel: quote.endsAtLabel || '',
    }
  })

  const days = terms.map((term) => term.days)

  return {
    serviceKey: BANNER_PRICE_SERVICE,
    serviceLabel: BANNER_PRICE_SERVICE_LABEL,
    currency: PRICING_CURRENCY,
    enabled,
    onSale: enabled && terms.length > 0,
    terms,
    days,
    minDays: days.length ? Math.min(...days) : 0,
    maxDays: days.length ? Math.max(...days) : 0,
    note: terms.length ? '' : BANNER_TERM_NOTE.noTerms,
    generatedAt: new Date(now).toISOString(),
  }
}

// ---------------------------------------------------------------------------
// The period, in days
// ---------------------------------------------------------------------------

/**
 * How many days the owner's two dates add up to.
 *
 * The window is the truth about the period — the form has no «days» input of
 * its own — so the price follows the dates:
 *
 *   both dates   the distance between them, rounded up (a period that ends at
 *                the last minute of its day still counts that day);
 *   only an end  from now to that end;
 *   no end       `0`, which means «без обмеження строку» and has no tariff.
 *
 * THE MINUTE OF SLACK IS NOT A KINDNESS TO THE OWNER, IT IS THE TRUTH ABOUT THE
 * INPUT. A `<input type="datetime-local">` holds whole minutes, and the two
 * fields are filled at two different moments: the owner presses «Зараз» at
 * 10:00:47 (the box stores 10:00) and then «7 днів» at 10:00:52 (the end box
 * stores 7 days from 10:01). The window is then 7 days and 13 seconds — and a
 * plain `Math.ceil` would call that «8 днів», charging the 14-day tariff for a
 * seven-day purchase. Anything within a minute of a whole day IS that whole day;
 * past it, the extra day is real and is charged.
 */
export function termDaysForWindow({ startsAt, endsAt } = {}, now = Date.now()) {
  const start = parseMoment(startsAt)
  const end = parseMoment(endsAt, { end: true })
  if (!Number.isFinite(end)) return 0
  const from = Number.isFinite(start) ? start : now
  const span = end - from
  if (!(span > 0)) return 0
  return Math.max(1, Math.ceil((span - WINDOW_SLACK_MS) / DAY_MS))
}

/**
 * The tariff that pays for `days`.
 *
 * An exact length wins. Otherwise the SHORTEST length that covers the period is
 * charged — an owner who runs 10 days buys the 14-day package — and when the
 * period is longer than anything on sale the longest is used. The reason travels
 * back with the answer (`note`) so the panel says which of the three happened
 * instead of quietly rounding.
 */
export function termForDays(days, terms = []) {
  const wanted = normalizeDays(days)
  const list = (Array.isArray(terms) ? terms : [])
    .filter((term) => Number(term?.days) > 0)
    .slice()
    .sort((a, b) => a.days - b.days)

  if (!list.length) {
    return { term: null, exact: false, requestedDays: wanted, note: BANNER_TERM_NOTE.noTerms }
  }
  if (!wanted) {
    return { term: null, exact: false, requestedDays: 0, note: BANNER_TERM_NOTE.noDays }
  }
  const exact = list.find((term) => term.days === wanted)
  if (exact) return { term: exact, exact: true, requestedDays: wanted, note: '' }

  const covering = list.find((term) => term.days >= wanted)
  if (covering) {
    return { term: covering, exact: false, requestedDays: wanted, note: BANNER_TERM_NOTE.rounded }
  }
  return {
    term: list[list.length - 1],
    exact: false,
    requestedDays: wanted,
    note: BANNER_TERM_NOTE.longer,
  }
}

// ---------------------------------------------------------------------------
// The quote
// ---------------------------------------------------------------------------

/**
 * The price of one banner period, at this moment, from the owner's price list.
 *
 * The answer carries the base price, the campaign and the final amount — the
 * three figures a summary strip prints — plus the wording for the cases where no
 * length matched. It is the same shape whether or not a campaign is running, so
 * a screen reads one object and never has to guess.
 */
export function quoteBannerPrice({ db = {}, termDays = 0, now = Date.now(), terms = null } = {}) {
  const list = Array.isArray(terms) ? { currency: PRICING_CURRENCY, enabled: true, terms } : bannerTerms(db, { now })
  const resolved = termForDays(termDays, list.terms)
  const term = resolved.term

  return {
    serviceKey: BANNER_PRICE_SERVICE,
    serviceLabel: BANNER_PRICE_SERVICE_LABEL,
    currency: list.currency || PRICING_CURRENCY,
    serviceEnabled: list.enabled !== false,
    // The period the owner asked for, and the length that actually pays for it.
    requestedDays: resolved.requestedDays,
    termDays: term?.days || 0,
    termLabel: term ? dayLabel(term.days) : '',
    planId: term?.planId || '',
    matched: Boolean(term),
    exact: Boolean(resolved.exact),
    note: resolved.note || '',
    basePrice: normalizePrice(term?.basePrice),
    basePriceLabel: priceLabel(term?.basePrice),
    discountAmount: normalizePrice(term?.discountAmount),
    discountLabel: priceLabel(term?.discountAmount),
    discountPercent: percentOf(term?.basePrice, term?.discountAmount),
    finalPrice: normalizePrice(term?.finalPrice),
    finalPriceLabel: priceLabel(term?.finalPrice),
    hasDiscount: Boolean(term?.hasDiscount),
    promotionId: term?.promotionId || '',
    promotionTitle: term?.promotionTitle || '',
    badge: term?.badge || '',
    terms: list.terms,
  }
}

/**
 * The frozen copy that goes into the banner row.
 *
 * Same key names as the snapshot an ORDER keeps (`buildAdPriceSnapshot`), plus
 * the two facts a banner needs and an order does not: the period the owner asked
 * for and which of the two sources produced the amount.
 */
export function bannerPriceSnapshot({
  quote = {},
  override = 0,
  source = BANNER_PRICE_SOURCES.LIST,
  at = new Date().toISOString(),
} = {}) {
  const base = normalizePrice(quote.basePrice)
  const manual = normalizePrice(override)
  const isManual = source === BANNER_PRICE_SOURCES.MANUAL && manual > 0
  const final = isManual ? manual : normalizePrice(quote.finalPrice)
  const discount = isManual ? Math.max(0, base - manual) : normalizePrice(quote.discountAmount)

  return {
    ...buildAdPriceSnapshot({
      kind: 'banner',
      serviceKey: BANNER_PRICE_SERVICE,
      planId: quote.planId,
      days: quote.termDays,
      quote: { ...quote, discountAmount: discount, finalPrice: final },
      at,
    }),
    termDays: normalizeDays(quote.termDays),
    windowDays: normalizeDays(quote.requestedDays),
    discountPercent: percentOf(base, discount),
    source: isManual ? BANNER_PRICE_SOURCES.MANUAL : BANNER_PRICE_SOURCES.LIST,
    override: isManual ? manual : 0,
  }
}

// ---------------------------------------------------------------------------
// Writing the price onto a row
// ---------------------------------------------------------------------------

/**
 * The banner as it is stored, with its price settled from the price list.
 *
 * Called on every save — create and edit alike — so a banner can never carry a
 * price the price list no longer explains, and the history of the change is
 * written by the ordinary compare (src/lib/bannerSchedule.js).
 *
 * `override` is the owner's own amount (the form's «індивідуальна вартість»).
 * It wins over the tariff only when it is a real positive amount that differs
 * from the calculated one — typing the same figure twice is not an override, so
 * the banner keeps following the price list.
 *
 * `termDays` may be passed explicitly (a form that sells a package); otherwise
 * the period is read off the two dates, which is what the form has.
 */
export function applyBannerPricing(row = {}, { db = {}, now = Date.now(), override = null, terms = null } = {}) {
  const record = row || {}
  const windowDays =
    termDaysForWindow({ startsAt: record.startsAt, endsAt: record.endsAt }, now) ||
    normalizeDays(record.termDays)
  const quote = quoteBannerPrice({ db, termDays: windowDays, now, terms })

  const manual = normalizePrice(override)
  const useManual = manual > 0 && manual !== quote.finalPrice
  const base = quote.basePrice
  const discount = useManual ? Math.max(0, base - manual) : quote.discountAmount
  const final = useManual ? manual : quote.finalPrice
  const source = useManual ? BANNER_PRICE_SOURCES.MANUAL : BANNER_PRICE_SOURCES.LIST
  const at = new Date(now).toISOString()

  return {
    ...record,
    // The owner's period, as days — what the panel prints and the history logs.
    termDays: windowDays,
    // The length that pays for it (0 when nothing on sale covers the period).
    priceTermDays: quote.termDays,
    priceBase: base,
    discountAmount: discount,
    discountPercent: percentOf(base, discount),
    priceFinal: final,
    // The column the table, the order and the older screens already read.
    price: final,
    currency: quote.currency,
    priceSource: source,
    priceOverride: useManual ? manual : 0,
    promotionId: useManual ? '' : quote.promotionId,
    promotionTitle: useManual ? '' : quote.promotionTitle,
    priceAppliedAt: at,
    priceSnapshot: bannerPriceSnapshot({ quote, override: useManual ? manual : 0, source, at }),
  }
}

// ---------------------------------------------------------------------------
// Reading the price back off a row
// ---------------------------------------------------------------------------

/**
 * The price of a stored banner, as every screen prints it.
 *
 * Rows written before the price list was wired in carry nothing but `price`:
 * they are read as an individual amount (`source: 'manual'`, `base: 0`), which
 * is the truth about them — nobody derived that number from a tariff.
 */
export function bannerPricingOf(row = {}) {
  const record = row || {}
  const snapshot =
    record.priceSnapshot && typeof record.priceSnapshot === 'object' ? record.priceSnapshot : null

  const hasStoredBase = record.priceBase != null && record.priceBase !== ''
  const base = normalizePrice(hasStoredBase ? record.priceBase : snapshot?.basePrice)
  const discount = normalizePrice(
    record.discountAmount != null ? record.discountAmount : snapshot?.discountAmount
  )
  const storedFinal = normalizePrice(
    record.priceFinal != null ? record.priceFinal : snapshot?.finalPrice ?? record.price
  )
  const final = storedFinal || normalizePrice(record.price)
  const known = Boolean(
    record.priceAppliedAt || snapshot || hasStoredBase || record.priceFinal != null
  )

  const override = normalizePrice(record.priceOverride)
  const source =
    record.priceSource === BANNER_PRICE_SOURCES.MANUAL || record.priceSource === BANNER_PRICE_SOURCES.LIST
      ? record.priceSource
      : !known || override > 0
        ? BANNER_PRICE_SOURCES.MANUAL
        : BANNER_PRICE_SOURCES.LIST

  const termDays = normalizeDays(record.termDays ?? snapshot?.windowDays)
  const billedDays = normalizeDays(record.priceTermDays ?? snapshot?.termDays ?? termDays)

  const view = {
    known,
    source,
    sourceLabel: BANNER_PRICE_SOURCE_LABELS[source] || '',
    currency: text(record.currency) || PRICING_CURRENCY,
    termDays,
    termLabel: termDays ? dayLabel(termDays) : '',
    billedDays,
    billedLabel: billedDays ? dayLabel(billedDays) : '',
    base,
    baseLabel: priceLabel(base),
    discount,
    discountLabel: priceLabel(discount),
    discountPercent: percentOf(base, discount),
    final,
    finalLabel: priceLabel(final),
    hasDiscount: discount > 0,
    promotionId: text(record.promotionId || snapshot?.promotionId),
    promotionTitle: text(record.promotionTitle || snapshot?.promotionTitle),
    override,
    overrideLabel: override ? priceLabel(override) : '',
    hasOverride: override > 0,
    appliedAt: text(record.priceAppliedAt || snapshot?.appliedAt),
    snapshot,
  }

  return { ...view, line: bannerPricingLine(view) }
}

/**
 * One line about the money: «7 днів · 900 ₴» · «7 днів · 1 200 ₴ → 960 ₴».
 *
 * Short on purpose — it sits in a table cell and under a field, never in a
 * paragraph.
 */
export function bannerPricingLine(pricing = {}) {
  const record = pricing || {}
  const term = text(record.termLabel)
  const final = text(record.finalLabel)
  if (!final) return term || '—'
  if (record.hasDiscount && record.baseLabel && record.base !== record.final) {
    return [term, `${record.baseLabel} → ${final}`].filter(Boolean).join(' · ')
  }
  return [term, final].filter(Boolean).join(' · ')
}

/**
 * What the price list says a banner SHOULD cost right now — printed beside a
 * stored price so the owner can see the tariff has moved since the last save.
 *
 * Returns `null` when the row has no period to price (nothing to compare).
 */
export function bannerCurrentQuote(row = {}, { db = {}, now = Date.now() } = {}) {
  const record = row || {}
  const billing = normalizeDays(record.priceTermDays ?? record?.pricing?.billedDays)
  const days = billing || termDaysForWindow(record, now)
  if (!days) return null
  return quoteBannerPrice({ db, termDays: days, now })
}

export default bannerPricingOf
