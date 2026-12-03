// Advertising campaigns — the discount engine behind РЕКЛАМА › Акції та знижки.
//
// SIX SERVICES, INDEPENDENT CAMPAIGNS. A campaign belongs to exactly ONE
// advertising service (VIP, ТОП, a bump, a highlight, the site banners, the
// «тов-баннер») and to chosen terms of that service. A discount on VIP
// therefore cannot move the price of ТОП or of a banner, because a campaign is
// only ever asked about its own service.
//
// ONE DISCOUNT PER PURCHASE, NEVER TWO. Two campaigns may cover the same term —
// a spring and a weekend one — and the buyer gets the BETTER of them, not the
// sum. That is decided here, once, so the price shown to the buyer and the price
// charged by the server cannot disagree.
//
// TIME IS KYIV TIME. A campaign starts and ends at a moment the owner typed in
// Europe/Kyiv («26.11.2026, 09:00»), and the moment is stored as an absolute
// instant. The helpers below convert between the two, so a campaign crossing a
// clock change lasts exactly as long as the owner meant it to, and every label
// on the site prints Kyiv time.
//
// THE PRICE LIST IS NOT TOUCHED. The base price always comes from
// РЕКЛАМА › Ціни та тарифи; a campaign is a layer over it. When the campaign
// ends — by its own end date or by the owner ending it early — the base price is
// what remains, so no price has to be «rolled back» anywhere.
//
// This module is PURE: no fetch, no db, no React. `server-ad-promotions.js`
// validates and stores, the panel edits, the buyer's screens read, and the
// checkout charges through the functions below.

import {
  PRICING_MAX_DAYS,
  PRICING_SERVICE_CODES,
  dayLabel,
  normalizeDays,
  priceLabel as priceLabelOf,
  pricingServiceDef,
  tariffId,
} from './promotionPricing.js'

/** Everything about a campaign is read in Ukrainian time. */
export const AD_PROMOTION_TIMEZONE = 'Europe/Kyiv'

/** The collections this feature owns. Nothing else in db.json is written. */
export const AD_PROMOTION_COLLECTIONS = {
  promotions: 'adPromotions',
  events: 'adPromotionEvents',
  snapshots: 'adOrderPriceSnapshots',
}

/** How many events / snapshots the store keeps. Enough for an honest history. */
export const AD_PROMOTION_EVENT_LIMIT = 1000
export const AD_PRICE_SNAPSHOT_LIMIT = 5000

/** A discount is a percentage or a sum of hryvnias — nothing else. */
export const AD_DISCOUNT_TYPES = {
  percent: 'Відсоток',
  fixed: 'Фіксована сума',
}

/** The four states a campaign can be in, and how each one reads. */
export const AD_PROMOTION_STATUS = {
  scheduled: 'Запланована',
  active: 'Діє',
  paused: 'Вимкнена',
  ended: 'Завершена',
}

/** What the panel records in the campaign's journal. */
export const AD_PROMOTION_EVENT_LABELS = {
  created: 'Створено',
  updated: 'Змінено',
  paused: 'Вимкнено',
  resumed: 'Увімкнено',
  ended_early: 'Завершено достроково',
  extended: 'Продовжено',
}

/** The limits a campaign must respect. Same order of magnitude as the price list. */
export const AD_PROMOTION_MIN_PERCENT = 1
export const AD_PROMOTION_MAX_PERCENT = 100
export const AD_PROMOTION_MAX_FIXED = 100000

const clean = (value) => String(value ?? '').trim()

// ---------------------------------------------------------------------------
// Kyiv time
// ---------------------------------------------------------------------------

const kyivFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: AD_PROMOTION_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

/** The wall clock of Kyiv at one instant: { year, month, day, hour, minute, second }. */
export function kyivParts(value = Date.now()) {
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  const out = {}
  for (const part of kyivFormatter.formatToParts(date)) {
    if (part.type !== 'literal') out[part.type] = Number(part.value)
  }
  if (out.hour === 24) out.hour = 0
  return out
}

/**
 * How far Kyiv is from UTC at one instant, in milliseconds.
 *
 * Read from the platform's time-zone data rather than hardcoded, so the two
 * clock changes a year are handled by the runtime and not by a guess.
 */
function kyivOffsetMs(value = Date.now()) {
  const parts = kyivParts(value)
  if (!parts) return 0
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  )
  const date = value instanceof Date ? value : new Date(value)
  return asUtc - (date.getTime() - date.getMilliseconds())
}

