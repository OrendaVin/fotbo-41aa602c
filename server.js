// The site's own backend. ONE Express server serves BOTH the built front-end
// (dist/) and the JSON API on a SINGLE port, so dev, preview and production
// behave identically. Preview runs `node server.js` from the project root by
// that exact name — do not move or rename this file.
//
// The API is GENERIC: every key in db.json is exposed as a REST collection, so
// new entities need no code here. Adjust behaviour through admin.config.json,
// not by rewriting this file.
import express from 'express'
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync, statSync, unlinkSync, openSync, readSync, closeSync } from 'fs'
import {
  randomUUID,
  scryptSync,
  randomBytes,
  timingSafeEqual,
  createHash,
  createHmac,
} from 'crypto'
import { fileURLToPath } from 'url'
import { dirname, extname, join } from 'path'
import multer from 'multer'
import bcrypt from 'bcryptjs'
// The chat's content rule (no Telegram, links, @handles, phone numbers) lives in
// ONE pure module shared by the server and the UI — see src/lib/messageFilter.js.
import { filterMessage } from './src/lib/messageFilter.js'
// The banner creative's rules — formats, the limits, the BYTES check and the
// proportion hint — in ONE module the panel imports too
// (src/lib/bannerImageRules.js). This server owns the only door a picture comes
// in through: `/api/banner-form/image`.
import {
  IMAGE_HEAD_BYTES,
  bannerImageRules,
  bannerImageUploadError,
  checkBannerImageUpload,
  mimeOfImageName,
} from './src/lib/bannerImageRules.js'
// WHO a buyer ↔ seller thread is between (seller + buyer + listing), the copy of
// the ad it keeps, and whether its phone may be revealed — one pure module, read
// by this server and by the browser (src/lib/chatIdentity.js).
import {
  buildThread as buildChatThread,
  findThread as findChatThread,
  listingIdOf as chatListingIdOf,
  listingSnapshot as chatListingSnapshot,
  messagePreview as chatMessagePreview,
  sellerDisplayName as chatSellerDisplayName,
  shopIdsOf as chatShopIdsOf,
  threadListing as chatThreadListing,
} from './src/lib/chatIdentity.js'
// The automatic screening of a new listing. The same module drives the hints in
// the sell form, so the form and the server can never disagree.
import {
  MODERATION,
  AWAITING_STATUSES,
  isPublicListing,
  // The two flags behind the «hide every visitor's listing» switch: who the row
  // belongs to, and whether the sweep has taken it off the storefront.
  isOwnerListing,
  isAdminHidden,
  screenListing,
  normalizeBlockValue,
  blockMatches,
  BLOCK_TYPES,
} from './src/lib/listingValidation.js'
// «Chrome · Windows · комп’ютер» — the readable name of a browser, built from
// the User-Agent. The panel shows the same words, so both sides agree.
import { describeUserAgent } from './src/lib/deviceInfo.js'
// Promotion plans and placements — the dialog, the account page and the routes
// below all read the same numbers from here.
import {
  planById,
  placementById,
  promotionEnd,
  liveStatus,
  normalizePromotionSettings,
  tierSettings,
  topupBonusFor,
  PROMOTION_SETTINGS_ID,
} from './src/lib/promotions.js'
// The fields a paid placement stamps on a listing — one shape for every route
// that sells VIP or ТОП (see the note in the module).
import { placementFields } from './src/lib/listingTiers.js'
// Wallet rules — the minimum top-up, the bonus of a running promotion and the
// arithmetic behind both. The form, the banner and the routes below read the
// same module, so the credited amount can never be forged by the interface.
import {
  MIN_TOPUP,
  MAX_TOPUP,
  methodById,
  normalizeAmount,
  promotionLive,
  walletTotals,
} from './src/lib/wallet.js'
// Payment rules — which way a purchase is paid (the balance first, the card
// only when the balance is short) and the words every payment state is named
// with. The checkout, the promotion sheet and the routes below read the same
// module, so the interface can never promise a payment the server refuses.
import {
  PAYMENT_KINDS,
  PAYMENT_STATUSES,
  choosePaymentMethod,
  shortfallFor,
  isOpenPayment,
} from './src/lib/payments.js'
// Selling a package of publications or one paid placement — the engine behind
// the public «Тарифи та просування» page and the panel's purchase log.
import {
  registerTariffRoutes,
  applyPaidTariffPurchase,
  rejectTariffPurchase,
  activateOrder,
  rejectOrder,
  sweepSubscriptions,
} from './server-tariff-routes.js'
// The Telegram bot: the owner's phone as the second door of the panel. The
// queue rows are written by the tariff engine; this module is what sends them.
import {
  notifyNewUser,
  enqueueNotification,
  registerTelegramRoutes,
  startTelegramWorker,
  telegramStatus,
} from './server-telegram.js'
// The front page's own API: ONE aggregate answer for the home page (banner,
// blocks, category tiles with their counters, the newest and the paid rows, the
// live ad banners, the shops) plus the owner's control routes for the same
// page — which blocks show, in what order, how big, and which banner is live in
// which paid place. The rules themselves live in src/lib/homeFeed.js.
import { registerHomeRoutes } from './server-home.js'
// The MEASURED size of an advertising place: one uploaded picture, three
// screens. A place may be narrowed by the owner but never widened past the
// column the page reserves, so every write to `adSlots` is validated here with
// the same arithmetic the panel and the page use (src/lib/bannerSize.js) —
// a typo in a size field must not be able to cover the goods on the site.
import { AD_SLOTS_COLLECTION } from './src/data/adSlots.js'
import { SLOT_TEMPLATES } from './src/lib/adSlotRegistry.js'
import { normalizeSlotSizeFields } from './src/lib/bannerSize.js'
// The advertising price list (РЕКЛАМА › Ціни та тарифи): the prices of the six
// paid services, edited in the panel and read by every checkout. Its own store
// in db.json, its own routes — it never touches an order, a receipt or a paid
// placement that already exists.
import { registerPromotionPricingRoutes, loadPromotionPricing } from './server-promo-pricing.js'
// The advertising campaigns (РЕКЛАМА › Акції та знижки): a discount on ONE of the
// six services, over a window the owner sets in Kyiv time. `quoteAdPrice()` turns
// the price list's price into the price of this moment — the same function the
// panel previews with — and `recordAdPriceSnapshot()` keeps what was charged with
// the order it was charged for.
import {
  adSnapshotFor,
  quoteAdPrice,
  recordAdPriceSnapshot,
  registerAdPromotionRoutes,
} from './server-ad-promotions.js'
// Тов-баннер (РЕКЛАМА › Тов-баннер): the one paid strip on a listing page. Its
// own collection, its own routes, and one public answer — the banner that is
// inside its paid term right now, or nothing at all. The VIP/ТОП rules, the
// prices and the payments are not involved.
import { registerProductBannerRoutes } from './server-product-banner.js'
// Buying that strip (РЕКЛАМА › Замовлення реклами): a guest without an account or
// a registered buyer orders it, the price comes from the price list and a running
// campaign, and the banner itself is written ONLY when the owner confirms the
// money. One more collection, no second payment system, no second Telegram queue.
import { registerBannerOrderRoutes } from './server-product-banner-orders.js'
// «Моя реклама» in the account: every advertising order of the signed-in visitor
// — тов-баннер, VIP, ТОП, підняття, виділення, банери на сайті — reduced to one
// list from the rows the site already writes. Read-only: it creates no order, no
// payment and no second collection (see server-my-ads.js).
import { registerMyAdsRoutes } from './server-my-ads.js'
// РЕКЛАМА › Оплати та квитанції: one screen over every advertising payment —
// the card transfers of VIP/ТОП/підняття/виділення/банерів and the Тов-баннер
// orders — with the slip, the search, the filters and the two decisions. It
// composes its rows from the collections above (src/lib/adsPayments.js) and
// performs a decision through the engine that owns the purchase, so there is no
// second payment system and no duplicated order (see server-ads-payments.js).
import { registerAdsPaymentRoutes } from './server-ads-payments.js'
// РЕКЛАМА › Статистика реклами: the numbers behind the six services — revenue,
// paid orders, live and finished placements, waiting-for-money orders, the
// discount given away and the campaigns actually used. Read-only: it composes
// its answer from the very rows the modules above write (src/lib/adStats.js),
// stores nothing and invents no figure (see server-ads-stats.js).
import { registerAdsStatsRoutes } from './server-ads-stats.js'
// «Банерна реклама» › Місця розміщення — the catalog half of the advertising
// inventory: every real category and sub-category of db.json (from
// `homeCategories` merged over the built-in taxonomy, cross-checked against
// `categories`), with its nesting, its address and whether a banner may stand
// there. Derived on every request and read-only, so connecting a category to
// advertising can never change the catalog itself.
import { registerBannerInventoryRoutes } from './server-banner-inventory.js'
// «Банерна реклама» › форма банера — the ONE place a banner is created, edited,
// published, paused, resumed, unpublished and served. It writes `adBanners` (the
// collection the storefront already reads), keeps every move in `bannerHistory`
// and answers a page with the banners that are live on it *right now*. The
// rules are shared with the panel through src/lib/bannerSchedule.js, so the pill
// in the panel and the strip on the page cannot disagree.
import { imageIsStored, registerBannerFormRoutes } from './server-banner-form.js'
// «Банерна реклама» › Налаштування оплати реклами — the requisites banner
// advertising is paid to: ONE row (recipient, bank, card, IBAN, instruction and
// the «прийом оплати» switch) and the journal of who changed it and when. The
// buyer's payment page reads the live row through the public half of this
// module; a closed switch answers with no card number at all. The tariff
// invoice's own `paymentSettings` and the top-up's `topupSettings` are NOT
// touched — banner advertising gets its own row.
import { registerBannerPaymentSettingsRoutes } from './server-banner-payment-settings.js'
// «Банерна реклама» › Місця розміщення — the ONE write door onto `adSlots`: a
// place's name, sentence, order, switches and seven size numbers, validated
// against the room its layout really reserves and journalled in `adSlotHistory`.
// The generic `/api/adSlots` collection keeps working for the screens that
// already use it; this route is what protects the invariants and keeps the
// record of who changed what.
import { registerAdSlotsRegistryRoutes } from './server-ad-slots-registry.js'
// «Банерна реклама» › стан розділу — ONE read-only answer for the section's head:
// whether payment is open, which files may be uploaded, where banners can stand
// and what is waiting for the owner. It writes nothing at all; the money is
// written by server-banner-payment-settings.js and the banners by
// server-banner-form.js, so this module can never become a second system of record.
import { registerBannerAdSettingsRoutes } from './server-banner-ad-settings.js'
// The PUBLIC half of «Банерна реклама» — one answer to one question: which
// banner may a visitor see, in which place, on the page he opened. The rules
// behind it live in src/lib/bannerVisibility.js (status, paid window, payment,
// the page the banner was sold for, the place's own record), so the page and the
// checks ask the same server the same question. It writes nothing and adds no
// collection: `adBanners` and `adSlots` stay the only records.
import { registerPublicBannerRoutes } from './server-public-banners.js'
// «Банерна реклама» › автоматичне керування строками (частина 7.4) — the clock
// that runs without anyone opening the panel: at the start moment a published,
// paid banner is activated, at the end moment it is finished and kept, and a
// window that passed during a restart is caught up at boot. It owns no rule —
// the derivation and the plan live in src/lib/bannerLifecycle.js, the same module
// the card and the checks read. It writes only `adBanners` (the `lifecycle`
// block), `bannerHistory` (signed «Автоматика») and two small bookkeeping rows.
import { createBannerLifecycleRunner, registerBannerLifecycleRoutes } from './server-banner-lifecycle.js'
// The price of ONE purchase of a paid row — VIP or ТОП, for a given length, read
// from that price list. The sheet in the browser and the routes below price a
// purchase through this one function, so what a seller is quoted and what the
// server charges are the same number.
import { tierQuote } from './src/lib/tierPricing.js'
// The publication allowance: two listings free, then a package. Checked on the
// server, in the same write as the listing itself — see server-listing-quota.js.
import {
  reservePublication,
  releasePublication,
  recordPublication,
  noteListingRemoved,
} from './server-listing-quota.js'
// Ukrainian phone numbers — the same formatter the forms use, so a number is
// stored in exactly one shape: «+380 67 123 45 67».
import { formatUaPhone, isValidUaPhone, uaPhoneDigits } from './src/lib/format.js'
// ONE set of rules for a receipt file, whichever purchase it belongs to: the
// formats, the size, the type read from the bytes, and the sentence a buyer sees
// when the file is refused. The service-payment upload below uses them too.
import {
  RECEIPT_FORMAT_MESSAGE,
  RECEIPT_MAX_BYTES,
  receiptTypeForName,
  receiptUploadErrorMessage,
  removeReceiptFile,
  verifyReceiptFile,
} from './server-receipts.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DB_PATH = join(__dirname, 'db.json')
const CONFIG_PATH = join(__dirname, 'admin.config.json')
const DIST = join(__dirname, 'dist')
const PORT = process.env.PORT || 3001

const config = existsSync(CONFIG_PATH) ? JSON.parse(readFileSync(CONFIG_PATH, 'utf8')) : {}
const ADMIN_PASSWORD = config.password || ''
// What an admin panel manages, and how to render each field. Read by the `admin`
// block when it is attached; harmless and empty when it is not.
const RESOURCES = config.resources || {}
// Collections holding private records (orders, bookings, messages...): reading
// them requires the admin token. List them in admin.config.json.
const PRIVATE = new Set(config.privateCollections || [])
// Collections a visitor may POST to without a token (contact forms, orders...).
const PUBLIC_POST = new Set(config.publicPostCollections || [])

const readDb = () => (existsSync(DB_PATH) ? JSON.parse(readFileSync(DB_PATH, 'utf8')) : {})

// Atomic write: a crash mid-write must not truncate db.json.
function writeDb(db) {
  const tmp = `${DB_PATH}.tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_PATH)
}

// ===========================================================================
// SECURITY CORE
//
// Everything that guards access lives here, above every route: the signing
// secret, session tokens, rate limiting, the CAPTCHA service, the admin
// password check and the security log. Routes below only call these helpers —
// no route ever compares a password or a token by itself.
// ===========================================================================

// Collections that belong to the security layer itself. They are NEVER exposed
// by the generic REST API below, not even to a logged-in admin: a session table
// or a CAPTCHA answer table is not content, and reading it would defeat it.
const INTERNAL_COLLECTIONS = new Set([
  'sessions',
  'captchaChallenges',
  'securityEvents',
  'security',
  // One account's browsing history is nobody else's business — not even the
  // owner's. It is read and written only through /api/me/history below, which
  // answers for the signed-in visitor alone.
  'viewHistory',
  // The anonymous visitor counter is a single object of hashed addresses, not a
  // list of records: it is written and read only through /api/visits/ping.
  'visits',
])

// A server-side secret signs every session token and every CAPTCHA answer. It is
// generated once, kept OUT of db.json (whose keys the generic API exposes as
// collections) and out of git, so a copy of the database is not enough to forge
// a session.
const SECRET_PATH = join(__dirname, '.session-secret')
function loadSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32) {
    return process.env.SESSION_SECRET
  }
  if (existsSync(SECRET_PATH)) {
    const saved = readFileSync(SECRET_PATH, 'utf8').trim()
    if (saved.length >= 32) return saved
  }
  const created = randomBytes(48).toString('hex')
  writeFileSync(SECRET_PATH, created, { mode: 0o600 })
  return created
}
const SECRET = loadSecret()

const sha256 = (value) => createHash('sha256').update(String(value)).digest('hex')
const hmac = (value) => createHmac('sha256', SECRET).update(String(value)).digest('base64url')

// A separate salt for the anonymous visitor counter: the same address hashed
// with the session secret would be comparable across features, and the counter
// only ever needs to recognise a repeat visitor within one day.
const VISIT_SALT = sha256(`visits:${SECRET}`)

// --- Session tokens --------------------------------------------------------
//
// A token is `<random>.<signature>`. The signature is checked BEFORE any
// database lookup, so a forged or truncated token costs nothing. Only the
// SHA-256 of the token is stored: a leaked db.json cannot be replayed as a live
// session, and a session can be revoked server-side at any moment.

function issueToken() {
  const raw = randomBytes(32).toString('base64url')
  return `${raw}.${hmac(raw)}`
}

function tokenIsSigned(token) {
  const value = String(token || '')
  const dot = value.lastIndexOf('.')
  if (dot <= 0) return false
  const raw = value.slice(0, dot)
  const signature = value.slice(dot + 1)
  const expected = hmac(raw)
  if (signature.length !== expected.length) return false
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  } catch {
    return false
  }
}

const SESSION_TTL = {
  user: 30 * 24 * 60 * 60 * 1000, // a buyer stays signed in for a month
  admin: 8 * 60 * 60 * 1000, // the owner's panel: 8 hours at most
}
// The admin panel also logs itself out after a stretch of inactivity.
const ADMIN_IDLE_MS = 30 * 60 * 1000

const touchCache = new Map()

function createSession(db, { subjectId, subjectType, ip, userAgent }) {
  const token = issueToken()
  const now = Date.now()
  const session = {
    id: randomUUID(),
    tokenHash: sha256(token),
    subjectId: String(subjectId),
    subjectType,
    ip: String(ip || ''),
    userAgent: String(userAgent || '').slice(0, 200),
    issuedAt: new Date(now).toISOString(),
    lastSeenAt: new Date(now).toISOString(),
    expiresAt: new Date(now + (SESSION_TTL[subjectType] || SESSION_TTL.user)).toISOString(),
    revokedAt: null,
  }
  db.sessions = [...(db.sessions || []), session]
  return { token, session }
}

// The live session behind a token, or null. Expired, revoked, idle and
// wrong-type sessions are all simply "no session".
function findSession(db, token, subjectType) {
  if (!tokenIsSigned(token)) return null
  const hash = sha256(token)
  const session = (db.sessions || []).find((s) => s.tokenHash === hash)
  if (!session) return null
  if (subjectType && session.subjectType !== subjectType) return null
  if (session.revokedAt) return null
  const now = Date.now()
  if (new Date(session.expiresAt).getTime() <= now) return null
  if (session.subjectType === 'admin') {
    const idle = now - new Date(session.lastSeenAt || session.issuedAt).getTime()
    if (idle > ADMIN_IDLE_MS) return null
  }
  return session
}

// Remember that a session was used. Throttled to one write a minute per session
// so a busy page does not rewrite db.json on every request.
function touchSession(db, session) {
  const now = Date.now()
  const last = touchCache.get(session.id) || 0
  if (now - last < 60_000) return
  touchCache.set(session.id, now)
  const index = (db.sessions || []).findIndex((s) => s.id === session.id)
  if (index === -1) return
  db.sessions[index] = { ...db.sessions[index], lastSeenAt: new Date(now).toISOString() }
  writeDb(db)
}

function revokeSession(db, sessionId) {
  const index = (db.sessions || []).findIndex((s) => String(s.id) === String(sessionId))
  if (index === -1) return false
  db.sessions[index] = { ...db.sessions[index], revokedAt: new Date().toISOString() }
  return true
}

function revokeSessionsOf(db, subjectId, subjectType) {
  db.sessions = (db.sessions || []).map((s) =>
    String(s.subjectId) === String(subjectId) && (!subjectType || s.subjectType === subjectType)
      ? { ...s, revokedAt: s.revokedAt || new Date().toISOString() }
      : s
  )
}

// Drop sessions that can never be used again, so the table stays small.
function pruneSessions(db) {
  const now = Date.now()
  db.sessions = (db.sessions || []).filter((s) => {
    if (s.revokedAt) return false
    return new Date(s.expiresAt).getTime() > now
  })
}

// --- Presence --------------------------------------------------------------
//
// «Хто зараз на сайті». A signed-in visitor's browser sends a small heartbeat
// while the tab is open; the server stamps `lastSeenAt` (and the page they are
// on) on the ACCOUNT and, when the account owns a shop, on the SHOP too. The
// owner's panel then shows «На сайті» for anyone seen in the last two minutes.
//
// Nothing is stored per heartbeat beyond those two fields: the write is
// throttled per account, so a busy visitor does not rewrite db.json every few
// seconds, and a closed tab simply stops refreshing the stamp — after the
// window the person reads as offline, with the exact time they were last here.

const ONLINE_WINDOW_MS = 2 * 60 * 1000
const PRESENCE_WRITE_MS = 25 * 1000
const presenceCache = new Map()

// True when a row's lastSeenAt is inside the online window.
function isOnlineNow(row) {
  const last = row?.lastSeenAt ? new Date(row.lastSeenAt).getTime() : 0
  return Boolean(last) && Date.now() - last < ONLINE_WINDOW_MS
}

// Adds the derived `isOnline` flag to an account or shop row. Derived on every
// read, never stored: a stored flag would stay "online" forever after a crash.
const withPresence = (row) => (row ? { ...row, isOnline: isOnlineNow(row) } : row)

// Stamps the account (and its shop) as seen right now. Returns true when the
// database was actually written.
function stampPresence(db, { userId, path, device = null }) {
  const key = String(userId || '')
  if (!key) return false
  const now = Date.now()
  const last = presenceCache.get(key) || 0
  if (now - last < PRESENCE_WRITE_MS) return false
  presenceCache.set(key, now)

  const at = new Date(now).toISOString()
  const cleanPath = String(path || '').slice(0, 200)
  // The device travels with the heartbeat, so the panel always shows the
  // browser the person is actually using right now — not the one they signed
  // in from a month ago.
  const deviceFields = device && device.deviceKey ? device : {}

  const userIndex = (db.users || []).findIndex((u) => String(u.id) === key)
  if (userIndex !== -1) {
    db.users[userIndex] = {
      ...db.users[userIndex],
      lastSeenAt: at,
      lastSeenPath: cleanPath,
      ...deviceFields,
    }
  }
  const sellerIndex = (db.sellers || []).findIndex((s) => String(s.userId) === key)
  if (sellerIndex !== -1) {
    db.sellers[sellerIndex] = { ...db.sellers[sellerIndex], lastSeenAt: at, lastSeenPath: cleanPath }
  }
  return userIndex !== -1 || sellerIndex !== -1
}

// --- Rate limiting ---------------------------------------------------------
//
// A fixed-window counter per key, held in memory. It is deliberately simple:
// one process serves the site, and the point is to make guessing a password or
// hammering a form pointless, not to build a distributed limiter.

const buckets = new Map()

function rateLimit(key, limit, windowMs) {
  const now = Date.now()
  const entry = buckets.get(key)
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { allowed: true, retryAfter: 0 }
  }
  entry.count += 1
  if (entry.count > limit) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) }
  }
  return { allowed: true, retryAfter: 0 }
}

setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of buckets) if (entry.resetAt <= now) buckets.delete(key)
}, 60_000).unref()

const clientIp = (req) =>
  String(req.ip || req.socket?.remoteAddress || '').replace(/^::ffff:/, '') || 'unknown'

// --- Device identity -------------------------------------------------------
//
// The browser sends a random handle it created for itself (see
// src/lib/deviceId.js). Combined with its User-Agent that becomes a short
// one-way key: it names ONE browser installation, not everyone who happens to
// use Chrome. The owner sees the readable label («Chrome · Windows ·
// комп’ютер») and can close the site to that device.
//
// The key is a hash, so the raw handle never reaches db.json, and the label is
// derived from the User-Agent on the server — the browser cannot claim to be
// something it is not.

function deviceIdOf(req) {
  return String(req.headers['x-device-id'] || '').trim().slice(0, 64)
}

function deviceKeyOf(req) {
  const id = deviceIdOf(req)
  if (!id) return ''
  const agent = String(req.headers['user-agent'] || '')
  return createHash('sha256').update(`${id}|${agent}`).digest('hex').slice(0, 16)
}

// What the panel shows about the device behind this request.
function deviceOf(req) {
  const agent = String(req.headers['user-agent'] || '')
  return {
    deviceKey: deviceKeyOf(req),
    device: describeUserAgent(agent).label,
    userAgent: agent.slice(0, 200),
  }
}

// A limiter as middleware. `key` lets a route count by something other than the
// address — a login attempt is counted per account as well as per IP.
function limiter({ name, limit, windowMs, key }) {
  return (req, res, next) => {
    const id = key ? key(req) : clientIp(req)
    const result = rateLimit(`${name}:${id}`, limit, windowMs)
    if (!result.allowed) {
      res.set('Retry-After', String(result.retryAfter))
      logSecurityEvent({ type: 'rate_limited', ip: clientIp(req), detail: name })
      const minutes = Math.ceil(result.retryAfter / 60)
      return res.status(429).json({
        error: `Забагато спроб. Спробуйте ще раз через ${minutes} хв.`,
        retryAfter: result.retryAfter,
      })
    }
    next()
  }
}

// --- Security log ----------------------------------------------------------
//
// What happened, from where, to whom. The owner reads it in the panel; it is
// also the only way to notice a password-guessing campaign after the fact.

const SECURITY_EVENT_LIMIT = 500

function logSecurityEvent({ type, subjectId = '', ip = '', detail = '' }) {
  try {
    const db = readDb()
    const event = {
      id: randomUUID(),
      type,
      subjectId: String(subjectId || ''),
      ip: String(ip || ''),
      detail: String(detail || '').slice(0, 300),
      createdAt: new Date().toISOString(),
    }
    db.securityEvents = [event, ...(db.securityEvents || [])].slice(0, SECURITY_EVENT_LIMIT)
    writeDb(db)
  } catch {
    /* logging must never break the request it describes */
  }
}

// --- Blocklist -------------------------------------------------------------
//
// The owner's own list of people who may not use the site: an e-mail, a phone
// number, an IP address or one account. It is checked at every door — sign-in,
// registration, listing creation and every request of a signed-in visitor — so
// a block takes effect at once, not at the next login.
//
// A block is a row in db.json `blocks`. The matching rule lives in
// src/lib/listingValidation.js, so the panel and the server agree on what
// «the same phone number» means.

function activeBlocks(db) {
  return (db.blocks || []).filter((block) => block.active !== false)
}

// The first active block that applies to this person, or null.
function blockFor(db, subject) {
  return activeBlocks(db).find((block) => blockMatches(block, subject)) || null
}

// What the visitor reads when a block stops them. The reason is the owner's own
// wording, so it is safe to show and never reveals who else is blocked.
function blockRefusal(block) {
  const reason = String(block?.reason || '').trim()
  return reason
    ? `Доступ обмежено адміністратором: ${reason}`
    : 'Доступ до сайту обмежено адміністратором. Зверніться до підтримки.'
}

// Everything a block can be matched against, gathered from one account.
function subjectOfUser(user, ip, deviceKey = '') {
  return { userId: user?.id, email: user?.email, phone: user?.phone, ip, deviceKey }
}

// A block row as the panel stores it: the value is validated and kept in one
// comparable form, so «+38 (067) 214-55-08» and «0672145508» are one block.
function prepareBlock(input, previous = {}) {
  const type = String(input?.type ?? previous.type ?? 'email').trim()
  if (!BLOCK_TYPES.some((item) => item.value === type)) {
    return { error: 'Невідомий тип блокування' }
  }

  const rawValue = String(input?.value ?? previous.value ?? '').trim()
  if (!rawValue) return { error: 'Вкажіть, що саме блокувати' }

  // The blocklist is the owner's own tool, so it is deliberately lenient: a
  // spammer's disposable address is exactly what one wants to block. Only the
  // SHAPE is checked — enough to catch a typo, not enough to argue with the owner.
  if (type === 'email' && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(rawValue)) {
    return { error: 'Пошта має виглядати як name@example.com' }
  }
  if (type === 'phone' && normalizeBlockValue('phone', rawValue).replace(/\D/g, '').length < 9) {
    return { error: 'Номер телефону закороткий' }
  }
  if (type === 'ip' && !/^[0-9a-f:.]{3,45}$/i.test(rawValue)) {
    return { error: 'IP-адреса має виглядати як 203.0.113.10' }
  }
  if (type === 'device' && !/^[0-9a-f]{8,32}$/i.test(rawValue)) {
    return { error: 'Пристрій блокується кнопкою в картці покупця — ключ пристрою некоректний' }
  }

  return {
    block: {
      type,
      value: rawValue,
      normalizedValue: normalizeBlockValue(type, rawValue),
      // A readable name for the value when the value itself is a hash — a
      // blocked device reads as «Chrome · Windows · комп’ютер», not as a key.
      label: String(input?.label ?? previous.label ?? '').trim().slice(0, 120),
      reason: String(input?.reason ?? previous.reason ?? '').trim().slice(0, 200),
      note: String(input?.note ?? previous.note ?? '').trim().slice(0, 300),
      active: input?.active === undefined ? previous.active !== false : input.active !== false,
      userId: String(input?.userId ?? previous.userId ?? ''),
    },
  }
}

// --- Request body sanitising ----------------------------------------------
//
// Every JSON body is walked once before a route sees it: prototype-pollution
// keys and Mongo-style operators are dropped, control characters are stripped,
// inline <script> and javascript: URLs are neutralised, and absurdly long
// strings are cut. React escapes text on render, so this is defence in depth,
// not the only line.

function sanitizeValue(value, depth = 0) {
  if (depth > 8) return null
  if (typeof value === 'string') {
    return value
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replace(/<\s*\/?\s*script/gi, '')
      .replace(/javascript\s*:/gi, '')
      .slice(0, 20000)
  }
  if (Array.isArray(value)) return value.slice(0, 500).map((item) => sanitizeValue(item, depth + 1))
  if (value && typeof value === 'object') {
    const out = {}
    for (const [key, item] of Object.entries(value)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
      if (key.startsWith('$') || key.includes('.')) continue
      out[key] = sanitizeValue(item, depth + 1)
    }
    return out
  }
  return value
}

// --- CAPTCHA ---------------------------------------------------------------
//
// Self-hosted on purpose: no third-party script, no API key, no visitor data
// leaving the site. The server issues a short-lived checkbox challenge, keeps
// only a salted hash of the answer, and burns it on first use — so a challenge
// cannot be replayed and the answer cannot be read out of the database.

const CAPTCHA_TTL_MS = 5 * 60 * 1000
const CAPTCHA_MAX = 400

function pruneCaptchas(db) {
  const now = Date.now()
  db.captchaChallenges = (db.captchaChallenges || [])
    .filter((c) => !c.consumed && new Date(c.expiresAt).getTime() > now)
    .slice(-CAPTCHA_MAX)
}

function issueCaptcha(db, ip) {
  const answer = '1'
  const id = randomUUID()
  const now = Date.now()
  const challenge = {
    id,
    question: 'Я не робот',
    answerHash: sha256(`${id}:${answer}:${SECRET}`),
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + CAPTCHA_TTL_MS).toISOString(),
    consumed: false,
    ip: String(ip || ''),
  }
  pruneCaptchas(db)
  db.captchaChallenges = [...(db.captchaChallenges || []), challenge]
  return challenge
}

// Check and burn a challenge. Returns { ok } or { ok: false, error } with a
// message meant for the visitor.
function consumeCaptcha(db, { captchaId, captchaAnswer, ip }) {
  const id = String(captchaId || '').trim()
  const answer = String(captchaAnswer ?? '').trim()
  if (!id || !answer) return { ok: false, error: 'Підтвердіть, що ви не робот' }

  const rows = db.captchaChallenges || []
  const index = rows.findIndex((c) => c.id === id)
  if (index === -1) return { ok: false, error: 'Перевірку не знайдено. Оновіть завдання.' }

  const challenge = rows[index]
  if (challenge.consumed) return { ok: false, error: 'Завдання вже використане. Оновіть його.' }
  if (new Date(challenge.expiresAt).getTime() <= Date.now()) {
    return { ok: false, error: 'Час на перевірку минув. Оновіть завдання.' }
  }

  const expected = sha256(`${id}:${answer}:${SECRET}`)
  const matches =
    expected.length === challenge.answerHash.length &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(challenge.answerHash))
  if (!matches) return { ok: false, error: 'Невірна відповідь. Спробуйте ще раз.' }

  rows[index] = {
    ...challenge,
    consumed: true,
    consumedAt: new Date().toISOString(),
    consumedIp: String(ip || ''),
  }
  db.captchaChallenges = rows
  return { ok: true }
}

// --- Admin password --------------------------------------------------------
//
// The password in admin.config.json is the seed. Once the owner changes it in
// the panel, only a bcrypt hash is kept — in admin.credentials.json, which is
// never served and never committed. The config value stays as a fallback so an
// existing project keeps working.

const ADMIN_CREDENTIALS_PATH = join(__dirname, 'admin.credentials.json')

function storedAdminHash() {
  try {
    if (!existsSync(ADMIN_CREDENTIALS_PATH)) return null
    const saved = JSON.parse(readFileSync(ADMIN_CREDENTIALS_PATH, 'utf8'))
    return typeof saved?.passwordHash === 'string' ? saved.passwordHash : null
  } catch {
    return null
  }
}

async function verifyAdminPassword(password) {
  const hash = storedAdminHash()
  if (hash) return bcrypt.compare(String(password || ''), hash)
  if (!ADMIN_PASSWORD) return false
  // Constant-time compare of equal-length digests: the plaintext never reaches
  // a comparison that could leak its length or prefix.
  return timingSafeEqual(Buffer.from(sha256(password)), Buffer.from(sha256(ADMIN_PASSWORD)))
}

async function saveAdminPassword(password) {
  const hash = await bcrypt.hash(String(password), 12)
  writeFileSync(ADMIN_CREDENTIALS_PATH, JSON.stringify({ passwordHash: hash, updatedAt: new Date().toISOString() }, null, 2), {
    mode: 0o600,
  })
}

// --- Account lockout -------------------------------------------------------
//
// Five wrong passwords lock the account for a quarter of an hour. The counter
// lives on the account row, so it survives a restart and cannot be reset by
// simply dropping the connection.

const MAX_FAILED_LOGINS = 5
const LOCKOUT_MS = 15 * 60 * 1000

function lockoutRemaining(account) {
  if (!account?.lockedUntil) return 0
  const remaining = new Date(account.lockedUntil).getTime() - Date.now()
  return remaining > 0 ? remaining : 0
}

function registerFailedLogin(account) {
  const attempts = (Number(account.failedLoginAttempts) || 0) + 1
  const locked = attempts >= MAX_FAILED_LOGINS
  return {
    ...account,
    failedLoginAttempts: locked ? 0 : attempts,
    lockedUntil: locked ? new Date(Date.now() + LOCKOUT_MS).toISOString() : account.lockedUntil || null,
    locked: locked,
  }
}

const clearFailedLogins = (account) => ({
  ...account,
  failedLoginAttempts: 0,
  lockedUntil: null,
})

const lockoutMessage = (ms) =>
  `Забагато невдалих спроб. Акаунт тимчасово заблоковано на ${Math.ceil(ms / 60000)} хв.`

// --- Password hashing ------------------------------------------------------
//
// New passwords are bcrypt. Accounts created before this change carry a scrypt
// hash + salt; they keep working and are upgraded to bcrypt on their next
// successful sign-in, so nobody has to reset anything.

const BCRYPT_ROUNDS = 10

const hashPassword = (password) => bcrypt.hash(String(password), BCRYPT_ROUNDS)

async function verifyPassword(password, account) {
  if (account?.passwordBcrypt) {
    return bcrypt.compare(String(password || ''), account.passwordBcrypt)
  }
  if (account?.passwordHash && account?.passwordSalt) {
    const attempt = Buffer.from(scryptSync(String(password), account.passwordSalt, 64).toString('hex'), 'hex')
    const stored = Buffer.from(account.passwordHash, 'hex')
    if (attempt.length !== stored.length) return false
    return timingSafeEqual(attempt, stored)
  }
  return false
}

// A weak password is the most common way in. Six characters is the floor the
// forms already enforce; the server refuses anything shorter regardless.
const passwordProblem = (password) => {
  const value = String(password || '')
  if (value.length < 6) return 'Пароль має містити щонайменше 6 символів'
  if (value.length > 200) return 'Пароль задовгий'
  return null
}


// Ensure upload directory exists
const UPLOADS_DIR = join(__dirname, 'public', 'uploads')
if (!existsSync(UPLOADS_DIR)) mkdirSync(UPLOADS_DIR, { recursive: true })

// Multer config — save uploaded files to public/uploads/
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = extname(file.originalname).toLowerCase()
    cb(null, `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`)
  },
})
// One generic upload endpoint backs the "Фото та відео" field of EVERY resource
// the admin panel manages (boxes, pallets, ...), so no per-collection config is
// needed. Files land in public/uploads and are served from /uploads below.
const upload = multer({
  storage,
  // Videos are first-class uploads (boxes & pallets), and phone clips easily
  // exceed 50 MB — so allow up to 250 MB. diskStorage streams to disk, so a
  // large cap does not exhaust memory. A single request carries ONE file
  // (upload.single below): the admin panel uploads one file per request.
  limits: { fileSize: 250 * 1024 * 1024 }, // 250 MB
  fileFilter: (_req, file, cb) => {
    // Photos + video — kept in sync with the admin field accept="image/*,video/*"
    // and the video-preview regex in src/features/admin/fields.jsx.
    const allowed = /\.(jpg|jpeg|png|gif|webp|mp4|mov|avi|webm)$/i
    cb(null, allowed.test(extname(file.originalname)))
  },
})

const app = express()
// Behind the preview/production proxy the real visitor address is the first
// X-Forwarded-For hop — without this every request would look like it came from
// the proxy and one rate limit would apply to the whole world.
app.set('trust proxy', 1)
app.disable('x-powered-by')

// --- Hardened response headers --------------------------------------------
//
// One policy for the whole site. The CSP allows exactly what the shop needs:
// its own bundle, Google Fonts, its own uploads, and inline style attributes
// (React sets them for image placeholders). No third-party script can run, so
// an injected snippet has nowhere to execute.
const IS_DEV = process.env.NODE_ENV !== 'production' && !existsSync(DIST)

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  `connect-src 'self'${IS_DEV ? ' ws: wss:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // The site may be framed only by itself and by the preview host that shows it
  // to the owner — never by an arbitrary third-party page.
  "frame-ancestors 'self' https://*.fbo.site https://*.ai.fbo.site",
].join('; ')

// `upgrade-insecure-requests` is added ONLY when the page itself arrived over a
// secure connection. Sent over plain HTTP it would upgrade every subresource
// (the JS bundle, the stylesheet, the photos) to https://, where nothing is
// listening — the browser would then render an empty page with no script error.
const isSecureRequest = (req) =>
  Boolean(req.secure) || String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https'

app.use((req, res, next) => {
  res.set(
    'Content-Security-Policy',
    isSecureRequest(req)
      ? `${CONTENT_SECURITY_POLICY}; upgrade-insecure-requests`
      : CONTENT_SECURITY_POLICY
  )
  res.set('X-Content-Type-Options', 'nosniff')
  res.set('X-Frame-Options', 'SAMEORIGIN')
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()')
  res.set('Cross-Origin-Opener-Policy', 'same-origin')
  res.set('X-DNS-Prefetch-Control', 'off')
  // Only meaningful over HTTPS; ignored on plain HTTP, so it is safe to always
  // send and it protects the first visit after the certificate is in place.
  res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  next()
})

// A JSON body is capped well below the upload limit: photos and videos travel
// through /api/upload (multipart, streamed to disk), never inside JSON.
app.use(express.json({ limit: '1mb' }))

// Every parsed body is sanitised once, before any route reads it.
app.use((req, _res, next) => {
  if (req.body && typeof req.body === 'object') req.body = sanitizeValue(req.body)
  next()
})

// A blunt ceiling on API traffic per address. Individual routes add their own,
// much tighter limits on top of this.
app.use('/api', limiter({ name: 'api', limit: 900, windowMs: 5 * 60 * 1000 }))

// Serve uploaded files statically
app.use('/uploads', express.static(UPLOADS_DIR))

// File upload endpoint — requires admin token. MUST be registered before the
// generic `/api/:collection` routes below: a single-segment path like
// `/api/upload` would otherwise be captured by `POST /api/:collection` (which
// would treat "upload" as a collection name and silently drop the file).
app.post('/api/upload', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message })
    if (!req.file) return res.status(400).json({ error: 'No file provided' })
    res.json({ url: `/uploads/${req.file.filename}`, filename: req.file.filename })
  })
})

