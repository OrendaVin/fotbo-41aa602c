// The money side of the marketplace, seeded with data that reads like a real
// week of trading: packages on sale, orders in every state a buyer can leave
// them, the subscriptions a confirmed payment has credited, the VIP and ТОП
// placements those subscriptions handed over, and the journal that remembers
// who did what.
//
//   node scripts/seed-tariff-orders.mjs
//
// WHAT LIVES WHERE
//   tariffPlans           — the packages on sale (FREE, START, STANDARD,
//                           BUSINESS, PREMIUM). Prices, terms, publication
//                           counts and bundled placements are the owner's; this
//                           script only adds a package that is missing and fills
//                           keys an older row never had. It never rewrites a
//                           price the owner has set.
//   tariffOrders          — one row per purchase, with EVERY number frozen at
//                           creation (plan snapshot, price, term, publications,
//                           VIP/ТОП allowance, payment purpose, status). An order
//                           keeps the conditions of the day it was created, so
//                           editing a package never rewrites history.
//   orderReceipts         — the bank slips attached to those orders. The files
//                           themselves live in storage/receipts (never in the
//                           public folder) and are streamed back only to the
//                           buyer and to the panel.
//   tariffSubscriptions   — the entitlement a CONFIRMED order credits: how many
//                           publications, how many VIP/ТОП placements, when it
//                           started and when it runs out. The counters only ever
//                           grow, which is why deleting a listing never gives a
//                           publication back.
//   promotionAllocations  — the individual VIP/ТОП credits that came out of a
//                           subscription: which listing they went to, when they
//                           started, when they run out, and whether they are
//                           still available to spend.
//   listingQuota          — the two free publications every account gets.
//   listingQuotaLedger    — the audit trail of that allowance: what was
//                           credited, what was spent, and what was released when
//                           a listing was deleted (without giving the free
//                           publication back).
//   tariffOrderEvents     — the per-order journal the panel reads: created,
//                           receipt uploaded, sent for review, confirmed,
//                           rejected, cancelled.
//   paymentSettings       — the owner's card, recipient and instructions.
//   telegramSettings      — the bot token, the admin chat id and which events
//                           are announced.
//   adminNotifications    — what the panel lists; userNotifications — what the
//                           seller sees in the cabinet.
//
// Idempotent: every row this script writes carries `demo: true`, and the run
// starts by removing exactly those rows. Nothing the owner created in the panel
// is ever touched. Two housekeeping steps run with it: the VIP and ТОП rows of
// the listings a demo placement points at are dated from that placement (so the
// front page and the cabinet never disagree), and rows left behind by an order
// that no longer exists — a receipt, a journal line, a notification — are
// dropped, because they open a 404 in the panel.
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import {
  FREE_LISTINGS,
  TARIFF_PLAN_DEFAULTS,
  PLAN_ENTITLEMENT_DEFAULTS,
  planEntitlements,
  paymentPurposeFor,
  orderStatusLabel,
} from '../src/lib/tariffs.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const DB_PATH = join(ROOT, 'db.json')
const RECEIPTS_DIR = join(ROOT, 'storage', 'receipts')

const DAY = 24 * 60 * 60 * 1000
const NOW = new Date()
const iso = (date) => new Date(date).toISOString()
const daysAgo = (days) => iso(new Date(NOW.getTime() - days * DAY))
const daysAhead = (days) => iso(new Date(NOW.getTime() + days * DAY))
const hoursAgo = (hours) => iso(new Date(NOW.getTime() - hours * 60 * 60 * 1000))

const rowsOf = (db, key) => (Array.isArray(db[key]) ? db[key] : [])
const whole = (value) => Math.max(0, Math.round(Number(value) || 0))

const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))

// ---------------------------------------------------------------------------
// 0. Drop the previous demo rows — and only those.
// ---------------------------------------------------------------------------
const DEMO_COLLECTIONS = [
  'tariffOrders',
  'orderReceipts',
  'tariffSubscriptions',
  'promotionAllocations',
  'listingQuotaLedger',
  'tariffOrderEvents',
  'adminNotifications',
  'userNotifications',
  'auditLog',
]

// A demo order may also have been touched from the panel while the site was
// being prepared (a confirmation clicked during a check, for instance). Rows
// that point at a demo order but were written by the running server are the
// leftovers of exactly that, so they go with the order they belong to.
const DEMO_ORDER_PREFIX = 'seed-tariff-order-'
const belongsToDemoOrder = (row) =>
  [row?.orderId, row?.entityId]
    .filter(Boolean)
    .some((value) => String(value).startsWith(DEMO_ORDER_PREFIX)) ||
  (Array.isArray(row?.orderIds) &&
    row.orderIds.some((id) => String(id).startsWith(DEMO_ORDER_PREFIX))) ||
  (Array.isArray(row?.meta?.orderIds) &&
    row.meta.orderIds.some((id) => String(id).startsWith(DEMO_ORDER_PREFIX)))

let removed = 0
for (const key of DEMO_COLLECTIONS) {
  const rows = rowsOf(db, key)
  const kept = rows.filter((row) => row && row.demo !== true && !belongsToDemoOrder(row))
  removed += rows.length - kept.length
  db[key] = kept
}

// ---------------------------------------------------------------------------
// 0b. Rows left behind by an order that no longer exists.
//
// A test purchase (or an order deleted by hand) leaves a receipt, a journal
// line and two notifications pointing at nothing: the panel then lists a slip
// that opens a 404 and a notification that leads nowhere. Such rows are dead
// weight — the order they describe is gone — so the seed drops them and says
// which ones. Only rows that belong to a TARIFF order are touched: the shop's
// own `carts` orders keep their notifications, and every action recorded on an
// order that still exists stays in the journal.
// ---------------------------------------------------------------------------
const knownOrderIds = new Set(rowsOf(db, 'tariffOrders').map((row) => String(row.id)))
const orphanReport = []

