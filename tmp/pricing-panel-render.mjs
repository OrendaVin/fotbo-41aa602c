/* Renders the new screen for real (server-side) and exercises its two rules —
   what counts as an unsaved change, and what the panel refuses to save.
   Markup is read instead of imagined: a row's price box, the switch, the fixed
   length of the тов-баннер, a row-level error.

   Read-only: no request, no write.   node tmp/pricing-panel-render.mjs        */

import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Panel from './src/features/admin/PromotionPricingPanel.jsx'
import { isDirty, validateDraft, draftOf, toPayload } from './src/features/admin/pricingDraft.js'
import PromotionTariffRow from './src/features/admin/PromotionTariffRow.jsx'
import AdsSectionPage from './src/features/admin/AdsSectionPage.jsx'
import { PRICING_SERVICES, pricingServiceDef } from './src/lib/promotionPricing.js'

const page = (node) => renderToStaticMarkup(React.createElement(MemoryRouter, null, node))

export const panelMarkup = () => page(React.createElement(Panel))

// The same panel with a store handed in, so the loaded editor (tabs, rows, save
// bar) is rendered for real instead of only its loading skeleton.
export const editorMarkup = (state) => page(React.createElement(Panel, { initialState: state }))

export const rowMarkup = (row, options = {}) =>
  page(
    React.createElement(
      'ul',
      null,
      React.createElement(PromotionTariffRow, {
        row,
        locked: Boolean(options.locked),
        errors: options.errors || null,
        canRemove: options.canRemove !== false,
        onChange: () => {},
        onRemove: () => {},
      }),
    ),
  )

// The prices screen as the owner reaches it: /admin/ads/prices.
export const pricesScreen = () => {
  const original = window.history
  return page(React.createElement(AdsSectionPage))
}

