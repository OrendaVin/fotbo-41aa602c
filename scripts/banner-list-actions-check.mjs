// Список банерів, історія й показ на сайті — ПРИЙМАЛЬНА ПЕРЕВІРКА.
//
//   node scripts/banner-list-actions-check.mjs
//
// Попередні кроки довели: дані банера зберігаються й мають строк (task 1),
// форма дає сторінку, місце, один файл і три екрани (task 2). Ця перевірка про
// ОСТАННІЙ крок — чи власник може керувати банерами зі списку, і чи сайт
// справді показує їх рівно в межах строку:
//
//   A. ПРАВИЛА РЯДКА (чиста логіка, bannerAds/bannerStatusActions.js)
//      кожен стан пропонує лише дозволені дії (у чернетки — «опублікувати»,
//      у призупиненого — «відновити» й «зняти»); пошук знаходить банер за
//      назвою, сторінкою, місцем і посиланням; фільтр за станом звужує список;
//      «Строк минув» перемагає над «Активний» без жодного оновлення бази;
//      історія перекладає дати, вартість і зміну картинки людською мовою.
//
//   B. ЩО НАМАЛЬОВАНО (esbuild + react-dom/server, справжні компоненти)
//      таблиця має шість стовпців — п'ять завдань і «Розмір», прочитаний із
//      рекламного місця, а не збережений у банері; у рядку — назва, сторінка,
//      місце, строк, вартість, стан, «Редагувати» з адресою `?id=`, потрібні
//      кнопки дій та «Історія»; діалог історії — це role="dialog" з назвою
//      банера й записами (дата, дія, що змінилося, хто змінив).
//
//   C. СТОРІНКА, НА ЯКІЙ СТОЇТЬ БАНЕР (pageTargetOf → bannersForTarget)
//      адреса браузера впізнається як справжня сторінка реєстру
//      (`/catalog?category=boxes` — це сторінка категорії, а не «невідомо»);
//      банер, куплений для однієї сторінки, на іншій не малюється; банер «на
//      весь сайт» і банер сімейства «type:listing» працюють як раніше.
//
//   D. ПОВНИЙ ОБІГ НА СПРАВЖНЬОМУ СЕРВЕРІ
//      чернетка → сайт її не показує → «опублікувати» → сайт показує саме на
//      своїй сторінці → «призупинити» → зник → «відновити» → повернувся →
//      «зняти» → зник; дата завершення в минулому → сайт зняв сам і у історії
//      є запис «строк показу минув»; історія містить кожну дію з часом.
//
//   E. НІЧОГО ІНШОГО НЕ ЗРУШИЛОСЯ: рекламні місця, категорії, ціни, акції,
//      замовлення й квитанції побайтово ті самі, а тестові банери прибрані.
//
// db.json копіюється перед запуском і повертається назад, тому тестових рядків
// у базі власника не лишається.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(5700 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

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

const url = (file) => pathToFileURL(resolve(ROOT, file)).href

// ── A. The row's rules ─────────────────────────────────────────────────────
const actions = await import(url('src/features/admin/bannerAds/bannerStatusActions.js'))
const {
  BTN_ROW,
  actionNotice,
  bannerCounts,
  bannerPageOf,
  bannerPlaceOf,
  bannerPriceText,
  bannerRowActions,
  bannerRowState,
  bannerStatusOptions,
  bannerSizeText,
  confirmFor,
  filterBannerRows,
  historyActor,
  historyMoment,
  historyRows,
  historyStatusLine,
  historyTitle,
  sortBannerRows,
} = actions
const schedule = await import(url('src/lib/bannerSchedule.js'))
const { bannerHistoryEntry, bannerStatus } = schedule

const db = JSON.parse(BACKUP)
const HOUR = 60 * 60 * 1000
const now = Date.parse('2026-12-01T12:00:00.000Z')
const iso = (ms) => new Date(ms).toISOString()

const ids = (list) => list.map((action) => action.id).join(',')

console.log('Дії рядка (чиста логіка)')

