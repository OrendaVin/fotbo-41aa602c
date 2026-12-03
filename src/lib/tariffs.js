// Tariff packages and paid promotion services — ONE module shared by the seed
// script, the server and the interface.
//
// The owner sells two different things:
//   • packages (`tariffPlans`) — how many listings a seller may publish, with
//     VIP and ТОП placements bundled into the bigger ones;
//   • single services (`promotionServices`) — one VIP row, one ТОП row, a
//     highlight inside a section, or one extra listing beyond the package.
//
// The numbers live in `db.json` because the owner edits them in the panel, so
// everything below is only the STARTING POINT: a shape for one row, the words
// the screens use, and normalisation of whatever the panel saved. Nothing here
// talks to the API — this is the vocabulary of the tariff page.

export const TARIFF_CURRENCY = 'UAH'

/**
 * How many listings every account may publish for free before it has to buy a
 * package. The number lives here — not only in the database — because the
 * server checks the limit on every publication and the tariff page promises it
 * in words: one constant, so the promise and the check can never disagree.
 */
export const FREE_LISTINGS = 2

/**
 * What a package of each known name includes, when the owner has not said yet.
 *
 * `vipCount` / `topCount` are how many placements the package hands over,
 * `placementDays` how long one of them runs, `durationDays` how long the whole
 * package lasts (0 — no expiry, which is what the free allowance has).
 */
export const PLAN_ENTITLEMENT_DEFAULTS = {
  free: { durationDays: 0, vipCount: 0, topCount: 0, placementDays: 0, priority: false },
  start: { durationDays: 30, vipCount: 0, topCount: 1, placementDays: 7, priority: false },
  standard: { durationDays: 30, vipCount: 0, topCount: 1, placementDays: 7, priority: false },
  business: { durationDays: 30, vipCount: 1, topCount: 3, placementDays: 7, priority: false },
  premium: { durationDays: 30, vipCount: 3, topCount: 6, placementDays: 7, priority: true },
}

/** A package the owner created himself starts with no placements bundled. */
export const PLAN_ENTITLEMENT_FALLBACK = {
  durationDays: 30,
  vipCount: 0,
  topCount: 0,
  placementDays: 7,
  priority: false,
}

/**
 * Ukrainian plural — accepts both spellings the screens use:
 *   plural(3, ['день', 'дні', 'днів'])  → «дні»
 *   plural(3, 'день', 'дні', 'днів')    → «дні»
 */