/** Which collection holds rows bound to an order, and how to recognise them. */
const ORPHAN_KEYS = [
  { key: 'orderReceipts', idOf: (row) => row?.orderId },
  { key: 'tariffOrderEvents', idOf: (row) => row?.orderId },
  { key: 'adminNotifications', idOf: (row) => row?.orderId, onlyType: 'tariff' },
  { key: 'userNotifications', idOf: (row) => row?.orderId, onlyType: 'tariff' },
  // The panel's journal: only lines about a tariff order are judged here.
  { key: 'auditLog', idOf: (row) => row?.entityId, onlyEntity: 'tariffOrder' },
]

for (const { key, idOf, onlyType, onlyEntity } of ORPHAN_KEYS) {
  const rows = rowsOf(db, key)
  db[key] = rows.filter((row) => {
    const orderId = String(idOf(row) || '')
    // A row that names no order, or one that still exists, is left alone.
    if (!orderId || knownOrderIds.has(orderId)) return true
    if (onlyType && !String(row?.type || '').startsWith(onlyType)) return true
    if (onlyEntity && String(row?.entity || '') !== onlyEntity) return true
    orphanReport.push(`${key}: ${row.orderNumber || row.title || row.details || orderId}`)
    return false
  })
}

// ---------------------------------------------------------------------------
// 1. The site's own numbers: package defaults, payment and Telegram settings.
// ---------------------------------------------------------------------------
const settingsCard = rowsOf(db, 'paymentSettings')[0] || { id: 'payment' }
db.paymentSettings = [
  {
    ...settingsCard,
    id: 'payment',
    cardNumber: settingsCard.cardNumber || '',
    recipientName: settingsCard.recipientName || 'Market',
    iban: settingsCard.iban || '',
    bankName: settingsCard.bankName || '',
    currency: settingsCard.currency || 'UAH',
    // The owner's own wording is never overwritten — only a missing key is filled.
    instructions:
      settingsCard.instructions ||
      [
        '1. Перекажіть суму на картку вище у застосунку вашого банку.',
        '2. У призначенні платежу вкажіть рядок із рахунку — за ним ми знайдемо ваш переказ.',
        '3. Поверніться на сторінку оплати, прикріпіть квитанцію та натисніть «Відправити оплату на перевірку».',
        '4. Тариф активується після того, як адміністратор підтвердить надходження грошей.',
      ].join('\n'),
    updatedAt: settingsCard.updatedAt || iso(NOW),
  },
]

const telegram = rowsOf(db, 'telegramSettings')[0] || { id: 'telegram' }
db.telegramSettings = [
  {
    ...telegram,
    id: 'telegram',
    enabled: telegram.enabled === true,
    adminChatId: telegram.adminChatId || '',
    notifyOnOrder: telegram.notifyOnOrder !== false,
    notifyOnReceipt: telegram.notifyOnReceipt !== false,
    notifyOnApprove: telegram.notifyOnApprove !== false,
    notifyOnReject: telegram.notifyOnReject !== false,
    notifyOnExpiry: telegram.notifyOnExpiry !== false,
    updatedAt: telegram.updatedAt || iso(NOW),
  },
]

// ---------------------------------------------------------------------------
// 2. The five packages. Missing ones are created, existing ones keep the
//    owner's prices, terms and allowances — only absent keys are filled in.
// ---------------------------------------------------------------------------
const planRows = rowsOf(db, 'tariffPlans')
let plansCreated = 0
for (const defaults of TARIFF_PLAN_DEFAULTS) {
  const index = planRows.findIndex(
    (row) => String(row.id) === String(defaults.id) || String(row.slug) === String(defaults.slug)
  )
  if (index === -1) {
    planRows.push({
      ...defaults,
      currency: 'UAH',
      active: true,
      createdAt: iso(NOW),
      updatedAt: iso(NOW),
    })
    plansCreated += 1
    continue
  }
  const row = planRows[index]
  const entitlement = PLAN_ENTITLEMENT_DEFAULTS[defaults.id] || {}
  for (const [key, value] of Object.entries({ ...defaults, ...entitlement })) {
    if (row[key] === undefined) row[key] = value
  }
  if (!Array.isArray(row.features) || row.features.length === 0) row.features = defaults.features
  if (!Number.isFinite(Number(row.listings))) row.listings = defaults.listings
  if (!Number.isFinite(Number(row.sortOrder))) row.sortOrder = defaults.sortOrder
}
db.tariffPlans = planRows

const planOf = (id) => planRows.find((row) => String(row.id) === String(id)) || null

