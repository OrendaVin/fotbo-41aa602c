// ── РЕКЛАМА › Статистика реклами: the numbers behind the six services ──────
//
// The owner asks five questions and this module answers them from the rows the
// site ALREADY has — no new collection, no counter to keep in sync, nothing
// written anywhere:
//
//   «скільки реклама принесла?»        `summary.revenue` — money that arrived;
//   «скільки замовлень оплачено?»      `summary.paidOrders`;
//   «що показується зараз?»            `summary.activePlacements` and `live`;
//   «що чекає на оплату?»              `summary.pendingOrders`;
//   «що вже завершилось?»              `summary.finishedPlacements`.
//
// WHERE THE ORDERS COME FROM. `deriveAllAds()` (src/lib/myAds.js) — the very
// same derivation the buyer's cabinet prints, with the account filter switched
// off: Тов-баннер orders (guests included), switched-on placements, unpaid card
// transfers, package slots, site-banner campaigns and single services bought
// from the older dialog, one row per purchase. Statistics therefore cannot
// disagree with «Моя реклама» or with «Замовлення реклами»: it is the same list.
//
// MONEY IS COUNTED WHEN IT ARRIVED, never when it was ordered. A row counts as
// revenue only at `paymentStatus === 'paid'`, so an unpaid or a rejected order
// adds nothing to the sum — it only appears in `pendingOrders`, which is what
// the owner has to do something about. A slot that came inside a package is a
// real placement but NOT a separate sale, so it is counted in the placements and
// left out of the money (`includedInPlan`).
//
// THE DATES ARE KYIV DATES, AND A PAID ORDER BELONGS TO ITS PAYMENT DAY.
// «Сьогодні», «7 днів», «цей місяць» and a hand-typed range are all read as
// calendar days in Europe/Kyiv, the same days the payment screen and the
// campaigns use — so «з 1 по 7 листопада» means one thing on every screen of
// the panel. A purchase is filed under the day its money ARRIVED (`paidAt`), not
// the day it was ordered: the question «скільки принесла реклама за цей тиждень»
// is about money that came in, and an order placed three weeks ago and confirmed
// this morning is money of this morning. An unpaid order has no arrival yet, so
// it stays on the day it was placed — the day the owner has to act on it.
//
// DISCOUNTS AND CAMPAIGNS ARE THE ORDER'S OWN NUMBERS. `discountAmount` and
// `promotionTitle` are frozen onto the order when it is bought (see
// src/lib/adPromotions.js), so this module reports what was actually given away
// yesterday even if the campaign was edited this morning.
//
// IMPRESSIONS AND CLICKS ARE NOT INVENTED. The site keeps no view counter, so
// there is nothing honest to print: `impressions.tracked` is `false` and the
// screen says so. Should a real counter ever exist (`adBannerEvents`, one row per
// view or tap), the very same function starts reporting it — no rewrite, and no
// number made up in the meantime.
//
// Pure: no fetch, no db handle, no React. `server-ads-stats.js` answers with
// `adStatsPayload(db, query)` and the panel only prints it.

import { deriveAllAds, MY_AD_SERVICES } from './myAds.js'
import { kyivDay } from './adsPayments.js'
import { formatKyivDateTime, isProductBannerLive, PRODUCT_BANNER_COLLECTION } from './productBanner.js'
import { priceLabel } from './promotionPricing.js'
import { isAdBannerLive } from './adBanners.js'
import { promotionWindows } from './listingTiers.js'
import { isPublicListing } from './listingValidation.js'
import { LISTING_COLLECTIONS } from './homeFeed.js'

/** Everything is read in Ukrainian time, exactly like payments and campaigns. */
export const AD_STATS_TIMEZONE = 'Europe/Kyiv'

const DAY = 24 * 60 * 60 * 1000

const rows = (value) => (Array.isArray(value) ? value : [])
const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback
const num = (value) => Math.max(0, Math.round(Number(value) || 0))
const stamp = (value) => {
  if (!value) return 0
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? time : 0
}

// ---------------------------------------------------------------------------
// The period the owner is looking at
// ---------------------------------------------------------------------------

/**
 * The periods of the strip above the numbers. `days` is the length of a rolling
 * window («останні 7 днів», today included); the ones without it are bound to
 * the calendar (`month`, `year`), to nothing at all (`all`) or to the two dates
 * the owner typed (`custom`).
 */
