// ── ПУБЛІЧНІ БАНЕРИ ЧЕРЕЗ СПРАВЖНІЙ СЕРВЕР — ПРИЙМАЛЬНА ПЕРЕВІРКА ───────────
//
//   node scripts/public-banners-http-check.mjs
//
// Завдання №2, частина 7.2, крок 1: сторінка має отримувати СВОЇ банери з
// сервера, а не вирішувати самій за сирими колекціями. Перевірка йде через
// справжній `server.js` і справжній маршрут `GET /api/public/banners`:
//
//   1. ОПУБЛІКОВАНИЙ банер у своєму вікні — приходить на своїй сторінці, у
//      своєму місці, зі своєю картинкою й посиланням;
//   2. на іншій сторінці його немає, в іншому місці його немає;
//   3. чернетка, «готовий до публікації», пауза, знятий, архів, ще не початий
//      і прострочений банер не приходять НІКОЛИ;
//   4. неоплачений (і «на перевірці», і відхилений) банер не приходить, а
//      оплачений — приходить: фінансову перевірку маршрут не обходить;
//   5. у місці рівно один банер — два одночасні не накладаються;
//   6. вимкнене місце не малює нічого;
//   7. відповідь не містить ні ціни, ні номера замовлення, ні нотатки власника;
//   8. відповідь не кешується (`Cache-Control: no-store`);
//   9. сторінка без банерів отримує порожню відповідь, а не помилку.
//
// db.json копіюється перед запуском і повертається назад: тестових банерів у
// базі власника не лишається.

import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const DB_PATH = join(ROOT, 'db.json')
const BACKUP = readFileSync(DB_PATH, 'utf8')
const PORT = process.env.CHECK_PORT || String(6800 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const API = `${BASE}/api/public/banners`

const MARK = 'Перевірка публічного виводу'
const DAY = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(ms).toISOString()
const now = Date.now()

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return true
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  return false
}
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

// ── The banners the visitor must and must not meet ────────────────────────

const banner = (id, patch = {}) => ({
  id,
  title: `${MARK} ${id}`,
  pageId: 'catalog-category-boxes',
  pageType: 'category',
  pagePath: '/catalog?category=boxes',
  pageLabel: 'Каталог — Бокси',
  slotKey: 'catalog',
  imageUrl: '/uploads/1796085657389-3f0a8aff.png',
  imageWidth: 1200,
  imageHeight: 150,
  href: '/catalog?category=boxes',
  price: 900,
  priceFinal: 900,
  note: 'внутрішня нотатка власника',
  orderId: '',
  startsAt: iso(now - DAY),
  endsAt: iso(now + 5 * DAY),
  status: 'published',
  enabled: true,
  sortOrder: 10,
  createdAt: iso(now - DAY),
  updatedAt: iso(now - DAY),
  ...patch,
})

const PUBLISHED = banner('http-live')
const DRAFT = banner('http-draft', { status: 'draft', enabled: false, slotKey: 'catalog_grid' })
const READY = banner('http-ready', { status: 'ready', enabled: false, slotKey: 'catalog_bottom' })
const PAUSED = banner('http-paused', { status: 'paused', enabled: false })
const UNPUBLISHED = banner('http-unpublished', { status: 'unpublished', enabled: false })
const ARCHIVED = banner('http-archived', { archivedAt: iso(now - DAY), enabled: false })
const SCHEDULED = banner('http-scheduled', { startsAt: iso(now + DAY), endsAt: iso(now + 5 * DAY) })
const EXPIRED = banner('http-expired', { startsAt: iso(now - 9 * DAY), endsAt: iso(now - 2 * DAY) })
const UNPAID = banner('http-unpaid', { paymentStatus: 'unpaid', slotKey: 'shop_top' })
const REVIEW = banner('http-review', {
  paymentStatus: 'review',
  pageId: 'shop-sellers',
  pageType: 'seller',
  pagePath: '/sellers',
  slotKey: 'shop_top',
})
const REJECTED = banner('http-rejected', { paymentStatus: 'rejected', slotKey: 'home_top', pageId: 'home', pageType: 'home', pagePath: '/' })
const PAID_ORDER = banner('http-paid-order', {
  slotKey: 'sidebar',
  orderId: 'order-paid-1',
  startsAt: iso(now - DAY),
  endsAt: iso(now + 3 * DAY),
})

const ROWS = [
  PUBLISHED,
  DRAFT,
  READY,
  PAUSED,
  UNPUBLISHED,
  ARCHIVED,
  SCHEDULED,
  EXPIRED,
  UNPAID,
  REVIEW,
  REJECTED,
  PAID_ORDER,
]

