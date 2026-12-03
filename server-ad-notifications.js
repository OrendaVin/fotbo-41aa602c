// ── РЕКЛАМА › Telegram: the four PAID advertising events of the site ─────────
//
// The owner asked for one message on his phone for each of these, and for none
// of them to be announced twice:
//
//   VIP bought        👑  vip_purchase
//   ТОП bought        🚀  top_purchase
//   listing bumped    🔼  listing_boost
//   banner bought     🖼️  banner_purchase   (тов-баннер and «Банери на сайті»)
//
// THIS MODULE ADDS NO ORDER, NO PAYMENT AND NO PRICE. Every event is read from
// the rows the advertising modules already write — `promotions` (a VIP/ТОП/підняття
// that is switched on), `tariffPurchases` (a service bought on «Тарифи та
// просування»), `paymentRequests` (a card transfer) and `bannerOrders` (the
// тов-баннер) — reduced by `deriveAllAds()` in src/lib/myAds.js, which is the
// very same derivation «Моя реклама» and «Статистика реклами» print. So the phone,
// the cabinet and the panel can never tell three different stories about one
// purchase.
//
// WHY A DERIVED SCAN RATHER THAN A CALL IN EVERY PAYMENT FUNCTION. A VIP is
// switched on in three different places (paid from the balance, a card transfer
// confirmed in the panel's money desk, a placement bought on the tariffs page),
// and each of those would need its own line and its own key — three chances to
// miss one and three chances to announce the same order twice. Here ONE rule
// reads the result: an order whose money is `paid` and whose dedupe key is not
// in the journal yet becomes exactly one message. A new payment path added next
// month is announced without touching this file.
//
// THE RULES THIS FILE KEEPS
//   • money first. `paymentStatus === 'paid'` is the only door. A pending,
//     claimed, rejected or cancelled transfer is never announced — «Очікує
//     оплати» on the owner's phone would be a lie about money that has not
//     arrived. A placement included in a package has no payment of its own (the
//     package was paid for), so it is not announced either.
//   • one operation, one message. The key is `eventType + the order's id`
//     (`vip_purchase:promotion:<id>`). The journal in server-telegram.js refuses
//     a key it has seen, so a retried request, a restart, a re-confirmed payment
//     or a second scan cannot send a second message.
//   • nothing from before installation. The first scan writes a watermark
//     (now): orders paid before the bot was switched on are history the owner
//     already knows, and announcing a month of old purchases as they happen
//     would be a lie dressed as a notification.
//   • the tов-баннер is announced at the moment of confirmation (see
//     `queueBannerPurchase`, called by the order engine), not by the scan — and
//     both paths use the same key, so the scan finds it already journalled.
//   • a failure never costs a payment. Every call is wrapped: a Telegram problem
//     is logged and the purchase itself is already written by the caller.
//
// WHAT THE OWNER READS. Each message carries the fields he asked for: the order
// number, who bought it, what was bought, the paid amount with the base price
// and the discount when a campaign applied, the bought term, the window on the
// calendar and the moment of the operation — in Kyiv time, the timezone of the
// whole panel.

import { enqueueNotification } from './server-telegram.js'
import { deriveAllAds, findMyAd } from './src/lib/myAds.js'
import { pricingServiceDef } from './src/lib/promotionPricing.js'

// ---------------------------------------------------------------------------
// The store of this module — ONE row, the watermark. Nothing else is written.
// ---------------------------------------------------------------------------
export const AD_NOTIFICATION_STORE = 'adNotificationSync'

const SYNC_ID = 'ad_notifications'
const DEFAULT_INTERVAL_MS = 15_000
const FIRST_RUN_DELAY_MS = 2_500
const MAX_PER_RUN = 12

const str = (value, fallback = '') =>
  value === null || value === undefined ? fallback : String(value).trim() || fallback
const whole = (value) => Math.max(0, Math.round(Number(value) || 0))
const rowsOf = (db, key) => (Array.isArray(db?.[key]) ? db[key] : [])

// ---------------------------------------------------------------------------
// Which derived order fires which event
// ---------------------------------------------------------------------------

