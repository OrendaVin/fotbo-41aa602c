// ── Тов-баннер orders: buying the paid strip ───────────────────────────────
//
// The listing page carries a paid strip (see server-product-banner.js). This
// module is the PURCHASE behind it — the part a buyer touches:
//
//   «скільки це коштує і на які строки?»   GET  /api/product-banner/offer
//   «я хочу замовити»                      POST /api/product-banner/orders
//   «що з моїм замовленням?»               POST /api/product-banner/order-status
//   «ось моя квитанція»                    POST /api/product-banner/orders/:number/receipt
//
// A GUEST BUYS WITHOUT AN ACCOUNT. No registration is asked for anywhere on the
// path: a name or a company, a phone, an e-mail, two pictures, a link and a
// length is the whole form. The order gets a number («TBN-100001») and the buyer
// gets an access key, so he can open HIS order later without an account — and a
// guest who lost the key finds it again by the number plus the phone or e-mail he
// ordered with. A registered visitor gets the same order, tied to his account, so
// his cabinet lists it next to everything else he bought.
//
// THE PRICE COMES FROM THE OWNER'S PRICE LIST, NEVER FROM THE BROWSER. The
// length is priced by РЕКЛАМА › Ціни та тарифи and then a running campaign
// (РЕКЛАМА › Акції та знижки) may take something off it — through the same
// `quoteAdPrice()` the rest of the site charges with. One discount at most, never
// two, and the numbers that were quoted are FROZEN into the order.
//
// NOTHING IS SHOWN BEFORE IT IS PAID. Creating an order writes one row of
// `bannerOrders` and nothing else: no banner exists yet. The owner confirms the
// money in РЕКЛАМА › Замовлення реклами, and THAT call writes the
// `productBanners` row the listing page shows — for exactly the length that was
// bought, counting from the confirmation. When that window ends the strip
// disappears on its own, because the place derives its status from the dates.
//
// NO SECOND PAYMENT SYSTEM. The money goes to the same card the site already
// shows (the top-up requisites), the slip is checked by the same rules
// (server-receipts.js) and stored outside `public/`, and the owner is told in the
// panel and on Telegram exactly like a tariff order — the same collections, the
// same settings row, no new switches.
//
// WHO READS WHAT:
//   GET    /api/product-banner/offer                       public — lengths + prices;
//   POST   /api/product-banner/orders                      public — create (guest or owner);
//   GET    /api/product-banner/orders/:number              buyer (key / contact) or owner;
//   POST   /api/product-banner/orders/:number/claim         buyer — «я оплатив(ла)»;
//   POST   /api/product-banner/orders/:number/receipt       buyer — attach the slip;
//   GET    /api/product-banner/orders/:number/receipt       buyer or owner — the slip itself;
//   POST   /api/product-banner/orders/:number/cancel        buyer — while unpaid;
//   POST   /api/product-banner/order-status                 public — find an order by contact;
//   POST   /api/product-banner/upload                       public — the two pictures;
//   GET    /api/me/banner-orders                            account — my orders;
//   GET    /api/admin/banner-orders                         admin — every order;
//   GET    /api/admin/banner-orders/:id                     admin — one order + its banner;
//   POST   /api/admin/banner-orders/:id/confirm             admin — money arrived → activate;
//   POST   /api/admin/banner-orders/:id/reject              admin — money missing → reject;
//   POST   /api/admin/banner-orders/:id/cancel              admin — close an unpaid order.
//
// The module owns no state of its own: `registerBannerOrderRoutes` receives the
// helpers server.js already has, so reading and writing db.json has exactly one
// implementation.

import { createHash, randomBytes, randomUUID } from 'crypto'
import { closeSync, existsSync, mkdirSync, openSync, readSync, unlinkSync } from 'fs'
import { dirname, extname, join } from 'path'
import { fileURLToPath } from 'url'
import multer from 'multer'

import { settingsOf } from './server-telegram.js'
// The money side of banner advertising: ONE row of requisites, ONE switch and ONE
// journal, edited in «Банерна реклама» → «Налаштування оплати реклами». This
// module only ever READS it (the panel is the only writer) — see
// server-banner-payment-settings.js.
import {
  buildSeededBannerPaymentSettings,
  readBannerPaymentRow,
} from './server-banner-payment-settings.js'
// The owner's phone: the four PAID advertising events (VIP, ТОП, підняття, банер)
// are announced from ONE place — server-ad-notifications.js — so a purchase has
// one dedupe key and can never be sent twice, whichever payment path produced it.
import { queueBannerPurchase, startAdNotificationSync } from './server-ad-notifications.js'
import { loadPromotionPricing } from './server-promo-pricing.js'
import {
  adSnapshotFor,
  loadAdPromotions,
  quoteAdPrice,
  recordAdPriceSnapshot,
} from './server-ad-promotions.js'
import { loadProductBanners } from './server-product-banner.js'
import {
  RECEIPT_FORMAT_MESSAGE,
  RECEIPT_MAX_BYTES,
  allowedReceiptType,
  receiptStorageName,
  receiptTypeForName,
  safeReceiptPath,
  verifyReceiptFile,
} from './server-receipts.js'
import { tariffsFor } from './src/lib/promotionPricing.js'
import { serviceOffers } from './src/lib/adPromotions.js'
import {
  PRODUCT_BANNER_COLLECTION,
  PRODUCT_BANNER_SIZES,
  PRODUCT_BANNER_STATUS_LABELS,
  normalizeProductBanner,
  productBannerStatus,
  productBannerSummary,
  storedStatusFor,
  validateProductBannerInput,
} from './src/lib/productBanner.js'
import {
  BANNER_ORDER_COLLECTION,
  BANNER_ORDER_IMAGE_MAX_BYTES,
  BANNER_ORDER_IMAGE_TYPES,
  BANNER_ORDER_SERVICE_KEY,
  BANNER_ORDER_TIMEZONE,
  adminBannerOrder,
  bannerActivationWindow,
  bannerMoneyLabel,
  bannerOrderAcceptsPayment,
  bannerOrderAuditLine,
  bannerOrderEvent,
  bannerOrderStatus,
  bannerOrderSummary,
  bannerTermLabel,
  contactMatchesOrder,
  nextBannerOrderNumber,
  normalizeBannerOrder,
  publicBannerOrder,
  sniffImageType,
  validateBannerOrderInput,
} from './src/lib/bannerOrder.js'
// Три контакти покупця — імʼя, телефон і пошта — в одному модулі з формою:
// `buyerContactLines()` друкує ті самі три рядки, які власник бачить у картці
// замовлення, і вони ж їдуть у Telegram, коли покупець натискає «Я оплатив(ла)».
import { buyerContactLines } from './src/lib/contactForm.js'
// What the buyer is shown and what the order keeps. The requisites are read from
// the banner row (never from the top-up card any more), the switch decides
// whether money may be taken at all, and every new order freezes the requisites
// it was quoted so a later change of card cannot rewrite an older deal.
import {
  BANNER_PAYMENTS_CLOSED_NOTICE,
  BANNER_PAYMENT_CURRENCY,
  BANNER_SERVICE_NAME,
  bannerPaymentSnapshot,
  bannerPaymentStatus,
  bannerPaymentsOpen,
  hasBannerPaymentSnapshot,
  maskCardNumber,
  publicBannerPaymentSettings,
} from './src/lib/bannerPaymentSettings.js'
// The owner's queue: the two axes of an advertising order, the five moves he can
// make, the words of the journal and the search/filters every table needs. Pure
// and shared, so the panel and these routes can never disagree.
import {
  AD_ORDER_EVENT_COLLECTION,
  AD_ORDER_EVENT_LIMIT,
  AD_ORDER_SORTS,
  adOrderActionGuard,
  adOrderEvent,
  adOrderEventViews,
  adOrderFacets,
  adOrderPlacementState,
  adOrderRow,
  availableAdOrderActions,
  filterAdOrders,
  latestAdOrderEvent,
  sortAdOrders,
} from './src/lib/adOrderStatus.js'

const __dirname = dirname(fileURLToPath(import.meta.url))

const ORDERS = BANNER_ORDER_COLLECTION
const BANNERS = PRODUCT_BANNER_COLLECTION
const RECEIPTS = 'orderReceipts'
const AUDIT = 'auditLog'
const ADMIN_NOTICES = 'adminNotifications'
const USER_NOTICES = 'userNotifications'
const TELEGRAM_OUTBOX = 'telegramOutbox'

const AUDIT_LIMIT = 2000
const HISTORY_LIMIT = 60
const DAY = 24 * 60 * 60 * 1000

/** Receipts never live in public/uploads: a bank slip is not a picture on the site. */
const RECEIPTS_DIR = join(__dirname, 'storage', 'receipts')
if (!existsSync(RECEIPTS_DIR)) mkdirSync(RECEIPTS_DIR, { recursive: true })

/** The two banner pictures ARE public — they are shown on a listing page. */
const UPLOADS_DIR = join(__dirname, 'public', 'uploads')
if (!existsSync(UPLOADS_DIR)) mkdirSync(UPLOADS_DIR, { recursive: true })

/** The collection names, for the tests and for a caller that needs them. */
export const BANNER_ORDER_STORE = { orders: ORDERS, banners: BANNERS, receipts: RECEIPTS }

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback

const rowsOf = (db, key) => (Array.isArray(db?.[key]) ? db[key] : [])
const nowIso = () => new Date().toISOString()

const sha256 = (value) => createHash('sha256').update(String(value)).digest('hex')

/** A new access key for a buyer who has no account — never stored in clear. */
const newAccessKey = () => randomBytes(24).toString('hex')

function appendAudit(db, { actorId = 'system', actorRole = 'system', action, entityId, details, at }) {
  db[AUDIT] = [
    ...rowsOf(db, AUDIT),
    {
      id: randomUUID(),
      actorId,
      actorRole,
      action,
      entity: ORDERS,
      entityId: String(entityId || ''),
      details: String(details || '').slice(0, 900),
      createdAt: at || nowIso(),
    },
  ].slice(-AUDIT_LIMIT)
}

/**
 * Tell the owner through both doors the site already has: a row the panel lists
 * and, when the bot is set up, a message on his phone. No new switch is
 * introduced — the queue rides on the Telegram settings that already exist.
 */