export const AD_STATS_PERIODS = [
  { id: 'today', label: 'Сьогодні', days: 1 },
  { id: '7d', label: '7 днів', days: 7 },
  { id: '30d', label: '30 днів', days: 30 },
  { id: 'month', label: 'Цей місяць' },
  { id: 'year', label: 'Цей рік' },
  { id: 'all', label: 'За весь час' },
  { id: 'custom', label: 'Свій період' },
]

/** The screen opens on a month — long enough to have numbers, short enough to read. */
export const AD_STATS_DEFAULT_PERIOD = '30d'

const PERIOD_IDS = AD_STATS_PERIODS.map((period) => period.id)

/** «2026-11-29» → «29.11.2026». */
function dayLabel(day) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(day))
  if (!match) return ''
  return `${match[3]}.${match[2]}.${match[1]}`
}

/** A filter value the owner typed («2026-11-01» or a full instant) → its Kyiv day. */
const dayOf = (value) => {
  const raw = str(value)
  if (!raw) return ''
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : kyivDay(raw)
}

/** The day `days - 1` before today, so «7 днів» means seven days AND today. */
const dayBefore = (now, days) => kyivDay(new Date(stamp(now) - (days - 1) * DAY))

/**
 * The range a query asks for, in Kyiv calendar days.
 *
 * Unknown or half-typed values fall back to the default period instead of
 * showing an empty screen: an owner who mistypes a date wants the numbers he had
 * a second ago, not silence.
 */
export function resolveAdStatsPeriod(query = {}, now = Date.now()) {
  // `kyivDay` reads strings and dates; a millisecond stamp has to be turned into
  // a Date first, otherwise «today» came back empty and «цей місяць» quietly
  // lost its first day — the period the owner picked was not the period counted.
  const today = kyivDay(new Date(stamp(now) || Date.now()))
  const askedFrom = dayOf(query.from)
  const askedTo = dayOf(query.to)
  const requested = str(query.period ?? query.preset)

  let preset = PERIOD_IDS.includes(requested) ? requested : ''
  if (!preset) {
    // A hand-typed range is a period of its own, even without `period=custom`.
    if (askedFrom || askedTo) preset = 'custom'
    else preset = AD_STATS_DEFAULT_PERIOD
  }

  let from = ''
  let to = today

  if (preset === 'all') {
    from = ''
    to = ''
  } else if (preset === 'custom') {
    from = askedFrom
    to = askedTo
    if (!from && !to) {
      preset = AD_STATS_DEFAULT_PERIOD
      from = dayBefore(now, 30)
      to = today
    }
    // A range typed backwards is still a range: read it as the same window.
    if (from && to && from > to) [from, to] = [to, from]
  } else if (preset === 'month') {
    // The Kyiv day the strip calls «today» decides which month this is: on the
    // 1st of a month at 01:00 Kyiv it is already the new month here.
    from = `${today.slice(0, 8)}01`
  } else if (preset === 'year') {
    from = `${today.slice(0, 4)}-01-01`
  } else {
    const definition = AD_STATS_PERIODS.find((period) => period.id === preset)
    from = dayBefore(now, definition?.days || 30)
  }

  const definition = AD_STATS_PERIODS.find((period) => period.id === preset)
  const fromText = dayLabel(from)
  const toText = dayLabel(to)
  const label =
    preset === 'all'
      ? 'За весь час'
      : fromText && toText
        ? fromText === toText
          ? fromText
          : `${fromText} – ${toText}`
        : toText || fromText || definition?.label || ''

  return {
    preset,
    presetLabel: definition?.label || label,
    from,
    to,
    fromLabel: fromText,
    toLabel: toText,
    label,
    timezone: AD_STATS_TIMEZONE,
  }
}

/**
 * The day a purchase belongs to.
 *
 * A PAID order is filed under the day the MONEY ARRIVED (`paidAt`), because
 * that is what «дохід за період» claims to answer: an order placed on the 1st
 * and confirmed on the 20th is money of the 20th, and the owner who asks «what
 * did advertising bring in this week» must see it. An order nobody has paid for
 * yet has no arrival: it belongs to the day it was placed, which is the day the
 * owner has to act on it.
 */
export function orderDayOf(order) {
  const record = order || {}
  if (record.paymentStatus === 'paid') {
    return kyivDay(
      record.paidAt || record.confirmedAt || record.paidOn || record.createdAt || record.startsAt,
    )
  }
  return kyivDay(record.createdAt || record.startsAt || record.paidAt)
}

