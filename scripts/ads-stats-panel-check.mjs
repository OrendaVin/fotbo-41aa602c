// РЕКЛАМА › Статистика реклами — ПРИЙМАЛЬНА ПЕРЕВІРКА ЕКРАНА ТА ЙОГО ПІДКЛЮЧЕННЯ.
//
//   node scripts/ads-stats-panel-check.mjs
//
// Попередній крок зробив самі числа (server-ads-stats.js + src/lib/adStats.js).
// Цей скрипт перевіряє ОБІЦЯНКИ, які екран дає власнику:
//
//   1. підрозділ «Статистика реклами» є в ОДНОМУ списку розділу (adsNav.js) і
//      позначений робочим — отже його бачить і бічне меню, і рейка вкладок, і
//      огляд розділу, без окремого другого списку;
//   2. його адреса — /admin/ads/stats, верхня смуга називає екран «Реклама ·
//      Статистика реклами», маршрут панелі його відкриває;
//   3. сторінка розділу справді малює статистику на цій вкладці — а не заглушку
//      «Розділ у розробці»;
//   4. на екрані є період (шість готових проміжків і власний діапазон дат тими
//      самими київськими днями, що й оплати) і пʼять показників власника:
//      дохід, оплачені замовлення, активні розміщення, очікування оплати й
//      завершені розміщення;
//   5. числа НА ЕКРАНІ — це числа з відповіді сервера: дохід = 922 ₴, 5
//      оплачених, 4 активні, 1 очікує, 1 завершене — рівно те, що складають
//      реальні рядки замовлень (перевіряється на відповіді adStatsPayload, а не
//      на вигаданих числах у компоненті);
//   6. розкладка за послугами показує ВСІ ШІСТЬ послуг окремо, з підсумковим
//      рядком «Разом», а знижки й використання акцій названі і в підсумку, і по
//      кожній послузі, і окремим списком кампаній;
//   7. покази й переходи НЕ вигадані: без лічильника екран каже, чому їх немає,
//      і не малює жодного «CTR»; щойно зʼявляються реальні події — показує їх;
//   8. порожній період не показує нулі над порожньою таблицею: він називає те,
//      що є за весь час, і пропонує цей період; коли реклами не купували взагалі
//      — так і каже;
//   9. екран лише читає: у компоненті немає жодного запису (create/update/
//      patch/remove/POST), а клієнт ходить одним GET на свій маршрут;
//  10. телефон: та сама розкладка стає картками (`lg:hidden`), настільна
//      таблиця живе в ScrollTable (скрол усередині картки), і ніщо не має
//      фіксованої ширини, яка тягне сторінку вбік.
//
// Нічого не пише: db.json не чіпається, мережа не потрібна — усередині лише
// читання файлів, модель навігації та рендер компонентів у рядок.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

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

const read = (path) => readFileSync(path, 'utf8')
const count = (haystack, needle) => haystack.split(needle).length - 1

// ---------------------------------------------------------------------------
// 1. Модель розділу — один список для меню, рейки й огляду
// ---------------------------------------------------------------------------
console.log('\nМодель розділу РЕКЛАМА:')

const nav = await import(pathToFileURL(resolve('src/features/admin/adsNav.js')).href)
const { ADS_SUBSECTIONS, adsPath, findAdsSub, adsScreenTitle, ADS_READY_COUNT } = nav

const stats = findAdsSub('stats')
check('підрозділ «Статистика реклами» є в списку', Boolean(stats))
check('його назва — «Статистика реклами»', stats?.label === 'Статистика реклами', stats?.label)
check('він позначений робочим', stats?.ready === true)
check('його адреса — /admin/ads/stats', adsPath('stats') === '/admin/ads/stats', adsPath('stats'))
check(
  'верхня смуга називає екран «Реклама · Статистика реклами»',
  adsScreenTitle('/admin/ads/stats') === 'Реклама · Статистика реклами',
  adsScreenTitle('/admin/ads/stats'),
)

const readyIds = ADS_SUBSECTIONS.filter((sub) => sub.ready).map((sub) => sub.id).sort()
const expectedReady = ['orders', 'payments', 'prices', 'promotions', 'stats', 'top-banner']
check(
  'робочі підрозділи — саме ті, що мають екран',
  readyIds.join(',') === expectedReady.join(','),
  readyIds.join(','),
)
check(
  'лічильник робочих збігається зі списком',
  ADS_READY_COUNT === expectedReady.length,
  String(ADS_READY_COUNT),
)