function notifyAdmin(db, { type, title, body, orderId = '', receiptId = '' }) {
  const settings = settingsOf(db)
  const notice = {
    id: randomUUID(),
    type: String(type || 'banner_order'),
    title: String(title || ''),
    body: String(body || ''),
    orderId: String(orderId || ''),
    receiptId: String(receiptId || ''),
    read: false,
    telegram: 'skipped',
    createdAt: nowIso(),
  }
  db[ADMIN_NOTICES] = [notice, ...rowsOf(db, ADMIN_NOTICES)].slice(0, 1000)

  if (settings.enabled && settings.botToken && settings.adminChatId) {
    db[TELEGRAM_OUTBOX] = [
      {
        id: randomUUID(),
        noticeId: notice.id,
        chatId: settings.adminChatId,
        text: String(body || title || ''),
        orderId: notice.orderId,
        receiptId: notice.receiptId,
        type: notice.type,
        status: 'queued',
        attempts: 0,
        error: '',
        createdAt: notice.createdAt,
        sentAt: null,
      },
      ...rowsOf(db, TELEGRAM_OUTBOX),
    ].slice(0, 1000)
    notice.telegram = 'queued'
  }
  return notice
}

/** Tell the buyer — his cabinet reads these lines. */
function notifyUser(db, { userId, type, title, body, orderId = '' }) {
  if (!userId) return null
  const notice = {
    id: randomUUID(),
    userId: String(userId),
    type: String(type || 'banner_order'),
    title: String(title || ''),
    body: String(body || ''),
    orderId: String(orderId || ''),
    read: false,
    createdAt: nowIso(),
  }
  db[USER_NOTICES] = [notice, ...rowsOf(db, USER_NOTICES)].slice(0, 2000)
  return notice
}

// ---------------------------------------------------------------------------
// Що власник читає про замовлення — у панелі й на телефоні
// ---------------------------------------------------------------------------
//
// Три сповіщення про ОДНЕ замовлення несуть ті самі три контакти покупця —
// імʼя, телефон і пошту, — бо саме за ними власник телефонує й звіряє переказ із
// випискою банку. Тексти зібрані тут, а не в трьох місцях маршрутів, щоб «Я
// оплатив(ла)» і прикріплена квитанція не могли розійтися в тому, що вони
// повідомляють, і щоб обидва повідомлення містили контакти, а не лише суму.

/** Нове замовлення: хто, за яким номером телефону, на яку пошту, що й за скільки. */
export function bannerOrderCreatedNotice(order) {
  return {
    type: 'banner_order',
    title: `Нове замовлення Тов-баннера — №${order.orderNumber}`,
    body: [
      `Нове замовлення Тов-баннера №${order.orderNumber}`,
      ...buyerContactLines(order),
      `Строк: ${bannerTermLabel(order.termDays)}`,
      `Сума: ${bannerMoneyLabel(order.totalPrice)}${
        order.priceSnapshot?.discountAmount
          ? ` (акція, −${bannerMoneyLabel(order.priceSnapshot.discountAmount)})`
          : ''
      }`,
      order.totalPrice > 0
        ? 'Статус: очікує оплати'
        : 'Статус: акція покрила вартість — показ активовано, платити нічого',
    ].join('\n'),
    orderId: order.id,
  }
}

/**
 * «Я оплатив(ла)» — головне повідомлення про гроші.
 *
 * Покупцеві не треба нічого вводити вдруге: номер замовлення, імʼя, телефон,
 * пошта й сума вже лежать у замовленні, і власник бачить їх усі в одному
 * повідомленні — можна одразу подзвонити, не відкриваючи панель.
 */
export function bannerClaimNotice(order) {
  return {
    type: 'banner_receipt',
    title: `Тов-баннер: покупець позначив оплату — №${order.orderNumber}`,
    body: [
      `Замовлення №${order.orderNumber}: покупець позначив оплату.`,
      ...buyerContactLines(order),
      `Строк: ${bannerTermLabel(order.termDays)}`,
      `Сума: ${bannerMoneyLabel(order.totalPrice)}`,
      `Квитанція: ${order.receiptId || order.receipt?.fileName ? 'прикріплена' : 'не прикріплена'}`,
    ].join('\n'),
    orderId: order.id,
  }
}

/** Квитанція до замовлення — ті самі контакти, щоб власник знав, кому дзвонити. */
export function bannerReceiptNotice(order) {
  return {
    type: 'banner_receipt',
    title: `Тов-баннер: квитанція до №${order.orderNumber}`,
    body: [
      `Квитанцію до замовлення №${order.orderNumber} отримано.`,
      ...buyerContactLines(order),
      `Сума: ${bannerMoneyLabel(order.totalPrice)}`,
      'Банер активується після підтвердження оплати.',
    ].join('\n'),
    orderId: order.id,
    receiptId: order.receiptId || '',
  }
}

// ---------------------------------------------------------------------------
// Reading the store
// ---------------------------------------------------------------------------

/** Every stored order, normalised. A row without an id is dropped. */
export function loadBannerOrders(db) {
  return rowsOf(db, ORDERS)
    .map(normalizeBannerOrder)
    .filter((order) => order.id)
}

/** One order by its printed number («TBN-100001», «№TBN-100001») or its id. */
export function findBannerOrder(db, handle) {
  const wanted = str(handle).replace(/^№\s*/, '').toUpperCase()
  if (!wanted) return null
  return (
    loadBannerOrders(db).find(
      (order) => order.orderNumber === wanted || order.id === str(handle),
    ) || null
  )
}

/** Save one order back into its collection, replacing the row it came from. */
function saveOrder(db, order) {
  const rows = rowsOf(db, ORDERS)
  const index = rows.findIndex((row) => String(row?.id || '') === order.id)
  if (index === -1) db[ORDERS] = [{ ...order }, ...rows]
  else {
    rows[index] = { ...order }
    db[ORDERS] = rows
  }
  return order
}

function historyOf(order, line) {
  return [line, ...(order.history || [])].slice(0, HISTORY_LIMIT)
}

// ---------------------------------------------------------------------------
// Access: the owner's token, the buyer's own session, or the buyer's key
// ---------------------------------------------------------------------------

/** The key a buyer carries: query, header or body — whichever the screen sent. */
function orderKeyOf(req) {
  return str(
    req.query?.token ||
      req.query?.key ||
      (typeof req.get === 'function' ? req.get('x-order-token') : '') ||
      req.body?.token ||
      req.body?.orderToken,
  )
}

/** Does this request have the right to open the order? */
function canOpenOrder(req, deps, order, key) {
  if (!order) return false
  if (typeof deps.isAuthed === 'function' && deps.isAuthed(req)) return true
  const user = typeof deps.currentUser === 'function' ? deps.currentUser(req) : null
  if (user && order.userId && String(order.userId) === String(user.id)) return true
  const hashes = order.accessHashes || []
  if (!key || !hashes.length) return false
  const wanted = sha256(key)
  return hashes.includes(wanted)
}

/** The sentence a buyer sees when the order is not his to open. */
const ACCESS_ERROR = 'Це замовлення не відкрито. Вкажіть номер замовлення та телефон або пошту, вказані при оформленні.'

// ---------------------------------------------------------------------------
// The price list of the place
// ---------------------------------------------------------------------------

/**
 * The lengths the owner sells right now, each with the price of THIS moment:
 * the price list's number, the campaign that may take something off it, and the
 * dates the deal ends. Exactly what the form, the payment page and the server
 * charge see — one function, one answer.
 */
export function bannerOfferOf(db, now = Date.now()) {
  const state = loadPromotionPricing(db).state
  const promotions = loadAdPromotions(db)
  const offers = serviceOffers({
    serviceKey: BANNER_ORDER_SERVICE_KEY,
    tariffs: tariffsFor(state, BANNER_ORDER_SERVICE_KEY),
    promotions,
    now,
  })
  const service = (state.services || []).find((row) => row.code === BANNER_ORDER_SERVICE_KEY)
  const onSale = service ? service.enabled !== false : true

  const terms = offers.tariffs.map((row) => ({
    planId: row.planId,
    days: row.days,
    durationLabel: bannerTermLabel(row.days),
    basePrice: row.basePrice,
    basePriceLabel: bannerMoneyLabel(row.basePrice),
    finalPrice: row.finalPrice,
    finalPriceLabel: bannerMoneyLabel(row.finalPrice),
    discountAmount: row.discountAmount,
    discountLabel: bannerMoneyLabel(row.discountAmount),
    hasDiscount: row.hasDiscount,
    badge: row.badge || '',
    discountType: row.discountType || '',
    discountValue: Number(row.discountValue) || 0,
    promotionId: row.promotionId || '',
    promotionTitle: row.promotionTitle || '',
    promotion: row.promotion || null,
    endsAt: row.endsAt || '',
    endsAtLabel: row.endsAtLabel || '',
    endsLabel: row.endsLabel || '',
  }))

  return {
    serviceKey: BANNER_ORDER_SERVICE_KEY,
    serviceLabel: 'Тов-баннер',
    // A service whose switch is off is not buyable, even if its lengths exist.
    onSale: onSale && terms.length > 0,
    currency: 'UAH',
    terms,
  }
}

// ---------------------------------------------------------------------------
// Activation — the moment the advertisement becomes real
// ---------------------------------------------------------------------------

/**
 * Turn a CONFIRMED payment into a running banner.
 *
 * This is the only function in the project that writes a `productBanners` row
 * from a purchase, so «an unpaid order shows nothing» is a property of the code
 * rather than of anybody's memory. The row is checked through the place's own
 * gate (`validateProductBannerInput`), so a purchase can never create a banner
 * the panel itself would refuse.
 *
 * Returns `{ order, banner }` or `{ error }`.
 */