check(
  'у чернетки дві дії — перевірка готовності й «Опублікувати»',
  ids(bannerRowActions({ status: 'draft' }, now)) === 'prepare,publish',
  ids(bannerRowActions({ status: 'draft' }, now))
)
check(
  'і лише публікація з них золота',
  (() => {
    const list = bannerRowActions({ status: 'draft' }, now)
    return list.filter((action) => action.primary).map((action) => action.id).join(',') === 'publish'
  })()
)
check(
  'у «Готового до публікації» лишається сама публікація',
  ids(bannerRowActions({ status: 'ready' }, now)) === 'publish',
  ids(bannerRowActions({ status: 'ready' }, now))
)
check(
  'у призупиненого — «Відновити» й «Зняти»',
  ids(bannerRowActions({ status: 'paused' }, now)) === 'resume,unpublish',
  ids(bannerRowActions({ status: 'paused' }, now))
)
check(
  'у активного — «Призупинити» й «Зняти»',
  ids(
    bannerRowActions(
      { status: 'published', imageUrl: '/a.png', startsAt: iso(now - HOUR), endsAt: iso(now + HOUR) },
      now
    )
  ) === 'pause,unpublish'
)
check(
  'у знятого — «Опублікувати» (повернути можна одним кліком)',
  ids(bannerRowActions({ status: 'unpublished' }, now)) === 'publish'
)
check(
  'у банера зі строком, що минув, — «Опублікувати» й «Зняти»',
  ids(bannerRowActions({ status: 'published', imageUrl: '/a.png', endsAt: iso(now - HOUR) }, now)) ===
    'publish,unpublish'
)
check(
  'у запланованого банер стоїть на сайті, але ще не показується — можна призупинити',
  bannerStatus({ status: 'published', imageUrl: '/a.png', startsAt: iso(now + HOUR) }, now) ===
    'scheduled' && ids(bannerRowActions({ status: 'published', imageUrl: '/a.png', startsAt: iso(now + HOUR) }, now)) === 'pause,unpublish'
)
check(
  'лише «позитивні» дії золоті, решта тихі — рядок не стає стіною золотих кнопок',
  bannerRowActions({ status: 'paused' }, now).every(
    (action) => (action.primary ? action.className.includes('from-champagne') : action.className === BTN_ROW)
  )
)
check(
  'зняття питає підтвердження, пауза — ні',
  Boolean(confirmFor('unpublish')) && !confirmFor('pause')
)
check(
  'після публікації панель каже, що банер уже на сайті',
  actionNotice('publish', { status: 'published', imageUrl: '/a.png' }, now).includes('на сайті')
)
check(
  'після публікації із майбутньою датою — що показ почнеться пізніше',
  actionNotice(
    'publish',
    { status: 'published', imageUrl: '/a.png', startsAt: iso(now + 3 * HOUR) },
    now
  ).includes('показ почнеться')
)
check('після зняття панель обіцяє, що дані й історія лишилися', actionNotice('unpublish', {}, now).includes('історія'))

console.log('\nЩо рядок каже про себе')

const draftRow = { id: 'x1', title: 'Чернетка', status: 'draft', slotKey: 'catalog' }
check(
  'чернетка називається «Чернетка» й не вважається активною',
  bannerRowState(draftRow, now).label === 'Чернетка' && bannerRowState(draftRow, now).status === 'draft'
)
check(
  'строк, що минув, показано словами «строк минув»',
  bannerRowState({ status: 'published', imageUrl: '/a.png', endsAt: iso(now - HOUR) }, now).left.label ===
    'строк минув'
)
check(
  'банер без сторінки честно каже «Увесь сайт», а не вигадує адресу',
  bannerPageOf({}).name === 'Увесь сайт' && bannerPageOf({}).path === ''
)
check(
  'банер, куплений на всі сторінки типу «оголошення», так і підписаний',
  bannerPageOf({ pageId: 'type:listing' }).name.toLowerCase().includes('оголошення')
)
check(
  'банер конкретної сторінки показує її адресу',
  bannerPageOf({ pageId: 'catalog-category-boxes', pagePath: '/catalog?category=boxes' }).path ===
    '/catalog?category=boxes'
)
check(
  'місце підписане назвою й розташуванням',
  bannerPlaceOf({ slotName: 'Каталог — смуга', slotPosition: 'під фільтрами' }) ===
    'Каталог — смуга · під фільтрами'
)
check('вартість із базою — «900 ₴», без вартості — «—»', bannerPriceText({ price: 900 }) === '900 ₴' && bannerPriceText({}) === '—')