/** Is this order inside the period? An undated order only counts «за весь час». */
export function orderInPeriod(order, period) {
  const from = str(period?.from)
  const to = str(period?.to)
  if (!from && !to) return true
  const day = orderDayOf(order)
  if (!day) return false
  if (from && day < from) return false
  if (to && day > to) return false
  return true
}

// ---------------------------------------------------------------------------
// One bucket of numbers
// ---------------------------------------------------------------------------

const emptyBucket = () => ({
  orders: 0,
  paidOrders: 0,
  pendingOrders: 0,
  cancelledOrders: 0,
  packagePlacements: 0,
  revenue: 0,
  revenueLabel: priceLabel(0),
  baseRevenue: 0,
  discountTotal: 0,
  discountTotalLabel: priceLabel(0),
  discountOffered: 0,
  discountOfferedLabel: priceLabel(0),
  promoUsageCount: 0,
  activePlacements: 0,
  scheduledPlacements: 0,
  pausedPlacements: 0,
  finishedPlacements: 0,
})

/**
 * What one list of orders adds up to.
 *
 * The four rules that make the numbers honest:
 *   • `revenue` — only money that arrived (`paymentStatus === 'paid'`) and only
 *     a purchase of its own: a slot inside a package is a placement, not a sale;
 *   • `discountTotal` — the discount on those paid orders (what the shop really
 *     gave away), `discountOffered` — the discount on every order of the period,
 *     paid or not (what is on the table);
 *   • `promoUsageCount` — paid orders that were actually sold under a campaign;
 *   • placements are read against the clock already (see windowStatus in
 *     src/lib/myAds.js): `active`, `scheduled`, `paused`/`disabled`, `finished`.
 */
export function summarizeAdOrders(orders = []) {
  const bucket = emptyBucket()
  const promotions = new Map()

  for (const order of rows(orders)) {
    const record = order || {}
    const paid = record.paymentStatus === 'paid'
    const ownSale = paid && !record.includedInPlan

    bucket.orders += 1
    if (record.includedInPlan) bucket.packagePlacements += 1
    if (ownSale) {
      bucket.paidOrders += 1
      bucket.revenue += num(record.totalAmount)
      bucket.baseRevenue += num(record.basePrice) || num(record.totalAmount)
      bucket.discountTotal += num(record.discountAmount)
    } else if (record.paymentStatus === 'unpaid' || record.paymentStatus === 'review') {
      bucket.pendingOrders += 1
    } else if (record.paymentStatus === 'rejected' || record.paymentStatus === 'cancelled') {
      bucket.cancelledOrders += 1
    }

    bucket.discountOffered += num(record.discountAmount)

    if (paid) {
      const placement = str(record.placementStatus)
      if (placement === 'active') bucket.activePlacements += 1
      else if (placement === 'scheduled') bucket.scheduledPlacements += 1
      else if (placement === 'paused' || placement === 'disabled') bucket.pausedPlacements += 1
      else if (placement === 'expired') bucket.finishedPlacements += 1
    }

    // A campaign is «used» when an order was sold under it — its title and the
    // discount are frozen on the row, so an edited campaign cannot rewrite history.
    const promotionTitle = str(record.promotionTitle)
    const discount = num(record.discountAmount)
    if (paid && (promotionTitle || discount > 0)) {
      bucket.promoUsageCount += 1
      const key = promotionTitle || 'Знижка без назви акції'
      const row = promotions.get(key) || {
        title: key,
        uses: 0,
        discountTotal: 0,
        revenue: 0,
        lastUsedAt: '',
      }
      row.uses += 1
      row.discountTotal += discount
      row.revenue += num(record.totalAmount)
      const at = str(record.paidAt) || str(record.createdAt)
      if (at > row.lastUsedAt) row.lastUsedAt = at
      promotions.set(key, row)
    }
  }

  return {
    ...bucket,
    revenueLabel: priceLabel(bucket.revenue),
    discountTotalLabel: priceLabel(bucket.discountTotal),
    discountOfferedLabel: priceLabel(bucket.discountOffered),
    promotions: [...promotions.values()]
      .map((row) => ({
        ...row,
        discountTotalLabel: priceLabel(row.discountTotal),
        revenueLabel: priceLabel(row.revenue),
        lastUsedAtLabel: formatKyivDateTime(row.lastUsedAt),
      }))
      .sort((a, b) => b.uses - a.uses || b.discountTotal - a.discountTotal),
  }
}

