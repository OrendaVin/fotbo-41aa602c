// Tariffs, orders, receipts and activation — the money side of the marketplace.
//
// The whole purchase, as the server sees it:
//
//   1. the seller names a PACKAGE (never a price) — the amount, the term and
//      the bundled placements are read from the owner's row in `tariffPlans`;
//   2. the server freezes those numbers into an ORDER (`tariffOrders`) and
//      writes the payment purpose itself, so the invoice the buyer sees and the
//      sum the owner checks can never drift apart;
//   3. the buyer transfers the money to the owner's card and attaches a receipt
//      (`orderReceipts`, stored OUTSIDE the public folder and served only to the
//      buyer and to the panel);
//   4. the owner confirms it in the panel. Confirming is the ONLY place a
//      package becomes real: publications and VIP/ТОП placements are credited,
//      the term starts, the account gets its plan and both sides are notified.
//
// Two promises this module keeps:
//   • nothing is credited twice — an order that is already paid is never
//     activated again, whatever the panel or the browser sends;
//   • a paid order keeps the conditions it was created with. Changing a price
//     or a quota in the panel changes the packages on sale, never the orders
//     already bought.
//
// Besides the order itself, three books are kept in step:
//   `tariffOrderEvents`    — one line per step (created, receipt, submitted,
//                            confirmed, rejected, cancelled) — the panel's
//                            journal of what happened to an order;
//   `promotionAllocations` — one row per bundled VIP/ТОП placement. Confirming
//                            a payment hands them over as `available`; the
//                            seller spends one on a listing he chose, and the
//                            rest expire with the package;
//   `listingQuotaLedger`   — what a confirmed order credited to the publication
//                            allowance, next to the rows every publication and
//                            deletion writes.
// Activation and rejection each happen in ONE read-modify-write with no `await`
// in between, so a double click, a retried request or a replayed panel action
// can never credit the same order twice.
//
// The module owns no server state: `registerTariffRoutes` receives the helpers
// server.js already has (db read/write, the signed-in user, the admin session,
// the listing lookup), so each of those keeps exactly one implementation.

import { existsSync, mkdirSync, unlinkSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { randomUUID } from 'crypto'
import multer from 'multer'

import {
  FREE_LISTINGS,
  normalizeTariffPlan,
  normalizePromotionService,
  tariffPlansOf,
  planById,
  planEntitlements,
  paymentPurposeFor,
  publicOrder,
  isOpenOrder,
  orderStatusLabel,
  subscriptionBalance,
  subscriptionIsLive,
  featureLines,
  plural,
} from './src/lib/tariffs.js'

import {
  publicationState,
  activeSubscriptionOf,
  consumePlacement,
  placementState,
} from './server-listing-quota.js'

// The campaign engine of РЕКЛАМА › Акції та знижки: the base price goes in, the
// price of this moment comes out, and the amount actually charged is kept with
// the purchase. One implementation for every door that sells an advertising
// service.
import { adSnapshotFor, quoteAdPrice, recordAdPriceSnapshot } from './server-ad-promotions.js'

// The fields a paid placement stamps on a listing — the same shape the wallet
// route and the card confirmation write, so one listing row never carries two
// different ideas of «when does my VIP end».
import { placementFields } from './src/lib/listingTiers.js'

// The sender itself. Saving the bot is the moment the whole queue may become
// deliverable, so the save route hands it over instead of waiting for the next
// background tick (see adminTelegramSettingsSaveRoute below). `settingsOf` is
// the ONE resolver of the bot's token — the TELEGRAM_BOT_TOKEN environment
// variable first, then the token the owner pasted in the panel.
import {
  DEFAULT_TELEGRAM_SETTINGS,
  deliverPending,
  normalizeBotToken,
  safeSettings,
  settingsOf,
} from './server-telegram.js'

import {
  RECEIPT_MAX_BYTES,
  RECEIPT_FORMAT_MESSAGE,
  receiptTypeForName,
  receiptStorageName,
  receiptDisplayName,
  verifyReceiptFile,
  safeReceiptPath,
  allowedReceiptType,
  receiptUploadErrorMessage,
  sweepOrphanReceipts,
} from './server-receipts.js'

const __dirname = dirname(fileURLToPath(import.meta.url))

// --- Collections ------------------------------------------------------------
const PLANS = 'tariffPlans'
const SERVICES = 'promotionServices'
const PURCHASES = 'tariffPurchases'
const ORDERS = 'tariffOrders'
const RECEIPTS = 'orderReceipts'
const SUBSCRIPTIONS = 'tariffSubscriptions'
const PAYMENT_SETTINGS = 'paymentSettings'
const TELEGRAM_SETTINGS = 'telegramSettings'
const TELEGRAM_OUTBOX = 'telegramOutbox'
const AUDIT = 'auditLog'
const ADMIN_NOTICES = 'adminNotifications'
const USER_NOTICES = 'userNotifications'
const PROMOTIONS = 'promotions'
// Read-only here: a notification names a person, and a name has to be looked up.
const USERS = 'users'
// The three books the money side keeps besides the order itself:
//   EVENTS      — one line per step of an order (created, receipt, submitted,
//                 confirmed, rejected, cancelled), which is what the panel reads;
//   ALLOCATIONS — one row per VIP/ТОП placement a paid package handed over. A
//                 placement is a thing with a state, not just a number: it can
//                 only be spent by the seller on a listing he chose;
//   LEDGER      — what a confirmed order credited to the publication allowance.
const EVENTS = 'tariffOrderEvents'
const ALLOCATIONS = 'promotionAllocations'
const LEDGER = 'listingQuotaLedger'
const QUOTA = 'listingQuota'

// Receipts never live in public/uploads: a bank receipt is between the buyer
// and the owner. They are streamed back through a guarded route instead.
// Everything about the FILE itself — which formats are accepted, how it is
// named, whether the bytes really are what the name claims, how a stored name is
// turned back into a path — lives in `server-receipts.js`, so this module only
// decides WHO may attach a slip to WHICH order.
const RECEIPTS_DIR = join(__dirname, 'storage', 'receipts')
if (!existsSync(RECEIPTS_DIR)) mkdirSync(RECEIPTS_DIR, { recursive: true })

const receiptUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, RECEIPTS_DIR),
    filename: (_req, file, cb) => cb(null, receiptStorageName(file.originalname)),
  }),
  limits: { fileSize: RECEIPT_MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    // The browser's opinion of the type is only used to refuse early: the real
    // check happens on the bytes once the file is on disk (see verifyReceiptFile).
    const expected = receiptTypeForName(file.originalname) // '' when the extension is not allowed
    const mime = String(file.mimetype || '')
    const okMime = Boolean(expected) && (mime === expected || mime === 'application/octet-stream')
    if (!expected || !okMime) return cb(new Error(RECEIPT_FORMAT_MESSAGE))
    cb(null, true)
  },
})

let deps = null

const nowIso = () => new Date().toISOString()
const whole = (value) => Math.max(0, Math.round(Number(value) || 0))
const rowsOf = (db, key) => (Array.isArray(db[key]) ? db[key] : [])
const DAY_MS = 24 * 60 * 60 * 1000

/** Drop a file multer has just written, when the request turned out to be a repeat. */
function removeUpload(path) {
  try {
    if (path && existsSync(path)) unlinkSync(path)
  } catch (error) {
    /* the file stays on disk; the order's row is what matters */
  }
}

const addDays = (iso, days) => new Date(new Date(iso).getTime() + whole(days) * DAY_MS).toISOString()

/** «599 ₴» — money the way the whole site prints it. */
const money = (value) => `${whole(value).toLocaleString('uk-UA')} ₴`

/** The site's own name, for the payment purpose and the notifications. */
function brandName(db) {
  const row = rowsOf(db, 'siteTexts').find((item) => item && item.key === 'brand.name')
  return String(row?.value || 'Market').trim() || 'Market'
}

// ===========================================================================
// The owner's setting rows
// ===========================================================================

/** Bank details a transfer goes to. Edited in the panel, never in code. */
export function paymentSettingsOf(db) {
  const row = rowsOf(db, PAYMENT_SETTINGS)[0] || {}
  return {
    id: row.id || 'payment',
    cardNumber: String(row.cardNumber || ''),
    recipientName: String(row.recipientName || row.cardHolder || ''),
    iban: String(row.iban || ''),
    bankName: String(row.bankName || ''),
    instructions: String(row.instructions || ''),
    updatedAt: row.updatedAt || null,
  }
}

function savePaymentSettings(db, patch = {}) {
  const current = paymentSettingsOf(db)
  const next = {
    ...current,
    cardNumber: String(patch.cardNumber ?? current.cardNumber).replace(/[^\d ]/g, '').trim().slice(0, 29),
    recipientName: String(patch.recipientName ?? current.recipientName).trim().slice(0, 120),
    iban: String(patch.iban ?? current.iban).replace(/[^\w ]/g, '').trim().toUpperCase().slice(0, 42),
    bankName: String(patch.bankName ?? current.bankName).trim().slice(0, 120),
    instructions: String(patch.instructions ?? current.instructions).slice(0, 2000),
    updatedAt: nowIso(),
  }
  const rows = rowsOf(db, PAYMENT_SETTINGS)
  const index = rows.findIndex((row) => String(row.id) === String(next.id))
  if (index === -1) db[PAYMENT_SETTINGS] = [...rows, next]
  else {
    rows[index] = next
    db[PAYMENT_SETTINGS] = rows
  }
  return next
}

/**
 * The Telegram bot settings, as this module needs them.
 *
 * The token may be saved two ways: in the TELEGRAM_BOT_TOKEN environment
 * variable (a server operator), or in the panel field «Токен бота» which writes
 * `telegramSettings.botToken` on the server — resolved once by `settingsOf` in
 * server-telegram.js, the one place that knows where the token comes from.
 * Everything else that belongs to the owner's configuration (the switch, the
 * chat id, which events are announced, the retry policy) stays in the same row.
 */
export function telegramSettingsOf(db) {
  const settings = settingsOf(db)
  const row = rowsOf(db, TELEGRAM_SETTINGS)[0] || {}
  return { id: row.id || 'telegram', ...settings, updatedAt: row.updatedAt || null }
}

/**
 * What the panel is allowed to receive: every switch, the chat id, whether the
 * environment holds a token and its last four characters — never the token.
 */
function publicTelegramSettings(db) {
  const row = rowsOf(db, TELEGRAM_SETTINGS)[0] || {}
  return { id: row.id || 'telegram', ...safeSettings(settingsOf(db)), updatedAt: row.updatedAt || null }
}

/**
 * Save the owner's switches — and, when one is handed over, the token.
 *
 * The token is a secret, so nothing here removes it by accident: saving the
 * switches keeps whatever token is already stored. It moves only on an explicit
 * act — a valid token in `botToken`, or `clearToken: true` to remove it. (The
 * panel has its own route for the token; this one accepts it as well so the
 * settings endpoint stays complete.)
 */
