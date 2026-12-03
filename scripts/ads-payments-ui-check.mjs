// РЕКЛАМА › Оплати та квитанції — ПРИЙМАЛЬНА ПЕРЕВІРКА ПІДКЛЮЧЕННЯ.
//
//   node scripts/ads-payments-ui-check.mjs
//
// Попередні два кроки вже зробили серверні маршрути (server-ads-payments.js) і
// сам екран (AdsPaymentsPanel.jsx). Цей скрипт перевіряє саме те, що етап
// підключення обіцяє власнику:
//
//   1. підрозділ «Оплати та квитанції» є в ОДНОМУ списку розділу (adsNav.js) і
//      позначений робочим — отже його бачить і бічне меню, і рейка вкладок, і
//      огляд розділу, без окремого другого списку;
//   2. його адреса — /admin/ads/payments, верхня смуга називає екран
//      «Реклама · Оплати та квитанції», маршрут панелі його відкриває;
//   3. сторінка розділу справді малює панель оплат на цій вкладці — а не
//      заглушку «розділ у розробці»;
//   4. оглядовий екран розділу чесно показує, скільки підрозділів працює, і
//      називає цей підрозділ серед робочих;
//   5. на екрані видно ОБИДВА сценарії: замовлення гостя й оплату покупця з
//      акаунтом — з номером, сумою, знижкою, квитанцією та двома рішеннями;
//   6. жодне замовлення не задвоєне: один платіж — один рядок у кожному з двох
//      розкладок (таблиця на компʼютері, картки на телефоні);
//   7. телефонна розкладка існує (lg:hidden) поруч із настільною (hidden lg:block),
//      а широкі числа не тягнуть сторінку вбік.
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

// ---------------------------------------------------------------------------
// 1. Модель розділу — один список для меню, рейки й огляду
// ---------------------------------------------------------------------------
console.log('\nМодель розділу РЕКЛАМА:')

const nav = await import(pathToFileURL(resolve('src/features/admin/adsNav.js')).href)
const { ADS_SUBSECTIONS, adsPath, findAdsSub, adsScreenTitle, ADS_ROOT_PATH, ADS_READY_COUNT } = nav

check('підрозділів дванадцять', ADS_SUBSECTIONS.length === 12, `отримано ${ADS_SUBSECTIONS.length}`)

const ids = ADS_SUBSECTIONS.map((sub) => sub.id)
check('кожен id унікальний', new Set(ids).size === ids.length)

const paths = ADS_SUBSECTIONS.map((sub) => adsPath(sub.id))
check('кожна адреса унікальна', new Set(paths).size === paths.length, paths.join(' · '))

check(
  'кожен підрозділ має іконку',
  ADS_SUBSECTIONS.every((sub) => Array.isArray(sub.icon) && sub.icon.length > 0),
)

const payments = findAdsSub('payments')
check('підрозділ «Оплати та квитанції» є в списку', Boolean(payments))
check('його назва — «Оплати та квитанції»', payments?.label === 'Оплати та квитанції', payments?.label)
check('він позначений робочим', payments?.ready === true)
check('його адреса — /admin/ads/payments', adsPath('payments') === '/admin/ads/payments', adsPath('payments'))
check(
  'верхня смуга називає екран «Реклама · Оплати та квитанції»',
  adsScreenTitle('/admin/ads/payments') === 'Реклама · Оплати та квитанції',
  adsScreenTitle('/admin/ads/payments'),
)

const readyIds = ADS_SUBSECTIONS.filter((sub) => sub.ready).map((sub) => sub.id).sort()
// The list of screens grows with every stage; what this check protects is that
// the counter, the rail and the landing screen are all drawn from that ONE list.
const expectedReady = ['orders', 'payments', 'prices', 'promotions', 'stats', 'top-banner']
check(
  'робочі підрозділи — саме ті, що мають екран',
  readyIds.join(',') === expectedReady.join(','),
  readyIds.join(','),
)
check('лічильник робочих збігається зі списком', ADS_READY_COUNT === expectedReady.length, String(ADS_READY_COUNT))
check('огляд розділу живе за короткою адресою', ADS_ROOT_PATH === '/admin/ads', ADS_ROOT_PATH)

// ---------------------------------------------------------------------------
// 2. Підключення в коді: сторінка розділу, маршрут, бічне меню
// ---------------------------------------------------------------------------
console.log('\nПідключення в коді:')

const sectionSource = read('src/features/admin/AdsSectionPage.jsx')
const appSource = read('src/features/admin/AdminApp.jsx')

