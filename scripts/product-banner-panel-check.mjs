/* Renders the «Тов-баннер» screen for real (server-side) and checks what the
   owner actually sees: four states of a banner, the two shapes of the place,
   the toggle, the paid-term status, the price list it reads.

   Read-only: no request, no write.   node tmp/product-banner-panel-check.mjs   */

import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import Panel, { draftProblem } from './src/features/admin/ProductBannerPanel.jsx'
import ProductBannerPreview from './src/features/admin/ProductBannerPreview.jsx'
import AdsSectionPage from './src/features/admin/AdsSectionPage.jsx'

const page = (node) => renderToStaticMarkup(React.createElement(MemoryRouter, null, node))

export const panelMarkup = (store) => page(React.createElement(Panel, { initialStore: store }))

export const editorMarkup = (store, draft) =>
  page(React.createElement(Panel, { initialStore: store, initialDraft: draft }))

export const previewMarkup = (draft, extra = {}) =>
  page(React.createElement(ProductBannerPreview, { banner: draft, ...extra }))

export const adsScreen = (tab) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/admin/ads/' + tab] },
      React.createElement(
        Routes,
        null,
        React.createElement(Route, { path: '/admin/ads/:tab', element: React.createElement(AdsSectionPage) }),
      ),
    ),
  )

