// Probe: the «Оплата реклами» tab — markup, preview rules and the journal.
//
//   node tmp/banner-payment-tab-check.mjs
//
// Renders the real component with real rows from db.json (no network, no
// browser) and checks the promises this step makes.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  }
}

const db = JSON.parse(readFileSync('db.json', 'utf8'))

const {
  BANNER_PAYMENT_FIELDS,
  bannerPaymentStatus,
  maskCardNumber,
  normalizeBannerPaymentSettings,
} = await import('../src/lib/bannerPaymentSettings.js')
const {
  buyerPreviewModel,
  historyDetails,
  historySummary,
  historyWho,
  paymentDraftDirty,
  paymentDraftOf,
  paymentFieldList,
} = await import('../src/features/admin/bannerAds/bannerPaymentSettingsUi.js')
const { BANNER_ADS_TABS, bannerAdsPath, legacyBannerPath } = await import(
  '../src/features/admin/bannerAdsNav.js'
)

// ── 1. The map: one more tab, no new door ──────────────────────────────────
console.log('Розділ і вкладка')
check(
  'у розділі п’ять вкладок, п’ята — оплата',
  BANNER_ADS_TABS.length === 5 && BANNER_ADS_TABS[4].id === 'payment',
  BANNER_ADS_TABS.map((tab) => tab.id).join(',')
)
check('адреса вкладки', bannerAdsPath('payment') === '/admin/banner-ads/payment', bannerAdsPath('payment'))
check(
  'стара адреса оплати веде в цю вкладку',
  legacyBannerPath('payment-settings') === '/admin/banner-ads/payment',
  legacyBannerPath('payment-settings')
)
check(
  'жодного нового пункту в основному меню: вкладка живе всередині сторінки',
  readFileSync('src/features/admin/BannerAdsSectionPage.jsx', 'utf8').includes(
    "screen.tab.id === 'payment'"
  )
)

// ── 2. The pure answers ────────────────────────────────────────────────────
console.log('\nЧисті відповіді')
const row = (db.bannerPaymentSettings || [])[0] || {}
const settings = { ...normalizeBannerPaymentSettings(row), cardNumberMask: maskCardNumber(row.cardNumber) }
const draft = paymentDraftOf(settings)

check('картка в базі є', /^\d{4} \d{4}/.test(settings.cardNumber), settings.cardNumber)
check('форма, знята з рядка, не вважається зміненою', paymentDraftDirty(draft, settings) === false)
check(
  'та сама картка з іншими пробілами — не зміна',
  paymentDraftDirty({ ...draft, cardNumber: settings.cardNumber.replace(/\s/g, '') }, settings) === false
)
check('інша картка — зміна', paymentDraftDirty({ ...draft, cardNumber: '1111 2222 3333 4444' }, settings) === true)
check(
  'п’ять полів форми, з підписами сервера',
  paymentFieldList({ fields: BANNER_PAYMENT_FIELDS }).map((field) => field.name).join(',') ===
    'recipientName,bankName,cardNumber,iban,instructions'
)
check(
  'без meta.fields форма все одно має поля',
  paymentFieldList({}).length === 5,
  String(paymentFieldList({}).length)
)

const open = buyerPreviewModel(draft, { open: true })
check('відкритий прийом: картка, отримувач і кроки є', open.open && open.rows.length >= 2 && open.steps.length > 0)
check('назва сервісу — MARKET.COM.UA', open.serviceName === 'MARKET.COM.UA', open.serviceName)
check('нічого не бракує', open.missing.length === 0)

const closed = buyerPreviewModel(draft, { open: false })
check(
  'закритий прийом: ані картки, ані отримувача у відповіді',
  closed.open === false && closed.rows.length === 0 && closed.steps.length === 0
)
check(
  'закритий прийом каже, чому',
  /зупинено/.test(closed.notice) && !/\d{4} \d{4}/.test(closed.notice),
  closed.notice.slice(0, 60)
)

