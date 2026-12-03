// ── ТРИ СЦЕНАРІЇ СТРОКІВ НАСКРІЗЬ — ПРИЙМАЛЬНА ПЕРЕВІРКА ЧАСТИНИ 7.4 ────────
//
//   node scripts/banner-lifecycle-publication-verify.mjs
//
// Сусідні перевірки розбирали механізм на частини: годинник Києва
// (banner-lifecycle-dst-check.mjs), чистий план переходів і сам runner
// (banner-lifecycle-scheduler-check.mjs), живий сервер із записами на диску
// (banner-lifecycle-e2e.mjs), гейт публікації (public-banner-gate-check.mjs) і
// малювання (banner-responsive-check.mjs). Ця перевірка ставить питання, яке
// власник поставить насправді, і ставить його ТРИЧІ — рівно так, як у завданні:
//
//   1. «Я поставив дату початку в майбутньому — банер не вискочить раніше?»
//   2. «Коли дата настала — він справді з'явиться у вибраному місці вибраної
//      сторінки?»
//   3. «Коли строк минув — він сам зникне, дістане стан «завершено» і лишиться
//      в панелі разом із картинкою, ціною, оплатою й історією?»
//
// І відповідає на них не «схожими» функціями, а тими самими, що працюють у
// власника:
//
//   server-banner-lifecycle.js  →  createBannerLifecycleRunner() — той самий
//                                  двигун, що запускає server.js щохвилини;
//   server-public-banners.js    →  registerPublicBannerRoutes() — той самий
//                                  маршрут, який відкриває сторінка;
//   src/lib/bannerVisibility.js →  відповідь сторінки «що тут стоїть»;
//   src/lib/bannerLifecycle.js  →  стан банера, який друкує панель.
//
// Маршрут справді піднято на localhost і справді опитано HTTP-запитом: сторінка
// отримує ту саму відповідь, що й у браузері, лише замість мережі Інтернет —
// петля. Час справжній, не підставний: два банери задані на кілька секунд
// уперед, тому перехід «запланований → активний → завершений» відбувається в
// цьому прогоні сам, а не «наче мав би».
//
// ── ЧОГО ЦЯ ПЕРЕВІРКА НЕ РОБИТЬ ───────────────────────────────────────────
//
// Вона НЕ ПИШЕ НІЧОГО. Ні в `db.json`, ні в `public/`, ні в замовлення. Робоча
// копія бази живе в памʼяті (читання й запис імітують файл: кожен запис — це
// серіалізована копія, кожне читання — свіжа), тому власник після прогону
// отримує свій файл байт у байт навіть якщо перевірка впаде посередині. Саме це
// й перевіряється в останньому розділі.
//
// Вона не підтверджує оплату, не змінює тарифів, не чіпає VIP/ТОП і не малює
// сторінок: малювання вже доведене своїми перевірками, а тут перевіряється
// ЛАНЦЮГ ДАНИХ — база → двигун строків → публічний маршрут → те, що отримає
// сторінка, і те, що прочитає власник у панелі.
//
// Тестові рядки мають власні ідентифікатори `verify-74-…` і власні картинки
// (`/uploads/…`, справжній файл у `public/`), тому їх неможливо сплутати з
// банерами власника. Один із них навмисно посилається на неіснуючий файл — це
// перевірка «картинки немає на диску → банер не показуємо».

import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import express from 'express'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)
// Контейнер живе в UTC — так само, як сервер. Уся київська арифметика всередині
// двигуна (bannerLifecycle.js), і саме тому вона перевіряється окремо.
process.env.TZ = 'UTC'

const at = (file) => resolve(ROOT, file)
const readDb = (file = 'db.json') => JSON.parse(readFileSync(at(file), 'utf8'))