/**
 * A moment typed in Kyiv («2026-11-26T09:00») → the absolute instant (ISO).
 *
 * Returns '' when the value is not a moment at all, so a half-filled form can
 * never store a campaign that starts «somewhere».
 */
export function kyivLocalToIso(local) {
  const raw = clean(local)
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(raw)
  if (!match) return ''
  const [, year, month, day, hour, minute, second = '0'] = match
  const asUtc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  )
  if (!Number.isFinite(asUtc)) return ''
  // Two passes: the offset of the guessed instant may differ from the offset of
  // the real one around a clock change, so the second pass corrects it.
  let instant = asUtc - kyivOffsetMs(new Date(asUtc))
  instant = asUtc - kyivOffsetMs(new Date(instant))
  const date = new Date(instant)
  return Number.isFinite(date.getTime()) ? date.toISOString() : ''
}

/**
 * Any moment the owner (or an old row) may send → an ISO instant.
 *
 * Accepts an absolute stamp (`…Z`, `+02:00`) as it is, and reads a bare
 * «2026-11-26T09:00» as Kyiv time — the way the panel's date field types it.
 */
export function toIsoMoment(value) {
  const raw = clean(value)
  if (!raw) return ''
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(raw)) return kyivLocalToIso(raw)
  const date = new Date(raw)
  return Number.isFinite(date.getTime()) ? date.toISOString() : ''
}

/** An instant → the value a `datetime-local` field shows, in Kyiv time. */
export function isoToKyivLocal(value) {
  const parts = kyivParts(value)
  if (!parts) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`
}

const KYIV_MONTHS = [
  'січ.',
  'лют.',
  'бер.',
  'квіт.',
  'трав.',
  'черв.',
  'лип.',
  'серп.',
  'вер.',
  'жовт.',
  'лист.',
  'груд.',
]

/** «26 лист. 2026, 09:00» — one moment as every screen prints it (Kyiv). */
export function formatKyivDateTime(value) {
  const parts = kyivParts(value)
  if (!parts) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${parts.day} ${KYIV_MONTHS[parts.month - 1]} ${parts.year}, ${pad(parts.hour)}:${pad(parts.minute)}`
}

