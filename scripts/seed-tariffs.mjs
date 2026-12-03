// Seeds the collections behind «Тарифи та просування»: the packages a seller
// buys, the paid services sold on top of them, and a small, honest example of
// the order log the panel and the cabinet read.
//
//   node scripts/seed-tariffs.mjs
//
// Idempotent, and it never undoes a decision the owner made in the panel: a row
// that already exists keeps every value it has, and only the keys it is missing
// are filled in from the defaults. The defaults themselves live in
// src/lib/tariffs.js, so this script, the server and the pages read the same
// numbers.
import { readFileSync, writeFileSync, renameSync } from 'fs'
import {
  TARIFF_PLAN_DEFAULTS,
  PROMOTION_SERVICE_DEFAULTS,
  normalizeTariffPlan,
  normalizePromotionService,
  planEntitlements,
  paymentPurposeFor,
} from '../src/lib/tariffs.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = new Date().toISOString()
const DAY = 24 * 60 * 60 * 1000
const ago = (days) => new Date(Date.now() - days * DAY).toISOString()
const ahead = (days) => new Date(Date.now() + days * DAY).toISOString()

const brand =
  String((db.siteTexts || []).find((row) => row && row.key === 'brand.name')?.value || 'Market').trim() ||
  'Market'

/**
 * Defaults + whatever is already saved. A default row that the owner deleted
 * from the panel comes back (the page must never be left without a FREE plan),
 * but a row the owner edited keeps its values. Rows the owner created himself
 * stay at the end, untouched.
 */
function mergeByDefaults(existing, defaults, normalize) {
  const rows = (Array.isArray(existing) ? existing : []).filter(
    (row) => row && typeof row === 'object'
  )
  const saved = new Map(rows.map((row) => [String(row.id ?? row.slug ?? ''), row]))
  const defaultIds = new Set(defaults.map((row) => String(row.id)))

  const merged = defaults.map((fallback) => {
    const current = saved.get(String(fallback.id))
    if (!current) return normalize({ ...fallback, createdAt: now, updatedAt: now })
    // Existing values win; the default only fills the gaps.
    return normalize({ ...fallback, ...current, updatedAt: current.updatedAt || now })
  })

  const extras = rows
    .filter((row) => !defaultIds.has(String(row.id ?? row.slug ?? '')))
    .map((row) => normalize(row))

  return [...merged, ...extras]
}

db.tariffPlans = mergeByDefaults(db.tariffPlans, TARIFF_PLAN_DEFAULTS, normalizeTariffPlan)
db.promotionServices = mergeByDefaults(
  db.promotionServices,
  PROMOTION_SERVICE_DEFAULTS,
  normalizePromotionService
)

// ---------------------------------------------------------------------------
// The order log
//
// Orders are created by the site itself when a seller presses «Купити». The
// examples below exist only when the collection does not exist yet: they show
// the owner what each state looks like in the panel. No demo receipt is
// attached on purpose — a receipt is a bank document, and a fake one would open
// as a broken file.
// ---------------------------------------------------------------------------

const userByEmail = (email) =>
  (db.users || []).find(
    (user) => String(user.email || '').toLowerCase() === String(email).toLowerCase()
  )

const planBySlug = (slug) => db.tariffPlans.find((plan) => String(plan.slug) === String(slug))

const orderNumber = (index) => `MKT-10000${index}`

function makeOrder({ user, plan, status, createdAt, index }) {
  const snapshot = normalizeTariffPlan(plan)
  const entitlements = planEntitlements(snapshot)
  return {
    id: `seed-tariff-order-${index}`,
    number: orderNumber(index),
    userId: String(user.id),
    userName: user.name || '',
    userEmail: user.email || '',
    planId: snapshot.id,
    planName: snapshot.name,
    planSnapshot: snapshot,
    publications: entitlements.publications,
    durationDays: entitlements.durationDays,
    vipCount: entitlements.vipCount,
    topCount: entitlements.topCount,
    placementDays: entitlements.placementDays,
    priority: entitlements.priority,
    features: snapshot.features,
    price: snapshot.price,
    currency: snapshot.currency,
    paymentPurpose: paymentPurposeFor({ planName: snapshot.name, number: orderNumber(index), brand }),
    status,
    receiptId: '',
    createdAt,
    updatedAt: createdAt,
    receiptSentAt: null,
    reviewedAt: status === 'paid' || status === 'rejected' ? createdAt : null,
    reviewedBy: status === 'paid' || status === 'rejected' ? 'admin' : '',
    rejectReason: status === 'rejected' ? 'На картку не надійшла сума за цим замовленням' : '',
    paidAt: status === 'paid' ? createdAt : null,
    activatedAt: status === 'paid' ? createdAt : null,
    subscriptionId: status === 'paid' ? 'seed-tariff-subscription-1' : '',
    demo: true,
  }
}