function saveTelegramSettings(db, patch = {}) {
  // No row yet? Start from the defaults (bot ON, every event ON) instead of an
  // empty object — a first save must never be the reason notifications are off.
  const current = rowsOf(db, TELEGRAM_SETTINGS)[0] || DEFAULT_TELEGRAM_SETTINGS
  const next = {
    ...current,
    id: current.id || 'telegram',
    enabled: patch.enabled === undefined ? current.enabled === true : patch.enabled === true,
    adminChatId: String(patch.adminChatId ?? current.adminChatId ?? '')
      .replace(/[^\d-]/g, '')
      .slice(0, 24),
    updatedAt: nowIso(),
  }
  // THE STORED TOKEN SURVIVES A SAVE. Editing the switches must never make the
  // bot go silent, and the row is the only place a token pasted in the panel
  // lives.
  if (current.botToken) next.botToken = current.botToken
  if (patch.clearToken === true) delete next.botToken
  else if (patch.botToken !== undefined) {
    const clean = normalizeBotToken(patch.botToken)
    if (clean) next.botToken = clean
  }

  const flags = [
    'notifyOnVip',
    'notifyOnTop',
    'notifyOnBoost',
    'notifyOnTopup',
    'notifyOnRegistration',
    'notifyOnBanner',
    'notifyOnOrder',
    'notifyOnReceipt',
    'notifyOnApprove',
    'notifyOnReject',
    'notifyOnExpiry',
  ]
  for (const key of flags) {
    if (patch[key] !== undefined) next[key] = patch[key] === true
  }
  if (patch.retryLimit !== undefined) next.retryLimit = whole(patch.retryLimit)
  if (patch.retryBackoffMs !== undefined) next.retryBackoffMs = whole(patch.retryBackoffMs)

  const rows = rowsOf(db, TELEGRAM_SETTINGS)
  const index = rows.findIndex((row) => String(row.id) === String(next.id))
  if (index === -1) db[TELEGRAM_SETTINGS] = [...rows, next]
  else {
    rows[index] = next
    db[TELEGRAM_SETTINGS] = rows
  }
  return next
}

// ===========================================================================
// Audit log and notifications
// ===========================================================================

/** Every decision about money leaves a line behind. */
function audit(db, { actorId = 'system', actorRole = 'system', action, entity, entityId = '', details = '' } = {}) {
  const row = {
    id: randomUUID(),
    actorId: String(actorId),
    actorRole: String(actorRole),
    action: String(action || ''),
    entity: String(entity || ''),
    entityId: String(entityId || ''),
    details: String(details || '').slice(0, 2000),
    createdAt: nowIso(),
  }
  db[AUDIT] = [row, ...rowsOf(db, AUDIT)].slice(0, 3000)
  return row
}

/**
 * How a person is named in a notification.
 *
 * An owner reading his phone at breakfast needs «Олена Ковальчук», not a
 * 36-character account id. The lookup goes through the account row and falls
 * back to the id only when the account itself is gone, so a notice is never
 * nameless.
 */
function personLabel(db, userId) {
  const id = String(userId || '')
  const user = rowsOf(db, USERS).find((row) => String(row.id) === id)
  const name = String(user?.name || user?.login || user?.email || '').trim()
  return name || (id ? `акаунт ${id.slice(0, 8)}` : 'акаунт')
}

/** The message body of one Telegram notification (also shown in the panel). */
function orderMessage(db, order, kind) {
  const brand = brandName(db)
  const statusLine = orderStatusLabel(order.status)
  const lines = [
    `${kind} ${brand.toUpperCase()}`,
    '',
    `Номер замовлення: №${order.number}`,
    `Користувач: ${order.userName || order.userEmail || order.userId}`,
    `Обраний тариф: ${order.planName}`,
    `Кількість публікацій: ${whole(order.publications)}`,
    `Термін дії: ${whole(order.durationDays) > 0 ? `${whole(order.durationDays)} дн.` : 'без обмеження'}`,
    `Вартість: ${money(order.price)}`,
  ]
  if (whole(order.vipCount) || whole(order.topCount)) {
    lines.push(`Розміщення: ${whole(order.vipCount)} VIP · ${whole(order.topCount)} ТОП`)
  }
  lines.push(`Статус: ${statusLine}`)
  lines.push(`Квитанція: ${order.receiptId ? 'прикріплена' : 'не прикріплена'}`)
  return lines.join('\n')
}

/**
 * Tell the owner, through both doors at once: a row the panel lists, and a row
 * in the Telegram queue that the bot sends out (see server-telegram.js).
 */
function notifyAdmin(db, { type, title, body, orderId = '', receiptId = '', flag = true }) {
  const settings = telegramSettingsOf(db)
  const wanted = flag !== false
  const notice = {
    id: randomUUID(),
    type: String(type || 'tariff'),
    title: String(title || ''),
    body: String(body || ''),
    orderId: String(orderId || ''),
    receiptId: String(receiptId || ''),
    read: false,
    telegram: 'skipped',
    createdAt: nowIso(),
  }
  db[ADMIN_NOTICES] = [notice, ...rowsOf(db, ADMIN_NOTICES)].slice(0, 1000)

  if (wanted && settings.enabled && settings.botToken && settings.adminChatId) {
    const queued = {
      id: randomUUID(),
      noticeId: notice.id,
      chatId: settings.adminChatId,
      text: String(body || title || ''),
      orderId: String(orderId || ''),
      receiptId: String(receiptId || ''),
      status: 'queued',
      attempts: 0,
      error: '',
      createdAt: nowIso(),
      sentAt: null,
    }
    db[TELEGRAM_OUTBOX] = [queued, ...rowsOf(db, TELEGRAM_OUTBOX)].slice(0, 1000)
    notice.telegram = 'queued'
  }
  return notice
}

/** Tell the buyer — the cabinet reads these. */
function notifyUser(db, { userId, type, title, body, orderId = '' }) {
  const notice = {
    id: randomUUID(),
    userId: String(userId || ''),
    type: String(type || 'tariff'),
    title: String(title || ''),
    body: String(body || ''),
    orderId: String(orderId || ''),
    read: false,
    createdAt: nowIso(),
  }
  db[USER_NOTICES] = [notice, ...rowsOf(db, USER_NOTICES)].slice(0, 2000)
  return notice
}

// ===========================================================================
// The order's journal, its placements and its allowance
// ===========================================================================

/**
 * One line of an order's history.
 *
 * Every step of a purchase writes one: the invoice was created, a receipt was
 * attached, the buyer submitted it for review, the owner confirmed or rejected
 * it, the order was cancelled. The panel lists these lines for a single order,
 * so «що з цим замовленням сталося» is answered by the database rather than by
 * memory. Newest line first, ready for the list.
 */
function addOrderEvent(
  db,
  order,
  type,
  { actorType = 'system', actorId = 'system', message = '', meta = {}, at } = {}
) {
  const event = {
    id: randomUUID(),
    orderId: String(order.id),
    orderNumber: String(order.number || ''),
    userId: String(order.userId || ''),
    type: String(type || ''),
    actorType: String(actorType || 'system'),
    actorId: String(actorId || 'system'),
    message: String(message || '').slice(0, 1000),
    meta: meta && typeof meta === 'object' ? meta : {},
    createdAt: at || nowIso(),
    demo: false,
  }
  db[EVENTS] = [event, ...rowsOf(db, EVENTS)].slice(0, 5000)
  return event
}

/** The journal of ONE order, newest line first. */
const eventsOfOrder = (db, orderId) =>
  rowsOf(db, EVENTS)
    .filter((row) => String(row.orderId) === String(orderId))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))

/** The VIP and ТОП placements one order credited, as the panel lists them. */
const allocationsOfOrder = (db, orderId) =>
  rowsOf(db, ALLOCATIONS)
    .filter((row) => String(row.orderId) === String(orderId))
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))

/**
 * Hand out one row per bundled VIP/ТОП placement.
 *
 * A package does not grant «1 VIP» as a counter: it hands over one placement
 * that the seller spends himself on the listing he chooses. The rows are
 * created here — at activation, the only moment a package becomes real — and
 * they start as `available`, with no listing and no dates, because nobody has
 * chosen yet. Unused ones are expired by `sweepSubscriptions` when the package
 * runs out; they are never applied to a listing on their own.
 */
function creditAllocations(db, order, subscription, entitlements) {
  const now = nowIso()
  const rows = []
  const give = (kind, count) => {
    for (let index = 0; index < whole(count); index += 1) {
      rows.push({
        id: randomUUID(),
        userId: String(order.userId),
        entitlementId: subscription.id,
        orderId: order.id,
        orderNumber: order.number || '',
        kind,
        listingId: '',
        listingName: '',
        collection: '',
        status: 'available',
        placementDays: entitlements.placementDays,
        startsAt: '',
        expiresAt: '',
        spentAt: null,
        note:
          kind === 'vip'
            ? 'Вільне VIP-розміщення: продавець сам обирає об’явлення'
            : 'Вільне ТОП-розміщення: продавець сам обирає об’явлення',
        createdAt: now,
        updatedAt: now,
        demo: false,
      })
    }
  }
  give('vip', entitlements.vipCount)
  give('top', entitlements.topCount)
  if (rows.length) db[ALLOCATIONS] = [...rows, ...rowsOf(db, ALLOCATIONS)].slice(0, 5000)
  return rows
}

/**
 * Write the credit side of the publication allowance.
 *
 * The allowance is spent from the listing it produced, and this is the line
 * that explains where the extra publications came from. It is only ever a
 * credit: deleting a listing later adds a `consume` row with a release date and
 * never gives the publication back.
 */
function creditLedger(db, order, subscription, entitlements) {
  if (whole(entitlements.publications) <= 0) return null
  const quota = rowsOf(db, QUOTA).find((row) => String(row.userId) === String(order.userId))
  const freeUsed = whole(quota?.freeUsed)
  const row = {
    id: randomUUID(),
    userId: String(order.userId),
    kind: 'credit',
    source: 'entitlement',
    orderId: order.id,
    entitlementId: subscription.id,
    productId: '',
    listingName: '',
    collection: '',
    publications: whole(entitlements.publications),
    freeUsedBefore: freeUsed,
    freeUsedAfter: freeUsed,
    createdAt: nowIso(),
    releasedAt: null,
    releasedReason: '',
    demo: false,
  }
  db[LEDGER] = [row, ...rowsOf(db, LEDGER)].slice(0, 5000)
  return row
}

// ===========================================================================
// Orders
// ===========================================================================

/** «MKT-100001» — a number the buyer can quote on the phone. */
function nextOrderNumber(db) {
  const rows = rowsOf(db, ORDERS)
  const taken = new Set(rows.map((row) => String(row.number || '')))
  let counter = 100000
  for (const row of rows) {
    const found = /(\d{6})/.exec(String(row.number || ''))
    if (found) counter = Math.max(counter, Number(found[1]))
  }
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    counter += 1
    const number = `MKT-${counter}`
    if (!taken.has(number)) return number
  }
  return `MKT-${randomUUID().slice(0, 8).toUpperCase()}`
}

/** One receipt as the buyer and the panel see it — never a filesystem path. */
function publicReceipt(receipt) {
  if (!receipt) return null
  return {
    id: receipt.id,
    orderId: receipt.orderId,
    originalName: receipt.originalName || '',
    mimeType: receipt.mimeType || '',
    size: whole(receipt.size),
    status: receipt.status || 'pending',
    uploadedAt: receipt.uploadedAt || '',
    url: `/api/tariffs/orders/${receipt.orderId}/receipt`,
  }
}

function receiptOfOrder(db, orderId) {
  const rows = rowsOf(db, RECEIPTS).filter((row) => String(row.orderId) === String(orderId))
  if (!rows.length) return null
  return rows.sort((a, b) => String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || '')))[0]
}

/**
 * Freeze a package into an order. The browser named an id; EVERY number below
 * comes from the owner's row, and the snapshot keeps the conditions even after
 * the owner edits or deletes the package.
 */