// ── THE BANNER CREATIVE'S OWN DOOR ─────────────────────────────────────────
//
// «Банерна реклама» → «Додати банер» → «Зображення банера» uploads the ONE
// picture an advertisement is. The generic `/api/upload` above cannot police it:
// it accepts up to 250 MB and videos, because the shop's product photos and
// phone clips need that room. A banner is a JPG, PNG, WEBP (or GIF, which the
// owner's settings row already allows) of at most the form's own limit — and it
// is the picture a visitor will see, so it gets its own door with its own rules.
//
// WHAT IS CHECKED HERE, IN THIS ORDER
//
//   1. who is asking      an admin token, or nothing happens at all;
//   2. the size           the limit from `bannerFormSettings` (8 MB by default),
//                         enforced by multer itself, so an oversized file never
//                         finishes landing on the disk;
//   3. the extension      refused before a byte is written, with the sentence
//                         that lists what IS allowed;
//   4. THE BYTES          what the file really is, read from its first bytes —
//                         the browser's claim is not evidence (detectBannerImageMime);
//   5. name vs content    a PNG renamed to `.jpg` is refused, not stored under a
//                         type it is not;
//   6. the picture's size read from the frame header, so the banner stores the
//                         pixels the advertiser really sent (imageSizeOfBuffer).
//
// A REFUSED FILE IS DELETED. Nothing unusable is left in `public/uploads`, so the
// folder stays a catalogue of pictures the site can actually draw — and no row in
// `adBanners` can ever point at a file that was not one.
//
// ONE picture, every screen: there is no second upload for a phone anywhere, and
// this route says so by existing only once per banner (limits.files = 1).
const readHeadBytes = (path, bytes) => {
  const handle = openSync(path, 'r')
  try {
    const buffer = Buffer.alloc(bytes)
    const read = readSync(handle, buffer, 0, bytes, 0)
    return buffer.subarray(0, read)
  } finally {
    closeSync(handle)
  }
}

/** Delete a file this request wrote. Never throws: a missing file is not an error. */
const dropUploadedFile = (file) => {
  const path = String(file?.path || '')
  if (!path) return
  try {
    unlinkSync(path)
  } catch {
    /* already gone — nothing to do */
  }
}

app.post(
  '/api/banner-form/image',
  limiter({ name: 'banner-image', limit: 80, windowMs: 15 * 60 * 1000 }),
  (req, res) => {
    if (!isAuthed(req)) return res.status(401).json({ error: 'Потрібен вхід адміністратора.' })

    // The owner's own numbers, read per request: a change in the form's settings
    // takes effect on the very next upload, with no restart and no second copy.
    const rules = bannerImageRules(readDb().bannerFormSettings)

    const door = multer({
      storage,
      limits: { fileSize: rules.maxBytes, files: 1 },
      fileFilter: (_request, file, cb) => {
        const type = mimeOfImageName(file.originalname)
        if (!type || !rules.allowedMimeTypes.includes(type)) return cb(new Error(rules.formatMessage))
        cb(null, true)
      },
    })

    door.single('file')(req, res, (error) => {
      if (error) return res.status(400).json({ error: bannerImageUploadError(error, rules) })
      if (!req.file) return res.status(400).json({ error: 'Файл зображення не отримано.' })

      let head = Buffer.alloc(0)
      let size = 0
      try {
        size = statSync(req.file.path).size
        head = readHeadBytes(req.file.path, IMAGE_HEAD_BYTES)
      } catch {
        dropUploadedFile(req.file)
        return res.status(400).json({ error: 'Файл не зберігся — спробуйте ще раз.' })
      }

      const verdict = checkBannerImageUpload(
        { originalName: req.file.originalname, filename: req.file.filename, size, head },
        rules
      )
      if (!verdict.ok) {
        dropUploadedFile(req.file)
        return res.status(400).json({ error: verdict.error })
      }

      res.status(201).json({
        url: `/uploads/${req.file.filename}`,
        filename: req.file.filename,
        // The name the advertiser's file really had, cleaned for display — what
        // the field prints back to them, never what decides where it is stored.
        originalName: verdict.name,
        mimeType: verdict.mimeType,
        size: verdict.size,
        width: verdict.width,
        height: verdict.height,
        limits: {
          maxFileSizeMb: rules.maxFileSizeMb,
          formatsLabel: rules.formatsLabel,
          minImageWidth: rules.minImageWidth,
        },
      })
    })
  }
)

const bearerToken = (req) => {
  const header = req.headers.authorization || ''
  return header.startsWith('Bearer ') ? header.slice(7).trim() : ''
}

// The live admin session behind the request, or null. Every admin route goes
// through this: the token must be signed, unexpired, unrevoked and used within
// the idle window.
function adminSession(req) {
  const token = bearerToken(req)
  if (!token) return null
  const db = readDb()
  const session = findSession(db, token, 'admin')
  if (!session) return null
  touchSession(db, session)
  return session
}

const isAuthed = (req) => Boolean(adminSession(req))

// --- CAPTCHA endpoints -----------------------------------------------------

// A fresh challenge. Public by design — the visitor has no session yet — but
// rate limited so the table cannot be flooded.
app.get(
  '/api/captcha',
  limiter({ name: 'captcha', limit: 60, windowMs: 15 * 60 * 1000 }),
  (req, res) => {
    const db = readDb()
    const challenge = issueCaptcha(db, clientIp(req))
    writeDb(db)
    res.set('Cache-Control', 'no-store')
    res.json({
      id: challenge.id,
      question: challenge.question,
      expiresAt: challenge.expiresAt,
    })
  }
)

// --- Admin sign-in ---------------------------------------------------------

// Failed admin sign-ins are counted per address AND globally: five wrong
// passwords from anywhere pause the door for a quarter of an hour, so a
// distributed guess is no faster than a single one.
let adminLock = { attempts: 0, until: 0 }

app.post(
  '/api/admin/login',
  limiter({ name: 'admin-login', limit: 10, windowMs: 15 * 60 * 1000 }),
  async (req, res) => {
    const ip = clientIp(req)
    if (adminLock.until > Date.now()) {
      const minutes = Math.ceil((adminLock.until - Date.now()) / 60000)
      return res.status(429).json({
        error: `Вхід тимчасово заблоковано через невдалі спроби. Спробуйте через ${minutes} хв.`,
        retryAfter: Math.ceil((adminLock.until - Date.now()) / 1000),
      })
    }

    const db = readDb()
    const captcha = consumeCaptcha(db, {
      captchaId: req.body?.captchaId,
      captchaAnswer: req.body?.captchaAnswer,
      ip,
    })
    if (!captcha.ok) {
      writeDb(db)
      logSecurityEvent({ type: 'captcha_failed', ip, detail: 'admin login' })
      return res.status(400).json({ error: captcha.error, captchaRequired: true })
    }

    const password = String(req.body?.password || '')

    // Two ways in, both verified HERE — never in the browser:
    //   1. the owner's panel password from admin.config.json (or the one saved
    //      in admin.credentials.json after a change);
    //   2. an account the owner promoted to administrator, signing in with its
    //      own e-mail/login and password. The role is read from the database on
    //      every attempt, so revoking it closes this door immediately.
    const identifier = String(req.body?.email || req.body?.login || '').trim()
    let adminAccount = null
    if (identifier) {
      const candidate = findUserByEmail(db, identifier) || findUserByLogin(db, identifier)
      if (candidate && String(candidate.role || '') === 'admin' && !candidate.blocked) {
        if (lockoutRemaining(candidate) > 0) {
          writeDb(db)
          return res.status(429).json({
            error: lockoutMessage(lockoutRemaining(candidate)),
            retryAfter: Math.ceil(lockoutRemaining(candidate) / 1000),
          })
        }
        if (await verifyPassword(password, candidate)) adminAccount = candidate
      }
    }

    const valid = Boolean(adminAccount) || (await verifyAdminPassword(password))
    if (!valid) {
      writeDb(db)
      adminLock.attempts += 1
      if (adminLock.attempts >= MAX_FAILED_LOGINS) {
        adminLock = { attempts: 0, until: Date.now() + LOCKOUT_MS }
      }
      logSecurityEvent({ type: 'login_failed', ip, detail: 'admin' })
      return res.status(401).json({ error: 'Невірний пароль', captchaRequired: true })
    }

    adminLock = { attempts: 0, until: 0 }
    pruneSessions(db)
    // An administrator account signs in as itself, so the panel can show who is
    // inside and the security journal names a person, not just "admin".
    const subjectId = adminAccount ? adminAccount.id : 'admin'
    if (adminAccount) {
      const index = (db.users || []).findIndex((u) => String(u.id) === String(adminAccount.id))
      if (index !== -1) {
        db.users[index] = {
          ...clearFailedLogins(db.users[index]),
          lastLoginAt: new Date().toISOString(),
          lastSeenAt: new Date().toISOString(),
          ...deviceOf(req),
          lastIp: ip,
        }
      }
    }
    const { token, session } = createSession(db, {
      subjectId,
      subjectType: 'admin',
      ip,
      userAgent: req.headers['user-agent'],
    })
    writeDb(db)
    logSecurityEvent({
      type: 'admin_login',
      subjectId,
      ip,
      detail: adminAccount ? `успішний вхід адміністратора ${adminAccount.email}` : 'успішний вхід',
    })
    res.json({
      token,
      expiresAt: session.expiresAt,
      idleTimeoutMs: ADMIN_IDLE_MS,
      admin: adminAccount ? { id: adminAccount.id, name: adminAccount.name, email: adminAccount.email } : null,
    })
  }
)

// The owner changes the panel password. The current one is required, and every
// other admin session is revoked — a password change must end access for anyone
// who already had it.
app.post('/api/admin/password', async (req, res) => {
  const session = adminSession(req)
  if (!session) return res.status(401).json({ error: 'Unauthorized' })

  const currentPassword = String(req.body?.currentPassword || '')
  const newPassword = String(req.body?.newPassword || '')
  const problem = passwordProblem(newPassword)
  if (problem) return res.status(400).json({ error: problem })
  if (!(await verifyAdminPassword(currentPassword))) {
    logSecurityEvent({ type: 'password_changed', subjectId: 'admin', ip: clientIp(req), detail: 'невірний поточний пароль' })
    return res.status(400).json({ error: 'Поточний пароль вказано невірно' })
  }

  await saveAdminPassword(newPassword)
  const db = readDb()
  revokeSessionsOf(db, 'admin', 'admin')
  // The session that made the change stays alive, so the owner is not thrown
  // out of the panel they are standing in.
  const index = (db.sessions || []).findIndex((s) => s.id === session.id)
  if (index !== -1) db.sessions[index] = { ...db.sessions[index], revokedAt: null }
  writeDb(db)
  logSecurityEvent({ type: 'password_changed', subjectId: 'admin', ip: clientIp(req), detail: 'пароль адмінки змінено' })
  res.json({ ok: true })
})

// --- Admin security screen -------------------------------------------------

// Who is signed in to the panel right now.
app.get('/api/admin/security/sessions', (req, res) => {
  const session = adminSession(req)
  if (!session) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const rows = (db.sessions || [])
    .filter((s) => s.subjectType === 'admin' && !s.revokedAt && new Date(s.expiresAt).getTime() > Date.now())
    .map((s) => ({
      id: s.id,
      ip: s.ip,
      userAgent: s.userAgent,
      issuedAt: s.issuedAt,
      lastSeenAt: s.lastSeenAt,
      expiresAt: s.expiresAt,
      current: s.id === session.id,
    }))
  res.json(rows)
})

app.post('/api/admin/security/sessions/:id/revoke', (req, res) => {
  const session = adminSession(req)
  if (!session) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const target = (db.sessions || []).find((s) => String(s.id) === String(req.params.id))
  if (!target || target.subjectType !== 'admin') return res.status(404).json({ error: 'Not found' })
  revokeSession(db, target.id)
  writeDb(db)
  logSecurityEvent({ type: 'session_revoked', subjectId: 'admin', ip: clientIp(req), detail: target.ip })
  res.json({ ok: true })
})

// The log itself, newest first.
app.get('/api/admin/security/events', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  res.json((db.securityEvents || []).slice(0, 200))
})

// A plain-language overview of what actually protects the site right now.
//
// Every status below is COMPUTED from the live server configuration and the
// real rows in db.json — nothing is hardcoded "active", so the owner can never
// be told they are protected when they are not. Read-only: this route changes
// nothing, it only reports.
app.get('/api/admin/security/overview', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })

  const db = readDb()
  const now = Date.now()
  const dayAgo = now - 24 * 60 * 60 * 1000

  // Ukrainian plural for the counts written into the sentences below.
  const plural = (n, one, few, many) => {
    const mod10 = n % 10
    const mod100 = n % 100
    if (mod10 === 1 && mod100 !== 11) return one
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
    return many
  }

  const events = db.securityEvents || []
  const failed24h = events.filter(
    (e) => (e.type === 'login_failed' || e.type === 'captcha_failed') && new Date(e.createdAt).getTime() > dayAgo
  ).length
  const blocked24h = events.filter(
    (e) => e.type === 'rate_limited' && new Date(e.createdAt).getTime() > dayAgo
  ).length

  const adminSessions = (db.sessions || []).filter(
    (s) => s.subjectType === 'admin' && !s.revokedAt && new Date(s.expiresAt).getTime() > now
  ).length

  const pendingSellers = (db.sellers || []).filter((s) => s.status === 'pending').length
  const pendingProducts = PRODUCT_COLLECTIONS.reduce(
    (sum, collection) => sum + (db[collection] || []).filter((p) => p.moderationStatus === 'pending').length,
    0
  )

  const passwordChanged = Boolean(storedAdminHash())
  const hashedAccounts = (db.users || []).filter((u) => u.passwordBcrypt || u.passwordHash).length
  const plainAccounts = (db.users || []).filter((u) => u.password && !u.passwordBcrypt && !u.passwordHash).length

  const cards = [
    {
      id: 'captcha',
      category: 'Вхід і реєстрація',
      title: 'Перевірка «я не робот»',
      summary: 'Перед входом і реєстрацією покупець позначає прапорець — бот не може увійти.',
      status: 'active',
      detail:
        'Перевірка генерується нашим сервером: жодних сторонніх скриптів і передачі даних назовні. Відповідь зберігається лише як хеш і згорає після першого використання, тому її не можна використати вдруге.',
      linkTo: '/admin/security',
    },
    {
      id: 'passwords',
      category: 'Дані',
      title: 'Паролі зберігаються зашифрованими',
      summary: 'Паролі покупців і ваш пароль лежать у базі лише як незворотний хеш — прочитати їх неможливо.',
      status: hashedAccounts > 0 || plainAccounts === 0 ? 'active' : 'not_configured',
      detail:
        plainAccounts > 0
          ? `Знайдено ${plainAccounts} ${plural(plainAccounts, 'акаунт', 'акаунти', 'акаунтів')} зі старим форматом пароля. Вони автоматично оновляться до нового захисту під час наступного входу власника.`
          : `У базі ${hashedAccounts} ${plural(hashedAccounts, 'акаунт', 'акаунти', 'акаунтів')}, і жоден пароль не зберігається у відкритому вигляді. Навіть повна копія бази не дає доступу до акаунтів.`,
      linkTo: '/admin/security',
    },
    {
      id: 'lockout',
      category: 'Вхід і реєстрація',
      title: 'Блокування після невдалих спроб',
      summary: `Після ${MAX_FAILED_LOGINS} неправильних паролів вхід закривається на ${Math.round(LOCKOUT_MS / 60000)} хвилин.`,
      status: 'active',
      detail:
        'Працює і для покупців, і для адмінки. Підбирати пароль перебором стає безглуздо: спроби обмежені й за часом, і за кількістю.',
      linkTo: '/admin/security',
    },
    {
      id: 'sessions',
      category: 'Адмінка',
      title: 'Сесії під контролем',
      summary: 'Кожен вхід в адмінку — окрема сесія, яку ви бачите і можете закрити одним натисканням.',
      status: 'active',
      detail: `Зараз відкрито ${adminSessions} ${plural(adminSessions, 'сесія', 'сесії', 'сесій')}. Сесія адмінки живе максимум 8 годин і сама закривається після 30 хвилин без дій. Після зміни пароля всі інші сесії завершуються.`,
      linkTo: '/admin/security',
    },
    {
      id: 'journal',
      category: 'Адмінка',
      title: 'Журнал входів і спроб злому',
      summary: 'Ви бачите кожен вхід, кожну невдалу спробу та кожне спрацювання захисту.',
      status: 'active',
      detail: `За останню добу: ${failed24h} ${plural(failed24h, 'невдала спроба', 'невдалі спроби', 'невдалих спроб')} входу, ${blocked24h} ${plural(blocked24h, 'запит', 'запити', 'запитів')} зупинено через забагато звернень. Усього в журналі ${events.length} ${plural(events.length, 'подія', 'події', 'подій')}.`,
      linkTo: '/admin/security',
    },
    {
      id: 'admin-password',
      category: 'Адмінка',
      title: 'Власний пароль адмінки',
      summary: passwordChanged
        ? 'Ви вже змінили пароль, який був виданий під час запуску сайту.'
        : 'Пароль ще стандартний — його варто змінити на свій.',
      status: passwordChanged ? 'active' : 'not_configured',
      detail: passwordChanged
        ? 'Пароль зберігається на сервері як bcrypt-хеш у файлі, який не входить до сайту і не потрапляє в резервні копії бази.'
        : 'Стандартний пароль знає кожен, хто бачив лист із запуском сайту. Змініть його в розділі «Безпека» — це займе пів хвилини.',
      linkTo: '/admin/security',
    },
    {
      id: 'chat-filter',
      category: 'Чат',
      title: 'Фільтр у чаті покупця й продавця',
      summary: 'Посилання, Telegram, нікнейми, e-mail і номери телефонів у повідомленнях блокуються.',
      status: 'active',
      detail:
        'Перевірка відбувається на сервері до збереження повідомлення, тому її не можна обійти через браузер. Замість забороненого тексту співрозмовник бачить позначку про заблокований фрагмент, а вся переписка залишається доступною вам в адмінці.',
      linkTo: '/admin/chats',
    },
    {
      id: 'moderation',
      category: 'Маркетплейс',
      title: 'Перевірка продавців і товарів',
      summary: 'Новий магазин і кожен його товар з’являються на сайті лише після вашого схвалення.',
      status: 'active',
      detail:
        pendingSellers + pendingProducts > 0
          ? `Зараз чекають на ваше рішення: ${pendingSellers} ${plural(pendingSellers, 'магазин', 'магазини', 'магазинів')} і ${pendingProducts} ${plural(pendingProducts, 'товар', 'товари', 'товарів')}.`
          : 'Черга перевірки порожня — усе, що подано, вже опрацьовано.',
      linkTo: '/admin/moderation',
    },
    {
      id: 'headers',
      category: 'Сайт',
      title: 'Захисні заголовки та закритий сервер',
      summary: 'Сайт забороняє вбудовування у чужі сторінки й підміну типів файлів, а службові таблиці недоступні ззовні.',
      status: 'active',
      detail:
        'Кожна відповідь сервера несе політику безпеки вмісту, заборону вбудовування у фрейм, HSTS і заборону вгадування типів. Таблиці сесій, перевірок і журналу безпеки не віддаються через API навіть адміністратору.',
      linkTo: '/admin/security',
    },
  ]

  const advice = []
  if (!passwordChanged) {
    advice.push({
      id: 'change-password',
      text: 'Змініть стандартний пароль адмінки на власний — це найважливіший крок.',
      linkTo: '/admin/security',
    })
  }
  if (pendingSellers + pendingProducts > 0) {
    advice.push({
      id: 'moderation',
      text: `Перегляньте чергу перевірки: ${pendingSellers} ${plural(pendingSellers, 'магазин', 'магазини', 'магазинів')} і ${pendingProducts} ${plural(pendingProducts, 'товар', 'товари', 'товарів')} чекають рішення.`,
      linkTo: '/admin/moderation',
    })
  }
  if (failed24h >= 10) {
    advice.push({
      id: 'failed-logins',
      text: `За останню добу ${failed24h} ${plural(failed24h, 'невдала спроба', 'невдалі спроби', 'невдалих спроб')} входу. Перегляньте журнал — можливо, хтось підбирає пароль.`,
      linkTo: '/admin/security',
    })
  }
  if (adminSessions > 1) {
    advice.push({
      id: 'sessions',
      text: `Відкрито ${adminSessions} ${plural(adminSessions, 'сесія', 'сесії', 'сесій')} адмінки. Якщо якийсь пристрій вам не належить — завершіть його.`,
      linkTo: '/admin/security',
    })
  }
  if (advice.length === 0) {
    advice.push({
      id: 'all-good',
      text: 'Усе налаштовано: пароль змінено, черга перевірки порожня, підозрілих входів немає.',
      linkTo: '/admin/security',
    })
  }

  const active = cards.filter((card) => card.status === 'active').length

  res.json({
    generatedAt: new Date().toISOString(),
    summary: {
      active,
      total: cards.length,
      label:
        active === cards.length
          ? 'Усі рівні захисту увімкнено'
          : `Увімкнено ${active} з ${cards.length} рівнів захисту`,
    },
    stats: { failed24h, blocked24h, adminSessions, pendingSellers, pendingProducts, events: events.length },
    cards,
    advice,
  })
})


// The admin panel's own description of itself. Served from admin.config.json
// MINUS the password: that file is the credential store, and anything the
// front-end can fetch is public to anyone who finds the endpoint. Requires the
// token anyway — only a logged-in admin has any use for it.
app.get('/api/admin/schema', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  // `groups` orders the sidebar sections; a resource names its group by id.
  res.json({ resources: RESOURCES, groups: config.groups || [] })
})

// The owner's access switches: close the sign-in form and/or the registration
// form on the site. Stored in db.json `authSettings` (one record) and enforced
// by /api/auth/login and /api/auth/register above. Admin token required, and
// every change lands in the security journal.
app.patch('/api/admin/auth-settings', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })

  const db = readDb()
  const current = authSettingsOf(db)
  const next = {
    ...current,
    loginEnabled:
      req.body?.loginEnabled === undefined ? current.loginEnabled : Boolean(req.body.loginEnabled),
    registrationEnabled:
      req.body?.registrationEnabled === undefined
        ? current.registrationEnabled
        : Boolean(req.body.registrationEnabled),
    sellerRegisterEnabled:
      req.body?.sellerRegisterEnabled === undefined
        ? current.sellerRegisterEnabled
        : Boolean(req.body.sellerRegisterEnabled),
    chatEnabled:
      req.body?.chatEnabled === undefined ? current.chatEnabled : Boolean(req.body.chatEnabled),
    updatedAt: new Date().toISOString(),
    updatedBy: 'admin',
  }

  db.authSettings = [next, ...(db.authSettings || []).filter((r) => String(r.id) !== AUTH_SETTINGS_ID)]
  writeDb(db)

  logSecurityEvent({
    type: 'auth_settings_changed',
    ip: clientIp(req),
    detail: `вхід: ${next.loginEnabled ? 'увімкнено' : 'вимкнено'}, реєстрація: ${
      next.registrationEnabled ? 'увімкнено' : 'вимкнено'
    }, продавці: ${next.sellerRegisterEnabled ? 'увімкнено' : 'вимкнено'}, чат: ${
      next.chatEnabled ? 'увімкнено' : 'вимкнено'
    }`,
  })

  res.json(next)
})