// ---------------------------------------------------------------------------
// 3. The demo receipt slip. A bank slip is a photo or a PDF; the demo one is
//    drawn here so the panel's «open the receipt» button has a real file to
//    open. Real receipts uploaded by buyers are stored the same way.
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buffer) {
  let c = 0xffffffff
  for (let i = 0; i < buffer.length; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([length, body, crc])
}

/** A slip of paper: header band, rows of figures, a total and a stamp. */
function receiptSlipPng() {
  const width = 720
  const height = 1040
  const px = Buffer.alloc(width * height * 3)
  const PAPER = [252, 251, 247]
  const INK = [22, 24, 28]
  const RULE = [228, 230, 234]
  const MUTED = [186, 191, 198]
  const FIGURE = [122, 129, 138]
  const GOLD = [215, 168, 75]

  const paint = (x, y, colour) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const i = (y * width + x) * 3
    px[i] = colour[0]
    px[i + 1] = colour[1]
    px[i + 2] = colour[2]
  }
  const rect = (x, y, w, h, colour) => {
    for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) paint(i, j, colour)
  }
  const outline = (cx, cy, radius, colour, thickness = 3) => {
    for (let a = 0; a < 360; a += 0.4) {
      const rad = (a * Math.PI) / 180
      for (let t = 0; t < thickness; t += 1) {
        paint(
          Math.round(cx + Math.cos(rad) * (radius - t)),
          Math.round(cy + Math.sin(rad) * (radius - t)),
          colour
        )
      }
    }
  }

  // Paper and frame
  rect(0, 0, width, height, PAPER)
  rect(0, 0, width, 4, RULE)
  rect(0, height - 4, width, 4, RULE)
  rect(0, 0, 4, height, RULE)
  rect(width - 4, 0, 4, height, RULE)

  // Bank header
  rect(0, 0, width, 112, INK)
  rect(0, 112, width, 5, GOLD)
  rect(56, 40, 148, 14, [246, 246, 244])
  rect(56, 66, 96, 10, [120, 124, 132])
  rect(430, 40, 234, 12, [246, 246, 244])
  rect(500, 66, 164, 10, [120, 124, 132])

  // The rows of the transfer: a label on the left, a figure on the right.
  let y = 168
  const figures = [196, 232, 148, 210, 176, 250, 168]
  for (let i = 0; i < 7; i += 1) {
    rect(56, y, 172 + (i % 3) * 26, 11, MUTED)
    rect(width - 56 - figures[i], y, figures[i], 11, FIGURE)
    y += 46
  }

  // Divider, then the amount
  rect(56, y + 12, width - 112, 2, RULE)
  rect(56, y + 44, 136, 12, MUTED)
  rect(56, y + 76, 596, 104, [244, 241, 232])
  rect(74, y + 104, 118, 12, MUTED)
  rect(330, y + 96, 280, 26, INK)
  rect(74, y + 140, 200, 10, MUTED)

  // Stamp and signature line
  outline(556, y + 300, 82, GOLD, 5)
  outline(556, y + 300, 66, GOLD, 2)
  rect(56, y + 268, 340, 2, RULE)
  rect(56, y + 288, 210, 10, MUTED)
  rect(56, y + 400, 596, 2, RULE)
  rect(56, y + 428, 260, 10, MUTED)
  rect(56, y + 452, 190, 10, MUTED)

  // Encode: 8-bit RGB, no interlacing, one filter byte (0) per scanline.
  const stride = width * 3
  const raw = Buffer.alloc((stride + 1) * height)
  for (let row = 0; row < height; row += 1) {
    raw[row * (stride + 1)] = 0
    px.copy(raw, row * (stride + 1) + 1, row * stride, row * stride + stride)
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // colour type: truecolour
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

if (!existsSync(RECEIPTS_DIR)) mkdirSync(RECEIPTS_DIR, { recursive: true })
const slip = receiptSlipPng()

function writeSlip(fileName) {
  const path = join(RECEIPTS_DIR, fileName)
  writeFileSync(path, slip)
  return { size: slip.length, path }
}

// ---------------------------------------------------------------------------
// 4. The people in the demo.
// ---------------------------------------------------------------------------
const people = rowsOf(db, 'users')
const personOf = (name) => {
  const row = people.find((user) => String(user.name) === name)
  if (!row) throw new Error(`seed: no account named «${name}» — run the account seeds first`)
  return { id: String(row.id), name: String(row.name), email: String(row.email || '') }
}

const OLENA = personOf('Олена Ковальчук')
const IHOR = personOf('Ігор Мельник')
const MARIIA = personOf('Марія Гнатюк')
const PETRO = personOf('Петро Лисенко')
const ARTEM = personOf('Артем')

// Listings the demo promotions point at, so a placement never names a product
// that does not exist.
const LISTINGS = [
  { collection: 'electronics', base: '/electronics' },
  { collection: 'pallets', base: '/pallets' },
  { collection: 'boxes', base: '/boxes' },
  { collection: 'clothing', base: '/clothing' },
  { collection: 'shoes', base: '/shoes' },
]
const allListings = LISTINGS.flatMap(({ collection, base }) =>
  rowsOf(db, collection).map((row) => ({ ...row, collection, basePath: base }))
)
const listingById = (id) => allListings.find((row) => String(row.id) === String(id)) || null

const SAMSUNG = listingById('seed-electronics-samsung-galaxy-s23-256')
const PALETA_3 = listingById('adf476e2-8fc7-40e2-bb07-b772a436e875')

// ---------------------------------------------------------------------------
// 5. The orders. One row per state a purchase can be in, with the numbers
//    frozen exactly the way the server freezes them on checkout.
// ---------------------------------------------------------------------------
const usedNumbers = new Set(
  rowsOf(db, 'tariffOrders').map((row) => String(row.number || '')).filter(Boolean)
)
let numberCursor = 100000
function nextNumber() {
  do numberCursor += 1
  while (usedNumbers.has(`MKT-${numberCursor}`))
  usedNumbers.add(`MKT-${numberCursor}`)
  return `MKT-${numberCursor}`
}

/** An order with its package frozen into it — the shape the invoice reads. */
function makeOrder({ id, number, user, planId, status, createdAt, receiptSentAt = null, reviewedAt = null, paidAt = null, activatedAt = null, rejectReason = '', subscriptionId = '', receiptId = '', reviewedBy = '', cancelReason = '' }) {
  const plan = planOf(planId)
  if (!plan) throw new Error(`seed: package «${planId}» is missing`)
  const entitlements = planEntitlements(plan)
  const snapshot = { ...plan }
  return {
    id,
    number,
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    planId: plan.id,
    planName: plan.name,
    // Frozen: the invoice of an old order prints the price of THAT day.
    planSnapshot: snapshot,
    publications: whole(plan.listings),
    durationDays: whole(plan.durationDays),
    vipCount: entitlements.vipCount,
    topCount: entitlements.topCount,
    placementDays: entitlements.placementDays,
    priority: entitlements.priority,
    features: Array.isArray(plan.features) ? [...plan.features] : [],
    price: whole(plan.price),
    currency: plan.currency || 'UAH',
    paymentPurpose: paymentPurposeFor({ planName: plan.name, number, brand: 'Market' }),
    status,
    receiptId,
    receiptSentAt,
    reviewedAt,
    reviewedBy,
    rejectReason,
    cancelReason,
    paidAt,
    activatedAt,
    subscriptionId,
    createdAt,
    updatedAt: reviewedAt || paidAt || receiptSentAt || createdAt,
    demo: true,
  }
}

const BUSINESS = planOf('business')
const PREMIUM = planOf('premium')

// 1 — paid and credited: the shop is running on BUSINESS right now.
const orderBusiness = makeOrder({
  id: 'seed-tariff-order-1',
  number: nextNumber(),
  user: OLENA,
  planId: 'business',
  status: 'paid',
  createdAt: daysAgo(12),
  receiptSentAt: daysAgo(12),
  reviewedAt: daysAgo(12),
  paidAt: daysAgo(12),
  activatedAt: daysAgo(12),
  subscriptionId: 'seed-tariff-subscription-1',
  receiptId: 'seed-receipt-1',
  reviewedBy: 'admin',
})

// 2 — the buyer transferred the money and the slip is waiting in the panel.
const orderReview = makeOrder({
  id: 'seed-tariff-order-2',
  number: nextNumber(),
  user: IHOR,
  planId: 'standard',
  status: 'on_review',
  createdAt: daysAgo(2),
  receiptSentAt: daysAgo(1),
  receiptId: 'seed-receipt-2',
})

// 3 — a slip the owner could not match to any money on the card.
const orderRejected = makeOrder({
  id: 'seed-tariff-order-3',
  number: nextNumber(),
  user: MARIIA,
  planId: 'start',
  status: 'rejected',
  createdAt: daysAgo(6),
  receiptSentAt: daysAgo(5),
  reviewedAt: daysAgo(4),
  receiptId: 'seed-receipt-3',
  reviewedBy: 'admin',
  rejectReason:
    'На картку не надійшла сума за цим замовленням. Перевірте призначення платежу та надішліть квитанцію ще раз.',
})

// 4 — the newest order: the invoice page is waiting for the transfer.
const orderAwaiting = makeOrder({
  id: 'seed-tariff-order-4',
  number: nextNumber(),
  user: PETRO,
  planId: 'premium',
  status: 'awaiting_payment',
  createdAt: hoursAgo(5),
})

// 5 — an old PREMIUM purchase whose term has already run out.
const orderPremiumEnded = makeOrder({
  id: 'seed-tariff-order-5',
  number: nextNumber(),
  user: OLENA,
  planId: 'premium',
  status: 'paid',
  createdAt: daysAgo(70),
  receiptSentAt: daysAgo(70),
  reviewedAt: daysAgo(70),
  paidAt: daysAgo(70),
  activatedAt: daysAgo(70),
  subscriptionId: 'seed-tariff-subscription-2',
  receiptId: '',
  reviewedBy: 'admin',
})

// 6 — the owner cancelled a package before any money moved.
const orderCancelled = makeOrder({
  id: 'seed-tariff-order-6',
  number: nextNumber(),
  user: ARTEM,
  planId: 'standard',
  status: 'cancelled',
  createdAt: daysAgo(9),
  reviewedAt: daysAgo(8),
  cancelReason: 'Продавець обрав інший пакет — замовлення скасовано до оплати',
  reviewedBy: 'admin',
})

const orders = [
  orderAwaiting,
  orderReview,
  orderBusiness,
  orderRejected,
  orderPremiumEnded,
  orderCancelled,
]
db.tariffOrders = [...orders, ...rowsOf(db, 'tariffOrders')]

// ---------------------------------------------------------------------------
// 6. The receipts — a real file behind every slip the panel can open.
// ---------------------------------------------------------------------------
const slipReview = writeSlip('seed-receipt-MKT-review.png')
const slipRejected = writeSlip('seed-receipt-MKT-rejected.png')
const slipApproved = writeSlip('seed-receipt-MKT-approved.png')

db.orderReceipts = [
  {
    id: 'seed-receipt-1',
    orderId: orderBusiness.id,
    orderNumber: orderBusiness.number,
    userId: orderBusiness.userId,
    fileName: 'seed-receipt-MKT-approved.png',
    originalName: `kvytantsiya-${orderBusiness.number}.png`,
    mimeType: 'image/png',
    size: slipApproved.size,
    uploadedAt: orderBusiness.receiptSentAt,
    status: 'approved',
    reviewedAt: orderBusiness.reviewedAt,
    reviewedBy: 'admin',
    rejectReason: '',
    demo: true,
  },
  {
    id: 'seed-receipt-2',
    orderId: orderReview.id,
    orderNumber: orderReview.number,
    userId: orderReview.userId,
    fileName: 'seed-receipt-MKT-review.png',
    originalName: `kvytantsiya-${orderReview.number}.png`,
    mimeType: 'image/png',
    size: slipReview.size,
    uploadedAt: orderReview.receiptSentAt,
    status: 'pending',
    reviewedAt: null,
    reviewedBy: '',
    rejectReason: '',
    demo: true,
  },
  {
    id: 'seed-receipt-3',
    orderId: orderRejected.id,
    orderNumber: orderRejected.number,
    userId: orderRejected.userId,
    fileName: 'seed-receipt-MKT-rejected.png',
    originalName: `kvartalna-kvytantsiya-${orderRejected.number}.png`,
    mimeType: 'image/png',
    size: slipRejected.size,
    uploadedAt: orderRejected.receiptSentAt,
    status: 'rejected',
    reviewedAt: orderRejected.reviewedAt,
    reviewedBy: 'admin',
    rejectReason: orderRejected.rejectReason,
    demo: true,
  },
  ...rowsOf(db, 'orderReceipts'),
]

// ---------------------------------------------------------------------------
// 7. The entitlements a confirmed payment credits.
// ---------------------------------------------------------------------------
const subscriptionBusiness = {
  id: 'seed-tariff-subscription-1',
  userId: orderBusiness.userId,
  orderId: orderBusiness.id,
  orderNumber: orderBusiness.number,
  orderIds: [orderBusiness.id],
  planId: BUSINESS.id,
  planName: BUSINESS.name,
  publicationsTotal: whole(BUSINESS.listings),
  publicationsUsed: 5,
  vipTotal: whole(BUSINESS.vipCount),
  vipUsed: 1,
  topTotal: whole(BUSINESS.topCount),
  topUsed: 1,
  placementDays: whole(BUSINESS.placementDays) || 7,
  priority: BUSINESS.priority === true,
  status: 'active',
  startsAt: orderBusiness.activatedAt,
  endsAt: daysAhead(18),
  pricePaid: orderBusiness.price,
  currency: 'UAH',
  expiryNotified: false,
  createdAt: orderBusiness.activatedAt,
  updatedAt: daysAgo(1),
  demo: true,
}

const subscriptionPremium = {
  id: 'seed-tariff-subscription-2',
  userId: orderPremiumEnded.userId,
  orderId: orderPremiumEnded.id,
  orderNumber: orderPremiumEnded.number,
  orderIds: [orderPremiumEnded.id],
  planId: PREMIUM.id,
  planName: PREMIUM.name,
  publicationsTotal: whole(PREMIUM.listings),
  publicationsUsed: 50,
  vipTotal: whole(PREMIUM.vipCount),
  vipUsed: whole(PREMIUM.vipCount),
  topTotal: whole(PREMIUM.topCount),
  topUsed: whole(PREMIUM.topCount),
  placementDays: whole(PREMIUM.placementDays) || 7,
  priority: PREMIUM.priority === true,
  status: 'expired',
  startsAt: orderPremiumEnded.activatedAt,
  endsAt: daysAgo(40),
  pricePaid: orderPremiumEnded.price,
  currency: 'UAH',
  expiryNotified: true,
  createdAt: orderPremiumEnded.activatedAt,
  updatedAt: daysAgo(40),
  demo: true,
}

db.tariffSubscriptions = [
  subscriptionBusiness,
  subscriptionPremium,
  ...rowsOf(db, 'tariffSubscriptions'),
]

// ---------------------------------------------------------------------------
// 8. The individual VIP and ТОП credits those packages handed over.
// ---------------------------------------------------------------------------
const allocations = [
  {
    id: 'seed-promo-alloc-1',
    userId: subscriptionBusiness.userId,
    entitlementId: subscriptionBusiness.id,
    orderId: orderBusiness.id,
    kind: 'vip',
    listingId: SAMSUNG ? SAMSUNG.id : '',
    listingName: SAMSUNG ? SAMSUNG.name : '',
    collection: SAMSUNG ? SAMSUNG.collection : '',
    status: 'spent',
    startsAt: daysAgo(6),
    // Seven days from the day it was spent, so the last one is still running
    // when the owner opens the site: a placement that expired while the seed
    // was being written would leave the VIP row of the home page empty.
    expiresAt: daysAhead(1),
    spentAt: daysAgo(6),
    note: 'Піднято у VIP-ряд головної',
    createdAt: daysAgo(6),
    demo: true,
  },
  {
    id: 'seed-promo-alloc-2',
    userId: subscriptionBusiness.userId,
    entitlementId: subscriptionBusiness.id,
    orderId: orderBusiness.id,
    kind: 'top',
    listingId: PALETA_3 ? PALETA_3.id : '',
    listingName: PALETA_3 ? PALETA_3.name : '',
    collection: PALETA_3 ? PALETA_3.collection : '',
    status: 'spent',
    startsAt: daysAgo(5),
    expiresAt: daysAhead(2),
    spentAt: daysAgo(5),
    note: 'Піднято у ТОП-ряд головної',
    createdAt: daysAgo(5),
    demo: true,
  },
  {
    id: 'seed-promo-alloc-3',
    userId: subscriptionBusiness.userId,
    entitlementId: subscriptionBusiness.id,
    orderId: orderBusiness.id,
    kind: 'top',
    listingId: '',
    listingName: '',
    collection: '',
    status: 'available',
    startsAt: '',
    expiresAt: '',
    spentAt: null,
    note: 'Вільне ТОП-розміщення: продавець обирає об’явлення сам',
    createdAt: orderBusiness.activatedAt,
    demo: true,
  },
  {
    id: 'seed-promo-alloc-4',
    userId: subscriptionBusiness.userId,
    entitlementId: subscriptionBusiness.id,
    orderId: orderBusiness.id,
    kind: 'top',
    listingId: '',
    listingName: '',
    collection: '',
    status: 'available',
    startsAt: '',
    expiresAt: '',
    spentAt: null,
    note: 'Вільне ТОП-розміщення: продавець обирає об’явлення сам',
    createdAt: orderBusiness.activatedAt,
    demo: true,
  },
]

// Everything the ended PREMIUM package handed over runs out with it.
const endedAllocations = [
  ...Array.from({ length: subscriptionPremium.vipTotal }, (_, i) => ({
    kind: 'vip',
    index: i + 1,
  })),
  ...Array.from({ length: subscriptionPremium.topTotal }, (_, i) => ({
    kind: 'top',
    index: i + 1,
  })),
].map(({ kind, index }) => ({
  id: `seed-promo-alloc-ended-${kind}-${index}`,
  userId: subscriptionPremium.userId,
  entitlementId: subscriptionPremium.id,
  orderId: orderPremiumEnded.id,
  kind,
  listingId: '',
  listingName: '',
  collection: '',
  status: 'expired',
  startsAt: subscriptionPremium.startsAt,
  expiresAt: subscriptionPremium.endsAt,
  spentAt: null,
  note: 'Термін пакета завершився — розміщення більше не діє',
  createdAt: subscriptionPremium.startsAt,
  demo: true,
}))

db.promotionAllocations = [...allocations, ...endedAllocations, ...rowsOf(db, 'promotionAllocations')]

// The catalog row has to say the same thing as the placement it came from. The
// VIP and ТОП rows of the home page read `promotionTier` + `promotionExpiresAt`
// on the listing itself, while the cabinet reads the allocation — so both get
// ONE date here. Without this the front page would show an empty row while the
// cabinet claims the seller has a running placement.
const spentPlacements = allocations.filter((row) => row.status === 'spent' && row.listingId)
const placementByListing = new Map(spentPlacements.map((row) => [String(row.listingId), row]))
for (const { collection } of LISTINGS) {
  db[collection] = rowsOf(db, collection).map((row) => {
    const placement = placementByListing.get(String(row.id))
    if (!placement) return row
    return {
      ...row,
      promotionTier: placement.kind,
      promotionExpiresAt: placement.expiresAt,
      // The older screens (the seller's cabinet, the promotion dialog) still
      // read this field.
      promotedUntil: placement.expiresAt,
      promotedAt: placement.startsAt,
      promotionSource: 'subscription',
      promotionSubscriptionId: placement.entitlementId,
      promotionAllocationId: placement.id,
    }
  })
}

// ---------------------------------------------------------------------------
// 9. The two free publications, and the ledger that explains every one of them.
// ---------------------------------------------------------------------------
const LISTING_COLLECTIONS = LISTINGS.map((item) => item.collection)
const sellers = rowsOf(db, 'sellers')
const publishedByUser = new Map()
for (const collection of LISTING_COLLECTIONS) {
  for (const row of rowsOf(db, collection)) {
    const seller = sellers.find((item) => String(item.id) === String(row.sellerId))
    const userId = String(row.userId || seller?.userId || '')
    if (!userId) continue
    const list = publishedByUser.get(userId) || []
    list.push({ ...row, collection })
    publishedByUser.set(userId, list)
  }
}

const quotaRows = rowsOf(db, 'listingQuota')
for (const user of people) {
  const userId = String(user.id)
  const published = publishedByUser.get(userId) || []
  const earned = Math.min(FREE_LISTINGS, published.length)
  const found = quotaRows.find((row) => String(row.userId) === userId)
  if (!found) {
    quotaRows.push({
      id: `quota-${userId}`,
      userId,
      freeLimit: FREE_LISTINGS,
      freeUsed: earned,
      deviceKeys: [],
      createdAt: iso(NOW),
      updatedAt: iso(NOW),
    })
    continue
  }
  if (!Array.isArray(found.deviceKeys)) found.deviceKeys = []
  if (!Number.isFinite(Number(found.freeLimit))) found.freeLimit = FREE_LISTINGS
  // The counter only ever grows: deleting a listing never gives it back.
  if (earned > whole(found.freeUsed)) {
    found.freeUsed = earned
    found.updatedAt = iso(NOW)
  }
}
db.listingQuota = quotaRows

const ledger = []
let ledgerCursor = 0
const addLedger = (row) => {
  ledgerCursor += 1
  ledger.push({
    id: `seed-quota-ledger-${ledgerCursor}`,
    createdAt: iso(NOW),
    demo: true,
    ...row,
  })
}

// Credits: what a confirmed order put on the books.
addLedger({
  userId: subscriptionBusiness.userId,
  kind: 'credit',
  source: 'entitlement',
  orderId: orderBusiness.id,
  entitlementId: subscriptionBusiness.id,
  productId: '',
  listingName: '',
  collection: '',
  publications: subscriptionBusiness.publicationsTotal,
  freeUsedBefore: 2,
  freeUsedAfter: 2,
  createdAt: subscriptionBusiness.startsAt,
  releasedAt: null,
  releasedReason: '',
})
addLedger({
  userId: subscriptionPremium.userId,
  kind: 'credit',
  source: 'entitlement',
  orderId: orderPremiumEnded.id,
  entitlementId: subscriptionPremium.id,
  productId: '',
  listingName: '',
  collection: '',
  publications: subscriptionPremium.publicationsTotal,
  freeUsedBefore: 2,
  freeUsedAfter: 2,
  createdAt: subscriptionPremium.startsAt,
  releasedAt: null,
  releasedReason: '',
})

// Spends: the two free rows of every shop that has published anything.
for (const [userId, published] of publishedByUser.entries()) {
  let used = 0
  for (const row of published.slice(0, FREE_LISTINGS)) {
    used += 1
    addLedger({
      userId,
      kind: 'consume',
      source: 'free',
      orderId: '',
      entitlementId: '',
      productId: String(row.id),
      listingName: String(row.name || ''),
      collection: row.collection,
      publications: 1,
      freeUsedBefore: used - 1,
      freeUsedAfter: used,
      createdAt: String(row.createdAt || daysAgo(20)),
      releasedAt: null,
      releasedReason: '',
    })
  }
}

// Spends: publications taken from the running package.
for (const row of (publishedByUser.get(subscriptionBusiness.userId) || []).slice(
  FREE_LISTINGS,
  FREE_LISTINGS + 2
)) {
  addLedger({
    userId: subscriptionBusiness.userId,
    kind: 'consume',
    source: 'entitlement',
    orderId: orderBusiness.id,
    entitlementId: subscriptionBusiness.id,
    productId: String(row.id),
    listingName: String(row.name || ''),
    collection: row.collection,
    publications: 1,
    freeUsedBefore: summaryFreeUsed(db, subscriptionBusiness.userId),
    freeUsedAfter: summaryFreeUsed(db, subscriptionBusiness.userId),
    createdAt: String(row.createdAt || daysAgo(8)),
    releasedAt: null,
    releasedReason: '',
  })
}

// A deletion: the listing is gone, the publication stays spent — that is the
// whole point of the rule, so the row keeps both dates.
addLedger({
  userId: subscriptionBusiness.userId,
  kind: 'consume',
  source: 'entitlement',
  orderId: orderBusiness.id,
  entitlementId: subscriptionBusiness.id,
  productId: 'seed-deleted-listing-demo',
  listingName: 'Палета Amazon (видалене об’явлення)',
  collection: 'pallets',
  publications: 1,
  freeUsedBefore: 2,
  freeUsedAfter: 2,
  createdAt: daysAgo(9),
  releasedAt: daysAgo(3),
  releasedReason: 'Об’явлення видалено продавцем — публікація не повертається',
})

// The ended PREMIUM package was used up long before this journal existed, so
// the run is recorded as one aggregate line instead of fifty invented rows.
addLedger({
  userId: subscriptionPremium.userId,
  kind: 'consume',
  source: 'entitlement',
  orderId: orderPremiumEnded.id,
  entitlementId: subscriptionPremium.id,
  productId: '',
  listingName: 'Публікації, використані до запуску журналу',
  collection: '',
  publications: subscriptionPremium.publicationsUsed,
  freeUsedBefore: 2,
  freeUsedAfter: 2,
  createdAt: daysAgo(45),
  releasedAt: null,
  releasedReason: '',
})

function summaryFreeUsed(_db, userId) {
  const row = quotaRows.find((item) => String(item.userId) === String(userId))
  return whole(row?.freeUsed)
}

db.listingQuotaLedger = [...ledger, ...rowsOf(db, 'listingQuotaLedger')]

// ---------------------------------------------------------------------------
// 10. The per-order journal the panel reads.
// ---------------------------------------------------------------------------
const events = []
function addEvent(order, type, { actorType = 'system', actorId = 'system', message = '', meta = {}, createdAt }) {
  events.push({
    id: `seed-order-event-${events.length + 1}`,
    orderId: order.id,
    orderNumber: order.number,
    userId: order.userId,
    type,
    actorType,
    actorId: String(actorId),
    message,
    meta,
    createdAt: createdAt || order.createdAt,
    demo: true,
  })
}

const money = (value) => `${whole(value).toLocaleString('uk-UA')} ₴`

for (const order of orders) {
  addEvent(order, 'created', {
    actorType: 'user',
    actorId: order.userId,
    message: `Створено замовлення на пакет ${order.planName} · ${money(order.price)}`,
    meta: { planId: order.planId, price: order.price, publications: order.publications },
  })

  if (order.receiptSentAt) {
    addEvent(order, 'receipt_uploaded', {
      actorType: 'user',
      actorId: order.userId,
      message: 'Квитанцію про оплату прикріплено',
      meta: { receiptId: order.receiptId },
      createdAt: order.receiptSentAt,
    })
    addEvent(order, 'submitted', {
      actorType: 'user',
      actorId: order.userId,
      message: 'Оплату відправлено на перевірку',
      meta: { status: orderStatusLabel('on_review') },
      createdAt: order.receiptSentAt,
    })
  }

  if (order.status === 'paid') {
    addEvent(order, 'confirmed', {
      actorType: 'admin',
      actorId: 'admin',
      message: `Оплату підтверджено. Пакет ${order.planName} активовано: ${order.publications} публікацій, ${order.vipCount} VIP, ${order.topCount} ТОП`,
      meta: { subscriptionId: order.subscriptionId, price: order.price },
      createdAt: order.reviewedAt || order.paidAt,
    })
  }

  if (order.status === 'rejected') {
    addEvent(order, 'rejected', {
      actorType: 'admin',
      actorId: 'admin',
      message: order.rejectReason,
      meta: { reason: order.rejectReason },
      createdAt: order.reviewedAt,
    })
  }

  if (order.status === 'cancelled') {
    addEvent(order, 'cancelled', {
      actorType: 'admin',
      actorId: 'admin',
      message: order.cancelReason,
      meta: { reason: order.cancelReason },
      createdAt: order.reviewedAt,
    })
  }
}

db.tariffOrderEvents = [...events, ...rowsOf(db, 'tariffOrderEvents')]

// ---------------------------------------------------------------------------
// 11. What the panel and the cabinet announce.
// ---------------------------------------------------------------------------
db.adminNotifications = [
  {
    id: 'seed-notice-1',
    type: 'tariff_receipt',
    title: `Квитанція до замовлення №${orderReview.number}`,
    body: [
      'КВИТАНЦІЯ НА ПЕРЕВІРКУ',
      `Замовлення: №${orderReview.number}`,
      `Покупець: ${orderReview.userName}`,
      `Пакет: ${orderReview.planName} · ${orderReview.publications} публікацій`,
      `Сума: ${money(orderReview.price)}`,
      `Призначення: ${orderReview.paymentPurpose}`,
      'Квитанція: прикріплена',
    ].join('\n'),
    orderId: orderReview.id,
    receiptId: orderReview.receiptId,
    read: false,
    telegram: 'skipped',
    createdAt: orderReview.receiptSentAt,
    demo: true,
  },
  {
    id: 'seed-notice-2',
    type: 'tariff_order',
    title: `Нове замовлення №${orderAwaiting.number}`,
    body: [
      'НОВЕ ЗАМОВЛЕННЯ',
      `Замовлення: №${orderAwaiting.number}`,
      `Покупець: ${orderAwaiting.userName}`,
      `Пакет: ${orderAwaiting.planName} · ${orderAwaiting.publications} публікацій`,
      `Сума: ${money(orderAwaiting.price)}`,
      'Статус: очікує оплату',
    ].join('\n'),
    orderId: orderAwaiting.id,
    receiptId: '',
    read: false,
    telegram: 'skipped',
    createdAt: orderAwaiting.createdAt,
    demo: true,
  },
  {
    id: 'seed-notice-3',
    type: 'tariff_rejected',
    title: `Оплату за замовленням №${orderRejected.number} відхилено`,
    body: `Пакет ${orderRejected.planName} не активовано. Причина: ${orderRejected.rejectReason}`,
    orderId: orderRejected.id,
    receiptId: orderRejected.receiptId,
    read: true,
    telegram: 'skipped',
    createdAt: orderRejected.reviewedAt,
    demo: true,
  },
  ...rowsOf(db, 'adminNotifications'),
]

db.userNotifications = [
  {
    id: 'seed-user-notice-1',
    userId: orderBusiness.userId,
    type: 'tariff_activated',
    title: `Пакет ${orderBusiness.planName} активовано`,
    body: `Оплату за замовленням №${orderBusiness.number} підтверджено. Нараховано ${orderBusiness.publications} публікацій, ${orderBusiness.vipCount} VIP і ${orderBusiness.topCount} ТОП. Пакет діє до ${new Date(subscriptionBusiness.endsAt).toLocaleDateString('uk-UA')}.`,
    orderId: orderBusiness.id,
    read: true,
    createdAt: orderBusiness.activatedAt,
    demo: true,
  },
  {
    id: 'seed-user-notice-2',
    userId: orderReview.userId,
    type: 'tariff_receipt_sent',
    title: 'Оплату відправлено на перевірку',
    body: `Квитанцію до замовлення №${orderReview.number} отримано. Пакет активується після підтвердження адміністратором.`,
    orderId: orderReview.id,
    read: false,
    createdAt: orderReview.receiptSentAt,
    demo: true,
  },
  {
    id: 'seed-user-notice-3',
    userId: orderRejected.userId,
    type: 'tariff_rejected',
    title: `Оплату за замовленням №${orderRejected.number} відхилено`,
    body: orderRejected.rejectReason,
    orderId: orderRejected.id,
    read: false,
    createdAt: orderRejected.reviewedAt,
    demo: true,
  },
  ...rowsOf(db, 'userNotifications'),
]

// The panel's own journal: who decided what, and when.
db.auditLog = [
  {
    id: 'seed-audit-1',
    actorId: 'admin',
    actorRole: 'admin',
    action: 'tariff_order_confirmed',
    entity: 'tariffOrder',
    entityId: orderBusiness.id,
    details: `${orderBusiness.number} · ${orderBusiness.planName} · ${money(orderBusiness.price)} · підтверджено`,
    createdAt: orderBusiness.reviewedAt,
    demo: true,
  },
  {
    id: 'seed-audit-2',
    actorId: 'admin',
    actorRole: 'admin',
    action: 'tariff_order_rejected',
    entity: 'tariffOrder',
    entityId: orderRejected.id,
    details: `${orderRejected.number} · ${orderRejected.planName} · відхилено: ${orderRejected.rejectReason}`,
    createdAt: orderRejected.reviewedAt,
    demo: true,
  },
  {
    id: 'seed-audit-3',
    actorId: orderReview.userId,
    actorRole: 'user',
    action: 'tariff_receipt_uploaded',
    entity: 'tariffOrder',
    entityId: orderReview.id,
    details: `${orderReview.number} · kvytantsiya-${orderReview.number}.png`,
    createdAt: orderReview.receiptSentAt,
    demo: true,
  },
  {
    id: 'seed-audit-4',
    actorId: 'admin',
    actorRole: 'admin',
    action: 'tariff_order_cancelled',
    entity: 'tariffOrder',
    entityId: orderCancelled.id,
    details: `${orderCancelled.number} · ${orderCancelled.planName} · скасовано до оплати`,
    createdAt: orderCancelled.reviewedAt,
    demo: true,
  },
  ...rowsOf(db, 'auditLog'),
]

// ---------------------------------------------------------------------------
// 12. Save, atomically.
// ---------------------------------------------------------------------------
const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2) + '\n')
renameSync(tmp, DB_PATH)