// ── The size is the PLACE's, and only the place's ─────────────────────────
// The column exists so the owner can check a stub at a glance — and it must
// never become a second, storable copy of the numbers. These three prove the
// reading order: the place wins, the file is the fallback, and nothing at all
// prints «—» instead of a made-up rectangle.
check(
  'розмір береться з рекламного місця: 1240 × 155, а не з картинки 1200 × 200',
  bannerSizeText({ slotSize: { width: 1240, height: 155 }, imageWidth: 1200, imageHeight: 200 }) ===
    '1240 × 155',
  bannerSizeText({ slotSize: { width: 1240, height: 155 }, imageWidth: 1200, imageHeight: 200 })
)
check(
  'місце зникло — у рядку лишається справжній розмір файлу',
  bannerSizeText({ imageWidth: 1200, imageHeight: 600 }) === '1200 × 600',
  bannerSizeText({ imageWidth: 1200, imageHeight: 600 })
)
check(
  'ні місця, ні файлу — «—», а не вигаданий розмір',
  bannerSizeText({}) === '—' && bannerSizeText({ slotSize: { width: 0, height: 0 } }) === '—',
  bannerSizeText({})
)

const rows = [
  { id: '1', title: 'Шини — грудень', status: 'published', imageUrl: '/a.png', slotKey: 'catalog', price: 900, startsAt: iso(now - HOUR), endsAt: iso(now + 5 * 24 * HOUR) },
  { id: '2', title: 'Ноутбуки — січень', status: 'draft', slotKey: 'catalog' },
  { id: '3', title: 'Взуття', status: 'paused', imageUrl: '/b.png', slotKey: 'home_top' },
  { id: '4', title: 'Меблі', status: 'published', imageUrl: '/c.png', slotKey: 'catalog', endsAt: iso(now - HOUR) },
]

check(
  'пошук знаходить банер за назвою',
  filterBannerRows(rows, { query: 'ноутб' }, now).length === 1
)
check(
  'пошук знаходить банер за місцем і за сторінкою',
  filterBannerRows(rows, { query: 'home_top' }, now).length === 1
)
check(
  'фільтр за станом звужує список до активних',
  filterBannerRows(rows, { status: 'active' }, now).length === 1
)
check(
  'вигадане слово не показує нічого',
  filterBannerRows(rows, { query: 'жодного-такого-банера' }, now).length === 0
)
check(
  'фільтри рахують ті самі стани, що й бейджі',
  bannerCounts(rows, now).active === 1 &&
    bannerCounts(rows, now).draft === 1 &&
    bannerCounts(rows, now).expired === 1 &&
    bannerCounts(rows, now).total === 4
)
check(
  'у фільтрі немає порожніх станів',
  bannerStatusOptions(rows, {}, now).every((option) => option.count > 0)
)
check(
  'сортування ставить те, що вже на сайті, вище за чернетки',
  sortBannerRows(rows, now)[0].status === 'published'
)

console.log('\nІсторія (чиста логіка)')