/**
 * The six paid services of the price list → the event type the bot announces.
 *
 * `highlight` («Виділення об’явлення») is deliberately absent: the owner's list
 * of six events does not include it, so it stays silent instead of arriving
 * under someone else's emoji.
 */
export const AD_EVENT_BY_SERVICE = {
  vip: 'vip_purchase',
  top: 'top_purchase',
  bump: 'listing_boost',
  product_banner: 'banner_purchase',
  site_banner: 'banner_purchase',
}

/** The event a derived ad order fires, or '' when it fires none. */
export const adEventOf = (order) => AD_EVENT_BY_SERVICE[str(order?.serviceType)] || ''

/** The dedupe key: one operation, one key, for ever. */
export const adNotifyKey = (order) => {
  const type = adEventOf(order)
  if (!type) return ''
  const id = str(order?.id)
  return id ? `${type}:${id}` : ''
}

/** When the money really arrived — the moment the message is filed under. */
const momentOf = (order) => str(order?.paidAt) || str(order?.createdAt)

// ---------------------------------------------------------------------------
// Who bought it — read from the row the derived order came from
// ---------------------------------------------------------------------------

/**
 * A derived id carries its source: `promotion:<id>`, `banner-order:<id>`,
 * `payment-request:<id>`, `service-purchase:<id>`. This is the reverse map, so
 * the buyer's name and contacts are read from the row that owns them instead of
 * being copied into a second place.
 */
const DERIVED_SOURCES = {
  'banner-order': 'bannerOrders',
  'banner-request': 'bannerRequests',
  'payment-request': 'paymentRequests',
  promotion: 'promotions',
  'service-purchase': 'tariffPurchases',
  'plan-allocation': 'promotionAllocations',
}

function sourceOf(db, derivedId) {
  const id = str(derivedId)
  const cut = id.indexOf(':')
  if (cut === -1) return { kind: '', row: null }
  const kind = id.slice(0, cut)
  const rawId = id.slice(cut + 1)
  const collection = DERIVED_SOURCES[kind]
  const row = collection
    ? rowsOf(db, collection).find((item) => str(item?.id) === rawId) || null
    : null
  return { kind, row }
}

/**
 * The buyer behind one order.
 *
 * A banner order is often placed by a GUEST: then name and phone are the only
 * identity there is, and they are printed as they were typed. A registered
 * buyer is resolved through `users`, so the message says «Ірина Коваль
 * (@iryna)» rather than a bare uuid.
 */
function partyOf(db, order) {
  const { row, kind } = sourceOf(db, order?.id)
  const users = rowsOf(db, 'users')
  const userId = str(row?.userId)
  const user = userId ? users.find((item) => str(item?.id) === userId) || null : null

  const name = str(row?.customerName) || str(row?.userName) || str(user?.name) || ''
  const login = str(user?.login)
  const phone = str(row?.phone)
  const email = str(row?.email) || str(row?.userEmail) || str(row?.contactEmail) || ''

  return {
    name: name || login,
    login,
    phone,
    email,
    userId: userId || str(user?.id),
    guest: !userId && (kind === 'banner-order' || kind === 'banner-request'),
  }
}

/** «Ірина Коваль (@iryna)» · «@iryna» · «Ірина Коваль» · '' */
function whoText(party) {
  const name = str(party.name)
  const login = str(party.login)
  if (name && login && name.toLowerCase() !== login.toLowerCase()) return `${name} (@${login})`
  if (login) return `@${login}`
  return name
}

// ---------------------------------------------------------------------------
// The message
// ---------------------------------------------------------------------------

/** «7 днів — до 12.12.2026, 14:32», or whichever half exists. */
function windowText(order) {
  const term = str(order.termLabel)
  const end = str(order.endsAtLabel)
  if (term && end) return `${term} — до ${end}`
  return term || (end ? `до ${end}` : '')
}

/** Where a banner is shown, in the words of the price list the owner edits. */
function placementText(order) {
  const code = str(order.serviceType) === 'product_banner' ? 'tv_banner' : str(order.serviceType)
  const def = pricingServiceDef(code)
  const label = str(order.serviceTitle) || str(def?.label) || 'Рекламна послуга'
  const hint = str(def?.hint)
  return hint ? `${label} — ${hint}` : label
}