// Admin sets a new password for a visitor account. The panel never sees the old
// one (only a bcrypt hash is stored), so a reset — not an edit — is the only way
// to help a buyer who lost access. Guarded by the admin token like every other
// write; the new password is hashed here, never stored in clear text, and every
// session of that account is revoked.
app.post('/api/admin/users/:id/password', async (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const password = String(req.body?.password || '')
  const weak = passwordProblem(password)
  if (weak) return res.status(400).json({ error: weak })

  const db = readDb()
  const index = (db.users || []).findIndex((u) => String(u.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Not found' })

  const next = {
    ...db.users[index],
    passwordBcrypt: await hashPassword(password),
    failedLoginAttempts: 0,
    lockedUntil: null,
    updatedAt: new Date().toISOString(),
  }
  delete next.passwordHash
  delete next.passwordSalt
  db.users[index] = next
  revokeSessionsOf(db, next.id, 'user')
  writeDb(db)
  logSecurityEvent({ type: 'password_changed', subjectId: next.id, ip: clientIp(req), detail: 'пароль змінено адміністратором' })
  res.json({ ok: true })
})

// ---------------------------------------------------------------------------
// Visitor accounts (registration / sign-in / personal cabinet)
//
// Passwords are never stored in clear text: each user row keeps a random salt
// and a scrypt hash. A successful sign-in returns an opaque session token that
// is persisted in db.json `sessions`, so a reload keeps the visitor signed in.
// These routes MUST stay above the generic `/api/:collection` guard below —
// otherwise "auth" would be treated as a collection name.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Site access switches — the owner's decision about the two doors of the site
//
// One record in db.json `authSettings` says whether the sign-in form and the
// registration form are open. The switch is enforced HERE, on the server: the
// header hiding its buttons is a courtesy, the refusal below is the actual lock,
// so a script that posts straight to /api/auth/login gets nothing either.
// ---------------------------------------------------------------------------
const AUTH_SETTINGS_ID = 'auth'

function authSettingsOf(db) {
  const row = (db.authSettings || []).find((r) => String(r.id) === AUTH_SETTINGS_ID) || {}
  return {
    id: AUTH_SETTINGS_ID,
    // Missing means "open": a project that never touched the switch keeps both
    // doors working exactly as before.
    loginEnabled: row.loginEnabled !== false,
    registrationEnabled: row.registrationEnabled !== false,
    // The marketplace half of the user side: shop applications and the internal
    // buyer ↔ seller chat. Both are refused here, not only hidden in the UI.
    sellerRegisterEnabled: row.sellerRegisterEnabled !== false,
    chatEnabled: row.chatEnabled !== false,
    updatedAt: row.updatedAt || null,
    updatedBy: row.updatedBy || '',
  }
}

// Is the user side of the site on at all? Both account doors closed means the
// storefront is a plain catalogue: no shops, no reviews, no chat.
function accountsEnabledOf(db) {
  const s = authSettingsOf(db)
  return s.loginEnabled || s.registrationEnabled
}

function sellerFeaturesEnabledOf(db) {
  return accountsEnabledOf(db) && authSettingsOf(db).sellerRegisterEnabled
}

function chatEnabledOf(db) {
  return accountsEnabledOf(db) && authSettingsOf(db).chatEnabled
}

// Never let a password hash or salt leave the server.
const publicUser = (user) => {
  if (!user) return null
  const { passwordHash, passwordSalt, passwordBcrypt, ...rest } = user
  // Accounts created before logins existed have none — fall back to the part of
  // the e-mail before "@" so the cabinet always has something to show and edit.
  if (!rest.login) rest.login = String(rest.email || '').split('@')[0]
  return rest
}

const normalizeEmail = (value) => String(value || '').trim().toLowerCase()

// The Telegram bot token is a password to the owner's phone. It is written once
// (the panel's own route) and never handed back out: every read through this
// generic API returns whether it is set and its last four characters instead.
const hideBotToken = (row) => {
  if (!row || typeof row !== 'object' || row.botToken === undefined) return row
  const { botToken, ...rest } = row
  return {
    ...rest,
    botTokenSaved: Boolean(botToken),
    botTokenTail: botToken ? String(botToken).slice(-4) : '',
  }
}

// A login is what the visitor types to sign in (besides the e-mail). Compared
// case-insensitively, stored as typed.
const normalizeLogin = (value) => String(value || '').trim().toLowerCase()
const LOGIN_RE = /^[a-zA-Z0-9._-]{3,32}$/

const findUserByEmail = (db, email) =>
  (db.users || []).find((u) => normalizeEmail(u.email) === normalizeEmail(email))

const findUserByLogin = (db, login) =>
  (db.users || []).find((u) => u.login && normalizeLogin(u.login) === normalizeLogin(login))

// Free login derived from the e-mail prefix, with a numeric suffix when taken.
function uniqueLogin(db, base, ignoreUserId) {
  const clean = String(base || 'user')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 28) || 'user'
  const taken = (candidate) =>
    (db.users || []).some(
      (u) =>
        String(u.id) !== String(ignoreUserId) &&
        normalizeLogin(u.login || String(u.email || '').split('@')[0]) === normalizeLogin(candidate)
    )
  if (!taken(clean)) return clean
  for (let i = 2; i < 1000; i += 1) {
    const candidate = `${clean}${i}`
    if (!taken(candidate)) return candidate
  }
  return `${clean}${Date.now().toString().slice(-4)}`
}

// Resolve the visitor behind a Bearer token. Returns null when the token is
// unknown, expired, revoked, or the account has been blocked since the session
// started.
function currentUser(req) {
  const token = bearerToken(req)
  if (!token) return null
  const db = readDb()
  const session = findSession(db, token, 'user')
  if (!session) return null
  const user = (db.users || []).find((u) => String(u.id) === String(session.subjectId))
  if (!user || user.blocked) return null
  // A block added while the visitor is signed in ends their access immediately:
  // the session stays in the table, but it no longer resolves to an account.
  if (blockFor(db, subjectOfUser(user, clientIp(req), deviceKeyOf(req)))) return null
  touchSession(db, session)
  return user
}

// The session row behind the visitor's token — needed by routes that revoke it.
function currentSession(req) {
  const token = bearerToken(req)
  if (!token) return null
  return findSession(readDb(), token, 'user')
}

// A new session for a visitor. The caller writes the database.
function startSession(db, userId, req) {
  const { token } = createSession(db, {
    subjectId: userId,
    subjectType: 'user',
    ip: clientIp(req),
    userAgent: req.headers['user-agent'],
  })
  return token
}

// Registration is the other door a bot likes: five accounts an hour per address,
// and a CAPTCHA before anything is written.
app.post(
  '/api/auth/register',
  limiter({ name: 'register', limit: 5, windowMs: 60 * 60 * 1000 }),
  async (req, res) => {
    const { name, email, password, login, phone } = req.body || {}
    const cleanName = String(name || '').trim()
    const cleanEmail = normalizeEmail(email)
    // The phone is asked for ONCE, here. After the account exists it is locked
    // and only support can change it — see /api/auth/profile below.
    const phoneDigits = uaPhoneDigits(phone)

    const db = readDb()
    // The owner may close the registration form entirely.
    if (!authSettingsOf(db).registrationEnabled) {
      return res.status(403).json({
        error: 'Реєстрація на сайті тимчасово вимкнена адміністратором',
        registrationDisabled: true,
      })
    }
    const captcha = consumeCaptcha(db, {
      captchaId: req.body?.captchaId,
      captchaAnswer: req.body?.captchaAnswer,
      ip: clientIp(req),
    })
    if (!captcha.ok) {
      writeDb(db)
      logSecurityEvent({ type: 'captcha_failed', ip: clientIp(req), detail: 'register' })
      return res.status(400).json({ error: captcha.error, captchaRequired: true })
    }

    // The owner's blocklist closes registration for a blocked address, phone,
    // device or IP before anything is written.
    const blocked = blockFor(db, {
      email: cleanEmail,
      phone: phoneDigits ? formatUaPhone(phoneDigits) : '',
      ip: clientIp(req),
      deviceKey: deviceKeyOf(req),
    })
    if (blocked) {
      logSecurityEvent({ type: 'blocked_access', ip: clientIp(req), detail: `реєстрація: ${blocked.type}` })
      return res.status(403).json({ error: blockRefusal(blocked), blocked: true })
    }

    if (cleanName.length < 2) return res.status(400).json({ error: 'Вкажіть ім’я (мінімум 2 символи)' })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) return res.status(400).json({ error: 'Вкажіть коректну електронну пошту' })
    if (phoneDigits.length && phoneDigits.length !== 9) {
      return res.status(400).json({ error: 'Вкажіть номер телефону повністю: +380 XX XXX XX XX' })
    }
    const weak = passwordProblem(password)
    if (weak) return res.status(400).json({ error: weak })

    const requestedLogin = String(login || '').trim()
    if (requestedLogin && !LOGIN_RE.test(requestedLogin)) {
      return res.status(400).json({ error: 'Логін: 3–32 символи, лише латинські літери, цифри, крапка, дефіс або підкреслення' })
    }

    if (findUserByEmail(db, cleanEmail)) {
      return res.status(409).json({ error: 'Користувач з такою поштою вже зареєстрований' })
    }
    if (requestedLogin && findUserByLogin(db, requestedLogin)) {
      return res.status(409).json({ error: 'Такий логін уже зайнятий' })
    }

    const user = {
      id: randomUUID(),
      name: cleanName,
      login: requestedLogin || uniqueLogin(db, cleanEmail.split('@')[0]),
      email: cleanEmail,
      phone: phoneDigits.length === 9 ? formatUaPhone(phoneDigits) : '',
      passwordBcrypt: await hashPassword(password),
      rating: 0,
      blocked: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
      role: 'user',
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
      // The account is on the site the moment it is created.
      lastSeenAt: new Date().toISOString(),
      lastSeenPath: '/',
      // Which device it was created from — the owner sees it in the panel.
      ...deviceOf(req),
      lastIp: clientIp(req),
    }

    db.users = [...(db.users || []), user]
    pruneSessions(db)
    const token = startSession(db, user.id, req)
    writeDb(db)

    // The owner hears about every new account: one line in the panel and — when
    // the bot is switched on — one message on his phone. This runs AFTER the
    // account is written, so a Telegram problem can never cost the visitor his
    // registration, and it is idempotent: an account is announced once.
    try {
      notifyNewUser(
        { readDb, writeDb },
        { user, baseUrl: `${req.protocol}://${req.get('host') || ''}` }
      )
    } catch (err) {
      console.error('[telegram] new user notice failed:', err?.message || err)
    }

    res.status(201).json({ token, user: publicUser(user) })
  }
)

// Sign-in. Three things guard it: a CAPTCHA (a bot cannot even try), a per-IP
// limit, and a per-account lockout after five wrong passwords. The answer is
// always the same sentence, so the form never reveals whether an account exists.
app.post(
  '/api/auth/login',
  limiter({ name: 'login', limit: 20, windowMs: 15 * 60 * 1000 }),
  async (req, res) => {
    const { email, password, login } = req.body || {}
    const identifier = String(login || email || '').trim()
    const ip = clientIp(req)
    const db = readDb()

    // The owner may close the sign-in form entirely. Existing sessions keep
    // working — this closes the door, it does not throw anyone out.
    if (!authSettingsOf(db).loginEnabled) {
      return res.status(403).json({
        error: 'Вхід в акаунт тимчасово вимкнений адміністратором',
        loginDisabled: true,
      })
    }

    const captcha = consumeCaptcha(db, {
      captchaId: req.body?.captchaId,
      captchaAnswer: req.body?.captchaAnswer,
      ip,
    })
    if (!captcha.ok) {
      writeDb(db)
      logSecurityEvent({ type: 'captcha_failed', ip, detail: 'login' })
      return res.status(400).json({ error: captcha.error, captchaRequired: true })
    }

    // The visitor may sign in with either the e-mail or the login.
    const index = (db.users || []).findIndex(
      (u) =>
        normalizeEmail(u.email) === normalizeEmail(identifier) ||
        (u.login && normalizeLogin(u.login) === normalizeLogin(identifier))
    )
    const user = index === -1 ? null : db.users[index]

    if (user) {
      const remaining = lockoutRemaining(user)
      if (remaining > 0) {
        writeDb(db)
        logSecurityEvent({ type: 'login_failed', subjectId: user.id, ip, detail: 'акаунт заблоковано' })
        return res.status(429).json({ error: lockoutMessage(remaining), retryAfter: Math.ceil(remaining / 1000) })
      }
    }

    const valid = user ? await verifyPassword(password, user) : false

    if (!user || !valid) {
      if (user) {
        const next = registerFailedLogin(user)
        db.users[index] = next
        if (next.locked) {
          logSecurityEvent({ type: 'login_failed', subjectId: user.id, ip, detail: 'акаунт заблоковано на 15 хв' })
        } else {
          logSecurityEvent({ type: 'login_failed', subjectId: user.id, ip, detail: 'невірний пароль' })
        }
      } else {
        logSecurityEvent({ type: 'login_failed', ip, detail: 'невідомий акаунт' })
      }
      writeDb(db)
      return res.status(401).json({ error: 'Невірний логін, пошта або пароль' })
    }

    if (user.blocked) {
      writeDb(db)
      return res.status(403).json({ error: 'Акаунт заблоковано. Зверніться до адміністратора.' })
    }

    // The owner's blocklist: an e-mail, a phone number, a device, an IP address
    // or this very account. Checked only after the password is proven, so the
    // answer never tells a stranger which addresses are blocked.
    const blocked = blockFor(db, subjectOfUser(user, ip, deviceKeyOf(req)))
    if (blocked) {
      writeDb(db)
      logSecurityEvent({ type: 'blocked_access', subjectId: user.id, ip, detail: `вхід: ${blocked.type}` })
      return res.status(403).json({ error: blockRefusal(blocked), blocked: true })
    }

    // A password stored by the old scheme is upgraded the moment it is proven
    // correct — the visitor never notices, and the weak hash disappears.
    const upgraded = {
      ...clearFailedLogins(user),
      lastLoginAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
      lastSeenPath: '/',
      // The device and the address of this sign-in — what the owner reads in
      // the buyer's card, and what a device block is matched against.
      ...deviceOf(req),
      lastIp: ip,
    }
    if (!user.passwordBcrypt) {
      upgraded.passwordBcrypt = await hashPassword(password)
      delete upgraded.passwordHash
      delete upgraded.passwordSalt
    }
    db.users[index] = upgraded

    pruneSessions(db)
    const token = startSession(db, user.id, req)
    writeDb(db)

    res.json({ token, user: publicUser(upgraded) })
  }
)

// Are the two doors of the site open? Public on purpose: the header has to know
// before anyone signs in, so it can hide the buttons the owner switched off.
// Only the two booleans leave the server — never who changed them or when.
app.get('/api/auth/settings', (req, res) => {
  const { loginEnabled, registrationEnabled, sellerRegisterEnabled, chatEnabled } = authSettingsOf(
    readDb()
  )
  res.json({ loginEnabled, registrationEnabled, sellerRegisterEnabled, chatEnabled })
})

app.get('/api/auth/me', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Unauthorized' })
  res.json(publicUser(user))
})

// The visitor edits their own account: login, name, phone and password.
// The e-mail is deliberately NOT editable here — only support changes it, so a
// stolen session cannot move the account to another address.
app.patch('/api/auth/profile', async (req, res) => {
  const session = currentUser(req)
  if (!session) return res.status(401).json({ error: 'Unauthorized' })

  const db = readDb()
  const index = (db.users || []).findIndex((u) => String(u.id) === String(session.id))
  if (index === -1) return res.status(401).json({ error: 'Unauthorized' })
  const user = db.users[index]

  const { login, name, phone, email, avatarUrl, currentPassword, newPassword } = req.body || {}
  const next = { ...user }

  if (login !== undefined) {
    const cleanLogin = String(login || '').trim()
    if (!LOGIN_RE.test(cleanLogin)) {
      return res.status(400).json({ error: 'Логін: 3–32 символи, лише латинські літери, цифри, крапка, дефіс або підкреслення' })
    }
    const clash = findUserByLogin(db, cleanLogin)
    if (clash && String(clash.id) !== String(user.id)) {
      return res.status(409).json({ error: 'Такий логін уже зайнятий' })
    }
    next.login = cleanLogin
  }

  if (name !== undefined) {
    const cleanName = String(name || '').trim()
    if (cleanName.length < 2) return res.status(400).json({ error: 'Вкажіть ім’я (мінімум 2 символи)' })
    next.name = cleanName
  }

  // The e-mail and the phone are given ONCE, at registration, and are locked
  // afterwards: a stolen session must not be able to move the account to another
  // address or number. Only support changes them (through the admin panel), and
  // the refusal below is the actual lock — the read-only field in the cabinet is
  // only a courtesy.
  if (email !== undefined && normalizeEmail(email) !== normalizeEmail(user.email)) {
    return res.status(403).json({
      error: 'Пошту змінює лише служба підтримки — напишіть нам у Telegram',
      contactLocked: true,
    })
  }

  if (phone !== undefined) {
    const cleanPhone = String(phone || '').trim()
    if (cleanPhone && !/^[+()\d\s-]{7,20}$/.test(cleanPhone)) {
      return res.status(400).json({ error: 'Вкажіть коректний номер телефону' })
    }
    const stored = String(user.phone || '').trim()
    // An account created before the phone was asked for may fill it in ONCE.
    if (stored && cleanPhone !== stored) {
      return res.status(403).json({
        error: 'Телефон змінює лише служба підтримки — напишіть нам у Telegram',
        contactLocked: true,
      })
    }
    next.phone = cleanPhone || stored
  }

  // Profile photo. Only a file this site uploaded (or a plain https link) is
  // accepted, so the avatar can never become a script or a foreign tracker.
  // An empty string removes the photo and brings back the initials.
  if (avatarUrl !== undefined) {
    const cleanAvatar = String(avatarUrl || '').trim()
    if (cleanAvatar && !/^\/uploads\/[\w.-]+$/.test(cleanAvatar) && !/^https?:\/\//i.test(cleanAvatar)) {
      return res.status(400).json({ error: 'Некоректне посилання на фото профілю' })
    }
    next.avatarUrl = cleanAvatar
  }

  if (newPassword) {
    const weak = passwordProblem(newPassword)
    if (weak) return res.status(400).json({ error: weak })
    if (!(await verifyPassword(currentPassword, user))) {
      logSecurityEvent({ type: 'password_changed', subjectId: user.id, ip: clientIp(req), detail: 'невірний поточний пароль' })
      return res.status(400).json({ error: 'Поточний пароль вказано невірно' })
    }
    next.passwordBcrypt = await hashPassword(newPassword)
    delete next.passwordHash
    delete next.passwordSalt
  }

  next.updatedAt = new Date().toISOString()
  db.users[index] = next
  // A new password ends every other session of this account: if someone else
  // was signed in, they are out.
  if (newPassword) {
    revokeSessionsOf(db, user.id, 'user')
    const current = (db.sessions || []).find((s) => s.subjectId === String(user.id) && !s.revokedAt)
    if (current) {
      const at = (db.sessions || []).findIndex((s) => s.id === current.id)
      if (at !== -1) db.sessions[at] = { ...db.sessions[at], revokedAt: null }
    }
  }
  writeDb(db)

  if (newPassword) {
    logSecurityEvent({ type: 'password_changed', subjectId: user.id, ip: clientIp(req), detail: 'пароль покупця змінено' })
  }

  res.json(publicUser(next))
})

app.post('/api/auth/logout', (req, res) => {
  const token = bearerToken(req)
  if (token) {
    const db = readDb()
    const session = findSession(db, token, 'user')
    if (session) revokeSession(db, session.id)
    writeDb(db)
  }
  res.status(204).end()
})

// --- Profile photo (any signed-in visitor) ---------------------------------
//
// The admin upload endpoint is guarded by the ADMIN token and the seller one by
// an approved shop, so a plain buyer needs their own door to put a face on the
// account. Same /uploads folder, same static serving — and GIF is allowed on
// purpose: an animated avatar is just an image to the browser.
const avatarUpload = multer({
  storage,
  limits: { fileSize: 12 * 1024 * 1024 }, // 12 MB — a GIF avatar is rarely bigger
  fileFilter: (_req, file, cb) => {
    const ok = /\.(jpg|jpeg|png|gif|webp)$/i.test(extname(file.originalname))
    if (!ok) return cb(new Error('Формат не підтримується. Додайте JPG, PNG, WEBP або GIF'))
    cb(null, true)
  },
})

app.post('/api/me/avatar', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  avatarUpload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message })
    if (!req.file) return res.status(400).json({ error: 'Файл не отримано' })

    const db = readDb()
    const index = (db.users || []).findIndex((u) => String(u.id) === String(user.id))
    if (index === -1) return res.status(401).json({ error: 'Unauthorized' })
    const url = `/uploads/${req.file.filename}`
    db.users[index] = { ...db.users[index], avatarUrl: url, updatedAt: new Date().toISOString() }
    writeDb(db)
    res.json({ url, user: publicUser(db.users[index]) })
  })
})

// --- View history (per account) --------------------------------------------
//
// «Історія перегляду» in the cabinet: the last products this visitor opened.
// It lives in its own collection, is never exposed by the generic API (see
// INTERNAL_COLLECTIONS) and is always answered for the session's own account —
// one visitor can never read another's history.
const HISTORY_LIMIT = 40

const historyOf = (db, userId) =>
  (db.viewHistory || [])
    .filter((row) => String(row.userId) === String(userId))
    .sort((a, b) => String(b.viewedAt || '').localeCompare(String(a.viewedAt || '')))

app.get('/api/me/history', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  res.json(historyOf(readDb(), user.id))
})

app.post('/api/me/history', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const productId = String(req.body?.productId || '').trim()
  if (!productId) return res.status(400).json({ error: 'Не вказано товар' })
  const kind = String(req.body?.kind || 'boxes')

  const db = readDb()
  const entry = {
    id: randomUUID(),
    userId: user.id,
    productId,
    kind,
    name: String(req.body?.name || ''),
    imageUrl: String(req.body?.imageUrl || ''),
    price: Number(req.body?.price) || 0,
    slug: String(req.body?.slug || ''),
    basePath: String(req.body?.basePath || ''),
    viewedAt: new Date().toISOString(),
  }

  // One row per product: opening the same page again moves it to the top
  // instead of filling the list with duplicates.
  const others = (db.viewHistory || []).filter(
    (row) =>
      !(
        String(row.userId) === String(user.id) &&
        String(row.productId) === productId &&
        String(row.kind) === kind
      )
  )
  const mine = [entry, ...others.filter((row) => String(row.userId) === String(user.id))].slice(
    0,
    HISTORY_LIMIT
  )
  db.viewHistory = [...others.filter((row) => String(row.userId) !== String(user.id)), ...mine]
  writeDb(db)
  res.status(201).json(entry)
})

app.delete('/api/me/history', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  db.viewHistory = (db.viewHistory || []).filter((row) => String(row.userId) !== String(user.id))
  writeDb(db)
  res.status(204).end()
})

app.delete('/api/me/history/:productId', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  db.viewHistory = (db.viewHistory || []).filter(
    (row) =>
      !(
        String(row.userId) === String(user.id) &&
        String(row.productId) === String(req.params.productId)
      )
  )
  writeDb(db)
  res.status(204).end()
})

// --- Favourites (per account) ----------------------------------------------
//
// The heart on a product card. Like the view history it belongs to ONE account
// and is answered only for the signed-in visitor, so a buyer never reads
// somebody else's list. The rows live in the `favorites` collection, which the
// owner still sees in the admin panel — but the generic API stays closed to
// visitors (it is a private collection), so every read and write goes through
// the routes below. A row is keyed by product id + kind, so the same id in two
// sections never collides.
const favoritesOf = (db, userId) =>
  (db.favorites || []).filter((row) => String(row.userId) === String(userId))

app.get('/api/me/favorites', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  res.json(favoritesOf(readDb(), user.id))
})

app.post('/api/me/favorites', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const productId = String(req.body?.productId || '').trim()
  if (!productId) return res.status(400).json({ error: 'Не вказано товар' })
  const kind = String(req.body?.kind || 'boxes')

  const db = readDb()
  const existing = (db.favorites || []).find(
    (row) =>
      String(row.userId) === String(user.id) &&
      String(row.productId) === productId &&
      String(row.kind) === kind
  )
  // Pressing the heart twice must not create a second row.
  if (existing) return res.json(existing)

  const entry = {
    id: randomUUID(),
    userId: user.id,
    productId,
    kind,
    productName: String(req.body?.productName || ''),
    productImage: String(req.body?.productImage || ''),
    productPrice: Number(req.body?.productPrice) || 0,
    productSlug: String(req.body?.productSlug || ''),
    createdAt: new Date().toISOString(),
  }
  db.favorites = [...(db.favorites || []), entry]
  writeDb(db)
  res.status(201).json(entry)
})

app.delete('/api/me/favorites/:productId', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const kind = String(req.query?.kind || '')
  const db = readDb()
  db.favorites = (db.favorites || []).filter(
    (row) =>
      !(
        String(row.userId) === String(user.id) &&
        String(row.productId) === String(req.params.productId) &&
        (!kind || String(row.kind) === kind)
      )
  )
  writeDb(db)
  res.status(204).end()
})

// «Я ще на сайті» — the heartbeat behind the owner's online badge.
//
// Called by the browser every minute while a signed-in visitor has the tab
// open. It needs the VISITOR session (a buyer has no admin token), it writes
// nothing but the two presence fields, and it is throttled per account, so a
// page that pings often costs almost nothing. A visitor who is not signed in
// simply has no heartbeat — the panel shows accounts, not anonymous traffic.
app.post('/api/presence/heartbeat', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Unauthorized' })

  const db = readDb()
  const written = stampPresence(db, {
    userId: user.id,
    path: req.body?.path,
    device: { ...deviceOf(req), lastIp: clientIp(req) },
  })
  if (written) writeDb(db)

  const fresh = (db.users || []).find((u) => String(u.id) === String(user.id)) || user
  res.json({ ok: true, lastSeenAt: fresh.lastSeenAt || null, isOnline: true })
})

// ---------------------------------------------------------------------------
// «Скільки людей зайшло на сайт сьогодні».
//
// A real number, not a decoration: every visitor's browser asks this once per
// page load, and the server counts the distinct addresses it has seen since
// midnight (Kyiv time). The address itself is never stored — only a short
// one-way hash of it, so the same person refreshing the page all day counts
// once, and nobody can read back who visited.
//
// The counter lives in db.json under `visits`, so it survives a restart, and it
// is trimmed to the last two days on every write.
// ---------------------------------------------------------------------------
const VISIT_TZ_OFFSET_MS = 2 * 60 * 60 * 1000 // Kyiv, UTC+2/+3 — a day boundary, not a clock

function visitDayKey(now = Date.now()) {
  return new Date(now + VISIT_TZ_OFFSET_MS).toISOString().slice(0, 10)
}

function visitorHash(req) {
  const ip = clientIp(req)
  const agent = String(req.headers['user-agent'] || '').slice(0, 120)
  return createHash('sha256').update(`${ip}|${agent}|${VISIT_SALT}`).digest('hex').slice(0, 24)
}

app.post('/api/visits/ping', limiter({ name: 'visit-ping', limit: 400, windowMs: 60 * 60 * 1000 }), (req, res) => {
  const day = visitDayKey()
  const hash = visitorHash(req)
  const db = readDb()
  const visits = db.visits && typeof db.visits === 'object' ? db.visits : {}
  const today = visits[day] && typeof visits[day] === 'object' ? visits[day] : { visitors: [] }
  const visitors = Array.isArray(today.visitors) ? today.visitors : []

  if (!visitors.includes(hash)) {
    visitors.push(hash)
    visits[day] = { visitors, count: visitors.length, updatedAt: new Date().toISOString() }
    // Two days are plenty — the footer only ever shows today.
    const keep = Object.keys(visits).sort().slice(-2)
    const trimmed = {}
    keep.forEach((key) => {
      trimmed[key] = visits[key]
    })
    db.visits = trimmed
    writeDb(db)
  }

  res.json({ day, count: visitors.length })
})

// ---------------------------------------------------------------------------
// The buyer says «Я оплатив(ла)» on the payment page.
//
// This is NOT a payment confirmation — it only flags the order so the owner
// knows to check the bank. It is public on purpose (a visitor has no admin
// token) and deliberately narrow: it can move an order to ONE status
// («awaiting_payment») and nothing else, so it can never mark an order paid,
// shipped or done. Orders live in the `carts` collection.
//
// Registered ABOVE the generic /api/:collection guard, which would otherwise
// reject the POST because `carts` is not a public-post collection for writes
// other than the initial order.
// ---------------------------------------------------------------------------
app.post('/api/orders/:id/paid', (req, res) => {
  const db = readDb()
  const rows = db.carts || []
  const index = rows.findIndex((row) => String(row.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Not found' })

  const order = rows[index]
  const status = String(order.status || '')
  // An order already closed or already past payment keeps its status.
  if (['shipped', 'done', 'cancelled'].includes(status)) {
    return res.json({ ok: true, status, paidRequestedAt: order.paidRequestedAt || null })
  }

  const paidRequestedAt = new Date().toISOString()
  rows[index] = { ...order, status: 'awaiting_payment', paidRequestedAt, updatedAt: paidRequestedAt }
  db.carts = rows
  writeDb(db)
  res.json({ ok: true, status: 'awaiting_payment', paidRequestedAt })
})

// ---------------------------------------------------------------------------
// The buyer's own order.
//
// The payment page reads it after a reload: what the order costs and whether it
// is already paid (the owner confirms a card transfer in the panel) — the page
// must show a receipt then, not ask for the money a second time.
// ---------------------------------------------------------------------------
app.get('/api/me/orders/:id', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const db = readDb()
  const order = (db.carts || []).find((row) => String(row.id) === String(req.params.id))
  if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })

  const mine =
    (order.userId && String(order.userId) === String(user.id)) ||
    (order.userEmail &&
      String(order.userEmail).toLowerCase() === String(user.email || '').toLowerCase())
  if (!mine) return res.status(403).json({ error: 'Це не ваше замовлення' })

  res.json({
    id: order.id,
    number: `№${String(order.id).slice(-6).toUpperCase()}`,
    total: Math.max(0, Math.round(Number(order.total) || 0)),
    status: order.status || '',
    paymentStatus: order.paymentStatus || '',
    paymentMethod: order.paymentMethod || '',
    paidAt: order.paidAt || null,
    itemsSummary: order.itemsSummary || '',
    deliveryLabel: order.deliveryLabel || '',
    createdAt: order.createdAt || null,
  })
})

// ---------------------------------------------------------------------------
// The balance does NOT pay for goods.
//
// The balance is a wallet for PROMOTION only: it is topped up to push a listing
// to ТОП or VIP, and nothing else. A purchase in the shop is paid by card, as it
// always was, so this route refuses instead of quietly spending money the
// visitor saved for promotion.
//
// It stays registered (rather than being deleted) so an old page or a stale tab
// gets a sentence it can show, not a 404.
// ---------------------------------------------------------------------------
app.post('/api/orders/:id/pay-from-balance', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  return res.status(400).json({
    error:
      'Баланс акаунта призначений лише для просування об’явлень. Замовлення оплачується карткою.',
    balanceIsPromotionOnly: true,
  })
})

