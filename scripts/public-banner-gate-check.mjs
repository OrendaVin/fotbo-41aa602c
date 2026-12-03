// ── ПУБЛІЧНИЙ ВЕРДИКТ БАНЕРА: ЩО НЕ МОЖЕ ПРОСОЧИТИСЯ НА СТОРІНКУ ───────────
//
//   node scripts/public-banner-gate-check.mjs
//
// Завдання №2, частина 7.5. Попередні частини зробили так, що банер потрапляє
// на сайт лише у своєму місці, у свій строк і після підтвердженої оплати. Ця
// перевірка про ІНШЕ — про те, що жодних других дверей поруч не лишилося:
//
//   1. ПРАВИЛА (src/lib/bannerVisibility.js, без мережі й без React).
//      Кожен пункт переліку 7.5 справді відмовляє: файл картинки зник із
//      диска, посилання некоректне (`javascript:`), сторінки немає або її типу
//      більше не існує, розмір місця не заданий, вартість не зафіксована, назви
//      немає, дата не читається. Один зіпсований рядок не валить сторінку —
//      сусідній банер приходить як завжди.
//
//   2. КЛІЄНТ (src/services/publicBannersApi.js, src/lib/bannerVisibility.js,
//      src/lib/adBanners.js, src/services/bannersApi.js). Відповідь маршруту не
//      довіряється на слово: виконуване посилання (`javascript:`) стає «без
//      посилання», виконувана «картинка» відкидається, а браузерний варіант
//      вердикту НЕ показує банер, який посилається на замовлення — браузер не
//      може підтвердити оплату, отже й не має права показувати.
//
//   3. ДВІ ПУБЛІЧНІ ДВЕРІ — ОДИН ВЕРДИКТ (живий server.js). `/api/public/banners`
//      і старіший `/api/banner-form/live` відповідають тим самим набором: банер,
//      який не пройшов перевірку, не приходить ні через одну з них.
//
//   4. ЗМІНИТИ НІЧОГО НЕ МОЖНА БЕЗ ТОКЕНА. PATCH, POST і DELETE до `adBanners`
//      без адмінського токена — 401: відвідувач не може ні опублікувати банер,
//      ні змінити його стан, ні «підтвердити» оплату.
//
//   5. ДАНІ ВЛАСНИКА ЦІЛІ. db.json копіюється перед прогоном і повертається
//      байт у байт; замовлення, квитанції, ціни й VIP/ТОП не читаються й не
//      змінюються.
//
// Нічого не вигадується: усі банері прогону створені цим скриптом у копії бази
// і зникають разом із нею.

import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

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

const DAY = 24 * 60 * 60 * 1000
const now = Date.now()
const iso = (ms) => new Date(ms).toISOString()