function buildOrder(db, user, plan, { idempotencyKey = '' } = {}) {
  const snapshot = normalizeTariffPlan(plan)
  const entitlements = planEntitlements(snapshot)
  const number = nextOrderNumber(db)
  const brand = brandName(db)
  const now = nowIso()

  const order = {
    id: randomUUID(),
    number,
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
    price: whole(snapshot.price),
    currency: snapshot.currency,
    paymentPurpose: paymentPurposeFor({ planName: snapshot.name, number, brand }),
    status: 'awaiting_payment',
    receiptId: '',
    paymentMethod: 'balance',
    paymentRequestId: '',
    // A handle the browser sends once, so the same click can never open two
    // invoices even if two tabs ask at the same moment. Kept on the row, so the
    // answer is the SAME order rather than a second one.
    idempotencyKey: String(idempotencyKey || '').slice(0, 120),
    createdAt: now,
    updatedAt: now,
    receiptSentAt: null,
    reviewedAt: null,
    reviewedBy: '',
    rejectReason: '',
    paidAt: null,
    activatedAt: null,
    subscriptionId: '',
  }

  db[ORDERS] = [order, ...rowsOf(db, ORDERS)].slice(0, 5000)
  // The first line of the journal: the invoice exists, with the amount and the
  // conditions it was frozen with.
  addOrderEvent(db, order, 'created', {
    actorType: 'user',
    actorId: user.id,
    message: `Створено замовлення на тариф ${order.planName} · ${money(order.price)}`,
    meta: {
      planId: order.planId,
      price: order.price,
      publications: order.publications,
      durationDays: order.durationDays,
      paymentPurpose: order.paymentPurpose,
    },
  })
  return order
}

/** The owner's own order row inside this db copy, for activation. */
function orderIndex(db, id) {
  return rowsOf(db, ORDERS).findIndex((row) => String(row.id) === String(id))
}

/**
 * The order a request names — by its internal id OR by the number printed on
 * the invoice («MKT-100042», with or without the leading «№»).
 *
 * The cabinet links an order by its id, but the invoice address a buyer keeps,
 * the number he reads off his bank slip and the number the owner writes down
 * are all the human one. Both doors lead to the same row, so `/pay/tariff/
 * MKT-100042` is a real address and not a dead link.
 */
function findOrder(db, reference) {
  const wanted = String(reference || '').trim()
  if (!wanted) return null
  const rows = rowsOf(db, ORDERS)
  const byId = rows.find((row) => String(row.id) === wanted)
  if (byId) return byId
  const number = wanted.replace(/^№\s*/, '').toUpperCase()
  return rows.find((row) => String(row.number || '').toUpperCase() === number) || null
}

// ===========================================================================
// Activation — the only place a package becomes real
// ===========================================================================

/**
 * Credit a paid order onto the account.
 *
 * Idempotent by design: an order that is already activated returns its existing
 * subscription instead of handing anything out twice — this is what protects
 * the shop from a double click, a retried request or a replayed admin action.
 */
export function activateOrder(db, order, { actorId = 'admin', actorRole = 'admin' } = {}) {
  if (!order || !order.id) return { error: 'Замовлення не знайдено' }

  // A closed invoice is not payable. Cancelling is a decision of the owner, and
  // no confirmation — from the panel, from a replayed card-payment request or
  // from a stale browser tab — may undo it and hand a package out for money
  // that was never collected.
  if (String(order.status) === 'cancelled') {
    return { error: 'Замовлення скасовано — тариф не активується' }
  }

  // Already credited? Then nothing is handed out again — not for a second
  // click, not for a retried request, not for a replayed panel action. The
  // lookup is by ORDER and by BUYER, so a stale copy of the row cannot slip
  // past it and one account's order can never credit another account.
  const linked = rowsOf(db, SUBSCRIPTIONS).find(
    (row) =>
      String(row.userId) === String(order.userId) &&
      (String(row.orderId) === String(order.id) ||
        (Array.isArray(row.orderIds) && row.orderIds.some((id) => String(id) === String(order.id))))
  )
  if (linked) return { order, subscription: linked, already: true }

  if (order.activatedAt && order.subscriptionId) {
    const existing = rowsOf(db, SUBSCRIPTIONS).find(
      (row) =>
        String(row.id) === String(order.subscriptionId) &&
        String(row.userId) === String(order.userId)
    )
    // The order says it was credited but the package row is gone (a restored or
    // hand-edited database). Nothing is credited a second time — the owner is
    // told instead, so the package can be given back by hand if it really was
    // lost.
    if (!existing) {
      audit(db, {
        actorId,
        actorRole,
        action: 'tariff_order_subscription_missing',
        entity: 'tariffOrder',
        entityId: order.id,
        details: `${order.number || order.id} · тариф ${order.planName || ''} не знайдено — перевірте вручну`,
      })
    }
    return { order, subscription: existing || null, already: true }
  }

  const snapshot = normalizeTariffPlan(order.planSnapshot || {
    id: order.planId,
    name: order.planName,
    price: order.price,
    listings: order.publications,
    durationDays: order.durationDays,
    vipCount: order.vipCount,
    topCount: order.topCount,
    placementDays: order.placementDays,
  })
  const entitlements = planEntitlements(snapshot)
  const now = new Date()
  const nowString = now.toISOString()

  const subs = rowsOf(db, SUBSCRIPTIONS)
  const running = subs.find(
    (row) => String(row.userId) === String(order.userId) && subscriptionIsLive(row, now.getTime())
  )

  let subscription = running || null
  if (subscription) {
    // Buying again while a package runs stacks onto it: the new publications
    // and placements are added and the term is extended, nothing is lost.
    subscription.publicationsTotal = whole(subscription.publicationsTotal) + entitlements.publications
    subscription.vipTotal = whole(subscription.vipTotal) + entitlements.vipCount
    subscription.topTotal = whole(subscription.topTotal) + entitlements.topCount
    if (entitlements.placementDays > 0) {
      subscription.placementDays = Math.max(whole(subscription.placementDays), entitlements.placementDays)
    }
    subscription.priority = subscription.priority === true || entitlements.priority
    subscription.planName = snapshot.name
    subscription.planId = snapshot.id
    // The stacked package belongs to this order as well, so confirming the
    // same order twice still cannot credit twice.
    subscription.orderIds = Array.from(
      new Set([...(subscription.orderIds || [subscription.orderId]).filter(Boolean), order.id])
    )
    if (entitlements.durationDays > 0) {
      subscription.endsAt = addDays(subscription.endsAt || nowString, entitlements.durationDays)
    }
    subscription.status = 'active'
    subscription.expiryNotified = false
    subscription.updatedAt = nowString
    const index = subs.findIndex((row) => String(row.id) === String(subscription.id))
    if (index !== -1) subs[index] = subscription
  } else {
    subscription = {
      id: randomUUID(),
      userId: String(order.userId),
      orderId: order.id,
      orderNumber: order.number,
      orderIds: [order.id],
      planId: snapshot.id,
      planName: snapshot.name,
      publicationsTotal: entitlements.publications,
      publicationsUsed: 0,
      vipTotal: entitlements.vipCount,
      vipUsed: 0,
      topTotal: entitlements.topCount,
      topUsed: 0,
      placementDays: entitlements.placementDays,
      priority: entitlements.priority,
      status: 'active',
      startsAt: nowString,
      endsAt: entitlements.durationDays > 0 ? addDays(nowString, entitlements.durationDays) : '',
      pricePaid: whole(order.price),
      currency: order.currency || 'UAH',
      expiryNotified: false,
      createdAt: nowString,
      updatedAt: nowString,
    }
    subs.unshift(subscription)
  }
  db[SUBSCRIPTIONS] = subs

  // The account itself carries the plan, so the header, the cabinet and the
  // sell form all show it without loading the whole subscription history.
  const users = Array.isArray(db.users) ? db.users : []
  const userIndex = users.findIndex((row) => String(row.id) === String(order.userId))
  if (userIndex !== -1) {
    users[userIndex] = {
      ...users[userIndex],
      tariffPlanId: snapshot.id,
      tariffPlanName: snapshot.name,
      tariffStartedAt: subscription.startsAt,
      tariffExpiresAt: subscription.endsAt || '',
      updatedAt: nowString,
    }
    db.users = users
  }

  // The placements and the publication credit that come with the package. Both
  // are written in the same db object as the subscription above, so the caller
  // saves the whole activation in ONE write: either everything is credited or
  // nothing is.
  const allocations = creditAllocations(db, order, subscription, entitlements)
  const ledgerRow = creditLedger(db, order, subscription, entitlements)

  const nextOrder = {
    ...order,
    status: 'paid',
    reviewedAt: nowString,
    reviewedBy: String(actorId),
    rejectReason: '',
    paidAt: nowString,
    activatedAt: nowString,
    subscriptionId: subscription.id,
    updatedAt: nowString,
  }

  const receipts = rowsOf(db, RECEIPTS)
  const receiptIndex = receipts.findIndex((row) => String(row.id) === String(order.receiptId))
  if (receiptIndex !== -1) {
    receipts[receiptIndex] = {
      ...receipts[receiptIndex],
      status: 'approved',
      reviewedAt: nowString,
      reviewedBy: String(actorId),
    }
    db[RECEIPTS] = receipts
  }

  audit(db, {
    actorId,
    actorRole,
    action: 'tariff_order_paid',
    entity: 'tariffOrder',
    entityId: order.id,
    details: `${order.number} · ${snapshot.name} · ${money(order.price)} · +${entitlements.publications} публікацій`,
  })
  notifyUser(db, {
    userId: order.userId,
    type: 'tariff_activated',
    title: `Тариф ${snapshot.name} активовано`,
    body: `Оплату за замовленням №${order.number} підтверджено. Нараховано ${entitlements.publications} ${plural(
      entitlements.publications,
      'публікацію',
      'публікації',
      'публікацій'
    )}${
      entitlements.vipCount + entitlements.topCount
        ? `, ${entitlements.vipCount} VIP і ${entitlements.topCount} ТОП`
        : ''
    }. Тариф діє до ${subscription.endsAt ? new Date(subscription.endsAt).toLocaleDateString('uk-UA') : 'без обмеження строку'}.`,
    orderId: order.id,
  })
  notifyAdmin(db, {
    type: 'tariff_paid',
    title: `Оплату підтверджено — №${order.number}`,
    body: orderMessage(db, nextOrder, 'ОПЛАТУ ПІДТВЕРДЖЕНО'),
    orderId: order.id,
    receiptId: order.receiptId,
  })

  addOrderEvent(db, nextOrder, 'confirmed', {
    actorType: 'admin',
    actorId,
    message: `Оплату підтверджено. Тариф ${snapshot.name} активовано: ${entitlements.publications} публікацій, ${entitlements.vipCount} VIP, ${entitlements.topCount} ТОП`,
    meta: {
      subscriptionId: subscription.id,
      price: whole(order.price),
      publications: entitlements.publications,
      vip: allocations.filter((row) => row.kind === 'vip').length,
      top: allocations.filter((row) => row.kind === 'top').length,
      ledgerId: ledgerRow?.id || '',
      endsAt: subscription.endsAt || '',
    },
  })

  return { order: nextOrder, subscription, allocations, already: false }
}