// ---------------------------------------------------------------------------
// The four channels: what the shop is advertising RIGHT NOW
// ---------------------------------------------------------------------------

/**
 * «Що саме рекламується?» — the inventory, counted from the rows the site
 * already shows, separated into the four channels the owner named:
 *
 *   банери            the site's banner places (`banners`) and the paid courses
 *                     that really run (`adBanners`), plus the «Тов-баннер» strip
 *                     on a listing page (`productBanners`) — each read against
 *                     the clock, so an ended course is not counted as showing;
 *   звичайні оголошення the public listings of the catalogue WITHOUT a running
 *                     VIP or ТОП placement — what the shop sells without paying
 *                     for a placement;
 *   VIP               listings with a running VIP window (the home page row);
 *   ТОП               listings with a running ТОП window (the top of the catalogue).
 *
 * NOTHING IS STORED AND NOTHING IS COUNTED TWICE: a listing with a running VIP
 * window is VIP, not also «ordinary» — the two are read from the same
 * `promotionWindows()` the home page and the catalogue rank by, so a placement
 * that ended this morning is an ordinary listing again on every screen at once.
 *
 * A LISTING WITH BOTH WINDOWS counts in both columns (a seller may hold VIP and
 * ТОП at the same time — see src/lib/listingTiers.js); `ordinary` is computed
 * from «has neither», so the four rows always add up to the published total.
 */
export function adChannelStats(
  db = {},
  { now = Date.now(), collections = LISTING_COLLECTIONS } = {},
) {
  const at = typeof now === 'number' ? now : stamp(now) || Date.now()

  const listings = []
  for (const collection of rows(collections)) {
    for (const row of rows(db?.[collection])) {
      if (!row || typeof row !== 'object') continue
      if (!isPublicListing(row) || row.adminHidden === true) continue
      listings.push(row)
    }
  }

  let vip = 0
  let top = 0
  for (const row of listings) {
    const windows = promotionWindows(row, at)
    if (windows.vip) vip += 1
    if (windows.top) top += 1
  }

  const siteBanners = rows(db?.banners).filter((row) => row && row.enabled !== false).length
  const paidBanners = rows(db?.adBanners).filter((row) => isAdBannerLive(row, at)).length
  const stripBanners = rows(db?.[PRODUCT_BANNER_COLLECTION]).filter((row) =>
    isProductBannerLive(row, at),
  ).length

  return {
    banners: {
      site: siteBanners,
      paid: paidBanners,
      strip: stripBanners,
      live: siteBanners + paidBanners + stripBanners,
    },
    listings: {
      published: listings.length,
      ordinary: listings.length - listings.filter((row) => {
        const windows = promotionWindows(row, at)
        return windows.vip || windows.top
      }).length,
      vip,
      top,
    },
  }
}

// ---------------------------------------------------------------------------
// Impressions and clicks — only when they are really measured
// ---------------------------------------------------------------------------

/**
 * Where a real counter would live: one row per view or tap of a banner.
 * Nothing writes it today, so nothing is reported today.
 */
export const AD_STATS_EVENT_COLLECTION = 'adBannerEvents'

/**
 * «Скільки показів і переходів?» — answered honestly.
 *
 * `tracked` is the gate: without stored events the screen prints the note and no
 * figure at all, because a made-up impression count is worse than no count.
 */
export function adImpressionStats(db = {}) {
  const events = rows(db?.[AD_STATS_EVENT_COLLECTION]).filter(
    (row) => row && typeof row === 'object',
  )

  if (!events.length) {
    return {
      tracked: false,
      impressions: 0,
      clicks: 0,
      ctr: 0,
      ctrLabel: '',
      note: 'Покази й переходи банерів поки не рахуються: на сайті немає лічильника показів. Щойно він з’явиться, ці цифри почнуть заповнюватись самі.',
    }
  }

  let impressions = 0
  let clicks = 0
  for (const row of events) {
    const type = str(row.type || row.kind).toLowerCase()
    if (type === 'click' || type === 'tap' || type === 'перехід') clicks += 1
    else if (type === 'impression' || type === 'view' || type === 'показ') impressions += 1
  }

  const ctr = impressions > 0 ? Math.round((clicks / impressions) * 1000) / 10 : 0
  return {
    tracked: impressions + clicks > 0,
    impressions,
    clicks,
    ctr,
    ctrLabel: impressions > 0 ? `${String(ctr).replace('.', ',')} %` : '',
    note: '',
  }
}