/** The campaign: its title when it has one, its number otherwise. */
function campaignText(order, party) {
  const name = str(order.listingName)
  const buyer = str(party.name)
  const isBuyersName = name && buyer && name.toLowerCase() === buyer.toLowerCase()
  if (name && !isBuyersName) return name
  return `${str(order.serviceTitle) || 'Рекламна кампанія'} №${str(order.orderNumber)}`
}

/**
 * The amount and, when a campaign applied, what was saved on it. The buyer paid
 * the campaign price — printing only the base price would overstate the income,
 * printing only the final one would hide the discount the owner granted.
 */
function priceLines(order) {
  const lines = [`Сума оплати: ${str(order.totalAmountLabel, '0 ₴')}`]
  const saved = whole(order.discountAmount)
  if (saved > 0) {
    const base = str(order.basePriceLabel)
    lines.push(`Знижка: ${str(order.discountLabel, `−${saved} ₴`)}${base ? ` (базова ціна ${base})` : ''}`)
  }
  if (whole(order.totalAmount) === 0 && saved > 0) {
    lines.push('Акція покрила всю вартість — окремої оплати немає')
  }
  return lines
}

/**
 * The lines of one message, in the order the owner asked for them.
 *
 * No header is written here: the transport adds «👑 Куплено VIP-розміщення» from
 * the event table, so the emoji and the heading live in ONE place for the whole
 * site.
 */
function linesFor(db, order) {
  const party = partyOf(db, order)
  const who = whoText(party)
  const type = adEventOf(order)
  const lines = [`Замовлення: №${str(order.orderNumber, str(order.id))}`]

  if (type === 'banner_purchase') {
    lines.push(`Рекламодавець: ${who || 'Гість сайту'}`)
    const contacts = [party.phone, party.email].filter(Boolean)
    if (contacts.length) lines.push(`Контакти: ${contacts.join(' · ')}`)
    lines.push(`Акаунт: ${party.userId ? `зареєстрований користувач${party.login ? ` (@${party.login})` : ''}` : 'гість сайту, без акаунта'}`)
    lines.push(`Рекламна кампанія: ${campaignText(order, party)}`)
    lines.push(`Місце розміщення: ${placementText(order)}`)
    const window = windowText(order)
    if (window) lines.push(`Строк розміщення: ${window}`)
    lines.push(...priceLines(order))
    const target = str(order.targetUrl)
    if (target) lines.push(`Перехід: ${target}`)
    lines.push(`Дата й час операції: ${str(order.paidAtLabel) || str(order.createdAtLabel) || '—'}`)
    return lines
  }

  // VIP · ТОП · підняття — a listing was promoted.
  if (who) lines.push(`Користувач: ${who}`)
  const listing = str(order.listingName)
  if (listing) lines.push(`Оголошення: ${listing}`)
  const listingId = str(order.listingId)
  if (listingId) lines.push(`ID оголошення: ${listingId}`)
  lines.push(...priceLines(order))

  const window = windowText(order)
  const termLabel =
    type === 'vip_purchase'
      ? 'Строк розміщення VIP'
      : type === 'top_purchase'
        ? 'Строк просування ТОП'
        : 'Строк підняття'
  if (window) lines.push(`${termLabel}: ${window}`)
  lines.push(`Дата й час операції: ${str(order.paidAtLabel) || str(order.createdAtLabel) || '—'}`)
  return lines
}

// ---------------------------------------------------------------------------
// Announcing one order
// ---------------------------------------------------------------------------

/**
 * Announce ONE paid advertising order.
 *
 * Refuses anything that is not a paid advertisement of the four announced kinds,
 * so it is safe to hand it any row: an unpaid transfer, a slot that came inside
 * a package and a «виділення» all answer `{ skipped: … }` and write nothing.
 *
 * Returns `{ skipped }`, or the transport's answer: `{ queued, duplicate,
 * status, eventType, dedupeKey }`.
 */
