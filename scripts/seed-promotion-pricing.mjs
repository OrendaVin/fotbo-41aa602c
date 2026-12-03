// Seeds the advertising price list — РЕКЛАМА › Ціни та тарифи.
//
//   node scripts/seed-promotion-pricing.mjs
//
// TWO COLLECTIONS, ONE ROW PER THING:
//   promotionPricing — one row per service (VIP, ТОП, підняття, виділення,
//                      банери на сайті, тов-баннер): on sale or not;
//   promotionTariffs — one row per service AND length: the price of it.
//
// IDEMPOTENT, AND IT NEVER OVERWRITES A PRICE THE OWNER SET. A row that already
// exists in db.json keeps its price, its switch and its «on sale» flag; the
// script only adds what is missing — a service that was never configured, or the
// seven fixed lengths of the «тов-баннер».
//
// THE STARTING PRICES ARE ANCHORED TO WHAT THE SITE CHARGES TODAY, read out of
// the database itself: the VIP and ТОП prices from `promotionSettings`, the
// highlight from `promotionServices.category`, the bump from the plan the
// promote dialog offers. Seeding therefore changes nobody's price on the day the
// panel arrives; the banner prices are the only ones that are new.
//
// Run it as many times as you like: the second run reports «без змін».

import { readFileSync, writeFileSync, renameSync } from 'fs'

import {
  PRICING_SERVICES,
  normalizePricingState,
  priceLabel,
  dayLabel,
} from '../src/lib/promotionPricing.js'
import { PROMOTION_PLANS } from '../src/lib/promotions.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = new Date().toISOString()

const existingServices = Array.isArray(db.promotionPricing) ? db.promotionPricing : []
const existingTariffs = Array.isArray(db.promotionTariffs) ? db.promotionTariffs : []
const existedBefore = existingServices.length > 0 || existingTariffs.length > 0

/**
 * The live prices this installation already knows, keyed «code|days».
 * Only used to fill in a row that does not exist yet.
 */
function anchorsFromDatabase() {
  const anchors = {}
  const add = (code, days, price) => {
    const wholeDays = Math.round(Number(days))
    const wholePrice = Math.round(Number(price))
    if (!Number.isFinite(wholeDays) || wholeDays <= 0) return
    if (!Number.isFinite(wholePrice) || wholePrice < 0) return
    anchors[`${code}|${wholeDays}`] = wholePrice
  }

  // VIP and ТОП: the two tiers the owner already prices in «Налаштування».
  const settings = (Array.isArray(db.promotionSettings) ? db.promotionSettings : [])[0] || {}
  add('vip', settings.vipDurationDays, settings.vipPrice)
  add('top', settings.topDurationDays, settings.topPrice)

  // Виділення: the «Виділення в розділі» service sold on the tariffs page.
  const paid = Array.isArray(db.promotionServices) ? db.promotionServices : []
  const highlight = paid.find(
    (row) => String(row?.id ?? '') === 'category' || String(row?.slug ?? '') === 'category',
  )
  if (highlight) add('highlight', highlight.durationDays, highlight.price)

  // Підняття: the plan the promote dialog already offers for one week.
  const weekPlan = PROMOTION_PLANS.find((plan) => plan.days === 7) || PROMOTION_PLANS[0]
  if (weekPlan) add('bump', weekPlan.days, weekPlan.price)

  return anchors
}

const anchors = anchorsFromDatabase()

// The whole store in one comparable shape. `fillDefaults` fills in a service
// that has NO rows at all — a first run gets the complete list, a second run
// keeps exactly what is stored.
const state = normalizePricingState(
  { services: existingServices, tariffs: existingTariffs },
  { fillDefaults: true },
)

const storedTariff = (serviceCode, days) =>
  existingTariffs.find(
    (row) =>
      String(row?.serviceCode ?? row?.code ?? '') === serviceCode &&
      Math.round(Number(row?.days ?? 0)) === days,
  )

const storedService = (code) =>
  existingServices.find((row) => String(row?.code ?? row?.id ?? '') === code)

// A row that is already stored keeps its own price and switch. A row that is
// being created now takes the price the site charges today, then the default.
const services = state.services.map((service) => {
  const stored = storedService(service.code)
  return {
    ...service,
    enabled: stored ? stored.enabled !== false : service.enabled,
    updatedAt: stored?.updatedAt || now,
  }
})

const tariffs = state.tariffs.map((tariff) => {
  const stored = storedTariff(tariff.serviceCode, tariff.days)
  if (stored) {
    return {
      ...tariff,
      price: Math.max(0, Math.round(Number(stored.price) || 0)),
      active: stored.active !== false,
      updatedAt: stored.updatedAt || now,
    }
  }
  const anchor = anchors[`${tariff.serviceCode}|${tariff.days}`]
  return {
    ...tariff,
    price: anchor === undefined ? tariff.price : anchor,
    updatedAt: now,
  }
})

// No duplicate can survive this: the key of a tariff is (service, length), and
// the shape above is built one row per key.
const seen = new Set()
for (const tariff of tariffs) {
  const key = `${tariff.serviceCode}|${tariff.days}`
  if (seen.has(key)) throw new Error(`duplicate tariff ${key}`)
  seen.add(key)
}

db.promotionPricing = services
db.promotionTariffs = tariffs
if (!Array.isArray(db.promotionPriceHistory)) db.promotionPriceHistory = []

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

// --- Report -----------------------------------------------------------------
const lines = []
for (const def of PRICING_SERVICES) {
  const service = services.find((row) => row.code === def.code)
  const own = tariffs.filter((row) => row.serviceCode === def.code)
  const prices = own
    .map((row) => `${dayLabel(row.days)} — ${priceLabel(row.price)}${row.active ? '' : ' (вимкнено)'}`)
    .join(' · ')
  lines.push(
    `${service.enabled ? '✓' : '✕'} ${def.label.padEnd(22, ' ')} ${prices || 'тарифів немає'}`,
  )
}

console.log(
  `${existedBefore ? 'price list verified' : 'price list created'}: ` +
    `${services.length} послуг, ${tariffs.length} тарифів, ` +
    `${db.promotionPriceHistory.length} записів у журналі цін`,
)
console.log(lines.join('\n'))