// ---------------------------------------------------------------------------
// The answer the screen reads
// ---------------------------------------------------------------------------

/** The six services in the order the section lists them — always all six. */
export const AD_STATS_SERVICES = MY_AD_SERVICES.map((service) => ({
  key: service.key,
  label: service.label,
  short: service.short,
}))

/**
 * The whole «Статистика реклами» screen from one read of db.json.
 *
 * `summary` — the period the owner picked; `live` — what is on the site RIGHT
 * NOW regardless of that period (a placement bought last month and still
 * running is live today, and the owner must see it); `perService` — the same
 * numbers split by the six services; `channels` — what is advertised right now,
 * separated into banners, ordinary listings, VIP and ТОП; `promotions` — which
 * campaign sold and how much it cost; `impressions` — only if really measured.
 */
export function adStatsPayload(db, query = {}, { now = Date.now() } = {}) {
  const period = resolveAdStatsPeriod(query, now)
  const feed = deriveAllAds(db, { now })
  const allOrders = rows(feed.orders)
  const orders = allOrders.filter((order) => orderInPeriod(order, period))

  const summary = summarizeAdOrders(orders)
  const live = summarizeAdOrders(allOrders)

  const perService = AD_STATS_SERVICES.map((service) => {
    const mine = orders.filter((order) => str(order.serviceType) === service.key)
    const totals = summarizeAdOrders(mine)
    return {
      key: service.key,
      label: service.label,
      short: service.short,
      orders: totals.orders,
      paidOrders: totals.paidOrders,
      pendingOrders: totals.pendingOrders,
      revenue: totals.revenue,
      revenueLabel: totals.revenueLabel,
      discountTotal: totals.discountTotal,
      discountTotalLabel: totals.discountTotalLabel,
      promoUsageCount: totals.promoUsageCount,
      activePlacements: totals.activePlacements,
      finishedPlacements: totals.finishedPlacements,
      packagePlacements: totals.packagePlacements,
    }
  })

  // A sum of the six rows must equal the strip above them; if a row ever falls
  // out of the six (an unknown service), the check says so instead of hiding it.
  const assigned = perService.reduce((sum, row) => sum + row.orders, 0)

  return {
    now: new Date(stamp(now) || Date.now()).toISOString(),
    timezone: AD_STATS_TIMEZONE,
    currency: 'UAH',
    period,
    periods: AD_STATS_PERIODS,
    summary: {
      orders: summary.orders,
      paidOrders: summary.paidOrders,
      pendingOrders: summary.pendingOrders,
      cancelledOrders: summary.cancelledOrders,
      packagePlacements: summary.packagePlacements,
      revenue: summary.revenue,
      revenueLabel: summary.revenueLabel,
      baseRevenue: summary.baseRevenue,
      discountTotal: summary.discountTotal,
      discountTotalLabel: summary.discountTotalLabel,
      discountOffered: summary.discountOffered,
      discountOfferedLabel: summary.discountOfferedLabel,
      promoUsageCount: summary.promoUsageCount,
      activePlacements: summary.activePlacements,
      scheduledPlacements: summary.scheduledPlacements,
      pausedPlacements: summary.pausedPlacements,
      finishedPlacements: summary.finishedPlacements,
    },
    live: {
      orders: live.orders,
      paidOrders: live.paidOrders,
      pendingOrders: live.pendingOrders,
      activePlacements: live.activePlacements,
      scheduledPlacements: live.scheduledPlacements,
      pausedPlacements: live.pausedPlacements,
      finishedPlacements: live.finishedPlacements,
      revenue: live.revenue,
      revenueLabel: live.revenueLabel,
    },
    perService,
    channels: adChannelStats(db, { now }),
    promotions: summary.promotions,
    impressions: adImpressionStats(db),
    integrity: {
      // How many orders the period holds and how many of them the six rows
      // account for — equal in a healthy database.
      periodOrders: orders.length,
      assignedToServices: assigned,
      allOrders: allOrders.length,
      balanced: assigned === orders.length,
    },
    empty: orders.length === 0,
    hasOrders: allOrders.length > 0,
  }
}

export default adStatsPayload