// ---------------------------------------------------------------------------
// 2. Підключення в коді: сторінка розділу й маршрут
// ---------------------------------------------------------------------------
console.log('\nПідключення в коді:')

const sectionSource = read('src/features/admin/AdsSectionPage.jsx')
const appSource = read('src/features/admin/AdminApp.jsx')
const panelSource = read('src/features/admin/AdsStatsPanel.jsx')
const serviceSource = read('src/services/adStatsApi.js')

check(
  'сторінка розділу імпортує панель статистики',
  /import AdsStatsPanel from '\.\/AdsStatsPanel\.jsx'/.test(sectionSource),
)
check(
  'сторінка малює панель саме для підрозділу stats',
  /sub\.id === 'stats'\s*\?[\s\S]{0,700}<AdsStatsPanel \/>/.test(sectionSource),
)
check(
  'маршрут панелі відкриває вкладку розділу',
  /<Route path="ads" element=\{<AdsSectionPage \/>\} \/>/.test(appSource) &&
    /<Route path="ads\/:tab" element=\{<AdsSectionPage \/>\} \/>/.test(appSource),
)

// ---------------------------------------------------------------------------
// 3. Екран лише читає — жодного запису ні в компоненті, ні в клієнті
// ---------------------------------------------------------------------------
console.log('\nЕкран лише читає:')

check(
  'компонент не викликає жодного запису',
  !/\b(create|update|patch|remove)\s*\(/.test(panelSource) && !/method:\s*'POST'/.test(panelSource),
)
check('клієнт ходить одним GET на свій маршрут', /\/admin\/ads-stats/.test(serviceSource) && !/POST|PUT|PATCH|DELETE/.test(serviceSource))
check(
  'клієнт надсилає період і власний діапазон',
  /search\.set\('period'/.test(serviceSource) && /'from', 'to'/.test(serviceSource),
)
check(
  'екран не рахує гроші сам — числа приходить від сервера',
  /getAdStats/.test(panelSource) && !/reduce\(/.test(panelSource),
)

// ---------------------------------------------------------------------------
// 4. Рендер: огляд розділу, екран статистики й три стани періоду
// ---------------------------------------------------------------------------
const entry = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import AdsSectionPage from '${process.cwd()}/src/features/admin/AdsSectionPage.jsx'
import AdsStatsPanel from '${process.cwd()}/src/features/admin/AdsStatsPanel.jsx'
import { adStatsPayload } from '${process.cwd()}/src/lib/adStats.js'

const now = Date.now()
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const iso = (value) => new Date(value).toISOString()
const UID = '0e5da029-8b8c-473f-b47d-570a6c330e1c'

// Реальні рядки, записані так, як їх пише сайт: оплачений Тов-баннер зі знижкою
// й акцією, неоплачене замовлення, три оплачені розміщення на баланс (VIP, ТОП,
// виділення) і одне підняття, чий строк уже минув.
const bannerOrders = [
  {
    id: 'fx-pb',
    orderNumber: 'TBN-FX-1',
    customerName: 'Олена Ковальчук',
    phone: '+380 67 000 11 22',
    email: 'olena@example.com',
    termDays: 7,
    basePrice: 700,
    discountAmount: 100,
    totalPrice: 600,
    promotionId: 'fx-promo',
    promotionTitle: 'Тов-баннер · осінь',
    desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
    targetUrl: 'https://example.com',
    status: 'active',
    paymentMethod: 'card',
    createdAt: iso(now - 2 * HOUR),
    paidAt: iso(now - HOUR),
    startsAt: iso(now - HOUR),
    endsAt: iso(now + 6 * DAY),
    history: [],
  },
  {
    id: 'fx-pb-unpaid',
    orderNumber: 'TBN-FX-2',
    customerName: 'Ігор Лисенко',
    phone: '+380 67 000 33 44',
    email: 'igor@example.com',
    termDays: 3,
    basePrice: 210,
    discountAmount: 0,
    totalPrice: 210,
    desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
    targetUrl: 'https://example.com/2',
    status: 'pending_payment',
    createdAt: iso(now - 3 * HOUR),
    history: [],
  },
]

const placement = (id, tier, listingId, listingName, collection, days, price, offset, endOffset) => ({
  id,
  userId: UID,
  listingId,
  listingName,
  collection,
  tier,
  placement: tier,
  days,
  price,
  paidFrom: 'wallet',
  paymentMethod: 'balance',
  paymentStatus: 'paid',
  status: endOffset < 0 ? 'expired' : 'active',
  startAt: iso(now + offset),
  endAt: iso(now + endOffset),
  createdAt: iso(now + offset),
})

const promotions = [
  placement('fx-vip', 'vip', 'l1', 'iPhone 15 Pro Max', 'pallets', 7, 149, -2 * HOUR, 2 * DAY),
  placement('fx-top', 'top', 'l2', 'Палета техніки', 'pallets', 7, 99, -3 * HOUR, 3 * DAY),
  placement('fx-bump', 'bump', 'l3', 'Бокс навушників', 'boxes', 1, 25, -5 * DAY, -4 * DAY),
  placement('fx-hl', 'highlight', 'l4', 'Кросівки Nike', 'shoes', 7, 49, -4 * HOUR, 6 * DAY),
]

const db = { bannerOrders, promotions, adBannerEvents: [] }

// Варіант «період порожній»: ті самі замовлення, але всі — десять днів тому.
const oldDb = {
  bannerOrders: bannerOrders.map((order) =>
    order.status === 'pending_payment'
      ? { ...order, createdAt: iso(now - 10 * DAY) }
      : {
          ...order,
          createdAt: iso(now - 10 * DAY),
          paidAt: iso(now - 10 * DAY),
          startsAt: iso(now - 10 * DAY),
          endsAt: iso(now - 3 * DAY),
        },
  ),
  promotions: promotions.map((row) => ({
    ...row,
    createdAt: iso(now - 10 * DAY),
    startAt: iso(now - 10 * DAY),
    endAt: iso(now - 3 * DAY),
    status: 'expired',
  })),
  adBannerEvents: [],
}

// Варіант «лічильник зʼявився»: три покази й один перехід.
const trackedDb = {
  ...db,
  adBannerEvents: [
    { id: 'e1', type: 'impression', bannerId: 'fx-pb', at: iso(now - HOUR) },
    { id: 'e2', type: 'impression', bannerId: 'fx-pb', at: iso(now - HOUR / 2) },
    { id: 'e3', type: 'impression', bannerId: 'fx-pb', at: iso(now - HOUR / 3) },
    { id: 'e4', type: 'click', bannerId: 'fx-pb', at: iso(now - HOUR / 4) },
  ],
}

const panel = (payload) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(AdsStatsPanel, { initialData: payload }),
    ),
  )

const section = (path, route) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [path] },
      React.createElement(
        Routes,
        null,
        React.createElement(Route, { path: route, element: React.createElement(AdsSectionPage) }),
      ),
    ),
  )