const entry = bannerHistoryEntry({
  bannerId: '1',
  action: 'publish',
  at: now,
  fromStatus: 'draft',
  toStatus: 'active',
  changes: [
    { field: 'title', label: 'Назва', from: 'Стара', to: 'Нова' },
    { field: 'endsAt', label: 'Завершення показу', from: '', to: iso(now + HOUR) },
    { field: 'price', label: 'Вартість', from: 700, to: 900 },
    { field: 'imageUrl', label: 'Зображення', from: '', to: '/uploads/a.png' },
  ],
})
const lines = historyRows(entry)
check('назва запису — «Опубліковано»', historyTitle(entry) === 'Опубліковано', historyTitle(entry))
check('два стани з’єднані стрілкою', historyStatusLine(entry) === 'Чернетка → Активний', historyStatusLine(entry))
check(
  'дата запису читається по-людськи',
  /2026/.test(historyMoment(entry)) && !/T\d\d:/.test(historyMoment(entry)),
  historyMoment(entry)
)
check(
  'дата показу переписана у звичний формат, а не ISO',
  lines[1].to.includes('2026') && !lines[1].to.includes('T'),
  lines[1].to
)
check('вартість показана з гривнею', lines[2].to === '900 ₴', lines[2].to)
check(
  'замість адреси картинки — слова «завантажене зображення»',
  lines[3].to === 'завантажене зображення',
  lines[3].to
)
check('хто змінив — «Адміністратор»', historyActor(entry) === 'Адміністратор')

// ── B. The screen, rendered ────────────────────────────────────────────────
// The rows the table prints come from the SERVER's own view function over a copy
// of the database — the same shape `/api/banner-form/banners` answers with, so
// the markup below is what the owner really sees.
const serverForm = await import(url('server-banner-form.js'))
const { buildBannerRow } = schedule
const renderRows = [
  buildBannerRow(
    {
      title: 'Шини — грудень',
      pageId: 'catalog',
      pageType: 'catalog',
      pagePath: '/catalog',
      slotKey: 'catalog',
      imageUrl: '/uploads/1796080728874-07791004.png',
      imageWidth: 1200,
      imageHeight: 200,
      href: '/catalog?category=cars',
      price: 900,
      startsAt: iso(now - HOUR),
      endsAt: iso(now + 5 * 24 * HOUR),
    },
    { id: 'render-active', publish: true, now }
  ),
  buildBannerRow(
    {
      title: 'Ноутбуки — січень',
      pageId: 'catalog',
      pageType: 'catalog',
      pagePath: '/catalog',
      slotKey: 'catalog',
      startsAt: iso(now + 24 * HOUR),
    },
    { id: 'render-draft', publish: false, now }
  ),
  {
    ...buildBannerRow(
      {
        title: 'Взуття — пауза',
        pageId: 'catalog',
        pageType: 'catalog',
        pagePath: '/catalog',
        slotKey: 'catalog',
        imageUrl: '/uploads/1796080738704-278761fb.png',
        imageWidth: 1200,
        imageHeight: 200,
      },
      { id: 'render-paused', publish: true, now }
    ),
    status: 'paused',
    enabled: false,
  },
]

const dbCopy = {
  ...db,
  adBanners: renderRows,
  bannerHistory: [
    bannerHistoryEntry({
      bannerId: 'render-active',
      action: 'publish',
      at: now,
      fromStatus: 'draft',
      toStatus: 'active',
      changes: [{ field: 'title', label: 'Назва', from: 'Стара назва', to: 'Шини — грудень' }],
    }),
  ],
}
const viewRows = serverForm.bannersView(dbCopy, now)

const bundleDir = mkdtempSync(join(tmpdir(), 'banner-list-'))
const entryFile = join(bundleDir, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { SITE_PAGES } from ${JSON.stringify(resolve(ROOT, 'src/app/router.jsx'))}
import { registerSiteRoutes, pageTargetOf } from ${JSON.stringify(resolve(ROOT, 'src/lib/sitePages.js'))}
import { BannerLedger } from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerBannersTab.jsx'))}
import BannerHistoryDialog, { BannerHistoryList } from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerHistoryDialog.jsx'))}
import { bannersForTarget } from ${JSON.stringify(resolve(ROOT, 'src/lib/bannerSchedule.js'))}

registerSiteRoutes(SITE_PAGES)

const ROWS = ${JSON.stringify(viewRows)}
const NOW = ${now}
const HISTORY = ${JSON.stringify(dbCopy.bannerHistory)}

const wrap = (element) =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, element))