/** «26.11.2026, 09:00» — the same moment, in the short form tables use. */
export function formatKyivStamp(value) {
  const parts = kyivParts(value)
  if (!parts) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(parts.day)}.${pad(parts.month)}.${parts.year}, ${pad(parts.hour)}:${pad(parts.minute)}`
}

/** «до 26 лист. 2026, 23:59» — how the buyer is told when the deal runs out. */
export const promoEndsLabel = (value) => {
  const label = formatKyivDateTime(value)
  return label ? `до ${label}` : ''
}

// ---------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------

const uniqueStrings = (values) => {
  const seen = new Set()
  const out = []
  for (const value of Array.isArray(values) ? values : []) {
    const text = clean(value)
    if (!text || seen.has(text)) continue
    seen.add(text)
    out.push(text)
  }
  return out
}

const uniqueDays = (values) => {
  const seen = new Set()
  const out = []
  for (const value of Array.isArray(values) ? values : []) {
    const days = normalizeDays(value)
    if (!days || seen.has(days)) continue
    seen.add(days)
    out.push(days)
  }
  return out.sort((a, b) => a - b)
}

/**
 * One stored campaign → the shape every screen can trust, or `null` when it is
 * not a campaign at all (an unknown service, a discount of zero, no window).
 *
 * A campaign that lost its service is dropped rather than guessed: selling a
 * «discount on something» is worse than showing the owner a missing row.
 */
export function normalizeAdPromotion(row = {}) {
  const serviceKey = clean(row.serviceKey ?? row.service ?? row.code)
  const def = pricingServiceDef(serviceKey)
  if (!def) return null

  const discountType = row.discountType === 'fixed' ? 'fixed' : 'percent'
  const rawValue = Math.round(Number(row.discountValue ?? row.discount ?? 0))
  if (!Number.isFinite(rawValue) || rawValue <= 0) return null
  const ceiling =
    discountType === 'percent' ? AD_PROMOTION_MAX_PERCENT : AD_PROMOTION_MAX_FIXED
  const discountValue = Math.min(ceiling, rawValue)

  const startsAt = toIsoMoment(row.startsAt ?? row.startAt ?? row.from)
  const endsAt = toIsoMoment(row.endsAt ?? row.endAt ?? row.to)
  if (!startsAt || !endsAt) return null
  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) return null

  // The scope: chosen terms of THIS service. An empty list means «every term of
  // the service», which is what an owner expects when he ticks nothing.
  const planIds = uniqueStrings(row.planIds).filter((id) => {
    const [code, days] = String(id).split('-')
    return code === def.code && normalizeDays(days) > 0
  })
  const days = uniqueDays(
    Array.isArray(row.days) && row.days.length
      ? row.days
      : planIds.map((id) => Number(String(id).split('-').pop())),
  )

  const status = ['scheduled', 'active', 'paused', 'ended'].includes(row.status)
    ? row.status
    : 'scheduled'

  return {
    id: clean(row.id),
    serviceKey: def.code,
    serviceLabel: def.label,
    serviceShortLabel: def.shortLabel,
    title: clean(row.title) || `${def.label}: акція`,
    discountType,
    discountValue,
    planIds,
    days,
    startsAt,
    endsAt,
    timezone: AD_PROMOTION_TIMEZONE,
    status,
    endedEarly: row.endedEarly === true,
    endedAt: toIsoMoment(row.endedAt) || '',
    note: clean(row.note),
    createdBy: clean(row.createdBy) || 'admin',
    createdAt: toIsoMoment(row.createdAt) || '',
    updatedAt: toIsoMoment(row.updatedAt) || '',
  }
}

/** A stored list → unique campaigns, newest first. A row that does not parse is dropped. */
export function normalizeAdPromotions(rows) {
  const byId = new Map()
  for (const row of Array.isArray(rows) ? rows : []) {
    const promotion = normalizeAdPromotion(row)
    if (!promotion) continue
    // An empty id (a hand-written row) gets a stable one so it can still be edited.
    if (!promotion.id) promotion.id = `${promotion.serviceKey}-${promotion.startsAt}`
    byId.set(promotion.id, promotion)
  }
  return [...byId.values()].sort(
    (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || a.id.localeCompare(b.id),
  )
}

// ---------------------------------------------------------------------------
// State of one campaign
// ---------------------------------------------------------------------------

/**
 * Where a campaign stands RIGHT NOW — computed from its window, never read from
 * a stored flag alone. `paused` and `ended` are the owner's decisions and win
 * over the clock; everything else follows the clock, so an expired deal stops
 * applying by itself and the base price returns with no cron job anywhere.
 */
export function liveAdStatus(promotion, now = Date.now()) {
  if (!promotion) return 'ended'
  if (promotion.status === 'paused') return 'paused'
  if (promotion.status === 'ended') return 'ended'
  const at = now instanceof Date ? now.getTime() : Number(now) || Date.now()
  const start = new Date(promotion.startsAt).getTime()
  const end = new Date(promotion.endsAt).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 'ended'
  if (at < start) return 'scheduled'
  if (at > end) return 'ended'
  return 'active'
}

export const isAdPromotionLive = (promotion, now = Date.now()) =>
  liveAdStatus(promotion, now) === 'active'

/** The status a campaign should be stored with when the owner just saved it. */
export function storedStatusFor(promotion, now = Date.now()) {
  if (promotion.status === 'paused' || promotion.status === 'ended') return promotion.status
  const at = now instanceof Date ? now.getTime() : Number(now) || Date.now()
  const end = new Date(promotion.endsAt).getTime()
  if (Number.isFinite(end) && at > end) return 'ended'
  return at < new Date(promotion.startsAt).getTime() ? 'scheduled' : 'active'
}

// ---------------------------------------------------------------------------
// Scope and amount
// ---------------------------------------------------------------------------

/**
 * Does this campaign cover this purchase?
 *
 * The service must match exactly. `planIds` and `days` are both lists the owner
 * may leave empty («all terms»); when both name something, the purchase has to
 * satisfy both, so a campaign «VIP, 7 and 14 днів» can never discount 30.
 */
export function promotionCovers(promotion, { serviceKey, planId = '', days = 0 } = {}) {
  if (!promotion) return false
  if (promotion.serviceKey !== clean(serviceKey)) return false

  const wantedDays = normalizeDays(days)
  const plans = promotion.planIds || []
  if (plans.length) {
    const id = clean(planId)
    if (id) {
      if (!plans.includes(id)) return false
    } else {
      const planDays = plans
        .map((plan) => normalizeDays(String(plan).split('-').pop()))
        .filter(Boolean)
      if (wantedDays && !planDays.includes(wantedDays)) return false
    }
  }

  const scopeDays = promotion.days || []
  if (scopeDays.length && wantedDays && !scopeDays.includes(wantedDays)) return false

  return true
}

/**
 * What one campaign takes off one price, in whole hryvnias.
 *
 * Never more than the price itself: a «300 ₴ off» campaign on a 149 ₴ row makes
 * that row free instead of negative — and a negative price is money the shop
 * would owe the buyer.
 */
export function discountFor(basePrice, promotion) {
  const base = Math.max(0, Math.round(Number(basePrice) || 0))
  if (!promotion || base <= 0) return 0
  const value = Math.max(0, Number(promotion.discountValue) || 0)
  if (value <= 0) return 0
  if (promotion.discountType === 'fixed') return Math.min(base, Math.round(value))
  const percent = Math.min(AD_PROMOTION_MAX_PERCENT, value)
  return Math.min(base, Math.round((base * percent) / 100))
}

/** The campaign as the buyer's screens may see it — no internal fields. */
export function publicAdPromotion(promotion, now = Date.now()) {
  if (!promotion) return null
  const status = liveAdStatus(promotion, now)
  return {
    id: promotion.id,
    serviceKey: promotion.serviceKey,
    serviceLabel: promotion.serviceLabel,
    serviceShortLabel: promotion.serviceShortLabel,
    title: promotion.title,
    discountType: promotion.discountType,
    discountValue: promotion.discountValue,
    planIds: promotion.planIds,
    days: promotion.days,
    startsAt: promotion.startsAt,
    endsAt: promotion.endsAt,
    endLabel: formatKyivDateTime(promotion.endsAt),
    status,
    statusLabel: AD_PROMOTION_STATUS[status] || '',
  }
}

/** «−20 %» or «−50 ₴» — the campaign as a badge. */
export function discountBadge(promotion) {
  if (!promotion) return ''
  return promotion.discountType === 'fixed'
    ? `−${Math.round(promotion.discountValue).toLocaleString('uk-UA')} ₴`
    : `−${Math.round(promotion.discountValue)} %`
}

// ---------------------------------------------------------------------------
// The price of one purchase
// ---------------------------------------------------------------------------

/**
 * What a purchase costs right now: the price list's price, the ONE best campaign
 * that covers it, and the difference.
 *
 * Returns the same keys whether or not a campaign applies, so a checkout, a
 * dialog and the panel's preview all read one object and can never show a
 * different amount from the one that is charged.
 *
 * @param {object} input
 * @param {number} input.basePrice  the price from РЕКЛАМА › Ціни та тарифи
 * @param {string} input.serviceKey vip | top | bump | highlight | site_banner | tv_banner
 * @param {string} [input.planId]   `vip-7` — one term of that service
 * @param {number} [input.days]     the same term, in days
 * @param {Array}  [input.promotions] every stored campaign
 * @param {number} [input.now]      the moment to price at
 */
export function resolveAdPrice({
  basePrice = 0,
  serviceKey = '',
  planId = '',
  days = 0,
  promotions = [],
  now = Date.now(),
} = {}) {
  const base = Math.max(0, Math.round(Number(basePrice) || 0))
  const wantedDays = normalizeDays(days)
  const id = clean(planId) || (serviceKey && wantedDays ? tariffId(serviceKey, wantedDays) : '')

  const candidates = []
  for (const promotion of Array.isArray(promotions) ? promotions : []) {
    if (!promotion) continue
    if (liveAdStatus(promotion, now) !== 'active') continue
    if (!promotionCovers(promotion, { serviceKey, planId: id, days: wantedDays })) continue
    const discount = discountFor(base, promotion)
    if (discount <= 0) continue
    candidates.push({ promotion, discount })
  }

  // ONE discount: the biggest saves the buyer the most; on a tie the campaign
  // that ends sooner goes first (it is the one that would otherwise be missed),
  // and the id keeps the answer stable between two requests.
  candidates.sort(
    (a, b) =>
      b.discount - a.discount ||
      new Date(a.promotion.endsAt).getTime() - new Date(b.promotion.endsAt).getTime() ||
      String(a.promotion.id).localeCompare(String(b.promotion.id)),
  )

  const best = candidates[0] || null
  const discountAmount = best ? best.discount : 0
  const finalPrice = Math.max(0, base - discountAmount)

  return {
    serviceKey: clean(serviceKey),
    planId: id,
    days: wantedDays,
    basePrice: base,
    basePriceLabel: priceLabelOf(base),
    finalPrice,
    finalPriceLabel: priceLabelOf(finalPrice),
    discountAmount,
    discountLabel: priceLabelOf(discountAmount),
    hasDiscount: discountAmount > 0,
    promotionId: best?.promotion.id || '',
    promotionTitle: best?.promotion.title || '',
    promotion: best ? publicAdPromotion(best.promotion, now) : null,
    discountType: best?.promotion.discountType || '',
    discountValue: best?.promotion.discountValue || 0,
    badge: best ? discountBadge(best.promotion) : '',
    endsAt: best?.promotion.endsAt || '',
    endsAtLabel: best ? formatKyivDateTime(best.promotion.endsAt) : '',
    endsLabel: best ? promoEndsLabel(best.promotion.endsAt) : '',
  }
}

/**
 * Every term of one service with its live price — what the buyer's screens list.
 *
 * `tariffs` are the rows of the price list (`{ days, price, active }`), so this
 * adds nothing that is not for sale and invents no length.
 */
export function serviceOffers({ serviceKey, tariffs = [], promotions = [], now = Date.now() } = {}) {
  const def = pricingServiceDef(serviceKey)
  if (!def) return { serviceKey: '', tariffs: [], bestPromotion: null }
  const rows = []
  for (const tariff of Array.isArray(tariffs) ? tariffs : []) {
    const days = normalizeDays(tariff?.days)
    if (!days || tariff?.active === false) continue
    const price = Math.max(0, Math.round(Number(tariff.price) || 0))
    const quote = resolveAdPrice({
      basePrice: price,
      serviceKey: def.code,
      days,
      promotions,
      now,
    })
    rows.push({
      planId: tariffId(def.code, days),
      days,
      durationLabel: dayLabel(days),
      ...quote,
    })
  }
  rows.sort((a, b) => a.days - b.days)

  const live = (Array.isArray(promotions) ? promotions : [])
    .filter((promotion) => liveAdStatus(promotion, now) === 'active')
    .filter((promotion) => promotion.serviceKey === def.code)

  return {
    serviceKey: def.code,
    label: def.label,
    shortLabel: def.shortLabel,
    tariffs: rows,
    bestPromotion: live[0] ? publicAdPromotion(live[0], now) : null,
    liveCount: live.length,
  }
}

// ---------------------------------------------------------------------------
// The price actually applied — kept with the order
// ---------------------------------------------------------------------------

/**
 * The line that goes into the order: what was charged, from which price list
 * row, under which campaign, and when.
 *
 * It is a COPY, not a reference: the owner may change a price or end a campaign
 * tomorrow, and the order must still say what the buyer actually paid.
 */
export function buildAdPriceSnapshot({
  orderId = '',
  kind = '',
  serviceKey = '',
  planId = '',
  days = 0,
  quote,
  at = new Date().toISOString(),
} = {}) {
  const source = quote || {}
  return {
    orderId: clean(orderId),
    kind: clean(kind),
    serviceKey: clean(serviceKey || source.serviceKey),
    planId: clean(planId || source.planId),
    days: normalizeDays(days || source.days),
    currency: 'UAH',
    basePrice: Math.max(0, Math.round(Number(source.basePrice) || 0)),
    discountAmount: Math.max(0, Math.round(Number(source.discountAmount) || 0)),
    finalPrice: Math.max(0, Math.round(Number(source.finalPrice) || 0)),
    promotionId: clean(source.promotionId),
    promotionTitle: clean(source.promotionTitle),
    discountType: clean(source.discountType),
    discountValue: Number(source.discountValue) || 0,
    appliedAt: at,
  }
}

/** «VIP, 7 днів: 149 → 119 ₴ (−30 ₴)» — one snapshot as a line of history. */
export function snapshotLine(snapshot) {
  if (!snapshot) return ''
  const def = pricingServiceDef(snapshot.serviceKey)
  const name = def?.shortLabel || snapshot.serviceKey || 'Послуга'
  const term = snapshot.days ? `, ${dayLabel(snapshot.days)}` : ''
  const head = `${name}${term}: ${priceLabelOf(snapshot.basePrice)}`
  if (!snapshot.discountAmount) return `${head} (без акції)`
  return `${head} → ${priceLabelOf(snapshot.finalPrice)} (−${priceLabelOf(snapshot.discountAmount)})`
}

// ---------------------------------------------------------------------------
// Validation — what the panel may save
// ---------------------------------------------------------------------------

/**
 * Check one campaign before it is stored. Returns `{ ok: true, promotion }` or
 * `{ ok: false, error }` with a sentence the owner can act on.
 *
 * `tariffs` is the price list (optional): when given, every chosen term must
 * actually exist for that service, so a campaign can never point at a term
 * nobody sells.
 */
export function validateAdPromotionInput(input = {}, { tariffs = null } = {}) {
  const def = pricingServiceDef(input.serviceKey)
  if (!def) return { ok: false, error: 'Оберіть рекламну послугу' }

  const title = clean(input.title)
  if (title.length < 3) return { ok: false, error: 'Вкажіть назву акції (мінімум 3 символи)' }
  if (title.length > 90) return { ok: false, error: 'Назва акції задовга — до 90 символів' }

  const discountType = input.discountType === 'fixed' ? 'fixed' : 'percent'
  const discountValue = Math.round(Number(input.discountValue))
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return {
      ok: false,
      error:
        discountType === 'percent'
          ? 'Вкажіть відсоток знижки (від 1 до 100)'
          : 'Вкажіть суму знижки в гривнях',
    }
  }
  if (discountType === 'percent' && discountValue > AD_PROMOTION_MAX_PERCENT) {
    return { ok: false, error: 'Відсоток знижки не може бути більшим за 100' }
  }
  if (discountType === 'fixed' && discountValue > AD_PROMOTION_MAX_FIXED) {
    return { ok: false, error: `Сума знижки завелика — максимум ${AD_PROMOTION_MAX_FIXED} ₴` }
  }

  const startsAt = toIsoMoment(input.startsAt)
  if (!startsAt) return { ok: false, error: 'Вкажіть дату й час початку акції' }
  const endsAt = toIsoMoment(input.endsAt)
  if (!endsAt) return { ok: false, error: 'Вкажіть дату й час завершення акції' }
  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    return { ok: false, error: 'Завершення акції має бути пізніше за її початок' }
  }

  const planIds = uniqueStrings(input.planIds).filter((id) => {
    const [code, days] = String(id).split('-')
    return code === def.code && normalizeDays(days) > 0 && normalizeDays(days) <= PRICING_MAX_DAYS
  })
  if (uniqueStrings(input.planIds).length !== planIds.length) {
    return {
      ok: false,
      error: `Усі строки акції мають належати послузі «${def.label}»`,
    }
  }

  if (Array.isArray(tariffs) && planIds.length) {
    const known = new Set(
      tariffs
        .filter((row) => row.serviceCode === def.code)
        .map((row) => tariffId(def.code, row.days)),
    )
    const unknown = planIds.filter((id) => !known.has(id))
    if (unknown.length) {
      return {
        ok: false,
        error: `Цих строків немає в прайсі «${def.shortLabel}»: ${unknown
          .map((id) => dayLabel(String(id).split('-').pop()))
          .join(', ')}`,
      }
    }
  }

  const days = uniqueDays(planIds.map((id) => Number(String(id).split('-').pop())))

  return {
    ok: true,
    promotion: {
      serviceKey: def.code,
      title,
      discountType,
      discountValue,
      planIds,
      days,
      startsAt,
      endsAt,
      timezone: AD_PROMOTION_TIMEZONE,
      note: clean(input.note).slice(0, 300),
    },
  }
}

/** One line for the owner's journal: which service, what discount, which window. */
export function adPromotionAuditLine(promotion) {
  if (!promotion) return ''
  const def = pricingServiceDef(promotion.serviceKey)
  const scope = (promotion.days || []).length
    ? (promotion.days || []).map((days) => dayLabel(days)).join(', ')
    : 'усі строки'
  return `${def?.label || promotion.serviceKey} · ${discountBadge(promotion)} · ${scope} · ${formatKyivStamp(
    promotion.startsAt,
  )} – ${formatKyivStamp(promotion.endsAt)}`
}

/** The campaign as a table row: status, period and the discount it gives. */
export function adPromotionSummary(promotion, now = Date.now()) {
  const status = liveAdStatus(promotion, now)
  return {
    ...promotion,
    status,
    statusLabel: AD_PROMOTION_STATUS[status] || '',
    badge: discountBadge(promotion),
    periodLabel: `${formatKyivStamp(promotion.startsAt)} – ${formatKyivStamp(promotion.endsAt)}`,
    endsLabel: promoEndsLabel(promotion.endsAt),
    scopeLabel: (promotion.days || []).length
      ? promotion.days.map((days) => dayLabel(days)).join(', ')
      : 'усі строки',
  }
}

/** The service codes a campaign may be created for, in the panel's order. */
export const AD_PROMOTION_SERVICES = PRICING_SERVICE_CODES
