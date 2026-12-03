// Full-site audit: data, routes, the tariff purchase journey, the layout and the
// built front-end, in one command.
//
//   node scripts/site-audit.mjs
//
// What it is for. A marketplace is not "working" because the home page opens:
// it is working when every route answers, every record points at something that
// exists, every label the code asks for is in `siteTexts`, every queue in the
// admin panel is guarded, and the pages a seller must walk through to buy a
// package — price list, invoice, my tariff, my promotions — are real addresses
// wired to routes the server actually serves. It also checks the layout rules
// that keep a phone from scrolling sideways: no element sized to the viewport,
// a capped column on every page of the purchase, wrapping machine numbers and
// tables that scroll inside their own frame. This script walks all of it and
// prints PASS / FAIL per check, so a regression is one command away instead of
// one complaint away.
//
// It never leaves a trace: db.json is copied before the server starts and put
// back when the run ends, because signing in writes a session row and issues a
// CAPTCHA challenge.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'fs'
import { CATALOG_SECTIONS } from '../src/features/catalog/catalogSections.js'
// The rules the site itself applies — a listing is public only when a visitor
// can open it, and a phone has exactly one shape. The audit must judge the data
// by the same rules, or it would pass rows the storefront hides.
import { isPublicListing } from '../src/lib/listingValidation.js'
import { isValidUaPhone, formatUaPhone } from '../src/lib/format.js'

const PORT = Number(process.env.AUDIT_PORT || 3988)
const BASE = `http://127.0.0.1:${PORT}`
const API = `${BASE}/api`

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

// The database is restored at the end — a smoke test must not edit the shop.
const DB_BACKUP = readFileSync('db.json', 'utf8')
let restored = false
const restoreDb = () => {
  if (restored) return
  restored = true
  writeFileSync('db.json', DB_BACKUP)
}

const results = []
const check = (area, name, ok, detail = '') => {
  results.push({ area, name, ok, detail })
  if (!ok) console.log(`FAIL  [${area}] ${name}${detail ? ` — ${detail}` : ''}`)
  else if (process.env.AUDIT_VERBOSE) console.log(`PASS  [${area}] ${name}${detail ? ` — ${detail}` : ''}`)
}
const warn = (area, name, detail = '') => console.log(`WARN  [${area}] ${name}${detail ? ` — ${detail}` : ''}`)

const LISTING_COLLECTIONS = CATALOG_SECTIONS.map((section) => section.collection)
const ALL_COLLECTIONS = Object.keys(db).filter((key) => Array.isArray(db[key]))
const PRIVATE = new Set(config.privateCollections || [])

// The security layer's own tables — sessions, CAPTCHA challenges, the visitor
// counter — are never exposed by the REST API, not even to the admin. The list
// is read from server.js so the audit and the server can never disagree.
const INTERNAL = new Set(
  (() => {
    const block =
      /const INTERNAL_COLLECTIONS = new Set\(\[([\s\S]*?)\]\)/.exec(readFileSync('server.js', 'utf8'))?.[1] || ''
    // The block carries explanatory comments; strip them before reading names.
    return (block.replace(/\/\/[^\n]*/g, '').match(/'([^']+)'/g) || []).map((item) =>
      item.replace(/'/g, '')
    )
  })()
)