/** A transfer that never arrived: the order is closed, nothing is credited. */
export function rejectOrder(db, order, reason, { actorId = 'admin', actorRole = 'admin' } = {}) {
  const nowString = nowIso()
  const receipts = rowsOf(db, RECEIPTS)
  const receiptIndex = receipts.findIndex((row) => String(row.id) === String(order.receiptId))
  if (receiptIndex !== -1) {
    receipts[receiptIndex] = {
      ...receipts[receiptIndex],
      status: 'rejected',
      reviewedAt: nowString,
      reviewedBy: String(actorId),
      rejectReason: String(reason || '').slice(0, 500),
    }
    db[RECEIPTS] = receipts
  }

  const next = {
    ...order,
    status: 'rejected',
    rejectReason: String(reason || '').slice(0, 500),
    reviewedAt: nowString,
    reviewedBy: String(actorId),
    updatedAt: nowString,
  }

  audit(db, {
    actorId,
    actorRole,
    action: 'tariff_order_rejected',
    entity: 'tariffOrder',
    entityId: order.id,
    details: `${order.number} · причина: ${next.rejectReason}`,
  })
  notifyUser(db, {
    userId: order.userId,
    type: 'tariff_rejected',
    title: `Оплату за замовленням №${order.number} відхилено`,
    body: `${next.rejectReason || 'Причина не вказана'}. Ви можете прикріпити іншу квитанцію на сторінці оплати.`,
    orderId: order.id,
  })
  notifyAdmin(db, {
    type: 'tariff_rejected',
    title: `Оплату відхилено — №${order.number}`,
    body: orderMessage(db, next, 'ОПЛАТУ ВІДХИЛЕНО'),
    orderId: order.id,
    receiptId: order.receiptId,
  })

  addOrderEvent(db, next, 'rejected', {
    actorType: 'admin',
    actorId,
    message: next.rejectReason || 'Оплату відхилено',
    meta: { reason: next.rejectReason, receiptId: order.receiptId },
  })

  return next
}

/**
 * Close an order before any money moved. Nothing was credited, so nothing has
 * to be taken back — the row keeps its history and stops being payable.
 */
export function cancelOrder(db, order, reason, { actorId = 'admin', actorRole = 'admin' } = {}) {
  const nowString = nowIso()
  const why = String(reason || '').trim().slice(0, 500) || 'Замовлення скасовано власником'

  const receipts = rowsOf(db, RECEIPTS)
  const receiptIndex = receipts.findIndex(
    (row) => String(row.id) === String(order.receiptId) && row.status === 'pending'
  )
  if (receiptIndex !== -1) {
    receipts[receiptIndex] = {
      ...receipts[receiptIndex],
      status: 'cancelled',
      reviewedAt: nowString,
      reviewedBy: String(actorId),
      rejectReason: why,
    }
    db[RECEIPTS] = receipts
  }

  const next = {
    ...order,
    status: 'cancelled',
    cancelReason: why,
    reviewedAt: nowString,
    reviewedBy: String(actorId),
    updatedAt: nowString,
  }

  audit(db, {
    actorId,
    actorRole,
    action: 'tariff_order_cancelled',
    entity: 'tariffOrder',
    entityId: order.id,
    details: `${order.number} · ${why}`,
  })
  notifyUser(db, {
    userId: order.userId,
    type: 'tariff_cancelled',
    title: `Замовлення №${order.number} скасовано`,
    body: `${why}. Пакет не активовано, кошти не нараховувались.`,
    orderId: order.id,
  })
  addOrderEvent(db, next, 'cancelled', {
    actorType: 'admin',
    actorId,
    message: why,
    meta: { reason: why },
  })

  return next
}

/**
 * Packages that ran out of time. Called on every read of a tariff screen: a row
 * keeps its history, only its state changes, and the owner is told once.
 */
export function sweepSubscriptions(db) {
  const now = Date.now()
  let changed = false

  const subs = rowsOf(db, SUBSCRIPTIONS)
  for (const sub of subs) {
    if (sub.status !== 'active') continue
    const ends = sub.endsAt ? new Date(sub.endsAt).getTime() : 0
    if (!ends || ends > now) continue
    sub.status = 'expired'
    sub.updatedAt = nowIso()
    changed = true
    if (!sub.expiryNotified) {
      sub.expiryNotified = true
      // The end date is the date the package should have ended, not the moment
      // the sweep happened to notice it — a server that was off for a week must
      // not rewrite history in the buyer's cabinet.
      const endedOn = new Date(sub.endsAt).toLocaleDateString('uk-UA')
      notifyUser(db, {
        userId: sub.userId,
        type: 'tariff_expired',
        title: `Тариф ${sub.planName} завершився`,
        body: `Термін дії пакета ${sub.planName} минув ${endedOn}. Публікації за пакетом більше не діють — оберіть новий тариф, щоб публікувати далі.`,
        orderId: sub.orderId || '',
      })
      // The owner's copy names the person, the package and the order that paid
      // for it, so «хто це» needs no second lookup — and the order is linked,
      // because that is the row he will want to open.
      notifyAdmin(db, {
        type: 'tariff_expired',
        title: `Тариф завершився — ${sub.planName}`,
        body: [
          `ТАРИФ ЗАВЕРШИВСЯ — ${sub.planName}`,
          '',
          `Користувач: ${personLabel(db, sub.userId)}`,
          `Номер замовлення: ${sub.orderNumber ? `№${sub.orderNumber}` : '—'}`,
          `Публікацій у пакеті: ${whole(sub.publicationsTotal)}`,
          `Дата завершення: ${endedOn}`,
          'Статус: пакет більше не діє, публікації за ним закрито.',
        ].join('\n'),
        orderId: sub.orderId || '',
      })
    }
  }
  if (changed) db[SUBSCRIPTIONS] = subs

  // Unspent VIP/ТОП placements run out with the package that handed them over:
  // they are expired, never auto-applied to a listing nobody chose.
  const allocations = rowsOf(db, ALLOCATIONS)
  let allocationsChanged = false
  for (const allocation of allocations) {
    if (allocation.status !== 'available') continue
    const entitlement = subs.find((row) => String(row.id) === String(allocation.entitlementId))
    if (!entitlement || subscriptionIsLive(entitlement, now)) continue
    allocation.status = 'expired'
    allocation.expiresAt = entitlement.endsAt || nowIso()
    allocation.note = 'Термін тарифу завершився — розміщення більше не діє'
    allocation.updatedAt = nowIso()
    allocationsChanged = true
  }
  if (allocationsChanged) db[ALLOCATIONS] = allocations
  changed = changed || allocationsChanged

  const promos = rowsOf(db, PROMOTIONS)
  for (const promo of promos) {
    if (promo.status !== 'active') continue
    const ends = promo.endAt ? new Date(promo.endAt).getTime() : 0
    if (!ends || ends > now) continue
    promo.status = 'finished'
    changed = true
  }

  return changed
}

// ===========================================================================
// Routes: the public side
// ===========================================================================

/** Saved as it looks: the packages on sale and the free allowance promise. */
function plansRoute(req, res) {
  const db = deps.readDb()
  res.set('Cache-Control', 'no-store')
  res.json({
    plans: tariffPlansOf(db[PLANS]),
    services: (db[SERVICES] || []).map(normalizePromotionService),
    freeListings: FREE_LISTINGS,
    currency: 'UAH',
  })
}

/** Where a transfer goes. Public by design — the same details are printed on
 *  the invoice page, and the buyer has to see them before paying. */
function paymentSettingsRoute(req, res) {
  res.set('Cache-Control', 'no-store')
  res.json(paymentSettingsOf(deps.readDb()))
}

/**
 * Create the order for a package the buyer chose.
 *
 * The body carries an id and nothing else — no amount, no quota, no term. The
 * order is built here from the owner's row, so a manipulated request can only
 * ask for a different package, never for a different price.
 */
function createOrderRoute(req, res) {
  const user = deps.currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const planId = String(req.body?.planId || '').trim()
  if (!planId) return res.status(400).json({ error: 'Оберіть тариф' })
  // A handle the browser sends with the click («buy-<plan>-<timestamp>»). Two
  // tabs, a double click or a request retried by a flaky connection carry the
  // same key, and each of them is answered with the SAME invoice — never with a
  // second one waiting in the owner's panel.
  const idempotencyKey = String(req.body?.idempotencyKey || '').trim().slice(0, 120)

  const db = deps.readDb()
  const plan = planById(db[PLANS], planId)
  if (!plan || plan.active === false) {
    return res.status(404).json({ error: 'Такий тариф уже недоступний — оновіть сторінку' })
  }
  // The free allowance is not a package: it is handed out automatically, so a
  // zero-price package must never be «bought» — otherwise the same two listings
  // could be collected again and again.
  if (whole(plan.price) === 0) {
    return res.status(400).json({
      error: `Пакет ${plan.name} безкоштовний: перші ${FREE_LISTINGS} ${plural(
        FREE_LISTINGS,
        'публікація надається',
        'публікації надаються',
        'публікацій надаються'
      )} автоматично, оплата не потрібна`,
    })
  }

  // One open order per package and buyer: pressing «Купити» twice must not
  // leave two invoices waiting in the panel.
  const open = rowsOf(db, ORDERS).find(
    (row) =>
      String(row.userId) === String(user.id) &&
      String(row.planId) === String(plan.id) &&
      isOpenOrder(row)
  )
  if (open) {
    return res.json({
      order: publicOrder(open),
      receipt: publicReceipt(receiptOfOrder(db, open.id)),
      paymentSettings: paymentSettingsOf(db),
      reused: true,
    })
  }

  // The same key, an order that is still payable: that is the very invoice the
  // browser is asking for again. A closed one (paid, cancelled) is history — a
  // new purchase with a re-used key is a new purchase.
  if (idempotencyKey) {
    const replay = rowsOf(db, ORDERS).find(
      (row) =>
        String(row.userId) === String(user.id) &&
        String(row.idempotencyKey || '') === idempotencyKey &&
        isOpenOrder(row)
    )
    if (replay) {
      return res.json({
        order: publicOrder(replay),
        receipt: publicReceipt(receiptOfOrder(db, replay.id)),
        paymentSettings: paymentSettingsOf(db),
        reused: true,
      })
    }
  }

  const order = buildOrder(db, user, plan, { idempotencyKey })

  audit(db, {
    actorId: user.id,
    actorRole: 'user',
    action: 'tariff_order_created',
    entity: 'tariffOrder',
    entityId: order.id,
    details: `${order.number} · ${order.planName} · ${money(order.price)}`,
  })
  notifyAdmin(db, {
    type: 'tariff_order',
    title: `Нове замовлення №${order.number}`,
    body: orderMessage(db, order, 'НОВЕ ЗАМОВЛЕННЯ'),
    orderId: order.id,
  })
  deps.writeDb(db)

  res.status(201).json({
    order: publicOrder(order),
    receipt: null,
    paymentSettings: paymentSettingsOf(db),
  })
}

/** Owner or the panel — nobody else ever sees an invoice. */
function canSeeOrder(req, db, order) {
  if (!order) return false
  if (deps.isAuthed(req)) return true
  const user = deps.currentUser(req)
  return Boolean(user && String(user.id) === String(order.userId))
}

function orderRoute(req, res) {
  const db = deps.readDb()
  const order = findOrder(db, req.params.id)
  if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })
  if (!canSeeOrder(req, db, order)) return res.status(403).json({ error: 'Немає доступу до цього замовлення' })

  res.set('Cache-Control', 'no-store')
  res.json({
    order: publicOrder(order),
    receipt: publicReceipt(receiptOfOrder(db, order.id)),
    paymentSettings: paymentSettingsOf(db),
    brand: brandName(db),
  })
}

/** The buyer's own orders, newest first. */
function myOrdersRoute(req, res) {
  const user = deps.currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = deps.readDb()
  sweepSubscriptions(db)
  deps.writeDb(db)

  const orders = rowsOf(db, ORDERS)
    .filter((row) => String(row.userId) === String(user.id))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 100)
    .map((row) => ({
      ...publicOrder(row),
      receipt: publicReceipt(receiptOfOrder(db, row.id)),
    }))

  res.json(orders)
}

/**
 * The receipt of an order — the buyer's own, or the panel's.
 *
 * The file lives outside the public folder, so this route is the only way to
 * it: without the owner's session or the admin token there is nothing to read.
 */