// ---------------------------------------------------------------------------
// Pay an order by transferring to the shop's card.
//
// The card is the way goods are paid for: the balance is a wallet for promoting
// listings, so it is never spent here. A payment request is opened: the buyer
// gets the card, the amount and a reference code, transfers the money and says
// «Я переказав(ла)». The order waits in «Очікує підтвердження оплати» until the
// owner checks the bank and confirms it in the panel.
// ---------------------------------------------------------------------------
app.post('/api/orders/:id/card-payment', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const db = readDb()
  const rows = db.carts || []
  const index = rows.findIndex((row) => String(row.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Замовлення не знайдено' })

  const order = rows[index]
  const mine =
    (order.userId && String(order.userId) === String(user.id)) ||
    (order.userEmail &&
      String(order.userEmail).toLowerCase() === String(user.email || '').toLowerCase())
  if (!mine) return res.status(403).json({ error: 'Це не ваше замовлення' })

  if (order.paymentStatus === 'paid') {
    return res.status(400).json({ error: 'Замовлення вже оплачене' })
  }

  // One open payment per order: pressing the button twice must not create a
  // second request the owner would have to sort out.
  const existing = (db[PAYMENT_REQUESTS] || []).find(
    (row) => row.kind === 'order' && String(row.refId) === String(order.id) && isOpenPayment(row)
  )
  if (existing) {
    return res.json({ request: existing, card: paymentCardOf(db), reused: true })
  }

  const total = Math.max(0, Math.round(Number(order.total) || 0))
  const request = createPaymentRequest(db, user, {
    kind: 'order',
    amount: total,
    refId: order.id,
    title: `Замовлення №${String(order.id).slice(-6).toUpperCase()}`,
    meta: { orderNumber: `№${String(order.id).slice(-6).toUpperCase()}` },
  })

  rows[index] = {
    ...order,
    status: 'awaiting_payment',
    paymentMethod: 'card',
    paymentStatus: 'pending',
    paymentRequestId: request.id,
    updatedAt: new Date().toISOString(),
  }
  db.carts = rows
  writeDb(db)

  res.status(201).json({ request, card: paymentCardOf(db), order: rows[index] })
})

// ---------------------------------------------------------------------------
// MARKETPLACE — sellers, their products, buyer reviews, the buyer ↔ seller chat
// and the owner's moderation queue.
//
// These routes sit ABOVE the generic /api/:collection guard on purpose: a seller
// is a VISITOR with role "seller", so they authenticate with the visitor session
// token (currentUser), not the admin token. Ownership is checked here, per
// request — a seller can only ever touch their own shop and their own products.
// ---------------------------------------------------------------------------

// Every catalog section a seller may list in. The list is the single source of
// truth for moderation, the seller cabinet and the public moderation gate — so
// adding a section here is enough for it to work end to end.
const PRODUCT_COLLECTIONS = [
  'boxes',
  'pallets',
  'electronics',
  'clothing',
  'shoes',
  'furniture',
  'cars',
  'realestate',
  'services',
  'kids',
  'other',
]
// --- Owner's own listings vs. listings published by visitors ----------------
//
// ONE switch takes every visitor's listing off the storefront at once (a
// launch, a stocktake, a marketing reset) and puts it back. The rule is two
// flags on the row, never a separate list that could drift:
//   createdByAdmin — the owner typed this listing into the panel; never swept.
//   adminHidden    — the sweep took it off the storefront; cleared by restore.
// `isPublicListing` (src/lib/listingValidation.js) already reads `adminHidden`,
// so hiding a row removes it from the catalog, the home rows, search,
// favourites, the cart and its product page in a single write.
const SELLER_STATUSES = ['pending', 'approved', 'rejected']
// Every status a listing can carry. `auto_approved` and `pending_review` are set
// by the automatic screening (src/lib/listingValidation.js); `approved` and
// `rejected` are the owner's own verdict in the panel.
const MODERATION_STATUSES = [
  MODERATION.PENDING,
  MODERATION.PENDING_REVIEW,
  MODERATION.AUTO_APPROVED,
  MODERATION.APPROVED,
  MODERATION.REJECTED,
]
const CONDITION_VALUES = ['new', 'used', 'refurbished', 'openbox', 'damaged']

// A listing carries the fields of its own catalog section — «Марка», «Рік
// випуску», «Розмір»… — as flat `attr_*` keys (see src/data/categoryFields.js).
// Only those keys are copied from the request body: a seller must never be able
// to write `moderationStatus`, `featured` or `sellerId` through the same body.
function listingAttributes(body) {
  const result = {}
  for (const [key, value] of Object.entries(body || {})) {
    if (!key.startsWith('attr_')) continue
    if (value === undefined || value === null) continue
    const text = String(value).trim()
    if (text) result[key] = text.slice(0, 120)
  }
  return result
}

// Condition, quantity, delivery and bargaining — the same four on every listing.
function listingDetails(body) {
  const quantity = Math.floor(Number(body?.quantity))
  return {
    condition: CONDITION_VALUES.includes(String(body?.condition)) ? String(body.condition) : 'new',
    quantity: Number.isFinite(quantity) && quantity > 0 ? Math.min(quantity, 9999) : 1,
    delivery: String(body?.delivery || '').trim().slice(0, 160),
    bargaining: body?.bargaining !== false,
  }
}

// Cyrillic → latin, so a shop called «ТехноСвіт» gets the readable URL /seller/tekhnosvit.
const TRANSLIT = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z',
  и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'shch', ь: '', ю: 'iu', я: 'ia', "'": '', '’': '',
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .split('')
    .map((ch) => (TRANSLIT[ch] !== undefined ? TRANSLIT[ch] : ch))
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

function uniqueSellerSlug(db, name) {
  const base = slugify(name) || 'seller'
  const taken = (candidate) => (db.sellers || []).some((s) => s.slug === candidate)
  if (!taken(base)) return base
  for (let i = 2; i < 500; i += 1) if (!taken(`${base}-${i}`)) return `${base}-${i}`
  return `${base}-${Date.now().toString().slice(-4)}`
}

function uniqueProductSlug(rows, value) {
  const base = slugify(value) || `item-${Date.now().toString().slice(-5)}`
  const taken = (candidate) => rows.some((row) => row.slug === candidate)
  if (!taken(base)) return base
  for (let i = 2; i < 500; i += 1) if (!taken(`${base}-${i}`)) return `${base}-${i}`
  return `${base}-${Date.now().toString().slice(-4)}`
}

const sellerOfUser = (db, user) =>
  (db.sellers || []).find((s) => String(s.userId) === String(user?.id)) || null

const sellerById = (db, id) => (db.sellers || []).find((s) => String(s.id) === String(id)) || null

// Rating, review count and approved-product count are DERIVED, never typed in by
// hand: every review or moderation decision recomputes them here.
function recalcSeller(db, sellerId) {
  const index = (db.sellers || []).findIndex((s) => String(s.id) === String(sellerId))
  if (index === -1) return null
  const reviews = (db.sellerReviews || []).filter((r) => String(r.sellerId) === String(sellerId))
  const sum = reviews.reduce((total, r) => total + (Number(r.rating) || 0), 0)
  const rating = reviews.length ? Math.round((sum / reviews.length) * 10) / 10 : 0
  const productsCount = PRODUCT_COLLECTIONS.reduce(
    (total, collection) =>
      total +
      (db[collection] || []).filter(
        (p) => String(p.sellerId) === String(sellerId) && isPublicListing(p)
      ).length,
    0
  )
  db.sellers[index] = { ...db.sellers[index], rating, reviewsCount: reviews.length, productsCount }
  return db.sellers[index]
}

// A seller's own products, flattened with the collection they live in.
function sellerProducts(db, sellerId) {
  return PRODUCT_COLLECTIONS.flatMap((collection) =>
    (db[collection] || [])
      .filter((p) => String(p.sellerId) === String(sellerId))
      .map((p) => ({ ...p, collection }))
  )
}

// --- Seller registration & profile -----------------------------------------

app.post(
  '/api/seller/register',
  limiter({ name: 'seller-register', limit: 5, windowMs: 60 * 60 * 1000 }),
  (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const db = readDb()
  // The owner may switch the marketplace off entirely — then no new shop can be
  // opened, whatever the form posts.
  if (!sellerFeaturesEnabledOf(db)) {
    return res.status(403).json({ error: 'Реєстрацію продавців тимчасово вимкнено' })
  }
  const existing = sellerOfUser(db, user)
  if (existing) {
    return res.status(409).json({ error: 'Ви вже подали заявку продавця', seller: existing })
  }

  // A shop application is a public form behind a login — still worth a CAPTCHA,
  // so a scripted account cannot flood the owner's moderation queue.
  const captcha = consumeCaptcha(db, {
    captchaId: req.body?.captchaId,
    captchaAnswer: req.body?.captchaAnswer,
    ip: clientIp(req),
  })
  if (!captcha.ok) {
    writeDb(db)
    logSecurityEvent({ type: 'captcha_failed', subjectId: user.id, ip: clientIp(req), detail: 'seller register' })
    return res.status(400).json({ error: captcha.error, captchaRequired: true })
  }

  const name = String(req.body?.name || '').trim()
  const phone = String(req.body?.phone || '').trim()
  const city = String(req.body?.city || '').trim()
  const description = String(req.body?.description || '').trim()

  if (name.length < 2) return res.status(400).json({ error: 'Вкажіть назву магазину (мінімум 2 символи)' })
  if (!/^[+()\d\s-]{7,20}$/.test(phone)) return res.status(400).json({ error: 'Вкажіть коректний номер телефону' })
  if (city.length < 2) return res.status(400).json({ error: 'Вкажіть місто' })

  const seller = {
    id: randomUUID(),
    userId: user.id,
    name,
    slug: uniqueSellerSlug(db, name),
    phone,
    city,
    description,
    avatarUrl: String(req.body?.avatarUrl || ''),
    status: 'pending',
    rejectionReason: '',
    rating: 0,
    reviewsCount: 0,
    productsCount: 0,
    createdAt: new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
    lastSeenPath: '/seller/register',
  }

  db.sellers = [...(db.sellers || []), seller]
  const userIndex = (db.users || []).findIndex((u) => String(u.id) === String(user.id))
  if (userIndex !== -1) {
    db.users[userIndex] = { ...db.users[userIndex], role: 'seller', sellerId: seller.id }
  }
  writeDb(db)
  res.status(201).json({ seller, user: publicUser(db.users[userIndex]) })
  }
)

// The signed-in seller's own shop, products and orders — the cabinet's data.
app.get('/api/seller/me', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const seller = sellerOfUser(db, user)
  if (!seller) return res.json({ seller: null, products: [], orders: [] })

  const products = sellerProducts(db, seller.id)
  const productIds = new Set(products.map((p) => String(p.id)))
  const orders = (db.carts || []).filter((order) =>
    (order.items || []).some((line) => productIds.has(String(line.productId)))
  )

  res.json({ seller, products, orders })
})

app.patch('/api/seller/profile', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const index = (db.sellers || []).findIndex((s) => String(s.userId) === String(user.id))
  if (index === -1) return res.status(404).json({ error: 'Магазин не знайдено' })

  const seller = db.sellers[index]
  const next = { ...seller }

  if (req.body?.name !== undefined) {
    const value = String(req.body.name).trim()
    if (value.length < 2) return res.status(400).json({ error: 'Вкажіть назву магазину' })
    next.name = value
  }
  if (req.body?.phone !== undefined) {
    const value = String(req.body.phone).trim()
    if (!/^[+()\d\s-]{7,20}$/.test(value)) return res.status(400).json({ error: 'Вкажіть коректний номер телефону' })
    next.phone = value
  }
  if (req.body?.city !== undefined) next.city = String(req.body.city).trim()
  if (req.body?.description !== undefined) next.description = String(req.body.description).trim()
  if (req.body?.avatarUrl !== undefined) next.avatarUrl = String(req.body.avatarUrl)

  next.updatedAt = new Date().toISOString()
  db.sellers[index] = next
  writeDb(db)
  res.json(next)
})

// --- Seller products (create / edit / delete, always re-moderated) ----------

// Photo upload for a listing. The admin upload endpoint is guarded by the ADMIN
// token, which a seller never holds, so sellers get their own: the visitor
// session must belong to an APPROVED shop. Same multer instance, same /uploads
// folder, so a seller photo is served exactly like an owner photo.
app.post('/api/seller/upload', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const seller = sellerOfUser(db, user)
  if (!seller) return res.status(403).json({ error: 'Спочатку зареєструйтесь як продавець' })
  if (seller.status !== 'approved') {
    return res.status(403).json({ error: 'Магазин ще не підтверджено — фото можна додати після перевірки' })
  }

  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message })
    if (!req.file) return res.status(400).json({ error: 'Файл не отримано' })
    res.json({ url: `/uploads/${req.file.filename}`, filename: req.file.filename })
  })
})

app.get('/api/seller/products', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const seller = sellerOfUser(db, user)
  if (!seller) return res.json([])
  res.json(sellerProducts(db, seller.id))
})

app.post('/api/seller/products', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  if (!sellerFeaturesEnabledOf(db)) {
    return res.status(403).json({ error: 'Маркетплейс тимчасово вимкнено' })
  }
  const seller = sellerOfUser(db, user)
  if (!seller) return res.status(403).json({ error: 'Спочатку зареєструйтесь як продавець' })
  if (seller.status !== 'approved') {
    return res.status(403).json({ error: 'Ваш магазин ще не підтверджено — товар можна додати після перевірки' })
  }

  // A blocked account cannot publish anything, whatever the form posts.
  const blocked = blockFor(db, subjectOfUser(user, clientIp(req), deviceKeyOf(req)))
  if (blocked) {
    logSecurityEvent({ type: 'blocked_access', subjectId: user.id, ip: clientIp(req), detail: 'створення товару' })
    return res.status(403).json({ error: blockRefusal(blocked), blocked: true })
  }

  const collection = String(req.body?.collection || 'boxes')
  if (!PRODUCT_COLLECTIONS.includes(collection)) {
    return res.status(400).json({ error: 'Невідомий розділ каталогу' })
  }

  const name = String(req.body?.name || '').trim()
  const price = Number(req.body?.price)
  if (name.length < 3) return res.status(400).json({ error: 'Вкажіть назву товару (мінімум 3 символи)' })
  if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: 'Вкажіть ціну товару' })

  const description = String(req.body?.description || '').trim()

  // The automatic check: a clean listing goes live at once, anything suspicious
  // is saved with the reasons and waits for the owner in the panel.
  const screening = screenListing({
    email: user.email,
    phone: seller.phone,
    firstName: user.name,
    sellerName: seller.name,
    name,
    description,
    price,
  })

  const rows = db[collection] || []

  // The allowance is spent HERE, before anything is stored: the free two, then
  // whatever a package left. The check and the increment happen inside the same
  // synchronous read-modify-write as the listing itself, so two clicks in two
  // tabs cannot both slip under the limit — and a listing that fails to save
  // gives its publication back (see the catch below).
  const reserved = reservePublication(db, user, {
    deviceKeys: [deviceKeyOf(req)].filter(Boolean),
  })
  if (!reserved.ok) {
    return res.status(402).json({
      error: reserved.error,
      code: reserved.code,
      needsPlan: true,
      quota: reserved.state,
    })
  }

  const product = {
    id: randomUUID(),
    sellerId: seller.id,
    name,
    slug: uniqueProductSlug(rows, req.body?.slug || name),
    description,
    price,
    country: String(req.body?.country || '').trim(),
    city: String(req.body?.city || '').trim(),
    ...listingDetails(req.body),
    ...listingAttributes(req.body),
    specs: Array.isArray(req.body?.specs) ? req.body.specs.map(String).filter(Boolean) : [],
    images: Array.isArray(req.body?.images) ? req.body.images : [],
    video: Array.isArray(req.body?.video) ? req.body.video : [],
    inStock: req.body?.inStock !== false,
    featured: false,
    // A listing is ALWAYS published in the ordinary way. VIP and ТОП are paid
    // upgrades the seller buys afterwards, so a new row starts with no tier.
    promotionTier: 'none',
    promotionExpiresAt: '',
    moderationStatus: screening.status,
    moderationReasons: screening.reasons,
    moderationScore: screening.score,
    submittedAt: new Date().toISOString(),
    rejectionReason: '',
    // A listing submitted through the seller cabinet belongs to a visitor, so
    // the owner's «hide every visitor's listing» switch always reaches it.
    createdByAdmin: false,
    adminHidden: false,
    adminHiddenAt: null,
    createdAt: new Date().toISOString(),
  }

  try {
    db[collection] = [...rows, product]
    // The ledger line that says where this publication came from — the free two,
    // a package or a single publication bought earlier. Written in the same db
    // object as the listing, so the counter and its proof are saved in ONE write
    // and the rollback below stamps this very line instead of leaving it behind.
    recordPublication(db, user, reserved, {
      productId: product.id,
      collection,
      listingName: name,
    })
    if (screening.status === MODERATION.PENDING_REVIEW) {
      db.moderationLog = [
        {
          id: randomUUID(),
          listingId: product.id,
          listingName: product.name,
          collection,
          action: 'auto_pending',
          reasons: screening.reasons,
          score: screening.score,
          actor: 'auto',
          createdAt: new Date().toISOString(),
        },
        ...(db.moderationLog || []),
      ].slice(0, 500)
    }
    recalcSeller(db, seller.id)
    writeDb(db)
  } catch (error) {
    // Nothing was published, so the publication goes back to the allowance: a
    // save that failed must never cost the seller one of their listings, and
    // must never charge them twice when they try again.
    releasePublication(db, user, reserved)
    try {
      writeDb(db)
    } catch (ignored) {
      /* the disk itself is the problem — the answer below says so */
    }
    return res.status(500).json({ error: 'Не вдалося зберегти об’явлення. Спробуйте ще раз.' })
  }

  res.status(201).json({ ...product, collection, quota: reserved.state })
})

// Editing an approved product sends it back to moderation: otherwise a seller
// could get a harmless listing approved and then swap in anything.
app.patch('/api/seller/products/:id', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const seller = sellerOfUser(db, user)
  if (!seller) return res.status(403).json({ error: 'Спочатку зареєструйтесь як продавець' })

  for (const collection of PRODUCT_COLLECTIONS) {
    const rows = db[collection] || []
    const index = rows.findIndex(
      (row) => String(row.id) === String(req.params.id) && String(row.sellerId) === String(seller.id)
    )
    if (index === -1) continue

    const previous = rows[index]
    const next = { ...rows[index] }
    if (req.body?.name !== undefined) {
      const value = String(req.body.name).trim()
      if (value.length < 3) return res.status(400).json({ error: 'Вкажіть назву товару' })
      next.name = value
    }
    if (req.body?.price !== undefined) {
      const value = Number(req.body.price)
      if (!Number.isFinite(value) || value <= 0) return res.status(400).json({ error: 'Вкажіть ціну товару' })
      next.price = value
    }
    if (req.body?.description !== undefined) next.description = String(req.body.description).trim()
    if (req.body?.country !== undefined) next.country = String(req.body.country).trim()
    if (req.body?.city !== undefined) next.city = String(req.body.city).trim()
    if (req.body?.condition !== undefined) {
      next.condition = listingDetails({ condition: req.body.condition }).condition
    }
    if (req.body?.quantity !== undefined) {
      next.quantity = listingDetails({ quantity: req.body.quantity }).quantity
    }
    if (req.body?.delivery !== undefined) {
      next.delivery = listingDetails({ delivery: req.body.delivery }).delivery
    }
    if (req.body?.bargaining !== undefined) next.bargaining = req.body.bargaining !== false
    Object.assign(next, listingAttributes(req.body))
    if (req.body?.specs !== undefined) {
      next.specs = Array.isArray(req.body.specs) ? req.body.specs.map(String).filter(Boolean) : []
    }
    if (req.body?.images !== undefined) next.images = Array.isArray(req.body.images) ? req.body.images : []
    if (req.body?.video !== undefined) next.video = Array.isArray(req.body.video) ? req.body.video : []
    if (req.body?.inStock !== undefined) next.inStock = req.body.inStock !== false

    // An edit is screened again from scratch: a listing that was clean yesterday
    // can carry a phone number today.
    const screening = screenListing({
      email: user.email,
      phone: seller.phone,
      firstName: user.name,
      sellerName: seller.name,
      name: next.name,
      description: next.description,
      price: next.price,
    })

    next.moderationStatus = screening.status
    next.moderationReasons = screening.reasons
    next.moderationScore = screening.score
    next.submittedAt = new Date().toISOString()
    next.rejectionReason = ''
    next.updatedAt = new Date().toISOString()

    // A paid promotion survives an edit. The seller bought days, not a version
    // of the text — losing the ТОП badge because they fixed a typo would be
    // taking their money. The badge simply waits while the listing is reviewed.
    if (previous.promotedUntil) {
      next.promotedUntil = previous.promotedUntil
      next.promotionPlan = previous.promotionPlan
      next.promotionPlacement = previous.promotionPlacement
      next.promotedAt = previous.promotedAt
    }

    if (screening.status === MODERATION.PENDING_REVIEW) {
      db.moderationLog = [
        {
          id: randomUUID(),
          listingId: next.id,
          listingName: next.name,
          collection,
          action: 'auto_pending',
          reasons: screening.reasons,
          score: screening.score,
          actor: 'auto',
          createdAt: new Date().toISOString(),
        },
        ...(db.moderationLog || []),
      ].slice(0, 500)
    }

    rows[index] = next
    db[collection] = rows
    recalcSeller(db, seller.id)
    writeDb(db)
    return res.json({ ...next, collection })
  }

  res.status(404).json({ error: 'Товар не знайдено' })
})

app.delete('/api/seller/products/:id', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const seller = sellerOfUser(db, user)
  if (!seller) return res.status(403).json({ error: 'Спочатку зареєструйтесь як продавець' })

  for (const collection of PRODUCT_COLLECTIONS) {
    const rows = db[collection] || []
    const next = rows.filter(
      (row) => !(String(row.id) === String(req.params.id) && String(row.sellerId) === String(seller.id))
    )
    if (next.length === rows.length) continue
    db[collection] = next
    // The publication stays spent: deleting a listing never opens the free
    // allowance again. The ledger line is only stamped, so the panel can still
    // explain months later where that publication went.
    noteListingRemoved(db, req.params.id)
    recalcSeller(db, seller.id)
    writeDb(db)
    return res.status(204).end()
  }

  res.status(404).json({ error: 'Товар не знайдено' })
})

// --- Promoting a listing ---------------------------------------------------
//
// A seller pushes one of their own listings to the top of its section for a few
// days. The plans and the placements come from src/lib/promotions.js, so the
// dialog, the cabinet and these routes agree on the price and the length.
//
// A promotion is recorded twice on purpose: as a row in `promotions` (the
// history the seller sees in the cabinet) and as `promotedUntil` on the listing
// itself (what the catalog reads to sort and to draw the ТОП badge).

// One of the seller's own listings, wherever it lives.
function findSellerProduct(db, sellerId, productId) {
  for (const collection of PRODUCT_COLLECTIONS) {
    const rows = db[collection] || []
    const index = rows.findIndex(
      (row) => String(row.id) === String(productId) && String(row.sellerId) === String(sellerId)
    )
    if (index !== -1) return { collection, rows, index, product: rows[index] }
  }
  return null
}

app.post('/api/seller/products/:id/promote', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const seller = sellerOfUser(db, user)
  if (!seller) return res.status(403).json({ error: 'Спочатку зареєструйтесь як продавець' })

  // The same paid path as the cabinet: a promotion is never switched on for
  // free, whichever door the request came through. A tier (VIP / ТОП) is the
  // current way to buy; the old plan + placement pair still works for rows
  // bought before the tiers existed.
  const tierId = String(req.body?.tier || '').trim()
  const result = tierId
    ? payTierPromotionFromWallet(db, user, seller, req.params.id, tierId, req.body?.days, req.body?.idempotencyKey)
    : (() => {
        const plan = planById(req.body?.plan)
        if (!plan) return { status: 400, body: { error: 'Оберіть VIP або ТОП' } }
        const placement = placementById(req.body?.placement)
        return payPromotionFromWallet(
          db,
          user,
          seller,
          req.params.id,
          plan,
          placement,
          req.body?.idempotencyKey
        )
      })()

  if (result.status !== 201 && result.status !== 202) {
    return res.status(result.status).json(result.body)
  }

  writeDb(db)
  res.status(result.status).json(result.body)
})

// The seller's own promotions, newest first, with the status they have RIGHT
// NOW — a stored «active» row whose end date has passed reads as «expired».
app.get('/api/seller/promotions', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const rows = (db.promotions || [])
    .filter((promotion) => String(promotion.userId) === String(user.id))
    .map((promotion) => ({ ...promotion, status: liveStatus(promotion) }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  res.json(rows)
})

app.post('/api/seller/promotions/:id/cancel', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const index = (db.promotions || []).findIndex(
    (promotion) =>
      String(promotion.id) === String(req.params.id) && String(promotion.userId) === String(user.id)
  )
  if (index === -1) return res.status(404).json({ error: 'Просування не знайдено' })

  const promotion = {
    ...db.promotions[index],
    status: 'cancelled',
    cancelledAt: new Date().toISOString(),
  }
  db.promotions[index] = promotion

  // The badge disappears from the listing at the same moment. Only the window
  // of the placement that was cancelled is cleared: the other storey, if the
  // seller bought it too, keeps running.
  const found = findSellerProduct(db, promotion.sellerId, promotion.listingId)
  if (found && String(found.product.promotedUntil) === String(promotion.endAt)) {
    const cancelledKind = String(promotion.tier || promotion.placement || '').toLowerCase()
    found.rows[found.index] = {
      ...found.product,
      promotedUntil: null,
      promotionTier: 'none',
      promotionExpiresAt: '',
      promotionPlan: '',
      promotionPlacement: '',
      ...(cancelledKind === 'vip' ? { vipUntil: null } : { topUntil: null }),
    }
    db[found.collection] = found.rows
  }

  writeDb(db)
  res.json({ ...promotion, status: liveStatus(promotion) })
})

// --- Promotion settings -----------------------------------------------------
//
// The owner's prices for the two paid tiers (VIP and ТОП) and the bonus on a
// top-up. ONE row in `promotionSettings` holds all of it, so the home page, the
// promotion dialog, the top-up form and the routes that charge for a tier can
// never disagree about what something costs.
//
// Reading is PUBLIC: a visitor has to see the price before signing in, and the
// home page has to know which rows to draw. Writing is the owner's decision and
// needs the admin token.

const PROMOTION_SETTINGS = 'promotionSettings'

/** The stored settings, in the one shape the whole site reads. */
function promotionSettingsOf(db) {
  const rows = db[PROMOTION_SETTINGS] || []
  const row = rows.find((item) => String(item?.id) === PROMOTION_SETTINGS_ID) || rows[0] || {}
  return normalizePromotionSettings(row)
}

/**
 * What ONE purchase of a paid row costs, priced from the owner's price list.
 *
 * VIP and ТОП are sold in LENGTHS, so a purchase is a pair: the row and the
 * number of days. `tierQuote()` reads that pair from the price list the panel
 * edits (РЕКЛАМА › Ціни та тарифи) — the same function the selling sheet calls —
 * and falls back to the older settings row only for a project whose price list
 * has never been filled in. So a price saved in the panel is the price charged
 * here, and a length the owner switched off cannot be bought at all.
 *
 * Returns null for an unknown row, and `onSale: false` with a sentence in
 * `reason` when the row — or that one length of it — is not for sale.
 */
function tierQuoteOf(db, tierId, requestedDays = 0) {
  const { seeded, state } = loadPromotionPricing(db)
  // An empty price list is not «free»: until the owner has a list, the older
  // settings row keeps answering, so installing this screen changes no price.
  return tierQuote(promotionSettingsOf(db), seeded ? state : null, tierId, requestedDays)
}

/**
 * The owner's top-up bonus, in the shape the wallet screens already speak.
 *
 * There is exactly ONE campaign — the percentage the owner sets in the panel
 * («+2 % до поповнення»). It is stored in `promotionSettings`, so switching it
 * off there switches it off on every screen at once: the banner, the form, the
 * cabinet and the route that credits the money all read this one row.
 *
 * Returns null when the campaign is off, so nothing promises a bonus the server
 * would not credit.
 */
function topupBonusPromotionOf(db) {
  const settings = promotionSettingsOf(db)
  if (!settings.topupBonusEnabled || settings.topupBonusPercent <= 0) return null
  return {
    id: 'topup-bonus',
    title: `+${settings.topupBonusPercent} % до поповнення балансу`,
    description:
      'Поповніть баланс — і отримайте більше грошей на просування своїх об’явлень. Бонус зараховується разом із поповненням, витратити його можна так само, як і звичайні гроші.',
    bonusType: 'percent',
    bonusValue: settings.topupBonusPercent,
    minTopup: 0,
    maxBonus: 0,
    active: true,
    startsAt: '',
    endsAt: '',
  }
}

/**
 * Validate what the panel sent. Returns { settings } or { error }.
 *
 * The numbers are checked here rather than clamped silently: an owner who types
 * «0 днів» or «−50 ₴» gets a sentence explaining what is wrong, instead of a
 * tier that quietly sells nothing.
 */
function preparePromotionSettings(input = {}, previous = {}) {
  const merged = { ...previous, ...input }

  const price = (key, label) => {
    const value = Math.round(Number(merged[key]))
    if (!Number.isFinite(value) || value < 0) return { error: `${label}: вкажіть ціну числом` }
    if (value > 100000) return { error: `${label}: ціна завелика — максимум 100 000 ₴` }
    return { value }
  }
  const days = (key, label) => {
    const value = Math.round(Number(merged[key]))
    if (!Number.isFinite(value) || value < 1) return { error: `${label}: термін — від 1 дня` }
    if (value > 365) return { error: `${label}: термін — не більше 365 днів` }
    return { value }
  }

  const vipPrice = price('vipPrice', 'VIP')
  if (vipPrice.error) return vipPrice
  const vipDays = days('vipDurationDays', 'VIP')
  if (vipDays.error) return vipDays
  const topPrice = price('topPrice', 'ТОП')
  if (topPrice.error) return topPrice
  const topDays = days('topDurationDays', 'ТОП')
  if (topDays.error) return topDays

  const bonusPercent = Math.round(Number(merged.topupBonusPercent))
  if (!Number.isFinite(bonusPercent) || bonusPercent < 0 || bonusPercent > 100) {
    return { error: 'Бонус за поповнення: вкажіть відсоток від 0 до 100' }
  }
  const bonusEnabled = merged.topupBonusEnabled === true
  if (bonusEnabled && bonusPercent <= 0) {
    return { error: 'Увімкнений бонус не може бути 0 % — вкажіть відсоток або вимкніть акцію' }
  }

  return {
    settings: normalizePromotionSettings({
      id: PROMOTION_SETTINGS_ID,
      vipEnabled: merged.vipEnabled === true,
      vipPrice: vipPrice.value,
      vipDurationDays: vipDays.value,
      topEnabled: merged.topEnabled === true,
      topPrice: topPrice.value,
      topDurationDays: topDays.value,
      topupBonusEnabled: bonusEnabled,
      topupBonusPercent: bonusPercent,
      updatedAt: new Date().toISOString(),
    }),
  }
}

// The prices and the running bonus — public, never cached: the owner switches a
// campaign on and every visitor must see it on the next page load.
app.get('/api/promotion-settings', (req, res) => {
  res.set('Cache-Control', 'no-store')
  res.json(promotionSettingsOf(readDb()))
})

// The owner edits the prices, the durations and the top-up bonus.
app.patch('/api/admin/promotion-settings', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const current = promotionSettingsOf(db)
  const prepared = preparePromotionSettings(req.body || {}, current)
  if (prepared.error) return res.status(400).json({ error: prepared.error })

  const next = prepared.settings
  db[PROMOTION_SETTINGS] = [
    next,
    ...(db[PROMOTION_SETTINGS] || []).filter((row) => String(row?.id) !== PROMOTION_SETTINGS_ID),
  ]
  writeDb(db)
  res.json(next)
})

// --- Wallet -----------------------------------------------------------------
//
// Every visitor has a balance. It is topped up from the cabinet and spent on
// promoting their own listings — nothing else touches it.
//
// The money lives in two collections: `wallets` (one row per account, holding
// the current balance) and `walletTransactions` (an append-only history). The
// balance is ALWAYS written together with the transaction that changed it, so
// the history and the balance can never drift apart.
//
// Both collections are private: a visitor reads their own through /api/me/wallet
// below, which answers for the signed-in account alone, and the owner reads all
// of them in the panel.

const WALLETS = 'wallets'
const WALLET_TX = 'walletTransactions'
const TOPUP_PROMOTIONS = 'topupPromotions'
// A top-up is a REAL bank transfer to the owner's card, so it cannot credit
// itself: the visitor asks, transfers the money, and the owner confirms the
// arrival in the panel. `topupRequests` is that queue, `topupSettings` holds the
// card the money goes to.
const TOPUP_REQUESTS = 'topupRequests'
const TOPUP_SETTINGS = 'topupSettings'