export function emitPaidAdOrder(deps, order, { now = Date.now() } = {}) {
  const type = adEventOf(order)
  if (!order || !type) return { skipped: 'not-advert' }
  if (str(order.paymentStatus) !== 'paid') return { skipped: 'unpaid' }
  if (order.includedInPlan) return { skipped: 'included-in-plan' }

  const key = adNotifyKey(order)
  if (!key) return { skipped: 'no-id' }

  const db = deps.readDb()
  const rawId = str(order.id).slice(str(order.id).indexOf(':') + 1)
  const party = partyOf(db, order)

  const answer = enqueueNotification(deps, {
    eventType: type,
    entityType: 'ad_order',
    entityId: str(order.id),
    userId: party.userId,
    orderId: rawId,
    lines: linesFor(db, order),
    dedupeKey: key,
    // Filed under the moment the money arrived, so the delivery log reads in the
    // order things really happened.
    createdAt: momentOf(order) || new Date(now).toISOString(),
  })

  return {
    queued: answer.queued === true,
    duplicate: answer.duplicate === true,
    status: answer.status || '',
    reason: answer.reason || '',
    eventType: type,
    dedupeKey: key,
    notificationId: answer.notification?.id || '',
  }
}

/** One derived order of the whole site, by its derived id. */
export function derivedAdOrder(db, derivedId, { now = Date.now() } = {}) {
  const feed = deriveAllAds(db, { now })
  return findMyAd(feed.orders, derivedId)
}

/**
 * The тов-баннер, announced the moment the owner confirms the money.
 *
 * Called by the order engine (`performAdOrderAction` → confirm) which is the ONE
 * place a confirmed banner is written. It runs on the SAME database object the
 * transaction is already building, so the message is written inside that one
 * write — and if the caller's write is ever lost, the scan below announces the
 * order on its next pass with the very same dedupe key: at most one message,
 * never two.
 *
 * Returns the transport's answer, or null when the order could not be read.
 */
export function queueBannerPurchase(db, orderRow) {
  const id = str(orderRow?.id)
  if (!id) return null
  try {
    const derived = derivedAdOrder(db, `banner-order:${id}`)
    if (!derived) return null
    // The transaction's own db: `readDb` hands the caller's object back and
    // `writeDb` has nothing of its own to store — the caller persists the row.
    return emitPaidAdOrder({ readDb: () => db, writeDb: () => {} }, derived)
  } catch (err) {
    console.error('[ad-notifications] banner notice failed:', err?.message || err)
    return null
  }
}

// ---------------------------------------------------------------------------
// The scan: everything paid since installation, announced once
// ---------------------------------------------------------------------------

function syncRowOf(db) {
  return rowsOf(db, AD_NOTIFICATION_STORE).find((row) => str(row?.id) === SYNC_ID) || null
}

/** What the scan has done so far — for a check, a log line or a debug screen. */
export function adNotificationSyncState(db) {
  const row = syncRowOf(db || {})
  return {
    startedAt: str(row?.startedAt),
    lastEmittedAt: str(row?.lastEmittedAt),
    emitted: whole(row?.emitted),
  }
}

/**
 * Announce every paid advertising order that has not been announced yet.
 *
 * Called on a timer (see `startAdNotificationSync`) and never by a request that
 * a visitor is waiting for: it reads the whole advertising feed and writes one
 * journal row per new order. Idempotent — a second call straight after the first
 * finds nothing new and writes nothing.
 */