const {
  resolvePublicBanners,
  publicBannerVerdict,
  browserPublicBannerVerdict,
} = await import('../src/lib/bannerVisibility.js')
const { buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const { normalizePublicResolution, safeBannerHref } = await import('../src/services/publicBannersApi.js')
const { safeHref } = await import('../src/lib/adBanners.js')
const { normalizeLink } = await import('../src/services/bannersApi.js')

const DB_BEFORE = readFileSync('db.json', 'utf8')
const db = JSON.parse(DB_BEFORE)

// A file that really is in the project — the one case that must be allowed.
const PICTURE = '/uploads/1796085657389-3f0a8aff.png'

const TARGET = { pageId: 'catalog-category-boxes', pageType: 'category', path: '/catalog?category=boxes' }

/** One stored banner, everything the gate wants and nothing more. */
const base = {
  id: 'gate-base',
  title: 'Перевірка вердикту',
  pageId: TARGET.pageId,
  pageType: TARGET.pageType,
  pagePath: TARGET.path,
  pageLabel: 'Каталог — Бокси',
  slotKey: 'catalog',
  imageUrl: PICTURE,
  imageWidth: 1200,
  imageHeight: 150,
  href: '/catalog?category=boxes',
  price: 900,
  priceFinal: 900,
  startsAt: iso(now - DAY),
  endsAt: iso(now + 5 * DAY),
  status: 'published',
  enabled: true,
  sortOrder: 10,
}

const resolveRows = (rows, extra = {}) =>
  resolvePublicBanners(
    { ...db, ...extra, adBanners: rows },
    TARGET,
    { now, imageExists: extra.imageExists || (() => true) }
  )
const reasonsOf = (rows, extra) => resolveRows(rows, extra).refused.map((entry) => entry.reason)

// ── 1. The rules ──────────────────────────────────────────────────────────

console.log('\n1. Перелік 7.5: кожен пункт справді відмовляє')

const visible = resolveRows([{ ...base }])
check('повний і оплачений банер показується', visible.banners.catalog?.id === base.id)

const noFile = resolveRows([{ ...base }], { imageExists: () => false })
check('файл картинки зник із диска — банер не показується', !noFile.banners.catalog)
check('і причина названа: файл відсутній', reasonsOf([{ ...base }], { imageExists: () => false }).includes('image-missing'), reasonsOf([{ ...base }], { imageExists: () => false }).join(','))

const badLink = reasonsOf([{ ...base, href: 'javascript:alert(1)' }])
check('виконуване посилання — відмова', badLink.includes('bad-link'), badLink.join(','))

const spacedLink = reasonsOf([{ ...base, href: 'https://example.com/дві слова' }])
check('посилання з пробілами — відмова', spacedLink.includes('bad-link'), spacedLink.join(','))

const noPage = reasonsOf([{ ...base, pageId: '' }])
check('сторінку не обрано — відмова', noPage.includes('no-page'), noPage.join(','))

const gonePage = reasonsOf([{ ...base, pageType: 'nonsense', pageId: 'type:nonsense' }])
check('типу сторінки більше немає — відмова', gonePage.includes('unknown-page'), gonePage.join(','))

const noPrice = reasonsOf([{ ...base, price: 0, priceFinal: 0 }])
check('вартість не зафіксована — відмова', noPrice.includes('no-price'), noPrice.join(','))

const noTitle = reasonsOf([{ ...base, title: ' ' }])
check('назви немає — відмова', noTitle.includes('not-ready'), noTitle.join(','))

const brokenDate = reasonsOf([{ ...base, endsAt: 'колись' }])
check('дата не читається — відмова', brokenDate.length > 0, brokenDate.join(','))

// A place whose own size was never set cannot hold a creative — asked of the
// verdict directly, because the registry always gives a place a measured size:
// the state only exists while an owner's row claims a place without numbers.
const catalogSlot = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] }).slots.find(
  (slot) => slot.key === 'catalog'
)
const sizeLess = publicBannerVerdict(
  { ...base },
  {
    slot: { ...catalogSlot, sizeSet: false },
    slots: [{ ...catalogSlot, sizeSet: false }],
    target: TARGET,
    now,
    siblings: [],
    imageExists: () => true,
    slotKey: 'catalog',
  }
)
check('розмір місця не заданий — банер не показується', !sizeLess.visible)
check('і причина названа: розмір', sizeLess.reason === 'size-unset', sizeLess.reason)

// One damaged row must never cost the page its other places.
const withBroken = resolveRows([
  { ...base, id: 'good-1' },
  { ...base, id: 'bad-1', slotKey: 'catalog_grid', price: 0, priceFinal: 0 },
  null,
  'не запис',
  { ...base, id: 'good-2', slotKey: 'catalog_bottom' },
])
check('зіпсований рядок не валить сторінку', Boolean(withBroken.banners.catalog))
check('сусідні місця теж живі', Boolean(withBroken.banners.catalog_bottom), Object.keys(withBroken.banners).join(','))
check('а сам зіпсований рядок відмовлено', !withBroken.banners.catalog_grid)

// ── 2. The client half ────────────────────────────────────────────────────

console.log('\n2. Браузер не довіряє відповіді на слово')

const bank = { id: 'b', slotKey: 'catalog', title: 'Банк', imageUrl: PICTURE, href: 'javascript:alert(1)' }
const answer = normalizePublicResolution({
  slots: [{ slotKey: 'catalog' }],
  banners: { catalog: bank },
})
check('виконуване посилання стає «без посилання»', answer.banners.catalog.href === '', answer.banners.catalog.href)

const pictureProblem = normalizePublicResolution({
  slots: [{ slotKey: 'catalog' }],
  banners: { catalog: { ...bank, imageUrl: 'javascript:alert(1)' } },
})
check('виконувана «картинка» відкидається цілком', !pictureProblem.banners.catalog)