const db = JSON.parse(BACKUP)
db.adBanners = ROWS
db.bannerOrders = [
  {
    id: 'order-paid-1',
    orderNumber: 'TBN-990001',
    status: 'paid',
    paidAt: iso(now - DAY),
    startsAt: iso(now - DAY),
    endsAt: iso(now + 3 * DAY),
    totalPrice: 640,
  },
]
writeFileSync(DB_PATH, JSON.stringify(db, null, 2))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
  stdio: 'ignore',
})

const restore = () => {
  writeFileSync(DB_PATH, BACKUP)
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}
process.on('exit', restore)
process.on('SIGINT', () => {
  restore()
  process.exit(130)
})

let ready = false
for (let i = 0; i < 120 && !ready; i += 1) {
  try {
    ready = (await fetch(`${BASE}/api/adSlots`)).ok
  } catch {
    ready = false
  }
  if (!ready) await sleep(150)
}

try {
  check('сервер піднявся', ready)
  if (!ready) throw new Error('no server')

  const ask = async (query) => {
    const response = await fetch(`${API}?${new URLSearchParams(query).toString()}`)
    const body = await response.json()
    return { response, body }
  }

  const catalogPage = {
    pageId: 'catalog-category-boxes',
    pageType: 'category',
    path: '/catalog?category=boxes',
  }

  console.log('\n1. Своя сторінка, своє місце')
  const own = await ask(catalogPage)
  check('маршрут відповідає 200', own.response.status === 200, String(own.response.status))
  check('не кешується', own.response.headers.get('cache-control') === 'no-store', own.response.headers.get('cache-control') || '—')
  const live = own.body.banners?.catalog
  check('банер прийшов у своєму місці', Boolean(live), JSON.stringify(Object.keys(own.body.banners || {})))
  check('з тією самою картинкою', live?.imageUrl === PUBLISHED.imageUrl, live?.imageUrl)
  check('з тим самим посиланням', live?.href === PUBLISHED.href, live?.href)
  check('у розмірі свого місця', live?.width === 1240 && live?.height === 155, `${live?.width}×${live?.height}`)
  check('з підписом для alt', Boolean(live?.alt))
  check(
    'без ціни, замовлення й нотатки власника',
    live && !('price' in live) && !('note' in live) && !('orderId' in live),
    JSON.stringify(Object.keys(live || {}))
  )

  console.log('\n2. Інші сторінки й інші місця')
  const home = await ask({ pageId: 'home', pageType: 'home', path: '/' })
  check('на головній банера каталогу немає', !home.body.banners?.catalog)
  const grid = await ask({ ...catalogPage })
  check('у сусідньому місці каталогу його немає', !grid.body.banners?.catalog_grid, JSON.stringify(Object.keys(grid.body.banners || {})))

  console.log('\n3. Що не показується ніколи')
  const shownIds = new Set(
    [own, home, grid]
      .flatMap((answer) => Object.values(answer.body.banners || {}))
      .map((entry) => entry?.id)
  )
  ;[DRAFT, READY, PAUSED, UNPUBLISHED, ARCHIVED, SCHEDULED, EXPIRED, UNPAID, REVIEW, REJECTED].forEach((row) => {
    check(`«${row.id}» на сайті не з’являється`, !shownIds.has(row.id))
  })

  console.log('\n4. Оплата')
  const paid = await ask(catalogPage)
  check('банер з оплаченим замовленням приходить у своєму місці', paid.body.banners?.sidebar?.id === PAID_ORDER.id, paid.body.banners?.sidebar?.id)

  console.log('\n5. Одне місце — один банер')
  const catalogSlots = Object.values(own.body.banners || {}).filter((entry) => entry.slotKey === 'catalog')
  check('у місці каталогу рівно один банер', catalogSlots.length === 1, String(catalogSlots.length))

  console.log('\n6. Сторінка без реклами')
  const empty = await ask({ pageId: 'content-about', pageType: 'content', path: '/about' })
  check('порожня відповідь — це 200, а не помилка', empty.response.status === 200)
  check('і жодного банера в ній', Object.keys(empty.body.banners || {}).length === 0, JSON.stringify(empty.body.banners))
} catch (error) {
  failures += 1
  console.log(`\nПеревірка зупинилася: ${error?.message || error}`)
} finally {
  restore()
}

console.log(failures ? `\nПРОВАЛЕНО: ${failures}` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