if (!Array.isArray(db.tariffOrders)) {
  const olena = userByEmail('olena.kovalchuk@ukr.net')
  const ihor = userByEmail('ihor.melnyk@gmail.com')
  const maria = userByEmail('maria.hnatiuk@i.ua')
  const start = planBySlug('start')
  const standard = planBySlug('standard')

  const orders = []
  if (olena && start) {
    orders.push(
      makeOrder({ user: olena, plan: start, status: 'paid', createdAt: ago(12), index: 1 })
    )
  }
  if (ihor && standard) {
    orders.push(
      makeOrder({ user: ihor, plan: standard, status: 'awaiting_payment', createdAt: ago(1), index: 2 })
    )
  }
  if (maria && start) {
    orders.push(
      makeOrder({ user: maria, plan: start, status: 'rejected', createdAt: ago(4), index: 3 })
    )
  }
  db.tariffOrders = orders
}

// The package the paid example bought — so «Мій тариф» has something to show
// and the panel's subscription list is not empty.
if (!Array.isArray(db.tariffSubscriptions)) {
  const olena = userByEmail('olena.kovalchuk@ukr.net')
  const start = planBySlug('start')
  if (olena && start) {
    const entitlements = planEntitlements(normalizeTariffPlan(start))
    db.tariffSubscriptions = [
      {
        id: 'seed-tariff-subscription-1',
        userId: String(olena.id),
        orderId: 'seed-tariff-order-1',
        orderNumber: orderNumber(1),
        planId: start.id,
        planName: start.name,
        publicationsTotal: entitlements.publications,
        publicationsUsed: 1,
        vipTotal: entitlements.vipCount,
        vipUsed: 0,
        topTotal: entitlements.topCount,
        topUsed: 0,
        placementDays: entitlements.placementDays,
        priority: entitlements.priority,
        status: 'active',
        startsAt: ago(12),
        endsAt: ahead(18),
        pricePaid: start.price,
        currency: 'UAH',
        expiryNotified: false,
        createdAt: ago(12),
        updatedAt: ago(12),
        demo: true,
      },
    ]
    const users = Array.isArray(db.users) ? db.users : []
    const index = users.findIndex((row) => String(row.id) === String(olena.id))
    if (index !== -1) {
      users[index] = {
        ...users[index],
        tariffPlanId: start.id,
        tariffPlanName: start.name,
        tariffStartedAt: ago(12),
        tariffExpiresAt: ahead(18),
        updatedAt: now,
      }
      db.users = users
    }
  } else {
    db.tariffSubscriptions = []
  }
}

// The empty shelves the engine expects to find.
for (const key of ['orderReceipts', 'auditLog', 'adminNotifications', 'userNotifications', 'telegramOutbox']) {
  if (!Array.isArray(db[key])) db[key] = []
}

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

const plans = db.tariffPlans
const services = db.promotionServices
const price = (value) => `${Number(value) || 0} ₴`

console.log(
  `tariff plans ready: ${plans.length} (${plans
    .map(
      (plan) =>
        `${plan.name} ${price(plan.price)} / ${plan.listings} об’явл. / ${plan.durationDays || '∞'} дн. / ${plan.vipCount} VIP · ${plan.topCount} ТОП`
    )
    .join(', ')})`
)
console.log(
  `promotion services ready: ${services.length} (${services
    .map((service) => `${service.name} ${price(service.price)} / ${service.durationDays} дн`)
    .join(', ')})`
)
console.log(`orders in the log: ${db.tariffOrders.length}`)
console.log(`subscriptions: ${db.tariffSubscriptions.length}`)