const empty = buyerPreviewModel({ ...draft, cardNumber: '', recipientName: '' }, { open: true })
check('порожній чернетковий рядок чесно каже, чого бракує', empty.missing.length === 2, empty.missing.join(','))

const entry = {
  changedAt: '2026-12-01T09:00:00.000Z',
  adminLogin: 'admin',
  adminName: 'Адміністратор',
  changedFields: ['cardNumber', 'paymentsEnabled'],
  labels: ['Номер картки', 'Прийом оплати'],
  before: { cardNumber: '•••• 1005', paymentsEnabled: true },
  after: { cardNumber: '•••• 7712', paymentsEnabled: false },
}
check('журнал: хто', historyWho(entry) === 'Адміністратор', historyWho(entry))
check('журнал: що змінилося', historySummary(entry) === 'Номер картки, Прийом оплати', historySummary(entry))
check('журнал: подробиці по полях', historyDetails(entry).length === 2)

// ── 3. The screen, rendered from the real row ──────────────────────────────
const TAB = join(ROOT, 'src/features/admin/bannerAds/BannerPaymentSettingsTab.jsx')
const tmp = mkdtempSync(join(tmpdir(), 'banner-pay-'))
const entryFile = join(tmp, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { BannerPaymentSettingsView } from ${JSON.stringify(TAB)}

export function render(props) {
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(BannerPaymentSettingsView, props))
  )
}
`
)
const outfile = join(tmp, 'bundle.mjs')
await build({
  entryPoints: [entryFile],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'node',
  loader: { '.jsx': 'jsx' },
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  logLevel: 'silent',
})
const { render } = await import(pathToFileURL(outfile).href)

const meta = { fields: BANNER_PAYMENT_FIELDS, serviceName: 'MARKET.COM.UA', currency: 'UAH' }
const ready = render({ screen: 'ready', settings, meta, draft, history: [entry], historyTotal: 1 })

console.log('\nЕкран (справжній рендер)')
check('заголовок вкладки', ready.includes('Налаштування оплати реклами'))
check('стан прийому оплати видно', ready.includes('Прийом відкрито') || ready.includes('Прийом оплати відкрито'))
check('перемикач — справжній role="switch"', ready.includes('role="switch"') && ready.includes('aria-checked="true"'))
check(
  'усі п’ять полів на місці',
  ['recipientName', 'bankName', 'cardNumber', 'iban', 'instructions'].every((name) =>
    ready.includes(`id="banner-payment-${name}"`)
  )
)
check('картка показується покупцеві в передпрозгляді', ready.includes('5' + settings.cardNumber.slice(1)))
check('підпис «У базі зараз»', ready.includes('У базі зараз'))
check('передпрозгляд — це справжня сторінка покупця', ready.includes('MARKET.COM.UA') && ready.includes('Як переказати'))
check('кнопка збереження', ready.includes('Зберегти настройки'))
check('журнал показує людину й те, що змінилося', ready.includes('Адміністратор') && ready.includes('Номер картки'))
const expanded = render({
  screen: 'ready',
  settings,
  meta,
  draft,
  history: [entry],
  historyTotal: 1,
  openEntry: entry.changedAt,
})
check(
  'розкритий запис журналу показує замасковані значення',
  expanded.includes('•••• 1005') && expanded.includes('•••• 7712')
)
const journalOf = (html) => {
  const at = html.indexOf('Історія змін реквізитів')
  return at >= 0 ? html.slice(at) : ''
}
check(
  'немає повної картки в журналі',
  journalOf(expanded) && !/\d{4}\s\d{4}\s\d{4}\s\d{4}/.test(journalOf(expanded)),
  'повний номер протекла в журнал'
)

const closedRow = { ...settings, paymentsEnabled: false }
const closedHtml = render({
  screen: 'ready',
  settings: closedRow,
  meta,
  draft: paymentDraftOf(closedRow),
  history: [],
  historyTotal: 0,
})
check('вимкнений прийом: покупець бачить лише пояснення', closedHtml.includes('тимчасово зупинено'))
const sheetOf = (html) => {
  const start = html.indexOf('Оплата банерної реклами')
  const end = html.indexOf('Сума й номер замовлення')
  return start >= 0 && end > start ? html.slice(start, end) : ''
}
check(
  'вимкнений прийом: номера картки в передпрозгляді покупця немає',
  sheetOf(closedHtml) && !/\d{4}\s\d{4}\s\d{4}\s\d{4}/.test(sheetOf(closedHtml)),
  'картка протекла у вимкнений передпрозгляд'
)
check(
  'увімкнений прийом: номер картки в передпрозгляді є',
  /\d{4}\s\d{4}\s\d{4}\s\d{4}/.test(sheetOf(ready))
)
check('вимкнений прийом: у формі номер лишається (його не видаляють)', closedHtml.includes('banner-payment-cardNumber'))
check('порожній журнал пояснює себе', closedHtml.includes('Змін ще не було'))

const dirtyHtml = render({
  screen: 'ready',
  settings,
  meta,
  draft: { ...draft, cardNumber: '1111 2222 3333 4444' },
  history: [entry],
  historyTotal: 1,
})
check('незбережені зміни позначені', dirtyHtml.includes('Є зміни') && dirtyHtml.includes('Зміни ще не в базі'))

const refused = render({
  screen: 'ready',
  settings,
  meta,
  draft: { ...draft, cardNumber: '1234' },
  fieldErrors: { cardNumber: 'Номер картки — це 16–19 цифр. Перевірте, чи не загубилася цифра.' },
  history: [],
  historyTotal: 0,
})
check(
  'відмова сервера стоїть під своїм полем',
  refused.includes('role="alert"') && refused.includes('16–19 цифр')
)

const errorHtml = render({ screen: 'error', loadError: 'Немає зв’язку із сервером.', history: [], historyTotal: 0 })
check('помилка читання: причина й «Спробувати ще»', errorHtml.includes('Спробувати ще') && errorHtml.includes('Немає зв’язку'))

const loadingHtml = render({ screen: 'loading' })
check('читання: чесний скелет', loadingHtml.includes('aria-busy="true"') && loadingHtml.includes('Читаємо реквізити'))

// ── 4. The journal the server really writes ────────────────────────────────
console.log('\nЖурнал на сервері (у пам’яті, без запису в db.json)')
const { saveBannerPaymentSettings } = await import('../server-banner-payment-settings.js')

const copy = JSON.parse(JSON.stringify(db))
const deps = { readDb: () => copy, writeDb: () => {} }
const saved = saveBannerPaymentSettings(
  deps,
  copy,
  { cardNumber: '4444 1111 2222 3333', recipientName: 'Марченко Ірина' },
  { actor: { login: 'admin', name: 'Адміністратор' } }
)
check('збереження пройшло', saved.ok && saved.saved, JSON.stringify(saved.error || ''))
check('у журналі один запис', saved.history.length === 1, String(saved.history.length))
check(
  'у журналі замасковані обидві картки',
  saved.history[0].before.cardNumber === '•••• 1005' && saved.history[0].after.cardNumber === '•••• 3333',
  JSON.stringify(saved.history[0].after)
)
check('у журналі є хто і коли', Boolean(saved.history[0].changedAt) && saved.history[0].adminName === 'Адміністратор')

const stop = saveBannerPaymentSettings(deps, copy, { paymentsEnabled: false }, { actor: { login: 'admin' }, partial: true })
check('вимкнення оплати — це зміна, а не видалення', stop.ok && bannerPaymentStatus(stop.settings).open === false)
check('картка після вимкнення лишилася в базі', /^\d{4}/.test(stop.settings.cardNumber), stop.settings.cardNumber)
check(
  'журнал тепер має два записи, найновіший перший',
  stop.history.length === 2 && stop.history[0].changedFields.includes('paymentsEnabled')
)

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