const counts = {
  tariffPlans: rowsOf(db, 'tariffPlans').length,
  tariffOrders: rowsOf(db, 'tariffOrders').length,
  orderReceipts: rowsOf(db, 'orderReceipts').length,
  tariffSubscriptions: rowsOf(db, 'tariffSubscriptions').length,
  promotionAllocations: rowsOf(db, 'promotionAllocations').length,
  listingQuota: rowsOf(db, 'listingQuota').length,
  listingQuotaLedger: rowsOf(db, 'listingQuotaLedger').length,
  tariffOrderEvents: rowsOf(db, 'tariffOrderEvents').length,
  adminNotifications: rowsOf(db, 'adminNotifications').length,
  userNotifications: rowsOf(db, 'userNotifications').length,
  auditLog: rowsOf(db, 'auditLog').length,
}

console.log(`Демонстраційні записи прибрано перед посівом: ${removed}`)
console.log(`Створено пакетів: ${plansCreated} (усього ${counts.tariffPlans})`)
console.log(
  `Замовлення: ${counts.tariffOrders} · квитанції: ${counts.orderReceipts} · підписки: ${counts.tariffSubscriptions}`
)
console.log(
  `Розміщення VIP/ТОП: ${counts.promotionAllocations} · квоти: ${counts.listingQuota} · журнал публікацій: ${counts.listingQuotaLedger}`
)
console.log(
  `Події замовлень: ${counts.tariffOrderEvents} · повідомлення адміну: ${counts.adminNotifications} · продавцю: ${counts.userNotifications} · журнал дій: ${counts.auditLog}`
)
console.log(`Безкоштовних публікацій на акаунт: ${FREE_LISTINGS}`)
console.log(`Квитанції демо: ${join('storage', 'receipts')}`)
if (orphanReport.length) {
  console.log(`Прибрано записи про замовлення, яких уже немає: ${orphanReport.length}`)
  for (const line of orphanReport) console.log(`  · ${line}`)
}
// The rows the front page actually shows, so an empty VIP or ТОП row is noticed
// here and not on the home page.
const liveTiers = { vip: 0, top: 0 }
for (const { collection } of LISTINGS) {
  for (const row of rowsOf(db, collection)) {
    const until = new Date(row.promotionExpiresAt || row.promotedUntil || 0).getTime()
    if (!Number.isFinite(until) || until <= NOW.getTime()) continue
    const tier = String(row.promotionTier || '').toLowerCase()
    if (tier === 'vip') liveTiers.vip += 1
    if (tier === 'top') liveTiers.top += 1
  }
}
console.log(`Розміщень на головній зараз: ${liveTiers.vip} VIP · ${liveTiers.top} ТОП`)