// The statuses a request moves through. `pending` = the visitor has the
// requisites but has not said they paid; `claimed` = they say they paid and the
// owner has to check the bank; `approved` = the money is on the balance.
const TOPUP_REQUEST_OPEN = ['pending', 'claimed']
const MAX_OPEN_TOPUP_REQUESTS = 5

/** The card a top-up goes to, as the panel stores it. */
function topupSettingsOf(db) {
  const row = (db[TOPUP_SETTINGS] || [])[0] || {}
  return {
    id: row.id || 'topup',
    cardNumber: String(row.cardNumber || ''),
    cardHolder: String(row.cardHolder || ''),
    iban: String(row.iban || ''),
    bank: String(row.bank || ''),
    instructions: String(row.instructions || ''),
    note: String(row.note || ''),
    enabled: row.enabled !== false,
  }
}

/** A short code the visitor writes in the payment comment, so the owner can
 *  match a transfer on the bank statement to a request. */
function topupCode(db) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  for (let attempt = 0; attempt < 25; attempt += 1) {
    let code = ''
    for (const byte of randomBytes(6)) code += alphabet[byte % alphabet.length]
    const full = `BA-${code}`
    if (!(db[TOPUP_REQUESTS] || []).some((row) => row.code === full)) return full
  }
  return `BA-${randomUUID().slice(0, 6).toUpperCase()}`
}

/** One of the visitor's own top-up requests, or null. */
function ownTopupRequest(db, user, id) {
  return (
    (db[TOPUP_REQUESTS] || []).find(
      (row) => String(row.id) === String(id) && String(row.userId) === String(user.id)
    ) || null
  )
}

function walletOf(db, userId) {
  const rows = db[WALLETS] || []
  const found = rows.find((row) => String(row.userId) === String(userId))
  if (found) return found
  const now = new Date().toISOString()
  return {
    id: randomUUID(),
    userId: String(userId),
    balance: 0,
    currency: 'UAH',
    createdAt: now,
    updatedAt: now,
  }
}

function saveWallet(db, wallet) {
  const rows = db[WALLETS] || []
  const next = {
    ...wallet,
    balance: Math.max(0, Math.round(Number(wallet.balance) || 0)),
    updatedAt: new Date().toISOString(),
  }
  const index = rows.findIndex((row) => String(row.id) === String(next.id))
  if (index === -1) db[WALLETS] = [...rows, next]
  else {
    rows[index] = next
    db[WALLETS] = rows
  }
  return next
}

function pushWalletTransaction(db, entry) {
  const row = { id: randomUUID(), createdAt: new Date().toISOString(), ...entry }
  db[WALLET_TX] = [row, ...(db[WALLET_TX] || [])].slice(0, 5000)
  return row
}

// --- Telling the owner that money has arrived -------------------------------
//
// The transport (queue, dedupe journal, retries, error log) lives in
// server-telegram.js. What is here is the ONE place a top-up becomes a message
// on the owner's phone: `notifyConfirmedTopup()` is called only after the
// balance has been written, so a request that is still waiting a transfer, was
// refused or was cancelled can never be announced as money.

/** «1 500 ₴» — the shape every message and the panel use. */
const hryvnia = (value) => `${Math.max(0, Math.round(Number(value) || 0)).toLocaleString('uk-UA')} ₴`

/** «12.11.2026, 14:32» in Kyiv time, like every other date the bot writes. */
function kyivStamp(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('uk-UA', {
    timeZone: 'Europe/Kyiv',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date)
  const pick = (type) => parts.find((part) => part.type === type)?.value || ''
  return `${pick('day')}.${pick('month')}.${pick('year')}, ${pick('hour')}:${pick('minute')}`
}

/**
 * Announce one CONFIRMED top-up: the visitor, the amount, the operation id, the
 * balance after it and the moment it happened.
 *
 * Called after the database write, so a Telegram problem can never undo a
 * credit. The dedupe key is the top-up request's own id: approving the same
 * request twice, replaying a request or restarting the server between the write
 * and the send all end in exactly one message.
 */
function notifyConfirmedTopup(deps, { request, wallet, baseUrl = '' } = {}) {
  if (!request?.id) return null
  const db = deps.readDb()
  const user =
    (db.users || []).find((row) => String(row.id) === String(request.userId)) || null
  const nickname = String(request.userLogin || user?.login || '').trim()
  const person = String(request.userName || user?.name || '').trim()
  const who = nickname
    ? `@${nickname}${person && person !== nickname ? ` (${person})` : ''}`
    : person || request.userEmail || 'акаунт без імені'

  const amount = Math.max(0, Math.round(Number(request.amount) || 0))
  const bonus = Math.max(0, Math.round(Number(request.bonus) || 0))
  const credited = Math.max(0, Math.round(Number(request.credited) || amount + bonus))
  const balance = Math.max(0, Math.round(Number(wallet?.balance) || 0))

  const lines = [
    '💰 Баланс поповнено.',
    '',
    `Користувач: ${who}`,
    `ID акаунта: ${String(request.userId || '')}`,
    `Сума поповнення: ${hryvnia(amount)}`,
  ]
  if (bonus > 0) {
    lines.push(`Бонус за акцією${request.promotionTitle ? ` «${request.promotionTitle}»` : ''}: +${hryvnia(bonus)}`)
    lines.push(`Зараховано на баланс: ${hryvnia(credited)}`)
  }
  lines.push(`Новий баланс: ${hryvnia(balance)}`)
  lines.push(`Спосіб оплати: ${String(request.methodLabel || request.method || 'Переказ')}`)
  lines.push(`ID операції: ${String(request.id)}`)
  if (request.code) lines.push(`Код платежу: ${String(request.code)}`)
  lines.push(`Дата та час: ${kyivStamp(request.decidedAt || new Date().toISOString())}`)
  const base = String(baseUrl || '').replace(/\/+$/, '')
  if (base) lines.push(`Історія: ${base}/admin`)

  return enqueueNotification(deps, {
    eventType: 'balance_topup',
    entityType: 'topupRequest',
    entityId: String(request.id),
    userId: String(request.userId || ''),
    title: 'Поповнення балансу',
    text: lines.join('\n'),
    dedupeKey: `balance_topup:${request.id}`,
    createdAt: request.decidedAt || new Date().toISOString(),
  })
}

// --- Card payments ----------------------------------------------------------
//
// The balance pays first. When it is empty or short, the purchase falls back to
// a transfer to the shop's card — and a transfer cannot confirm itself, because
// the site never sees the bank statement. So every card payment becomes a row in
// `paymentRequests`: the buyer transfers the money and says they paid, and the
// owner checks the bank and confirms. Confirming is the ONLY place a card
// payment turns into money or finishes an order.
//
// One queue holds all three kinds (a top-up, an order, a promotion), told apart
// by `kind`. The top-up requests keep their own collection and their own screen
// — they were here first and the owner knows them — so this engine only handles
// orders and promotions, and the panel shows both queues side by side.

const PAYMENT_REQUESTS = 'paymentRequests'

/** A short code the buyer writes in the payment comment, so the owner can match
 *  a transfer on the bank statement to a request. */
function paymentReference(db) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  for (let attempt = 0; attempt < 25; attempt += 1) {
    let code = ''
    for (const byte of randomBytes(6)) code += alphabet[byte % alphabet.length]
    const full = `BA-${code}`
    if (!(db[PAYMENT_REQUESTS] || []).some((row) => row.reference === full)) return full
  }
  return `BA-${randomUUID().slice(0, 6).toUpperCase()}`
}

/** One of the visitor's own card payments, or null. */
function ownPaymentRequest(db, user, id) {
  return (
    (db[PAYMENT_REQUESTS] || []).find(
      (row) => String(row.id) === String(id) && String(row.userId) === String(user.id)
    ) || null
  )
}

/**
 * Open a card payment for a purchase the balance could not cover.
 *
 * Returns the stored request, which carries everything the buyer needs to make
 * the transfer: the amount, the card, the reference code and what the payment
 * is for. NOTHING is credited and nothing is activated here — the owner's
 * confirmation does that (see /api/admin/payment-requests/:id/confirm).
 */
function createPaymentRequest(db, user, { kind, amount, refId = '', title = '', meta = {} }) {
  const settings = topupSettingsOf(db)
  const now = new Date().toISOString()
  const request = {
    id: randomUUID(),
    kind: String(kind),
    kindLabel: PAYMENT_KINDS[kind]?.label || 'Оплата',
    reference: paymentReference(db),
    userId: user.id,
    userName: user.name || '',
    userEmail: user.email || '',
    amount: Math.max(0, Math.round(Number(amount) || 0)),
    title: String(title || ''),
    refId: String(refId || ''),
    status: 'pending',
    cardNumber: settings.cardNumber,
    cardHolder: settings.cardHolder,
    iban: settings.iban || '',
    createdAt: now,
    claimedAt: null,
    decidedAt: null,
    decidedBy: '',
    note: '',
    ...meta,
  }
  db[PAYMENT_REQUESTS] = [request, ...(db[PAYMENT_REQUESTS] || [])].slice(0, 3000)
  return request
}

/** The card a payment goes to, as the buyer has to see it. */
const paymentCardOf = (db) => {
  const settings = topupSettingsOf(db)
  return {
    cardNumber: settings.cardNumber,
    cardHolder: settings.cardHolder,
    iban: settings.iban || '',
    bank: settings.bank,
    instructions: settings.instructions,
    note: settings.note,
    enabled: settings.enabled,
  }
}

const liveTopupPromotions = (db) =>
  (db[TOPUP_PROMOTIONS] || []).filter((promotion) => promotionLive(promotion))

/** Only one bonus may run at a time: switching one on switches the rest off. */
function deactivateOtherPromotions(db, keepId) {
  db[TOPUP_PROMOTIONS] = (db[TOPUP_PROMOTIONS] || []).map((promotion) =>
    String(promotion.id) === String(keepId) ? promotion : { ...promotion, active: false }
  )
}

/** Validate a top-up promotion from the panel. Returns { promotion } or { error }. */
function prepareTopupPromotion(input = {}, previous = {}) {
  const merged = { ...previous, ...input }
  const title = String(merged.title || '').trim()
  if (title.length < 3) return { error: 'Вкажіть назву акції (мінімум 3 символи)' }
  const bonusType = merged.bonusType === 'fixed' ? 'fixed' : 'percent'
  const bonusValue = Number(merged.bonusValue)
  if (!Number.isFinite(bonusValue) || bonusValue <= 0) {
    return { error: 'Вкажіть розмір бонусу — число більше нуля' }
  }
  if (bonusType === 'percent' && bonusValue > 100) {
    return { error: 'Відсоток бонусу не може бути більшим за 100' }
  }
  const minTopup = Math.max(0, Math.round(Number(merged.minTopup) || 0))
  return {
    promotion: {
      title,
      description: String(merged.description || '').trim(),
      bonusType,
      bonusValue,
      minTopup,
      maxBonus: Math.max(0, Math.round(Number(merged.maxBonus) || 0)),
      active: merged.active === true,
      startsAt: merged.startsAt || '',
      endsAt: merged.endsAt || '',
    },
  }
}

/** One of the visitor's own listings, wherever it lives in the catalog. */
function findOwnedListing(db, user, seller, listingId) {
  if (!listingId) return null
  for (const collection of PRODUCT_COLLECTIONS) {
    const rows = db[collection] || []
    const index = rows.findIndex((row) => {
      if (String(row.id) !== String(listingId)) return false
      if (seller && String(row.sellerId) === String(seller.id)) return true
      return String(row.userId || '') === String(user.id)
    })
    if (index !== -1) return { collection, rows, index, product: rows[index] }
  }
  return null
}

/**
 * «Це замовлення вже оплачене?» — the guard that makes one order one charge.
 *
 * The attempt key below protects a repeated click, a retry after a timeout and
 * a second tab while the key lives; but the key dies with the page. A seller who
 * reloads the receipt gets a fresh one, and two tabs of the same order send two
 * different ones — and the balance used to be debited twice for the same
 * service, with the same placement bought for twice the time. What makes an
 * order an order is not the key, it is the purchase itself: the same listing,
 * the same service, the same length. A row for it that was already paid for —
 * by the balance OR by a confirmed transfer — means the money has left, so the
 * second press must be answered with that purchase instead of a second charge.
 *
 * The window is deliberately short: extending a running placement by buying the
 * same row for the same length again is a real purchase, but nobody does it in
 * the same quarter of an hour as the first one.
 */
const REPEAT_PURCHASE_WINDOW_MS = 15 * 60 * 1000

function alreadyPaidPromotion(db, userId, listingId, { tier = '', plan = '', days = 0 } = {}) {
  const since = Date.now() - REPEAT_PURCHASE_WINDOW_MS
  const rows = Array.isArray(db.promotions) ? db.promotions : []
  const wantedDays = Math.round(Number(days) || 0)

  return (
    rows.find((row) => {
      if (String(row.userId || '') !== String(userId)) return false
      if (String(row.listingId || '') !== String(listingId || '')) return false
      // Paid — from the wallet or from a confirmed transfer. An unpaid request
      // is not a payment and never blocks a purchase.
      if (String(row.paymentStatus || '') !== 'paid') return false
      if (tier) {
        if (String(row.tier || '') !== String(tier)) return false
      } else if (String(row.plan || '') !== String(plan || '')) {
        return false
      }
      if (wantedDays > 0 && Math.round(Number(row.days) || 0) !== wantedDays) return false
      const paidAt = new Date(row.createdAt || 0).getTime()
      return Number.isFinite(paidAt) && paidAt >= since
    }) || null
  )
}

/**
 * Close the transfers a purchase no longer needs.
 *
 * A seller may open a card request for a service, then top the balance up and
 * pay from it. The transfer would then pay for a service that is already paid
 * for, so every open request for THIS listing is closed in the same write that
 * takes the money — one service is never paid twice, by one method or by two.
 * The match is structural (`match`), because a paid row and a plan placement
 * name their request with different fields.
 */
function closeOpenRequestsFor(db, userId, listingId, match, note) {
  const now = new Date().toISOString()
  db[PAYMENT_REQUESTS] = (db[PAYMENT_REQUESTS] || []).map((row) =>
    String(row.userId) === String(userId) &&
    String(row.kind) === 'promotion' &&
    String(row.refId) === String(listingId) &&
    isOpenPayment(row) &&
    match(row)
      ? {
          ...row,
          status: 'cancelled',
          decidedAt: now,
          decidedBy: 'system',
          note: note || 'Оплачено з балансу — заявку на переказ закрито',
        }
      : row
  )
}

/**
 * Buy a promotion for one of the visitor's own listings.
 *
 * ONE implementation for both doors — the listing page and the cabinet — so a
 * promotion can never be switched on without the money leaving the wallet.
 *
 * The balance goes first: when it covers the price the money is deducted, the
 * expense is written to the history and the promotion starts at once. When the
 * balance is empty or short the purchase falls back to a card transfer: a
 * payment request is opened and the promotion waits for the owner's
 * confirmation — it is NOT activated, because no money has arrived yet.
 *
 * Returns { status, body }.
 */
function payPromotionFromWallet(db, user, seller, listingId, plan, placement, idempotencyKey = '') {
  // ONE CHARGE PER ATTEMPT — the same two guards the paid rows have: the key the
  // receipt page sends with the click (a double tap, a retry, a second tab), and
  // the order itself (a reload that lost the key). Neither names a price: the
  // money, the length and the campaign are re-read below exactly as on the first
  // call.
  const attemptKey = String(idempotencyKey || '').trim().slice(0, 120)
  if (attemptKey) {
    const done = (db.promotions || []).find(
      (row) =>
        String(row.idempotencyKey || '') === attemptKey && String(row.userId) === String(user.id)
    )
    if (done) {
      return {
        status: 201,
        body: { promotion: done, duplicate: true, wallet: walletOf(db, user.id) },
      }
    }
  }

  const found = findOwnedListing(db, user, seller, String(listingId || ''))
  if (!found) return { status: 404, body: { error: 'Об’явлення не знайдено' } }
  if (!isPublicListing(found.product)) {
    return { status: 400, body: { error: 'Спочатку дочекайтесь публікації об’явлення' } }
  }

  // The same order, paid moments ago — by the balance or by a confirmed
  // transfer. The money has already left; the answer is that purchase.
  const paidBefore = alreadyPaidPromotion(db, user.id, found.product.id, {
    plan: plan.id,
    days: plan.days,
  })
  if (paidBefore) {
    return {
      status: 201,
      body: {
        promotion: paidBefore,
        duplicate: true,
        product: { ...found.product, collection: found.collection },
        wallet: walletOf(db, user.id),
      },
    }
  }

  const wallet = walletOf(db, user.id)
  const balance = Math.max(0, Number(wallet.balance) || 0)
  const price = Math.max(0, Number(plan.price) || 0)

  // --- The balance is short: hand the purchase to the card flow -------------
  if (choosePaymentMethod(balance, price) === 'card') {
    const request = createPaymentRequest(db, user, {
      kind: 'promotion',
      amount: price,
      refId: found.product.id,
      title: found.product.name,
      meta: {
        collection: found.collection,
        plan: plan.id,
        days: plan.days,
        placement: placement.id,
        sellerId: found.product.sellerId || seller?.id || '',
      },
    })
    return {
      status: 202,
      body: {
        needsPayment: true,
        paymentMethod: 'card',
        request,
        card: paymentCardOf(db),
        balance,
        price,
        shortfall: shortfallFor(balance, price),
      },
    }
  }

  const now = new Date()
  // Extending a live promotion adds the days to what is left, so the visitor
  // never loses the time they already paid for.
  const currentUntil = found.product.promotedUntil
    ? new Date(found.product.promotedUntil).getTime()
    : 0
  const startAt = currentUntil > now.getTime() ? new Date(currentUntil) : now
  const endAt = promotionEnd(startAt.toISOString(), plan.days)

  const promotion = {
    id: randomUUID(),
    listingId: found.product.id,
    listingName: found.product.name,
    collection: found.collection,
    userId: user.id,
    sellerId: found.product.sellerId || seller?.id || '',
    plan: plan.id,
    days: plan.days,
    placement: placement.id,
    price,
    // The key of the attempt that bought this row, so a repeated request is
    // recognised for as long as the purchase exists (see the top of this
    // function), exactly like a paid row.
    ...(attemptKey ? { idempotencyKey: attemptKey } : {}),
    paidFrom: 'wallet',
    paymentMethod: 'balance',
    paymentStatus: 'paid',
    status: 'active',
    startAt: startAt.toISOString(),
    endAt,
    createdAt: now.toISOString(),
  }

  // A transfer opened earlier for this very placement is closed in the same
  // write: the service is paid once, and the owner is never asked to confirm
  // money for something already paid for from the balance.
  closeOpenRequestsFor(
    db,
    user.id,
    found.product.id,
    (row) => String(row.plan || '') === String(plan.id)
  )

  found.rows[found.index] = {
    ...found.product,
    promotedUntil: endAt,
    promotionPlan: plan.id,
    promotionPlacement: placement.id,
    promotedAt: now.toISOString(),
  }
  db[found.collection] = found.rows

  const nextBalance = balance - price
  const transaction = pushWalletTransaction(db, {
    userId: user.id,
    type: 'expense',
    amount: price,
    balanceAfter: nextBalance,
    description: `Просування «${found.product.name}» · ${plan.label}`,
    listingId: found.product.id,
    planId: plan.id,
    placement: placement.id,
  })
  const saved = saveWallet(db, { ...wallet, balance: nextBalance })
  db.promotions = [promotion, ...(db.promotions || [])]

  return {
    status: 201,
    body: {
      promotion,
      product: { ...found.rows[found.index], collection: found.collection },
      wallet: saved,
      transaction,
    },
  }
}

/**
 * Buy one of the two paid tiers — VIP or ТОП — for one of the visitor's own
 * listings.
 *
 * The price and the length are NEVER taken from the request as a number: the
 * pair (row, days) is priced by `tierQuoteOf()` from the owner's price list, so
 * a seller can never buy the VIP row for 1 ₴, a length the owner switched off
 * cannot be bought, and a row switched off anywhere is refused. `requestedDays`
 * only says WHICH length the seller picked — the price of that length comes from
 * the price list, not from the browser.
 *
 * The balance goes first. When it is empty or short, a card payment is opened
 * and the tier waits for the owner's confirmation — it is NOT activated,
 * because no money has arrived yet.
 *
 * Returns { status, body }.
 */
function payTierPromotionFromWallet(db, user, seller, listingId, tierId, requestedDays = 0, idempotencyKey = '') {
  // ONE CHARGE PER ATTEMPT. The page sends a key with the purchase, so the same
  // click twice — a double tap, a retry after a timeout, a second tab — is
  // answered with the purchase that already happened instead of a second
  // deduction. The key never names a price: the tier, the length, the campaign
  // and the balance are re-read below exactly as on the first call.
  const attemptKey = String(idempotencyKey || '').trim().slice(0, 120)
  if (attemptKey) {
    const done = (db.promotions || []).find(
      (row) =>
        String(row.idempotencyKey || '') === attemptKey &&
        String(row.userId) === String(user.id)
    )
    if (done) {
      return {
        status: 201,
        body: { promotion: done, duplicate: true, wallet: walletOf(db, user.id) },
      }
    }
  }

  const tier = tierQuoteOf(db, tierId, requestedDays)
  if (!tier) return { status: 400, body: { error: 'Оберіть VIP або ТОП' } }
  if (!tier.onSale) {
    return {
      status: 400,
      body: { error: tier.reason || `Ряд ${tier.label} зараз не продається` },
    }
  }

  const found = findOwnedListing(db, user, seller, String(listingId || ''))
  if (!found) return { status: 404, body: { error: 'Об’явлення не знайдено' } }
  if (!isPublicListing(found.product)) {
    return { status: 400, body: { error: 'Спочатку дочекайтесь публікації об’явлення' } }
  }

  // THE SAME ORDER IS ALREADY PAID FOR. A reloaded receipt carries a new attempt
  // key and a second tab carries a different one, so the key alone cannot stop
  // a double charge; the purchase can. A paid row of this very row and length,
  // written moments ago — by the balance or by a confirmed transfer — is
  // answered with itself and the money stays where it is.
  const paidBefore = alreadyPaidPromotion(db, user.id, found.product.id, {
    tier: tier.id,
    days: tier.days,
  })
  if (paidBefore) {
    return {
      status: 201,
      body: {
        promotion: paidBefore,
        duplicate: true,
        product: { ...found.product, collection: found.collection },
        wallet: walletOf(db, user.id),
      },
    }
  }

  const wallet = walletOf(db, user.id)
  const balance = Math.max(0, Number(wallet.balance) || 0)
  // A running campaign on THIS service (РЕКЛАМА › Акції та знижки) is applied
  // here: the price list's price is the base, the campaign is the discount, and
  // the difference is what the seller pays — one discount at most, chosen by
  // `quoteAdPrice()`. The base price is never taken from the request, so neither
  // the discount nor the price can be chosen by the browser.
  const adQuote = quoteAdPrice(db, {
    serviceKey: tier.id,
    planId: `${tier.id}-${tier.days}`,
    days: tier.days,
    basePrice: Math.max(0, Number(tier.price) || 0),
  })
  const price = adQuote.finalPrice
  const priceSnapshot = adSnapshotFor(adQuote, { kind: 'promotion' })

  // --- The balance is short: hand the purchase to the card flow -------------
  if (choosePaymentMethod(balance, price) === 'card') {
    // A transfer for this very service may already be open (the seller pressed
    // the button, closed the tab and came back). Then THAT request is answered:
    // one service never has two transfers waiting for the same money.
    const waiting = (db[PAYMENT_REQUESTS] || []).find(
      (row) =>
        String(row.userId) === String(user.id) &&
        String(row.kind) === 'promotion' &&
        String(row.refId) === String(found.product.id) &&
        String(row.tier || '') === String(tier.id) &&
        Math.round(Number(row.amount) || 0) === price &&
        isOpenPayment(row)
    )
    const request =
      waiting ||
      createPaymentRequest(db, user, {
        kind: 'promotion',
        amount: price,
        refId: found.product.id,
        title: found.product.name,
        meta: {
          collection: found.collection,
          tier: tier.id,
          days: tier.days,
          sellerId: found.product.sellerId || seller?.id || '',
          // What was quoted — the card page prints it and the owner's confirmation
          // activates the placement at this very price.
          priceSnapshot,
        },
      })
    // The price actually charged is kept with the order, so a campaign that ends
    // tomorrow does not rewrite what this buyer was charged today.
    recordAdPriceSnapshot(db, { ...priceSnapshot, orderId: request.id })
    return {
      status: 202,
      body: {
        needsPayment: true,
        paymentMethod: 'card',
        request,
        card: paymentCardOf(db),
        balance,
        price,
        basePrice: adQuote.basePrice,
        discountAmount: adQuote.discountAmount,
        shortfall: shortfallFor(balance, price),
      },
    }
  }

  const now = new Date()
  // Extending a live placement adds the days to what is left, so the seller
  // never loses the time already paid for.
  const currentUntil = found.product.promotionExpiresAt || found.product.promotedUntil
  const until = currentUntil ? new Date(currentUntil).getTime() : 0
  const startAt = Number.isFinite(until) && until > now.getTime() ? new Date(until) : now
  const endAt = promotionEnd(startAt.toISOString(), tier.days)

  const promotion = {
    id: randomUUID(),
    listingId: found.product.id,
    listingName: found.product.name,
    collection: found.collection,
    userId: user.id,
    sellerId: found.product.sellerId || seller?.id || '',
    tier: tier.id,
    days: tier.days,
    price,
    // What the campaign took off, kept on the order itself, so «чому 119, а не
    // 149» has an answer after the campaign is over.
    basePrice: adQuote.basePrice,
    discountAmount: adQuote.discountAmount,
    campaignId: adQuote.promotionId,
    // The key of the attempt that bought this row, so a repeated request is
    // recognised for as long as the purchase exists.
    ...(attemptKey ? { idempotencyKey: attemptKey } : {}),
    paidFrom: 'wallet',
    paymentMethod: 'balance',
    paymentStatus: 'paid',
    status: 'active',
    startAt: startAt.toISOString(),
    endAt,
    createdAt: now.toISOString(),
  }
  // The charged price is also written to the campaign history, keyed by this
  // order — one row per purchase, never two for the same one.
  recordAdPriceSnapshot(db, { ...priceSnapshot, orderId: promotion.id })

  // A transfer opened earlier for THIS service is closed in the same write.
  // One service is never paid twice — not by one door twice, and not by the
  // balance and the card at once.
  closeOpenRequestsFor(db, user.id, found.product.id, (row) => String(row.tier || '') === String(tier.id))

  found.rows[found.index] = {
    ...found.product,
    ...placementFields(found.product, { kind: tier.id, expiresAt: endAt, now: now.getTime() }),
  }
  db[found.collection] = found.rows

  const nextBalance = balance - price
  const transaction = pushWalletTransaction(db, {
    userId: user.id,
    type: 'expense',
    amount: price,
    balanceAfter: nextBalance,
    description: `Просування «${found.product.name}» · ${tier.label}`,
    listingId: found.product.id,
    tier: tier.id,
  })
  const saved = saveWallet(db, { ...wallet, balance: nextBalance })
  db.promotions = [promotion, ...(db.promotions || [])]

  return {
    status: 201,
    body: {
      promotion,
      product: { ...found.rows[found.index], collection: found.collection },
      wallet: saved,
      transaction,
    },
  }
}

// The balance, its totals and the promotion running right now.
app.get('/api/me/wallet', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const wallet = walletOf(db, user.id)
  const rows = (db[WALLET_TX] || []).filter((row) => String(row.userId) === String(user.id))
  // Money that is on its way but not on the balance yet: the visitor has to see
  // it, or a transfer they already made looks lost.
  const open = (db[TOPUP_REQUESTS] || []).filter(
    (row) => String(row.userId) === String(user.id) && TOPUP_REQUEST_OPEN.includes(row.status)
  )
  res.json({
    balance: Math.max(0, Number(wallet.balance) || 0),
    currency: wallet.currency || 'UAH',
    updatedAt: wallet.updatedAt || null,
    totals: walletTotals(rows),
    transactionsCount: rows.length,
    activePromotion: topupBonusPromotionOf(db),
    pending: {
      count: open.length,
      amount: open.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
      credited: open.reduce((sum, row) => sum + (Number(row.credited) || 0), 0),
    },
  })
})

// Every movement on the balance, newest first.
app.get('/api/me/wallet/transactions', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const rows = (db[WALLET_TX] || [])
    .filter((row) => String(row.userId) === String(user.id))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 300)
  res.json(rows)
})

// Ask for a top-up. NOTHING is credited here: the visitor gets the card to
// transfer to and a code for the payment comment, and the money lands on the
// balance only when the owner confirms the arrival in the panel
// (/api/admin/topup-requests/:id/approve below). The bonus is computed HERE,
// from the stored promotion, and frozen on the request — so the amount the
// visitor was promised is the amount that is credited, even if the campaign
// ends while the transfer is on its way.
app.post(
  '/api/me/wallet/topup',
  limiter({ name: 'wallet-topup', limit: 30, windowMs: 60 * 60 * 1000 }),
  (req, res) => {
    const user = currentUser(req)
    if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

    const amount = normalizeAmount(req.body?.amount)
    if (amount < MIN_TOPUP) {
      return res.status(400).json({ error: `Мінімальна сума поповнення — ${MIN_TOPUP} ₴` })
    }
    if (amount > MAX_TOPUP) {
      return res
        .status(400)
        .json({ error: `Максимальна сума одного поповнення — ${MAX_TOPUP.toLocaleString('uk-UA')} ₴` })
    }

    const method = methodById(req.body?.method)
    const db = readDb()
    const settings = topupSettingsOf(db)
    if (!settings.enabled || !settings.cardNumber) {
      return res.status(503).json({
        error: 'Поповнення балансу тимчасово недоступне. Спробуйте пізніше або напишіть нам.',
      })
    }

    const open = (db[TOPUP_REQUESTS] || []).filter(
      (row) => String(row.userId) === String(user.id) && TOPUP_REQUEST_OPEN.includes(row.status)
    )
    if (open.length >= MAX_OPEN_TOPUP_REQUESTS) {
      return res.status(400).json({
        error: `У вас уже ${open.length} незавершених заявок на поповнення. Дочекайтесь підтвердження або скасуйте зайву.`,
      })
    }

    // The bonus comes from the owner's ONE campaign in `promotionSettings`
    // («+2 % до поповнення»), not from a list of promotions: switching it off in
    // the panel must stop it everywhere at once. The amount is frozen on the
    // request, so a campaign switched off while the transfer is on its way still
    // pays what the visitor was promised.
    const bonus = topupBonusFor(amount, promotionSettingsOf(db))
    const credited = amount + bonus
    const promotion = bonus > 0 ? topupBonusPromotionOf(db) : null
    const now = new Date().toISOString()

    const request = {
      id: randomUUID(),
      code: topupCode(db),
      userId: user.id,
      userName: user.name || '',
      userEmail: user.email || '',
      amount,
      bonus,
      credited,
      promotionId: promotion?.id || '',
      promotionTitle: promotion?.title || '',
      method: method.id,
      methodLabel: method.label,
      status: 'pending',
      cardNumber: settings.cardNumber,
      cardHolder: settings.cardHolder,
      createdAt: now,
      claimedAt: null,
      decidedAt: null,
      decidedBy: '',
      note: '',
    }

    db[TOPUP_REQUESTS] = [request, ...(db[TOPUP_REQUESTS] || [])].slice(0, 2000)
    writeDb(db)
    res.status(201).json({ request, settings })
  }
)

// The visitor's own top-up requests, newest first — the cabinet's «Поповнення»
// list, so a transfer that is still being checked is visible instead of lost.
app.get('/api/me/wallet/topup-requests', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const rows = (db[TOPUP_REQUESTS] || [])
    .filter((row) => String(row.userId) === String(user.id))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 100)
  res.json(rows)
})