check('safeBannerHref не пропускає javascript:', safeBannerHref('javascript:alert(1)') === '')
check('safeHref (компонент реклами) теж', safeHref('javascript:alert(1)') === '')
check('normalizeLink (рейки сайту) теж', normalizeLink('javascript:alert(1)') === '')
check('звичайне посилання лишається як є', safeBannerHref('https://example.com/a') === 'https://example.com/a')

const plain = browserPublicBannerVerdict({ ...base })
check('браузерний вердикт показує звичайний банер', plain.visible)
const ordered = browserPublicBannerVerdict({ ...base, orderId: 'order-1' })
check('банер, що посилається на замовлення, браузер не показує', !ordered.visible)
check('причина — оплата, яку браузер підтвердити не може', ordered.reason === 'payment', ordered.reason)
const review = browserPublicBannerVerdict({ ...base, paymentStatus: 'review' })
check('квитанція «на перевірці» — не оплата', !review.visible && review.reason === 'payment')
const draft = browserPublicBannerVerdict({ ...base, status: 'draft' })
check('чернетка не показується й у браузері', !draft.visible && draft.reason === 'draft')

// ── 3. The live server: two doors, one verdict ────────────────────────────

console.log('\n3. Дві публічні двері — один вердикт (живий сервер)')

const PORT = process.env.CHECK_PORT || String(6900 + Math.floor(Math.random() * 90))
const BASE = `http://127.0.0.1:${PORT}`

const HIDDEN_FILE = { ...base, id: 'http-nofile', slotKey: 'home_top', pageId: 'home', pageType: 'home', pagePath: '/', imageUrl: '/uploads/такого-файлу-немає.png' }
const HIDDEN_LINK = { ...base, id: 'http-badlink', slotKey: 'catalog_bottom', href: 'javascript:alert(1)' }
const VISIBLE = { ...base, id: 'http-visible' }

db.adBanners = [VISIBLE, HIDDEN_FILE, HIDDEN_LINK]
writeFileSync('db.json', JSON.stringify(db, null, 2))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
  stdio: 'ignore',
})

const restore = () => {
  writeFileSync('db.json', DB_BEFORE)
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
  if (!ready) throw new Error('сервер не піднявся')

  const readJson = async (path, init) => {
    const response = await fetch(`${BASE}${path}`, init)
    let body = null
    try {
      body = await response.json()
    } catch {
      body = null
    }
    return { response, body }
  }

  const query = new URLSearchParams({
    pageId: TARGET.pageId,
    pageType: TARGET.pageType,
    path: TARGET.path,
  }).toString()

  const door = await readJson(`/api/public/banners?${query}`)
  check('маршрут відповідає 200', door.response.status === 200, String(door.response.status))
  check('і не кешується', door.response.headers.get('cache-control') === 'no-store')
  const shown = Object.values(door.body?.banners || {}).map((entry) => entry.id)
  check('банер із файлом на диску приходить', shown.includes('http-visible'), shown.join(','))
  check('банер, чийого файлу немає, не приходить', !shown.includes('http-nofile'), shown.join(','))
  check('банер із виконуваним посиланням не приходить', !shown.includes('http-badlink'), shown.join(','))

  const legacyDoor = await readJson(`/api/banner-form/live?${query}`)
  const legacyShown = Object.values(legacyDoor.body?.banners || {}).map((entry) => entry.id)
  check('старіші двері віддають той самий набір', legacyShown.sort().join(',') === shown.sort().join(','), legacyShown.join(','))
  check('і в них теж немає ні неіснуючого файлу, ні поганого посилання', !legacyShown.includes('http-nofile') && !legacyShown.includes('http-badlink'))

  // The visitor is not an administrator.
  const patch = await readJson('/api/adBanners/http-visible', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'published', paidAt: new Date().toISOString() }),
  })
  check('PATCH без токена — 401', patch.response.status === 401, String(patch.response.status))
  const create = await readJson('/api/adBanners', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'самозваний банер', slotKey: 'catalog', status: 'published' }),
  })
  check('POST без токена — 401', create.response.status === 401, String(create.response.status))
  const drop = await readJson('/api/adBanners/http-visible', { method: 'DELETE' })
  check('DELETE без токена — 401', drop.response.status === 401, String(drop.response.status))
  const history = await readJson('/api/bannerHistory')
  check('журнал дій банера не читається без токена', history.response.status === 401, String(history.response.status))

  // The row is still exactly as stored — nothing was «confirmed» on the way.
  const after = await readJson(`/api/adBanners`)
  const stored = (Array.isArray(after.body) ? after.body : []).find((row) => row.id === 'http-visible')
  check('рядок банера не змінився від чужих запитів', stored && !stored.paidAt && stored.status === 'published', JSON.stringify(stored?.status))
} catch (error) {
  failures += 1
  console.log(`\nПеревірка зупинилася: ${error?.message || error}`)
} finally {
  restore()
}