export function activateBannerOrder(db, order, { actorId = 'admin', note = '', now = Date.now() } = {}) {
  if (!order) return { error: 'Замовлення не знайдено' }
  if (order.paidAt) return { error: 'Оплату за цим замовленням уже підтверджено' }
  if (order.status === 'cancelled') return { error: 'Замовлення скасовано — активувати нічого' }

  const window = bannerActivationWindow(order, now)
  if (!window) return { error: 'У замовленні немає строку розміщення — перевірте дані' }

  const checked = validateProductBannerInput(
    {
      name: `Тов-баннер · ${order.customerName}`.slice(0, 120),
      imageDesktopUrl: order.desktopImageUrl,
      imageMobileUrl: order.mobileImageUrl,
      linkUrl: order.targetUrl,
      enabled: true,
      startsAt: window.startsAt,
      endsAt: window.endsAt,
      tariffDays: window.days,
      pricePaid: order.totalPrice,
    },
    { now },
  )
  if (!checked.ok) return { error: checked.error }

  const stamp = new Date(now).toISOString()
  const banners = loadProductBanners(db)
  const existing = banners.find((row) => row.id === order.bannerId) || null

  const banner = normalizeProductBanner({
    ...(existing || {}),
    id: existing?.id || randomUUID(),
    ...checked.banner,
    orderId: order.id,
    status: storedStatusFor(checked.banner, now),
    createdAt: existing?.createdAt || stamp,
    updatedAt: stamp,
  })

  db[BANNERS] = existing
    ? banners.map((row) => (row.id === banner.id ? banner : row))
    : [banner, ...banners]

  // The slip, if one was attached, is approved with the payment it proves.
  if (order.receiptId) {
    const receipts = rowsOf(db, RECEIPTS)
    const index = receipts.findIndex((row) => String(row.id) === order.receiptId)
    if (index !== -1) {
      receipts[index] = {
        ...receipts[index],
        status: 'approved',
        reviewedAt: stamp,
        reviewedBy: actorId,
      }
      db[RECEIPTS] = receipts
    }
  }

  const next = normalizeBannerOrder({
    ...order,
    status: 'active',
    paidAt: stamp,
    paymentMethod: order.paymentMethod || 'card',
    startsAt: window.startsAt,
    endsAt: window.endsAt,
    bannerId: banner.id,
    rejectReason: '',
    adminNote: note ? String(note).slice(0, 500) : order.adminNote,
    expiresNotifiedAt: '',
    updatedAt: stamp,
    history: historyOf(
      order,
      bannerOrderEvent('paid', 'Оплату підтверджено, банер активовано', { at: stamp, by: actorId, note }),
    ),
  })

  // What was actually charged, kept with the order it belongs to.
  recordAdPriceSnapshot(db, {
    ...(order.priceSnapshot || {}),
    orderId: order.id,
    kind: 'banner_order',
    serviceKey: BANNER_ORDER_SERVICE_KEY,
    planId: order.priceSnapshot?.planId || `${BANNER_ORDER_SERVICE_KEY}-${order.termDays}`,
    days: order.termDays,
    appliedAt: stamp,
  })

  return { order: next, banner }
}

// ---------------------------------------------------------------------------
// Rejection, cancellation, expiry
// ---------------------------------------------------------------------------

/** The money did not arrive (or the campaign was refused): nothing is shown. */
export function rejectBannerOrder(db, order, { reason = '', actorId = 'admin', now = Date.now() } = {}) {
  if (!order) return { error: 'Замовлення не знайдено' }
  if (order.paidAt) return { error: 'Оплату вже підтверджено — замовлення не можна відхилити' }
  const stamp = new Date(now).toISOString()
  const why = str(reason, 'Оплату не знайдено').slice(0, 500)

  const next = normalizeBannerOrder({
    ...order,
    status: 'rejected',
    rejectReason: why,
    claim: null,
    updatedAt: stamp,
    history: historyOf(order, bannerOrderEvent('rejected', 'Оплату відхилено', { at: stamp, by: actorId, note: why })),
  })

  if (order.receiptId) {
    const receipts = rowsOf(db, RECEIPTS)
    const index = receipts.findIndex((row) => String(row.id) === order.receiptId)
    if (index !== -1) {
      receipts[index] = {
        ...receipts[index],
        status: 'rejected',
        reviewedAt: stamp,
        reviewedBy: actorId,
        rejectReason: why,
      }
      db[RECEIPTS] = receipts
    }
  }
  return { order: next }
}

/** A buyer (or the owner) closes an order nobody paid for. */
export function cancelBannerOrder(db, order, { by = 'buyer', reason = '', now = Date.now() } = {}) {
  if (!order) return { error: 'Замовлення не знайдено' }
  if (order.paidAt) return { error: 'Оплачене замовлення не можна скасувати' }
  if (order.status === 'cancelled') return { error: 'Замовлення вже скасовано' }

  const stamp = new Date(now).toISOString()
  const next = normalizeBannerOrder({
    ...order,
    status: 'cancelled',
    claim: null,
    updatedAt: stamp,
    history: historyOf(order, bannerOrderEvent('cancelled', 'Замовлення скасовано', { at: stamp, by, note: reason })),
  })
  return { order: next }
}

/**
 * Move every paid order to where its dates say it stands — and announce the one
 * transition nobody wants to miss: a campaign that just ended.
 *
 * The site does not need this to stop showing an advertisement (the place reads
 * its own window), but the ORDER and the panel do: «термін минув» is a fact
 * about the purchase, and the buyer is told once.
 */
export function sweepBannerOrders(db, now = Date.now(), deps = null) {
  const rows = rowsOf(db, ORDERS)
  if (!rows.length) return { changed: 0 }

  const stamp = new Date(now).toISOString()
  let changed = 0

  db[ORDERS] = rows.map((row) => {
    const order = normalizeBannerOrder(row)
    if (!order.id || !order.paidAt) return row
    const status = bannerOrderStatus(order, now)
    if (status === order.status) return row

    changed += 1
    const next = { ...row, status, updatedAt: stamp }

    if (status === 'expired') {
      next.expiredAt = stamp
      if (!order.expiresNotifiedAt) {
        next.expiresNotifiedAt = stamp
        if (deps) announceExpiry(db, { ...order, status }, stamp)
      }
    }
    return next
  })

  return { changed }
}

function announceExpiry(db, order, stamp) {
  const summary = bannerOrderSummary(order, new Date(stamp).getTime())
  notifyUser(db, {
    userId: order.userId,
    type: 'banner_expired',
    title: `Показ Тов-баннера завершився — ${order.orderNumber}`,
    body: `Термін розміщення за замовленням №${order.orderNumber} (${summary.termLabel}) завершився ${summary.endsAtLabel}. Банер знято зі сторінок оголошень.`,
    orderId: order.id,
  })
  notifyAdmin(db, {
    type: 'banner_expired',
    title: `Тов-баннер: строк минув — №${order.orderNumber}`,
    body: `Тов-баннер за замовленням №${order.orderNumber} (${order.customerName}) завершив показ ${summary.endsAtLabel}.`,
    orderId: order.id,
  })
  appendAudit(db, {
    action: 'banner_order_expired',
    entityId: order.id,
    details: bannerOrderAuditLine(order),
    at: stamp,
  })
  appendAdOrderEvent(db, {
    orderId: order.id,
    orderNumber: order.orderNumber,
    at: stamp,
    actor: 'system',
    action: 'expired',
    fromStatus: 'active',
    toStatus: 'expired',
    note: `Куплений строк завершився: ${summary.endsAtLabel}`,
  })
}

// ---------------------------------------------------------------------------
// Uplinks: the two pictures and the bank slip
// ---------------------------------------------------------------------------

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = extname(file.originalname).toLowerCase()
      cb(null, `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`)
    },
  }),
  limits: { fileSize: BANNER_ORDER_IMAGE_MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = extname(file.originalname).toLowerCase()
    cb(null, ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext))
  },
})

const receiptUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, RECEIPTS_DIR),
    filename: (_req, file, cb) => cb(null, receiptStorageName(file.originalname)),
  }),
  limits: { fileSize: RECEIPT_MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const expected = receiptTypeForName(file.originalname)
    const mime = String(file.mimetype || '')
    const okMime = Boolean(expected) && (mime === expected || mime === 'application/octet-stream')
    if (!expected || !okMime) return cb(new Error(RECEIPT_FORMAT_MESSAGE))
    cb(null, true)
  },
})

/** The first bytes of a file — enough to know what it really is. */
function headOf(path, bytes = 16) {
  const fd = openSync(path, 'r')
  try {
    const buffer = Buffer.alloc(bytes)
    const read = readSync(fd, buffer, 0, bytes, 0)
    return buffer.slice(0, read)
  } finally {
    closeSync(fd)
  }
}

function dropFile(file) {
  if (!file?.path) return
  try {
    unlinkSync(file.path)
  } catch {
    /* a file already gone is not a problem */
  }
}

// ---------------------------------------------------------------------------
// The payloads each screen receives
// ---------------------------------------------------------------------------
//
// The money side — one row of requisites, one switch, one frozen copy per order
// ---------------------------------------------------------------------------
//
// WHERE THE CARD COMES FROM. Banner advertising used to be paid to the top-up
// card (`topupSettings`) — the audit in AUDIT_BANNER_PAYMENTS.md says so. It now
// has its OWN row, edited in «Банерна реклама» → «Налаштування оплати реклами»,
// because an owner who changes the card for banner payments must not silently
// move the card that tops up balances. A database that predates the row is read
// through the seeded copy of the top-up card (buildSeededBannerPaymentSettings),
// so the buyer's page shows the SAME number it showed yesterday — no migration
// step, no day when advertising cannot be paid for.
//
// READING NEVER WRITES. This module never saves the settings row (the panel is
// the only writer): a builder of a buyer's page must not rewrite money.

/** The banner requisites as stored — or, for a database without the row, the seeded copy. */
function bannerRequisitesRow(db) {
  const { stored, settings } = readBannerPaymentRow(db)
  return stored ? settings : buildSeededBannerPaymentSettings(db)
}

/** Is money being taken right now? The one question that closes the buyer's page. */
const bannerPaymentsAreTaken = (db) => bannerPaymentsOpen(bannerRequisitesRow(db))

/**
 * The `payment` answer of a buyer's screen.
 *
 * Four cases, and each one is decided HERE so no screen has to decide anything:
 *
 *   • the switch is OFF — the answer carries NO card, NO bank and NO recipient,
 *     only the sentence that says when money is taken again. An old number on a
 *     live page is how a visitor transfers money to a card nobody watches;
 *   • the order carries a frozen copy (taken when it was placed) — that copy is
 *     printed, because it is the card this buyer was shown and transferred to;
 *   • the order predates the frozen copy — the live row is printed;
 *   • nothing is stored yet — the live row, which is the seeded copy.
 *
 * `source` says which of them the buyer is looking at, so the page can word it
 * honestly («реквізити з вашого замовлення» vs «чинні реквізити»).
 */