// «Я переказав(ла)» — the visitor says the money is on its way. It only moves
// the request into the owner's queue; it never credits anything.
app.post('/api/me/wallet/topup-requests/:id/claim', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const request = ownTopupRequest(db, user, req.params.id)
  if (!request) return res.status(404).json({ error: 'Заявку не знайдено' })
  if (request.status === 'claimed') return res.json(request)
  if (request.status !== 'pending') {
    return res.status(400).json({ error: 'Цю заявку вже опрацьовано' })
  }

  const next = { ...request, status: 'claimed', claimedAt: new Date().toISOString() }
  db[TOPUP_REQUESTS] = (db[TOPUP_REQUESTS] || []).map((row) =>
    String(row.id) === String(next.id) ? next : row
  )
  writeDb(db)
  res.json(next)
})

// The visitor changes their mind before the money is confirmed.
app.post('/api/me/wallet/topup-requests/:id/cancel', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const request = ownTopupRequest(db, user, req.params.id)
  if (!request) return res.status(404).json({ error: 'Заявку не знайдено' })
  if (!TOPUP_REQUEST_OPEN.includes(request.status)) {
    return res.status(400).json({ error: 'Цю заявку вже опрацьовано' })
  }

  const next = {
    ...request,
    status: 'cancelled',
    decidedAt: new Date().toISOString(),
    decidedBy: 'visitor',
  }
  db[TOPUP_REQUESTS] = (db[TOPUP_REQUESTS] || []).map((row) =>
    String(row.id) === String(next.id) ? next : row
  )
  writeDb(db)
  res.json(next)
})

// The card a top-up goes to — public, because the visitor has to see it before
// signing in to know where the money goes. It is the same card the checkout
// page shows, so nothing secret is exposed here.
app.get('/api/topup-settings', (req, res) => {
  res.set('Cache-Control', 'no-store')
  res.json(topupSettingsOf(readDb()))
})

// The owner edits the requisites. Validated here, so a broken card number can
// never reach a visitor who is about to send money.
app.patch('/api/admin/topup-settings', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const current = topupSettingsOf(db)

  const cardNumber = String(req.body?.cardNumber ?? current.cardNumber).trim()
  const digits = cardNumber.replace(/\D/g, '')
  if (digits.length !== 16) {
    return res.status(400).json({ error: 'Номер картки має містити 16 цифр' })
  }
  const cardHolder = String(req.body?.cardHolder ?? current.cardHolder).trim()
  if (cardHolder.length < 2) {
    return res.status(400).json({ error: 'Вкажіть отримувача — як у застосунку банку' })
  }

  const next = {
    ...current,
    cardNumber: digits.replace(/(.{4})/g, '$1 ').trim(),
    cardHolder: cardHolder.slice(0, 80),
    iban: String(req.body?.iban ?? current.iban).trim().slice(0, 40),
    bank: String(req.body?.bank ?? current.bank).trim().slice(0, 80),
    instructions: String(req.body?.instructions ?? current.instructions).slice(0, 2000),
    note: String(req.body?.note ?? current.note).slice(0, 500),
    enabled: req.body?.enabled === undefined ? current.enabled : Boolean(req.body.enabled),
    updatedAt: new Date().toISOString(),
  }

  db[TOPUP_SETTINGS] = [next, ...(db[TOPUP_SETTINGS] || []).filter((row) => row.id !== next.id)]
  writeDb(db)
  res.json(next)
})

// The owner's queue of top-ups: every request, newest first.
app.get('/api/admin/topup-requests', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const rows = (readDb()[TOPUP_REQUESTS] || [])
    .slice()
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  res.json(rows)
})

// The money arrived — put it on the balance. This is the ONLY place a top-up
// becomes money: the amount and the bonus come from the stored request, never
// from the panel's form, and the balance is written together with the two
// history rows so the trail always adds up.
app.post('/api/admin/topup-requests/:id/approve', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const rows = db[TOPUP_REQUESTS] || []
  const index = rows.findIndex((row) => String(row.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Заявку не знайдено' })

  const request = rows[index]
  if (!TOPUP_REQUEST_OPEN.includes(request.status)) {
    return res.status(400).json({ error: 'Цю заявку вже опрацьовано' })
  }

  const amount = Math.max(0, Math.round(Number(request.amount) || 0))
  const bonus = Math.max(0, Math.round(Number(request.bonus) || 0))
  if (amount <= 0) return res.status(400).json({ error: 'У заявці немає суми' })

  const wallet = walletOf(db, request.userId)
  const balance = Math.max(0, Number(wallet.balance) || 0)
  const afterTopup = balance + amount

  pushWalletTransaction(db, {
    userId: request.userId,
    type: 'topup',
    amount,
    balanceAfter: afterTopup,
    description: `Поповнення балансу · ${request.methodLabel || 'Переказ'} · ${request.code || ''}`.trim(),
    method: request.method || 'card',
    requestId: request.id,
  })

  let finalBalance = afterTopup
  if (bonus > 0) {
    finalBalance = afterTopup + bonus
    pushWalletTransaction(db, {
      userId: request.userId,
      type: 'bonus',
      amount: bonus,
      balanceAfter: finalBalance,
      description: `Бонус за поповнення · ${request.promotionTitle || 'акція'}`,
      promotionId: request.promotionId || '',
      requestId: request.id,
    })
  }

  // The balance is a wallet for PROMOTION only: a top-up never pays for goods
  // any more (see /api/orders/:id/pay-from-balance below). The field stays in
  // the answer so the panel's older rows keep their shape.
  const paidOrder = null

  const saved = saveWallet(db, { ...wallet, balance: finalBalance })
  const next = {
    ...request,
    status: 'approved',
    decidedAt: new Date().toISOString(),
    decidedBy: 'admin',
    balanceAfter: finalBalance,
    paidOrderId: paidOrder?.id || '',
    paidOrderNumber: paidOrder ? `№${String(paidOrder.id).slice(-6).toUpperCase()}` : '',
  }
  rows[index] = next
  db[TOPUP_REQUESTS] = rows
  writeDb(db)

  // The money is on the balance and written down — only NOW does the owner hear
  // about it. Announced after the write, so a Telegram problem can never undo
  // the credit; announced once per request id, so a double press, a replay or a
  // restart cannot produce a second message. A rejected or still-open request
  // never reaches this line at all.
  try {
    notifyConfirmedTopup(
      { readDb, writeDb },
      {
        request: next,
        wallet: saved,
        baseUrl: `${req.protocol}://${req.get('host') || ''}`,
      }
    )
  } catch (err) {
    console.error('[telegram] topup notice failed:', err?.message || err)
  }

  res.json({ request: next, wallet: saved, paidOrder })
})

// The money never arrived (or the visitor cancelled after claiming). Nothing is
// credited; the reason is kept so the visitor reads why.
app.post('/api/admin/topup-requests/:id/reject', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const rows = db[TOPUP_REQUESTS] || []
  const index = rows.findIndex((row) => String(row.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Заявку не знайдено' })
  if (!TOPUP_REQUEST_OPEN.includes(rows[index].status)) {
    return res.status(400).json({ error: 'Цю заявку вже опрацьовано' })
  }

  const next = {
    ...rows[index],
    status: 'rejected',
    note: String(req.body?.note || '').trim().slice(0, 300),
    decidedAt: new Date().toISOString(),
    decidedBy: 'admin',
  }
  rows[index] = next
  db[TOPUP_REQUESTS] = rows
  writeDb(db)
  res.json(next)
})

// Pay a promotion for one of the visitor's own listings from the balance.
app.post('/api/me/wallet/promote', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const seller = sellerOfUser(db, user)

  // VIP / ТОП — the tiers the owner sells, priced from the price list.
  const tierId = String(req.body?.tier || '').trim()
  const result = tierId
    ? payTierPromotionFromWallet(db, user, seller, req.body?.listingId, tierId, req.body?.days, req.body?.idempotencyKey)
    : (() => {
        const plan = planById(req.body?.plan)
        if (!plan) return { status: 400, body: { error: 'Оберіть VIP або ТОП' } }
        const placement = placementById(req.body?.placement)
        return payPromotionFromWallet(
          db,
          user,
          seller,
          req.body?.listingId,
          plan,
          placement,
          req.body?.idempotencyKey
        )
      })()

  // 201 = paid from the balance and already running; 202 = the balance was
  // short, so a card payment was opened and the promotion waits for the owner.
  if (result.status !== 201 && result.status !== 202) {
    return res.status(result.status).json(result.body)
  }

  writeDb(db)
  res.status(result.status).json(result.body)
})

// --- The visitor's own card payments ---------------------------------------
//
// A purchase the balance could not cover becomes a transfer to the shop's card.
// These routes are the buyer's side of it: read what is waiting, say «Я
// переказав(ла)», or change their mind. NONE of them moves money — only the
// owner's confirmation in the panel does that.

/** Every card payment of the signed-in visitor, newest first. */
app.get('/api/me/payments', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const rows = (db[PAYMENT_REQUESTS] || [])
    .filter((row) => String(row.userId) === String(user.id))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 200)
  res.json(rows)
})

/** One card payment, with the card it has to be transferred to. */
app.get('/api/me/payments/:id', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const request = ownPaymentRequest(db, user, req.params.id)
  if (!request) return res.status(404).json({ error: 'Платіж не знайдено' })
  res.json({ request, card: paymentCardOf(db) })
})

/**
 * Receipt upload for a card payment (any signed-in visitor) — the slip that
 * proves the transfer a buyer says they made.
 *
 * The formats and the size are the SITE's, not this route's own: JPG, JPEG, PNG
 * or PDF up to 10 MB, exactly what `server-receipts.js` accepts for a tariff
 * order or an advertising banner. The same module then checks the BYTES — a file
 * called `receipt.png` that actually contains something else is not a receipt —
 * and a refused file is deleted instead of lying in the folder. So the owner
 * never opens, from this queue, a file that is not a slip.
 *
 * The answer keeps the shape the payment screens already expect (`url` under
 * `/uploads`), because that address is what the request stores and what the
 * panel opens.
 */
const receiptUpload = multer({
  storage,
  limits: { fileSize: RECEIPT_MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const type = receiptTypeForName(file.originalname)
    if (!type) return cb(new Error(RECEIPT_FORMAT_MESSAGE))
    cb(null, true)
  },
})

app.post(
  '/api/me/payments/receipt',
  limiter({ name: 'receipt-upload', limit: 30, windowMs: 15 * 60 * 1000 }),
  (req, res) => {
    const user = currentUser(req)
    if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

    receiptUpload.single('file')(req, res, (err) => {
      if (err) return res.status(400).json({ error: receiptUploadErrorMessage(err) })
      if (!req.file) return res.status(400).json({ error: 'Файл квитанції не отримано' })

      // What the file IS, from its first bytes — never from the name the browser
      // sent. A refusal removes the file, so nothing unusable stays on disk.
      const checked = verifyReceiptFile(req.file)
      if (!checked.ok) {
        removeReceiptFile(UPLOADS_DIR, req.file.filename)
        return res.status(400).json({ error: checked.error })
      }

      res.json({
        url: `/uploads/${req.file.filename}`,
        filename: req.file.filename,
        originalName: checked.name,
        mimeType: checked.mimeType,
        size: checked.size,
      })
    })
  }
)

const BANNER_PRICING = {
  'Головний банер': 900,
  'Банер у категорії': 500,
  Промоблок: 350,
}
const BANNER_DURATION_MULTIPLIERS = { 7: 1, 14: 2, 30: 4 }

function siteBrandName(db) {
  const row = (db.siteTexts || []).find((item) => item && item.key === 'brand.name')
  return String(row?.value || 'BoxAmazon').trim() || 'BoxAmazon'
}

function cleanReceiptPath(raw) {
  const value = String(raw || '').trim()
  if (!value) return ''
  return /^\/uploads\/[\w.-]+$/.test(value) ? value : null
}

/** Resolve and price a service payment (promotion or banner) from server settings. */
function resolveServicePaymentOrder(db, user, seller, body = {}) {
  const brand = siteBrandName(db)
  const serviceType = String(body.serviceType || 'promotion').trim() === 'banner' ? 'banner' : 'promotion'

  if (serviceType === 'banner') {
    const bannerType = String(body.bannerType || body.serviceLabel || 'Головний банер').trim()
    const weeklyPrice = BANNER_PRICING[bannerType]
    if (!weeklyPrice) {
      return { error: 'Оберіть коректний тип банерної реклами' }
    }
    const rawDays = Number(body.durationDays || parseInt(String(body.duration || '7'), 10) || 7)
    const durationDays = BANNER_DURATION_MULTIPLIERS[rawDays] ? rawDays : 7
    const bannerBase = weeklyPrice * BANNER_DURATION_MULTIPLIERS[durationDays]
    // A campaign on «Банери на сайті» applies to the banner price the same way it
    // applies to any other service: base price in, price of this moment out.
    const bannerQuote = quoteAdPrice(db, {
      serviceKey: 'site_banner',
      planId: `site_banner-${durationDays}`,
      days: durationDays,
      basePrice: bannerBase,
    })
    const amount = bannerQuote ? bannerQuote.finalPrice : bannerBase
    const campaignTitle = String(body.productTitle || body.campaignTitle || body.title || bannerType).trim()
    const bannerRequestId = String(body.bannerRequestId || body.productId || body.refId || '').trim()
    const shortNum = (bannerRequestId || String(Date.now())).slice(-5).toUpperCase()
    const paymentPurpose = `Оплата банерної реклами (${bannerType}) №${shortNum} ${brand}`

    return {
      order: {
        kind: 'banner',
        serviceType: 'banner',
        tier: String(body.tier || 'banner').trim() || 'banner',
        tierBadge: 'Банерна реклама',
        serviceLabel: bannerType,
        productId: bannerRequestId,
        productTitle: campaignTitle,
        durationDays,
        amount,
        paymentPurpose,
        meta: {
          bannerType,
          campaignTitle,
          linkUrl: String(body.linkUrl || '').trim(),
          imageUrl: String(body.imageUrl || '').trim(),
          comment: String(body.comment || '').trim(),
          priceSnapshot: adSnapshotFor(bannerQuote, { kind: 'banner' }),
        },
      },
    }
  }

  // Promotion service
  const productId = String(body.productId || body.listingId || '').trim()
  const found = findOwnedListing(db, user, seller, productId)
  if (!found) {
    return { status: 404, error: 'Оголошення не знайдено' }
  }
  if (!isPublicListing(found.product)) {
    return { status: 400, error: 'Спочатку дочекайтесь публікації оголошення' }
  }

  const rawTier = String(body.tier || '').trim().toLowerCase()
  const shortNum = String(found.product.id).slice(-5).toUpperCase()

  if (rawTier === 'vip' || rawTier === 'top') {
    // The pair (row, length) is priced from the owner's price list — the same
    // rule the selling sheet used to quote the amount. `body.days` only names
    // the length the seller picked; the price of that length is never sent by
    // the browser.
    const tierInfo = tierQuoteOf(db, rawTier, body.days ?? body.durationDays)
    if (!tierInfo) return { error: 'Невідома категорія просування' }
    if (!tierInfo.onSale) {
      return { error: tierInfo.reason || `Категорія ${tierInfo.label} тимчасово вимкнена` }
    }
    const tierBadge = rawTier === 'vip' ? 'VIP-объявление' : 'ТОП-объявление'
    const serviceLabel = rawTier === 'vip' ? 'VIP-размещение' : 'ТОП-размещение'
    const durationDays = Number(tierInfo.days) || 7
    // The campaign of this service (if one is running) is applied on top of the
    // price list's price. `tierInfo.price` is the BASE price — it is what the
    // struck-through number on the payment page shows.
    const tierAdQuote = quoteAdPrice(db, {
      serviceKey: rawTier,
      planId: `${rawTier}-${durationDays}`,
      days: durationDays,
      basePrice: Math.max(0, Number(tierInfo.price) || 0),
    })
    const amount = tierAdQuote ? tierAdQuote.finalPrice : Math.max(0, Number(tierInfo.price) || 0)
    const paymentPurpose = `Оплата ${tierBadge} №${shortNum} ${brand}`

    return {
      order: {
        kind: 'promotion',
        serviceType: 'promotion',
        tier: rawTier,
        tierBadge,
        serviceLabel,
        productId: found.product.id,
        productTitle: found.product.name,
        durationDays,
        amount,
        basePrice: tierAdQuote.basePrice,
        discountAmount: tierAdQuote.discountAmount,
        paymentPurpose,
        meta: {
          collection: found.collection,
          days: durationDays,
          sellerId: found.product.sellerId || seller?.id || '',
          priceSnapshot: adSnapshotFor(tierAdQuote, { kind: 'promotion' }),
        },
      },
    }
  }

  // Row placement / plan placement
  const plan =
    planById(body.plan) ||
    PROMOTION_PLANS.find((item) => item.days === Number(body.durationDays)) ||
    PROMOTION_PLANS[1]
  const placement = placementById(body.placement || 'top')
  const durationDays = Number(plan.days) || 7
  const amount = Math.max(0, Number(plan.price) || 0)
  const tierBadge = 'Підняття в ряд'
  const serviceLabel = placement.label || 'Розміщення в ряді'
  const paymentPurpose = `Оплата розміщення в ряді №${shortNum} ${brand}`

  return {
    order: {
      kind: 'promotion',
      serviceType: 'promotion',
      tier: rawTier || 'row',
      tierBadge,
      serviceLabel,
      productId: found.product.id,
      productTitle: found.product.name,
      durationDays,
      amount,
      paymentPurpose,
      meta: {
        collection: found.collection,
        plan: plan.id,
        placement: placement.id,
        days: durationDays,
        sellerId: found.product.sellerId || seller?.id || '',
      },
    },
  }
}

/** Preview a service payment order before submitting receipt. */
app.post('/api/me/payments/service/prepare', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const seller = sellerOfUser(db, user)
  const resolved = resolveServicePaymentOrder(db, user, seller, req.body || {})
  if (resolved.error) {
    return res.status(resolved.status || 400).json({ error: resolved.error })
  }
  res.json({
    service: resolved.order,
    card: paymentCardOf(db),
  })
})

/** Create & submit a service payment request with optional/attached receipt. */
app.post('/api/me/payments/service', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const seller = sellerOfUser(db, user)
  const resolved = resolveServicePaymentOrder(db, user, seller, req.body || {})
  if (resolved.error) {
    return res.status(resolved.status || 400).json({ error: resolved.error })
  }

  const receiptUrl = cleanReceiptPath(req.body?.receiptUrl)
  if (receiptUrl === null) {
    return res.status(400).json({ error: 'Некоректний файл квитанції' })
  }
  const submit = req.body?.submit !== false
  if (submit && !receiptUrl) {
    return res.status(400).json({ error: 'Прикріпіть квитанцію про оплату перед відправкою' })
  }

  const { order } = resolved
  const now = new Date().toISOString()

  // For banner ads submitted directly via service payment, ensure a linked bannerRequest exists
  let refId = order.productId
  if (order.serviceType === 'banner' && !refId) {
    const bannerReq = {
      id: randomUUID(),
      bannerType: order.meta.bannerType,
      duration: `${order.durationDays} днів`,
      durationDays: order.durationDays,
      price: order.amount,
      campaignTitle: order.meta.campaignTitle || order.productTitle,
      linkUrl: order.meta.linkUrl || '/catalog',
      imageUrl: order.meta.imageUrl || '',
      comment: order.meta.comment || '',
      userId: user.id,
      userName: user.name || '',
      userEmail: user.email || '',
      status: 'pending',
      paymentStatus: receiptUrl ? 'claimed' : 'pending',
      createdAt: now,
    }
    db.bannerRequests = [bannerReq, ...(db.bannerRequests || [])]
    refId = bannerReq.id
  }

  // ONE TRANSFER PER SERVICE. A second call for the same listing, the same
  // service, the same term and the same amount — a double click, a reload, a
  // second tab — must not open a second request: the open one is answered
  // instead, and a receipt that came with this call is attached to it. A
  // different term is a different purchase, so it gets its own request rather
  // than borrowing the code (and the amount) of another one.
  const wantedDays = Math.round(Number(order.meta?.days || order.durationDays) || 0)
  const duplicate = (db[PAYMENT_REQUESTS] || []).find(
    (row) =>
      String(row.userId) === String(user.id) &&
      String(row.kind) === String(order.kind) &&
      String(row.refId) === String(refId) &&
      String(row.tier || '') === String(order.tier || '') &&
      String(row.plan || '') === String(order.meta?.plan || '') &&
      Math.round(Number(row.amount) || 0) === Math.round(Number(order.amount) || 0) &&
      (Math.round(Number(row.days || row.durationDays) || 0) || 0) === wantedDays &&
      isOpenPayment(row)
  )
  if (duplicate) {
    const kept =
      receiptUrl && receiptUrl !== duplicate.receiptUrl
        ? { ...duplicate, receiptUrl }
        : duplicate
    if (kept !== duplicate) {
      db[PAYMENT_REQUESTS] = (db[PAYMENT_REQUESTS] || []).map((row) =>
        String(row.id) === String(kept.id) ? kept : row
      )
      writeDb(db)
    }
    return res.status(201).json({ request: kept, card: paymentCardOf(db), reused: true })
  }

  const request = createPaymentRequest(db, user, {
    kind: order.kind,
    amount: order.amount,
    refId,
    title: order.productTitle,
    meta: {
      ...order.meta,
      serviceType: order.serviceType,
      tier: order.tier,
      tierBadge: order.tierBadge,
      serviceLabel: order.serviceLabel,
      productId: refId,
      productTitle: order.productTitle,
      durationDays: order.durationDays,
      paymentPurpose: order.paymentPurpose,
      receiptUrl: receiptUrl || '',
      status: receiptUrl ? 'claimed' : 'pending',
      claimedAt: receiptUrl ? now : null,
    },
  })

  // The price this order was created at, kept against the order id: the panel
  // shows it, the buyer's history shows it, and a campaign ending tonight does
  // not change what was quoted today.
  if (order.meta?.priceSnapshot) {
    recordAdPriceSnapshot(db, { ...order.meta.priceSnapshot, orderId: request.id })
  }

  writeDb(db)
  res.status(201).json({
    request,
    card: paymentCardOf(db),
  })
})

/** «Я переказав(ла)» — the payment moves into the owner's queue. It never
 *  confirms anything: the money is checked by a human. */
app.post('/api/me/payments/:id/claim', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const request = ownPaymentRequest(db, user, req.params.id)
  if (!request) return res.status(404).json({ error: 'Платіж не знайдено' })

  const receiptUrl = cleanReceiptPath(req.body?.receiptUrl)
  if (receiptUrl === null) {
    return res.status(400).json({ error: 'Некоректний файл квитанції' })
  }

  if (request.status === 'claimed') {
    if (receiptUrl && receiptUrl !== request.receiptUrl) {
      const updated = { ...request, receiptUrl }
      db[PAYMENT_REQUESTS] = (db[PAYMENT_REQUESTS] || []).map((row) =>
        String(row.id) === String(updated.id) ? updated : row
      )
      writeDb(db)
      return res.json(updated)
    }
    return res.json(request)
  }
  if (request.status !== 'pending') {
    return res.status(400).json({ error: 'Цей платіж уже опрацьовано' })
  }

  const next = {
    ...request,
    ...(receiptUrl ? { receiptUrl } : {}),
    status: 'claimed',
    claimedAt: new Date().toISOString(),
  }
  db[PAYMENT_REQUESTS] = (db[PAYMENT_REQUESTS] || []).map((row) =>
    String(row.id) === String(next.id) ? next : row
  )
  writeDb(db)
  res.json(next)
})

/** The buyer changes their mind before the money is confirmed. */
app.post('/api/me/payments/:id/cancel', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
  const db = readDb()
  const request = ownPaymentRequest(db, user, req.params.id)
  if (!request) return res.status(404).json({ error: 'Платіж не знайдено' })
  if (!isOpenPayment(request)) {
    return res.status(400).json({ error: 'Цей платіж уже опрацьовано' })
  }

  const next = {
    ...request,
    status: 'cancelled',
    decidedAt: new Date().toISOString(),
    decidedBy: 'visitor',
  }
  db[PAYMENT_REQUESTS] = (db[PAYMENT_REQUESTS] || []).map((row) =>
    String(row.id) === String(next.id) ? next : row
  )
  writeDb(db)
  res.json(next)
})

/** The card a purchase is transferred to — public, so the checkout can show it
 *  before anyone signs in. It is the same card the top-up form shows. */
app.get('/api/payment-card', (req, res) => {
  res.set('Cache-Control', 'no-store')
  res.json(paymentCardOf(readDb()))
})

// --- The owner's queue of card payments ------------------------------------

/** Every card payment, newest first — the panel's «Оплати карткою». */
app.get('/api/admin/payment-requests', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const rows = (readDb()[PAYMENT_REQUESTS] || [])
    .slice()
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  res.json(rows)
})

/**
 * The money arrived — finish what the payment was for.
 *
 * This is the ONLY place a card payment becomes real, and what it does depends
 * on `kind`:
 *   • promotion — the promotion is activated and the listing gets its ТОП badge;
 *   • order     — the order is marked paid and moves to «Підтверджене».
 * The amount comes from the STORED request, never from the panel's form, so the
 * owner cannot credit a sum the buyer never transferred.
 */
function confirmCardPayment(db, request, { note = '' } = {}) {
  const rows = db[PAYMENT_REQUESTS] || []
  const index = rows.findIndex((row) => String(row.id) === String(request.id))
  if (index === -1) return { error: 'Платіж не знайдено' }
  if (!isOpenPayment(request)) return { error: 'Цей платіж уже опрацьовано' }

  const now = new Date()
  const result = { kind: request.kind }

  // A package of publications or a single placement bought on «Тарифи та
  // просування»: the purchase row is finished here and the package is written
  // onto the account, or the chosen listing goes up into its paid row.
  if (request.kind === 'tariff') {
    // A package bought through the ORDER engine (invoice page): the order is
    // what gets activated, and the engine refuses to credit it twice.
    const orders = Array.isArray(db.tariffOrders) ? db.tariffOrders : []
    const orderId = String(request.orderId || request.refId || '')
    const orderIndexInDb = orders.findIndex((row) => String(row.id) === orderId)

    if (orderIndexInDb !== -1) {
      const activated = activateOrder(db, orders[orderIndexInDb], { actorId: 'admin', actorRole: 'admin' })
      if (activated.error) return { error: activated.error }
      orders[orderIndexInDb] = {
        ...activated.order,
        paymentMethod: 'card',
        paymentRequestId: request.id,
      }
      db.tariffOrders = orders
      result.tariffOrder = orders[orderIndexInDb]
    } else {
      const applied = applyPaidTariffPurchase(db, request)
      if (applied.error) return { error: applied.error }
      result.tariffPurchase = applied.purchase
    }
  }

  if (request.kind === 'promotion') {
    // Ownership is proven through the SHOP the buyer owns: a listing stores the
    // shop id in `sellerId` and no user id at all, so passing the raw user id
    // alone rejected every real confirmation with «об’явлення вже не існує» —
    // a promotion paid by card could never be switched on.
    const buyer = (db.users || []).find((row) => String(row.id) === String(request.userId)) || {
      id: request.userId,
    }
    const found = findOwnedListing(db, buyer, sellerOfUser(db, buyer), request.refId)
    if (!found) {
      return { error: 'Об’явлення цього просування вже не існує' }
    }

    // A tier bought from the price list (VIP / ТОП) or an older plan + placement
    // pair — both end up as one promotion row.
    const tier = request.tier ? tierSettings(promotionSettingsOf(db), request.tier) : null
    const plan = tier ? null : planById(request.plan)
    const placement = tier ? null : placementById(request.placement)
    // The LENGTH the seller paid for is the one recorded on the request, not the
    // row's default: somebody who bought «VIP, 14 днів» gets fourteen days, even
    // if the owner changes the default length before confirming the money.
    const days = Number(request.days) || Number(request.durationDays) || tier?.days || plan?.days || 7

    // Extending a live promotion adds the days to what is left, exactly like a
    // purchase paid from the balance.
    const currentUntil =
      found.product.promotionExpiresAt || found.product.promotedUntil
        ? new Date(found.product.promotionExpiresAt || found.product.promotedUntil).getTime()
        : 0
    const startAt = currentUntil > now.getTime() ? new Date(currentUntil) : now
    const endAt = promotionEnd(startAt.toISOString(), days)

    const promotion = {
      id: randomUUID(),
      listingId: found.product.id,
      listingName: found.product.name,
      collection: found.collection,
      userId: request.userId,
      sellerId: found.product.sellerId || request.sellerId || '',
      ...(tier ? { tier: tier.id } : { plan: plan?.id || request.plan, placement: placement.id }),
      days,
      price: Math.max(0, Number(request.amount) || 0),
      // The order already carries the quote it was created at (see
      // `/api/me/payments/service`): the campaign and its saving travel with it.
      ...(request.priceSnapshot
        ? {
            basePrice: Math.max(0, Number(request.priceSnapshot.basePrice) || 0),
            discountAmount: Math.max(0, Number(request.priceSnapshot.discountAmount) || 0),
            campaignId: String(request.priceSnapshot.promotionId || ''),
          }
        : {}),
      paidFrom: 'card',
      paymentMethod: 'card',
      paymentStatus: 'paid',
      paymentRequestId: request.id,
      status: 'active',
      startAt: startAt.toISOString(),
      endAt,
      createdAt: now.toISOString(),
    }

    found.rows[found.index] = {
      ...found.product,
      ...(tier
        // A tier bought in the panel's settings: VIP or ТОП, with the window of
        // the other storey kept in its own field (see `placementFields`).
        ? placementFields(found.product, { kind: tier.id, expiresAt: endAt, now: now.getTime() })
        // An older plan + placement pair keeps the tier it already had, exactly
        // as before: those rows were sold before the two tiers existed.
        : {
            promotedUntil: endAt,
            promotionTier: found.product.promotionTier || 'top',
            promotionExpiresAt: endAt,
          }),
      promotionPlan: tier ? '' : promotion.plan,
      promotionPlacement: tier ? '' : promotion.placement,
      promotedAt: now.toISOString(),
    }
    db[found.collection] = found.rows
    db.promotions = [promotion, ...(db.promotions || [])]
    result.promotion = promotion
  }

  if (request.kind === 'order') {
    const orders = db.carts || []
    const orderIndex = orders.findIndex((row) => String(row.id) === String(request.refId))
    if (orderIndex === -1) {
      return { error: 'Замовлення цієї оплати вже не існує' }
    }
    const order = orders[orderIndex]
    orders[orderIndex] = {
      ...order,
      status: 'confirmed',
      paymentStatus: 'paid',
      paymentMethod: 'card',
      paymentRequestId: request.id,
      paidAt: now.toISOString(),
      updatedAt: now.toISOString(),
    }
    db.carts = orders
    result.order = orders[orderIndex]
  }

  const next = {
    ...request,
    status: 'confirmed',
    decidedAt: now.toISOString(),
    decidedBy: 'admin',
    note: String(note || ''),
  }
  rows[index] = next
  db[PAYMENT_REQUESTS] = rows
  return { request: next, ...result }
}

function rejectCardPayment(db, request, { note = '' } = {}) {
  const rows = db[PAYMENT_REQUESTS] || []
  const index = rows.findIndex((row) => String(row.id) === String(request.id))
  if (index === -1) return { error: 'Платіж не знайдено' }
  if (!isOpenPayment(request)) return { error: 'Цей платіж уже опрацьовано' }

  const next = {
    ...request,
    status: 'rejected',
    decidedAt: new Date().toISOString(),
    decidedBy: 'admin',
    note: String(note || '').slice(0, 500),
  }
  rows[index] = next
  db[PAYMENT_REQUESTS] = rows

  // A transfer for a package or a placement never arrived — the purchase is
  // closed and nothing is switched on.
  if (request.kind === 'tariff') {
    const orders = Array.isArray(db.tariffOrders) ? db.tariffOrders : []
    const orderId = String(request.orderId || request.refId || '')
    const orderIndexInDb = orders.findIndex((row) => String(row.id) === orderId)
    if (orderIndexInDb !== -1) {
      orders[orderIndexInDb] = rejectOrder(db, orders[orderIndexInDb], next.note, {
        actorId: 'admin',
        actorRole: 'admin',
      })
      db.tariffOrders = orders
    } else {
      rejectTariffPurchase(db, next)
    }
  }

  // An order that was waiting for a card payment goes back to «Нове» so it does
  // not sit in «Очікує підтвердження оплати» forever.
  if (request.kind === 'order') {
    db.carts = (db.carts || []).map((order) =>
      String(order.id) === String(request.refId)
        ? {
            ...order,
            status: 'new',
            paymentStatus: 'rejected',
            paymentRequestId: request.id,
            updatedAt: new Date().toISOString(),
          }
        : order
    )
  }

  return next
}