function receiptRoute(req, res) {
  const db = deps.readDb()
  const order = findOrder(db, req.params.id)
  if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })
  if (!canSeeOrder(req, db, order)) return res.status(403).json({ error: 'Немає доступу до квитанції' })

  const receipt = receiptOfOrder(db, order.id)
  if (!receipt || !receipt.fileName) return res.status(404).json({ error: 'Квитанції ще немає' })

  // `safeReceiptPath` keeps a hand-edited row from pointing outside the folder.
  const path = safeReceiptPath(RECEIPTS_DIR, receipt.fileName)
  if (!path || !existsSync(path)) return res.status(404).json({ error: 'Файл квитанції не знайдено' })

  // The panel opening somebody's bank slip is a decision worth remembering: the
  // journal answers «хто і коли дивився цю квитанцію». The buyer reading his own
  // file is not an event.
  if (deps.isAuthed(req)) {
    const fresh = deps.readDb()
    audit(fresh, {
      actorId: 'admin',
      actorRole: 'admin',
      action: 'tariff_receipt_viewed',
      entity: 'orderReceipt',
      entityId: receipt.id,
      details: `${order.number} · ${receipt.originalName || receipt.fileName}`,
    })
    deps.writeDb(fresh)
  }

  res.set('Cache-Control', 'private, no-store')
  res.set('Content-Type', allowedReceiptType(receipt.mimeType) || 'application/octet-stream')
  res.set(
    'Content-Disposition',
    `inline; filename="${encodeURIComponent(receipt.originalName || 'receipt')}"`
  )
  res.sendFile(path)
}

/**
 * The buyer says «я переказав(ла)» and attaches the proof.
 *
 * Nothing is credited here. The order moves to «Оплата на перевірці», the file
 * is bound to THAT order (never to a new one), and the owner is told in the
 * panel and on Telegram. Re-sending replaces the receipt instead of adding a
 * second order, which is exactly what a rejected payment needs.
 */
function receiptUploadRoute(req, res) {
  const user = deps.currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const db = deps.readDb()
  const order = findOrder(db, req.params.id)
  if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })
  if (String(order.userId) !== String(user.id)) {
    return res.status(403).json({ error: 'Це замовлення належить іншому акаунту' })
  }
  if (order.status === 'paid') {
    return res.status(400).json({ error: 'Це замовлення вже оплачене — квитанція не потрібна' })
  }
  if (order.status === 'cancelled') {
    return res.status(400).json({ error: 'Замовлення скасовано — створіть нове' })
  }

  receiptUpload.single('file')(req, res, (err) => {
    if (err) {
      const message = receiptUploadErrorMessage(err)
      // A refused upload is not a stored file: nothing is written to the order,
      // and the attempt is remembered so a wall of «не той формат» is visible.
      const refused = deps.readDb()
      audit(refused, {
        actorId: user.id,
        actorRole: 'user',
        action: 'tariff_receipt_refused',
        entity: 'tariffOrder',
        entityId: order.id,
        details: `${order.number} · ${message}`,
      })
      deps.writeDb(refused)
      return res.status(400).json({ error: message })
    }
    if (!req.file) return res.status(400).json({ error: 'Файл квитанції не отримано' })

    // The bytes decide what the file is — not the name the browser sent. A
    // receipt that is really an HTML page (or a 200 MB PDF renamed to .png) is
    // deleted here and never reaches the order.
    const checked = verifyReceiptFile(req.file)
    if (!checked.ok) {
      removeUpload(req.file.path)
      const refused = deps.readDb()
      audit(refused, {
        actorId: user.id,
        actorRole: 'user',
        action: 'tariff_receipt_refused',
        entity: 'tariffOrder',
        entityId: order.id,
        details: `${order.number} · ${checked.error} · ${receiptDisplayName(req.file.originalname)}`,
      })
      deps.writeDb(refused)
      return res.status(400).json({ error: checked.error })
    }

    const fresh = deps.readDb()
    const freshOrder = findOrder(fresh, order.id)
    if (!freshOrder || freshOrder.status === 'paid') {
      removeUpload(req.file && req.file.path)
      return res.status(400).json({ error: 'Це замовлення вже оплачене — квитанція не потрібна' })
    }

    // The same slip sent twice — a double click, a retried request, a page sent
    // again from the history. The order is already waiting with exactly this
    // file, so nothing is added: no second receipt row, no second notification,
    // and the buyer is answered with the receipt that is already stored.
    const current = receiptOfOrder(fresh, order.id)
    const sameFile =
      Boolean(current) &&
      String(freshOrder.status) === 'on_review' &&
      whole(current.size) === whole(checked.size) &&
      String(current.originalName || '') === String(checked.name)
    if (sameFile) {
      removeUpload(req.file.path)
      return res.status(200).json({
        order: publicOrder(freshOrder),
        receipt: publicReceipt(current),
        reused: true,
      })
    }

    const now = nowIso()
    const receipts = rowsOf(fresh, RECEIPTS).map((row) =>
      String(row.orderId) === String(order.id) && row.status === 'pending'
        ? { ...row, status: 'replaced', reviewedAt: now }
        : row
    )

    const receipt = {
      id: randomUUID(),
      orderId: order.id,
      orderNumber: freshOrder.number,
      userId: String(user.id),
      fileName: req.file.filename,
      // The name the buyer typed (cleaned), and the type read out of the bytes —
      // never the type the browser claimed.
      originalName: checked.name,
      mimeType: checked.mimeType,
      size: whole(checked.size),
      uploadedAt: now,
      status: 'pending',
      reviewedAt: null,
      reviewedBy: '',
      rejectReason: '',
    }
    fresh[RECEIPTS] = [receipt, ...receipts].slice(0, 3000)

    const next = {
      ...freshOrder,
      status: 'on_review',
      receiptId: receipt.id,
      receiptSentAt: now,
      rejectReason: '',
      updatedAt: now,
    }
    const index = orderIndex(fresh, order.id)
    fresh[ORDERS][index] = next

    audit(fresh, {
      actorId: user.id,
      actorRole: 'user',
      action: 'tariff_receipt_uploaded',
      entity: 'tariffOrder',
      entityId: order.id,
      details: `${next.number} · ${receipt.originalName}`,
    })
    // The journal keeps both steps of the buyer's side: the file arriving, and
    // the payment being handed over for review. Nothing is credited here.
    addOrderEvent(fresh, next, 'receipt_uploaded', {
      actorType: 'user',
      actorId: user.id,
      message: `Квитанцію про оплату прикріплено: ${receipt.originalName}`,
      meta: { receiptId: receipt.id, size: receipt.size, mimeType: receipt.mimeType },
      at: now,
    })
    addOrderEvent(fresh, next, 'submitted', {
      actorType: 'user',
      actorId: user.id,
      message: 'Оплату відправлено на перевірку',
      meta: { status: orderStatusLabel('on_review'), amount: whole(next.price) },
      at: now,
    })
    notifyAdmin(fresh, {
      type: 'tariff_receipt',
      title: `Квитанція до замовлення №${next.number}`,
      body: orderMessage(fresh, next, 'КВИТАНЦІЯ НА ПЕРЕВІРКУ'),
      orderId: next.id,
      receiptId: receipt.id,
    })
    notifyUser(fresh, {
      userId: user.id,
      type: 'tariff_receipt_sent',
      title: 'Оплату відправлено на перевірку',
      body: `Квитанцію до замовлення №${next.number} отримано. Тариф активується після підтвердження адміністратором.`,
      orderId: next.id,
    })
    deps.writeDb(fresh)

    res.status(201).json({
      order: publicOrder(next),
      receipt: publicReceipt(receipt),
    })
  })
}

/** The buyer's plan, counters and history — «Мій тариф» in the cabinet. */
function myTariffRoute(req, res) {
  const user = deps.currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const db = deps.readDb()
  if (sweepSubscriptions(db)) deps.writeDb(db)

  const subscription = activeSubscriptionOf(db, user.id)
  const balance = subscriptionBalance(subscription)
  const state = publicationState(db, user.id)
  const orders = rowsOf(db, ORDERS)
    .filter((row) => String(row.userId) === String(user.id))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 50)
    .map((row) => ({ ...publicOrder(row), receipt: publicReceipt(receiptOfOrder(db, row.id)) }))
  const notices = rowsOf(db, USER_NOTICES)
    .filter((row) => String(row.userId) === String(user.id))
    .slice(0, 50)

  res.set('Cache-Control', 'no-store')
  res.json({
    subscription: subscription
      ? {
          ...subscription,
          balance,
          isLive: subscriptionIsLive(subscription),
        }
      : null,
    quota: state,
    freeListings: FREE_LISTINGS,
    orders,
    notifications: notices,
  })
}

/** The listings a seller may promote, in one flat list for the picker. */
function ownListings(db, user) {
  const seller = deps.sellerOfUser(db, user)
  const out = []
  for (const collection of deps.listingCollections || []) {
    for (const row of rowsOf(db, collection)) {
      const mine =
        (seller && String(row.sellerId) === String(seller.id)) ||
        (row.userId && String(row.userId) === String(user.id))
      if (!mine) continue
      out.push({
        id: row.id,
        name: row.name,
        collection,
        price: whole(row.price),
        image: (Array.isArray(row.images) && row.images[0]) || '',
        moderationStatus: row.moderationStatus || '',
        promotionTier: row.promotionTier || 'none',
        promotionExpiresAt: row.promotionExpiresAt || row.promotedUntil || '',
      })
    }
  }
  return out.sort((a, b) => String(a.name).localeCompare(String(b.name), 'uk'))
}

/** The promotions this account already spent, newest first. */
function myPromotions(db, userId) {
  return rowsOf(db, PROMOTIONS)
    .filter((row) => String(row.userId) === String(userId) && row.source === 'subscription')
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 100)
}

function myPromotionsRoute(req, res) {
  const user = deps.currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const db = deps.readDb()
  if (sweepSubscriptions(db)) deps.writeDb(db)

  const subscription = activeSubscriptionOf(db, user.id)
  const balance = subscriptionBalance(subscription)
  // What is left to spend and the rows behind those numbers — both answered by
  // the module that spends a placement, so the cabinet's counter can never show
  // more than the server would actually give away.
  const placements = placementState(db, user.id)

  const availableAllocations = placements.rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    entitlementId: row.entitlementId,
    orderId: row.orderId,
    placementDays: whole(row.placementDays),
    createdAt: row.createdAt,
  }))

  res.set('Cache-Control', 'no-store')
  res.json({
    available: { vip: placements.vip, top: placements.top, publications: balance.publications },
    availableAllocations,
    placementDays: whole(subscription?.placementDays),
    subscription: subscription ? { id: subscription.id, planName: subscription.planName, endsAt: subscription.endsAt } : null,
    listings: ownListings(db, user),
    promotions: myPromotions(db, user.id),
  })
}

/**
 * Spend one bundled placement on one of the seller's own listings.
 *
 * This route only decides WHICH listing and opens the door: whether a package
 * is running, whether a placement of that kind is left, and which dates the
 * placement runs belong to server-listing-quota.js, the one place that spends
 * a placement. That is what keeps the cabinet's counter, the panel's numbers and
 * this route from ever telling three different stories.
 */
