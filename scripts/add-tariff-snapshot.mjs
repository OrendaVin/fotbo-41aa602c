// Freezes the conditions of every order that was created before orders carried
// a snapshot of their own package.
//
//   node scripts/add-tariff-snapshot.mjs          # show what would change
//   node scripts/add-tariff-snapshot.mjs --write  # save the changes
//
// Why this exists. A paid order must keep the price, the quota, the term and
// the bundled VIP/ТОП it was bought with — the owner is free to re-price a
// package tomorrow, and that must never reach backwards into an invoice the
// buyer already paid. New orders carry `planSnapshot` (see buildOrder in
// server-tariff-routes.js); older rows were written when the order itself was
// the only record of those numbers.
//
// So the migration copies the numbers the ORDER already holds into the shape
// the engine reads today. Two rules make it safe to run any number of times:
//
//   • it never overwrites a snapshot that is already frozen — the earliest
//     conditions win, because that is what the buyer agreed to;
//   • it never invents money. A row with no price at all is reported for the
//     owner to check by hand instead of being given one.
//
// It touches `tariffOrders` only: no subscription, no allowance and no balance
// is recalculated — activation has already happened (or has not) and this
// script has no business changing that.
import { readFileSync, writeFileSync, renameSync } from 'fs'

import { normalizeTariffPlan, planEntitlements, paymentPurposeFor } from '../src/lib/tariffs.js'

const DB_PATH = 'db.json'
const WRITE = process.argv.includes('--write')

const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const orders = Array.isArray(db.tariffOrders) ? db.tariffOrders : []
const plans = Array.isArray(db.tariffPlans) ? db.tariffPlans : []

const planOf = (order) =>
  plans.map(normalizeTariffPlan).find((plan) => plan.id === String(order.planId || '')) || null

const brand =
  String(
    (Array.isArray(db.siteTexts) ? db.siteTexts : []).find((row) => row && row.key === 'brand.name')
      ?.value || 'Market'
  ).trim() || 'Market'

const whole = (value) => Math.max(0, Math.round(Number(value) || 0))

/** Human names for the fields this migration may add. */
const LABELS = {
  publications: 'кількість публікацій',
  durationDays: 'термін дії',
  vipCount: 'кількість VIP',
  topCount: 'кількість ТОП',
  placementDays: 'тривалість розміщення',
  priority: 'пріоритетне просування',
  features: 'перелік переваг',
  currency: 'валюта',
  userId: 'власник замовлення',
  subscriptionId: 'прив’язка до пакета',
  paymentPurpose: 'призначення платежу',
  idempotencyKey: 'ключ повторної відправки',
}

/**
 * The snapshot an order keeps.
 *
 * The order's own fields come first: the price on the invoice, the quota that
 * was credited and the term that was promised are exactly what the buyer paid
 * for. The package row is only consulted for what an old order never stored
 * (the feature lines, the placement length), and only when it still describes
 * the same deal — a row that has since been re-priced is not a source of truth
 * for an invoice already issued.
 */
function snapshotFor(order, plan) {
  const price = whole(order.price)
  const sameDeal = Boolean(plan) && whole(plan.price) === price
  const source = sameDeal ? { ...plan } : {}

  return normalizeTariffPlan({
    ...source,
    id: order.planId || source.id || 'plan',
    slug: order.planId || source.slug || 'plan',
    name: order.planName || source.name || String(order.planId || 'Тариф'),
    price,
    currency: order.currency || source.currency || 'UAH',
    listings: whole(order.publications) || whole(source.listings),
    durationDays: order.durationDays ?? source.durationDays,
    vipCount: order.vipCount ?? source.vipCount,
    topCount: order.topCount ?? source.topCount,
    placementDays: order.placementDays ?? source.placementDays,
    priority: order.priority === true || (order.priority === undefined && source.priority === true),
    features: Array.isArray(order.features) && order.features.length ? order.features : source.features,
    active: true,
    sortOrder: source.sortOrder ?? 99,
  })
}