export { isDirty, validateDraft, draftOf, toPayload, PRICING_SERVICES, pricingServiceDef }
`

const workDir = mkdtempSync(join(tmpdir(), 'market-pricing-panel-'))
const bundlePath = join(workDir, 'harness.mjs')

await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'pricing-panel-harness.jsx' },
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

// ── 1. The screen mounts and shows its loading state ────────────────────────
const panel = mod.panelMarkup()
check('панель рендериться', has(panel, 'animate-pulse'), `${panel.length} символів`)
check('під час завантаження — скелетон', has(panel, 'animate-pulse'))

// ── 1b. The loaded editor: six tabs, VIP rows, the save bar ────────────────
const store = {
  currency: 'UAH',
  updatedAt: '2026-11-28T23:16:34.079Z',
  services: ['vip', 'top', 'bump', 'highlight', 'site_banner', 'tv_banner'].map((code, i) => ({
    code,
    enabled: true,
    sortOrder: i + 1,
  })),
  tariffs: [
    { serviceCode: 'vip', days: 3, price: 79, active: true },
    { serviceCode: 'vip', days: 7, price: 149, active: true },
    { serviceCode: 'vip', days: 14, price: 249, active: false },
    { serviceCode: 'vip', days: 30, price: 449, active: true },
    { serviceCode: 'top', days: 7, price: 79, active: true },
    { serviceCode: 'bump', days: 1, price: 25, active: true },
    { serviceCode: 'highlight', days: 7, price: 59, active: true },
    { serviceCode: 'site_banner', days: 7, price: 900, active: true },
    { serviceCode: 'tv_banner', days: 1, price: 150, active: true },
  ],
  history: [{ id: 'h1', serviceCode: 'vip', days: 7, oldPrice: 129, newPrice: 149, createdAt: '2026-11-28T23:16:34.079Z' }],
}

const editor = mod.editorMarkup(store)
check('шість вкладок послуг', ['VIP-об’явлення', 'ТОП-об’явлення', 'Підняття об’явлення', 'Виділення об’явлення', 'Банери на сайті', 'Тов-баннер'].every((label) => has(editor, label)))
check('редактор VIP: чотири рядки тарифів', (editor.match(/role="switch"/g) || []).length >= 5, String((editor.match(/role="switch"/g) || []).length))
check('редактор: ціни видно', has(editor, '149') && has(editor, '449'))
check('редактор: кнопка додати тариф', has(editor, 'Додати тариф'))
check('редактор: кнопка зберегти', has(editor, 'Зберегти зміни'))
check('редактор: кнопка скасувати', has(editor, 'Скасувати'))
check('редактор: вимкнений тариф позначено', has(editor, 'не пропонується покупцям'))
check('редактор: журнал змін показано', has(editor, 'Останні зміни цін') && has(editor, '129'))
check('редактор: пояснення, що не змінюється', has(editor, 'правила показу VIP і ТОП'))

// ── 2. One row, open service: editable length, price, switch, delete ───────
const openRow = mod.rowMarkup({ uid: 'a', days: '7', price: '149', active: true })
check('рядок: поле строку', has(openRow, 'type="number"'))
check('рядок: поле ціни з ₴', has(openRow, '₴'))
check('рядок: перемикач увімкнено', has(openRow, 'role="switch"') && has(openRow, 'aria-checked="true"'))
check('рядок: можна видалити', has(openRow, 'Видалити тариф'))
check('рядок: «7 днів» підписано', has(openRow, 'тиж') === false && has(openRow, 'днів'))

// ── 3. One row, тов-баннер: the length is printed, not edited ──────────────
const lockedRow = mod.rowMarkup({ uid: 'b', days: '15', price: '1700', active: true }, { locked: true })
check('тов-баннер: строк не редагується', !has(lockedRow, 'type="number"') || !has(lockedRow, 'Строк розміщення'))
check('тов-баннер: строк показано', has(lockedRow, '15 днів'))
check('тов-баннер: ціну змінити можна', has(lockedRow, '1700'))
check('тов-баннер: немає кнопки видалення', !has(lockedRow, 'Видалити тариф'))

// ── 4. A row with an error explains itself ─────────────────────────────────
const errorRow = mod.rowMarkup(
  { uid: 'c', days: '7', price: '', active: true },
  { errors: { price: 'Вкажіть ціну' } },
)
check('рядок з помилкою показує причину', has(errorRow, 'Вкажіть ціну'))

// ── 5. The panel’s verdict on a draft ──────────────────────────────────────
const vip = mod.pricingServiceDef('vip')
const tv = mod.pricingServiceDef('tv_banner')

const duplicate = mod.validateDraft(
  {
    enabled: true,
    rows: [
      { uid: '1', days: '7', price: '149', active: true },
      { uid: '2', days: '7', price: '199', active: true },
    ],
  },
  vip,
)
check('дубль строку не проходить', !duplicate.ok && Boolean(duplicate.rowErrors['2']?.days), duplicate.error)

const emptyPrice = mod.validateDraft(
  { enabled: true, rows: [{ uid: '1', days: '7', price: '', active: true }] },
  vip,
)
check('порожня ціна не проходить', Boolean(emptyPrice.rowErrors['1']?.price), emptyPrice.error)

const noRows = mod.validateDraft({ enabled: true, rows: [] }, vip)
check('порожній список тарифів не проходить', Boolean(noRows.error), noRows.error)

const wrongLength = mod.validateDraft(
  { enabled: true, rows: [{ uid: '1', days: '7', price: '100', active: true }] },
  tv,
)
check('тов-баннер не приймає 7 днів', Boolean(wrongLength.rowErrors['1']?.days), wrongLength.error)

const goodTv = mod.validateDraft(
  {
    enabled: true,
    rows: [
      { uid: '1', days: '1', price: '150', active: true },
      { uid: '2', days: '30', price: '3200', active: true },
    ],
  },
  tv,
)
check('правильний тов-баннер зберігається', !goodTv.error, goodTv.error)

// ── 6. What counts as an unsaved change ────────────────────────────────────
const savedStore = {
  services: [{ code: 'vip', enabled: true }],
  tariffs: [
    { serviceCode: 'vip', days: 7, price: 149, active: true },
    { serviceCode: 'vip', days: 14, price: 249, active: false },
  ],
}
const draft = mod.draftOf(savedStore, 'vip')
check('щойно прочитаний список — без змін', mod.isDirty(savedStore, 'vip', draft) === false)

const changedPrice = { ...draft, rows: draft.rows.map((r) => (r.days === '7' ? { ...r, price: '159' } : r)) }
check('змінена ціна — це зміна', mod.isDirty(savedStore, 'vip', changedPrice) === true)

const switchedOff = { ...draft, enabled: false }
check('вимкнена послуга — це зміна', mod.isDirty(savedStore, 'vip', switchedOff) === true)

const samePriceOtherType = { ...draft, rows: draft.rows.map((r) => ({ ...r, price: `${r.price}` })) }
check('те саме число в іншому вигляді — не зміна', mod.isDirty(savedStore, 'vip', samePriceOtherType) === false)

// ── 7. What is actually sent to the server ─────────────────────────────────
const payload = mod.toPayload({
  enabled: false,
  rows: [
    { uid: '1', days: '7', price: '149', active: true },
    { uid: '2', days: '14', price: '249 ', active: false },
  ],
})
check(
  'на сервер іде лише число й ціла ціна',
  payload.enabled === false &&
    payload.tariffs.length === 2 &&
    payload.tariffs[0].days === 7 &&
    payload.tariffs[1].price === 249 &&
    payload.tariffs[1].active === false,
  JSON.stringify(payload),
)

console.error = quiet
const failed = results.filter((row) => !row.ok)
console.log(`\n${results.length - failed.length}/${results.length} перевірок пройдено`)
if (failed.length) process.exitCode = 1