function spendPromotionRoute(req, res) {
  const user = deps.currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const type = String(req.body?.type || '').toLowerCase() === 'vip' ? 'vip' : 'top'
  const listingId = String(req.body?.listingId || '').trim()
  if (!listingId) return res.status(400).json({ error: 'Оберіть об’явлення для просування' })

  const db = deps.readDb()
  const found = deps.findOwnedListing(db, user, deps.sellerOfUser(db, user), listingId)
  if (!found) return res.status(404).json({ error: 'Це об’явлення вам не належить' })
  if (!deps.isPublicListing(found.product)) {
    return res.status(400).json({ error: 'Спочатку дочекайтесь публікації об’явлення' })
  }

  const spent = consumePlacement(db, user, {
    kind: type,
    product: found.product,
    collectionRows: found.rows,
    index: found.index,
    collection: found.collection,
  })
  if (!spent.ok) {
    return res
      .status(spent.status || 400)
      .json({ error: spent.error, code: spent.code, available: spent.available || null })
  }

  // The listing row carries its new stage; the collection is saved with it.
  db[found.collection] = found.rows

  audit(db, {
    actorId: user.id,
    actorRole: 'user',
    action: 'tariff_promotion_used',
    entity: 'product',
    entityId: found.product.id,
    details: `${type.toUpperCase()} на ${spent.window.days} дн. · об’явлення ${found.product.name || found.product.id}`,
  })
  deps.writeDb(db)

  res.status(201).json({
    promotion: spent.promotion,
    available: spent.available,
    listing: spent.listing,
  })
}

// ===========================================================================
// Routes: the owner's panel
// ===========================================================================

const adminOnly = (req, res) => {
  if (deps.isAuthed(req)) return true
  res.status(401).json({ error: 'Unauthorized' })
  return false
}

/** Every order, searchable by number, buyer or package name. */
function adminOrdersRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  if (sweepSubscriptions(db)) deps.writeDb(db)

  const q = String(req.query.q || '').trim().toLowerCase()
  const status = String(req.query.status || '').trim()

  let rows = rowsOf(db, ORDERS).slice()
  if (status) rows = rows.filter((row) => String(row.status) === status)
  if (q) {
    rows = rows.filter((row) =>
      [row.number, row.userName, row.userEmail, row.planName, row.paymentPurpose]
        .map((value) => String(value || '').toLowerCase())
        .some((value) => value.includes(q))
    )
  }

  rows = rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))

  res.set('Cache-Control', 'no-store')
  res.json({
    orders: rows.slice(0, 300).map((row) => ({
      ...publicOrder(row),
      receipt: publicReceipt(receiptOfOrder(db, row.id)),
      userEmail: row.userEmail || '',
    })),
    totals: {
      all: rowsOf(db, ORDERS).length,
      onReview: rowsOf(db, ORDERS).filter((row) => row.status === 'on_review').length,
      awaiting: rowsOf(db, ORDERS).filter((row) => row.status === 'awaiting_payment').length,
      paid: rowsOf(db, ORDERS).filter((row) => row.status === 'paid').length,
      rejected: rowsOf(db, ORDERS).filter((row) => row.status === 'rejected').length,
    },
    paymentSettings: paymentSettingsOf(db),
    unread: rowsOf(db, ADMIN_NOTICES).filter((row) => row.read !== true).length,
  })
}

function adminOrderRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  const order = findOrder(db, req.params.id)
  if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })
  const subscription = rowsOf(db, SUBSCRIPTIONS).find(
    (row) => String(row.id) === String(order.subscriptionId)
  )
  // The whole story of one order: the receipt, what it credited, every step of
  // its journal and the user's later notice — all from the database.
  const receipts = rowsOf(db, RECEIPTS)
    .filter((row) => String(row.orderId) === String(order.id))
    .sort((a, b) => String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || '')))
    .map(publicReceipt)

  res.json({
    order: publicOrder(order),
    receipt: publicReceipt(receiptOfOrder(db, order.id)),
    receipts,
    paymentSettings: paymentSettingsOf(db),
    subscription: subscription || null,
    allocations: allocationsOfOrder(db, order.id),
    events: eventsOfOrder(db, order.id),
  })
}

/**
 * «Підтвердити оплату». The one action that credits a package — and the only
 * one that has to be safe to press twice.
 */
function adminConfirmRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  const order = findOrder(db, req.params.id)
  if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })
  if (order.status === 'paid') {
    return res.status(400).json({ error: 'Це замовлення вже оплачене й активоване' })
  }
  if (order.status === 'cancelled') {
    return res.status(400).json({ error: 'Замовлення скасовано' })
  }
  if (order.status === 'awaiting_payment') {
    return res.status(400).json({ error: 'Квитанцію ще не надіслано — підтверджувати нічого' })
  }

  const activated = activateOrder(db, order, { actorId: 'admin', actorRole: 'admin' })
  if (activated.error) return res.status(400).json({ error: activated.error })

  const index = orderIndex(db, order.id)

  // The package of this order is already on the account — a request that got
  // through earlier, or a panel write that was interrupted. Nothing is credited
  // again: the order is simply put in step with the package it belongs to.
  if (activated.already) {
    const repaired = {
      ...order,
      status: 'paid',
      subscriptionId: activated.subscription?.id || order.subscriptionId || '',
      paidAt: order.paidAt || activated.subscription?.startsAt || nowIso(),
      activatedAt: order.activatedAt || activated.subscription?.startsAt || nowIso(),
      updatedAt: nowIso(),
    }
    if (index !== -1) db[ORDERS][index] = repaired
    deps.writeDb(db)
    return res.json({
      order: publicOrder(repaired),
      subscription: activated.subscription || null,
      allocations: allocationsOfOrder(db, order.id),
      receipt: publicReceipt(receiptOfOrder(db, order.id)),
      reused: true,
    })
  }

  db[ORDERS][index] = activated.order
  deps.writeDb(db)

  res.json({
    order: publicOrder(activated.order),
    subscription: activated.subscription,
    allocations: allocationsOfOrder(db, order.id),
    receipt: publicReceipt(receiptOfOrder(db, order.id)),
  })
}

/** «Відхилити оплату» — the reason is required and travels to the buyer. */
function adminRejectRoute(req, res) {
  if (!adminOnly(req, res)) return
  const reason = String(req.body?.reason || req.body?.note || '').trim()
  if (reason.length < 3) return res.status(400).json({ error: 'Вкажіть причину відхилення' })

  const db = deps.readDb()
  const order = findOrder(db, req.params.id)
  if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })
  if (order.status === 'paid') {
    return res.status(400).json({ error: 'Оплачене замовлення не можна відхилити' })
  }

  const next = rejectOrder(db, order, reason, { actorId: 'admin', actorRole: 'admin' })
  const index = orderIndex(db, order.id)
  db[ORDERS][index] = next
  deps.writeDb(db)

  res.json({
    order: publicOrder(next),
    receipt: publicReceipt(receiptOfOrder(db, order.id)),
  })
}

/**
 * «Скасувати замовлення» — closing an invoice before any money moved.
 *
 * Nothing was credited, so nothing is taken back; the order stops being payable
 * and the buyer is told why. A paid order can never be cancelled here: that
 * would leave a running package without its invoice.
 */
function adminCancelRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  const order = findOrder(db, req.params.id)
  if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })
  if (order.status === 'paid') {
    return res.status(400).json({ error: 'Оплачене замовлення не можна скасувати' })
  }
  if (order.status === 'cancelled') {
    return res.status(400).json({ error: 'Замовлення вже скасовано' })
  }

  const reason = String(req.body?.reason || '').trim()
  const next = cancelOrder(db, order, reason, { actorId: 'admin', actorRole: 'admin' })
  const index = orderIndex(db, order.id)
  db[ORDERS][index] = next
  deps.writeDb(db)

  res.json({
    order: publicOrder(next),
    receipt: publicReceipt(receiptOfOrder(db, order.id)),
  })
}

/** The packages on sale, switched-off ones included — the panel's own list. */
function adminPlansRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  res.json({
    plans: tariffPlansOf(db[PLANS], { includeInactive: true }),
    freeListings: FREE_LISTINGS,
  })
}

/** Create a package. The owner names it, prices it and bundles what he wants. */
function adminPlanCreateRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  const rows = rowsOf(db, PLANS)
  const body = req.body || {}
  const name = String(body.name || '').trim()
  if (name.length < 2) return res.status(400).json({ error: 'Вкажіть назву тарифу' })

  const id =
    String(body.id || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-') || `plan-${randomUUID().slice(0, 6)}`
  if (rows.some((row) => String(row.id) === id)) {
    return res.status(400).json({ error: 'Тариф з таким кодом уже є' })
  }

  const now = nowIso()
  const plan = normalizeTariffPlan({
    ...body,
    id,
    slug: id,
    name,
    sortOrder: body.sortOrder ?? rows.length + 1,
    active: body.active !== false,
    createdAt: now,
    updatedAt: now,
  })
  db[PLANS] = [...rows, plan]
  audit(db, {
    actorId: 'admin',
    actorRole: 'admin',
    action: 'tariff_plan_created',
    entity: 'tariffPlan',
    entityId: plan.id,
    details: `${plan.name} · ${money(plan.price)} · ${plan.listings} публікацій`,
  })
  deps.writeDb(db)
  res.status(201).json({ plan })
}

/** Edit a package. Orders already bought keep their own frozen snapshot. */
function adminPlanUpdateRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  const rows = rowsOf(db, PLANS)
  const index = rows.findIndex(
    (row) => String(row.id) === String(req.params.id) || String(row.slug) === String(req.params.id)
  )
  if (index === -1) return res.status(404).json({ error: 'Тариф не знайдено' })

  const current = normalizeTariffPlan(rows[index])
  const body = req.body || {}
  const plan = normalizeTariffPlan({
    ...current,
    ...body,
    id: current.id,
    slug: current.slug,
    updatedAt: nowIso(),
  })
  rows[index] = { ...rows[index], ...plan }
  db[PLANS] = rows
  audit(db, {
    actorId: 'admin',
    actorRole: 'admin',
    action: 'tariff_plan_updated',
    entity: 'tariffPlan',
    entityId: plan.id,
    details: `${plan.name} · ${money(plan.price)} · ${plan.listings} публікацій · ${plan.durationDays} дн.`,
  })
  deps.writeDb(db)
  res.json({ plan: rows[index] })
}

/** Switching a package off keeps every order that was bought with it. */
function adminPlanDeleteRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  const rows = rowsOf(db, PLANS)
  const index = rows.findIndex(
    (row) => String(row.id) === String(req.params.id) || String(row.slug) === String(req.params.id)
  )
  if (index === -1) return res.status(404).json({ error: 'Тариф не знайдено' })

  rows[index] = { ...rows[index], active: false, updatedAt: nowIso() }
  db[PLANS] = rows
  audit(db, {
    actorId: 'admin',
    actorRole: 'admin',
    action: 'tariff_plan_disabled',
    entity: 'tariffPlan',
    entityId: rows[index].id,
    details: String(rows[index].name || ''),
  })
  deps.writeDb(db)
  res.json({ plan: normalizeTariffPlan(rows[index]) })
}

function adminPaymentSettingsRoute(req, res) {
  if (!adminOnly(req, res)) return
  res.json(paymentSettingsOf(deps.readDb()))
}

function adminPaymentSettingsSaveRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  const saved = savePaymentSettings(db, req.body || {})
  audit(db, {
    actorId: 'admin',
    actorRole: 'admin',
    action: 'payment_settings_updated',
    entity: 'paymentSettings',
    entityId: saved.id,
    details: saved.cardNumber ? `картка …${saved.cardNumber.replace(/\s/g, '').slice(-4)}` : 'реквізити очищено',
  })
  deps.writeDb(db)
  res.json(saved)
}

function adminTelegramSettingsRoute(req, res) {
  if (!adminOnly(req, res)) return
  res.json(publicTelegramSettings(deps.readDb()))
}

function adminTelegramSettingsSaveRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  const saved = saveTelegramSettings(db, req.body || {})
  const after = settingsOf(db)
  audit(db, {
    actorId: 'admin',
    actorRole: 'admin',
    action: 'telegram_settings_updated',
    entity: 'telegramSettings',
    entityId: saved.id,
    details: `бот ${saved.enabled ? 'увімкнено' : 'вимкнено'}, токен ${
      after.botToken
        ? after.tokenSource === 'env'
          ? 'задано у змінній середовища'
          : 'збережено в панелі'
        : 'не задано'
    }${saved.adminChatId ? `, чат ${saved.adminChatId}` : ''}`,
  })
  deps.writeDb(db)

  res.json(publicTelegramSettings(db))

  // A queue usually waits for exactly this moment: the notices that arrived
  // before the owner had a token. The panel must not look like nothing happened
  // for the next twenty seconds, so the first few leave right away — in the
  // background, after the answer, and never blocking the save.
  if (saved.enabled && after.botToken && saved.adminChatId) {
    deliverPending(deps, { limit: 5 }).catch((err) => {
      console.error('[telegram] delivery after saving the bot failed:', err?.message || err)
    })
  }
}

function adminSubscriptionsRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  if (sweepSubscriptions(db)) deps.writeDb(db)
  const rows = rowsOf(db, SUBSCRIPTIONS)
    .slice()
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 300)
    .map((row) => ({ ...row, balance: subscriptionBalance(row), isLive: subscriptionIsLive(row) }))
  res.json(rows)
}

function adminAuditRoute(req, res) {
  if (!adminOnly(req, res)) return
  res.json(rowsOf(deps.readDb(), AUDIT).slice(0, 300))
}

function adminNoticesRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  const rows = rowsOf(db, ADMIN_NOTICES).slice(0, 200)
  res.json({
    notifications: rows,
    unread: rows.filter((row) => row.read !== true).length,
    telegram: publicTelegramSettings(db),
  })
}