const changed = []
const warnings = []

for (const order of orders) {
  const plan = planOf(order)
  const before = JSON.stringify(order)
  const label = `${order.number || order.id || '(без номера)'} · ${order.planName || order.planId || '—'}`

  // Money first: an invoice without an amount cannot be paid and must not be
  // given one by a script. The owner is told, and the row keeps its history.
  if (order.price === undefined || order.price === null) {
    warnings.push(`${label}: у замовленні немає суми — перевірте вручну, нічого не додано`)
    continue
  }

  const snapshot = snapshotFor(order, plan)
  const entitlements = planEntitlements(snapshot)
  const needsSnapshot =
    !order.planSnapshot || typeof order.planSnapshot !== 'object' || !order.planSnapshot.listings

  if (needsSnapshot) order.planSnapshot = snapshot

  // The fields the invoice and the panel read directly. Filled only where they
  // are missing, so a frozen number is never re-derived from a changed package.
  const fill = (key, value) => {
    if (order[key] !== undefined && order[key] !== null && order[key] !== '') return
    order[key] = value
  }
  fill('publications', entitlements.publications)
  fill('durationDays', entitlements.durationDays)
  fill('vipCount', entitlements.vipCount)
  fill('topCount', entitlements.topCount)
  fill('placementDays', entitlements.placementDays)
  if (order.priority === undefined) order.priority = entitlements.priority
  if (!Array.isArray(order.features) || !order.features.length) order.features = snapshot.features
  fill('currency', snapshot.currency)
  fill('userId', order.userId || '')
  fill('subscriptionId', '')
  // The payment purpose is printed on the invoice and quoted in the transfer.
  // recompute it only when the row has none, so a buyer's own screenshot and the
  // stored order always agree.
  fill('paymentPurpose', paymentPurposeFor({ planName: order.planName, number: order.number, brand }))
  if (order.idempotencyKey === undefined) order.idempotencyKey = ''

  // What a paid order should have handed over. Nothing is created here — this is
  // the report the owner reads when a package looks missing in the cabinet.
  if (String(order.status) === 'paid') {
    const subscription = (Array.isArray(db.tariffSubscriptions) ? db.tariffSubscriptions : []).find(
      (row) =>
        String(row.orderId) === String(order.id) ||
        (Array.isArray(row.orderIds) && row.orderIds.some((id) => String(id) === String(order.id)))
    )
    if (!subscription) {
      warnings.push(`${label}: оплачено, але пакета в акаунті немає — перевірте вручну`)
    }
  }

  if (JSON.stringify(order) !== before) {
    // Which keys actually moved — the report names them instead of guessing, so
    // the owner can see that a paid invoice was left exactly as it was.
    const previous = JSON.parse(before)
    const keys = Object.keys(order).filter(
      (key) => JSON.stringify(previous[key]) !== JSON.stringify(order[key])
    )
    changed.push({
      label,
      what: keys
        .map((key) =>
          key === 'planSnapshot' ? 'знімок умов пакета' : LABELS[key] || key
        )
        .join(', '),
    })
  }
}

for (const note of warnings) console.log(`  ! ${note}`)
for (const row of changed) {
  console.log(`  · ${row.label} — додано: ${row.what || 'відсутні поля'}`)
}

if (!changed.length) {
  console.log(`Замовлень: ${orders.length}. Усі вже мають зафіксовані умови — змін не потрібно.`)
} else if (WRITE) {
  const tmp = `${DB_PATH}.snapshot-tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_PATH)
  console.log(`Оновлено замовлень: ${changed.length} із ${orders.length}. Умови зафіксовано.`)
} else {
  console.log(
    `Буде оновлено замовлень: ${changed.length} із ${orders.length}. Запустіть із --write, щоб зберегти.`
  )
}

if (warnings.length) process.exitCode = 0
