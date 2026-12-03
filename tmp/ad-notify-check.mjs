// Verification harness for the paid-advertising Telegram events (task 2).
// Runs entirely on a COPY of db.json held in memory — the real base is never
// written, and no test payment/order is created on disk.

import { createServer } from 'http'
import { readFileSync, writeFileSync } from 'fs'
import { createHash } from 'crypto'

const REAL_DB = 'db.json'
const beforeHash = createHash('sha256').update(readFileSync(REAL_DB)).digest('hex')

// --- A stub Bot API: records every message, answers like Telegram -----------
const received = []
let failMode = false // simulates the Bot API being down
const stub = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => { body += chunk })
  req.on('end', () => {
    const method = req.url.split('/').pop()
    let payload = {}
    try { payload = JSON.parse(body) } catch { payload = { raw: body.slice(0, 200) } }
    res.setHeader('Content-Type', 'application/json')
    if (failMode) {
      res.statusCode = 502
      res.end(JSON.stringify({ ok: false, description: 'Bad Gateway' }))
      return
    }
    received.push({ method, payload })
    res.end(JSON.stringify({ ok: true, result: { message_id: received.length } }))
  })
})
await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve))
const port = stub.address().port

process.env.TELEGRAM_BOT_TOKEN = '111111:TEST-TOKEN'
process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${port}`
process.env.TELEGRAM_ADMIN_CHAT_ID = ''

const { deliverPending, settingsOf, notificationJournal } = await import('../server-telegram.js')
const {
  AD_EVENT_BY_SERVICE,
  adNotifyKey,
  emitPaidAdOrder,
  syncPaidAdNotifications,
  adNotificationSyncState,
} = await import('../server-ad-notifications.js')
const { performAdOrderAction, findBannerOrder } = await import('../server-product-banner-orders.js')

// --- The in-memory database ------------------------------------------------
let state = JSON.parse(readFileSync(REAL_DB, 'utf8'))
const deps = { readDb: () => state, writeDb: (next) => { state = next } }

// A bot that is switched on, with a chat, and every event enabled.
state.telegramSettings = [{ id: 'telegram', enabled: true, adminChatId: '424242' }]
state.telegramOutbox = []
state.telegramNotification = []
state.telegramErrorLog = []
state.adminNotifications = []

const now = Date.now()
const iso = (offsetMs = 0) => new Date(now + offsetMs).toISOString()
const DAY = 24 * 60 * 60 * 1000

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const user = (state.users || [])[0]
const listing = (state.pallets || state.electronics || [])[0] || {}
const drain = async () => {
  const summary = await deliverPending(deps, { force: true, limit: 25 })
  return summary
}
const sentTexts = () => received.map((row) => String(row.payload.text || ''))

// --- 1. Baseline -----------------------------------------------------------
const baseline = syncPaidAdNotifications(deps, { now })
check('first scan only sets the watermark', baseline.baseline === true && baseline.recorded === 0,
  `startedAt=${adNotificationSyncState(state).startedAt}`)
check('seed history is not announced', received.length === 0)

// --- 2. A paid VIP bought from the balance --------------------------------
const vipRow = {
  id: 'test-vip-1',
  listingId: listing.id || 'listing-1',
  listingName: listing.name || 'Тестове оголошення',
  collection: 'pallets',
  userId: user?.id || 'user-1',
  sellerId: '',
  tier: 'vip',
  days: 7,
  price: 149,
  basePrice: 179,
  discountAmount: 30,
  campaignId: 'test-campaign',
  paidFrom: 'wallet',
  paymentMethod: 'balance',
  paymentStatus: 'paid',
  status: 'active',
  startAt: iso(0),
  endAt: iso(7 * DAY),
  createdAt: iso(1_000),
}
state.promotions = [vipRow, ...(state.promotions || [])]

const firstScan = syncPaidAdNotifications(deps, { now: now + 2_000 })
check('a paid VIP becomes exactly one notification', firstScan.recorded === 1 && firstScan.queued === 1,
  JSON.stringify({ recorded: firstScan.recorded, queued: firstScan.queued, duplicates: firstScan.duplicates }))

const delivered = await drain()
const vipText = sentTexts().find((text) => text.includes('VIP')) || ''
check('the VIP message reaches Telegram', delivered.sent >= 1 && Boolean(vipText), `sent=${delivered.sent}`)
check('the VIP message carries the order number', /Замовлення: №/.test(vipText))
check('the VIP message names the buyer', /Користувач: /.test(vipText))
check('the VIP message names the listing', vipText.includes(String(vipRow.listingName)))
check('the VIP message carries the listing id', vipText.includes(String(vipRow.listingId)))
check('the VIP message carries the paid amount', vipText.includes('149 ₴'))
check('the VIP message carries the discount and the base price',
  vipText.includes('Знижка:') && vipText.includes('179 ₴'))
check('the VIP message carries the term', vipText.includes('Строк розміщення VIP: 7 днів'))
check('the VIP message carries the operation moment', /Дата й час операції: \d{2}\.\d{2}\.\d{4}/.test(vipText))
check('the VIP message uses its own emoji', vipText.startsWith('👑'))
console.log('\n--- VIP message ---\n' + vipText + '\n-------------------\n')

// --- 3. No duplicate on a second scan or a second delivery ----------------
const secondScan = syncPaidAdNotifications(deps, { now: now + 4_000 })
const secondDelivery = await drain()
check('a second scan announces nothing', secondScan.recorded === 0 && secondScan.duplicates === 1,
  JSON.stringify({ recorded: secondScan.recorded, duplicates: secondScan.duplicates }))
check('no second message is sent for the same order', secondDelivery.sent === 0, `sent=${secondDelivery.sent}`)
check('the journal holds one row for the VIP', notificationJournal(deps).rows.filter((row) => row.eventType === 'vip_purchase').length === 1)

// --- 4. An unpaid transfer is never announced ------------------------------
state.paymentRequests = [{
  id: 'test-request-1',
  kind: 'promotion',
  reference: 'TOP-900001',
  userId: user?.id || 'user-1',
  userName: user?.name || '',
  userEmail: user?.email || '',
  amount: 79,
  title: listing.name || 'Тестове оголошення',
  refId: listing.id || 'listing-1',
  tier: 'top',
  days: 7,
  status: 'pending',
  createdAt: iso(3_000),
}, ...(state.paymentRequests || [])]

const unpaidScan = syncPaidAdNotifications(deps, { now: now + 6_000 })
check('an unpaid TOP order is not announced', unpaidScan.recorded === 0,
  JSON.stringify({ recorded: unpaidScan.recorded, duplicates: unpaidScan.duplicates }))

// --- 5. The same request, confirmed by the owner --------------------------
const pending = state.paymentRequests.find((row) => row.id === 'test-request-1')
pending.status = 'confirmed'
pending.decidedAt = iso(5_000)
state.promotions = [{
  id: 'test-top-1',
  listingId: listing.id || 'listing-1',
  listingName: listing.name || 'Тестове оголошення',
  collection: 'pallets',
  userId: user?.id || 'user-1',
  tier: 'top',
  days: 7,
  price: 79,
  basePrice: 79,
  discountAmount: 0,
  paymentStatus: 'paid',
  paymentMethod: 'card',
  paymentRequestId: 'test-request-1',
  status: 'active',
  startAt: iso(5_000),
  endAt: iso(5_000 + 7 * DAY),
  createdAt: iso(5_000),
}, ...state.promotions]

const paidScan = syncPaidAdNotifications(deps, { now: now + 8_000 })
await drain()
const topText = sentTexts().find((text) => text.startsWith('🚀')) || ''
check('a confirmed ТОП is announced once', paidScan.recorded === 1 && Boolean(topText),
  JSON.stringify({ recorded: paidScan.recorded }))
check('the ТОП message carries the term', topText.includes('Строк просування ТОП: 7 днів'))

// --- 6. A bump («підняття») ----------------------------------------------
state.promotions = [{
  id: 'test-bump-1',
  listingId: listing.id || 'listing-1',
  listingName: listing.name || 'Тестове оголошення',
  userId: user?.id || 'user-1',
  placement: 'bump',
  days: 3,
  price: 49,
  paidFrom: 'wallet',
  paymentMethod: 'balance',
  paymentStatus: 'paid',
  status: 'active',
  startAt: iso(9_000),
  endAt: iso(9_000 + 3 * DAY),
  createdAt: iso(9_000),
}, ...state.promotions]

const bumpScan = syncPaidAdNotifications(deps, { now: now + 10_000 })
await drain()
const bumpText = sentTexts().find((text) => text.startsWith('🔼')) || ''
check('a bump is announced as a listing boost', bumpScan.recorded === 1 && Boolean(bumpText),
  JSON.stringify({ recorded: bumpScan.recorded }))
check('the bump message carries the price and the listing', bumpText.includes('49 ₴') && bumpText.includes('ID оголошення:'))

// --- 7. A GUEST тов-баннер, confirmed in the panel ------------------------
const bannerOrder = {
  id: 'test-banner-1',
  orderNumber: 'PB-100001',
  serviceKey: 'tv_banner',
  status: 'pending_payment',
  customerName: 'Олена Коваль',
  phone: '+380 (50) 111-22-33',
  email: 'olena@example.com',
  userId: '',
  termDays: 7,
  basePrice: 500,
  discountAmount: 100,
  totalPrice: 400,
  currency: 'UAH',
  desktopImageUrl: '/uploads/photo_2026-10-12_13-11-46-4eb3d784.jpg',
  mobileImageUrl: '/uploads/photo_2026-10-12_13-11-46-4eb3d784.jpg',
  targetUrl: 'https://market.com.ua/catalog',
  createdAt: iso(11_000),
  history: [],
}
state.bannerOrders = [bannerOrder]

const found = findBannerOrder(state, 'PB-100001')
const moved = performAdOrderAction(state, found, 'confirm_payment', 'тест: гроші надійшли')
check('the banner order is confirmed and activated', !moved.error && moved.order?.paidAt,
  moved.error || `paidAt=${moved.order?.paidAt}`)
check('the confirmation writes a banner_purchase notice instantly',
  (state.telegramOutbox || []).some((row) => row.eventType === 'banner_purchase'))

await drain()
const bannerText = sentTexts().find((text) => text.startsWith('🖼️')) || ''
check('the banner message reaches Telegram', Boolean(bannerText))
check('it names the advertiser and his contacts',
  bannerText.includes('Олена Коваль') && bannerText.includes('+380 (50) 111-22-33'))
check('it marks a guest order as such', bannerText.includes('гість сайту'))
check('it carries the campaign and the place',
  bannerText.includes('Рекламна кампанія:') && bannerText.includes('Місце розміщення: Тов-баннер'))
check('it carries the term, the amount and the link',
  bannerText.includes('Строк розміщення: 7 днів') && bannerText.includes('400 ₴') &&
  bannerText.includes('market.com.ua/catalog'))
console.log('\n--- banner message ---\n' + bannerText + '\n----------------------\n')

const afterBanner = syncPaidAdNotifications(deps, { now: now + 14_000 })
await drain()
check('the scan does not repeat the banner message',
  (sentTexts().filter((text) => text.startsWith('🖼️')).length === 1),
  JSON.stringify({ recorded: afterBanner.recorded, duplicates: afterBanner.duplicates }))

// --- 8. The owner switched ТОП notifications off --------------------------
state.telegramSettings = [{ ...state.telegramSettings[0], notifyOnTop: false }]
state.promotions = [{
  id: 'test-top-2',
  listingId: listing.id || 'listing-1',
  listingName: listing.name || 'Тестове оголошення',
  userId: user?.id || 'user-1',
  tier: 'top',
  days: 3,
  price: 49,
  paidFrom: 'wallet',
  paymentMethod: 'balance',
  paymentStatus: 'paid',
  status: 'active',
  startAt: iso(15_000),
  endAt: iso(15_000 + 3 * DAY),
  createdAt: iso(15_000),
}, ...state.promotions]

const mutedScan = syncPaidAdNotifications(deps, { now: now + 16_000 })
await drain()
const mutedRow = notificationJournal(deps).rows.find((row) => row.dedupeKey === 'top_purchase:promotion:test-top-2')
check('a switched-off event type is recorded as muted and not sent',
  mutedScan.muted === 1 && mutedRow?.status === 'muted', `status=${mutedRow?.status}`)

// --- 9. The identical key is what both doors use --------------------------
check('the instant banner message and the scan share one dedupe key',
  adNotifyKey({ serviceType: 'product_banner', id: 'banner-order:test-banner-1' }) ===
    'banner_purchase:banner-order:test-banner-1')
check('the service → event table covers the five announced services',
  AD_EVENT_BY_SERVICE.vip === 'vip_purchase' &&
    AD_EVENT_BY_SERVICE.top === 'top_purchase' &&
    AD_EVENT_BY_SERVICE.bump === 'listing_boost' &&
    AD_EVENT_BY_SERVICE.product_banner === 'banner_purchase' &&
    AD_EVENT_BY_SERVICE.site_banner === 'banner_purchase')

// --- 10. Nothing outside the four events is announced ---------------------
const highlightAnswer = emitPaidAdOrder(deps, {
  id: 'promotion:test-highlight',
  serviceType: 'highlight',
  paymentStatus: 'paid',
  orderNumber: 'HLT-1',
})
check('«виділення» stays silent', highlightAnswer.skipped === 'not-advert')
const unpaidAnswer = emitPaidAdOrder(deps, {
  id: 'promotion:test-unpaid',
  serviceType: 'vip',
  paymentStatus: 'review',
  orderNumber: 'VIP-2',
})
check('an unreviewed transfer stays silent', unpaidAnswer.skipped === 'unpaid')
const includedAnswer = emitPaidAdOrder(deps, {
  id: 'plan-allocation:test-1',
  serviceType: 'vip',
  paymentStatus: 'paid',
  includedInPlan: true,
})
check('a slot included in a package stays silent', includedAnswer.skipped === 'included-in-plan')

// --- 10b. «Банери на сайті» — the other banner service -------------------
// A site banner is an invoice (`paymentRequests`, kind «banner») pinned to the
// campaign it buys (`bannerRequests`) — the two rows the panel's money desk and
// the cabinet read.
state.bannerRequests = [{
  id: 'test-campaign-1',
  userId: user?.id || 'user-1',
  campaignTitle: 'Літня акція на електроніку',
  bannerType: 'Головна сторінка',
  imageUrl: '/uploads/photo_2026-10-12_13-11-46-4eb3d784.jpg',
  linkUrl: 'https://market.com.ua/catalog/electronics',
  durationDays: 7,
  price: 900,
  createdAt: iso(7_000),
}, ...(state.bannerRequests || [])]

state.paymentRequests = [{
  id: 'test-site-banner-1',
  kind: 'banner',
  reference: 'BNR-900002',
  userId: user?.id || 'user-1',
  userName: user?.name || '',
  userEmail: user?.email || '',
  amount: 900,
  refId: 'test-campaign-1',
  status: 'confirmed',
  createdAt: iso(7_000),
  decidedAt: iso(7_500),
}, ...(state.paymentRequests || [])]

const siteScan = syncPaidAdNotifications(deps, { now: now + 8_500 })
await drain()
const siteText = sentTexts().find((text) => text.includes('BNR-900002')) || ''
check('a site banner is announced with its campaign and place',
  siteScan.recorded === 1 && siteText.includes('Літня акція на електроніку') &&
    siteText.includes('Банери на сайті') && siteText.includes('900 ₴'),
  JSON.stringify({ recorded: siteScan.recorded }))

// --- 11. Telegram is down: the message is kept, the failure is logged -----state.telegramSettings = [{ ...state.telegramSettings[0], notifyOnTop: true }]
failMode = true // the Bot API answers 502 for everything
state.promotions = [{
  id: 'test-vip-offline',
  listingId: listing.id || 'listing-1',
  listingName: listing.name || 'Тестове оголошення',
  userId: user?.id || 'user-1',
  tier: 'vip',
  days: 3,
  price: 79,
  paidFrom: 'wallet',
  paymentMethod: 'balance',
  paymentStatus: 'paid',
  status: 'active',
  startAt: iso(17_000),
  endAt: iso(17_000 + 3 * DAY),
  createdAt: iso(17_000),
}, ...state.promotions]
syncPaidAdNotifications(deps, { now: now + 18_000 })
const offline = await drain()
const offlineRow = notificationJournal(deps).rows.find(
  (row) => row.dedupeKey === 'vip_purchase:promotion:test-vip-offline'
)
check('an unreachable Telegram keeps the message in the queue',
  offlineRow?.status === 'retry' || offlineRow?.status === 'failed',
  `status=${offlineRow?.status}, error=${String(offlineRow?.lastError || '').slice(0, 60)}`)
check('the failure is written to the error log', (state.telegramErrorLog || []).length > 0,
  `${(state.telegramErrorLog || []).length} row(s)`)

// The API comes back: the very same message is delivered, once.
const countBeforeRetry = received.length
failMode = false
await drain()
check('a recovered Telegram delivers the kept message once',
  received.length === countBeforeRetry + 1,
  `+${received.length - countBeforeRetry} message(s)`)
await drain()
check('and never twice', received.length === countBeforeRetry + 1,
  `total=${received.length}`)

// --- Result ---------------------------------------------------------------
const failed = results.filter((row) => !row.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
if (failed.length) console.log('FAILED: ' + failed.map((row) => row.name).join(' | '))

const afterHash = createHash('sha256').update(readFileSync(REAL_DB)).digest('hex')
console.log(`real db.json unchanged: ${beforeHash === afterHash}`)
writeFileSync('tmp/ad-notify-result.json', JSON.stringify({ results, received }, null, 2))

stub.close()
process.exit(failed.length ? 1 : 0)