// ── 4. One place — one banner, and a failure that stays quiet ──────────────

console.log('\n4. Одне місце — один банер, і жодна поламка не валить сторінку')

// Two live campaigns sold into the same place: the owner's order decides, ONE
// strip is drawn and the other waits its turn — two pictures never land on top
// of each other, and «Активний» twice in the panel never means two bands on the
// page.
const rivals = resolveRows([
  { ...base, id: 'rival-late', sortOrder: 40 },
  { ...base, id: 'rival-first', sortOrder: 5 },
])
check(
  'у місці намальовано рівно один банер',
  Object.keys(rivals.banners).length === 1,
  Object.keys(rivals.banners).join(',')
)
check(
  'і саме того, кого власник поставив першим',
  rivals.banners.catalog?.id === 'rival-first',
  rivals.banners.catalog?.id || ''
)
check(
  'другий названий у черзі, а не накладений зверху',
  rivals.refused.some((entry) => entry.bannerId === 'rival-late' && entry.reason === 'queued'),
  rivals.refused.map((entry) => `${entry.bannerId}:${entry.reason}`).join(',')
)

// An unpaid banner that the owner ordered FIRST must not leave the place empty:
// the queue decides WHO draws, the gate decides WHETHER — in that order.
const unpaidFirst = resolveRows([
  { ...base, id: 'rival-unpaid', sortOrder: 1, paymentStatus: 'review' },
  { ...base, id: 'rival-paid', sortOrder: 20 },
])
check(
  'неоплачений банер не займає місце й не ховає оплачений за ним',
  unpaidFirst.banners.catalog?.id === 'rival-paid',
  unpaidFirst.banners.catalog?.id || ''
)
check(
  'а сам він названий причиною «оплату не підтверджено»',
  unpaidFirst.refused.some((entry) => entry.bannerId === 'rival-unpaid' && entry.reason === 'payment'),
  unpaidFirst.refused.map((entry) => `${entry.bannerId}:${entry.reason}`).join(',')
)

// A database whose collections are not collections at all: the answer is EMPTY,
// not an exception — a page must close up quietly, never print a broken block.
const rubbish = resolvePublicBanners(
  { ...db, adBanners: 'не список', adSlots: null, bannerOrders: 5, adOrders: {} },
  TARGET,
  { now }
)
check(
  'сміття замість колекції — порожня відповідь, а не помилка',
  Array.isArray(rubbish.slots) && Object.keys(rubbish.banners).length === 0,
  JSON.stringify(rubbish.counts)
)

// A row whose PLACE COLUMN cannot even be read as text: refused by itself, and
// the neighbouring place keeps its banner. Reading the key used to sit outside
// the guard, so one such row could take the whole page's answer down with it.
const unreadable = resolveRows([
  {
    ...base,
    id: 'bomb',
    slotKey: {
      toString() {
        throw new Error('бум')
      },
    },
  },
  { ...base, id: 'neighbour', slotKey: 'catalog_bottom' },
])
check(
  'рядок, який неможливо прочитати, відмовлено окремо',
  !Object.values(unreadable.banners).some((banner) => banner.id === 'bomb')
)
check(
  'а сусіднє місце живе',
  unreadable.banners.catalog_bottom?.id === 'neighbour',
  unreadable.banners.catalog_bottom?.id || ''
)

// ── 5. The owner's data ───────────────────────────────────────────────────

console.log('\n5. Дані власника цілі')
check('db.json повернуто байт у байт', readFileSync('db.json', 'utf8') === DB_BEFORE)
check('тестових банерів не лишилося', (JSON.parse(readFileSync('db.json', 'utf8')).adBanners || []).length === 0)

console.log(failures ? `\nПРОВАЛЕНО: ${failures}` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