export function plural(count, forms, two, many) {
  const list = Array.isArray(forms) ? forms : [forms, two, many]
  const n = Math.abs(Number(count) || 0)
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return list[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return list[1]
  return list[2]
}

/** «1 290 ₴» — a price the way the shop prints money everywhere else. */
export const hryvnia = (value) =>
  `${Math.round(Number(value) || 0).toLocaleString('uk-UA')} ₴`

/**
 * The five packages of the owner's PDF «Тарифи та продвижение».
 *
 * Listing quotas, bundled placements, durations and the feature lines are
 * transcribed from that document. The document deliberately left the prices
 * open ("ціни намеренно не указаны"), so the amounts below are a starting
 * offer the owner changes in the panel — «Тарифи та просування».
 */
export const TARIFF_PLAN_DEFAULTS = [
  {
    id: 'free',
    slug: 'free',
    name: 'FREE',
    tagline: 'Щоб спробувати й продати перше',
    price: 0,
    currency: TARIFF_CURRENCY,
    listings: 2,
    durationDays: 0,
    vipCount: 0,
    topCount: 0,
    placementDays: 0,
    priority: false,
    promotionSlots: 0,
    promotionDays: 0,
    features: [
      'Перші 2 активні об’явлення',
      'Звичайна публікація в каталозі',
      'Без підняття в ТОП',
    ],
    isPopular: false,
    sortOrder: 1,
    active: true,
  },
  {
    id: 'start',
    slug: 'start',
    name: 'START',
    tagline: 'Для тих, кому потрібно кілька додаткових публікацій',
    price: 149,
    currency: TARIFF_CURRENCY,
    listings: 3,
    durationDays: 30,
    vipCount: 0,
    topCount: 1,
    placementDays: 7,
    priority: false,
    promotionSlots: 1,
    promotionDays: 7,
    features: [
      '3 публікації',
      'Звичайні публікації',
      '1 вибране об’явлення — підняття в ТОП на 7 днів',
    ],
    isPopular: false,
    sortOrder: 2,
    active: true,
  },
  {
    id: 'standard',
    slug: 'standard',
    name: 'STANDARD',
    tagline: 'Для регулярних продажів товарів і послуг',
    price: 249,
    currency: TARIFF_CURRENCY,
    listings: 5,
    durationDays: 30,
    vipCount: 0,
    topCount: 1,
    placementDays: 7,
    priority: false,
    promotionSlots: 1,
    promotionDays: 7,
    features: [
      '5 публікацій',
      'Звичайні публікації',
      'Підняття вибраного об’явлення в ТОП на 7 днів',
    ],
    isPopular: false,
    sortOrder: 3,
    active: true,
  },
  {
    id: 'business',
    slug: 'business',
    name: 'BUSINESS',
    tagline: 'Для активних продавців і невеликих магазинів',
    price: 599,
    currency: TARIFF_CURRENCY,
    listings: 20,
    durationDays: 30,
    vipCount: 1,
    topCount: 3,
    placementDays: 7,
    priority: false,
    promotionSlots: 4,
    promotionDays: 7,
    features: [
      '20 публікацій',
      'VIP-розміщення включено',
      'ТОП-розміщення включено',
      'Просування автоматично входить у пакет',
    ],
    isPopular: true,
    sortOrder: 4,
    active: true,
  },
  {
    id: 'premium',
    slug: 'premium',
    name: 'PREMIUM',
    tagline: 'Для великих продавців і магазинів із багатьма товарами',
    price: 1290,
    currency: TARIFF_CURRENCY,
    listings: 50,
    durationDays: 30,
    vipCount: 3,
    topCount: 6,
    placementDays: 7,
    priority: true,
    promotionSlots: 9,
    promotionDays: 14,
    features: [
      '50 публікацій',
      'VIP-розміщення включено',
      'ТОП-розміщення включено',
      'Пріоритетне просування',
      'Умови вигідніші за пакет',
    ],
    isPopular: false,
    sortOrder: 5,
    active: true,
  },
]

/** Where a paid service shows the listing. The ids match the site's rows. */
export const SERVICE_PLACEMENTS = [
  {
    id: 'vip',
    label: 'VIP — перший ряд головної',
    hint: 'Об’явлення стоїть у першому ряді головної сторінки',
  },
  {
    id: 'top',
    label: 'ТОП — другий ряд головної',
    hint: 'Об’явлення стоїть у другому ряді головної, одразу під VIP',
  },
  {
    id: 'category',
    label: 'Виділення в розділі каталогу',
    hint: 'Об’явлення піднімається першим у своєму розділі та отримує позначку ТОП',
  },
  {
    id: 'listing',
    label: 'Разова публікація',
    hint: 'Одне додаткове об’явлення понад ліміт пакета, без просування',
  },
]

export const placementById = (id) =>
  SERVICE_PLACEMENTS.find((item) => item.id === String(id)) || null

export const placementLabel = (id) => placementById(id)?.label || '—'

/**
 * The paid services sold on top of a package: VIP and ТОП above the bundled
 * limit, a highlight inside a section, and one extra listing.
 *
 * VIP and ТОП start at the same prices as the two rows in `promotionSettings`
 * (see src/lib/promotions.js), so a seller never sees two different prices for
 * the same place on the site.
 */
export const PROMOTION_SERVICE_DEFAULTS = [
  {
    id: 'vip',
    slug: 'vip',
    name: 'VIP-розміщення об’явлення',
    description:
      'Найпомітніше місце на сайті — об’явлення стоїть у першому ряді головної сторінки, над усіма іншими.',
    placement: 'vip',
    durationDays: 7,
    price: 149,
    currency: TARIFF_CURRENCY,
    sortOrder: 1,
    active: true,
  },
  {
    id: 'top',
    slug: 'top',
    name: 'ТОП-розміщення об’явлення',
    description:
      'Другий ряд головної сторінки — одразу під VIP-об’явленнями, вище за весь каталог.',
    placement: 'top',
    durationDays: 7,
    price: 79,
    currency: TARIFF_CURRENCY,
    sortOrder: 2,
    active: true,
  },
  {
    id: 'category',
    slug: 'category',
    name: 'Виділення в розділі',
    description:
      'Об’явлення піднімається першим у своєму розділі каталогу та отримує зелену позначку ТОП на картці.',
    placement: 'category',
    durationDays: 7,
    price: 59,
    currency: TARIFF_CURRENCY,
    sortOrder: 3,
    active: true,
  },
  {
    id: 'listing',
    slug: 'listing',
    name: 'Разова публікація',
    description:
      'Одне додаткове об’явлення понад ліміт пакета — коли публікації закінчились, а пакет купувати зарано.',
    placement: 'listing',
    durationDays: 30,
    price: 49,
    currency: TARIFF_CURRENCY,
    sortOrder: 4,
    active: true,
  },
]

const wholeNumber = (value, fallback, min, max) => {
  const parsed = Math.round(Number(value))
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

const text = (value, fallback = '') => {
  const clean = String(value ?? '').trim()
  return clean || fallback
}

/** Feature lines stay an array of non-empty strings, whatever the panel sent. */
export function featureLines(features) {
  if (Array.isArray(features)) {
    return features.map((line) => String(line ?? '').trim()).filter(Boolean)
  }
  if (typeof features === 'string') {
    return features
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  }
  return []
}

/**
 * One package in a shape every screen can trust: a price is never negative, a
 * quota is never a fraction, and a package without an id or a name is unusable
 * — it falls back to its slug, then to the default row.
 */
export function normalizeTariffPlan(row = {}) {
  const id = text(row.id) || text(row.slug) || 'plan'
  const slug = text(row.slug, id)
  const name = text(row.name) || id.toUpperCase()
  const fallback =
    PLAN_ENTITLEMENT_DEFAULTS[slug] || PLAN_ENTITLEMENT_DEFAULTS[id] || PLAN_ENTITLEMENT_FALLBACK

  // Which placements a package bundles. Older rows only knew the total
  // (`promotionSlots`) without saying whether it was VIP or ТОП, so a row that
  // never learned the split keeps its total on the ТОП side and starts with no
  // VIP — the panel can move the count afterwards.
  const vipGiven = row.vipCount !== undefined && row.vipCount !== null
  const topGiven = row.topCount !== undefined && row.topCount !== null
  const legacySlots = wholeNumber(row.promotionSlots, 0, 0, 10000)
  let vipCount = vipGiven ? wholeNumber(row.vipCount, 0, 0, 10000) : fallback.vipCount
  let topCount = topGiven ? wholeNumber(row.topCount, 0, 0, 10000) : fallback.topCount
  if (!vipGiven && !topGiven && legacySlots > vipCount + topCount) topCount = legacySlots

  return {
    id,
    slug,
    name,
    tagline: text(row.tagline),
    price: wholeNumber(row.price, 0, 0, 1000000),
    currency: text(row.currency, TARIFF_CURRENCY),
    listings: wholeNumber(row.listings, 0, 0, 100000),
    durationDays: wholeNumber(row.durationDays, fallback.durationDays, 0, 3650),
    vipCount,
    topCount,
    placementDays: wholeNumber(row.placementDays, fallback.placementDays, 0, 3650),
    priority: row.priority === true || (row.priority === undefined && fallback.priority),
    // The two fields the earlier package cards already print. Kept derived, so
    // no screen has to add VIP and ТОП up on its own.
    promotionSlots: vipCount + topCount,
    promotionDays: wholeNumber(row.promotionDays, fallback.placementDays, 0, 3650),
    features: featureLines(row.features),
    isPopular: row.isPopular === true,
    sortOrder: wholeNumber(row.sortOrder, 99, 0, 9999),
    active: row.active !== false,
    createdAt: row.createdAt || null,
    updatedAt: row.updatedAt || null,
  }
}

/** One paid service in the same trustworthy shape. */
export function normalizePromotionService(row = {}) {
  const id = text(row.id) || text(row.slug) || 'service'
  const placement = placementById(row.placement) ? String(row.placement) : SERVICE_PLACEMENTS[0].id
  return {
    id,
    slug: text(row.slug, id),
    name: text(row.name) || placementLabel(placement),
    description: text(row.description),
    placement,
    durationDays: wholeNumber(row.durationDays, 7, 1, 3650),
    price: wholeNumber(row.price, 0, 0, 1000000),
    currency: text(row.currency, TARIFF_CURRENCY),
    sortOrder: wholeNumber(row.sortOrder, 99, 0, 9999),
    active: row.active !== false,
    updatedAt: row.updatedAt || null,
  }
}

const byOrder = (a, b) => a.sortOrder - b.sortOrder

/** The packages the public page lists, cheapest step first. */
export function tariffPlansOf(rows, { includeInactive = false } = {}) {
  const list = (Array.isArray(rows) ? rows : []).map(normalizeTariffPlan)
  return list
    .filter((plan) => includeInactive || plan.active)
    .sort(byOrder)
}

/** The services the public page lists, in the owner's order. */
export function promotionServicesOf(rows, { includeInactive = false } = {}) {
  const list = (Array.isArray(rows) ? rows : []).map(normalizePromotionService)
  return list
    .filter((service) => includeInactive || service.active)
    .sort(byOrder)
}

export const planById = (rows, id) =>
  tariffPlansOf(rows, { includeInactive: true }).find((plan) => plan.id === String(id)) || null

export const serviceById = (rows, id) =>
  promotionServicesOf(rows, { includeInactive: true }).find(
    (service) => service.id === String(id),
  ) || null

/** The package the page lifts out of the row and stamps «НАЙПОПУЛЯРНІШИЙ». */
export const popularPlan = (plans) => plans.find((plan) => plan.isPopular) || null

/** «Безкоштовно» / «149 ₴» — a package's price as the card prints it. */
export const planPriceLabel = (plan) => {
  const price = Number(plan?.price) || 0
  return price > 0 ? hryvnia(price) : 'Безкоштовно'
}

/** «3 публікації» — the quota line of a package card. */
export const listingsLabel = (count) => {
  const n = Math.max(0, Math.round(Number(count) || 0))
  return `${n} ${plural(n, 'публікація', 'публікації', 'публікацій')}`
}

/** «1 місце» — how many VIP/ТОП placements a package bundles (0 → ''). */
export const bundledSlotsLabel = (plan) => {
  const slots = Math.max(0, Math.round(Number(plan?.promotionSlots) || 0))
  if (!slots) return ''
  const days = Math.max(0, Math.round(Number(plan?.promotionDays) || 0))
  const where = `${slots} ${plural(slots, 'місце', 'місця', 'місць')} VIP або ТОП`
  return days ? `${where} на ${days} ${plural(days, 'день', 'дні', 'днів')}` : where
}

/** «7 днів» — how long a paid service runs. */
export const serviceDaysLabel = (service) => {
  const days = Math.max(1, Math.round(Number(service?.durationDays) || 0))
  return `${days} ${plural(days, 'день', 'дні', 'днів')}`
}

/** «49 ₴ · 30 днів» — one line for a service row. */
export const servicePriceLabel = (service) =>
  [hryvnia(service?.price), serviceDaysLabel(service)].join(' · ')

/** The quota a package grants, as the seller's cabinet counts it. */
export const planQuota = (plan) => {
  const listings = Math.max(0, Math.round(Number(plan?.listings) || 0))
  const slots = Math.max(0, Math.round(Number(plan?.promotionSlots) || 0))
  return {
    listings,
    slots,
    days: Math.max(0, Math.round(Number(plan?.promotionDays) || 0)),
  }
}

// ===========================================================================
// ORDERS AND SUBCRIPTIONS
//
// Buying a package is a two-step affair the whole site has to agree on: the
// browser only ever names a package, the server freezes what that package
// means into an order, and the money is confirmed by the owner. Everything
// below is the shared vocabulary of those two steps — the server builds an
// order with it, the invoice page reads it back, the panel lists it.
// ===========================================================================

/** The five states one order can be in, in the words the screens print. */
export const ORDER_STATUSES = [
  { id: 'awaiting_payment', label: 'Очікує оплату', tone: 'muted' },
  { id: 'on_review', label: 'Оплата на перевірці', tone: 'warning' },
  { id: 'paid', label: 'Оплачено', tone: 'success' },
  { id: 'rejected', label: 'Оплату відхилено', tone: 'danger' },
  { id: 'cancelled', label: 'Скасовано', tone: 'muted' },
]

export const orderStatusLabel = (id) =>
  ORDER_STATUSES.find((status) => status.id === String(id))?.label || 'Невідомий стан'

export const orderStatusTone = (id) =>
  ORDER_STATUSES.find((status) => status.id === String(id))?.tone || 'muted'

/** An order the buyer may still pay, re-send a receipt for, or be shown. */
export const isOpenOrder = (order) =>
  ['awaiting_payment', 'on_review', 'rejected'].includes(String(order?.status || ''))

/** A subscription is running while it is active and its end date is ahead. */
export function subscriptionIsLive(subscription, now = Date.now()) {
  if (!subscription || subscription.status !== 'active') return false
  const ends = subscription.endsAt ? new Date(subscription.endsAt).getTime() : 0
  return !Number.isFinite(ends) || ends === 0 || ends > now
}

/** What is left of a package: publications, VIP and ТОП placements. */
export function subscriptionBalance(subscription) {
  const left = (total, used) => Math.max(0, Math.round(Number(total) || 0) - Math.round(Number(used) || 0))
  return {
    publications: left(subscription?.publicationsTotal, subscription?.publicationsUsed),
    vip: left(subscription?.vipTotal, subscription?.vipUsed),
    top: left(subscription?.topTotal, subscription?.topUsed),
  }
}

/** «Оплата тарифу BUSINESS, замовлення №MKT-100245 Market» — one string, one rule. */
export const paymentPurposeFor = ({ planName, number, brand = 'Market' }) =>
  `Оплата тарифу ${String(planName || '').trim()}, замовлення №${String(number || '').trim()} ${String(
    brand || 'Market',
  ).trim()}`

/** What one order hands over when it is paid, as numbers the engine works with. */
export const planEntitlements = (plan) => ({
  publications: Math.max(0, Math.round(Number(plan?.listings) || 0)),
  durationDays: Math.max(0, Math.round(Number(plan?.durationDays) || 0)),
  vipCount: Math.max(0, Math.round(Number(plan?.vipCount) || 0)),
  topCount: Math.max(0, Math.round(Number(plan?.topCount) || 0)),
  placementDays: Math.max(0, Math.round(Number(plan?.placementDays ?? plan?.promotionDays) || 0)),
  priority: plan?.priority === true,
})

/** «30 днів» / «Без обмеження строку» — a package's term on the card. */
export const durationLabel = (days) => {
  const value = Math.max(0, Math.round(Number(days) || 0))
  return value > 0 ? `${value} ${plural(value, 'день', 'дні', 'днів')}` : 'Без обмеження строку'
}

/** «1 VIP · 3 ТОП» — the bundled placements, empty when there are none. */
export const placementsLabel = (plan) => {
  const vip = Math.max(0, Math.round(Number(plan?.vipCount) || 0))
  const top = Math.max(0, Math.round(Number(plan?.topCount) || 0))
  const days = Math.max(0, Math.round(Number(plan?.placementDays ?? plan?.promotionDays) || 0))
  const parts = []
  if (vip) parts.push(`${vip} VIP`)
  if (top) parts.push(`${top} ТОП`)
  if (!parts.length) return ''
  return days ? `${parts.join(' · ')} на ${durationLabel(days)}` : parts.join(' · ')
}

/** The order the invoice page prints — trimmed of anything the buyer may not see. */
export function publicOrder(order) {
  if (!order) return null
  return {
    id: order.id,
    number: order.number,
    userId: order.userId,
    userName: order.userName || '',
    planId: order.planId,
    planName: order.planName,
    publications: Math.max(0, Math.round(Number(order.publications) || 0)),
    durationDays: Math.max(0, Math.round(Number(order.durationDays) || 0)),
    price: Math.max(0, Math.round(Number(order.price) || 0)),
    currency: order.currency || TARIFF_CURRENCY,
    vipCount: Math.max(0, Math.round(Number(order.vipCount) || 0)),
    topCount: Math.max(0, Math.round(Number(order.topCount) || 0)),
    placementDays: Math.max(0, Math.round(Number(order.placementDays) || 0)),
    priority: order.priority === true,
    features: featureLines(order.features),
    paymentPurpose: order.paymentPurpose || '',
    status: order.status || 'awaiting_payment',
    statusLabel: orderStatusLabel(order.status),
    receiptId: order.receiptId || '',
    rejectReason: order.rejectReason || '',
    createdAt: order.createdAt || '',
    receiptSentAt: order.receiptSentAt || null,
    reviewedAt: order.reviewedAt || null,
    paidAt: order.paidAt || null,
    activatedAt: order.activatedAt || null,
    subscriptionId: order.subscriptionId || '',
  }
}

// ===========================================================================
// THE SCREENS' SMALL VOCABULARY
//
// What is left of a package, how long it still runs, and the rows the invoice
// prints. All of it is derived from the same order and subscription rows the
// server writes — nothing here invents a number the database does not hold.
// ===========================================================================

/** The three states a credited package can be in, in the cabinet's words. */
export const SUBSCRIPTION_STATUSES = [
  { id: 'active', label: 'Активний', tone: 'success' },
  { id: 'expired', label: 'Завершився', tone: 'muted' },
  { id: 'used_up', label: 'Використаний', tone: 'muted' },
]

export const subscriptionStatusLabel = (id) =>
  SUBSCRIPTION_STATUSES.find((status) => status.id === String(id))?.label || 'Немає тарифу'

export const subscriptionStatusTone = (id) =>
  SUBSCRIPTION_STATUSES.find((status) => status.id === String(id))?.tone || 'muted'

/** Whole days from now until a date, rounded up — 0 when it has passed. */
export function daysLeft(iso, now = Date.now()) {
  if (!iso) return 0
  const until = new Date(iso).getTime()
  if (!Number.isFinite(until)) return 0
  const diff = until - now
  return diff > 0 ? Math.ceil(diff / (24 * 60 * 60 * 1000)) : 0
}

/** «залишилось 12 днів» — the line under the running package's end date. */
export function subscriptionTimeLeft(subscription) {
  const days = daysLeft(subscription?.endsAt)
  if (!days) return 'Строк не обмежений'
  return `Залишилось ${days} ${plural(days, 'день', 'дні', 'днів')}`
}

/** What one order hands over, as the invoice page lists it. */
export function entitlementRows(order) {
  const vip = Math.max(0, Math.round(Number(order?.vipCount) || 0))
  const top = Math.max(0, Math.round(Number(order?.topCount) || 0))
  const slot = (n) => (n > 0 ? `${n} ${plural(n, 'розміщення', 'розміщення', 'розміщень')}` : 'Не входить')

  const rows = [{ label: 'Публікацій', value: listingsLabel(order?.publications) }]
  rows.push({ label: 'Термін дії', value: durationLabel(order?.durationDays) })
  rows.push({ label: 'VIP-розміщення', value: slot(vip) })
  rows.push({ label: 'ТОП-розміщення', value: slot(top) })
  if (order?.priority === true) rows.push({ label: 'Пріоритет', value: 'Пріоритетне просування' })
  if (Number(order?.placementDays) > 0 && vip + top > 0) {
    rows.push({ label: 'Одне розміщення', value: `на ${durationLabel(order.placementDays)}` })
  }
  return rows
}

/**
 * The invoice as labelled rows: what is bought, for how long, and what is
 * bundled. The invoice page and the panel print the same list, so a buyer and
 * an owner never read two different descriptions of one order.
 */
export function orderSummaryRows(order) {
  if (!order) return []
  return [
    { label: 'Номер замовлення', value: order.number ? `№${order.number}` : '—' },
    { label: 'Тариф', value: String(order.planName || '—') },
    { label: 'Кількість публікацій', value: listingsLabel(order.publications) },
    { label: 'Термін дії', value: durationLabel(order.durationDays) },
    {
      label: 'Рекламні розміщення',
      value:
        Number(order.vipCount) + Number(order.topCount) > 0
          ? placementsLabel(order)
          : 'Не входять у пакет',
    },
    { label: 'Статус оплати', value: orderStatusLabel(order.status) },
  ]
}

/** The money received on a list of orders — the panel's headline figure. */
export const paidTotal = (orders = []) =>
  (Array.isArray(orders) ? orders : [])
    .filter((row) => String(row?.status) === 'paid')
    .reduce((sum, row) => sum + Math.max(0, Math.round(Number(row?.price) || 0)), 0)

/**
 * Whether the owner has actually set the details an invoice prints. An invoice
 * without a card number cannot be paid, so the page warns instead of showing an
 * empty requisites block.
 */
export function paymentSettingsState(settings) {
  const card = String(settings?.cardNumber || '').replace(/\s/g, '')
  const iban = String(settings?.iban || '').replace(/\s/g, '')
  const recipient = String(settings?.recipientName || '').trim()

  const missing = []
  if (!card && !iban) missing.push('номер картки або IBAN')
  if (!recipient) missing.push('ім’я отримувача')

  return {
    ready: missing.length === 0,
    missing,
    hasCard: Boolean(card),
    hasIban: Boolean(iban),
    recipient,
  }
}

/** «Картка · IBAN» — one line describing where the money goes. */
export function paymentRouteLabel(settings) {
  const state = paymentSettingsState(settings)
  return [state.hasCard ? 'Картка' : '', state.hasIban ? 'IBAN' : ''].filter(Boolean).join(' · ')
}