/**
 * The owner's confirmation — the ONLY place a card payment becomes money.
 *
 * A thin door: the decision itself lives in `confirmCardPayment()` above, which
 * the payments screen (РЕКЛАМА › Оплати та квитанції) calls as well. Two doors,
 * one implementation, one write.
 */
app.post('/api/admin/payment-requests/:id/confirm', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const request = (db[PAYMENT_REQUESTS] || []).find(
    (row) => String(row.id) === String(req.params.id),
  )
  if (!request) return res.status(404).json({ error: 'Платіж не знайдено' })

  const done = confirmCardPayment(db, request, { note: req.body?.note })
  if (done.error) return res.status(400).json({ error: done.error })

  writeDb(db)
  res.json(done)
})

/** The refusal — nothing is activated, the reason is kept. Same one implementation. */
app.post('/api/admin/payment-requests/:id/reject', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const request = (db[PAYMENT_REQUESTS] || []).find(
    (row) => String(row.id) === String(req.params.id),
  )
  if (!request) return res.status(404).json({ error: 'Платіж не знайдено' })

  const next = rejectCardPayment(db, request, { note: req.body?.note })
  if (next.error) return res.status(400).json({ error: next.error })

  writeDb(db)
  res.json(next)
})

// EVERY promotion, switched off ones included — the admin panel's own list.
// Declared before the public route below, so the panel's read never falls into
// the visitor's answer (which hides the promotions that are not running).
app.get('/api/admin/topup-promotions', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const rows = readDb()[TOPUP_PROMOTIONS] || []
  res.json(
    rows
      .slice()
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  )
})

// The promotions running right now — public, so the cabinet and the top-up form
// can show the terms before anyone signs in. Only the fields a visitor needs.
app.get('/api/topup-promotions', (req, res) => {
  const db = readDb()
  res.json(
    liveTopupPromotions(db).map((promotion) => ({
      id: promotion.id,
      title: promotion.title,
      description: promotion.description || '',
      bonusType: promotion.bonusType,
      bonusValue: promotion.bonusValue,
      minTopup: promotion.minTopup || 0,
      maxBonus: promotion.maxBonus || 0,
      startsAt: promotion.startsAt || '',
      endsAt: promotion.endsAt || '',
    }))
  )
})

// Switching a promotion on from the panel: the others go off in the same write.
app.post('/api/admin/topup-promotions/:id/activate', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const rows = db[TOPUP_PROMOTIONS] || []
  const index = rows.findIndex((row) => String(row.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Акцію не знайдено' })

  const prepared = prepareTopupPromotion({}, rows[index])
  if (prepared.error) return res.status(400).json({ error: prepared.error })

  db[TOPUP_PROMOTIONS] = rows.map((row, i) =>
    i === index
      ? { ...row, ...prepared.promotion, active: true, updatedAt: new Date().toISOString() }
      : { ...row, active: false }
  )
  writeDb(db)
  res.json(db[TOPUP_PROMOTIONS][index])
})

app.post('/api/admin/topup-promotions/:id/deactivate', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const rows = db[TOPUP_PROMOTIONS] || []
  const index = rows.findIndex((row) => String(row.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Акцію не знайдено' })

  rows[index] = { ...rows[index], active: false, updatedAt: new Date().toISOString() }
  db[TOPUP_PROMOTIONS] = rows
  writeDb(db)
  res.json(rows[index])
})

// --- Buyer reviews of a seller ---------------------------------------------

app.post('/api/sellers/:id/reviews', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Щоб залишити відгук, увійдіть в акаунт' })

  const db = readDb()
  if (!sellerFeaturesEnabledOf(db)) {
    return res.status(403).json({ error: 'Відгуки тимчасово вимкнено' })
  }
  const seller = sellerById(db, req.params.id)
  if (!seller) return res.status(404).json({ error: 'Продавця не знайдено' })
  if (String(seller.userId) === String(user.id)) {
    return res.status(400).json({ error: 'Не можна залишити відгук про власний магазин' })
  }

  const rating = Number(req.body?.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Поставте оцінку від 1 до 5' })
  }

  // Reviews are public text — the same content rule as the chat applies.
  const filtered = filterMessage(String(req.body?.text || '').slice(0, 800))

  const reviews = db.sellerReviews || []
  const existingIndex = reviews.findIndex(
    (r) => String(r.sellerId) === String(seller.id) && String(r.buyerId) === String(user.id)
  )

  const review = {
    id: existingIndex === -1 ? randomUUID() : reviews[existingIndex].id,
    sellerId: seller.id,
    buyerId: user.id,
    buyerName: user.name || 'Покупець',
    orderId: String(req.body?.orderId || ''),
    rating,
    text: filtered.text,
    createdAt: existingIndex === -1 ? new Date().toISOString() : reviews[existingIndex].createdAt,
    updatedAt: new Date().toISOString(),
  }

  if (existingIndex === -1) db.sellerReviews = [...reviews, review]
  else {
    const next = [...reviews]
    next[existingIndex] = review
    db.sellerReviews = next
  }

  recalcSeller(db, seller.id)
  writeDb(db)
  res.status(existingIndex === -1 ? 201 : 200).json(review)
})

// --- Buyer ↔ seller chat ----------------------------------------------------

// Chat attachments — photos and short clips inside a thread.
//
// The admin upload endpoint needs the OWNER's token and the seller endpoint
// needs an approved shop, so a buyer has neither door: the chat gets its own.
// Any signed-in visitor may use it, and the file itself is harmless until it
// lands in a message — who may see it is decided by the thread it belongs to.
const CHAT_MEDIA_LIMIT = 5

const chatUpload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB — the composer's own cap
  fileFilter: (_req, file, cb) => {
    const ok = /\.(jpg|jpeg|png|gif|webp|mp4|mov|webm)$/i.test(extname(file.originalname))
    if (!ok) return cb(new Error('Формат не підтримується. Додайте фото або відео'))
    cb(null, true)
  },
})

// Attachments of one message: at most five files, each one a path this site
// itself serves (/uploads/...). Anything else is dropped instead of stored, so
// a message can never end up pointing at a stranger's server.
function normalizeChatMedia(value) {
  const rows = Array.isArray(value) ? value : []
  return rows
    .map((item) => {
      const url = typeof item === 'string' ? item : item?.url
      if (typeof url !== 'string' || !url.startsWith('/uploads/')) return null
      const video =
        (typeof item === 'object' && item?.type === 'video') ||
        /\.(mp4|mov|avi|webm)$/i.test(url)
      return {
        url,
        type: video ? 'video' : 'image',
        name: typeof item === 'object' ? String(item?.name || '') : '',
      }
    })
    .filter(Boolean)
    .slice(0, CHAT_MEDIA_LIMIT)
}

app.post(
  '/api/chat/upload',
  limiter({ name: 'chat-upload', limit: 60, windowMs: 15 * 60 * 1000 }),
  (req, res) => {
    const user = currentUser(req)
    if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })
    if (!chatEnabledOf(readDb())) return res.status(403).json({ error: 'Чат тимчасово вимкнено' })

    chatUpload.single('file')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message })
      if (!req.file) return res.status(400).json({ error: 'Файл не отримано' })
      res.json({ url: `/uploads/${req.file.filename}`, filename: req.file.filename })
    })
  }
)

// --- Chat identity ----------------------------------------------------------
//
// A thread is identified by seller + buyer + LISTING (src/lib/chatIdentity.js).
// Before this, a thread was «this buyer and this shop», so a buyer who asked
// about a second ad of the same shop silently landed in the first conversation:
// the open thread showed the wrong item and the seller answered about the wrong
// one. Now every ad of a shop has its own thread.

/** One listing row, whichever section it lives in. */
function findListingAnywhere(db, listingId) {
  const id = String(listingId || '')
  if (!id) return null
  for (const collection of PRODUCT_COLLECTIONS) {
    const row = (db[collection] || []).find((item) => String(item.id) === id)
    if (row) return { ...row, collection }
  }
  return null
}

/**
 * The shop that answers for a listing.
 *
 * A listing published by a shop answers through that shop. A listing the site
 * itself published — the boxes and pallets added from the admin panel, or a row
 * that lost its shop — has no shop of its own, and its seller of record is the
 * marketplace: the account that runs the site. Resolving that HERE, once, keeps
 * every such thread in one real inbox a person can actually answer, instead of
 * inventing a seller per row.
 */
function platformSellerOf(db) {
  const approved = (db.sellers || []).filter((s) => s.status === 'approved')
  const ownerShop = approved.find((shop) => {
    const account = (db.users || []).find((u) => String(u.id) === String(shop.userId))
    return Boolean(account) && String(account.role) === 'admin'
  })
  return ownerShop || null
}

/** { seller, platform } for a listing — platform is true for site-owned rows. */
function sellerOfListing(db, listing) {
  if (listing?.sellerId) {
    const shop = sellerById(db, listing.sellerId)
    if (shop) return { seller: shop, platform: false }
  }
  const platform = platformSellerOf(db)
  return { seller: platform, platform: Boolean(platform) }
}

// Who is looking at a conversation: the buyer, the seller, or the owner (admin).
// The seller test goes through every shop the account owns, so a person who
// keeps more than one shop still sees every thread of both.
function conversationAccess(req, db, conversation) {
  const admin = isAuthed(req)
  const user = currentUser(req)
  const shops = chatShopIdsOf(db, user)
  const isBuyer = Boolean(user && String(conversation.buyerId) === String(user.id))
  const isSeller = shops.some((id) => String(conversation.sellerId) === id)
  return { admin, user, shops, isBuyer, isSeller, allowed: admin || isBuyer || isSeller }
}

/**
 * The ad a thread is about: the live listing when it is still in the catalog,
 * otherwise the copy the thread kept, so history never turns into a blank line
 * because a seller deleted the ad.
 */
function threadListingPayload(db, conversation) {
  const live = findListingAnywhere(db, chatListingIdOf(conversation))
  if (!live) return chatThreadListing(conversation)
  const first = (Array.isArray(live.images) ? live.images : [])[0]
  return {
    id: String(live.id),
    title: String(live.name || live.title || ''),
    imageUrl: typeof first === 'string' ? first : first?.url || '',
    price: Number(live.price) || 0,
    collection: String(live.collection || ''),
    slug: String(live.slug || ''),
    available: isPublicListing(live) && live.inStock !== false,
  }
}

// Open (or reuse) the thread between the signed-in buyer and the seller of ONE
// listing. The seller is resolved from the listing on the server — the browser
// may name a listing, never decide who its owner is.
app.post('/api/chat/conversations', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Щоб написати продавцю, увійдіть в акаунт' })

  const db = readDb()
  if (!chatEnabledOf(db)) return res.status(403).json({ error: 'Чат тимчасово вимкнено' })

  const listingId = String(req.body?.listingId || req.body?.productId || '').trim()
  const listing = listingId ? findListingAnywhere(db, listingId) : null
  if (listingId && !listing) return res.status(404).json({ error: 'Оголошення не знайдено' })

  // With a listing the seller comes from the listing; without one (a thread
  // started from the shop's own page) the shop id in the body is used.
  const fromListing = listing ? sellerOfListing(db, listing) : null
  const seller = fromListing ? fromListing.seller : sellerById(db, req.body?.sellerId)
  const platform = fromListing ? fromListing.platform : false

  if (!seller) return res.status(404).json({ error: 'Продавця не знайдено' })
  if (seller.status !== 'approved') return res.status(403).json({ error: 'Магазин ще не підтверджено' })
  if (
    String(seller.userId) === String(user.id) ||
    chatShopIdsOf(db, user).includes(String(seller.id))
  ) {
    return res.status(400).json({ error: 'Це ваше власне оголошення' })
  }

  const existing = findChatThread(db.conversations, {
    sellerId: seller.id,
    buyerId: user.id,
    listingId: listing ? listing.id : '',
  })
  // The thread already exists: it is returned with a fresh copy of the ad, so a
  // listing renamed since reads correctly, and no second thread is created.
  if (existing) {
    return res.json({ ...existing, listing: threadListingPayload(db, existing) })
  }

  const conversation = buildChatThread({
    id: randomUUID(),
    sellerId: seller.id,
    buyerId: user.id,
    buyerName: user.name || 'Покупець',
    listing,
    platform,
    now: new Date().toISOString(),
  })

  db.conversations = [...(db.conversations || []), conversation]
  writeDb(db)
  res.status(201).json({ ...conversation, listing: threadListingPayload(db, conversation) })
})

// The signed-in visitor's threads — as a buyer, or as a seller.
app.get('/api/chat/conversations', (req, res) => {
  const user = currentUser(req)
  if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

  const db = readDb()
  if (!chatEnabledOf(db)) return res.status(403).json({ error: 'Чат тимчасово вимкнено' })
  const shops = chatShopIdsOf(db, user)
  const rows = (db.conversations || []).filter(
    (c) => String(c.buyerId) === String(user.id) || shops.includes(String(c.sellerId))
  )

  res.json(
    rows
      .map((c) => {
        const shop = sellerById(db, c.sellerId)
        const buyer = (db.users || []).find((u) => String(u.id) === String(c.buyerId)) || null
        const asSeller = shops.includes(String(c.sellerId))
        return {
          ...c,
          // The rule, spelled once: `listingId` (+ the legacy `productId`), and
          // the ad itself, so a row can say WHICH listing it is about.
          listingId: chatListingIdOf(c),
          listing: threadListingPayload(db, c),
          sellerName: chatSellerDisplayName(c, shop),
          sellerSlug: shop?.slug || '',
          // Presence of the OTHER side, so the list can show a green dot next to
          // the person the visitor is talking to (see PresenceAvatar).
          sellerAvatarUrl: shop?.avatarUrl || '',
          sellerLastSeenAt: shop?.lastSeenAt || '',
          // The buyer's live name wins over the copy stored when the thread
          // started, so renaming an account never leaves a stale name behind.
          buyerName: buyer?.name || c.buyerName || 'Покупець',
          buyerAvatarUrl: buyer?.avatarUrl || '',
          buyerLastSeenAt: buyer?.lastSeenAt || '',
          viewerRole: asSeller ? 'seller' : 'buyer',
          unread: asSeller ? Number(c.sellerUnread) || 0 : Number(c.buyerUnread) || 0,
        }
      })
      .sort((a, b) => String(b.lastMessageAt || b.createdAt).localeCompare(String(a.lastMessageAt || a.createdAt)))
  )
})

app.get('/api/chat/conversations/:id/messages', (req, res) => {
  const db = readDb()
  if (!chatEnabledOf(db) && !isAuthed(req)) {
    return res.status(403).json({ error: 'Чат тимчасово вимкнено' })
  }
  const conversation = (db.conversations || []).find((c) => String(c.id) === String(req.params.id))
  if (!conversation) return res.status(404).json({ error: 'Діалог не знайдено' })

  const access = conversationAccess(req, db, conversation)
  if (!access.allowed) return res.status(403).json({ error: 'Немає доступу до цього діалогу' })

  const messages = (db.messages || [])
    .filter((m) => String(m.conversationId) === String(conversation.id))
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))

  // Who is on the other side of this thread, and whether they are on the site
  // right now — the header of the open conversation shows that.
  const shop = sellerById(db, conversation.sellerId)
  const buyer = (db.users || []).find((u) => String(u.id) === String(conversation.buyerId)) || null
  const counterpart = access.isSeller
    ? {
        role: 'buyer',
        name: buyer?.name || conversation.buyerName || 'Покупець',
        avatarUrl: buyer?.avatarUrl || '',
        lastSeenAt: buyer?.lastSeenAt || '',
        slug: '',
      }
    : {
        role: 'seller',
        name: chatSellerDisplayName(conversation, shop),
        avatarUrl: shop?.avatarUrl || '',
        lastSeenAt: shop?.lastSeenAt || '',
        slug: shop?.slug || '',
      }

  // The ad this thread is about — the open thread names it above the messages,
  // and `listingId` tells the browser WHICH listing it was opened for.
  res.json({
    conversation: {
      ...conversation,
      listingId: chatListingIdOf(conversation),
    },
    listing: threadListingPayload(db, conversation),
    messages,
    counterpart,
    viewerRole: access.isSeller ? 'seller' : access.isBuyer ? 'buyer' : 'admin',
  })
})

app.post('/api/chat/conversations/:id/messages', (req, res) => {
  const db = readDb()
  if (!chatEnabledOf(db)) return res.status(403).json({ error: 'Чат тимчасово вимкнено' })
  const index = (db.conversations || []).findIndex((c) => String(c.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Діалог не знайдено' })

  const conversation = db.conversations[index]
  const access = conversationAccess(req, db, conversation)
  if (!access.user || !(access.isBuyer || access.isSeller)) {
    return res.status(403).json({ error: 'Немає доступу до цього діалогу' })
  }

  const filtered = filterMessage(req.body?.text)
  // A photo without a caption is a normal message — the composer lets a visitor
  // send it, so the server must accept it too.
  const media = normalizeChatMedia(req.body?.media)
  if (!filtered.text && media.length === 0) {
    return res.status(400).json({ error: 'Напишіть повідомлення' })
  }

  const message = {
    id: randomUUID(),
    conversationId: conversation.id,
    // The listing the thread belongs to travels with every message, so a thread
    // can always be traced back to the ad it is about (owner's audit view, the
    // «Моя реклама»-style history, and a listing that is later deleted).
    listingId: chatListingIdOf(conversation),
    senderId: access.user.id,
    senderRole: access.isSeller ? 'seller' : 'buyer',
    senderName: access.isSeller
      ? chatSellerDisplayName(conversation, sellerById(db, conversation.sellerId))
      : access.user.name || 'Покупець',
    text: filtered.text,
    media,
    blocked: filtered.blocked,
    blockedReason: filtered.blockedReason,
    readAt: '',
    createdAt: new Date().toISOString(),
  }

  db.messages = [...(db.messages || []), message]

  // The list preview has to say something for a photo-only message.
  const preview = chatMessagePreview({ text: filtered.text, media })

  const next = {
    ...conversation,
    listingId: chatListingIdOf(conversation),
    lastMessageText: preview,
    lastMessageAt: message.createdAt,
  }
  // A thread started before the listing copy existed fills it in on the next
  // message, so old threads gain the ad's title and photo without a migration.
  if (!conversation.listingTitle) {
    Object.assign(next, chatListingSnapshot(findListingAnywhere(db, chatListingIdOf(conversation))))
  }
  if (access.isSeller) next.buyerUnread = (Number(conversation.buyerUnread) || 0) + 1
  else next.sellerUnread = (Number(conversation.sellerUnread) || 0) + 1
  db.conversations[index] = next

  writeDb(db)
  res.status(201).json({ message, conversation: next })
})

// Emoji reactions on one message.
//
// The thread renders a picker on every bubble, so the endpoint behind it has to
// exist — a control that only looks like it reacts is worse than no control. One
// reaction per person per message: the same emoji again takes it away, another
// emoji replaces it.
function reactToMessage(req, res, forceRemove) {
  const db = readDb()
  if (!chatEnabledOf(db)) return res.status(403).json({ error: 'Чат тимчасово вимкнено' })

  const conversation = (db.conversations || []).find(
    (c) => String(c.id) === String(req.params.id)
  )
  if (!conversation) return res.status(404).json({ error: 'Діалог не знайдено' })

  const access = conversationAccess(req, db, conversation)
  if (!access.user || !(access.isBuyer || access.isSeller)) {
    return res.status(403).json({ error: 'Немає доступу до цього діалогу' })
  }

  const emoji = String(req.body?.emoji || '').trim()
  if (!emoji || emoji.length > 8) return res.status(400).json({ error: 'Невідома реакція' })

  const messages = db.messages || []
  const index = messages.findIndex(
    (m) =>
      String(m.id) === String(req.params.messageId) &&
      String(m.conversationId) === String(conversation.id)
  )
  if (index === -1) return res.status(404).json({ error: 'Повідомлення не знайдено' })

  const current = Array.isArray(messages[index].reactions) ? messages[index].reactions : []
  const mine = current.find((r) => String(r.userId) === String(access.user.id))
  const removing = forceRemove || (mine && mine.emoji === emoji)
  const others = current.filter((r) => String(r.userId) !== String(access.user.id))
  const reactions = removing
    ? others
    : [
        ...others,
        {
          emoji,
          userId: access.user.id,
          userName: access.user.name || '',
          createdAt: new Date().toISOString(),
        },
      ]

  const message = { ...messages[index], reactions }
  const nextMessages = [...messages]
  nextMessages[index] = message
  db.messages = nextMessages
  writeDb(db)
  res.json({ reactions, message })
}

app.post('/api/chat/conversations/:id/messages/:messageId/react', (req, res) =>
  reactToMessage(req, res, false)
)
app.delete('/api/chat/conversations/:id/messages/:messageId/react', (req, res) =>
  reactToMessage(req, res, true)
)

// The viewer opened the thread — their unread counter drops to zero.
app.post('/api/chat/conversations/:id/read', (req, res) => {
  const db = readDb()
  const index = (db.conversations || []).findIndex((c) => String(c.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Діалог не знайдено' })

  const conversation = db.conversations[index]
  const access = conversationAccess(req, db, conversation)
  if (!access.allowed) return res.status(403).json({ error: 'Немає доступу до цього діалогу' })

  const next = { ...conversation }
  if (access.isSeller) next.sellerUnread = 0
  if (access.isBuyer) next.buyerUnread = 0
  db.conversations[index] = next

  // The messages of the other side are stamped as read too, so the thread keeps
  // an honest record of when a reply was actually seen (the owner's audit view
  // reads the same rows). Nothing is stamped for the admin: the owner looking at
  // a thread must not mark it read for the buyer.
  if (access.user) {
    const stamp = new Date().toISOString()
    let touched = false
    db.messages = (db.messages || []).map((m) => {
      if (String(m.conversationId) !== String(conversation.id)) return m
      if (String(m.senderId) === String(access.user.id)) return m
      if (m.readAt) return m
      touched = true
      return { ...m, readAt: stamp }
    })
    if (!touched) db.messages = db.messages
  }

  writeDb(db)
  res.json(next)
})

// --- Owner's moderation & audit (admin token) -------------------------------

app.get('/api/admin/moderation', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const sellers = (db.sellers || []).filter((s) => s.status === 'pending')

  const shopOf = (sellerId) => (db.sellers || []).find((s) => String(s.id) === String(sellerId)) || null
  const accountOf = (userId) => (db.users || []).find((u) => String(u.id) === String(userId)) || null

  // Everything still waiting for a decision: a fresh submission (`pending`) and
  // one the automatic check flagged (`pending_review`). Each row carries who
  // submitted it, so the owner can judge the person, not only the text.
  const products = PRODUCT_COLLECTIONS.flatMap((collection) =>
    (db[collection] || [])
      .filter((p) => AWAITING_STATUSES.includes(String(p.moderationStatus || MODERATION.PENDING)))
      .map((p) => {
        const shop = shopOf(p.sellerId)
        const account = shop ? accountOf(shop.userId) : null
        return {
          ...p,
          collection,
          sellerName: shop?.name || '',
          sellerPhone: shop?.phone || '',
          sellerEmail: account?.email || '',
          reasons: Array.isArray(p.moderationReasons) ? p.moderationReasons : [],
        }
      })
  )

  // The automatic check's own queue, the most suspicious listing first.
  const pendingReview = products
    .filter((p) => p.moderationStatus === MODERATION.PENDING_REVIEW)
    .sort((a, b) => (Number(b.moderationScore) || 0) - (Number(a.moderationScore) || 0))

  // The owner's own catalogue items (no sellerId) never reach the seller queue
  // above, but the automatic check can flag them too — a listing typed straight
  // into the panel. They are shown in the same queue, marked as the owner's.
  const ownReview = PRODUCT_COLLECTIONS.flatMap((collection) =>
    (db[collection] || [])
      .filter((p) => !p.sellerId && p.moderationStatus === MODERATION.PENDING_REVIEW)
      .map((p) => ({
        ...p,
        collection,
        sellerName: 'Ваш каталог',
        sellerPhone: '',
        sellerEmail: '',
        reasons: Array.isArray(p.moderationReasons) ? p.moderationReasons : [],
      }))
  )

  res.json({
    sellers,
    products,
    pendingReview: [...pendingReview, ...ownReview].sort(
      (a, b) => (Number(b.moderationScore) || 0) - (Number(a.moderationScore) || 0)
    ),
  })
})

app.post('/api/admin/sellers/:id/status', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const status = String(req.body?.status || '')
  if (!SELLER_STATUSES.includes(status)) return res.status(400).json({ error: 'Невідомий статус' })

  const db = readDb()
  const index = (db.sellers || []).findIndex((s) => String(s.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Продавця не знайдено' })

  const seller = db.sellers[index]
  db.sellers[index] = {
    ...seller,
    status,
    rejectionReason: status === 'rejected' ? String(req.body?.rejectionReason || '').trim() : '',
    moderatedAt: new Date().toISOString(),
  }

  // The account follows the shop: an approved seller keeps the seller role, a
  // rejected one goes back to being an ordinary buyer.
  const userIndex = (db.users || []).findIndex((u) => String(u.id) === String(seller.userId))
  if (userIndex !== -1) {
    db.users[userIndex] = {
      ...db.users[userIndex],
      role: status === 'approved' ? 'seller' : 'user',
      sellerId: status === 'approved' ? seller.id : db.users[userIndex].sellerId || seller.id,
    }
  }

  writeDb(db)
  res.json(db.sellers[index])
})

app.post('/api/admin/products/:id/status', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const status = String(req.body?.status || '')
  if (!MODERATION_STATUSES.includes(status)) return res.status(400).json({ error: 'Невідомий статус' })
  const collection = String(req.body?.collection || '')
  const collections = PRODUCT_COLLECTIONS.includes(collection) ? [collection] : PRODUCT_COLLECTIONS

  const db = readDb()
  for (const name of collections) {
    const rows = db[name] || []
    const index = rows.findIndex((row) => String(row.id) === String(req.params.id))
    if (index === -1) continue
    rows[index] = {
      ...rows[index],
      moderationStatus: status,
      rejectionReason: status === 'rejected' ? String(req.body?.rejectionReason || '').trim() : '',
      moderatedAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
      reviewedBy: 'admin',
    }
    db[name] = rows
    // Every verdict is kept: the owner can always see what was decided, when and
    // why — including the reasons the automatic check gave.
    db.moderationLog = [
      {
        id: randomUUID(),
        listingId: rows[index].id,
        listingName: rows[index].name,
        collection: name,
        action: status === 'rejected' ? 'rejected' : 'approved',
        reasons: Array.isArray(rows[index].moderationReasons) ? rows[index].moderationReasons : [],
        note: String(req.body?.rejectionReason || '').trim(),
        score: Number(rows[index].moderationScore) || 0,
        actor: 'admin',
        createdAt: new Date().toISOString(),
      },
      ...(db.moderationLog || []),
    ].slice(0, 500)
    if (rows[index].sellerId) recalcSeller(db, rows[index].sellerId)
    writeDb(db)
    return res.json({ ...rows[index], collection: name })
  }
  res.status(404).json({ error: 'Товар не знайдено' })
})

// --- ONE switch: every listing visitors published, off / back on -----------
//
// The owner's own catalogue (boxes and pallets typed into the panel) must stay
// on the storefront while every listing a visitor published disappears at once
// — for a launch, a stocktake or a marketing reset. The state below is DERIVED
// from the rows themselves: there is no separate "sweep record" that could
// drift away from what shoppers actually see.

function visibilityStateOf(db) {
  let totalListings = 0
  let adminOwnedCount = 0
  let userOwnedCount = 0
  let hiddenCount = 0
  let lastSweepAt = ''
  for (const collection of PRODUCT_COLLECTIONS) {
    for (const row of db[collection] || []) {
      totalListings += 1
      if (isOwnerListing(row)) {
        adminOwnedCount += 1
        continue
      }
      userOwnedCount += 1
      if (isAdminHidden(row)) {
        hiddenCount += 1
        const at = String(row.adminHiddenAt || '')
        if (at > lastSweepAt) lastSweepAt = at
      }
    }
  }
  return {
    totalListings,
    adminOwnedCount,
    userOwnedCount,
    visibleUserCount: userOwnedCount - hiddenCount,
    hiddenCount,
    sweepActive: hiddenCount > 0,
    lastSweepAt,
  }
}

// One pass over every catalog section, one write: either every visitor listing
// comes off the storefront, or every listing the sweep took away comes back.
function sweepUserListings(db, hide) {
  const now = new Date().toISOString()
  const touchedSellers = new Set()
  let affected = 0

  for (const collection of PRODUCT_COLLECTIONS) {
    const rows = db[collection] || []
    let changed = false
    const next = rows.map((row) => {
      // The owner's own listings are out of reach of this switch.
      if (isOwnerListing(row)) return row

      if (hide) {
        // Already hidden, or never on the storefront in the first place
        // (awaiting review, rejected) — nothing to take away from shoppers.
        if (isAdminHidden(row) || !isPublicListing(row)) return row
        affected += 1
        changed = true
        if (row.sellerId) touchedSellers.add(String(row.sellerId))
        return { ...row, adminHidden: true, adminHiddenAt: now }
      }

      if (!isAdminHidden(row)) return row
      affected += 1
      changed = true
      if (row.sellerId) touchedSellers.add(String(row.sellerId))
      return { ...row, adminHidden: false, adminHiddenAt: null }
    })
    if (changed) db[collection] = next
  }

  // A shop's «товарів» counter follows what is actually on the storefront.
  for (const sellerId of touchedSellers) recalcSeller(db, sellerId)
  return affected
}

app.get('/api/admin/listings/visibility', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()

  // The owner's own listings, read-only: this is what stays on the site when
  // the switch is on, so the panel can show it before pressing the button.
  const ownListings = PRODUCT_COLLECTIONS.flatMap((collection) =>
    (db[collection] || [])
      .filter(isOwnerListing)
      .map((row) => ({
        id: row.id,
        name: String(row.name || ''),
        collection,
        price: Math.max(0, Math.round(Number(row.price) || 0)),
        moderationStatus: row.moderationStatus || MODERATION.APPROVED,
        imageUrl: (row.images || [])[0] || '',
        createdAt: row.createdAt || '',
      }))
  ).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))

  // Per-section numbers, so the owner sees where the visitor listings sit.
  const byCollection = PRODUCT_COLLECTIONS.map((collection) => {
    const rows = (db[collection] || []).filter((row) => !isOwnerListing(row))
    return {
      collection,
      total: rows.length,
      hidden: rows.filter(isAdminHidden).length,
    }
  }).filter((row) => row.total > 0)

  res.json({ state: visibilityStateOf(db), ownListings, byCollection })
})

const bulkVisibility = (hide) => (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const affected = sweepUserListings(db, hide)

  // The sweep is an owner decision like any other, so it lands in the same
  // audit log the moderation verdicts go to.
  db.moderationLog = [
    {
      id: randomUUID(),
      listingId: '',
      listingName: hide ? 'Усі об’явлення користувачів' : 'Усі об’явлення користувачів',
      collection: '',
      action: hide ? 'bulk_hidden' : 'bulk_restored',
      count: affected,
      reasons: [],
      score: 0,
      actor: 'admin',
      createdAt: new Date().toISOString(),
    },
    ...(db.moderationLog || []),
  ].slice(0, 500)

  writeDb(db)
  res.json({ affected, state: visibilityStateOf(db) })
}

app.post('/api/admin/listings/hide-user', bulkVisibility(true))
app.post('/api/admin/listings/restore-user', bulkVisibility(false))