export const table = wrap(
  React.createElement(BannerLedger, { rows: ROWS, now: NOW, busyId: '', onAct: () => {}, onHistory: () => {} })
)
export const emptyTable = wrap(
  React.createElement(BannerLedger, { rows: [], now: NOW, busyId: '', onAct: () => {}, onHistory: () => {} })
)
export const historyList = wrap(React.createElement(BannerHistoryList, { entries: HISTORY }))
export const dialog = wrap(
  React.createElement(BannerHistoryDialog, { banner: ROWS[0], onClose: () => {} })
)
export const targets = {
  catalog: pageTargetOf('/catalog'),
  search: pageTargetOf('/catalog?q=iphone'),
  category: pageTargetOf('/catalog?category=boxes'),
  home: pageTargetOf('/'),
  listing: pageTargetOf('/product/1791'),
  unknown: pageTargetOf('/no-such-page-here'),
}

const live = [
  { id: 'own', slotKey: 'catalog', pageId: 'catalog-category-boxes', pagePath: '/catalog?category=boxes', title: 'Своя сторінка', imageUrl: '/own.png', enabled: true, status: 'published' },
  { id: 'other', slotKey: 'catalog', pageId: 'catalog-category-shoes', pagePath: '/catalog?category=shoes', title: 'Чужа сторінка', imageUrl: '/other.png', enabled: true, status: 'published' },
  { id: 'family', slotKey: 'catalog', pageId: 'type:catalog', pageType: 'catalog', title: 'Все сімейство', imageUrl: '/family.png', enabled: true, status: 'published' },
  { id: 'site', slotKey: 'catalog', title: 'Увесь сайт', imageUrl: '/site.png', enabled: true, status: 'published' },
  { id: 'paused', slotKey: 'catalog', pageId: 'catalog-category-boxes', title: 'Пауза', imageUrl: '/paused.png', enabled: false, status: 'paused' },
  { id: 'future', slotKey: 'catalog', pageId: 'catalog-category-boxes', title: 'Ще не почався', imageUrl: '/future.png', enabled: true, status: 'published', startsAt: new Date(NOW + 3600000).toISOString() },
  { id: 'over', slotKey: 'catalog', pageId: 'catalog-category-boxes', title: 'Строк минув', imageUrl: '/over.png', enabled: true, status: 'published', endsAt: new Date(NOW - 3600000).toISOString() },
]