function paymentForOrder(db, order) {
  const settings = bannerRequisitesRow(db)
  const status = bannerPaymentStatus(settings)
  const open = bannerPaymentsOpen(settings)

  if (!open) {
    return {
      enabled: false,
      serviceName: BANNER_SERVICE_NAME,
      currency: BANNER_PAYMENT_CURRENCY,
      notice: BANNER_PAYMENTS_CLOSED_NOTICE,
      status,
      // The frozen copy is NOT printed while money is paused, but its existence
      // is reported: the page tells the buyer his order still remembers the
      // requisites it was shown, and shows them again the moment the owner
      // reopens the switch.
      hasFrozenCopy: hasBannerPaymentSnapshot(order?.paymentSnapshot),
      frozenAt: order?.paymentSnapshot?.takenAt || '',
      updatedAt: settings.updatedAt,
    }
  }

  if (hasBannerPaymentSnapshot(order?.paymentSnapshot)) {
    const frozen = order.paymentSnapshot
    const lines = String(frozen.instructions || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    return {
      enabled: true,
      serviceName: frozen.serviceName || BANNER_SERVICE_NAME,
      currency: frozen.currency || BANNER_PAYMENT_CURRENCY,
      source: 'order',
      frozenAt: frozen.takenAt || '',
      recipientName: String(frozen.recipientName || ''),
      bankName: String(frozen.bankName || ''),
      cardNumber: String(frozen.cardNumber || ''),
      iban: String(frozen.iban || ''),
      instructions: String(frozen.instructions || ''),
      instructionLines: lines,
      status,
      updatedAt: frozen.settingsUpdatedAt || settings.updatedAt,
    }
  }

  return { ...publicBannerPaymentSettings(settings), source: 'live' }
}

/** The requisites alone, for the screens that show no order (the price list). */
const paymentRequisites = (db) => publicBannerPaymentSettings(bannerRequisitesRow(db))

/** Both answers a buyer's page needs about money: the card and the switch. */
const paymentFacts = (db, order) => ({
  payment: paymentForOrder(db, order),
  paymentsOpen: bannerPaymentsAreTaken(db),
})

/** What a buyer's screen gets for one order: his order and the card to pay to. */
function buyerPayload(db, deps, order, { key = '', token = '' } = {}) {
  return {
    now: nowIso(),
    timezone: BANNER_ORDER_TIMEZONE,
    order: publicBannerOrder(order),
    ...paymentFacts(db, order),
    ...(token ? { accessToken: token } : {}),
  }
}


/** The panel's answer: every order, the counters and the price list. */
export function adminBannerOrdersPayload(db, now = Date.now()) {
  const orders = loadBannerOrders(db)
    .map((order) => adminBannerOrder(order, now))
    .sort(
      (a, b) =>
        String(b.createdAt).localeCompare(String(a.createdAt)) ||
        String(b.orderNumber).localeCompare(String(a.orderNumber)),
    )

  const counts = {
    total: orders.length,
    pending_payment: 0,
    review: 0,
    active: 0,
    expired: 0,
    rejected: 0,
    cancelled: 0,
  }
  orders.forEach((order) => {
    counts[order.status] = (counts[order.status] || 0) + 1
    if (order.paymentState === 'review') counts.review += 1
  })

  return {
    now: nowIso(),
    timezone: BANNER_ORDER_TIMEZONE,
    sizes: PRODUCT_BANNER_SIZES,
    currency: 'UAH',
    orders,
    counts,
    paidTotal: orders
      .filter((order) => order.paymentState === 'paid')
      .reduce((sum, order) => sum + order.totalPrice, 0),
    offer: bannerOfferOf(db, now),
  }
}

// ---------------------------------------------------------------------------
// The order that one buyer places
// ---------------------------------------------------------------------------

/**
 * Two identical submissions are ONE order.
 *
 * The form sends a `requestId` per attempt, and a double click (or a retry on a
 * slow network) carries the same one. Without a request id, a second order with
 * the same buyer, length and pictures within ten minutes is the same order too:
 * two identical banners for one person is never what he meant.
 */
function duplicateOf(db, { requestId, phone, email, termDays, desktopImageUrl }, now) {
  const rows = loadBannerOrders(db)
  if (requestId) {
    const same = rows.find((order) => order.requestId && order.requestId === requestId)
    if (same) return same
  }
  const tenMinutesAgo = now - 10 * 60 * 1000
  return (
    rows.find((order) => {
      // A paid order is not a duplicate — except the one a campaign settled the
      // moment it was made: a double click on a free term must not buy two.
      if (order.paidAt && order.paymentMethod !== 'promotion') return false
      if (order.status === 'cancelled') return false
      if (order.email !== email || order.phone !== phone) return false
      if (order.termDays !== termDays) return false
      if (order.desktopImageUrl !== desktopImageUrl) return false
      const created = new Date(order.createdAt).getTime()
      return Number.isFinite(created) && created > tenMinutesAgo
    }) || null
  )
}

/**
 * A purchase a campaign covered COMPLETELY (100 %, or a fixed discount larger
 * than the price) costs 0 ₴ — and 0 ₴ cannot be transferred to anybody.
 *
 * The site already settled exactly this case for the placements bought from the
 * balance: `server-tariff-routes.js` sells a fully discounted VIP or ТОП for
 * nothing and applies it at once («Безкоштовна послуга — гроші не списувались»).
 * The Тов-баннер must obey the same rule, otherwise a buyer of a free term was
 * asked to send 0 ₴ to the shop's card, and the banner stayed dark until the
 * owner confirmed a transfer that could never arrive.
 *
 * So here it is: the order is settled the moment it is made — `paidAt` is set,
 * the banner is created for the bought length, and the journal says who paid
 * (nobody: the campaign did). It is NOT an unpaid order switched on by hand:
 * `activateBannerOrder` is still the only door that creates a banner, and the
 * money story stays true — method «Акція — без оплати», amount 0 ₴, and the
 * discount is what the buyer saved.
 *
 * Anything with a price above zero is left alone and waits for real money.
 */
export function settleCampaignCoveredOrder(db, order, { now = Date.now() } = {}) {
  const price = Math.max(0, Math.round(Number(order?.totalPrice) || 0))
  if (!order || order.paidAt || price > 0) return { order }

  const note = order.promotionTitle
    ? `Акцію «${order.promotionTitle}» застосовано: вона покрила всю вартість, оплата не потрібна`
    : 'Знижка покрила всю вартість — оплата не потрібна'

  const covered = normalizeBannerOrder({ ...order, paymentMethod: 'promotion' })
  const activated = activateBannerOrder(db, covered, { actorId: 'system', note, now })
  if (activated.error) return { error: activated.error }

  saveOrder(db, activated.order)

  const stamp = new Date(now).toISOString()
  const summary = bannerOrderSummary(activated.order, now)

  appendAudit(db, {
    actorId: 'system',
    actorRole: 'system',
    action: 'banner_order_paid',
    entityId: activated.order.id,
    details: `${bannerOrderAuditLine(activated.order, now)} · ${note}`,
    at: stamp,
  })

  appendAdOrderEvent(db, {
    orderId: activated.order.id,
    orderNumber: activated.order.orderNumber,
    at: stamp,
    actor: 'system',
    action: 'paid',
    fromStatus: 'unpaid',
    toStatus: 'active',
    note: `${note}. Показ: ${summary.termLabel}, до ${summary.endsAtLabel}`,
  })

  notifyUser(db, {
    userId: activated.order.userId,
    type: 'banner_paid',
    title: `Банера активовано за акцією — ${summary.orderNumber}`,
    body: `Акція покрила всю вартість замовлення №${summary.orderNumber}, тож платити нічого. Показ триває ${summary.termLabel}, до ${summary.endsAtLabel}.`,
    orderId: activated.order.id,
  })

  return { order: activated.order, banner: activated.banner, summary }
}

/**
 * Create an order from the public form.
 *
 * Returns `{ order, key }` for a new order, `{ order, key, reused: true }` for a
 * duplicate submission, or `{ error }` with a sentence to show as it is.
 */
export function createBannerOrder(db, input, { user = null, now = Date.now() } = {}) {
  const offer = bannerOfferOf(db, now)
  if (!offer.onSale) {
    return { error: 'Тов-баннер зараз не продається — спробуйте пізніше.' }
  }

  const checked = validateBannerOrderInput(input, { terms: offer.terms.map((term) => term.days) })
  if (!checked.ok) return { error: checked.error }
  const fields = checked.order

  const term = offer.terms.find((row) => row.days === fields.termDays)
  if (!term) return { error: 'Цей строк зараз не продається — оберіть інший.' }

  const requestId = str(input?.requestId).slice(0, 80)
  const duplicate = duplicateOf(
    db,
    { requestId, phone: fields.phone, email: fields.email, termDays: fields.termDays, desktopImageUrl: fields.desktopImageUrl },
    now,
  )
  if (duplicate) {
    const key = newAccessKey()
    const next = normalizeBannerOrder({
      ...duplicate,
      accessHashes: [...duplicate.accessHashes, sha256(key)],
      updatedAt: new Date(now).toISOString(),
      history: historyOf(duplicate, bannerOrderEvent('repeated', 'Повторна спроба оформлення', { at: new Date(now).toISOString(), by: 'buyer' })),
    })
    saveOrder(db, next)
    appendAdOrderEvent(db, {
      orderId: next.id,
      orderNumber: next.orderNumber,
      at: new Date(now).toISOString(),
      actor: 'buyer',
      action: 'repeated',
      note: 'Повторна відправка тієї самої форми — друге замовлення не створено',
    })
    return { order: next, key, reused: true }
  }

  const stamp = new Date(now).toISOString()
  const id = randomUUID()
  const key = newAccessKey()

  // MONEY IS NOT BEING TAKEN → NO NEW ORDER FOR IT. A term the campaign covers
  // entirely costs nothing, so it is still sold; anything payable waits for the
  // switch. Refusing here (and not only on the buyer's page) is what keeps a
  // second tab, an old form or a bookmarked address from opening an order the
  // owner cannot receive money for.
  const requisites = bannerRequisitesRow(db)
  if (term.finalPrice > 0 && !bannerPaymentsOpen(requisites)) {
    return { error: BANNER_PAYMENTS_CLOSED_NOTICE }
  }

  const order = normalizeBannerOrder({
    id,
    orderNumber: nextBannerOrderNumber(rowsOf(db, ORDERS)),
    service: 'productBanner',
    serviceKey: BANNER_ORDER_SERVICE_KEY,
    serviceLabel: 'Тов-баннер',
    status: 'pending_payment',

    customerName: fields.customerName,
    phone: fields.phone,
    email: fields.email,
    userId: user ? String(user.id) : '',

    termDays: fields.termDays,
    basePrice: term.basePrice,
    discountAmount: term.discountAmount,
    totalPrice: term.finalPrice,
    currency: 'UAH',
    promotionId: term.promotionId,
    promotionTitle: term.promotionTitle,
    discountType: term.discountType,
    discountValue: term.discountValue,
    // Frozen at the moment of the purchase: what was quoted, and under which
    // campaign (see buildAdPriceSnapshot in src/lib/adPromotions.js).
    priceSnapshot: adSnapshotFor(
      {
        serviceKey: BANNER_ORDER_SERVICE_KEY,
        planId: term.planId,
        days: term.days,
        basePrice: term.basePrice,
        discountAmount: term.discountAmount,
        finalPrice: term.finalPrice,
        promotionId: term.promotionId,
        promotionTitle: term.promotionTitle,
        discountType: term.discountType,
        discountValue: term.discountValue,
      },
      { orderId: id, kind: 'banner_order', at: stamp },
    ),

    desktopImageUrl: fields.desktopImageUrl,
    mobileImageUrl: fields.mobileImageUrl,
    targetUrl: fields.targetUrl,

    // The requisites THIS buyer was shown, frozen at the moment of the order.
    // Changing the card in the panel tomorrow must not rewrite where yesterday's
    // money was sent — the owner matches a statement against exactly this copy.
    paymentSnapshot: bannerPaymentSnapshot(requisites, { takenAt: stamp }),

    receiptId: '',
    receipt: null,
    claim: null,
    history: [bannerOrderEvent('created', 'Замовлення створено', { at: stamp, by: user ? 'user' : 'guest' })],

    accessHashes: [sha256(key)],
    requestId,
    createdAt: stamp,
    updatedAt: stamp,
    paidAt: '',
    startsAt: '',
    endsAt: '',
    bannerId: '',
    adminNote: '',
    rejectReason: '',
    expiresNotifiedAt: '',
  })

  saveOrder(db, order)
  recordAdPriceSnapshot(db, { ...order.priceSnapshot })

  appendAudit(db, {
    actorId: user ? String(user.id) : 'guest',
    actorRole: user ? 'user' : 'guest',
    action: 'banner_order_created',
    entityId: order.id,
    details: bannerOrderAuditLine(order, now),
    at: stamp,
  })

  appendAdOrderEvent(db, {
    orderId: order.id,
    orderNumber: order.orderNumber,
    at: stamp,
    actor: user ? 'buyer' : 'guest',
    action: 'created',
    toStatus: 'unpaid',
    note: `${order.customerName} · ${bannerTermLabel(order.termDays)} · ${bannerMoneyLabel(order.totalPrice)}`,
  })

  notifyAdmin(db, bannerOrderCreatedNotice(order))

  // Nothing to pay = nothing to wait for: a term the campaign covered entirely
  // is settled here, so the buyer never sees «перекажіть 0 ₴».
  const settled = settleCampaignCoveredOrder(db, order, { now })
  if (!settled.error && settled.order?.paidAt) {
    return { order: settled.order, key, campaignCovered: true }
  }

  return { order, key }
}

// ---------------------------------------------------------------------------
// The payment claim and the slip
// ---------------------------------------------------------------------------

/** «Я оплатив(ла)» — the buyer says the money is on its way. Nothing is credited. */
export function claimBannerPayment(db, order, { method = 'card', note = '', now = Date.now() } = {}) {
  if (!order) return { error: 'Замовлення не знайдено' }
  if (!bannerOrderAcceptsPayment(order)) {
    return {
      error: order.paidAt
        ? 'Оплату за цим замовленням уже підтверджено'
        : 'Замовлення скасовано — створіть нове',
    }
  }
  // «Я переказав» is the buyer saying money is on its way — so it is refused while
  // the owner is not taking money. The order is untouched: it keeps its frozen
  // requisites and can be claimed the moment the switch opens again.
  if (!bannerPaymentsAreTaken(db)) return { error: BANNER_PAYMENTS_CLOSED_NOTICE }
  const stamp = new Date(now).toISOString()
  const next = normalizeBannerOrder({
    ...order,
    // A rejected order the buyer is paying again goes back into the queue.
    status: 'pending_payment',
    rejectReason: '',
    paymentMethod: str(method, 'card'),
    claim: { at: stamp, method: str(method, 'card'), note: str(note).slice(0, 500) },
    updatedAt: stamp,
    history: historyOf(order, bannerOrderEvent('claimed', 'Покупець позначив оплату', { at: stamp, by: 'buyer', note })),
  })
  return { order: next }
}

/**
 * «Я оплатив(ла)» — покупець позначив оплату, і власник дізнається про це з
 * контактами покупця.
 *
 * Одна функція на дві дії, бо вони не бувають окремо: замовлення переходить на
 * «квитанція на перевірці» І власник отримує рядок у панелі та повідомлення в
 * Telegram із номером замовлення, імʼям, телефоном, поштою й сумою. Маршрут
 * (POST …/:number/claim) лише зберігає те, що повернулось, тому «повідомлення
 * забули надіслати» — це не помилка, яку можна зробити в одному місці й не
 * зробити в іншому.
 */
export function claimBannerPaymentWithNotice(
  db,
  order,
  { method = 'card', note = '', now = Date.now() } = {},
) {
  const claimed = claimBannerPayment(db, order, { method, note, now })
  if (claimed.error) return claimed

  saveOrder(db, claimed.order)
  const notice = notifyAdmin(db, bannerClaimNotice(claimed.order))
  return { ...claimed, notice }
}

/**
 * Bind a slip to the order it proves. Re-sending replaces the file instead of
 * adding a second one — exactly what a rejected payment needs.
 */
export function attachBannerReceipt(db, order, { file, now = Date.now() } = {}) {
  if (!order) return { error: 'Замовлення не знайдено' }
  if (!bannerOrderAcceptsPayment(order)) {
    return {
      error: order.paidAt
        ? 'Оплату за цим замовленням уже підтверджено — квитанція не потрібна'
        : 'Замовлення скасовано — створіть нове',
    }
  }
  // A slip proves a transfer the site is not accepting right now. The file is
  // dropped by the route (nothing lands on disk), and the order keeps every
  // receipt it already had.
  if (!bannerPaymentsAreTaken(db)) return { error: BANNER_PAYMENTS_CLOSED_NOTICE }

  const checked = verifyReceiptFile(file)
  if (!checked.ok) return { error: checked.error }

  const stamp = new Date(now).toISOString()
  const receipt = {
    id: randomUUID(),
    orderId: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    kind: 'banner',
    fileName: file.filename,
    originalName: checked.name,
    mimeType: checked.mimeType,
    size: Math.round(Number(checked.size) || 0),
    uploadedAt: stamp,
    status: 'pending',
    reviewedAt: null,
    reviewedBy: '',
    rejectReason: '',
  }

  // The previous slip of this order is history: its row is replaced, its file
  // removed, so a rejected payment cannot leave two proofs behind.
  const previous = rowsOf(db, RECEIPTS).find((row) => String(row.id) === order.receiptId)
  if (previous?.fileName && previous.fileName !== receipt.fileName) {
    const path = safeReceiptPath(RECEIPTS_DIR, previous.fileName)
    if (path && existsSync(path)) {
      try {
        unlinkSync(path)
      } catch {
        /* the file stays, the row does not */
      }
    }
  }
  db[RECEIPTS] = [
    receipt,
    ...rowsOf(db, RECEIPTS).filter((row) => String(row.id) !== String(order.receiptId)),
  ].slice(0, 3000)

  const next = normalizeBannerOrder({
    ...order,
    status: 'pending_payment',
    rejectReason: '',
    receiptId: receipt.id,
    receipt: {
      fileName: receipt.fileName,
      originalName: receipt.originalName,
      mimeType: receipt.mimeType,
      size: receipt.size,
      uploadedAt: stamp,
    },
    paymentMethod: order.paymentMethod || 'card',
    claim: { at: stamp, method: order.paymentMethod || 'card', note: order.claim?.note || '' },
    updatedAt: stamp,
    history: historyOf(order, bannerOrderEvent('receipt', 'Квитанцію прикріплено', { at: stamp, by: 'buyer', note: receipt.originalName })),
  })

  return { order: next, receipt }
}

// ---------------------------------------------------------------------------
// THE OWNER'S LEDGER — one queue, two axes, a journal of every move
// ---------------------------------------------------------------------------
//
// The purchase (above) is what a BUYER does. This block is what the OWNER does
// with the result, and it is deliberately thin: it never re-states a rule the
// purchase already holds. An order is confirmed by the very function that writes
// the banner, refused by the function that closes the receipt, paused by the
// switch on the place's own row. What this block adds is:
//
//   • a VIEW — both states of an order (money and placement), both sets of
//     labels, so a table and a detail sheet print one order identically
//     (adOrderRow in src/lib/adOrderStatus.js);
//   • ONE DOOR for every move — runAction(), so no route can change a state
//     without leaving a line in the journal, an audit row and, where it matters,
//     a word to the buyer;
//   • a JOURNAL — `adOrderEvents`, append-only: who, when, from → to, why. It is
//     the history a complaint is answered with, and nothing ever rewrites it.
//
// NOTHING HERE CAN ACTIVATE AN UNPAID ORDER. «Підтвердити оплату» is an action
// like any other: it needs the payment to be genuinely open, and the only thing
// that makes an advertisement real is activateBannerOrder() — which builds the
// banner from the purchased length. Pause and disable switch the place's own row
// (`enabled`), which is exactly the switch the listing page reads, so the site
// obeys within one request instead of waiting for a sweep.

const AD_EVENTS = AD_ORDER_EVENT_COLLECTION

/**
 * The audit journal's own vocabulary. The three moves the site already logged
 * keep their names — an owner reading a year of entries must not see the same
 * event called two things because a screen was rebuilt — and the three new ones
 * join them.
 */
const AUDIT_ACTION_BY_JOURNAL = {
  paid: 'banner_order_paid',
  rejected: 'banner_order_rejected',
  cancelled: 'banner_order_cancelled',
}

/** One row of the append-only journal. Nothing ever rewrites what is here. */
export function appendAdOrderEvent(db, fields = {}) {
  const row = adOrderEvent({ ...fields, id: randomUUID() })
  db[AD_EVENTS] = [...rowsOf(db, AD_EVENTS), row].slice(-AD_ORDER_EVENT_LIMIT)
  return row
}

/**
 * The journal of one order — or, for an order older than the journal, the
 * `history` lines it wrote itself. Read-only either way: a purchase made before
 * the panel started logging must not lose its story.
 */
export function adOrderEventsOf(db, order) {
  const id = str(order?.id)
  const number = str(order?.orderNumber).toUpperCase()
  const rows = rowsOf(db, AD_EVENTS).filter(
    (row) =>
      (id && str(row.orderId) === id) ||
      (number && str(row.orderNumber).toUpperCase() === number),
  )
  if (rows.length) return adOrderEventViews(rows)

  return adOrderEventViews(
    (order?.history || []).map((line, index) => ({
      id: `${id || number}-h${index}`,
      orderId: id,
      orderNumber: number,
      at: line.at,
      actor: line.by,
      action: line.type,
      note: line.note || line.label,
    })),
  )
}

/** The banner row a confirmed payment created, if there is one. */
function bannerOfOrder(db, order) {
  const id = str(order?.bannerId)
  if (!id) return null
  return loadProductBanners(db).find((row) => String(row.id) === id) || null
}

/**
 * The place's own switch. A paused or disabled advertisement stops being drawn
 * because `productBannerStatus()` answers «disabled» for `enabled: false` — the
 * same answer the term clock gives for an expired one.
 */
function setBannerEnabled(db, banner, enabled, stamp) {
  if (!banner?.id) return null
  if (banner.enabled === enabled) return banner
  const next = { ...banner, enabled, updatedAt: stamp }
  db[BANNERS] = rowsOf(db, BANNERS).map((row) =>
    String(row?.id) === String(banner.id) ? next : row,
  )
  return next
}

/** Stop the display inside the bought window. The dates do not move. */
export function pauseAdOrder(db, order, { actorId = 'admin', note = '', now = Date.now() } = {}) {
  const guard = adOrderActionGuard('pause', order, now)
  if (!guard.ok) return { error: guard.error }

  const stamp = new Date(now).toISOString()
  const next = normalizeBannerOrder({
    ...order,
    status: 'paused',
    pausedAt: stamp,
    pausedBy: actorId,
    updatedAt: stamp,
    history: historyOf(
      order,
      bannerOrderEvent('paused', 'Показ призупинено', { at: stamp, by: actorId, note }),
    ),
  })
  const banner = setBannerEnabled(db, bannerOfOrder(db, order), false, stamp)
  return { order: next, banner, from: guard.from, to: 'paused' }
}

/** Put it back on the site — the same window, the remaining days. */
export function resumeAdOrder(db, order, { actorId = 'admin', note = '', now = Date.now() } = {}) {
  const guard = adOrderActionGuard('resume', order, now)
  if (!guard.ok) return { error: guard.error }

  const stamp = new Date(now).toISOString()
  const cleared = normalizeBannerOrder({
    ...order,
    pausedAt: '',
    pausedBy: '',
    disabledAt: '',
    disabledBy: '',
    updatedAt: stamp,
  })
  const status = bannerOrderStatus(cleared, now)
  const next = normalizeBannerOrder({
    ...cleared,
    status,
    history: historyOf(
      order,
      bannerOrderEvent('resumed', 'Показ відновлено', { at: stamp, by: actorId, note }),
    ),
  })
  const banner = setBannerEnabled(db, bannerOfOrder(db, order), true, stamp)
  return { order: next, banner, from: guard.from, to: adOrderPlacementState(next, now) }
}

/** Take the placement off the site until the term ends. The money record stays. */
export function disableAdOrder(db, order, { actorId = 'admin', note = '', now = Date.now() } = {}) {
  const guard = adOrderActionGuard('disable', order, now)
  if (!guard.ok) return { error: guard.error }

  const stamp = new Date(now).toISOString()
  const next = normalizeBannerOrder({
    ...order,
    status: 'disabled',
    pausedAt: '',
    pausedBy: '',
    disabledAt: stamp,
    disabledBy: actorId,
    updatedAt: stamp,
    history: historyOf(
      order,
      bannerOrderEvent('disabled', 'Розміщення вимкнено', { at: stamp, by: actorId, note }),
    ),
  })
  const banner = setBannerEnabled(db, bannerOfOrder(db, order), false, stamp)
  return { order: next, banner, from: guard.from, to: 'disabled' }
}

// ---------------------------------------------------------------------------
// The payloads of the queue
// ---------------------------------------------------------------------------

/** Every order as the table prints it — with the banner row and its newest line. */
export function adOrderRows(db, now = Date.now()) {
  const events = rowsOf(db, AD_EVENTS)
  const banners = loadProductBanners(db)
  return loadBannerOrders(db).map((order) =>
    adOrderRow(order, {
      now,
      banner: order.bannerId
        ? banners.find((row) => String(row.id) === String(order.bannerId)) || null
        : null,
      lastEvent: latestAdOrderEvent(events, order),
    }),
  )
}

/**
 * The queue: every advertising order, searched, filtered, sorted and paginated,
 * with the counters that sit on its head. One order is one row — the list is
 * built from `bannerOrders` and nothing else, so a purchase can never appear
 * twice because two screens are looking at it.
 */
export function adOrdersPayload(db, query = {}, now = Date.now()) {
  const rows = adOrderRows(db, now)
  const kept = sortAdOrders(filterAdOrders(rows, query, now), str(query?.sort, 'newest'))

  const perPage = Math.min(100, Math.max(5, Math.round(Number(query?.perPage) || 25)))
  const pages = Math.max(1, Math.ceil(kept.length / perPage))
  const page = Math.min(pages, Math.max(1, Math.round(Number(query?.page) || 1)))

  return {
    now: nowIso(),
    timezone: BANNER_ORDER_TIMEZONE,
    currency: 'UAH',
    sizes: PRODUCT_BANNER_SIZES,
    orders: kept.slice((page - 1) * perPage, page * perPage),
    counts: adOrderFacets(rows),
    total: rows.length,
    filtered: kept.length,
    page,
    pages,
    perPage,
    sorts: AD_ORDER_SORTS,
    filters: {
      q: str(query?.q),
      service: str(query?.service, 'all'),
      payment: str(query?.payment, 'all'),
      placement: str(query?.placement ?? query?.status, 'all'),
      from: str(query?.from).slice(0, 10),
      to: str(query?.to).slice(0, 10),
      sort: str(query?.sort, 'newest'),
    },
  }
}

/** One order in full: its states, the two pictures, the slip, the journal, the moves. */
export function adOrderDetailPayload(db, deps, order, now = Date.now()) {
  const banner = bannerOfOrder(db, order)
  const events = adOrderEventsOf(db, order)
  const row = adOrderRow(order, { now, banner, lastEvent: events[0] || null })

  return {
    now: nowIso(),
    timezone: BANNER_ORDER_TIMEZONE,
    currency: 'UAH',
    sizes: PRODUCT_BANNER_SIZES,
    order: row,
    banner: banner ? productBannerSummary(banner, now) : null,
    events,
    actions: availableAdOrderActions(order, now),
    // The slip is not copied anywhere: the order's own guarded route serves it,
    // and the owner's token opens it exactly like the buyer's key does.
    receipt: order.receiptId
      ? {
          url: `/api/product-banner/orders/${encodeURIComponent(order.orderNumber)}/receipt`,
          originalName: order.receipt?.originalName || '',
          mimeType: order.receipt?.mimeType || '',
          isImage: String(order.receipt?.mimeType || '').startsWith('image/'),
          uploadedAtLabel: row.receiptUploadedAtLabel,
        }
      : null,
    payment: paymentRequisites(db),
  }
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/**
 * Mount the purchases. Registered ABOVE the generic `/api/:collection` guard in
 * server.js, so these addresses are never read as a collection.
 */
/**
 * Perform one move on ONE advertising order — the single implementation.
 *
 * Every door that may confirm money, refuse it, pause, resume, disable or
 * cancel a placement goes through this function: the queue in
 * РЕКЛАМА › Замовлення реклами and the payments screen in
 * РЕКЛАМА › Оплати та квитанції. It writes the order, its journal row, an
 * audit line and the notice the buyer receives — once, in that order — so the
 * two screens can never produce two different versions of the same step.
 *
 * Returns `{ error }` when the move is refused (nothing is written) or
 * `{ order, banner, from, to }` when it was applied.
 */
export function performAdOrderAction(db, order, action, note = '') {
  const now = Date.now()
  const stamp = new Date(now).toISOString()
  const reason = str(note).slice(0, 500)

  if (action !== 'cancel') {
    const guard = adOrderActionGuard(action, order, now)
    if (!guard.ok) return { error: guard.error }
    if (action === 'reject' && !reason) {
      return { error: 'Вкажіть причину відхилення — покупець має знати, чому ні' }
    }
  }

  let result = null
  if (action === 'confirm_payment') {
    result = activateBannerOrder(db, order, { actorId: 'admin', note: reason, now })
  } else if (action === 'reject') {
    result = rejectBannerOrder(db, order, { reason, actorId: 'admin', now })
  } else if (action === 'pause') {
    result = pauseAdOrder(db, order, { actorId: 'admin', note: reason, now })
  } else if (action === 'resume') {
    result = resumeAdOrder(db, order, { actorId: 'admin', note: reason, now })
  } else if (action === 'disable') {
    result = disableAdOrder(db, order, { actorId: 'admin', note: reason, now })
  } else if (action === 'cancel') {
    result = cancelBannerOrder(db, order, { by: 'admin', reason, now })
  } else {
    return { error: 'Невідома дія' }
  }
  if (!result || result.error) return { error: result?.error || 'Дію не виконано' }

  saveOrder(db, result.order)
  const banner = result.banner === undefined ? bannerOfOrder(db, result.order) : result.banner
  const summary = bannerOrderSummary(result.order, now)

  // The journal speaks the words of the order's own history: «paid», «paused»,
  // «rejected» — the same lines the buyer reads in his cabinet.
  const journalAction =
    action === 'confirm_payment'
      ? 'paid'
      : action === 'cancel'
        ? 'cancelled'
        : action === 'pause'
          ? 'paused'
          : action === 'resume'
            ? 'resumed'
            : action === 'disable'
              ? 'disabled'
              : action === 'reject'
                ? 'rejected'
                : action
  const fromStatus = result.from || ''
  const toStatus = result.to || (action === 'confirm_payment' ? 'active' : '')

  appendAdOrderEvent(db, {
    orderId: result.order.id,
    orderNumber: result.order.orderNumber,
    at: stamp,
    actor: 'admin',
    action: journalAction,
    fromStatus,
    toStatus,
    note: reason,
  })

  appendAudit(db, {
    actorId: 'admin',
    actorRole: 'admin',
    action: AUDIT_ACTION_BY_JOURNAL[journalAction] || `ad_order_${journalAction}`,
    entityId: result.order.id,
    details: `${bannerOrderAuditLine(result.order, now)}${reason ? ` · ${reason}` : ''}`,
    at: stamp,
  })

  if (action === 'confirm_payment') {
    appendAudit(db, {
      actorId: 'admin',
      actorRole: 'admin',
      action: 'product_banner_created',
      entityId: banner?.id || '',
      details: `Замовлення №${summary.orderNumber}: банер до ${summary.endsAtLabel}`,
      at: stamp,
    })
    notifyUser(db, {
      userId: result.order.userId,
      type: 'banner_paid',
      title: `Оплату підтверджено — ${summary.orderNumber}`,
      body: `Тов-баннер за замовленням №${summary.orderNumber} активовано. Показ триває ${summary.termLabel}, до ${summary.endsAtLabel}.`,
      orderId: result.order.id,
    })
    // The owner's phone: ONE message, written into the notification journal by
    // the event table (👑 / 🚀 / 🔼 / 🖼️), with the dedupe key of this order. It
    // replaces the older direct queue row, so a confirmed banner is announced
    // exactly once even if the same confirmation is replayed.
    queueBannerPurchase(db, result.order)
  } else if (action === 'reject') {
    notifyUser(db, {
      userId: result.order.userId,
      type: 'banner_rejected',
      title: `Оплату за замовленням №${summary.orderNumber} відхилено`,
      body: `Причина: ${summary.rejectReason}. Ви можете прикріпити квитанцію ще раз на сторінці оплати.`,
      orderId: result.order.id,
    })
  } else if (action === 'cancel') {
    notifyUser(db, {
      userId: result.order.userId,
      type: 'banner_cancelled',
      title: `Замовлення №${summary.orderNumber} скасовано`,
      body: 'Замовлення Тов-баннера скасовано адміністратором. Якщо це помилка — оформіть нове замовлення.',
      orderId: result.order.id,
    })
  } else if (action === 'pause') {
    notifyUser(db, {
      userId: result.order.userId,
      type: 'banner_paused',
      title: `Показ банера призупинено — ${summary.orderNumber}`,
      body: `Показ Тов-баннера за замовленням №${summary.orderNumber} призупинено адміністратором${
        reason ? `: ${reason}` : ''
      }. Куплений строк не змінився — до ${summary.endsAtLabel}.`,
      orderId: result.order.id,
    })
  } else if (action === 'resume') {
    notifyUser(db, {
      userId: result.order.userId,
      type: 'banner_resumed',
      title: `Показ банера відновлено — ${summary.orderNumber}`,
      body: `Показ Тов-баннера за замовленням №${summary.orderNumber} відновлено. Банер знову на сторінках оголошень до ${summary.endsAtLabel}.`,
      orderId: result.order.id,
    })
  } else if (action === 'disable') {
    notifyUser(db, {
      userId: result.order.userId,
      type: 'banner_disabled',
      title: `Розміщення банера вимкнено — ${summary.orderNumber}`,
      body: `Показ Тов-баннера за замовленням №${summary.orderNumber} вимкнено адміністратором${
        reason ? ` (${reason})` : ''
      }. Банер знято зі сторінок оголошень, історія замовлення збережена.`,
      orderId: result.order.id,
    })
  }

  return { order: result.order, banner, from: fromStatus, to: toStatus }
}

export function registerBannerOrderRoutes(app, deps) {
  const isAdmin = (req, res) => {
    if (typeof deps.isAuthed === 'function' && deps.isAuthed(req)) return true
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }

  const limit = (name, count, windowMs) =>
    typeof deps.limiter === 'function'
      ? deps.limiter({ name, limit: count, windowMs })
      : (req, res, next) => next()

  const readLimit = limit('banner-order-read', 300, 5 * 60 * 1000)
  const writeLimit = limit('banner-order-write', 20, 15 * 60 * 1000)
  // The owner's queue is worked through, not typed into: a morning of confirming,
  // pausing and resuming must not run into the buyer form's limit.
  const actionLimit = limit('ad-order-action', 200, 15 * 60 * 1000)
  const uploadLimit = limit('banner-order-upload', 40, 30 * 60 * 1000)
  const lookupLimit = limit('banner-order-lookup', 20, 15 * 60 * 1000)

  /**
   * The panel's answer, always built from a FRESH read: anything whose paid term
   * ran out since the last look is moved to «термін минув» (and announced once)
   * before the list is composed, so the panel never prints a stale state.
   */
  const adminPayloadNow = () => {
    const fresh = deps.readDb()
    // A term that ran out is a WRITE (the order changes its word, the buyer is
    // told once) — so the database is only written when something moved. A mere
    // look at the panel does not touch the file.
    if (sweepBannerOrders(fresh, Date.now(), deps).changed) deps.writeDb(fresh)
    const payload = adminBannerOrdersPayload(fresh)
    return { ...payload, payment: paymentRequisites(fresh) }
  }

  const orderOf = (req, res) => {
    const order = findBannerOrder(deps.readDb(), req.params.number || req.params.id)
    if (!order) {
      res.status(404).json({ error: 'Замовлення не знайдено' })
      return null
    }
    return order
  }

  // -------------------------------------------------------------------------
  // PUBLIC — what the place costs right now
  //
  // Prices are public information: a guest has to see what a week of the strip
  // costs before deciding. Nothing about an order, a buyer or the panel leaves
  // with them.
  // -------------------------------------------------------------------------
  app.get('/api/product-banner/offer', readLimit, (req, res) => {
    const db = deps.readDb()
    res.set('Cache-Control', 'no-store')
    res.json({
      now: nowIso(),
      timezone: BANNER_ORDER_TIMEZONE,
      sizes: PRODUCT_BANNER_SIZES,
      payment: paymentRequisites(db),
      offer: bannerOfferOf(db),
    })
  })

  // -------------------------------------------------------------------------
  // PUBLIC — a guest (or a registered buyer) places the order.
  //
  // No registration anywhere: the form asks for a name, a phone, an e-mail, two
  // pictures, a link and a length. Prices are decided HERE, never by the
  // browser; the amount the buyer is shown is the amount stored on the order.
  // -------------------------------------------------------------------------
  app.post('/api/product-banner/orders', writeLimit, (req, res) => {
    const db = deps.readDb()
    const user = typeof deps.currentUser === 'function' ? deps.currentUser(req) : null

    const created = createBannerOrder(db, req.body || {}, { user })
    if (created.error) {
      deps.writeDb(db)
      return res.status(400).json({ error: created.error })
    }

    deps.writeDb(db)
    res.status(created.reused ? 200 : 201).json({
      ...buyerPayload(db, deps, created.order, { token: created.key }),
      reused: Boolean(created.reused),
    })
  })

  // -------------------------------------------------------------------------
  // PUBLIC — «де моє замовлення?» by number + phone or e-mail.
  //
  // The answer carries a fresh access key, so the buyer's screen can go on to
  // the payment page without asking for the contact again on every step.
  // -------------------------------------------------------------------------
  app.post('/api/product-banner/order-status', lookupLimit, (req, res) => {
    const db = deps.readDb()
    const handle = str(req.body?.orderNumber || req.body?.number || req.body?.handle)
    const contact = str(req.body?.contact || req.body?.phone || req.body?.email)

    const order = findBannerOrder(db, handle)
    if (!order || !contactMatchesOrder(order, contact)) {
      // One sentence for «нет такого номера» and «номер не ваш» alike: the form
      // must not become a way to discover other people's orders.
      return res.status(404).json({ error: ACCESS_ERROR })
    }

    const key = newAccessKey()
    const next = normalizeBannerOrder({
      ...order,
      accessHashes: [...order.accessHashes, sha256(key)],
      updatedAt: nowIso(),
    })
    saveOrder(db, next)
    deps.writeDb(db)

    res.set('Cache-Control', 'no-store')
    res.json(buyerPayload(db, deps, next, { token: key }))
  })

  // -------------------------------------------------------------------------
  // The buyer's own order — with his access key, his session, or the owner's
  // token.
  // -------------------------------------------------------------------------
  app.get('/api/product-banner/orders/:number', readLimit, (req, res) => {
    const db = deps.readDb()
    const order = orderOf(req, res)
    if (!order) return
    if (!canOpenOrder(req, deps, order, orderKeyOf(req))) {
      return res.status(403).json({ error: ACCESS_ERROR })
    }
    if (sweepBannerOrders(db, Date.now(), deps).changed) deps.writeDb(db)
    res.set('Cache-Control', 'no-store')
    res.json(buyerPayload(db, deps, findBannerOrder(db, order.orderNumber) || order))
  })

  /** «Я переказав(ла)» — moves the order to «квитанція на перевірці». */
  app.post('/api/product-banner/orders/:number/claim', writeLimit, (req, res) => {
    const db = deps.readDb()
    const order = orderOf(req, res)
    if (!order) return
    if (!canOpenOrder(req, deps, order, orderKeyOf(req))) {
      return res.status(403).json({ error: ACCESS_ERROR })
    }

    // Одне замовлення — одна дія: перехід на «квитанція на перевірці» разом із
    // повідомленням власнику, у якому є контакти покупця.
    const claimed = claimBannerPaymentWithNotice(db, order, {
      method: req.body?.method || 'card',
      note: req.body?.note || '',
    })
    if (claimed.error) return res.status(400).json({ error: claimed.error })

    appendAudit(db, {
      actorId: claimed.order.userId || 'guest',
      actorRole: claimed.order.userId ? 'user' : 'guest',
      action: 'banner_order_claimed',
      entityId: claimed.order.id,
      details: bannerOrderAuditLine(claimed.order),
    })
    appendAdOrderEvent(db, {
      orderId: claimed.order.id,
      orderNumber: claimed.order.orderNumber,
      at: claimed.order.claim?.at || nowIso(),
      actor: claimed.order.userId ? 'buyer' : 'guest',
      action: 'claimed',
      note: claimed.order.receiptId ? 'Покупець позначив оплату, квитанція вже прикріплена' : 'Покупець позначив оплату',
    })
    deps.writeDb(db)

    res.json(buyerPayload(db, deps, claimed.order))
  })

  /** The bank slip. The file lands outside `public/` and is only served back below. */
  app.post(
    '/api/product-banner/orders/:number/receipt',
    uploadLimit,
    (req, res) => {
      const order = orderOf(req, res)
      if (!order) return
      if (!canOpenOrder(req, deps, order, orderKeyOf(req))) {
        return res.status(403).json({ error: ACCESS_ERROR })
      }

      receiptUpload.single('file')(req, res, (error) => {
        if (error) {
          const message = String(error.message || 'Не вдалося завантажити файл')
          return res.status(400).json({ error: message })
        }
        if (!req.file) return res.status(400).json({ error: 'Файл квитанції не отримано' })

        const db = deps.readDb()
        const fresh = findBannerOrder(db, order.id)
        if (!fresh) {
          dropFile(req.file)
          return res.status(404).json({ error: 'Замовлення не знайдено' })
        }

        const attached = attachBannerReceipt(db, fresh, { file: req.file })
        if (attached.error) {
          dropFile(req.file)
          return res.status(400).json({ error: attached.error })
        }

        saveOrder(db, attached.order)
        appendAudit(db, {
          actorId: attached.order.userId || 'guest',
          actorRole: attached.order.userId ? 'user' : 'guest',
          action: 'banner_order_receipt',
          entityId: attached.order.id,
          details: `${attached.order.orderNumber} · ${attached.receipt.originalName}`,
        })
        notifyAdmin(db, bannerReceiptNotice(attached.order))
        appendAdOrderEvent(db, {
          orderId: attached.order.id,
          orderNumber: attached.order.orderNumber,
          at: attached.receipt.uploadedAt || nowIso(),
          actor: attached.order.userId ? 'buyer' : 'guest',
          action: 'receipt',
          note: attached.receipt.originalName,
        })
        deps.writeDb(db)

        res.json({
          ...buyerPayload(db, deps, attached.order),
          receipt: {
            id: attached.receipt.id,
            originalName: attached.receipt.originalName,
            size: attached.receipt.size,
            uploadedAt: attached.receipt.uploadedAt,
          },
        })
      })
    },
  )

  /** The slip itself — the buyer's own, or the owner's. Nobody else's. */
  app.get('/api/product-banner/orders/:number/receipt', readLimit, (req, res) => {
    const db = deps.readDb()
    const order = orderOf(req, res)
    if (!order) return
    if (!canOpenOrder(req, deps, order, orderKeyOf(req))) {
      return res.status(403).json({ error: ACCESS_ERROR })
    }

    const receipt = rowsOf(db, RECEIPTS).find((row) => String(row.id) === order.receiptId)
    if (!receipt?.fileName) return res.status(404).json({ error: 'Квитанції ще немає' })

    const path = safeReceiptPath(RECEIPTS_DIR, receipt.fileName)
    if (!path || !existsSync(path)) return res.status(404).json({ error: 'Файл квитанції не знайдено' })

    res.set('Cache-Control', 'private, no-store')
    res.set('Content-Type', allowedReceiptType(receipt.mimeType) || 'application/octet-stream')
    res.set(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(receipt.originalName || 'receipt')}"`,
    )
    res.sendFile(path)
  })

  /** «Передумав» — a buyer closes an order nobody paid for. */
  app.post('/api/product-banner/orders/:number/cancel', writeLimit, (req, res) => {
    const db = deps.readDb()
    const order = orderOf(req, res)
    if (!order) return
    if (!canOpenOrder(req, deps, order, orderKeyOf(req))) {
      return res.status(403).json({ error: ACCESS_ERROR })
    }

    const cancelled = cancelBannerOrder(db, order, { by: 'buyer', reason: req.body?.reason || '' })
    if (cancelled.error) return res.status(400).json({ error: cancelled.error })

    saveOrder(db, cancelled.order)
    appendAudit(db, {
      actorId: cancelled.order.userId || 'guest',
      actorRole: cancelled.order.userId ? 'user' : 'guest',
      action: 'banner_order_cancelled',
      entityId: cancelled.order.id,
      details: bannerOrderAuditLine(cancelled.order),
    })
    appendAdOrderEvent(db, {
      orderId: cancelled.order.id,
      orderNumber: cancelled.order.orderNumber,
      at: nowIso(),
      actor: cancelled.order.userId ? 'buyer' : 'guest',
      action: 'cancelled',
      note: String(req.body?.reason || '').slice(0, 500),
    })
    deps.writeDb(db)

    res.json(buyerPayload(db, deps, cancelled.order))
  })

  /**
   * The two pictures of the banner, uploaded BEFORE the order exists so the form
   * can show a preview. Public on purpose (a guest has no account), capped, and
   * checked by the file's first bytes: an .exe renamed to .jpg is refused here,
   * not on the listing page.
   */
  app.post('/api/product-banner/upload', uploadLimit, (req, res) => {
    imageUpload.single('file')(req, res, (error) => {
      if (error) {
        const message = String(error.message || 'Не вдалося завантажити файл')
        return res.status(400).json({ error: message })
      }
      if (!req.file) return res.status(400).json({ error: 'Файл не отримано' })

      const detected = sniffImageType(headOf(req.file.path))
      if (!detected || !BANNER_ORDER_IMAGE_TYPES.includes(detected)) {
        dropFile(req.file)
        return res
          .status(400)
          .json({ error: 'Формат не підтримується. Завантажте JPG, PNG, WEBP або GIF' })
      }

      res.status(201).json({
        url: `/uploads/${req.file.filename}`,
        filename: req.file.filename,
        mimeType: detected,
        size: req.file.size,
      })
    })
  })

  // -------------------------------------------------------------------------
  // ACCOUNT — my own orders
  // -------------------------------------------------------------------------
  app.get('/api/me/banner-orders', readLimit, (req, res) => {
    const user = typeof deps.currentUser === 'function' ? deps.currentUser(req) : null
    if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

    const db = deps.readDb()
    if (sweepBannerOrders(db, Date.now(), deps).changed) deps.writeDb(db)

    const orders = loadBannerOrders(db)
      .filter((order) => order.userId && String(order.userId) === String(user.id))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .map((order) => publicBannerOrder(order))

    res.set('Cache-Control', 'no-store')
    res.json({ now: nowIso(), timezone: BANNER_ORDER_TIMEZONE, orders })
  })

  // -------------------------------------------------------------------------
  // ADMIN — РЕКЛАМА › Замовлення реклами
  //
  // ONE DOOR FOR EVERY MOVE. Each action is performed by the function that owns
  // that state — confirmation writes the banner, rejection closes the slip,
  // pause flips the place's own switch — and then this door adds the three
  // things the panel needs from every move: a JOURNAL row (append-only: who,
  // when, from → to, why), an audit row, and, where the buyer must know, a
  // notice in his cabinet. The database is written
  //
  // An unpaid order cannot be switched on by any door: activation is the only
  // thing that creates a banner, and it refuses an order whose money is not
  // confirmed. The panel simply has no button that could.
  // -------------------------------------------------------------------------
  // One move, one implementation: the exported `performAdOrderAction` above.
  // The queue here and the payments screen both call it, so a confirmed
  // transfer is journalled, audited and announced exactly once.
  const runAction = performAdOrderAction

  /** The queue, composed from a fresh read whenever it is asked for. */
  const queueNow = () => {
    const db = deps.readDb()
    // A term that ran out is a fact about the clock: it is applied before the
    // queue is composed, but written only when something really moved.
    if (sweepBannerOrders(db, Date.now(), deps).changed) deps.writeDb(db)
    return db
  }

  // -------------------------------------------------------------------------
  // ADMIN — the management queue: search, filters, detail, moves, journal
  // -------------------------------------------------------------------------
  app.get('/api/admin/ad-orders', readLimit, (req, res) => {
    if (!isAdmin(req, res)) return
    res.set('Cache-Control', 'no-store')
    res.json(adOrdersPayload(queueNow(), req.query || {}))
  })

  app.get('/api/admin/ad-orders/:id', readLimit, (req, res) => {
    if (!isAdmin(req, res)) return
    const db = queueNow()
    const order = findBannerOrder(db, req.params.id)
    if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })

    res.set('Cache-Control', 'no-store')
    res.json(adOrderDetailPayload(db, deps, order))
  })

  app.get('/api/admin/ad-orders/:id/events', readLimit, (req, res) => {
    if (!isAdmin(req, res)) return
    const db = deps.readDb()
    const order = findBannerOrder(db, req.params.id)
    if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })

    res.set('Cache-Control', 'no-store')
    res.json({
      now: nowIso(),
      orderNumber: order.orderNumber,
      events: adOrderEventsOf(db, order),
    })
  })

  /**
   * Confirm the money · refuse it with a reason · pause, resume, disable the
   * placement. The answer carries the moved order, its journal and the fresh
   * queue, so the panel redraws itself from one round trip — and the panel never
   * has to guess what the action did.
   */
  app.post('/api/admin/ad-orders/:id/action', actionLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const order = findBannerOrder(db, req.params.id)
    if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })

    const moved = runAction(db, order, str(req.body?.action), req.body?.note || '')
    if (moved.error) return res.status(400).json({ error: moved.error })

    deps.writeDb(db)

    const fresh = deps.readDb()
    const filters = req.body?.filters && typeof req.body.filters === 'object' ? req.body.filters : {}
    res.json({
      ...adOrdersPayload(fresh, filters),
      moved: {
        action: str(req.body?.action),
        from: moved.from || '',
        to: moved.to || '',
        order: adOrderRow(moved.order, { now: Date.now(), banner: moved.banner }),
        events: adOrderEventsOf(db, moved.order),
        actions: availableAdOrderActions(moved.order, Date.now()),
      },
    })
  })

  app.get('/api/admin/banner-orders', (req, res) => {
    if (!isAdmin(req, res)) return
    res.set('Cache-Control', 'no-store')
    res.json(adminPayloadNow())
  })

  app.get('/api/admin/banner-orders/:id', (req, res) => {
    if (!isAdmin(req, res)) return
    const db = deps.readDb()
    const order = findBannerOrder(db, req.params.id)
    if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })

    const banner = loadProductBanners(db).find((row) => row.id === order.bannerId) || null
    res.set('Cache-Control', 'no-store')
    res.json({
      now: nowIso(),
      order: adminBannerOrder(order),
      banner: banner
        ? {
            ...productBannerSummary(banner),
            statusLabel: PRODUCT_BANNER_STATUS_LABELS[productBannerStatus(banner)] || '',
          }
        : null,
      payment: paymentRequisites(db),
    })
  })

  /**
   * THE MONEY ARRIVED. The one call that makes an advertisement real: the banner
   * is created for exactly the purchased length, counting from now, and the
   * order starts saying «показується».
   */
  app.post('/api/admin/banner-orders/:id/confirm', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const order = findBannerOrder(db, req.params.id)
    if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })

    const moved = runAction(db, order, 'confirm_payment', req.body?.note || '')
    if (moved.error) return res.status(400).json({ error: moved.error })

    deps.writeDb(db)

    res.json({
      now: nowIso(),
      order: adminBannerOrder(moved.order),
      banner: moved.banner
        ? {
            ...productBannerSummary(moved.banner),
            statusLabel:
              PRODUCT_BANNER_STATUS_LABELS[productBannerStatus(moved.banner)] || '',
          }
        : null,
      ...adminPayloadNow(),
    })
  })

  /** The money never arrived — nothing is activated, the reason is kept. */
  app.post('/api/admin/banner-orders/:id/reject', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const order = findBannerOrder(db, req.params.id)
    if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })

    const moved = runAction(db, order, 'reject', req.body?.reason || '')
    if (moved.error) return res.status(400).json({ error: moved.error })

    deps.writeDb(db)

    res.json({ order: adminBannerOrder(moved.order), ...adminPayloadNow() })
  })

  /** The owner closes an order nobody paid for. */
  app.post('/api/admin/banner-orders/:id/cancel', writeLimit, (req, res) => {
    if (!isAdmin(req, res)) return

    const db = deps.readDb()
    const order = findBannerOrder(db, req.params.id)
    if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })

    const moved = runAction(db, order, 'cancel', req.body?.reason || '')
    if (moved.error) return res.status(400).json({ error: moved.error })

    deps.writeDb(db)

    res.json(adminPayloadNow())
  })

  // -------------------------------------------------------------------------
  // The advertising notifications start with this module.
  //
  // A VIP, a ТОП or a підняття is switched on in three different payment paths
  // (the balance, a card transfer confirmed in the panel, the tariffs page), so
  // the announcement is not hung on each of them: `startAdNotificationSync`
  // reads the advertising feed once every fifteen seconds and announces every
  // order whose money is confirmed and whose dedupe key is still unknown. The
  // тов-баннер is announced instantly instead (see `queueBannerPurchase` above).
  // -------------------------------------------------------------------------
  startAdNotificationSync({ readDb: deps.readDb, writeDb: deps.writeDb })
}

export default registerBannerOrderRoutes