export { draftProblem }
`

const workDir = mkdtempSync(join(tmpdir(), 'market-product-banner-'))
const bundlePath = join(workDir, 'harness.mjs')

await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'product-banner-harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  packages: 'external',
  outfile: bundlePath,
  logLevel: 'silent',
})

const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}

const mod = await import(pathToFileURL(bundlePath).href)

const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok })
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}
const has = (markup, text) => markup.includes(text)

const DAY = 24 * 60 * 60 * 1000
const iso = (offset) => new Date(Date.now() + offset).toISOString()

const DESK = '/uploads/1794154690737-e4860fd7.jpg'
const MOB = '/uploads/1794154711606-6f2388e3.jpg'

// ── 1. The four states of a banner, as the list prints them ────────────────
const store = {
  now: new Date().toISOString(),
  liveBannerId: 'b1',
  counts: { active: 1, scheduled: 1, disabled: 1, expired: 1 },
  terms: [
    { days: 1, price: 150 },
    { days: 7, price: 900 },
    { days: 15, price: 1700 },
  ],
  banners: [
    {
      id: 'b1',
      name: 'Палети зі знижкою',
      imageDesktopUrl: DESK,
      imageMobileUrl: MOB,
      linkUrl: 'https://example.com/pallets',
      enabled: true,
      startsAt: iso(-3600 * 1000),
      endsAt: iso(5 * DAY),
      tariffDays: 7,
      pricePaid: 900,
      orderId: '',
    },
    {
      id: 'b2',
      name: 'Запланована кампанія',
      imageDesktopUrl: DESK,
      imageMobileUrl: '',
      linkUrl: '/catalog/electronics',
      enabled: true,
      startsAt: iso(2 * DAY),
      endsAt: iso(9 * DAY),
      tariffDays: 7,
      pricePaid: 0,
      orderId: '',
    },
    {
      id: 'b3',
      name: 'Вимкнений банер',
      imageDesktopUrl: DESK,
      imageMobileUrl: MOB,
      linkUrl: 'https://example.com/off',
      enabled: false,
      startsAt: iso(-DAY),
      endsAt: iso(6 * DAY),
      tariffDays: 7,
      pricePaid: 900,
      orderId: 'ord-42',
    },
    {
      id: 'b4',
      name: 'Минулий банер',
      imageDesktopUrl: DESK,
      imageMobileUrl: '',
      linkUrl: 'https://example.com/old',
      enabled: true,
      startsAt: iso(-20 * DAY),
      endsAt: iso(-2 * DAY),
      tariffDays: 15,
      pricePaid: 1700,
      orderId: 'ord-43',
    },
  ],
}

const panel = mod.panelMarkup(store)
check('панель рендериться', panel.length > 2000, `${panel.length} символів`)
check('усі чотири стани підписані', ['Показується', 'Заплановано', 'Вимкнено', 'Термін минув'].every((s) => has(panel, s)))
check('лічильники чотирьох станів', has(panel, 'показується') && has(panel, 'термін минув'))
check('банер, що діє, позначено «на сторінці»', has(panel, 'на сторінці'))
check('строк і дні, що лишились', has(panel, 'лишилось'))
check('перемикачі показу в кожному рядку', (panel.match(/role="switch"/g) || []).length >= 4, String((panel.match(/role="switch"/g) || []).length))
check('кнопка редагування є', has(panel, 'Редагувати'))
check('оплачений банер не пропонує видалення', has(panel, 'оплачений — лише вимкнути'))
check('неоплачений можна видалити', has(panel, 'Видалити'))
check('посилання переходу видно', has(panel, 'https://example.com/pallets'))
check('оплачена сума видно', has(panel, '900 ₴'))
// `Intl` puts a narrow no-break space inside «1 700» — compare on plain spaces.
const plain = (markup) => markup.replace(/[\u00A0\u202F\u2009]/g, ' ')
check('строки й ціни з цінника', plain(panel).includes('150 ₴') && plain(panel).includes('1 700 ₴'))
check('посилання на цінник', has(panel, '/admin/ads/prices'))
check('обидва розміри місця названі', has(panel, '1200 × 200 px') && has(panel, '600 × 300 px'))
check('зображення для телефона позначене', has(panel, 'є окреме зображення для телефона') && has(panel, 'на телефоні — широке зображення'))

// ── 2. An empty store speaks honestly ──────────────────────────────────────
const empty = mod.panelMarkup({
  now: new Date().toISOString(),
  liveBannerId: null,
  counts: { active: 0, scheduled: 0, disabled: 0, expired: 0 },
  terms: [],
  banners: [],
})
check('порожній стан: «Банерів ще немає»', has(empty, 'Банерів ще немає'))
check('порожній стан: обіцяє відсутність рамки на сайті', has(empty, 'порожньої рамки на сайті не буде'))
check('порожній стан: кнопка створити', has(empty, 'Створити перший банер'))
check('порожній цінник пояснено', has(empty, 'немає жодного відкритого строку'))

// ── 3. The preview: both shapes, the state, the destination ────────────────
const previewDraft = {
  id: '',
  name: 'Палети',
  imageDesktopUrl: DESK,
  imageMobileUrl: MOB,
  linkUrl: 'https://example.com/promo',
  enabled: true,
  startsAt: iso(-3600 * 1000),
  endsAt: iso(3 * DAY),
}
const preview = mod.previewMarkup(previewDraft, { status: 'active', statusLabel: 'Показується', daysLeft: 3, endsAtLabel: '01.12.2026, 12:00' })
check('прев’ю: два макети — комп’ютер і телефон', has(preview, 'Комп’ютер') && has(preview, 'Телефон'))
check('прев’ю: обидва розміри', has(preview, '1200 × 200 px') && has(preview, '600 × 300 px'))
check('прев’ю: обидва зображення', has(preview, DESK) && has(preview, MOB))
check('прев’ю: стан банера', has(preview, 'Показується'))
check('прев’ю: куди веде банер', has(preview, 'https://example.com/promo'))
check('прев’ю: до якої дати показується', has(preview, '01.12.2026, 12:00'))
check('прев’ю: місце на сторінці пояснено', has(preview, 'Інші оголошення продавця'))

const previewNoMobile = mod.previewMarkup({ ...previewDraft, imageMobileUrl: '' }, { status: 'active' })
check('без фото для телефона — широке як запасне', has(previewNoMobile, 'Окремого зображення для телефона немає'))

const previewEmpty = mod.previewMarkup({ name: '', imageDesktopUrl: '', imageMobileUrl: '', linkUrl: '', enabled: true }, { status: 'disabled' })
check('порожнє прев’ю не вигадує картинку', !has(previewEmpty, '<img') && has(previewEmpty, 'Зображення ще не завантажено'))

// ── 4. The form's own refusal ──────────────────────────────────────────────
check('без назви не зберегти', mod.draftProblem({ ...previewDraft, name: ' ' }).includes('назву'))
check('без широкого зображення не зберегти', mod.draftProblem({ ...previewDraft, imageDesktopUrl: '' }).includes('1200 × 200'))
check('без посилання не зберегти', mod.draftProblem({ ...previewDraft, linkUrl: '' }).includes('посилання'))
check(
  'кінець раніше за початок не зберегти',
  mod.draftProblem({ ...previewDraft, startsAt: '2026-12-10T10:00', endsAt: '2026-12-01T10:00' }).includes('пізніше'),
)
check('правильна форма проходить', mod.draftProblem({ ...previewDraft, startsAt: '2026-12-01T10:00', endsAt: '2026-12-08T10:00' }) === '')

// ── 5. The address /admin/ads/top-banner opens THIS screen ─────────────────
const adsScreen = mod.adsScreen('top-banner')
check('адреса /admin/ads/top-banner відкриває панель', has(adsScreen, 'Тов-баннер') && has(adsScreen, 'Створити банер'))

// ── 6. The editor itself, with both uploads and the live preview ───────────
const editor = mod.editorMarkup(store, {
  name: 'Новий банер у роботі',
  imageDesktopUrl: DESK,
  imageMobileUrl: MOB,
  linkUrl: 'https://example.com/new',
})
check('редактор: заголовок «Новий банер»', has(editor, 'Новий банер'))
check('редактор: назва, посилання й два завантаження', (editor.match(/type="file"/g) || []).length === 2)
check('редактор: два поля дати з часом', (editor.match(/type="datetime-local"/g) || []).length === 2)
check('редактор: вибір строку з цінника', has(editor, 'Строк за цінником') && has(editor, 'option'))
check('редактор: перемикач показу', has(editor, 'Показ увімкнено'))
check('редактор: кнопка створити', has(editor, 'Створити банер') && has(editor, 'Скасувати'))
check('редактор: живе прев’ю обох форм', has(editor, 'Попередній перегляд') && has(editor, 'Комп’ютер') && has(editor, 'Телефон'))

const editorOfStored = mod.editorMarkup(store, {
  id: 'b1',
  name: 'Палети зі знижкою',
  imageDesktopUrl: DESK,
  imageMobileUrl: MOB,
  linkUrl: 'https://example.com/pallets',
  startsAt: iso(-3600 * 1000),
  endsAt: iso(5 * DAY),
  tariffDays: 7,
  pricePaid: 900,
  enabled: true,
})
check('редактор наявного: «Редагування банера»', has(editorOfStored, 'Редагування банера'))
check('редактор наявного: кнопка «Зберегти зміни»', has(editorOfStored, 'Зберегти зміни'))
check('редактор наявного: стан «Показується» у прев’ю', has(editorOfStored, 'Показується'))

const failed = results.filter((row) => !row.ok)
console.log(`\n${results.length - failed.length}/${results.length} перевірок пройдено`)
if (failed.length) {
  console.log('Не пройдено:')
  failed.forEach((row) => console.log(`  · ${row.name}`))
  process.exitCode = 1
}