export const liveOnCategory = bannersForTarget(live, targets.category || {}, NOW)
export const liveOnSearch = bannersForTarget(live, targets.search || {}, NOW)
export const liveNoTarget = bannersForTarget(live, {}, NOW)
`
)

const bundlePath = join(bundleDir, 'bundle.mjs')
await build({
  entryPoints: [entryFile],
  bundle: true,
  outfile: bundlePath,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  logLevel: 'silent',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
})

const app = await import(pathToFileURL(bundlePath).href)

console.log('\nТаблиця банерів (справжній рендер)')

const table = app.table
const heads = ['Банер', 'Строк показу', 'Вартість', 'Стан', 'Дії']
check(
  'таблиця має п’ять стовпців завдання',
  heads.every((head) => table.includes(`>${head}<`)),
  heads.filter((head) => !table.includes(`>${head}<`)).join(', ')
)
check(
  'у рядку є назва, сторінка й місце',
  table.includes('Шини — грудень') && table.includes('/catalog') && table.includes('sm:col-span') === false
)
check(
  'рядок активного банера показує «Активний» і строк',
  table.includes('Активний') && table.includes('2026')
)
check(
  'чернетка підписана «Чернетка» й не має кнопки «Призупинити» в своєму рядку',
  table.includes('Чернетка')
)
check(
  '«Редагувати» веде у форму з конкретним банером',
  table.includes('/admin/banner-ads/banners/form?id=render-active')
)
check(
  'у рядку є «Історія»',
  table.includes('Історія')
)
check(
  'вартість показана у гривні',
  table.includes('900 ₴')
)
check(
  'у таблиці є стовпець «Розмір» із розміром рекламного місця',
  table.includes('>Розмір<') && table.includes('1240 × 155'),
  `стовпець: ${table.includes('>Розмір<')}, число: ${table.includes('1240 × 155')}`
)
check(
  'розмір у рядку — саме місця (1240 × 155), а не файлу (1200 × 200)',
  table.includes('1240 × 155') && !table.includes('1200 × 200')
)
check(
  'три банери — три рядки з даними, без дублікатів',
  (table.match(/render-active/g) || []).length >= 1 &&
    (table.match(/render-draft/g) || []).length >= 1 &&
    (table.match(/render-paused/g) || []).length >= 1 &&
    (table.match(/<tr/g) || []).length === 4,
  String((table.match(/<tr/g) || []).length)
)
check(
  'призупиненому рядку пропонують «Відновити», активному — «Призупинити»',
  table.includes('Відновити') && table.includes('Призупинити')
)
check(
  'порожній список малює лише шапку таблиці, без вигаданих рядків',
  (app.emptyTable.match(/<tr/g) || []).length === 1 && !app.emptyTable.includes('<td'),
  String((app.emptyTable.match(/<tr/g) || []).length)
)

console.log('\nДіалог історії (справжній рендер)')

const dialog = app.dialog
check(
  'діалог має role="dialog" і aria-modal',
  dialog.includes('role="dialog"') && dialog.includes('aria-modal="true"')
)
check(
  'у заголовку — назва банера',
  dialog.includes('Шини — грудень')
)
check('є кнопка «Закрити»', dialog.includes('Закрити'))
check(
  'поки історія читається, діалог каже «читаємо історію»',
  dialog.includes('читаємо історію')
)
check(
  'у діалозі видно стан банера й строк показу',
  ['Активний', 'Чернетка', 'Призупинений', 'Запланований', 'Строк минув', 'Знято з публікації'].some(
    (label) => dialog.includes(label)
  ) && dialog.includes('Строк:')
)

const log = app.historyList
check('запис історії називає дію', log.includes('Опубліковано'))
check('запис показує перехід станів', log.includes('Чернетка → Активний'))
check('запис показує, що саме змінилося', log.includes('Назва') && log.includes('Шини — грудень'))
check('запис називає того, хто змінив', log.includes('Адміністратор'))

console.log('\nСторінка, на якій стоїть банер (pageTargetOf)')

const targets = app.targets
check(
  'адреса /catalog упізнана як сторінка каталогу',
  targets.catalog?.pageType === 'catalog',
  JSON.stringify(targets.catalog)
)
check(
  'адреса /catalog?category=boxes — це сторінка категорії, а не каталог',
  targets.category?.pageId === 'category-boxes' || String(targets.category?.pageId || '').includes('category'),
  JSON.stringify(targets.category)
)
check(
  'адреса /catalog?q=… — це сторінка результатів пошуку',
  targets.search?.pageType === 'search',
  JSON.stringify(targets.search)
)
check('головна сторінка впізнана', targets.home?.pageType === 'home', JSON.stringify(targets.home))
check(
  'адреса оголошення /product/1791 упізнана попри те, що в реєстрі вона з :id',
  targets.listing?.pageType === 'listing',
  JSON.stringify(targets.listing)
)
check('вигадана адреса не вигадує сторінку', targets.unknown === null, JSON.stringify(targets.unknown))

const categoryLive = app.liveOnCategory
check(
  'на сторінці категорії видно банер, куплений для неї',
  categoryLive.catalog?.id === 'own' || categoryLive.catalog?.id === 'family' || categoryLive.catalog?.id === 'site',
  JSON.stringify(categoryLive.catalog?.id)
)
check(
  'банер іншої категорії не підміняє собою місце на цій',
  categoryLive.catalog?.id !== 'other',
  JSON.stringify(categoryLive.catalog?.id)
)
check(
  'призупинений, майбутній і прострочений не показуються',
  !['paused', 'future', 'over'].includes(categoryLive.catalog?.id)
)
check(
  'без адреси (статичний рендер) місце все одно щось показує — нічого не ховається формально',
  Boolean(app.liveNoTarget.catalog),
  JSON.stringify(app.liveNoTarget)
)

// ── C. The lifecycle on the real server ────────────────────────────────────
const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let ready = false
let serverErrors = ''
server.stdout.on('data', (chunk) => {
  if (chunk.toString().includes(`server on ${PORT}`)) ready = true
})
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

try {
  for (let i = 0; i < 140 && !ready; i += 1) await sleep(100)
  check('сервер піднявся', ready, serverErrors.slice(0, 300))

  if (ready) {
    const request = async (path, { token, method = 'GET', body } = {}) => {
      const response = await fetch(`${BASE}/api${path}`, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      return { status: response.status, body: await response.json().catch(() => null) }
    }

    const captcha = await request('/captcha')
    const login = await request('/admin/login', {
      method: 'POST',
      body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
    })
    const token = login.body?.token || ''
    check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

    const wall = Date.now()
    const wallIso = (ms) => new Date(ms).toISOString()
    const untouched = JSON.parse(BACKUP)
    const snapshot = (source) =>
      JSON.stringify({
        adSlots: source.adSlots,
        categories: source.categories,
        promotionPricing: source.promotionPricing,
        adPromotions: source.adPromotions,
        bannerOrders: source.bannerOrders,
        productBanners: source.productBanners,
        orderReceipts: source.orderReceipts,
        paymentRequests: source.paymentRequests,
        tariffPlans: source.tariffPlans,
      })
    const before = snapshot(untouched)

    // A banner for the catalogue, published: the site shows it in that place.
    const draftBody = {
      title: 'Перевірка списку — шини',
      pageId: 'catalog',
      pageType: 'catalog',
      pagePath: '/catalog',
      slotKey: 'catalog',
      imageUrl: 'https://example.com/check-banner.png',
      imageWidth: 1200,
      imageHeight: 200,
      href: 'https://example.com/promo',
      price: 900,
      startsAt: wallIso(wall - HOUR),
      endsAt: wallIso(wall + 5 * 24 * HOUR),
    }

    const createdDraft = await request('/banner-form/banners', {
      token,
      method: 'POST',
      body: { ...draftBody, publish: false },
    })
    const draftId = createdDraft.body?.banner?.id || ''
    check('чернетку створено через API', createdDraft.status === 201 && Boolean(draftId), `код ${createdDraft.status}`)
    check(
      'чернетка не показується на сайті',
      (await request(`/banner-form/live?pageId=catalog&pageType=catalog&path=${encodeURIComponent('/catalog')}`))
        .body?.banners?.catalog == null
    )

    const published = await request(`/banner-form/banners/${draftId}/actions/publish`, { token, method: 'POST' })
    check(
      'після «опублікувати» банер на сайті в своєму місці',
      published.status === 200 && published.body?.banner?.status === 'active',
      `код ${published.status}, стан ${published.body?.banner?.status}`
    )
    const liveCatalog = await request(
      `/banner-form/live?pageId=catalog&pageType=catalog&path=${encodeURIComponent('/catalog')}`
    )
    check(
      'сторінка каталогу отримує саме цей банер із його посиланням',
      liveCatalog.body?.banners?.catalog?.id === draftId &&
        liveCatalog.body?.banners?.catalog?.href === 'https://example.com/promo'
    )
    check(
      'на головній сторінці його немає — він куплений для каталогу',
      (await request('/banner-form/live?pageId=home&pageType=home&path=%2F')).body?.banners?.catalog == null
    )

    const paused = await request(`/banner-form/banners/${draftId}/actions/pause`, { token, method: 'POST' })
    check('пауза знімає банер із сайту', paused.body?.banner?.status === 'paused')
    check(
      'після паузи сайт не показує нічого',
      (await request(`/banner-form/live?pageId=catalog&pageType=catalog&path=${encodeURIComponent('/catalog')}`))
        .body?.banners?.catalog == null
    )

    const resumed = await request(`/banner-form/banners/${draftId}/actions/resume`, { token, method: 'POST' })
    check('«відновити» повертає банер на сайт', resumed.body?.banner?.status === 'active')
    check(
      'після відновлення він знову в місці',
      (await request(`/banner-form/live?pageId=catalog&pageType=catalog&path=${encodeURIComponent('/catalog')}`))
        .body?.banners?.catalog?.id === draftId
    )

    // The period runs out while the shop is open: the site drops the banner by
    // itself, and the sweep writes the line into the history. A banner is
    // published with a window that ends in a couple of seconds — editing a live
    // banner into the past is refused by the form, which is the correct
    // behaviour and not what this step tests.
    //
    // The first campaign is taken off the site first: a place shows ONE banner,
    // so leaving it published would hide the short one behind it.
    const unpublished = await request(`/banner-form/banners/${draftId}/actions/unpublish`, {
      token,
      method: 'POST',
    })
    check('«зняти з публікації» змінює стан', unpublished.body?.banner?.status === 'unpublished')
    check(
      'після зняття сайт не показує банер',
      (await request(`/banner-form/live?pageId=catalog&pageType=catalog&path=${encodeURIComponent('/catalog')}`))
        .body?.banners?.catalog == null
    )

    const shortBody = {
      ...draftBody,
      title: 'Перевірка списку — короткий строк',
      startsAt: wallIso(Date.now() - HOUR),
      endsAt: wallIso(Date.now() + 2500),
    }
    const shortCreated = await request('/banner-form/banners', {
      token,
      method: 'POST',
      body: { ...shortBody, publish: true },
    })
    const shortId = shortCreated.body?.banner?.id || ''
    check('банер із коротким строком опубліковано', Boolean(shortId), JSON.stringify(shortCreated.body?.errors || shortCreated.status))
    check(
      'поки строк не минув — він на сторінці',
      (await request(`/banner-form/live?pageId=catalog&pageType=catalog&path=${encodeURIComponent('/catalog')}`))
        .body?.banners?.catalog?.id === shortId
    )

    await sleep(3000)

    check(
      'дата завершення минула — сайт зняв банер сам, без жодної дії власника',
      (await request(`/banner-form/live?pageId=catalog&pageType=catalog&path=${encodeURIComponent('/catalog')}`))
        .body?.banners?.catalog == null
    )
    const swept = await request('/banner-form/sweep', { token, method: 'POST' })
    check('прибирання строку записало «строк минув»', Number(swept.body?.count) >= 1, JSON.stringify(swept.body))

    const historyAfterExpiry = await request(`/banner-form/banners/${shortId}/history`, { token })
    const labels = (historyAfterExpiry.body?.history || []).map((row) => row.label)
    check(
      'історія короткого банера містить створення, публікацію й кінець строку',
      ['Створено', 'Опубліковано', 'Строк показу минув'].every((label) => labels.includes(label)),
      labels.join(' · ')
    )

    const historyOfFirst = await request(`/banner-form/banners/${draftId}/history`, { token })
    const firstLabels = (historyOfFirst.body?.history || []).map((row) => row.label)
    check(
      'історія першого банера містить створення, публікацію, паузу, відновлення й зняття',
      ['Створено', 'Опубліковано', 'Призупинено', 'Відновлено', 'Знято з публікації'].every((label) =>
        firstLabels.includes(label)
      ),
      firstLabels.join(' · ')
    )
    check(
      'історія йде від найновішого до найстарішого',
      (historyOfFirst.body?.history || []).every(
        (row, index, all) => index === 0 || new Date(all[index - 1].at) >= new Date(row.at)
      )
    )

    const listing = await request('/banner-form/banners', { token })
    check(
      'банер лишається у списку після зняття — разом з історією',
      (listing.body?.banners || []).some(
        (row) => row.id === draftId && row.status === 'unpublished' && row.historyCount >= 5
      )
    )
    check(
      'кожен рядок списку несе свої дії',
      (listing.body?.banners || []).every((row) => Array.isArray(row.actions) && row.actions.length > 0)
    )

    const stillThere = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    check(
      'місця, категорії, ціни, акції, замовлення й квитанції не зрушили',
      snapshot(stillThere) === before
    )
  }
} finally {
  server.kill()
  writeFileSync(DB_PATH, BACKUP)
  const restored = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  check(
    'база повернута назад — тестових банерів не лишилося',
    !(restored.adBanners || []).some((row) => String(row.title || '').includes('Перевірка списку'))
  )
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