check(
  'сторінка розділу імпортує панель оплат',
  /import AdsPaymentsPanel from '\.\/AdsPaymentsPanel\.jsx'/.test(sectionSource),
)
check(
  'сторінка малює панель саме для підрозділу payments',
  /sub\.id === 'payments'\s*\?[\s\S]{0,600}<AdsPaymentsPanel \/>/.test(sectionSource),
)
check(
  'маршрут панелі відкриває вкладку розділу',
  /<Route path="ads" element=\{<AdsSectionPage \/>\} \/>/.test(appSource) &&
    /<Route path="ads\/:tab" element=\{<AdsSectionPage \/>\} \/>/.test(appSource),
)
check(
  'бічне меню будується з того самого списку',
  /ADS_SUBSECTIONS\.map\(\(sub\)/.test(appSource) && /<AdsNavGroup/.test(appSource),
)
check(
  'огляд називає робочі підрозділи з моделі, а не вписаним текстом',
  /readyLabels\.join/.test(sectionSource),
)
check(
  'швидкі переходи панелі оплат ведуть на справжні адреси',
  /adsPath\('orders'\)/.test(read('src/features/admin/AdsPaymentsPanel.jsx')),
)

// ---------------------------------------------------------------------------
// 3. Рендер: огляд розділу, екран оплат і обидва сценарії замовлень
// ---------------------------------------------------------------------------
const entry = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import AdsSectionPage from '${process.cwd()}/src/features/admin/AdsSectionPage.jsx'
import AdsPaymentsPanel from '${process.cwd()}/src/features/admin/AdsPaymentsPanel.jsx'
import AdPaymentDetailDialog from '${process.cwd()}/src/features/admin/AdPaymentDetailDialog.jsx'
import { adsPaymentsPayload, adPaymentHistory } from '${process.cwd()}/src/lib/adsPayments.js'

const now = Date.now()
const day = 24 * 60 * 60 * 1000
const iso = (offset) => new Date(now + offset).toISOString()

// Два справжні випадки, які власник бачить на цьому екрані: замовлення гостя зі
// знижкою і оплата карткою від покупця з акаунтом.
const db = {
  orderReceipts: [
    {
      id: 'r1',
      originalName: 'kvytanciya-guest.jpg',
      fileName: 'seed-receipt-MKT-review.png',
      mimeType: 'image/jpeg',
      size: 120000,
      uploadedAt: iso(-day),
      status: 'pending',
    },
  ],
  bannerOrders: [
    {
      id: 'bo1',
      orderNumber: 'TBN-100042',
      customerName: 'Олена Ковальчук',
      phone: '+380 67 123 45 67',
      email: 'olena@example.com',
      userId: '',
      serviceType: 'product_banner',
      termDays: 7,
      basePrice: 700,
      discountAmount: 100,
      totalPrice: 600,
      paymentState: 'review',
      status: 'pending',
      createdAt: iso(-day),
      claim: { at: iso(-day / 2) },
      receiptId: 'r1',
      targetUrl: 'https://example.com/sale',
      desktopImageUrl: '/uploads/pc.jpg',
      mobileImageUrl: '/uploads/mobile.jpg',
    },
  ],
  paymentRequests: [
    {
      id: 'pr1',
      kind: 'promotion',
      tier: 'vip',
      status: 'confirmed',
      amount: 150,
      basePrice: 180,
      discountAmount: 30,
      userId: 'u2',
      userName: 'Ігор Лисенко',
      userEmail: 'igor@example.com',
      reference: 'REF-8842',
      createdAt: iso(-day * 2),
      paidAt: iso(-day),
      decidedAt: iso(-day),
      title: 'iPhone 15 Pro Max',
      durationDays: 7,
    },
  ],
}

const payload = adsPaymentsPayload(db, {})

const dialog = (row) =>
  row
    ? renderToStaticMarkup(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(AdPaymentDetailDialog, {
            paymentId: row.id,
            row,
            initialDetail: { payment: row, history: adPaymentHistory(db, row) },
            onClose: () => {},
            onChanged: () => {},
          }),
        ),
      )
    : ''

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
  payload,
  landing: section('/admin/ads', '/admin/ads'),
  payments: section('/admin/ads/payments', '/admin/ads/:tab'),
  panel: renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(AdsPaymentsPanel, { initialData: payload }),
    ),
  ),
  // Картка платежу — там, де власник ухвалює рішення. Гостьове замовлення
  // відкрите (квитанція на перевірці), карткова оплата вже підтверджена.
  guestDialog: dialog(payload.payments.find((row) => row.id === 'pb:bo1')),
  accountDialog: dialog(payload.payments.find((row) => row.id === 'pr:pr1')),
}
`

const dir = mkdtempSync(join(tmpdir(), 'ads-payments-ui-'))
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

// react-router warns on every <Link> in a server render («useLayoutEffect does
// nothing on the server»). That is expected for this check — the markup is all
// it looks at — so the noise is filtered and real errors still print.
const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect does nothing on the server')) return
  realError(...args)
}

const { out } = await import(pathToFileURL(outFile).href)

console.error = realError
const count = (haystack, needle) => haystack.split(needle).length - 1

console.log('\nОглядовий екран розділу (/admin/ads):')
check('огляд відкривається', out.landing.includes('Структура розділу'))
check(
  `огляд показує «${ADS_READY_COUNT} з ${ADS_SUBSECTIONS.length} працює»`,
  out.landing.includes(`${ADS_READY_COUNT} з ${ADS_SUBSECTIONS.length} працює`),
)
const stubs = ADS_SUBSECTIONS.length - ADS_READY_COUNT
check(
  `неробочих підрозділів рівно ${stubs}`,
  count(out.landing, 'у розробці') === stubs,
  String(count(out.landing, 'у розробці')),
)
check('огляд називає «Оплати та квитанції»', out.landing.includes('Оплати та квитанції'))

console.log('\nЕкран РЕКЛАМА › Оплати та квитанції (/admin/ads/payments):')
check('адреса відкриває саме цей підрозділ', out.payments.includes('Оплати та квитанції'))
check('заглушки «Розділ у розробці» немає', !out.payments.includes('Розділ у розробці'))
check('рейка підрозділів позначає активну вкладку', count(out.payments, 'aria-current="page"') === 1)
check('смуга показників на місці', out.payments.includes('На перевірці'))
check('пошук на місці', out.payments.includes('Номер замовлення, ім’я або телефон'))
check('фільтри на місці', out.payments.includes('Усі послуги'))
check('обидва рішення доступні з картки платежу', /Підтвердити оплату/.test(out.guestDialog) && /Відхилити/.test(out.guestDialog))
check('картка показує історію змін статусу', out.guestDialog.includes('Історія'))

console.log('\nОбидва сценарії на екрані оплат:')
check('у списку рівно два платежі', out.payload.payments.length === 2, String(out.payload.payments.length))
const guest = out.payload.payments.find((row) => row.isGuest === true)
const account = out.payload.payments.find((row) => row.isGuest === false)
check('гостьове замовлення Тов-баннера є в черзі', Boolean(guest) && guest?.orderNumber === 'TBN-100042')
check('воно позначене як гостьове', guest?.isGuest === true)
check('у нього є номер, строк, сума й знижка', Boolean(guest?.termLabel && guest?.amountLabel && guest?.hasDiscount))
check('оплата покупця з акаунтом є в черзі', Boolean(account) && account?.customerName === 'Ігор Лисенко')
check(
  'у неї є підтверджена сума',
  account?.status === 'confirmed' && /150/.test(String(account?.paidAmountLabel || '')),
  `${account?.status} · ${account?.paidAmountLabel}`,
)
check('підтверджений платіж уже не пропонує рішень', !/Підтвердити оплату/.test(out.accountDialog))

check('на екрані видно замовлення гостя', out.panel.includes('TBN-100042'))
check('на екрані видно імʼя покупця з акаунтом', out.panel.includes('Ігор Лисенко'))
check('видно номер карткової оплати', out.panel.includes('REF-8842'))
check('гостя позначено чипом «Гість»', out.panel.includes('Гість'))
check('акаунт позначено чипом «Акаунт»', out.panel.includes('Акаунт'))
check('видно знижку', out.panel.includes('знижка') || out.panel.includes('−'))
check('є кнопка «Деталі»', out.panel.includes('Деталі'))
check('є доступ до квитанції', out.panel.includes('Квитанція'))

console.log('\nРозкладки й телефон:')
check('настільна таблиця існує', out.panel.includes('hidden lg:block'))
check('телефонні картки існують', out.panel.includes('lg:hidden'))
check(
  'одне замовлення — один рядок у кожній розкладці',
  count(out.panel, 'TBN-100042') === 2,
  String(count(out.panel, 'TBN-100042')),
)
check(
  'широка таблиця скролиться всередині картки, а не тягне сторінку',
  /class="[^"]*table-scroll/.test(read('src/components/ui/ScrollTable.jsx')) ||
    /table-scroll/.test(read('src/index.css')),
)

const failed = failures
console.log('')
if (failed) {
  console.log(`✗ Перевірка не пройдена: ${failed} помилок`)
  process.exit(1)
}
console.log('✓ Підрозділ підключено, обидва сценарії видно, розкладки на місці')