export function syncPaidAdNotifications(deps, { now = Date.now(), limit = MAX_PER_RUN } = {}) {
  if (!deps || typeof deps.readDb !== 'function' || typeof deps.writeDb !== 'function') {
    return { ok: false, error: 'Немає доступу до бази', recorded: 0, queued: 0, duplicates: 0 }
  }

  const at = new Date(now).toISOString()
  const opening = deps.readDb()
  const state = syncRowOf(opening)

  // THE FIRST RUN ONLY SETS THE WATERMARK. Orders paid before the bot existed
  // are not news; announcing them now would put a month of old purchases on the
  // owner's phone in one minute, and every message would be late.
  if (!state) {
    const db = deps.readDb()
    db[AD_NOTIFICATION_STORE] = [
      { id: SYNC_ID, startedAt: at, baselineAt: at, lastEmittedAt: '', emitted: 0 },
      ...rowsOf(db, AD_NOTIFICATION_STORE),
    ]
    deps.writeDb(db)
    return { ok: true, baseline: true, startedAt: at, recorded: 0, queued: 0, duplicates: 0 }
  }

  const startedAt = str(state.startedAt) || at
  const feed = deriveAllAds(opening, { now })

  const candidates = feed.orders
    .filter((order) => adEventOf(order) && str(order.paymentStatus) === 'paid' && !order.includedInPlan)
    // Only what happened after installation: `paidAt` is the moment the money
    // arrived, `createdAt` the moment the placement was switched on for a
    // purchase paid from the balance.
    .filter((order) => {
      const moment = momentOf(order)
      return Boolean(moment) && moment >= startedAt
    })
    .sort((a, b) => momentOf(a).localeCompare(momentOf(b)))

  let recorded = 0
  let queued = 0
  let duplicates = 0
  let muted = 0
  const errors = []

  for (const order of candidates) {
    if (recorded >= limit) break
    try {
      const answer = emitPaidAdOrder(deps, order, { now })
      if (answer.duplicate) {
        duplicates += 1
        continue
      }
      if (answer.status) {
        recorded += 1
        if (answer.queued) queued += 1
        if (answer.status === 'muted') muted += 1
      }
    } catch (err) {
      errors.push(`${order.id}: ${err?.message || err}`)
      console.error('[ad-notifications] announce failed:', order?.id, err?.message || err)
    }
  }

  // The counter is written only when something was really recorded, so a quiet
  // pass does not rewrite db.json every fifteen seconds.
  if (recorded > 0) {
    const db = deps.readDb()
    const rows = rowsOf(db, AD_NOTIFICATION_STORE)
    const index = rows.findIndex((row) => str(row?.id) === SYNC_ID)
    if (index !== -1) {
      rows[index] = {
        ...rows[index],
        lastEmittedAt: at,
        emitted: whole(rows[index].emitted) + recorded,
      }
      db[AD_NOTIFICATION_STORE] = rows
      deps.writeDb(db)
    }
  }

  return {
    ok: true,
    baseline: false,
    scanned: candidates.length,
    recorded,
    queued,
    muted,
    duplicates,
    errors,
  }
}

// ---------------------------------------------------------------------------
// The timer
// ---------------------------------------------------------------------------

let timer = null
let firstTimer = null
let started = false
let running = false

function tick(deps) {
  if (running) return
  running = true
  try {
    const summary = syncPaidAdNotifications(deps)
    if (summary.recorded > 0) {
      console.log(
        `[ad-notifications] announced ${summary.recorded} paid advertising order(s)` +
          (summary.queued ? `, ${summary.queued} queued for Telegram` : '')
      )
    }
  } catch (err) {
    console.error('[ad-notifications] scan failed:', err?.message || err)
  } finally {
    running = false
  }
}

/**
 * Start the scan: once shortly after boot (so a restart delivers what was paid
 * while the server was down) and then every fifteen seconds.
 *
 * `unref()` on both timers: a script that requires this module must be able to
 * finish. Calling it twice is a no-op.
 */
export function startAdNotificationSync(deps, options = {}) {
  if (started) return { started: false, already: true }
  if (!deps || typeof deps.readDb !== 'function' || typeof deps.writeDb !== 'function') {
    return { started: false, error: 'Немає доступу до бази' }
  }
  started = true

  const intervalMs = Math.max(5_000, Math.round(Number(options.intervalMs) || DEFAULT_INTERVAL_MS))
  const firstDelayMs = Math.max(0, Math.round(Number(options.firstDelayMs ?? FIRST_RUN_DELAY_MS)))

  firstTimer = setTimeout(() => tick(deps), firstDelayMs)
  if (typeof firstTimer.unref === 'function') firstTimer.unref()
  timer = setInterval(() => tick(deps), intervalMs)
  if (typeof timer.unref === 'function') timer.unref()

  return { started: true, intervalMs }
}

/** Stop the scan (tests, shutdown). */
export function stopAdNotificationSync() {
  if (firstTimer) clearTimeout(firstTimer)
  if (timer) clearInterval(timer)
  firstTimer = null
  timer = null
  started = false
  running = false
}