// Every conversation, in full — the owner's audit view of the chat.
app.get('/api/admin/chats', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const conversations = (db.conversations || []).map((c) => {
    const shop = sellerById(db, c.sellerId)
    const buyer = (db.users || []).find((u) => String(u.id) === String(c.buyerId)) || null
    const messages = (db.messages || [])
      .filter((m) => String(m.conversationId) === String(c.id))
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
    return {
      ...c,
      // The same identity the customer-side routes use, plus the ad the thread
      // is about — the owner reads a thread, not a wall of unknown ids.
      listingId: chatListingIdOf(c),
      listing: threadListingPayload(db, c),
      sellerName: chatSellerDisplayName(c, shop),
      sellerPhone: shop?.phone || '',
      buyerName: buyer?.name || c.buyerName || 'Покупець',
      buyerEmail: buyer?.email || '',
      messages,
      messagesCount: messages.length,
      blockedCount: messages.filter((m) => m.blocked).length,
    }
  })
  conversations.sort((a, b) =>
    String(b.lastMessageAt || b.createdAt).localeCompare(String(a.lastMessageAt || a.createdAt))
  )
  res.json(conversations)
})

// ---------------------------------------------------------------------------
// PUBLIC FORMS — a visitor describes a request, the server decides the rest
//
// Four collections accept a POST from someone who is not signed in: an order
// (`carts`), a payment claim, a reply to a vacancy and a banner request. Every
// one of them used to store the request body as it arrived, which means the
// browser decided the order's price, its status and even which account it
// belonged to. A crafted POST could file an order for 1 ₴, mark it paid, or hang
// it on another person's account.
//
// Below, each public form has its own whitelist, and everything that carries
// meaning — the price of a line, the totals, the status, the owner of the row —
// is written by the server from the catalog and from the session.
// ---------------------------------------------------------------------------
const KIND_TO_COLLECTION = { box: 'boxes', pallet: 'pallets' }

/** The collection a cart line's `kind` points at, or '' when it points nowhere. */
const collectionOfKind = (kind) =>
  KIND_TO_COLLECTION[String(kind || '')] ||
  (PRODUCT_COLLECTIONS.includes(String(kind || '')) ? String(kind) : '')

/** The `kind` a cart line stores for a collection name. */
const kindOfCollection = (collection) =>
  collection === 'boxes' ? 'box' : collection === 'pallets' ? 'pallet' : collection

const text = (value, max = 200) => String(value ?? '').trim().slice(0, max)
const amount = (value) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

/**
 * An order placed from the checkout.
 *
 * Every line is re-priced from the listing it points at, so the browser cannot
 * post a pallet for 1 ₴. A line whose listing no longer exists keeps the price
 * the visitor saw (there is nothing to compare it with) but is stored as
 * unverified, and if not a single line survives the order is refused.
 */
function prepareOrder(db, body, sessionUser) {
  const raw = Array.isArray(body?.items) ? body.items.slice(0, 40) : []
  const lines = []
  for (const line of raw) {
    const productId = text(line?.productId, 80)
    if (!productId) continue
    const collection = collectionOfKind(line?.kind)
    const listing = collection
      ? (db[collection] || []).find(
          (row) => String(row.id) === productId && isPublicListing(row)
        )
      : null
    const qty = Math.min(99, Math.max(1, Math.round(Number(line?.qty) || 1)))
    lines.push({
      productId,
      title: listing ? String(listing.name) : text(line?.title, 160),
      price: listing
        ? Math.max(0, Math.round(Number(listing.price) || 0))
        : amount(line?.price),
      qty,
      image: listing ? (listing.images || [])[0] || '' : text(line?.image, 300),
      kind: listing ? kindOfCollection(collection) : text(line?.kind, 40),
      slug: listing ? String(listing.slug || '') : text(line?.slug, 200),
      fromCatalog: Boolean(listing),
    })
  }
  if (!lines.length) return { error: 'Кошик порожній — додайте товар і спробуйте ще раз.' }
  // Not one line points at a listing that still exists, so every price in the
  // cart is the browser's own number — the whole order would be a fiction.
  if (lines.every((line) => !line.fromCatalog)) {
    return { error: 'Цих товарів більше немає в каталозі — оновіть кошик і спробуйте ще раз.' }
  }

  const name = text(body?.userName, 120)
  if (name.length < 2) return { error: 'Вкажіть ім’я та прізвище.' }
  const phone = formatUaPhone(body?.phone)
  if (!isValidUaPhone(phone)) return { error: 'Вкажіть коректний номер телефону у форматі +380 XX XXX XX XX.' }

  const deliveryMethod = text(body?.deliveryMethod, 60)
  const method = (db.deliveryMethods || []).find((row) => String(row.id) === deliveryMethod)
  if (method) {
    if (method.enabled === false) return { error: 'Цей спосіб доставки недоступний.' }
    if (method.needsCity && !text(body?.city, 120)) return { error: 'Вкажіть місто доставки.' }
    if (method.needsBranch && !text(body?.branch, 200)) {
      return { error: `Вкажіть ${String(method.branchLabel || 'адресу').toLowerCase()}.` }
    }
  }

  const paymentMethod = text(body?.paymentMethod, 60)
  const payment = (db.paymentMethods || []).find((row) => String(row.id) === paymentMethod)
  if (payment && payment.enabled === false) return { error: 'Цей спосіб оплати недоступний.' }

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0)
  // Delivery is the shop's own number: a browser cannot discount it away, but it
  // also cannot invent a delivery fee above the most expensive method.
  const maxDelivery = Math.max(
    0,
    ...(db.deliveryMethods || []).map((row) => Math.round(Number(row.price) || 0))
  )
  const deliveryPrice = Math.min(maxDelivery, amount(body?.deliveryPrice))

  return {
    order: {
      userId: sessionUser ? String(sessionUser.id) : '',
      userName: name,
      userLogin: sessionUser ? String(sessionUser.login || sessionUser.email || '') : '',
      // The e-mail on the invoice is the one the buyer typed (a receipt may go to
      // an accountant); the account's own address is only a fallback.
      userEmail:
        normalizeEmail(text(body?.userEmail, 160)) ||
        (sessionUser ? String(sessionUser.email || '') : ''),
      phone,
      comment: text(body?.comment, 1000),
      deliveryMethod,
      deliveryLabel: text(body?.deliveryLabel, 120) || String(method?.name || ''),
      city: text(body?.city, 120),
      branch: text(body?.branch, 200),
      paymentMethod,
      paymentLabel: text(body?.paymentLabel, 120) || String(payment?.name || ''),
      companyName: text(body?.companyName, 160),
      taxId: text(body?.taxId, 40),
      items: lines,
      itemsSummary: lines
        .map((line) => `${line.title} — ${line.qty} × ${line.price.toLocaleString('uk-UA')} ₴`)
        .join('\n'),
      subtotal,
      deliveryPrice,
      total: subtotal + deliveryPrice,
      pallets: lines.reduce((sum, line) => sum + (line.kind === 'pallet' ? line.qty : 0), 0),
      wholesale: Boolean(body?.wholesale),
      wholesaleQty: Math.max(0, Math.round(Number(body?.wholesaleQty) || 0)),
      // State belongs to the shop, never to the form.
      status: 'new',
      paymentStatus: '',
      paidRequestedAt: null,
      updatedAt: new Date().toISOString(),
    },
  }
}

/** A reply to a vacancy: the form sends the person, the server the state. */
function prepareJobApplication(db, body, sessionUser) {
  const jobId = text(body?.jobId, 80)
  const job = (db.jobs || []).find((row) => String(row.id) === jobId)
  if (!job) return { error: 'Вакансію не знайдено — оновіть сторінку.' }
  const name = text(body?.name, 120)
  if (name.length < 2) return { error: 'Вкажіть ім’я.' }
  const phone = formatUaPhone(body?.phone)
  if (!isValidUaPhone(phone)) return { error: 'Вкажіть коректний номер телефону.' }
  return {
    row: {
      jobId: job.id,
      jobTitle: String(job.title || ''),
      company: String(job.company || ''),
      name,
      phone,
      message: text(body?.message, 2000),
      userId: sessionUser ? String(sessionUser.id) : '',
      status: 'new',
    },
  }
}

/** «Я оплатив(ла)» — a claim about an existing order, valued from that order. */
function preparePaymentClaim(db, body, sessionUser) {
  const orderId = text(body?.orderId, 80)
  const order = (db.carts || []).find((row) => String(row.id) === orderId)
  if (!order) return { error: 'Замовлення не знайдено — оновіть сторінку.' }
  const orderNumber = String(order.id).slice(-6).toUpperCase()
  return {
    row: {
      orderId: String(order.id),
      orderNumber: text(body?.orderNumber, 40) || `№${orderNumber}`,
      // The amount owed is the order's own total, not the number the browser sent.
      amount: Math.max(0, Math.round(Number(order.total) || 0)),
      customerName: String(order.userName || ''),
      phone: String(order.phone || ''),
      email: String(order.userEmail || ''),
      itemsSummary: String(order.itemsSummary || ''),
      userId: sessionUser ? String(sessionUser.id) : String(order.userId || ''),
      status: 'awaiting',
      paidRequestedAt: new Date().toISOString(),
    },
  }
}

/** A request for a banner spot: a description of the campaign, nothing else. */
function prepareBannerRequest(db, body, sessionUser) {
  const campaignTitle = text(body?.campaignTitle, 120)
  if (campaignTitle.length < 3) return { error: 'Вкажіть назву рекламної кампанії.' }
  const linkUrl = text(body?.linkUrl, 500)
  if (!/^(https?:\/\/|\/)/i.test(linkUrl)) return { error: 'Вкажіть коректне посилання.' }
  const imageUrl = text(body?.imageUrl, 500)
  if (imageUrl && !/^(\/uploads\/|https?:\/\/)/i.test(imageUrl)) {
    return { error: 'Зображення має бути завантажене на сайт або посиланням https://.' }
  }
  return {
    row: {
      bannerType: text(body?.bannerType, 40),
      duration: text(body?.duration, 40),
      price: Math.min(100000, amount(body?.price)),
      campaignTitle,
      linkUrl,
      imageUrl,
      comment: text(body?.comment, 1000),
      userId: sessionUser ? String(sessionUser.id) : '',
      userName: sessionUser ? String(sessionUser.name || '') : '',
      userEmail: sessionUser ? String(sessionUser.email || '') : '',
      status: 'pending',
    },
  }
}

const PUBLIC_FORMS = {
  carts: prepareOrder,
  jobApplications: prepareJobApplication,
  paymentClaims: preparePaymentClaim,
  bannerRequests: prepareBannerRequest,
}

// Buying on the public «Тарифи та просування» page: a package of publications
// or one paid placement of a listing. Priced from the owner's rows, paid from
// the balance first and by card transfer when it is short — the transfer is
// finished by the owner's confirmation in the same payment queue as everything
// else on the site.
//
// Registered ABOVE the generic /api/:collection guard: `/api/me/tariffs` would
// otherwise be read as the collection «me», row «tariffs».
registerTariffRoutes(app, {
  readDb,
  writeDb,
  currentUser,
  isAuthed,
  limiter,
  listingCollections: PRODUCT_COLLECTIONS,
  walletOf,
  saveWallet,
  pushWalletTransaction,
  createPaymentRequest,
  paymentCardOf,
  choosePaymentMethod,
  shortfallFor,
  findOwnedListing,
  sellerOfUser,
  isPublicListing,
  promotionEnd,
  randomUUID,
})

// The owner's Telegram bot: connection test, receiving chat discovery, and a
// manual «надіслати зараз». Mounted next to the tariff routes it serves; the
// background sender is started once the server is listening, below.
registerTelegramRoutes(app, {
  readDb,
  writeDb,
  isAuthed,
  limiter,
})

// The home page's aggregate feed and the owner's control of it. Registered
// ABOVE the generic /api/:collection guard because `app.use('/api/:collection')`
// matches by prefix: `/api/home` would otherwise be read as the collection
// «home», and `/api/home/admin/blocks` as an unknown row of it.
registerHomeRoutes(app, {
  readDb,
  writeDb,
  isAuthed,
  limiter,
})

// The price list of advertising. Also ABOVE the generic guard: `/api/promotion-pricing`
// would otherwise be read as a row of a collection called «promotion-pricing».
// The public read is what a checkout charges; the admin writes are what the
// panel's «Ціни та тарифи» screen saves.
registerPromotionPricingRoutes(app, {
  readDb,
  writeDb,
  isAuthed,
  limiter,
})

// The advertising campaigns. Also ABOVE the generic guard: `/api/ad-promotions`
// would otherwise be read as a row of a collection called «ad-promotions». The
// public read is what a dialog prints and the checkout charges; the admin writes
// are what the panel's «Акції та знижки» screen saves.
registerAdPromotionRoutes(app, {
  readDb,
  writeDb,
  isAuthed,
  limiter,
})

// Тов-баннер — also ABOVE the generic guard, so `/api/product-banner` is never
// read as a collection named «product-banner». The public read is what the
// listing page puts in its paid place; the admin writes are the panel's screen.
registerProductBannerRoutes(app, {
  readDb,
  writeDb,
  isAuthed,
  limiter,
})

// Buying that strip — the public order form, the guest's own order page, the
// slip, and the owner's confirmation that turns a paid order into a running
// banner. Also ABOVE the generic guard: `/api/product-banner/orders` would
// otherwise be read as a row of a collection named «product-banner».
registerBannerOrderRoutes(app, {
  readDb,
  writeDb,
  currentUser,
  isAuthed,
  limiter,
  paymentCardOf,
})

// «Моя реклама» — the account's own feed of advertising orders, composed from
// the very rows the modules above write. Also ABOVE the generic guard, or
// `/api/me/ads` would be read as a row of a collection named «me».
registerMyAdsRoutes(app, {
  readDb,
  currentUser,
  limiter,
  listingCollections: PRODUCT_COLLECTIONS,
})

// РЕКЛАМА › Оплати та квитанції — the owner's control desk for the money of
// every advertising service. It adds no payment engine: the rows are derived
// from the two instruments already in place (`paymentRequests`, `bannerOrders`),
// and a decision is performed by the function that owns that purchase — the
// order engine's `performAdOrderAction()` or the card queue's
// `confirmCardPayment()` / `rejectCardPayment()` below. Also ABOVE the generic
// guard, or `/api/admin/ads-payments` would be read as a row of a collection
// called «admin».
registerAdsPaymentRoutes(app, {
  readDb,
  writeDb,
  isAuthed,
  limiter,
  confirmCardPayment,
  rejectCardPayment,
})

// РЕКЛАМА › Статистика реклами — every advertising number of the site, derived
// from the rows the modules above already write. Read-only, so it needs nothing
// but a fresh read of db.json and the owner's token. Also ABOVE the generic
// guard, or `/api/admin/ads-stats` would be read as a row of a collection called
// «admin».
registerAdsStatsRoutes(app, {
  readDb,
  isAuthed,
  limiter,
})

// «Банерна реклама» › Місця розміщення — the CATALOG side of the inventory: the
// real categories and sub-categories of db.json, their nesting, their addresses
// and whether advertising is possible on each. Read-only and derived on every
// request, so a category added, renamed, hidden or deleted in the panel shows up
// by itself — with no duplicate row and nothing stored twice. Also ABOVE the
// generic guard, or `/api/banner-inventory` would be read as a collection named
// «banner-inventory».
registerBannerInventoryRoutes(app, {
  readDb,
  isAuthed,
  limiter,
})

// The banner FORM — create, edit, the four lifecycle moves, the change log and
// the schedule-aware public read. Registered ABOVE the generic guard, or
// `/api/banner-form` would be read as a row of a collection named
// «banner-form». It writes only `adBanners` and `bannerHistory`: the places, the
// prices, the orders, the payments and VIP/ТОП are untouched.
registerBannerFormRoutes(app, {
  readDb,
  writeDb,
  isAuthed,
  limiter,
  // The journal names the administrator who acted, not just «admin» — see
  // `actorOf` in server-banner-form.js. The shared owner password keeps the
  // familiar word; a promoted account signs with its own name.
  sessionOf: adminSession,
})

// «Банерна реклама» › Налаштування оплати реклами — the money side of banner
// advertising: the card a buyer transfers to, the switch that opens or closes
// payment, and the journal of every change to it. Registered ABOVE the generic
// guard, or `/api/banner-payment-settings` would be read as a collection. It
// writes only `bannerPaymentSettings`, `bannerPaymentSettingsHistory` and one
// line of `auditLog`: orders, receipts, payments, prices, places and VIP/ТОП are
// untouched. `sessionOf` names the administrator in the journal.
registerBannerPaymentSettingsRoutes(app, {
  readDb,
  writeDb,
  isAuthed,
  limiter,
  sessionOf: adminSession,
})

// The advertising PLACES — one validated door for «Місця розміщення». Registered
// ABOVE the generic guard, or `/api/ad-slots` would be read as a collection named
// «ad-slots». It writes only `adSlots`, `adSlotHistory` and one line of
// `auditLog`: banners, orders, receipts, payments, prices and VIP/ТОП are
// untouched. `sessionOf` names the administrator in the journal.
registerAdSlotsRegistryRoutes(app, {
  readDb,
  writeDb,
  isAuthed,
  limiter,
  sessionOf: adminSession,
})

// The section's own STATUS read — a summary of the rows the four modules above
// already wrote. Read-only on purpose: a status screen must never be the thing
// that saves a requisite, a limit or a place.
registerBannerAdSettingsRoutes(app, {
  readDb,
  isAuthed,
  limiter,
})

// The PUBLIC resolution of the same system — what a visitor's page is allowed to
// draw, in which place, right now. Registered ABOVE the generic guard so
// `/api/public/banners` is not read as a row of a collection named «public». It
// writes nothing: the banners come from server-banner-form.js, the places from
// server-ad-slots-registry.js, and this route only decides which of them a page
// may show at this moment.
registerPublicBannerRoutes(app, {
  readDb,
  limiter,
})

// ── The clock that keeps the paid periods honest (part 7.4) ─────────────────
//
// Created here and started in `app.listen()` below, so the catch-up runs BEFORE
// the first request is answered: a banner whose window opened or closed while
// the server was down is recorded with its real moment at boot, not when someone
// happens to open a page. The runner writes db.json only when it changed
// something, so an idle minute costs nothing.
const bannerLifecycleRunner = createBannerLifecycleRunner({
  readDb,
  writeDb,
  // The same disk check the publish gate uses: a banner whose picture was tidied
  // off the server is not activated behind the owner's back.
  imageExists: imageIsStored,
  log: console,
})

// Its admin half: «коли автоматика востаннє дивилася» and «перевірити зараз».
// Registered ABOVE the generic guard, or `/api/banner-lifecycle` would be read as
// a collection named «banner-lifecycle».
registerBannerLifecycleRoutes(app, {
  runner: bannerLifecycleRunner,
  isAuthed,
  limiter,
})

// Guard every collection route. Reads are public except for PRIVATE
// collections; writes need the token except a POST to a PUBLIC_POST collection.
app.use('/api/:collection', (req, res, next) => {
  const { collection } = req.params
  // The security layer's own tables are not content: no token opens them.
  if (INTERNAL_COLLECTIONS.has(collection)) return res.status(404).json({ error: 'Not found' })

  const authed = isAuthed(req)
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (PRIVATE.has(collection) && !authed) return res.status(401).json({ error: 'Unauthorized' })
    return next()
  }
  if (req.method === 'POST' && PUBLIC_POST.has(collection)) {
    // A public form is the easiest thing to flood — orders and payment claims
    // are capped per address.
    const result = rateLimit(`public-post:${clientIp(req)}`, 30, 60 * 60 * 1000)
    if (!result.allowed) {
      res.set('Retry-After', String(result.retryAfter))
      logSecurityEvent({ type: 'rate_limited', ip: clientIp(req), detail: `POST ${collection}` })
      return res.status(429).json({ error: 'Забагато запитів. Спробуйте пізніше.' })
    }
    return next()
  }
  if (!authed) return res.status(401).json({ error: 'Unauthorized' })
  next()
})

// Moderation gate for PUBLIC reads. A product a seller just submitted, or a shop
// still waiting for approval, must not be reachable from the storefront — not in
// the list and not by its direct URL. The admin token sees everything.
function isPublicRow(collection, row) {
  if (PRODUCT_COLLECTIONS.includes(collection)) {
    // `approved` (the owner's verdict) and `auto_approved` (the automatic check
    // found nothing) are public; `pending`, `pending_review` and `rejected` are not.
    return isPublicListing(row)
  }
  // Vacancies follow the same rule as products: a vacancy the owner has not
  // published yet must not be reachable from the storefront, not even by URL.
  if (collection === 'jobs') {
    return !row.moderationStatus || row.moderationStatus === 'approved'
  }
  if (collection === 'sellers') return row.status === 'approved'
  return true
}

app.get('/api/:collection', (req, res) => {
  let rows = readDb()[req.params.collection] || []
  // Account rows carry password hashes — strip them even for the admin panel.
  if (req.params.collection === 'users') rows = rows.map(publicUser)
  // The Telegram bot token is a password to the owner's phone: it is written
  // once from the panel's own route and never handed back through the generic
  // API — not even to a logged-in admin. The panel learns «задано ••••1234»
  // from its own endpoint.
  if (req.params.collection === 'telegramSettings') rows = rows.map(hideBotToken)
  if (!isAuthed(req)) rows = rows.filter((row) => isPublicRow(req.params.collection, row))
  // Accounts and shops carry a derived «на сайті зараз» flag, computed from
  // lastSeenAt on every read so it can never go stale.
  if (req.params.collection === 'users' || req.params.collection === 'sellers') {
    rows = rows.map(withPresence)
  }
  res.json(rows)
})

app.get('/api/:collection/:id', (req, res) => {
  const item = (readDb()[req.params.collection] || []).find((row) => String(row.id) === req.params.id)
  if (!item) return res.status(404).json({ error: 'Not found' })
  if (!isAuthed(req) && !isPublicRow(req.params.collection, item)) {
    return res.status(404).json({ error: 'Not found' })
  }
  if (req.params.collection === 'users') return res.json(withPresence(publicUser(item)))
  if (req.params.collection === 'sellers') return res.json(withPresence(item))
  if (req.params.collection === 'telegramSettings') return res.json(hideBotToken(item))
  res.json(item)
})

// ── An advertising place's size, validated on the way in ────────────────────
//
// A place is a strip with a real size: the picture's own width and height plus
// the caps of each screen (computer, tablet, phone). Those seven numbers are the
// only columns a size write may touch — the name, the switches and the banners
// sold there are never part of this, so saving a size cannot change what a place
// IS.
//
// The column the page reserves is the ceiling: a place may be narrowed, never
// widened over its neighbours. The numbers are stored normalised, so the panel,
// the site and this server can never hold three different ideas of one strip.
function prepareSlotSize(input, previous = {}) {
  const merged = { ...(previous || {}), ...(input || {}) }
  const key = String(merged.key || merged.id || '').trim()
  const template = SLOT_TEMPLATES.find((slot) => slot.key === key) || null
  // A row whose page is gone has no template: its own stored column is the only
  // room it ever had, so that becomes the ceiling instead of an invented one.
  const reference = template || {
    maxWidth: Number(previous?.maxWidth) || Number(merged.maxWidth) || 1240,
    ratio: String(previous?.ratio || merged.ratio || '8/1'),
  }
  return normalizeSlotSizeFields(merged, { template: reference })
}

app.post('/api/:collection', (req, res) => {
  const db = readDb()
  const { collection } = req.params
  // Only a collection that already exists can receive a row. Without this a
  // POST to a name nobody uses quietly created a new collection in db.json.
  if (!Array.isArray(db[collection])) return res.status(404).json({ error: 'Not found' })
  const item = { ...req.body, id: randomUUID(), createdAt: new Date().toISOString() }
  // A public form is not trusted with the parts of a row that decide money,
  // state or ownership: the server writes those from the catalog and the session.
  // The admin panel keeps the raw body — the owner is allowed to type a row.
  const prepare = PUBLIC_FORMS[collection]
  if (prepare && !isAuthed(req)) {
    const prepared = prepare(db, req.body, currentUser(req))
    if (prepared.error) return res.status(400).json({ error: prepared.error })
    Object.assign(item, prepared.order || prepared.row)
  }
  // The owner adds catalog items from the admin panel — those are approved by
  // definition and belong to the owner's own catalogue, so the «hide every
  // visitor's listing» switch never takes them away. Only a seller's own
  // submission starts as «на перевірці».
  if (PRODUCT_COLLECTIONS.includes(collection)) {
    if (!item.moderationStatus) item.moderationStatus = 'approved'
    if (typeof item.createdByAdmin !== 'boolean') item.createdByAdmin = true
    if (typeof item.adminHidden !== 'boolean') item.adminHidden = false
    item.adminHiddenAt = item.adminHidden ? item.adminHiddenAt || new Date().toISOString() : null
  }
  if (collection === 'sellers' && !item.status) item.status = 'approved'
  // A block is validated and stored in one comparable form, so the panel cannot
  // save «067 214 55 08» and «+380672145508» as two different people.
  if (collection === 'blocks') {
    const prepared = prepareBlock(item)
    if (prepared.error) return res.status(400).json({ error: prepared.error })
    Object.assign(item, prepared.block, { createdBy: 'admin' })
  }
  // A top-up promotion is validated here, and switching one on switches the
  // others off — only one bonus can run at a time.
  let enforceSinglePromotion = false
  if (collection === TOPUP_PROMOTIONS) {
    const prepared = prepareTopupPromotion(item)
    if (prepared.error) return res.status(400).json({ error: prepared.error })
    Object.assign(item, prepared.promotion)
    enforceSinglePromotion = item.active === true
  }
  // An advertising place keeps the size the owner set — checked and normalised,
  // so a typo in a width cannot reach the site and cover the goods.
  if (collection === AD_SLOTS_COLLECTION) {
    const prepared = prepareSlotSize(item)
    if (prepared.error) return res.status(400).json({ error: prepared.error })
    Object.assign(item, prepared.size)
  }
  db[collection] = [...(db[collection] || []), item]
  if (enforceSinglePromotion) deactivateOtherPromotions(db, item.id)
  writeDb(db)
  res.status(201).json(item)
})

const replace = (merge) => (req, res) => {
  const db = readDb()
  const { collection, id } = req.params
  const rows = db[collection] || []
  const index = rows.findIndex((row) => String(row.id) === id)
  if (index === -1) return res.status(404).json({ error: 'Not found' })
  const previous = rows[index]
  const next = merge ? { ...previous, ...req.body, id: previous.id } : { ...req.body, id: previous.id }
  // A block edited in the panel goes through the same validation as a new one.
  if (collection === 'blocks') {
    const prepared = prepareBlock(req.body, previous)
    if (prepared.error) return res.status(400).json({ error: prepared.error })
    Object.assign(next, prepared.block)
  }
  // The admin panel edits accounts without ever seeing the password hash, so a
  // full replace must not silently erase the credentials — and a hash sent in
  // the body is ignored: only the server writes credentials.
  if (collection === 'users') {
    next.passwordBcrypt = previous.passwordBcrypt
    next.passwordHash = previous.passwordHash
    next.passwordSalt = previous.passwordSalt
    next.failedLoginAttempts = previous.failedLoginAttempts
    next.lockedUntil = previous.lockedUntil
    // Login and phone are set by the visitor in their own cabinet and are not
    // part of the admin form — keep them when the admin saves other fields.
    if (!next.login) next.login = previous.login
    if (next.phone === undefined) next.phone = previous.phone
    // The profile photo is uploaded by the visitor, never typed into the admin
    // form — a save from the panel must not wipe it.
    if (next.avatarUrl === undefined) next.avatarUrl = previous.avatarUrl
    if (next.email) next.email = normalizeEmail(next.email)
  }
  // A place's banner size: the same validation as a new row, applied to the row
  // as it will be stored. A size save never touches the name, the switches or
  // the history — only the seven numbers a banner is drawn from.
  if (collection === AD_SLOTS_COLLECTION) {
    const prepared = prepareSlotSize(req.body, previous)
    if (prepared.error) return res.status(400).json({ error: prepared.error })
    Object.assign(next, prepared.size)
  }
  rows[index] = next
  db[collection] = rows
  // A listing edited in the panel keeps the two visibility flags unless the
  // body states them explicitly — a typo fix must not put a swept listing back
  // on the storefront or hand a visitor's listing to the owner.
  if (PRODUCT_COLLECTIONS.includes(collection)) {
    if (typeof next.createdByAdmin !== 'boolean') next.createdByAdmin = previous.createdByAdmin === true
    if (typeof next.adminHidden !== 'boolean') next.adminHidden = previous.adminHidden === true
    if (next.adminHidden) {
      if (!next.adminHiddenAt) next.adminHiddenAt = previous.adminHiddenAt || new Date().toISOString()
    } else {
      next.adminHiddenAt = null
    }
  }
  if (PRODUCT_COLLECTIONS.includes(collection) && next.sellerId) recalcSeller(db, next.sellerId)
  // A promotion saved from the panel goes through the same validation as a new
  // one, and an active one switches every other promotion off.
  if (collection === TOPUP_PROMOTIONS) {
    const prepared = prepareTopupPromotion(req.body, previous)
    if (prepared.error) return res.status(400).json({ error: prepared.error })
    Object.assign(rows[index], prepared.promotion)
    if (rows[index].active) deactivateOtherPromotions(db, rows[index].id)
  }
  writeDb(db)
  if (collection === 'users') return res.json(publicUser(rows[index]))
  if (collection === 'telegramSettings') return res.json(hideBotToken(rows[index]))
  res.json(rows[index])
}

app.put('/api/:collection/:id', replace(false))
app.patch('/api/:collection/:id', replace(true))

app.delete('/api/:collection/:id', (req, res) => {
  const db = readDb()
  const { collection, id } = req.params
  const rows = db[collection] || []
  const removed = rows.find((row) => String(row.id) === id)
  const next = rows.filter((row) => String(row.id) !== id)
  if (next.length === rows.length) return res.status(404).json({ error: 'Not found' })
  db[collection] = next
  if (PRODUCT_COLLECTIONS.includes(collection) && removed?.sellerId) {
    recalcSeller(db, removed.sellerId)
  }
  // A deleted account must not keep a live session behind it.
  if (collection === 'users') {
    revokeSessionsOf(db, id, 'user')
  }
  writeDb(db)
  res.status(204).end()
})

// Static front-end LAST, so it never shadows /api.
if (existsSync(DIST)) {
  app.use(express.static(DIST))
  // SPA fallback for NAVIGATIONS only. A missing asset must still 404 —
  // answering 200/index.html for /assets/*.js would hide a broken bundle from
  // the automated smoke check and ship a blank page as "working".
  app.get('*', (req, res, next) => {
    const isAsset = extname(req.path) !== ''
    if (isAsset && !(req.headers.accept || '').includes('text/html')) return next()
    res.sendFile(join(DIST, 'index.html'))
  })
}

app.listen(PORT, () => {
  console.log(`server on ${PORT}`)

  // The banner clock: a catch-up pass now (windows that opened or closed while
  // the process was down are recorded with their real moments), then one pass a
  // minute, with no administrator and no request needed.
  bannerLifecycleRunner.start()

  // Two jobs on one clock: a package that ran out of time is closed and the
  // owner is told, and every notification waiting in the outbox is sent to
  // Telegram. Both start idle when the bot is not configured, so a shop that
  // never touches Telegram loses nothing — the notices stay in the panel.
  startTelegramWorker(
    {
      readDb,
      writeDb,
      // Closing expired packages belongs to the tariff engine; the worker only
      // gives it a clock, so expiries are noticed without a visitor.
      sweep: sweepSubscriptions,
    },
    { tickMs: 20000, sweepMs: 5 * 60 * 1000 }
  )

  const bot = telegramStatus({ readDb }).settings
  console.log(
    bot.configured
      ? '[telegram] bot configured — order and receipt notices go to Telegram'
      : '[telegram] bot not configured — notices are kept in the admin panel'
  )
})