export const out = {
  month: adStatsPayload(db, { period: '30d' }),
  today: adStatsPayload(db, { period: 'today' }),
  emptyPeriod: adStatsPayload(oldDb, { period: 'today' }),
  noOrders: adStatsPayload({ adBannerEvents: [] }, { period: '30d' }),
  custom: adStatsPayload(db, { period: 'custom', from: '2026-01-01', to: '2026-12-31' }),
  tracked: adStatsPayload(trackedDb, { period: '30d' }),
  landing: section('/admin/ads', '/admin/ads'),
  statsScreen: section('/admin/ads/stats', '/admin/ads/:tab'),
  panelMonth: panel(adStatsPayload(db, { period: '30d' })),
  panelToday: panel(adStatsPayload(db, { period: 'today' })),
  panelEmpty: panel(adStatsPayload(oldDb, { period: 'today' })),
  panelNoOrders: panel(adStatsPayload({ adBannerEvents: [] }, { period: '30d' })),
  panelCustom: panel(adStatsPayload(db, { period: 'custom', from: '2026-01-01', to: '2026-12-31' })),
  panelTracked: panel(adStatsPayload(trackedDb, { period: '30d' })),
}
`

const dir = mkdtempSync(join(tmpdir(), 'ads-stats-panel-'))
const entryFile = join(dir, 'entry.jsx')
writeFileSync(entryFile, entry)

const outFile = join(dir, 'bundle.mjs')
await build({
  entryPoints: [entryFile],
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  outfile: outFile,
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  logLevel: 'silent',
})

// react-router попереджає на кожен <Link> у серверному рендері — це очікувано
// для цієї перевірки, бо вона дивиться лише на розмітку. Справжні помилки
// друкуються, як завжди.
const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect does nothing on the server')) return
  realError(...args)
}

const { out } = await import(pathToFileURL(outFile).href)

console.error = realError

console.log('\nОглядовий екран розділу (/admin/ads):')
check(
  `огляд показує «${ADS_READY_COUNT} з ${ADS_SUBSECTIONS.length} працює»`,
  out.landing.includes(`${ADS_READY_COUNT} з ${ADS_SUBSECTIONS.length} працює`),
)
check('огляд називає «Статистика реклами»', out.landing.includes('Статистика реклами'))
check(
  'неробочих підрозділів рівно шість',
  count(out.landing, 'у розробці') === ADS_SUBSECTIONS.length - ADS_READY_COUNT,
  String(count(out.landing, 'у розробці')),
)

console.log('\nЕкран РЕКЛАМА › Статистика реклами (/admin/ads/stats):')
check('адреса відкриває саме цей підрозділ', out.statsScreen.includes('Статистика реклами'))
check('заглушки «Розділ у розробці» немає', !out.statsScreen.includes('Розділ у розробці'))
check('рейка підрозділів позначає активну вкладку', count(out.statsScreen, 'aria-current="page"') === 1)

console.log('\nПеріод:')
check('є смуга періоду', out.panelMonth.includes('Період'))
check(
  'готові проміжки на місці — від «Сьогодні» до «Цей рік»',
  ['Сьогодні', '7 днів', '30 днів', 'Цей місяць', 'Цей рік', 'За весь час', 'Свій період'].every(
    (label) => out.panelMonth.includes(label),
  ),
)
check(
  'проміжок названо днями за київським часом',
  out.panelMonth.includes('київським часом') && out.panelMonth.includes('Europe/Kyiv'),
)
check(
  'свій період показує два поля дат',
  count(out.panelCustom, 'type="date"') === 2,
  String(count(out.panelCustom, 'type="date"')),
)
check('у звичайному проміжку полів дат немає', !out.panelMonth.includes('type="date"'))
check(
  'поточний проміжок позначений натиснутим',
  /aria-pressed="true"[^>]*>\s*30 днів/.test(out.panelMonth),
)
check('є кнопка «Оновити» — вона перечитує той самий період', out.panelMonth.includes('Оновити'))

console.log('\nПʼять показників власника:')
const month = out.month
check('дохід від реклами', out.panelMonth.includes('Дохід від реклами'))
check('оплачені замовлення', out.panelMonth.includes('Оплачені замовлення'))
check('активні розміщення', out.panelMonth.includes('Активні розміщення'))
check('очікують оплати', out.panelMonth.includes('Очікують оплати'))
check('завершені розміщення', out.panelMonth.includes('Завершені розміщення'))
check(
  'дохід на екрані — це дохід із відповіді сервера',
  month.summary.revenueLabel === '922 ₴' && out.panelMonth.includes('922 ₴'),
  `${month.summary.revenueLabel} · ${out.panelMonth.includes('922 ₴')}`,
)
check(
  'оплачених пʼять, активних чотири, одне очікує, одне завершене',
  month.summary.paidOrders === 5 &&
    month.summary.activePlacements === 4 &&
    month.summary.pendingOrders === 1 &&
    month.summary.finishedPlacements === 1,
  JSON.stringify({
    paid: month.summary.paidOrders,
    active: month.summary.activePlacements,
    pending: month.summary.pendingOrders,
    finished: month.summary.finishedPlacements,
  }),
)
check(
  'неоплачене не потрапило в дохід',
  month.summary.revenue === 600 + 149 + 99 + 25 + 49,
  String(month.summary.revenue),
)
check(
  'рядок «зараз на сайті» названий окремо від періоду',
  month.live.activePlacements === 4 && out.panelMonth.includes('Зараз на сайті'),
)

console.log('\nЗнижки та акції:')
check('сума знижок названа', out.panelMonth.includes('Знижки надано') && out.panelMonth.includes('100 ₴'))
check('використання акцій назване', /Акцій використано/.test(out.panelMonth))
check('кампанія названа так, як її записало замовлення', out.panelMonth.includes('Тов-баннер · осінь'))
check(
  'економія покупця видна біля акції',
  month.promotions[0]?.discountTotalLabel === '100 ₴' && month.promotions[0]?.uses === 1,
)
check(
  'поряд із акцією видно і продажі, і суму доходу з неї',
  month.promotions[0]?.revenueLabel === '600 ₴' && out.panelMonth.includes('600 ₴'),
)

console.log('\nРозкладка за послугами:')
check(
  'усі шість послуг у відповіді',
  month.perService.length === 6 && new Set(month.perService.map((row) => row.key)).size === 6,
)
check(
  'усі шість послуг видно на екрані',
  ['VIP', 'ТОП', 'Підняття', 'Виділення', 'Банери', 'Тов-баннер'].every((label) =>
    out.panelMonth.includes(label),
  ),
)
check('є підсумковий рядок «Разом»', out.panelMonth.includes('Разом'))
check(
  'кожна послуга рахується окремо',
  month.perService.find((row) => row.key === 'vip')?.revenue === 149 &&
    month.perService.find((row) => row.key === 'top')?.revenue === 99 &&
    month.perService.find((row) => row.key === 'product_banner')?.discountTotal === 100,
)
check(
  'сума рядків збігається з підсумком',
  month.integrity.balanced === true && month.integrity.assignedToServices === month.integrity.periodOrders,
)
check(
  'послуга без замовлень теж стоїть у списку, з нулями',
  month.perService.some((row) => row.orders === 0) && out.panelMonth.includes('Банери на сайті'),
)

console.log('\nПокази й переходи:')
check('без лічильника екран каже, чому цифр немає', out.panelMonth.includes('лічильника'))
check('жодного «CTR» без реального обліку', !out.panelMonth.includes('CTR'))
check(
  'відповідь сервера це підтверджує',
  out.month.impressions.tracked === false && out.month.impressions.impressions === 0,
)
check(
  'з реальними подіями покази рахуються',
  out.tracked.impressions.tracked === true &&
    out.tracked.impressions.impressions === 3 &&
    out.tracked.impressions.clicks === 1,
  JSON.stringify(out.tracked.impressions),
)
check(
  'і тоді екран показує покази, переходи й CTR',
  out.panelTracked.includes('Показів') && out.panelTracked.includes('Переходів') && out.panelTracked.includes('CTR'),
)

console.log('\nПорожній період і порожня база:')
check(
  'період без замовлень позначений як порожній',
  out.emptyPeriod.empty === true && out.emptyPeriod.hasOrders === true,
)
check(
  'екран каже «за обраний період замовлень немає»',
  out.panelEmpty.includes('За обраний період замовлень немає'),
)
check(
  'і показує числа ЗА ВЕСЬ ЧАС, а не нулі',
  out.emptyPeriod.live.revenueLabel === '922 ₴' &&
    out.panelEmpty.includes('Дохід за весь час') &&
    out.panelEmpty.includes('922 ₴'),
  out.emptyPeriod.live.revenueLabel,
)
check('порожній період не малює таблицю послуг', !out.panelEmpty.includes('За послугами'))
check(
  'коли реклами не купували — так і сказано',
  out.noOrders.hasOrders === false && out.panelNoOrders.includes('Рекламних замовлень ще немає'),
)

console.log('\nЧисла збігаються між періодами:')
check(
  '«сьогодні» бачить свіжі замовлення',
  out.today.summary.orders === 5,
  String(out.today.summary.orders),
)
check(
  'період відсікає старе: «сьогодні» не бачить підняття пʼятиденної давнини',
  out.today.summary.revenue === month.summary.revenue - 25 &&
    out.today.summary.finishedPlacements === 0,
  `${out.today.summary.revenue} vs ${month.summary.revenue}`,
)
check(
  'власний діапазон дат працює',
  out.custom.period.preset === 'custom' &&
    out.custom.period.fromLabel === '01.01.2026' &&
    out.custom.period.toLabel === '31.12.2026',
  JSON.stringify(out.custom.period),
)

console.log('\nРозкладки й телефон:')
check('настільна таблиця існує', out.panelMonth.includes('hidden lg:block'))
check('телефонні картки існують', out.panelMonth.includes('lg:hidden'))
check(
  'послуга названа в обох розкладках однаково',
  count(out.panelMonth, 'Тов-баннер') >= 2,
  String(count(out.panelMonth, 'Тов-баннер')),
)
check(
  'широка таблиця скролиться всередині картки',
  /import ScrollTable/.test(panelSource) && /table-scroll/.test(read('src/components/ui/ScrollTable.jsx')),
)
check('жодного елемента з фіксованою шириною сторінки', !/w-\[\d{3,}px\]/.test(panelSource))
check('кожна плитка вміє стискатися (min-w-0)', (count(panelSource, 'min-w-0') || 0) >= 10, String(count(panelSource, 'min-w-0')))

const failed = failures
console.log('')
if (failed) {
  console.log(`✗ Перевірка не пройдена: ${failed} помилок`)
  process.exit(1)
}
console.log('✓ Статистика реклами: період, показники, послуги, акції, порожні стани й телефон — усе на місці')