function adminNoticeReadRoute(req, res) {
  if (!adminOnly(req, res)) return
  const db = deps.readDb()
  const rows = rowsOf(db, ADMIN_NOTICES)
  const index = rows.findIndex((row) => String(row.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Повідомлення не знайдено' })
  rows[index] = { ...rows[index], read: true, readAt: nowIso() }
  db[ADMIN_NOTICES] = rows
  deps.writeDb(db)
  res.json(rows[index])
}

// ===========================================================================
// The legacy purchase flow — a package or a placement paid from the wallet
//
// Kept as it is: it is the door the tariff page used before orders existed, and
// the panel's card-payment queue still finishes those purchases. The order
// engine above does not depend on it and vice versa.
// ===========================================================================

const activeRows = (rows) =>
  (Array.isArray(rows) ? rows : []).filter(
    (row) => row && typeof row === 'object' && row.active !== false
  )

const rowById = (rows, id) =>
  activeRows(rows).find(
    (row) => String(row.id) === String(id) || String(row.slug) === String(id)
  ) || null

const purchaseCode = () => `TARIF-${randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`

function purchaseRow(user, fields) {
  const now = nowIso()
  return {
    id: randomUUID(),
    userId: String(user.id),
    userName: user.name || '',
    userEmail: user.email || '',
    kind: fields.kind,
    planId: fields.planId || '',
    planName: fields.planName || '',
    serviceId: fields.serviceId || '',
    serviceName: fields.serviceName || '',
    listingId: fields.listingId || '',
    listingName: fields.listingName || '',
    itemLabel: fields.itemLabel || '',
    amount: whole(fields.amount),
    listings: whole(fields.listings),
    days: whole(fields.days),
    placement: fields.placement || '',
    paymentMethod: fields.paymentMethod || 'balance',
    status: fields.status || 'paid',
    reference: purchaseCode(),
    paymentRequestId: '',
    note: '',
    // What a campaign took off this purchase, when one was running: the base
    // price stays on the row so «чому 119, а не 149» has an answer later.
    basePrice: whole(fields.basePrice),
    discountAmount: whole(fields.discountAmount),
    createdAt: now,
    paidAt: fields.status === 'paid' ? now : null,
    updatedAt: now,
  }
}

function storePurchase(db, purchase) {
  db[PURCHASES] = [purchase, ...rowsOf(db, PURCHASES)].slice(0, 5000)
  return purchase
}

const publicPurchase = (purchase) => ({
  id: purchase.id,
  kind: purchase.kind,
  planId: purchase.planId || '',
  planName: purchase.planName || '',
  serviceId: purchase.serviceId || '',
  serviceName: purchase.serviceName || '',
  listingId: purchase.listingId || '',
  listingName: purchase.listingName || '',
  itemLabel: purchase.itemLabel || '',
  amount: whole(purchase.amount),
  basePrice: whole(purchase.basePrice) || whole(purchase.amount),
  discountAmount: whole(purchase.discountAmount),
  days: whole(purchase.days),
  listings: whole(purchase.listings),
  paymentMethod: purchase.paymentMethod || 'balance',
  status: purchase.status || 'paid',
  reference: purchase.reference || '',
  createdAt: purchase.createdAt || '',
  paidAt: purchase.paidAt || null,
})

/**
 * The order as the older buy dialog reads a purchase: the same words, the same
 * fields, with one source of truth underneath — the order, not a parallel row.
 */
function legacyPurchaseView(order) {
  const publications = whole(order.publications)
  return {
    id: order.id,
    kind: 'plan',
    planId: order.planId || '',
    planName: order.planName || '',
    serviceId: '',
    serviceName: '',
    listingId: '',
    listingName: '',
    itemLabel: `Пакет ${order.planName} — ${publications} ${plural(
      publications,
      'публікація',
      'публікації',
      'публікацій'
    )}`,
    amount: whole(order.price),
    days: whole(order.placementDays),
    listings: publications,
    paymentMethod: order.paymentMethod || 'balance',
    status: order.status === 'paid' ? 'paid' : 'pending',
    reference: order.number || '',
    createdAt: order.createdAt || '',
    paidAt: order.paidAt || null,
  }
}

/** The account that bought — a different db copy holds the live row. */
function accountRow(db, userId) {
  const users = Array.isArray(db.users) ? db.users : []
  const index = users.findIndex((row) => String(row.id) === String(userId))
  return index === -1 ? null : { users, index, user: users[index] }
}

function applyLegacyPlan(db, purchase) {
  const account = accountRow(db, purchase.userId)
  if (!account) return { error: 'Акаунт покупця вже не існує' }
  account.users[account.index] = {
    ...account.user,
    tariffPlanId: purchase.planId,
    tariffPlanName: purchase.planName || '',
    tariffListings: whole(purchase.listings),
    tariffStartedAt: nowIso(),
    updatedAt: nowIso(),
  }
  db.users = account.users
  return { user: account.users[account.index] }
}

function applyLegacyService(db, purchase, paymentMethod = 'balance') {
  if (purchase.placement === 'listing' || !purchase.listingId) {
    const account = accountRow(db, purchase.userId)
    if (account) {
      account.users[account.index] = {
        ...account.user,
        extraListings: whole(account.user.extraListings) + 1,
        updatedAt: nowIso(),
      }
      db.users = account.users
    }
    return { ok: true }
  }

  const buyer =
    (db.users || []).find((row) => String(row.id) === String(purchase.userId)) || {
      id: purchase.userId,
    }
  const found = deps.findOwnedListing(db, buyer, deps.sellerOfUser(db, buyer), purchase.listingId)
  if (!found) return { error: 'Об’явлення цього просування вже не існує' }

  const days = Math.max(1, whole(purchase.days) || 7)
  const now = Date.now()
  const currentUntil = found.product.promotionExpiresAt || found.product.promotedUntil
  const until = currentUntil ? new Date(currentUntil).getTime() : 0
  const startAt = Number.isFinite(until) && until > now ? new Date(until) : new Date(now)
  const endAt = deps.promotionEnd(startAt.toISOString(), days)
  const tier = purchase.placement === 'vip' ? 'vip' : 'top'

  found.rows[found.index] = {
    ...found.product,
    ...placementFields(found.product, { kind: tier, expiresAt: endAt, now }),
    promotionPlacement: purchase.placement,
    promotionService: purchase.serviceId || '',
  }
  db[found.collection] = found.rows

  const promotion = {
    id: randomUUID(),
    listingId: found.product.id,
    listingName: found.product.name,
    collection: found.collection,
    userId: purchase.userId,
    sellerId: found.product.sellerId || '',
    tier,
    placement: purchase.placement,
    serviceId: purchase.serviceId || '',
    days,
    price: whole(purchase.amount),
    paidFrom: paymentMethod === 'card' ? 'card' : 'wallet',
    paymentMethod,
    paymentStatus: 'paid',
    status: 'active',
    startAt: startAt.toISOString(),
    endAt,
    createdAt: nowIso(),
  }
  db[PROMOTIONS] = [promotion, ...rowsOf(db, PROMOTIONS)]
  return { ok: true, promotion }
}

/**
 * The transfer arrived — called from the panel's one card-payment queue after
 * the owner confirms. The only place a legacy card purchase becomes real.
 */
export function applyPaidTariffPurchase(db, request) {
  const rows = rowsOf(db, PURCHASES)
  const purchaseId = String(request?.purchaseId || request?.refId || '')
  const index = rows.findIndex((row) => String(row.id) === purchaseId)
  if (index === -1) return { error: 'Замовлення цього тарифу вже не існує' }

  const purchase = rows[index]
  const paid = {
    ...purchase,
    status: 'paid',
    paymentMethod: 'card',
    paymentRequestId: request.id,
    paidAt: nowIso(),
    updatedAt: nowIso(),
  }

  const applied = paid.kind === 'plan' ? applyLegacyPlan(db, paid) : applyLegacyService(db, paid, 'card')
  if (applied.error) return applied

  rows[index] = paid
  db[PURCHASES] = rows
  return { purchase: publicPurchase(paid) }
}

/** The transfer never arrived — the purchase is closed, nothing is switched on. */
export function rejectTariffPurchase(db, request) {
  const rows = rowsOf(db, PURCHASES)
  const purchaseId = String(request?.purchaseId || request?.refId || '')
  const index = rows.findIndex((row) => String(row.id) === purchaseId)
  if (index === -1) return null

  rows[index] = {
    ...rows[index],
    status: 'cancelled',
    paymentRequestId: request.id,
    note: String(request?.note || '').slice(0, 500),
    updatedAt: nowIso(),
  }
  db[PURCHASES] = rows
  return rows[index]
}

function legacyBuyRoute(req, res) {
  const user = deps.currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const db = deps.readDb()
  const kind = String(req.body?.kind || 'plan') === 'service' ? 'service' : 'plan'
  const id = String(req.body?.id || '').trim()
  if (!id) return res.status(400).json({ error: 'Оберіть пакет або послугу' })

  if (kind === 'plan') {
    const plan = rowById(db[PLANS], id)
    if (!plan) return res.status(404).json({ error: 'Такий пакет не знайдено — оновіть сторінку' })

    // This door leads to the same engine: a paid package is an ORDER now, so
    // nothing is credited until the money is really there — from the balance at
    // once, or by the owner's confirmation after a transfer.
    const price = whole(plan.price)
    if (price === 0) {
      return res.status(400).json({
        error: `Пакет ${plan.name} безкоштовний: перші ${FREE_LISTINGS} публікації надаються автоматично, оплата не потрібна`,
      })
    }
    // Pressing «Купити» twice in this dialog must leave ONE invoice, exactly as
    // the invoice page does: an order that is still waiting for its money is
    // reused instead of piling a second identical invoice into the panel. An
    // order already sent for review is NOT reused — its money is being checked,
    // and paying from the balance on top of that would charge the buyer twice.
    const planKey = normalizeTariffPlan(plan).id
    const open = rowsOf(db, ORDERS).find(
      (row) =>
        String(row.userId) === String(user.id) &&
        String(row.planId) === planKey &&
        String(row.status) === 'awaiting_payment' &&
        !row.paymentRequestId
    )
    const order = open || buildOrder(db, user, plan)

    const balance = Math.max(0, Number(deps.walletOf(db, user.id).balance) || 0)

    if (deps.choosePaymentMethod(balance, price) === 'card') {
      const request = deps.createPaymentRequest(db, user, {
        kind: 'tariff',
        amount: price,
        refId: order.id,
        title: `Пакет ${order.planName}`,
        meta: { orderId: order.id, planId: order.planId },
      })
      const index = orderIndex(db, order.id)
      db[ORDERS][index] = {
        ...db[ORDERS][index],
        paymentMethod: 'card',
        paymentRequestId: request.id,
        updatedAt: nowIso(),
      }
      audit(db, {
        actorId: user.id,
        actorRole: 'user',
        action: 'tariff_order_created',
        entity: 'tariffOrder',
        entityId: order.id,
        details: `${order.number} · ${order.planName} · ${money(price)} (переказ)`,
      })
      notifyAdmin(db, {
        type: 'tariff_order',
        title: `Нове замовлення №${order.number}`,
        body: orderMessage(db, db[ORDERS][index], 'НОВЕ ЗАМОВЛЕННЯ'),
        orderId: order.id,
      })
      deps.writeDb(db)

      return res.status(202).json({
        needsPayment: true,
        paymentMethod: 'card',
        purchase: legacyPurchaseView(db[ORDERS][index]),
        order: publicOrder(db[ORDERS][index]),
        request,
        card: deps.paymentCardOf(db),
        balance,
        price,
        shortfall: deps.shortfallFor(balance, price),
      })
    }

    // The balance covers it: the money moves and the package is switched on in
    // the same write, through the same activation the panel uses.
    const wallet = deps.walletOf(db, user.id)
    const balanceAfter = Math.max(0, balance - price)
    const transaction = deps.pushWalletTransaction(db, {
      userId: user.id,
      type: 'expense',
      amount: price,
      balanceAfter,
      description: `Пакет публікацій «${order.planName}»`,
    })
    deps.saveWallet(db, { ...wallet, balance: balanceAfter })

    const activated = activateOrder(db, order, { actorId: user.id, actorRole: 'user' })
    if (activated.error) return res.status(400).json({ error: activated.error })

    const index = orderIndex(db, order.id)
    db[ORDERS][index] = { ...activated.order, paymentMethod: 'balance' }
    deps.writeDb(db)

    return res.status(201).json({
      purchase: legacyPurchaseView(db[ORDERS][index]),
      order: publicOrder(db[ORDERS][index]),
      transaction,
    })
  }

  // A single placement keeps its own, wallet-first flow.
  const service = rowById(db[SERVICES], id)
  if (!service) return res.status(404).json({ error: 'Таку послугу не знайдено — оновіть сторінку' })

  const basePrice = whole(service.price)
  const days = Math.max(1, whole(service.durationDays) || 7)
  const placement = String(service.placement || 'vip')

  // A campaign running on the VIP or the ТОП service (РЕКЛАМА › Акції та
  // знижки) applies here exactly as it applies on the receipt of
  // /payment/tier: the price list's amount goes in, the price of this moment
  // comes out — one discount, never two. The other placements («Виділення в
  // розділі», «Разова публікація») are different services, so no campaign of
  // VIP or ТОП can move their price.
  const adQuote = ['vip', 'top'].includes(placement)
    ? quoteAdPrice(db, {
        serviceKey: placement,
        planId: `${placement}-${days}`,
        days,
        basePrice,
      })
    : null
  const price = adQuote ? adQuote.finalPrice : basePrice

  let found = null
  if (placement !== 'listing') {
    found = deps.findOwnedListing(db, user, deps.sellerOfUser(db, user), String(req.body?.listingId || ''))
    if (!found) return res.status(404).json({ error: 'Оберіть своє об’явлення, яке просуваємо' })
    if (!deps.isPublicListing(found.product)) {
      return res.status(400).json({ error: 'Спочатку дочекайтесь публікації об’явлення' })
    }
  }

  const purchase = purchaseRow(user, {
    kind: 'service',
    serviceId: service.id,
    serviceName: service.name || '',
    listingId: found ? found.product.id : '',
    listingName: found ? found.product.name : '',
    itemLabel: `${service.name}${found ? ` — ${found.product.name}` : ''}`,
    amount: price,
    basePrice,
    discountAmount: adQuote ? adQuote.discountAmount : 0,
    days,
    placement,
    paymentMethod: 'balance',
    status: 'paid',
  })

  if (price === 0) {
    purchase.note = 'Безкоштовна послуга — гроші не списувались'
    storePurchase(db, purchase)
    const applied = applyLegacyService(db, purchase, 'balance')
    if (applied.error) return res.status(400).json({ error: applied.error })
    deps.writeDb(db)
    return res.status(201).json({ purchase: publicPurchase(purchase) })
  }

  const balance = Math.max(0, Number(deps.walletOf(db, user.id).balance) || 0)
  if (deps.choosePaymentMethod(balance, price) === 'card') {
    storePurchase(db, purchase)
    // What was quoted is kept with the purchase: the owner's confirmation
    // activates the placement at this very amount, whatever the campaign does
    // tomorrow.
    if (adQuote) recordAdPriceSnapshot(db, { ...adSnapshotFor(adQuote, { kind: 'service' }), orderId: purchase.id })
    const request = deps.createPaymentRequest(db, user, {
      kind: 'tariff',
      amount: purchase.amount,
      refId: purchase.id,
      title: purchase.itemLabel,
      meta: {
        purchaseId: purchase.id,
        serviceId: purchase.serviceId || '',
        listingId: purchase.listingId || '',
        priceSnapshot: adQuote ? adSnapshotFor(adQuote, { kind: 'service', orderId: purchase.id }) : null,
      },
    })
    purchase.paymentMethod = 'card'
    purchase.status = 'pending'
    purchase.paymentRequestId = request.id
    purchase.updatedAt = nowIso()
    deps.writeDb(db)
    return res.status(202).json({
      needsPayment: true,
      paymentMethod: 'card',
      purchase: publicPurchase(purchase),
      request,
      card: deps.paymentCardOf(db),
      balance,
      price: purchase.amount,
      shortfall: deps.shortfallFor(balance, purchase.amount),
    })
  }

  const wallet = deps.walletOf(db, user.id)
  const balanceAfter = Math.max(0, balance - price)
  const transaction = deps.pushWalletTransaction(db, {
    userId: user.id,
    type: 'expense',
    amount: price,
    balanceAfter,
    description: `${service.name}${found ? ` · ${found.product.name}` : ''}`,
  })
  deps.saveWallet(db, { ...wallet, balance: balanceAfter })
  storePurchase(db, purchase)
  // The charged amount, next to the purchase it belongs to — one row per order.
  if (adQuote) recordAdPriceSnapshot(db, { ...adSnapshotFor(adQuote, { kind: 'service' }), orderId: purchase.id })
  const applied = applyLegacyService(db, purchase, 'balance')
  if (applied.error) return res.status(400).json({ error: applied.error })
  deps.writeDb(db)

  res.status(201).json({
    purchase: publicPurchase(purchase),
    promotion: applied.promotion || null,
    transaction,
  })
}

/** What the seller already bought from this page. */
function legacyMyTariffRoute(req, res) {
  const user = deps.currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = deps.readDb()
  const purchases = rowsOf(db, PURCHASES)
    .filter((row) => String(row.userId) === String(user.id))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 25)
    .map(publicPurchase)
  res.json({
    plan: planById(db[PLANS], user.tariffPlanId),
    planSince: user.tariffStartedAt || null,
    extraListings: whole(user.extraListings),
    purchases,
    balance: Math.max(0, Number(deps.walletOf(db, user.id).balance) || 0),
  })
}

// ===========================================================================
// Mounting
// ===========================================================================

/** Mounted by server.js once, next to the other public API routes. */
export function registerTariffRoutes(app, dependencies) {
  deps = dependencies

  // One housekeeping pass per start: a receipt file whose row is gone (an order
  // removed from the panel, a database restored from a backup) would otherwise
  // sit in storage/receipts forever. Files younger than an hour are left alone,
  // because multer writes the name a moment before its row is saved.
  try {
    const removed = sweepOrphanReceipts(RECEIPTS_DIR, rowsOf(deps.readDb(), RECEIPTS), {
      graceMs: 60 * 60 * 1000,
    })
    if (removed.length) console.log(`[receipts] прибрано ${removed.length} файл(ів) без замовлення`)
  } catch (error) {
    /* housekeeping must never stop the server from starting */
  }

  // Public
  app.get('/api/tariffs/plans', plansRoute)
  app.get('/api/tariffs/payment-settings', paymentSettingsRoute)
  app.post(
    '/api/tariffs/orders',
    deps.limiter({ name: 'tariff-order', limit: 40, windowMs: 60 * 60 * 1000 }),
    createOrderRoute
  )
  app.get('/api/tariffs/orders/:id', orderRoute)
  app.get('/api/tariffs/orders/:id/receipt', receiptRoute)
  app.post(
    '/api/tariffs/orders/:id/receipt',
    deps.limiter({ name: 'tariff-receipt', limit: 30, windowMs: 15 * 60 * 1000 }),
    receiptUploadRoute
  )

  // The buyer's cabinet
  app.get('/api/me/tariff', myTariffRoute)
  app.get('/api/me/tariff-orders', myOrdersRoute)
  app.get('/api/me/promotions', myPromotionsRoute)
  app.post('/api/me/promotions', spendPromotionRoute)

  // The owner's panel
  app.get('/api/admin/tariff-orders', adminOrdersRoute)
  app.get('/api/admin/tariff-orders/:id', adminOrderRoute)
  app.post('/api/admin/tariff-orders/:id/confirm', adminConfirmRoute)
  app.post('/api/admin/tariff-orders/:id/reject', adminRejectRoute)
  app.post('/api/admin/tariff-orders/:id/cancel', adminCancelRoute)
  app.get('/api/admin/tariff-plans', adminPlansRoute)
  app.post('/api/admin/tariff-plans', adminPlanCreateRoute)
  app.patch('/api/admin/tariff-plans/:id', adminPlanUpdateRoute)
  app.delete('/api/admin/tariff-plans/:id', adminPlanDeleteRoute)
  app.get('/api/admin/tariff-subscriptions', adminSubscriptionsRoute)
  app.get('/api/admin/payment-settings', adminPaymentSettingsRoute)
  app.patch('/api/admin/payment-settings', adminPaymentSettingsSaveRoute)
  app.get('/api/admin/telegram-settings', adminTelegramSettingsRoute)
  app.patch('/api/admin/telegram-settings', adminTelegramSettingsSaveRoute)
  app.get('/api/admin/audit-log', adminAuditRoute)
  app.get('/api/admin/notifications', adminNoticesRoute)
  app.post('/api/admin/notifications/:id/read', adminNoticeReadRoute)

  // The earlier wallet-first purchase and its history
  app.post('/api/me/tariffs/purchase', legacyBuyRoute)
  app.get('/api/me/tariffs', legacyMyTariffRoute)
}

/** Exposed for the seed scripts and the server's own checks. */
export const TARIFF_COLLECTIONS = {
  PLANS,
  SERVICES,
  PURCHASES,
  ORDERS,
  RECEIPTS,
  SUBSCRIPTIONS,
  PAYMENT_SETTINGS,
  TELEGRAM_SETTINGS,
  TELEGRAM_OUTBOX,
  AUDIT,
  ADMIN_NOTICES,
  USER_NOTICES,
  PROMOTIONS,
  EVENTS,
  ALLOCATIONS,
  LEDGER,
  QUOTA,
}

export { featureLines, orderStatusLabel }