let failures = 0
let checks = 0
const check = (name, ok, extra = '') => {
  checks += 1
  if (ok) {
    console.log(`  ✓ ${name}`)
    return true
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  return false
}
const section = (title) => console.log(`\n${title}`)
const note = (line) => console.log(`    · ${line}`)
const sleep = (ms) => new Promise((done) => setTimeout(done, Math.max(0, ms)))

// ═══════════════════════════════════════════════════════════════════════════
// 0. Робоча копія бази власника — у памʼяті, не на диску
// ═══════════════════════════════════════════════════════════════════════════

const DB = 'db.json'
const DB_BYTES = readFileSync(at(DB), 'utf8')
const OWNER = JSON.parse(DB_BYTES)

/**
 * `db.json` як його бачить сервер: читання віддає свіжу копію, запис зберігає
 * серіалізовану. Це не формальність — саме так двигун доводить, що його метки
 * пережили запис на диск, а не «залишилися в тому самому обʼєкті».
 */
let store = structuredClone(OWNER)
const dbRead = () => structuredClone(store)
const dbWrite = (next) => {
  store = structuredClone(next)
}

const now = () => Date.now()
const iso = (ms) => new Date(ms).toISOString()
const rowById = (db, id) => (db.adBanners || []).find((row) => String(row.id) === String(id)) || null
const historyOf = (db, id) => (db.bannerHistory || []).filter((line) => String(line.bannerId) === String(id))

const {
  BANNER_COLLECTION,
  bannerStatusLabel,
  bannerIntent,
} = await import('../src/lib/bannerSchedule.js')
const { bannerLifecycleView, bannerListLiveStatus, BANNER_LIFECYCLE_TIMEZONE } = await import(
  '../src/lib/bannerLifecycle.js'
)
const { resolvePublicBanners } = await import('../src/lib/bannerVisibility.js')
const { publishGate } = await import('../src/lib/bannerPublishGate.js')
const { buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const { createBannerLifecycleRunner } = await import('../server-banner-lifecycle.js')
const { registerPublicBannerRoutes } = await import('../server-public-banners.js')
const { imageIsStored } = await import('../server-banner-form.js')

console.log('━'.repeat(78))
console.log('Частина 7.4 · автоматичні строки показу банерів — наскрізна перевірка')
console.log('━'.repeat(78))
note(`часовий пояс строків: ${BANNER_LIFECYCLE_TIMEZONE}`)
note(`місць у реєстрі: ${buildAdSlotRegistry({ rows: OWNER.adSlots || [] }).slots.length}`)
note(`банерів у власника зараз: ${(OWNER[BANNER_COLLECTION] || []).length}`)

const registry = buildAdSlotRegistry({ rows: OWNER.adSlots || [] })
const slotByKey = new Map(registry.slots.map((slot) => [slot.key, slot]))

// ═══════════════════════════════════════════════════════════════════════════
// 1. Вісім банерів на справжніх сторінках і справжніх місцях
// ═══════════════════════════════════════════════════════════════════════════

// Справжня картинка з `public/uploads` — щоб «файл є» перевірялося диском, а не
// припущенням. Один банер навмисно вказує на файл, якого немає.
const IMAGE = '/uploads/1796085657389-3f0a8aff.png'
const MISSING_IMAGE = '/uploads/verify-74-file-that-does-not-exist.png'

const SECOND = 1000
const DAY = 24 * 60 * 60 * SECOND
const T0 = now()

const PAGE = {
  catalog: { pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', pageLabel: 'Каталог' },
  home: { pageId: 'home', pageType: 'home', pagePath: '/', pageLabel: 'Головна' },
  faq: { pageId: 'faq', pageType: 'content', pagePath: '/faq', pageLabel: 'Питання та відповіді' },
  listing: { pageId: 'listing', pageType: 'listing', pagePath: '/products/1', pageLabel: 'Оголошення' },
}

/**
 * Один банер у тому вигляді, у якому його зберігає панель (усі поля — ті самі,
 * що їх пише форма: title, pageId, pageType, pagePath, slotKey, файл, посилання,
 * ціна, строк). Жодного «майже як справжній» поля — гейт 7.1 судить саме їх.
 */
function bannerRow({
  id,
  title,
  page,
  slotKey,
  startMs,
  endMs,
  status = 'published',
  paymentStatus = 'paid',
  imageUrl = IMAGE,
  extra = {},
}) {
  return {
    id,
    title,
    ...page,
    slotKey,
    imageUrl,
    imageWidth: 1200,
    imageHeight: 200,
    href: page.pagePath,
    price: 900,
    priceFinal: 900,
    priceBase: 900,
    termDays: Math.max(1, Math.round((endMs - startMs) / DAY)),
    paymentStatus,
    status,
    enabled: true,
    createdAt: iso(T0 - 2 * DAY),
    startsAt: iso(startMs),
    endsAt: iso(endMs),
    ...extra,
  }
}

// Незамовлене замовлення власника — щоб перевірити, що «оплачено» в рядку не
// перекриває саме замовлення (воно ж і є грошима).
const PENDING_ORDER = (OWNER.bannerOrders || []).find(
  (order) => String(order.paymentStatus || order.status || '').includes('pending')
)

const SEED = [
  // 1. Строк відкривається за кілька секунд — його перехід відбудеться в цьому
  //    прогоні, по-справжньому.
  bannerRow({
    id: 'verify-74-soon',
    title: 'Перевірка 7.4 · строк відкривається за мить',
    page: PAGE.catalog,
    slotKey: 'catalog',
    startMs: T0 + 2_500,
    endMs: T0 + 12_000,
  }),
  // 2. Уже в строці: справжня кампанія на чотири дні.
  bannerRow({
    id: 'verify-74-now',
    title: 'Перевірка 7.4 · у строці',
    page: PAGE.catalog,
    slotKey: 'catalog_bottom',
    startMs: T0 - DAY,
    endMs: T0 + 3 * DAY,
  }),
  // 3. Строк минув, поки нікого не було (перезапуск / простій).
  bannerRow({
    id: 'verify-74-over',
    title: 'Перевірка 7.4 · строк минув',
    page: PAGE.home,
    slotKey: 'home_mid',
    startMs: T0 - 5 * DAY,
    endMs: T0 - DAY,
  }),
  // 4. Запланований на тиждень уперед — за весь прогін не має ворухнутися.
  bannerRow({
    id: 'verify-74-far',
    title: 'Перевірка 7.4 · запланований на тиждень',
    page: PAGE.faq,
    slotKey: 'content_bottom',
    startMs: T0 + 7 * DAY,
    endMs: T0 + 14 * DAY,
  }),
  // 5. Не оплачений, але строк уже йде: дата настала — і все одно не виходить.
  bannerRow({
    id: 'verify-74-unpaid',
    title: 'Перевірка 7.4 · не оплачено',
    page: PAGE.catalog,
    slotKey: 'catalog_grid',
    startMs: T0 - DAY,
    endMs: T0 + 3 * DAY,
    paymentStatus: 'unpaid',
  }),
  // 6. Чернетка й 7. Пауза — рішення власника, годинник його не переграє.
  bannerRow({
    id: 'verify-74-draft',
    title: 'Перевірка 7.4 · чернетка',
    page: PAGE.home,
    slotKey: 'home_top',
    startMs: T0 - DAY,
    endMs: T0 + 3 * DAY,
    status: 'draft',
  }),
  bannerRow({
    id: 'verify-74-paused',
    title: 'Перевірка 7.4 · пауза',
    page: PAGE.home,
    slotKey: 'home_bottom',
    startMs: T0 - DAY,
    endMs: T0 + 3 * DAY,
    status: 'paused',
  }),
  // 8. Рекламне місце, якого на цій сторінці немає (каталожна смуга на сторінці
  //    питань). Сторінка не має права намалювати його — навіть якщо строк іде.
  bannerRow({
    id: 'verify-74-other-place',
    title: 'Перевірка 7.4 · місце іншої сторінки',
    page: PAGE.faq,
    slotKey: 'catalog',
    startMs: T0 - DAY,
    endMs: T0 + 3 * DAY,
  }),
  // 9. Замовлення існує, але грошей за ним немає: рядок каже «оплачено», заказ
  //    каже «ні» — і права має заказ.
  bannerRow({
    id: 'verify-74-order-pending',
    title: 'Перевірка 7.4 · замовлення не оплачене',
    page: PAGE.faq,
    slotKey: 'content_top',
    startMs: T0 - DAY,
    endMs: T0 + 3 * DAY,
    extra: PENDING_ORDER ? { orderId: PENDING_ORDER.id } : {},
  }),
  // 10. Картинки немає на диску — рамка з «битою» картинкою не потрібна нікому.
  bannerRow({
    id: 'verify-74-no-file',
    title: 'Перевірка 7.4 · файлу картинки немає',
    page: PAGE.listing,
    slotKey: 'listing_inline',
    startMs: T0 - DAY,
    endMs: T0 + 3 * DAY,
    imageUrl: MISSING_IMAGE,
  }),
]

store[BANNER_COLLECTION] = [...(store[BANNER_COLLECTION] || []), ...SEED]

section('0. Що взято з робочої бази')

check('у робочій базі не лишилося тестових банерів', !(OWNER[BANNER_COLLECTION] || []).some((row) => String(row.id || '').startsWith('verify-74-')))
check('усі місця, на які спирається перевірка, існують у реєстрі', ['catalog', 'catalog_bottom', 'catalog_grid', 'home_mid', 'home_top', 'home_bottom', 'content_top', 'content_bottom', 'listing_inline'].every((key) => slotByKey.has(key)))
check('картинка тестових банерів справді лежить у public/', existsSync(`public${IMAGE}`) && statSync(`public${IMAGE}`).size > 0)
check('файлу «битої» картинки справді немає', !existsSync(`public${MISSING_IMAGE}`))
check(`сторінки перевірки: каталог, головна, питання, оголошення`, Boolean(PAGE.catalog.pageId && PAGE.home.pageId && PAGE.faq.pageId && PAGE.listing.pageId))
note(`незамовлене замовлення для перевірки оплати: ${PENDING_ORDER ? PENDING_ORDER.id : 'у базі немає — перевірка «заказ проти рядка» пропущена'}`)

// Кожен банер, який має бути видимим, мусить проходити гейт готовності 7.1 —
// інакше перевірка доводила б «строк», а не «публікацію».
const gateOfRow = (row) =>
  publishGate(row, {
    slots: registry.slots,
    settings: (store.bannerFormSettings || [])[0] || store.bannerFormSettings,
    siblings: store[BANNER_COLLECTION],
    selfId: row.id,
    now: T0,
    imageExists: imageIsStored,
  })
const gateForVisible = ['verify-74-soon', 'verify-74-now', 'verify-74-far']
check(
  'банери, задані як «опубліковані», справді проходять перевірку готовності 7.1',
  gateForVisible.every((id) => gateOfRow(rowById(store, id)).ok === true),
  gateForVisible.map((id) => `${id}: ${gateOfRow(rowById(store, id)).ok}`).join(' · ')
)
check(
  'банер із неіснуючим файлом готовності не проходить',
  gateOfRow(rowById(store, 'verify-74-no-file')).ok === false
)

// ═══════════════════════════════════════════════════════════════════════════
// 2. Справжній маршрут сторінки й справжній двигун строків
// ═══════════════════════════════════════════════════════════════════════════

const app = express()
registerPublicBannerRoutes(app, { readDb: dbRead })
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const BASE = `http://127.0.0.1:${server.address().port}`

const targetOf = (page) => ({ pageId: page.pageId, pageType: page.pageType, path: page.pagePath })

/** Те саме питання, яке ставить сторінка: «що стоїть у моїх місцях зараз?» */
async function askPage(page) {
  const url = `${BASE}/api/public/banners?${new URLSearchParams({
    path: page.pagePath,
    pageId: page.pageId,
    pageType: page.pageType,
  })}`
  const response = await fetch(url, { headers: { 'cache-control': 'no-store' } })
  return { status: response.status, body: await response.json() }
}

/** Причина, з якої місце порожнє — те, що панель скаже власнику. */
function refusalOf(page, bannerId) {
  const answer = resolvePublicBanners(dbRead(), targetOf(page), { imageExists: imageIsStored })
  const found = (answer.refused || []).find((entry) => String(entry.bannerId) === String(bannerId))
  return found ? found.reason : ''
}

const quiet = { log() {}, error() {} }
const makeRunner = () =>
  createBannerLifecycleRunner({
    readDb: dbRead,
    writeDb: dbWrite,
    tickMs: 60_000,
    imageExists: imageIsStored,
    log: quiet,
  })

let runner = makeRunner()

/** Прогін двигуна — іменований, щоб у звіті було видно, ЩО саме він зробив. */
function tick(reason = 'manual') {
  const run = runner.tick({ reason })
  const applied = (run.applied || []).map((entry) => `${entry.bannerId}:${entry.kind}`)
  note(`прогін «${reason}» — перевірено ${run.scanned ?? 0}, змін ${applied.length}${applied.length ? ` (${applied.join(', ')})` : ''}`)
  return run
}

/** Прогін, дочекавшись моменту (справжній час, не підставний). */
async function tickAt(momentMs, reason = 'interval') {
  await sleep(momentMs - now() + 80)
  return tick(reason)
}

const statusOf = (id) => {
  const row = rowById(store, id)
  return row ? bannerListLiveStatus(row, now()) : ''
}

// ═══════════════════════════════════════════════════════════════════════════
// 3. СЦЕНАРІЙ 1 — майбутня дата початку
// ═══════════════════════════════════════════════════════════════════════════

section('1. Сценарій 1: банер із майбутньою датою початку не показується до строку')

const soonRow = () => rowById(store, 'verify-74-soon')
const soonStart = Date.parse(soonRow().startsAt)
const soonEnd = Date.parse(soonRow().endsAt)

note(`строк банера: ${iso(soonStart)} → ${iso(soonEnd)} (київський час, ${BANNER_LIFECYCLE_TIMEZONE})`)

const runA = tick('boot')
check('перший прогін не активував банер із майбутнім початком', !(runA.applied || []).some((entry) => entry.bannerId === 'verify-74-soon'))
check('у панелі він «Запланований»', statusOf('verify-74-soon') === 'scheduled', statusOf('verify-74-soon'))
check('його історія порожня — нічого ще не сталося', historyOf(store, 'verify-74-soon').length === 0)

const catalogBefore = await askPage(PAGE.catalog)
check('сторінка каталогу відповідає без помилки', catalogBefore.status === 200 && Boolean(catalogBefore.body.slots))
check('у місці «каталог» ще нічого немає', !catalogBefore.body.banners?.catalog, JSON.stringify(catalogBefore.body.banners || {}).slice(0, 120))
check('причина порожнечі — «строк ще не почався»', refusalOf(PAGE.catalog, 'verify-74-soon') === 'scheduled', refusalOf(PAGE.catalog, 'verify-74-soon'))
check('на головній його теж немає', !Object.values((await askPage(PAGE.home)).body.banners || {}).some((banner) => banner.id === 'verify-74-soon'))

// За секунду до початку — все ще нічого.
const runBefore = await tickAt(soonStart - 900, 'interval')
check('за секунду до початку банер не активовано', !(runBefore.applied || []).some((entry) => entry.bannerId === 'verify-74-soon'))
check('і в панелі він досі «Запланований»', statusOf('verify-74-soon') === 'scheduled', statusOf('verify-74-soon'))

// Момент настав: активує САМ двигун, без жодного адміністратора.
const runAfter = await tickAt(soonStart + 250, 'interval')
check('у момент початку двигун активував його', (runAfter.applied || []).some((entry) => entry.bannerId === 'verify-74-soon' && entry.kind === 'activate'), JSON.stringify(runAfter.applied || []))
check('стан у панелі став «Активний»', statusOf('verify-74-soon') === 'active', statusOf('verify-74-soon'))
check('у рядку зʼявилася метка показу для ЦЬОГО вікна', soonRow()?.lifecycle?.activatedFor === soonRow()?.startsAt)

const activatedLines = historyOf(store, 'verify-74-soon').filter((line) => line.action === 'activated')
check('у історії рівно один запис «Показ розпочато»', activatedLines.length === 1, String(activatedLines.length))
check('запис зроблено СПРАВЖНІМ моментом початку, а не моментом прогону', activatedLines[0]?.at === soonRow().startsAt, `${activatedLines[0]?.at} ≠ ${soonRow().startsAt}`)
check('запис підписано «Автоматика», а не адміністратором', activatedLines[0]?.by === 'Автоматика', String(activatedLines[0]?.by))
check('у записі є перехід «запланований → активний»', activatedLines[0]?.fromStatus === 'scheduled' && activatedLines[0]?.toStatus === 'active', `${activatedLines[0]?.fromStatus} → ${activatedLines[0]?.toStatus}`)
check('у записі збережено копію банера (картинка, ціна, місце, сторінка)', Boolean(activatedLines[0]?.snapshot?.imageUrl && activatedLines[0]?.snapshot?.price && activatedLines[0]?.snapshot?.slotKey === 'catalog'))

const runAgain = tick('manual')
check('повторний прогін не пише другого разу', !(runAgain.applied || []).some((entry) => entry.bannerId === 'verify-74-soon'))
check('кількість записів історії не змінилася', historyOf(store, 'verify-74-soon').filter((line) => line.action === 'activated').length === 1)

check('запланований на тиждень уперед так і не ворухнувся', statusOf('verify-74-far') === 'scheduled' && historyOf(store, 'verify-74-far').length === 0)

// ═══════════════════════════════════════════════════════════════════════════
// 4. СЦЕНАРІЙ 2 — банер у строці стоїть у своєму місці своєї сторінки
// ═══════════════════════════════════════════════════════════════════════════

section('2. Сценарій 2: активний банер стоїть у вибраному місці вибраної сторінки')

const catalogNow = await askPage(PAGE.catalog)
const bandsCatalog = catalogNow.body.banners || {}
// Місця каталогу — три власні плюс бокова смуга (`sidebar` — спільне місце,
// воно стоїть на кожній сторінці сайту).
check(
  'сторінка отримує рівно ті місця, що стоять на ній',
  (catalogNow.body.slots || []).map((slot) => slot.slotKey).join(',') === 'catalog,catalog_grid,catalog_bottom,sidebar',
  (catalogNow.body.slots || []).map((slot) => slot.slotKey).join(',')
)
check('у місці «каталог» тепер стоїть наш банер', bandsCatalog.catalog?.id === 'verify-74-soon', String(bandsCatalog.catalog?.id))
check('у місці «низ каталогу» — свій банер, а не той самий', bandsCatalog.catalog_bottom?.id === 'verify-74-now', String(bandsCatalog.catalog_bottom?.id))
check('одне місце — один банер (накладання неможливе)', Object.keys(bandsCatalog).length === (catalogNow.body.counts?.filled ?? -1), `${Object.keys(bandsCatalog).length} проти ${catalogNow.body.counts?.filled}`)
check('той самий банер не зʼявився у сусідніх місцях', !Object.entries(bandsCatalog).some(([key, banner]) => key !== 'catalog' && banner.id === 'verify-74-soon'))

const band = bandsCatalog.catalog || {}
check('картинка банера — та, що збережена', band.imageUrl === IMAGE, String(band.imageUrl))
check('посилання перехода — те, що збережене', band.href === '/catalog', String(band.href))
check('розмір узятий із налаштувань місця (1240 × 155)', band.width === 1240 && band.height === 155, `${band.width} × ${band.height}`)
check('розміри для трьох екранів передані сторінці', Boolean(band.sizes && band.sizes.desktop && band.sizes.mobile), JSON.stringify(band.sizes || null))
check('підпис для незрячих — із назви банера', band.alt === soonRow().title, String(band.alt))
check('сторінка отримала власні моменти показу (щоб зняти банер у потрібну секунду)', Boolean(band.startsAt && band.endsAt), `${band.startsAt} → ${band.endsAt}`)

const homeNow = await askPage(PAGE.home)
check('на головній банерів каталогу немає', !Object.values(homeNow.body.banners || {}).some((banner) => ['verify-74-soon', 'verify-74-now'].includes(banner.id)))
check('на головній немає й «чужого» місця', !Object.values(homeNow.body.banners || {}).some((banner) => banner.slotKey === 'catalog'))

section('2.1. Кого сайт не показує — і чому')

const faqNow = await askPage(PAGE.faq)
const listingNow = await askPage(PAGE.listing)

check('неоплачений банер (строк уже йде) не показано', !Object.values(catalogNow.body.banners || {}).some((banner) => banner.id === 'verify-74-unpaid'))
check('причина — «оплату не підтверджено»', refusalOf(PAGE.catalog, 'verify-74-unpaid') === 'payment', refusalOf(PAGE.catalog, 'verify-74-unpaid'))
check('чернетку не показано', !Object.values(homeNow.body.banners || {}).some((banner) => banner.id === 'verify-74-draft') && refusalOf(PAGE.home, 'verify-74-draft') === 'draft', refusalOf(PAGE.home, 'verify-74-draft'))
check('призупинений не показано', !Object.values(homeNow.body.banners || {}).some((banner) => banner.id === 'verify-74-paused') && refusalOf(PAGE.home, 'verify-74-paused') === 'paused', refusalOf(PAGE.home, 'verify-74-paused'))
check('місце іншої сторінки не намальовано на сторінці питань', !Object.values(faqNow.body.banners || {}).some((banner) => banner.id === 'verify-74-other-place') && refusalOf(PAGE.faq, 'verify-74-other-place') === 'other-slot-page', refusalOf(PAGE.faq, 'verify-74-other-place'))
check('банер із неоплаченим замовленням не показано, хоч рядок каже «оплачено»', !Object.values(faqNow.body.banners || {}).some((banner) => banner.id === 'verify-74-order-pending') && refusalOf(PAGE.faq, 'verify-74-order-pending') === 'payment', refusalOf(PAGE.faq, 'verify-74-order-pending'))
check('банер із відсутнім файлом не показано', !Object.values(listingNow.body.banners || {}).some((banner) => banner.id === 'verify-74-no-file') && refusalOf(PAGE.listing, 'verify-74-no-file') === 'image-missing', refusalOf(PAGE.listing, 'verify-74-no-file'))
check('порожня сторінка не ламається — відповідь 200 і список місць', listingNow.status === 200 && Array.isArray(listingNow.body.slots) && listingNow.body.slots.length > 0)

// ═══════════════════════════════════════════════════════════════════════════
// 5. СЦЕНАРІЙ 3 — строк минув
// ═══════════════════════════════════════════════════════════════════════════

section('3. Сценарій 3: строк минув — банер зникає, стан «завершено», запис лишається')

const overRow = rowById(store, 'verify-74-over')
const overEnd = Date.parse(overRow.endsAt)
check('банера на головній уже немає', !Object.values(homeNow.body.banners || {}).some((banner) => banner.id === 'verify-74-over'))
check('причина — «строк показу вже минув»', refusalOf(PAGE.home, 'verify-74-over') === 'expired', refusalOf(PAGE.home, 'verify-74-over'))
check('рядок дістав метку завершення для свого вікна', overRow?.lifecycle?.completedFor === overRow?.endsAt)
check('прапорець «строк зафіксовано» стоїть', overRow?.expiredRecorded === true)

const overLines = historyOf(store, 'verify-74-over')
const overEndLine = overLines.find((line) => line.action === 'expired')
check('у історії є запис про завершення строку', Boolean(overEndLine))
check('завершення записано справжнім моментом закінчення', overEndLine?.at === overRow.endsAt, `${overEndLine?.at} ≠ ${overRow.endsAt}`)
check('запис підписано «Автоматика»', overEndLine?.by === 'Автоматика', String(overEndLine?.by))
check('у записі є перехід «активний → строк минув»', overEndLine?.fromStatus === 'active' && overEndLine?.toStatus === 'expired', `${overEndLine?.fromStatus} → ${overEndLine?.toStatus}`)
check('показ, що був і закінчився, має в історії й початок', overLines.some((line) => line.action === 'activated' && line.at === overRow.startsAt))
check('у записі сказано, що банер зник із сайту сам', /автоматично|зник/.test(String(overEndLine?.note || '')), String(overEndLine?.note || '').slice(0, 90))

const view = bannerLifecycleView(overRow, { now: now(), orders: store.bannerOrders || [] })
check('стан у панелі — «строк минув» (слово проєкту для «завершено»)', view.status === 'expired', view.status)
note(`панель друкує: «${bannerStatusLabel(view.status)}» — це і є «Завершено» із завдання`)
check('у панелі видно, що автоматиці більше нічого робити', view.next === null)
check('банер НЕ видалено: рядок на місці з картинкою, ціною, оплатою й строком', Boolean(overRow && overRow.imageUrl && overRow.price && overRow.paymentStatus === 'paid' && overRow.startsAt && overRow.endsAt))
check('картинка банера досі лежить на диску', imageIsStored(overRow.imageUrl))
check('місце й сторінка банера не змінилися', overRow.slotKey === 'home_mid' && overRow.pagePath === '/')
check('банер не потрапив в архів самовільно', bannerIntent(overRow) === 'published')
check('повторний прогін не пише другого завершення', historyOf(store, 'verify-74-over').filter((line) => line.action === 'expired').length === 1)

// ═══════════════════════════════════════════════════════════════════════════
// 6. Перезапуск посеред строку
// ═══════════════════════════════════════════════════════════════════════════

section('4. Перезапуск сервера посеред строку: нічого не губиться і не додається')

const linesBeforeRestart = (store.bannerHistory || []).length
const restartRunner = makeRunner()
const bootRun = restartRunner.tick({ reason: 'boot' })
check('догоняючий прогін після перезапуску нічого не переписав', (bootRun.applied || []).length === 0, JSON.stringify(bootRun.applied || []))
check('історія не подвоїлася', (store.bannerHistory || []).length === linesBeforeRestart, `${linesBeforeRestart} → ${(store.bannerHistory || []).length}`)
check('активний банер лишився активним', statusOf('verify-74-soon') === 'active', statusOf('verify-74-soon'))
check('завершений лишився завершеним', statusOf('verify-74-over') === 'expired', statusOf('verify-74-over'))

// Далі працює «новий процес» — і саме він має закрити строк банера.
runner = restartRunner
const soonEndMoment = soonEnd
const endRun = await tickAt(soonEndMoment + 250, 'interval')
check('після строку двигун завершив показ', (endRun.applied || []).some((entry) => entry.bannerId === 'verify-74-soon' && entry.kind === 'complete'), JSON.stringify(endRun.applied || []))
check('стан у панелі — «строк минув»', statusOf('verify-74-soon') === 'expired', statusOf('verify-74-soon'))
const catalogAfter = await askPage(PAGE.catalog)
check('банер зник із сайту', !Object.values(catalogAfter.body.banners || {}).some((banner) => banner.id === 'verify-74-soon'))
check('сусідній банер у своєму місці не постраждав', catalogAfter.body.banners?.catalog_bottom?.id === 'verify-74-now', String(catalogAfter.body.banners?.catalog_bottom?.id))

const soonEndLine = historyOf(store, 'verify-74-soon').find((line) => line.action === 'expired')
check('завершення записано моментом закінчення строку', soonEndLine?.at === rowById(store, 'verify-74-soon').endsAt, `${soonEndLine?.at}`)
check('запис підписано «Автоматика»', soonEndLine?.by === 'Автоматика')

const afterEndBoot = makeRunner().tick({ reason: 'boot' })
check('ще один запуск сервера вже нічого не додає', (afterEndBoot.applied || []).length === 0, JSON.stringify(afterEndBoot.applied || []))

// ═══════════════════════════════════════════════════════════════════════════
// 7. Оплата: автоматика її не видає
// ═══════════════════════════════════════════════════════════════════════════

section('5. Гроші: строки рухаються, оплата — ніколи')

const seedPayment = new Map(SEED.map((row) => [row.id, row.paymentStatus]))
const stillPaid = (store.adBanners || []).filter((row) => String(row.id).startsWith('verify-74-'))
check('жоден рядок не змінив свого слова про оплату', stillPaid.every((row) => row.paymentStatus === seedPayment.get(row.id)), stillPaid.map((row) => `${row.id}:${row.paymentStatus}`).join(' · '))
check('неоплачений банер так і не дістав «оплачено»', rowById(store, 'verify-74-unpaid')?.paymentStatus === 'unpaid')
check('неоплачений банер не отримав жодного запису про показ', historyOf(store, 'verify-74-unpaid').every((line) => line.action !== 'activated'), historyOf(store, 'verify-74-unpaid').map((line) => line.action).join(','))
check('замовлення банера не змінені жодним прогоном', JSON.stringify(store.bannerOrders) === JSON.stringify(OWNER.bannerOrders))
check('банер із незамовленим замовленням досі не показано', !Object.values((await askPage(PAGE.faq)).body.banners || {}).some((banner) => banner.id === 'verify-74-order-pending'))
check('рядок банерів не зменшився — автоматика нічого не видаляє', (store.adBanners || []).length === (OWNER.adBanners || []).length + SEED.length, `${(store.adBanners || []).length} проти ${(OWNER.adBanners || []).length + SEED.length}`)

// ═══════════════════════════════════════════════════════════════════════════
// 8. Що з цієї відповіді намалює сайт
// ═══════════════════════════════════════════════════════════════════════════

section('6. Розмітка: що сторінка намалює з відповіді сервера')

const dir = mkdtempSync(join(tmpdir(), 'banner-verify-74-'))
const entryPath = join(dir, 'entry.jsx')
writeFileSync(
  entryPath,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import BannerSlot from ${JSON.stringify(at('src/components/ads/BannerSlot.jsx'))}

// Серверний рендер попереджає про \`useLayoutEffect\` на кожен монтаж — тут це
// шум вимірювання, а не помилка компонента: сторінка малюється для перевірки.
const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect')) return
  realError(...args)
}

const wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element))

export const card = (banner, slot) => wrap(React.createElement(BannerSlot, { banner, variant: 'strip', slot }))
`
)

const bundlePath = join(dir, 'bundle.mjs')
await build({
  entryPoints: [entryPath],
  bundle: true,
  outfile: bundlePath,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  packages: 'external',
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const ui = await import(`${pathToFileURL(bundlePath).href}?t=${Date.now()}`)

// Той самий знімок банера, який отримала сторінка, і те саме місце з реєстру.
const activeBand = (await askPage(PAGE.catalog)).body.banners?.catalog_bottom || null
const activeSlot = slotByKey.get('catalog_bottom')
const html = activeBand ? ui.card(activeBand, activeSlot) : ''
check('сторінка має що малювати', Boolean(activeBand))
check('намальовано рівно одну картинку', (html.match(/<img/g) || []).length === 1)
check('картинка — з адреси, збереженої в банері', html.includes(`src="${activeBand?.imageUrl}"`))
check('намальовано рівно одне посилання перехода', (html.match(/<a /g) || []).length === 1 && html.includes(`href="${activeBand?.href}"`))
check('картинку не обрізано (немає object-cover)', !html.includes('object-cover'))
check('порожнє місце не малює ні рамки, ні заглушки', ui.card(null, activeSlot) === '')
check('банер, чий строк минув, не малюється навіть якщо його підсунути', ui.card({ ...activeBand, startsAt: iso(T0 - 2 * DAY), endsAt: iso(T0 - DAY) }, activeSlot) === '')

// ═══════════════════════════════════════════════════════════════════════════
// 9. Робоча база власника
// ═══════════════════════════════════════════════════════════════════════════

section('7. Робоча база власника')

check('db.json на диску не змінився ні на байт', readFileSync(at(DB), 'utf8') === DB_BYTES)
check('тестових банерів у власника не зʼявилося', !(readDb(DB)[BANNER_COLLECTION] || []).some((row) => String(row.id || '').startsWith('verify-74-')))
check('нових колекцій у базі не зʼявилося', Object.keys(readDb(DB)).join(',') === Object.keys(OWNER).join(','))
check('у робочій копії немає двох банерів з одним ідентифікатором', new Set((store.adBanners || []).map((row) => String(row.id))).size === (store.adBanners || []).length)
check('у робочій копії немає двох однакових записів історії', new Set((store.bannerHistory || []).map((line) => `${line.bannerId}|${line.action}|${line.at}`)).size === (store.bannerHistory || []).length)
check('кожна картинка видимих банерів існує на диску', ['verify-74-soon', 'verify-74-now', 'verify-74-over'].every((id) => imageIsStored(rowById(store, id).imageUrl)))
check('порядок колекцій у файлі не переписано', Object.keys(OWNER)[0] === Object.keys(readDb(DB))[0])

// ═══════════════════════════════════════════════════════════════════════════
// 10. Підсумок
// ═══════════════════════════════════════════════════════════════════════════

server.close()
await once(server, 'close')

section('Підсумок трьох сценаріїв')
const summary = [
  [
    '1. Майбутня дата початку',
    `${iso(soonStart)} → ${iso(soonEnd)}`,
    `до початку не показується; у момент початку активовано автоматикою; у момент закінчення знято`,
  ],
  [
    '2. Строк іде',
    `${rowById(store, 'verify-74-now').startsAt} → ${rowById(store, 'verify-74-now').endsAt}`,
    'показується у своєму місці своєї сторінки, один на місце, у своїх пікселях',
  ],
  [
    '3. Строк минув',
    `${rowById(store, 'verify-74-over').startsAt} → ${iso(overEnd)}`,
    `зник із сайту, стан «${bannerStatusLabel('expired')}», рядок, картинка, ціна й історія на місці`,
  ],
]
summary.forEach(([name, window, text]) => note(`${name} (${window}): ${text}`))
note(`перевірок виконано: ${checks}`)

console.log('')
console.log(
  failures === 0
    ? '✓ Три сценарії строків пройдено наскрізно: база → двигун → маршрут сторінки → панель, без адміністратора й без записів у робочу базу.'
    : `✗ Провалено перевірок: ${failures}`
)
process.exit(failures === 0 ? 0 : 1)