// ---------------------------------------------------------------------------
// 1. Data: records that point at nothing, collide, or cannot be displayed
// ---------------------------------------------------------------------------
function auditData() {
  // --- images ---------------------------------------------------------------
  const missingFiles = new Set()
  const walk = (node) => {
    if (typeof node === 'string') {
      if (node.startsWith('/uploads/') && !existsSync(`public${node}`)) missingFiles.add(node)
      return
    }
    if (Array.isArray(node)) return node.forEach(walk)
    if (node && typeof node === 'object') return Object.values(node).forEach(walk)
  }
  walk(db)
  check('data', 'усі файли /uploads/ існують', missingFiles.size === 0, [...missingFiles].join(', '))

  // --- listings -------------------------------------------------------------
  const badListings = []
  const slugsByCollection = {}
  for (const collection of LISTING_COLLECTIONS) {
    const rows = db[collection] || []
    const seen = new Set()
    for (const row of rows) {
      if (!row.name || !row.slug) badListings.push(`${collection}: без назви або слага`)
      if (!Number.isFinite(Number(row.price))) badListings.push(`${collection}/${row.slug}: ціна не число`)
      if (seen.has(row.slug)) badListings.push(`${collection}: дубль слага ${row.slug}`)
      seen.add(row.slug)
      if (!row.moderationStatus) badListings.push(`${collection}/${row.slug}: без статусу модерації`)
      if (!Array.isArray(row.images)) badListings.push(`${collection}/${row.slug}: images не масив`)
    }
    slugsByCollection[collection] = seen
  }
  check('data', 'оголошення цілі', badListings.length === 0, badListings.slice(0, 5).join('; '))

  // --- references -----------------------------------------------------------
  const sellerIds = new Set((db.sellers || []).map((row) => row.id))
  const userIds = new Set((db.users || []).map((row) => row.id))
  const dangling = []
  for (const collection of LISTING_COLLECTIONS) {
    for (const row of db[collection] || []) {
      if (row.sellerId && !sellerIds.has(row.sellerId)) dangling.push(`${collection}/${row.slug} → seller`)
    }
  }
  for (const promo of db.promotions || []) {
    if (promo.userId && !userIds.has(promo.userId)) dangling.push(`promotions/${promo.id} → user`)
    // A promotion points at a listing by id; the listing must still be there in
    // the section the promotion names.
    if (promo.listingId && !(db[promo.collection] || []).some((row) => row.id === promo.listingId)) {
      dangling.push(`promotions/${promo.id} → оголошення ${promo.collection}`)
    }
  }
  for (const cart of db.carts || []) {
    if (cart.userId && !userIds.has(cart.userId)) dangling.push(`carts/${cart.id} → user`)
    if (cart.paymentRequestId && !(db.paymentRequests || []).some((r) => r.id === cart.paymentRequestId)) {
      dangling.push(`carts/${cart.id} → paymentRequest`)
    }
  }
  for (const row of db.wallets || []) {
    if (!userIds.has(row.userId)) dangling.push(`wallets/${row.id} → user`)
  }
  check('data', 'посилання між записами', dangling.length === 0, dangling.slice(0, 5).join('; '))

  // --- categories ↔ sections ------------------------------------------------
  const sectionCollections = new Set(LISTING_COLLECTIONS)
  const unknownCategories = (db.categories || [])
    .map((row) => row.slug)
    .filter((slug) => slug !== 'jobs' && !sectionCollections.has(slug))
  check('data', 'категорії мають розділ каталогу', unknownCategories.length === 0, unknownCategories.join(', '))

  const emptySections = LISTING_COLLECTIONS.filter(
    (collection) => !(db[collection] || []).some((row) => isPublicListing(row))
  )
  if (emptySections.length) {
    warn('data', 'розділи без опублікованих оголошень', emptySections.join(', '))
  }

  // --- the wallet is the sum of its history --------------------------------
  // A balance that disagrees with the last row of the cabinet is the kind of
  // error a buyer notices at the worst moment: «було 320 ₴, а тепер 0 ₴».
  const walletProblems = []
  for (const wallet of db.wallets || []) {
    const rows = (db.walletTransactions || [])
      .filter((row) => String(row.userId) === String(wallet.userId))
      .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
    const expected = rows.reduce(
      (sum, row) => sum + (row.type === 'expense' ? -1 : 1) * Math.abs(Number(row.amount) || 0),
      0
    )
    if (Number(wallet.balance) !== expected) {
      walletProblems.push(`${wallet.userId.slice(0, 8)}: ${wallet.balance} ₴ vs ${expected} ₴`)
    }
    const last = rows[rows.length - 1]
    if (last && Number(last.balanceAfter) !== expected) {
      walletProblems.push(`${wallet.userId.slice(0, 8)}: остання операція ${last.balanceAfter} ₴`)
    }
  }
  const usersWithoutWallet = (db.users || [])
    .filter((user) => !(db.wallets || []).some((row) => String(row.userId) === String(user.id)))
    .map((user) => user.email)
  check(
    'data',
    'баланс гаманця збігається з історією операцій',
    walletProblems.length === 0 && usersWithoutWallet.length === 0,
    [...walletProblems, ...usersWithoutWallet].slice(0, 5).join('; ')
  )

  // --- a shop's counters describe its shelf --------------------------------
  const counterProblems = []
  for (const seller of db.sellers || []) {
    const products = LISTING_COLLECTIONS.reduce(
      (sum, collection) =>
        sum +
        (db[collection] || []).filter(
          (row) => String(row.sellerId || '') === String(seller.id) && isPublicListing(row)
        ).length,
      0
    )
    const reviews = (db.sellerReviews || []).filter(
      (row) => String(row.sellerId || '') === String(seller.id)
    )
    const rating = reviews.length
      ? Math.round((reviews.reduce((sum, row) => sum + (Number(row.rating) || 0), 0) / reviews.length) * 10) / 10
      : 0
    if (Number(seller.productsCount) !== products) {
      counterProblems.push(`${seller.name}: ${seller.productsCount} → ${products} товарів`)
    }
    if (Number(seller.reviewsCount) !== reviews.length || Number(seller.rating) !== rating) {
      counterProblems.push(`${seller.name}: відгуки ${seller.reviewsCount}/${seller.rating}`)
    }
  }
  check('data', 'лічильники магазинів відповідають полиці', counterProblems.length === 0,
    counterProblems.slice(0, 5).join('; '))

  // --- phones and addresses, one shape each --------------------------------
  const badPhones = [...(db.users || []), ...(db.sellers || []), ...(db.carts || [])]
    .filter((row) => row.phone && row.phone.trim())
    .filter((row) => !isValidUaPhone(row.phone) || row.phone !== formatUaPhone(row.phone))
    .map((row) => `${row.name || row.userName || row.id}: ${row.phone}`)
  check('data', 'телефони в одному форматі «+380 XX XXX XX XX»', badPhones.length === 0,
    badPhones.slice(0, 5).join('; '))

  const badSlugs = []
  for (const collection of LISTING_COLLECTIONS) {
    for (const row of db[collection] || []) {
      const slug = String(row.slug || '')
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) badSlugs.push(`${collection}: ${row.slug}`)
    }
  }
  check('data', 'адреси оголошень латиницею в нижньому регістрі', badSlugs.length === 0,
    badSlugs.slice(0, 5).join('; '))

  // --- every row has an id of its own ---------------------------------------
  // The API addresses a row by `/api/:collection/:id`, so two rows sharing one
  // id means editing one silently edits the other.
  const duplicateIds = []
  for (const [collection, rows] of Object.entries(db)) {
    if (!Array.isArray(rows)) continue
    const seen = new Set()
    for (const row of rows) {
      const id = String(row?.id ?? '')
      if (!id) {
        duplicateIds.push(`${collection}: рядок без id`)
        continue
      }
      if (seen.has(id)) duplicateIds.push(`${collection}: id ${id}`)
      seen.add(id)
    }
  }
  check('data', 'у кожного запису унікальний id', duplicateIds.length === 0,
    duplicateIds.slice(0, 5).join('; '))

  // --- site texts -----------------------------------------------------------
  const textKeys = (db.siteTexts || []).map((row) => row.key)
  const duplicateKeys = textKeys.filter((key, index) => textKeys.indexOf(key) !== index)
  const emptyTexts = (db.siteTexts || []).filter((row) => !String(row.value ?? '').trim())
  check('data', 'тексти сайту без дублів і порожніх значень', duplicateKeys.length === 0 && emptyTexts.length === 0,
    [...new Set(duplicateKeys)].slice(0, 5).join(', '))

  // Every t('key') the code asks for must resolve — from db.json or from the
  // built-in defaults in src/store/siteTexts.jsx.
  const sources = []
  const collect = (dir) => {
    for (const entry of readdirSync(dir)) {
      const path = `${dir}/${entry}`
      if (statSync(path).isDirectory()) collect(path)
      else if (/\.jsx?$/.test(entry)) sources.push(path)
    }
  }
  collect('src')
  const defaultsSource = readFileSync('src/store/siteTexts.jsx', 'utf8')
  const defaultKeys = new Set([...defaultsSource.matchAll(/'([a-zA-Z][\w.]*)':\s*['"`]/g)].map((m) => m[1]))
  const knownKeys = new Set([...textKeys, ...defaultKeys])
  const unknownKeys = new Set()
  for (const path of sources) {
    const code = readFileSync(path, 'utf8')
    // `t('key')` must resolve from db.json or the built-in defaults. A call
    // that carries its own fallback — `t('key', 'Текст')` — is safe by design
    // and is skipped: the comma right after the key is what tells them apart.
    for (const match of code.matchAll(/\bt\(\s*'([a-zA-Z][\w.]*)'\s*([,)])/g)) {
      if (match[2] === ',') continue
      if (!knownKeys.has(match[1])) unknownKeys.add(`${match[1]} (${path})`)
    }
  }
  check('data', 'усі ключі текстів існують', unknownKeys.size === 0, [...unknownKeys].slice(0, 5).join('; '))

  // --- brand and contacts ---------------------------------------------------
  const brand = (db.siteTexts || []).find((row) => row.key === 'brand.name')?.value || ''
  check('data', 'назва бренду задана', Boolean(brand.trim()), brand)
  const leftover = JSON.stringify(db).match(/Lavka|lavka\.ua/g)
  check('data', 'немає залишків старої назви', !leftover, leftover ? leftover.slice(0, 3).join(', ') : '')

  const cardHolders = [
    db.checkoutSettings?.[0]?.paymentCardHolder,
    db.topupSettings?.[0]?.cardHolder,
    (db.paymentRequests || [])[0]?.cardHolder,
  ].filter(Boolean)
  check('data', 'отримувач платежів однаковий скрізь', new Set(cardHolders).size <= 1, cardHolders.join(' / '))

  // --- banners --------------------------------------------------------------
  const badBanners = (db.banners || []).filter(
    (row) => !row.imageUrl || !Number.isFinite(Number(row.imageWidth)) || !Number.isFinite(Number(row.imageHeight))
  )
  check('data', 'банери мають файл і розмір', badBanners.length === 0, badBanners.map((b) => b.id).join(', '))

  // --- admin config ---------------------------------------------------------
  const configProblems = []
  if (!config.password) configProblems.push('немає пароля адмінки')
  for (const name of Object.keys(config.resources || {})) {
    if (!Array.isArray(db[name])) configProblems.push(`ресурс «${name}» не є колекцією`)
  }
  for (const name of PRIVATE) {
    if (!Array.isArray(db[name])) configProblems.push(`приватна колекція «${name}» не існує`)
  }
  check('data', 'admin.config.json відповідає db.json', configProblems.length === 0, configProblems.join('; '))

  // --- тарифи й оплата ------------------------------------------------------
  // A package the owner cannot sell is worse than no package: the ladder on
  // /tariffs prints a price, a number of publications and a term, so all three
  // must be numbers in every row that is switched on.
  const brokenPlans = (db.tariffPlans || [])
    .filter((plan) => plan.active !== false)
    .filter(
      (plan) =>
        !Number.isFinite(Number(plan.price)) ||
        !Number.isFinite(Number(plan.listings)) ||
        !Number.isFinite(Number(plan.durationDays))
    )
    .map((plan) => plan.name || plan.id)
  check('data', 'пакети тарифів мають ціну, публікації та строк', brokenPlans.length === 0, brokenPlans.join(', '))

  // The invoice prints the card and the recipient, and nothing else can pay a
  // tariff — so an empty requisites row means every «Купити» leads to a dead end.
  const payRow = (db.paymentSettings || [])[0] || {}
  check(
    'data',
    'реквізити для оплати тарифу заповнені',
    Boolean(String(payRow.cardNumber || '').trim() && String(payRow.recipientName || '').trim()),
    payRow.recipientName || 'порожньо'
  )

  // Money and receipts are the owner's records only: the browser never reads
  // them directly, it asks the guarded /api/tariffs/* routes instead.
  const openTariff = ['tariffOrders', 'orderReceipts', 'tariffSubscriptions', 'paymentSettings', 'telegramSettings']
    .filter((name) => !PRIVATE.has(name))
  check('data', 'замовлення тарифів і квитанції приватні', openTariff.length === 0, openTariff.join(', '))

  // --- pending work the owner must see --------------------------------------
  const pending = {
    payments: (db.paymentRequests || []).filter((row) => row.status === 'pending').length,
    topups: (db.topupRequests || []).filter((row) => row.status === 'pending').length,
    moderation: LISTING_COLLECTIONS.reduce(
      (sum, collection) =>
        sum +
        (db[collection] || []).filter((row) =>
          ['pending', 'pending_review', 'auto_approved'].includes(row.moderationStatus)
        ).length,
      0
    ),
    products: LISTING_COLLECTIONS.reduce((sum, collection) => sum + (db[collection] || []).length, 0),
  }
  console.log(
    `INFO  [data] у каталозі ${pending.products} оголошень · на модерації ${pending.moderation} · ` +
      `оплат у черзі ${pending.payments} · поповнень у черзі ${pending.topups}`
  )
  return pending
}

// ---------------------------------------------------------------------------
// 2. Routes: every declared path has a page, every page has a file
// ---------------------------------------------------------------------------
function auditRoutes() {
  const router = readFileSync('src/app/router.jsx', 'utf8')
  const paths = [...router.matchAll(/<Route\s+path="([^"]+)"/g)].map((m) => m[1])
  const unique = [...new Set(paths)]
  check('routes', 'маршрути оголошені', unique.length > 0, `${unique.length} шт.`)
  check('routes', 'є маршрут для невідомих адрес', unique.includes('*'))

  const imports = [...router.matchAll(/from '(\.\.\/[^']+)'/g)].map((m) => m[1])
  const unresolved = imports.filter((path) => !existsSync(`src/app/${path}`))
  check('routes', 'усі сторінки імпортуються', unresolved.length === 0, unresolved.join(', '))

  // Every listing collection must have a product-page route of its own,
  // otherwise a section's cards link to a page the router does not know.
  const missingSections = CATALOG_SECTIONS.filter(
    (section) => !unique.includes(`${section.basePath}/:slug`)
  ).map((section) => section.basePath)
  check('routes', 'у кожного розділу є сторінка товару', missingSections.length === 0, missingSections.join(', '))

  // --- no dead links --------------------------------------------------------
  // A `<Link to="/account/tariff">` compiles, renders and leads to the 404 page,
  // so a route that was declared in one screen and forgotten in the router is
  // exactly the break nobody notices until a buyer clicks it. Every literal
  // internal address in the code is matched against the declared patterns.
  const patterns = unique
    .filter((path) => path !== '*')
    .map((path) => {
      const body = path
        .split('/')
        .map((part) => (part.startsWith(':') ? '[^/]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
        .join('/')
      return new RegExp(`^${body}/?$`)
    })
  const matchesRoute = (path) => patterns.some((pattern) => pattern.test(path))

  const sources = []
  const collect = (dir) => {
    for (const entry of readdirSync(dir)) {
      const path = `${dir}/${entry}`
      if (statSync(path).isDirectory()) collect(path)
      else if (/\.jsx?$/.test(entry)) sources.push(path)
    }
  }
  collect('src')

  const deadLinks = []
  for (const file of sources) {
    const code = readFileSync(file, 'utf8')
    for (const match of code.matchAll(/\bto=(?:"([^"]+)"|\{'([^']+)'\})/g)) {
      const raw = match[1] || match[2] || ''
      if (!raw.startsWith('/')) continue
      // Template strings carry their parameters at run time and are checked by
      // the page-URL pass below instead.
      if (raw.includes('${')) continue
      const path = raw.split('?')[0].split('#')[0]
      // The admin panel has its own router (attached block) — not this one.
      if (path.startsWith('/admin')) continue
      if (!matchesRoute(path)) deadLinks.push(`${path} (${file.replace('src/', '')})`)
    }
  }
  check('routes', 'жодне посилання не веде на невідому сторінку', deadLinks.length === 0,
    [...new Set(deadLinks)].slice(0, 6).join('; '))

  // --- the admin panel's own map -------------------------------------------
  // The owner reaches the four home-control screens from the panel's sidebar,
  // and every one of those links is a `/admin/…` constant in `adminNav.js`. A
  // constant pointing at a route the panel never declared stays invisible until
  // the owner clicks it and is bounced back to the dashboard, so each one is
  // resolved against the nested <Route> list in AdminApp.jsx (the panel has its
  // own router, which is why these were skipped by the link pass above).
  const adminNav = readFileSync('src/features/admin/adminNav.js', 'utf8')
  const adminApp = readFileSync('src/features/admin/AdminApp.jsx', 'utf8')
  const adminRoutes = new Set([...adminApp.matchAll(/path="([^"]+)"/g)].map((match) => match[1]))
  const adminPaths = [...new Set(
    [...adminNav.matchAll(/'(?:`)?(\/admin(?:\/[^'`]*)?)'/g)]
      .map((match) => match[1])
      .filter((path) => !path.includes('${'))
  )]
  // `:resource` / `:resource/:id` are the generic screens: any single segment
  // (or `segment/id`) is served by them.
  const genericAdmin = adminRoutes.has(':resource') && adminRoutes.has(':resource/:id')
  const missingAdmin = adminPaths
    .map((path) => path.replace(/^\/admin\/?/, ''))
    .filter((rest) => {
      if (!rest) return false
      if (adminRoutes.has(rest)) return false
      const parts = rest.split('/')
      return !(genericAdmin && (parts.length === 1 || (parts.length === 2 && parts[1] !== 'new')))
    })
  check('routes', 'у кожного пункту панелі є свій екран', missingAdmin.length === 0,
    missingAdmin.slice(0, 6).join(', '))

  return unique
}

// ---------------------------------------------------------------------------
// 3. The tariff purchase: real addresses, one contract with the server,
//    compact columns and no sideways scroll
// ---------------------------------------------------------------------------

// The four addresses a seller passes through on the way to a bought package.
// A screen that exists as a component but not as a route is a dead end: the
// «Купити» button would land on the 404 page right after the order was written,
// and the buyer would have no invoice to pay.
const JOURNEY_ROUTES = {
  '/tariffs': 'ціни та «Купити»',
  '/payment/tariff/:orderId': 'готовий рахунок',
  '/account/tariff': 'мій тариф',
  '/account/promotions': 'мої просування',
}

/** `/api/x/${id}` → `/api/x/:id`; a glued `${…}` (a query suffix) is dropped. */
const normalizeApiPath = (raw) =>
  raw
    .replace(/(\/?)\$\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, (match, slash) => (slash ? '/:p' : ''))
    .split('?')[0]
    .split('#')[0]
    .replace(/\/:p\b/g, '/:id')
    .replace(/:[A-Za-z_][\w]*/g, ':id')
    .replace(/\/+$/, '')

/** Every .js/.jsx file under src, as paths. */
function sourceFiles() {
  const files = []
  const collect = (dir) => {
    for (const entry of readdirSync(dir)) {
      const path = `${dir}/${entry}`
      if (statSync(path).isDirectory()) collect(path)
      else if (/\.jsx?$/.test(entry)) files.push(path)
    }
  }
  collect('src')
  return files
}

function auditJourney(paths) {
  // --- every screen of the purchase is an address ---------------------------
  const missingScreens = Object.entries(JOURNEY_ROUTES)
    .filter(([path]) => !paths.includes(path))
    .map(([path, name]) => `${name} (${path})`)
  check('journey', 'усі сторінки купівлі тарифу мають адресу', missingScreens.length === 0, missingScreens.join('; '))

  // --- the browser asks only for routes the server serves -------------------
  // A renamed server route is invisible until someone presses «Купити»: the
  // page renders, the button is live, and the click answers 404. Both sides are
  // read here — the client's own calls and the paths the server registers — and
  // compared address by address.
  const registered = new Set()
  for (const file of readdirSync('.').filter((name) => /^server.*\.js$/.test(name))) {
    const code = readFileSync(file, 'utf8')
    for (const match of code.matchAll(/['"`](\/api\/[^'"`\s]*)['"`]/g)) {
      registered.add(normalizeApiPath(match[1]))
    }
  }

  const requested = new Map()
  for (const file of ['src/services/tariffsApi.js', 'src/services/paymentsApi.js']) {
    const code = readFileSync(file, 'utf8')
    // fetch('/api/…') and fetch(`/api/…/${id}/…`) — full literals.
    for (const match of code.matchAll(/\/api\/[^'"`\s)]+/g)) {
      const path = normalizeApiPath(match[0])
      if (path.length > '/api/:id'.length) requested.set(path, file)
    }
    // adminRequest('/admin/…') / sessionRequest('/me/…') — read up to the first
    // template hole, because the rest is built at run time.
    for (const match of code.matchAll(/(?:adminRequest|sessionRequest)\(\s*[`']([^`'$?]*)/g)) {
      const path = normalizeApiPath(`/api${match[1]}`)
      if (path.length > '/api/:id'.length) requested.set(path, file)
    }
  }

  const served = (path) => registered.has(path) || [...registered].some((route) => route.startsWith(`${path}/`))
  const dead = [...requested]
    .filter(([path]) => !served(path))
    .map(([path, file]) => `${path} (${file.replace('src/services/', '')})`)
  check('journey', 'маршрути тарифів знайдені на сервері', registered.size > 0, `${registered.size} шт.`)
  check('journey', 'кожен запит тарифів має маршрут на сервері', dead.length === 0, dead.slice(0, 6).join('; '))

  // --- the refusal that must carry its own way out --------------------------
  // The third listing is refused by the SERVER (402 + `needsPlan`), and a seller
  // who only reads «оберіть тариф» has nowhere to go from the form. Three links
  // in the chain are checked: the client keeps the server's flag, the form turns
  // it into the button, and the cabinet warns BEFORE a long form is typed.
  const session = readFileSync('src/services/sessionClient.js', 'utf8')
  const form = readFileSync('src/features/seller/SellerProductForm.jsx', 'utf8')
  const cabinet = readFileSync('src/features/account/AccountPage.jsx', 'utf8')
  check(
    'journey',
    'відмова через ліміт веде на сторінку тарифів',
    session.includes('needsPlan') && form.includes('needsPlan') && /to="\/tariffs"/.test(form),
    !session.includes('needsPlan') ? 'sessionClient' : !form.includes('needsPlan') ? 'SellerProductForm' : 'немає посилання'
  )
  check(
    'journey',
    'кабінет попереджає про вичерпаний ліміт до заповнення форми',
    cabinet.includes('canPublish === false')
  )
}

function auditLayout() {
  const css = readFileSync('src/index.css', 'utf8')

  // --- the two rules that stop a phone from dragging the page sideways ------
  check(
    'layout',
    'сторінку не можна протягнути вбік',
    /overflow-x:\s*clip/.test(css) && /img,\s*[\s\S]{0,160}max-width:\s*100%/.test(css)
  )
  check('layout', 'оболонка сайту стискається до екрана', /\.site-shell[\s\S]{0,240}min-width:\s*0/.test(css))
  check('layout', 'компактна колонка задана токеном', /--container-page:\s*[\d.]+rem/.test(css))

  // --- nothing is sized to the viewport itself ------------------------------
  // `w-screen` ignores the scrollbar and a bare `100vw` is wider than the
  // screen by exactly that width — both give a phone a horizontal scroll. A
  // `100vw` is legitimate only inside a capped expression, e.g.
  // `w-[min(19.5rem,calc(100vw-1.5rem))]` or next to `max-w-[260px]`.
  const wideBlocks = []
  const looseViewport = []
  for (const file of sourceFiles()) {
    const code = readFileSync(file, 'utf8')
    const short = file.replace('src/', '')
    for (const match of code.matchAll(/\b(?:min-)?w-screen\b/g)) wideBlocks.push(`${match[0]} (${short})`)
    for (const [index, line] of code.split('\n').entries()) {
      if (!line.includes('100vw') || line.includes('w-screen')) continue
      if (!/min\(|max-w-/.test(line)) looseViewport.push(`${short}:${index + 1}`)
    }
  }
  check('layout', 'немає блоків на всю ширину вікна', wideBlocks.length === 0, wideBlocks.slice(0, 5).join('; '))
  check('layout', 'ширина 100vw лише в обмеженій формулі', looseViewport.length === 0, looseViewport.slice(0, 5).join('; '))

  // --- the journey keeps one compact column --------------------------------
  const capped = {
    'src/features/tariffs/TariffsPage.jsx': 'прайс',
    'src/features/tariffs/PlanLadder.jsx': 'драбина пакетів',
    'src/features/tariffs/ComparePlans.jsx': 'порівняння пакетів',
    'src/features/tariffs/PromotionServicesTable.jsx': 'послуги просування',
    'src/features/tariffs/TariffFaq.jsx': 'питання',
    'src/features/tariffs/BuyCtaBar.jsx': 'заключна смуга',
    'src/features/payment/TariffInvoicePage.jsx': 'рахунок',
    'src/features/account/AccountPage.jsx': 'кабінет',
  }
  const stretched = Object.entries(capped)
    .filter(([file]) => !readFileSync(file, 'utf8').includes('max-w-'))
    .map(([file, name]) => `${name} (${file})`)
  check('layout', 'сторінки купівлі не розтягнуті на весь екран', stretched.length === 0, stretched.join('; '))

  const account = readFileSync('src/features/account/AccountPage.jsx', 'utf8')
  check('layout', 'кабінет на тій самій компактній колонці', account.includes('max-w-page'))

  // A public page column wider than 1280px reads as a dashboard, not a shop.
  // The admin panel is judged separately: its tables need the room.
  const oversized = []
  for (const file of sourceFiles()) {
    if (file.startsWith('src/features/admin/')) continue
    const code = readFileSync(file, 'utf8')
    for (const match of code.matchAll(/max-w-\[(\d+)px\]/g)) {
      if (Number(match[1]) > 1280) oversized.push(`${file.replace('src/', '')} (${match[1]}px)`)
    }
  }
  check('layout', 'публічні сторінки не ширші за 1280px', oversized.length === 0, oversized.slice(0, 5).join('; '))

  // --- machine strings wrap -------------------------------------------------
  // A card number, an IBAN or an order number is one long unbreakable token.
  // Without `break-words` it pushes its column past the screen on a phone.
  const wrapping = ['src/features/payment/TariffInvoicePanel.jsx', 'src/features/payment/PaymentRequisitesBlock.jsx', 'src/components/ui/CopyField.jsx']
  const unwrapped = wrapping.filter((file) => !/\bbreak-(?:words|all)\b/.test(readFileSync(file, 'utf8')))
  check('layout', 'довгі номери переносяться в рядку', unwrapped.length === 0, unwrapped.join(', '))

  // --- a wide table scrolls inside its own frame ----------------------------
  // A table has a natural minimum width. If it is not wrapped in a scrolling
  // frame, the PAGE gains the sideways scroll instead of the table's own box.
  const uncontained = []
  for (const file of sourceFiles()) {
    const code = readFileSync(file, 'utf8')
    if (code.includes('overflow-x-auto')) continue
    const wideTable = [...code.matchAll(/min-w-\[(\d+)px\]/g)].find((match) => Number(match[1]) > 400)
    if (wideTable) uncontained.push(`${file.replace('src/', '')} (${wideTable[1]}px)`)
  }
  check('layout', 'широкі таблиці прокручуються у власній рамці', uncontained.length === 0, uncontained.slice(0, 5).join('; '))
}

// ---------------------------------------------------------------------------
// 3b. Compact & mobile — the brief's layout rules, checked instead of trusted
// ---------------------------------------------------------------------------
// «Не розтягувати інтерфейс на весь екран» is the one requirement that quietly
// rots: nobody notices a `grid-cols-4` losing its `sm:` prefix, and the phone
// then shows four price cards squeezed into a column of thumbnails. These are
// the same rules the design system states, written as assertions against the
// files that own each screen, so a careless edit fails the audit instead of the
// buyer.
function auditCompact() {
  const ladder = readFileSync('src/features/tariffs/PlanLadder.jsx', 'utf8')
  const planCard = readFileSync('src/features/tariffs/PlanCard.jsx', 'utf8')
  const invoice = readFileSync('src/features/payment/TariffInvoicePage.jsx', 'utf8')
  const account = readFileSync('src/features/account/AccountPage.jsx', 'utf8')
  const adminApp = readFileSync('src/features/admin/AdminApp.jsx', 'utf8')
  const adminNav = readFileSync('src/features/admin/adminNav.js', 'utf8')

  // --- the price ladder: one column on a phone, four on a desktop -----------
  // Every multi-column class of the package grid must carry a breakpoint:
  // `sm:grid-cols-2 lg:grid-cols-4`. An unprefixed `grid-cols-2` would put two
  // cramped price cards side by side on a 360px screen.
  const bareColumns = [...ladder.matchAll(/(?<![:\w-])grid-cols-\d/g)].map((match) => match[0])
  check('compact', 'пакети складаються в одну колонку на телефоні', bareColumns.length === 0, bareColumns.join(', '))

  // --- one height for the whole row, the button on the bottom edge ----------
  const equalHeight =
    ladder.includes('items-stretch') && /\bh-full\b/.test(planCard) && planCard.includes('mt-auto')
  check('compact', 'картки пакетів однієї висоти, кнопка завжди внизу', equalHeight)

  // --- the invoice: summary and money side by side only from a tablet -------
  const splitLine = invoice.split('\n').find((line) => line.includes('md:grid-cols-['))
  const splitGuarded = Boolean(splitLine) && !/(?<![:\w-])grid-cols-\[/.test(splitLine)
  check('compact', 'рахунок: дві колонки лише з планшета', splitGuarded, splitLine?.trim().slice(0, 80) || 'немає колонки рахунку')

  // --- the cabinet really carries both tariff tabs --------------------------
  const missingTabs = ['AccountTariffPanel', 'AccountPromotionsPanel'].filter(
    (name) => !account.includes(name)
  )
  check('compact', 'кабінет показує «Мій тариф» і «Мої просування»', missingTabs.length === 0, missingTabs.join(', '))

  // --- the panel's money block: pinned first, painted as the one brass card --
  const spotAt = adminApp.indexOf('<TariffSpotlight')
  const ordinaryAt = adminApp.indexOf('sections.map(')
  const pinnedFirst = spotAt > -1 && ordinaryAt > -1 && spotAt < ordinaryAt
  check('compact', 'у панелі блок оплат стоїть першим у списку', pinnedFirst)

  const highlighted =
    adminApp.includes('bg-brass-deep') &&
    adminApp.includes('ring-brass-light') &&
    /tariffs:\s*\{[\s\S]{0,120}bg-primary/.test(adminNav)
  check('compact', 'блок оплат у панелі підсвічений латунню', highlighted)

  // --- no screen of the journey hides information to save room -------------
  // «Компактно» must never mean «сховати суму»: the amount due, the payment
  // purpose and the receipt block are printed on every state of the invoice.
  const panel = readFileSync('src/features/payment/TariffInvoicePanel.jsx', 'utf8')
  const invoiceFacts = []
  if (!invoice.includes('hryvnia(amount)')) invoiceFacts.push('сума (рахунок)')
  if (!panel.includes('paymentPurpose')) invoiceFacts.push('призначення платежу (рахунок)')
  if (!invoice.includes('ReceiptUploader')) invoiceFacts.push('квитанція (рахунок)')
  check('compact', 'рахунок не ховає суму, призначення й квитанцію', invoiceFacts.length === 0, invoiceFacts.join(', '))
}

// ---------------------------------------------------------------------------
// 4. Runtime: the server, the API contract and every page URL
// ---------------------------------------------------------------------------
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function get(path, { token } = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

async function post(path, body) {
  const response = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

/** The site's own CAPTCHA — a challenge whose answer is the checkbox. */
async function captcha() {
  const response = await fetch(`${API}/captcha`)
  const data = await response.json().catch(() => null)
  return { captchaId: data?.id, captchaAnswer: '1' }
}

/**
 * A URL for every declared route, with the parameters taken from real records.
 * A listing slug comes from the collection the path belongs to, so
 * /pallet/:slug is opened with a real pallet, not with a box.
 */
function sampleUrls(paths) {
  const first = (collection) => (db[collection] || [])[0]?.slug
  const urls = []
  for (const path of paths) {
    if (path === '*' || path.startsWith('/admin')) continue
    const withParams = path
      .replace(':kind', 'promotion')
      // An invoice is opened with a REAL order: the buyer's slip is the one page
      // of the journey that only exists with a number in the address.
      .replace(':orderId', () => db.tariffOrders?.[0]?.id || db.carts?.[0]?.id || 'test')
      .replace(':slug', () => {
        const section = CATALOG_SECTIONS.find((item) => path.startsWith(`${item.basePath}/`))
        const collection = section?.collection || 'electronics'
        return first(collection) || first('electronics') || 'test'
      })
      .replace(':id', () => db.conversations?.[0]?.id || 'test')
    urls.push(withParams)
  }
  // Data-driven pages the router cannot describe on its own.
  for (const page of db.pages || []) urls.push(`/info/${page.slug}`)
  for (const seller of db.sellers || []) urls.push(`/seller/${seller.slug}`)
  if (db.jobs?.[0]?.slug) urls.push(`/jobs/${db.jobs[0].slug}`)
  if (db.boxArticles?.[0]?.id) urls.push(`/articles/${db.boxArticles[0].id}`)
  return [...new Set(urls)]
}

async function auditRuntime(paths) {
  const server = spawn('node', ['server.js'], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  server.stdout.on('data', () => {})
  server.stderr.on('data', (chunk) => process.stderr.write(chunk))
  const stop = () => {
    restoreDb()
    server.kill()
  }
  process.on('exit', stop)
  process.on('SIGINT', () => {
    stop()
    process.exit(1)
  })

  // The server prints one line when it listens; poll the API until it answers.
  let up = false
  for (let attempt = 0; attempt < 40 && !up; attempt += 1) {
    await wait(250)
    try {
      const response = await fetch(`${API}/captcha`)
      up = response.ok
    } catch {
      up = false
    }
  }
  check('api', 'сервер стартує', up)
  if (!up) return

  // --- public collections ---------------------------------------------------
  const publicBroken = []
  for (const collection of ALL_COLLECTIONS) {
    if (PRIVATE.has(collection) || INTERNAL.has(collection)) continue
    const { status, data } = await get(`/${collection}`)
    if (status !== 200 || !Array.isArray(data)) publicBroken.push(`${collection} (${status})`)
  }
  check('api', 'публічні колекції читаються', publicBroken.length === 0, publicBroken.join(', '))

  // --- the security layer is closed even to the admin -----------------------
  const leaks = []
  for (const collection of INTERNAL) {
    const anon = await get(`/${collection}`)
    if (anon.status !== 404) leaks.push(`${collection} (${anon.status})`)
  }
  check('api', 'службові таблиці не віддаються API', leaks.length === 0, leaks.join(', '))

  // --- private collections are closed to visitors ---------------------------
  const openPrivate = []
  for (const collection of PRIVATE) {
    if (INTERNAL.has(collection)) continue
    const { status } = await get(`/${collection}`)
    if (status !== 401) openPrivate.push(`${collection} (${status})`)
  }
  check('api', 'приватні колекції закриті без токена', openPrivate.length === 0, openPrivate.join(', '))

  // --- a published listing is readable one by one ---------------------------
  const visible = (collection) =>
    (db[collection] || []).find(
      (row) => !row.moderationStatus || row.moderationStatus === 'approved'
    )
  const sampleCollection = LISTING_COLLECTIONS.find((collection) => visible(collection))
  const sample = visible(sampleCollection)
  const one = await get(`/${sampleCollection}/${sample.id}`)
  check('api', 'одне оголошення читається', one.status === 200 && one.data?.slug === sample.slug, `status ${one.status}`)

  // A listing that moderators rejected must NOT be readable by a visitor.
  const hiddenCollection = LISTING_COLLECTIONS.find((collection) =>
    (db[collection] || []).some((row) => row.moderationStatus === 'rejected')
  )
  if (hiddenCollection) {
    const hidden = (db[hiddenCollection] || []).find((row) => row.moderationStatus === 'rejected')
    const response = await get(`/${hiddenCollection}/${hidden.id}`)
    check('api', 'відхилене оголошення приховане', response.status === 404, `status ${response.status}`)
  }

  // --- a public form cannot price its own order ----------------------------
  // The checkout POSTs the whole cart, so the browser must not decide what a
  // pallet costs or that the order is already paid. The server re-prices every
  // line from the catalog and writes the state itself.
  const pricedCollection = LISTING_COLLECTIONS.find((collection) => visible(collection))
  const priced = pricedCollection ? visible(pricedCollection) : null
  if (priced) {
    const forged = await fetch(`${API}/carts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userName: 'Перевірка аудиту',
        phone: '+380 67 000 00 00',
        deliveryMethod: 'pickup',
        paymentMethod: 'card',
        items: [{ productId: priced.id, price: 1, qty: 1, kind: pricedCollection }],
        total: 1,
        status: 'paid',
        paymentStatus: 'paid',
      }),
    })
    const body = await forged.json().catch(() => null)
    check(
      'api',
      'публічна форма не призначає ціну й статус замовлення',
      forged.status === 201 &&
        Number(body?.items?.[0]?.price) === Number(priced.price) &&
        body?.status === 'new' &&
        !body?.paymentStatus,
      `status ${forged.status}, ціна ${body?.items?.[0]?.price}, стан ${body?.status}`
    )
    const emptyOrder = await post('/carts', { userName: 'Без телефону', items: [] })
    check('api', 'порожнє замовлення відхиляється', emptyOrder.status === 400, `status ${emptyOrder.status}`)
  }

  // --- admin ----------------------------------------------------------------
  const login = await post('/admin/login', { password: config.password, ...(await captcha()) })
  const token = login.data?.token
  check('api', 'вхід в адмінку', Boolean(token), login.data?.error || '')
  if (token) {
    const schema = await get('/admin/schema', { token })
    check('api', 'схема адмінки читається', schema.status === 200 && Boolean(schema.data?.resources))
    const orders = await get(`/${[...PRIVATE][0]}`, { token })
    check('api', 'адмінка читає приватні колекції', orders.status === 200, `status ${orders.status}`)

    // --- the tariff queue the owner reviews payments in ----------------------
    const queue = await get('/admin/tariff-orders', { token })
    check(
      'api',
      'черга замовлень тарифів читається адмінкою',
      queue.status === 200 && Array.isArray(queue.data?.orders),
      `status ${queue.status}`
    )
    const anonQueue = await get('/admin/tariff-orders')
    check('api', 'черга замовлень тарифів закрита без токена', anonQueue.status === 401, `status ${anonQueue.status}`)

    // --- a receipt is the buyer's and the owner's file, nobody else's --------
    const receiptOrder = (db.tariffOrders || []).find((row) => row.receiptId)
    if (receiptOrder) {
      const anonReceipt = await get(`/tariffs/orders/${receiptOrder.id}/receipt`)
      check(
        'api',
        'квитанція закрита без токена',
        [401, 403, 404].includes(anonReceipt.status),
        `status ${anonReceipt.status}`
      )
    }

    // --- the bot token stays on the server -----------------------------------
    // The panel may see that a bot is connected and the last four characters of
    // its token; the token itself never reaches a browser, or it could be used
    // to spam or impersonate the shop's notifications.
    const telegram = await get('/admin/telegram-settings', { token })
    const telegramBody = JSON.stringify(telegram.data || {})
    check(
      'api',
      'токен Telegram-бота не покидає сервер',
      telegram.status === 200 && !/\d{6,}:[A-Za-z0-9_-]{20,}/.test(telegramBody),
      `status ${telegram.status}`
    )

    // --- the bank details the invoice prints are the owner's -----------------
    const requisites = await get('/admin/payment-settings', { token })
    check(
      'api',
      'реквізити для рахунків читаються адмінкою',
      requisites.status === 200 && Boolean(requisites.data?.settings || requisites.data?.cardNumber || requisites.data),
      `status ${requisites.status}`
    )
  }

  // --- a visitor session exercises the account surfaces --------------------
  const visitor = db.users?.find((row) => row.email === 'ihor.melnyk@gmail.com')
  if (visitor) {
    const session = await post('/auth/login', {
      email: visitor.email,
      password: 'kupets2026',
      ...(await captcha()),
    })
    const visitorToken = session.data?.token
    if (!visitorToken) {
      warn('api', 'вхід покупця з демо-паролем не вдався', session.data?.error || '')
    } else {
      // A feature the owner switched off in the panel must answer 403 — that is
      // the switch working, not a broken surface, so it is not requested at all.
      const authRow = (db.authSettings || [])[0] || {}
      const surfaces = {
        '/auth/me': 'профіль',
        '/me/wallet': 'баланс',
        '/me/favorites': 'обрані',
        '/me/history': 'історія перегляду',
        '/me/payments': 'оплати',
        '/me/wallet/topup-requests': 'поповнення',
        '/me/tariff': 'мій тариф',
        '/me/tariff-orders': 'історія покупок тарифів',
        '/me/promotions': 'мої просування',
        ...(authRow.chatEnabled === false ? {} : { '/chat/conversations': 'чати' }),
      }
      const broken = []
      for (const [path, name] of Object.entries(surfaces)) {
        const { status } = await get(path, { token: visitorToken })
        if (status !== 200) broken.push(`${name} (${status})`)
      }
      check('api', 'кабінет покупця відповідає', broken.length === 0, broken.join(', '))
    }
  }

  // --- the built front-end answers every page URL --------------------------
  if (!existsSync('dist/index.html')) {
    warn('api', 'немає збірки dist/ — перевірено лише API')
  } else {
    const broken = []
    for (const url of sampleUrls(paths)) {
      const response = await fetch(`${BASE}${url}`, { headers: { Accept: 'text/html' } })
      const body = await response.text()
      if (response.status !== 200 || !body.includes('<div id="root">')) broken.push(`${url} (${response.status})`)
    }
    check('api', 'усі сторінки віддаються', broken.length === 0, broken.slice(0, 5).join(', '))

    // A missing asset must 404 — answering 200/index.html for it hides a broken
    // bundle behind a blank page.
    const asset = await fetch(`${BASE}/assets/__missing__.js`)
    check('api', 'відсутній файл збірки — 404', asset.status === 404, `status ${asset.status}`)

    const firstPhoto = (db.banners?.[0]?.imageUrl || '').replace('/uploads/', '')
    if (firstPhoto) {
      const photo = await fetch(`${BASE}/uploads/${firstPhoto}`)
      check('api', 'фото зі сховища віддаються', photo.status === 200, `status ${photo.status}`)
    }
  }

  stop()
}

// ---------------------------------------------------------------------------
async function main() {
  console.log('Аудит сайту — дані, маршрути, API, збірка\n')
  auditData()
  const paths = auditRoutes()
  auditJourney(paths)
  auditLayout()
  auditCompact()
  await auditRuntime(paths)

  const failed = results.filter((row) => !row.ok)
  const byArea = results.reduce((acc, row) => {
    acc[row.area] = (acc[row.area] || 0) + 1
    return acc
  }, {})
  console.log('\n' + '-'.repeat(60))
  console.log(
    `Перевірок: ${results.length} (${Object.entries(byArea)
      .map(([area, count]) => `${area} ${count}`)
      .join(', ')})`
  )
  console.log(failed.length ? `ПРОВАЛЕНО: ${failed.length}` : 'Усі перевірки пройдені.')
  process.exit(failed.length ? 1 : 0)
}

main().catch((error) => {
  restoreDb()
  console.error('Аудит впав:', error)
  process.exit(1)
})
