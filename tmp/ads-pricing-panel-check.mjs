// РЕКЛАМА › ЦІНИ ТА ТАРИФИ — the proof for the panel itself, in two halves.
//
//   A. RENDER (no request): the screen is rendered for real with react-dom/server,
//      through the real routes, so what the owner sees is read from markup instead
//      of imagined — the alias /admin/ads/pricing, the six service tabs, the row
//      that says «було 149 ₴», and every state of the save bar (clean, dirty,
//      invalid, saving, saved) including its sticky behaviour.
//
//   B. DRAFT RULES: what counts as a change on ONE service, and the sentence the
//      save bar prints — prices that moved, lengths added and removed, a service
//      switched off, and a second service that must not move at all.
//
//   C. SERVER (throwaway copy of the project): the panel's own save route —
//      guarded without a token, one service at a time, no duplicates, and the
//      public price the checkout reads follows immediately. The owner's db.json is
//      never touched: the server runs on a copy in a temp directory.
//
//      node tmp/ads-pricing-panel-check.mjs

import { spawn } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  symlinkSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok })
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`)
}

// ===========================================================================
// A + B — render and rules
// ===========================================================================

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import AdsSectionPage from './src/features/admin/AdsSectionPage.jsx'
import Panel, { PricingSaveBar } from './src/features/admin/AdsPricingPanel.jsx'
import PromotionTariffRow from './src/features/admin/PromotionTariffRow.jsx'
import {
  changesSummary,
  draftChanges,
  draftOf,
  isDirty,
  toPayload,
  validateDraft,
} from './src/features/admin/adsPricingDraft.js'
import { pricingServiceDef } from './src/lib/promotionPricing.js'

export const screenAt = (path) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [path] },
      React.createElement(
        Routes,
        null,
        React.createElement(Route, { path: '/admin/ads/:tab', element: React.createElement(AdsSectionPage) }),
        React.createElement(Route, { path: '/admin/ads', element: React.createElement(AdsSectionPage) }),
      ),
    ),
  )

export const editor = (state) => renderToStaticMarkup(
  React.createElement(MemoryRouter, null, React.createElement(Panel, { initialState: state })),
)

export const saveBar = (props) =>
  renderToStaticMarkup(
    React.createElement(PricingSaveBar, { onSave: () => {}, onReset: () => {}, ...props }),
  )

export const row = (props) =>
  renderToStaticMarkup(
    React.createElement(
      'ul',
      null,
      React.createElement(PromotionTariffRow, {
        onChange: () => {},
        onRemove: () => {},
        ...props,
      }),
    ),
  )

export { draftChanges, changesSummary, draftOf, isDirty, toPayload, validateDraft, pricingServiceDef }
`

const workDir = mkdtempSync(join(tmpdir(), 'ads-pricing-panel-'))
const bundlePath = join(workDir, 'harness.mjs')
await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'ads-pricing-harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  packages: 'external',
  outfile: bundlePath,
  logLevel: 'silent',
})

const realError = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  realError(...args)
}
const mod = await import(pathToFileURL(bundlePath).href)
console.error = realError

const has = (markup, text) => String(markup).includes(text)

// ── The screen behind both addresses ──────────────────────────────────────
const alias = mod.screenAt('/admin/ads/pricing')
check('адреса /admin/ads/pricing відкриває «Ціни та тарифи»', has(alias, 'Ціни та тарифи') && has(alias, 'animate-pulse'))
const canonical = mod.screenAt('/admin/ads/prices')
check('адреса /admin/ads/prices відкриває той самий екран', has(canonical, 'Ціни та тарифи') && has(canonical, 'animate-pulse'))
const unknown = mod.screenAt('/admin/ads/whatever')
check('невідомий підрозділ не показує прайс', !has(unknown, 'Ціни та тарифи'))
// The two addresses render the same screen: only the rail's «where am I» classes
// differ, so the comparison strips styling and keeps the content.
const content = (markup) =>
  String(markup)
    .replace(/class="[^"]*"/g, '')
    .replace(/aria-current="page"/g, '')
    .replace(/\s+/g, ' ')
check('обидві адреси ведуть на один екран', content(alias) === content(canonical))

// ── The editor, loaded from a store ───────────────────────────────────────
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
    { serviceCode: 'vip', days: 30, price: 449, active: true },
    { serviceCode: 'top', days: 7, price: 79, active: true },
    { serviceCode: 'bump', days: 1, price: 25, active: true },
    { serviceCode: 'highlight', days: 7, price: 59, active: true },
    { serviceCode: 'site_banner', days: 7, price: 900, active: true },
    { serviceCode: 'tv_banner', days: 1, price: 150, active: true },
  ],
  history: [{ id: 'h1', serviceCode: 'vip', days: 7, oldPrice: 129, newPrice: 149, createdAt: '2026-11-28T23:16:34.079Z' }],
}
const editorMarkup = mod.editor(store)
const LABELS = ['VIP-об’явлення', 'ТОП-об’явлення', 'Підняття об’явлення', 'Виділення об’явлення', 'Банери на сайті', 'Тов-баннер']
check('шість незалежних послуг на вкладках', LABELS.every((label) => has(editorMarkup, label)))
check('рядки тарифів VIP із цінами', has(editorMarkup, '149') && has(editorMarkup, '449') && has(editorMarkup, '79'))
check('перемикач послуги та перемикач тарифу', (editorMarkup.match(/role="switch"/g) || []).length >= 4)
check('кнопка додати тариф', has(editorMarkup, 'Додати тариф'))
check('журнал змін цін', has(editorMarkup, 'Останні зміни цін') && has(editorMarkup, '129'))
check('чистий екран не «прилипає»', !has(editorMarkup, 'sticky bottom-0'))
check('поки нічого не змінено — кнопка збереження вимкнена', has(editorMarkup, 'disabled=""'))

// ── The save bar, in every state it can hold ──────────────────────────────
const dirtyBar = mod.saveBar({ dirty: true, changeLine: 'ціна: 7 днів 149 ₴ → 111 ₴' })
check('незбережені зміни: смуга прилипає донизу', has(dirtyBar, 'sticky bottom-0'))
check('незбережені зміни: видно, що саме зміниться', has(dirtyBar, '149 ₴ → 111 ₴'))
check('незбережені зміни: можна зберегти й скасувати', !has(dirtyBar, 'disabled=""'))
check('незбережені зміни: дві кнопки на місці', has(dirtyBar, 'Зберегти зміни') && has(dirtyBar, 'Скасувати'))

const invalidBar = mod.saveBar({ dirty: true, validationError: 'Тариф на 7 днів уже є — дублювати не можна' })
check('помилка блокує збереження', has(invalidBar, 'дублювати не можна') && has(invalidBar, 'disabled=""'))

const savingBar = mod.saveBar({ dirty: true, saving: true })
check('під час збереження — індикатор і заблоковані кнопки', has(savingBar, 'animate-spin') && has(savingBar, 'disabled=""'))

const savedBar = mod.saveBar({ dirty: false, savedAt: '2026-11-28T23:16:34.079Z' })
check('після збереження видно «Збережено»', has(savedBar, 'Збережено 28.11.2026'))
check('чиста смуга не прилипає', !has(savedBar, 'sticky bottom-0'))

const failedBar = mod.saveBar({ dirty: true, saveError: 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.' })
check('помилка сервера показана словами', has(failedBar, 'Немає зв’язку із сервером'))

// ── One row: the price it had in the store ────────────────────────────────
const movedRow = mod.row({ row: { uid: 'a', days: '7', price: '111', active: true }, savedPrice: 149 })
check('рядок показує збережену ціну поруч із новою', has(movedRow, 'було') && has(movedRow, '149'))
const sameRow = mod.row({ row: { uid: 'a', days: '7', price: '149', active: true }, savedPrice: 149 })
check('незмінений рядок не додає зайвого', !has(sameRow, 'було'))
const newRow = mod.row({ row: { uid: 'b', days: '10', price: '199', active: true }, savedPrice: null })
check('новий строк не порівнюється з нічим', !has(newRow, 'було'))

// ── B. The draft rules, service by service ────────────────────────────────
const vipDraft = mod.draftOf(store, 'vip')
check('чернетка VIP — три рядки, як у сховищі', vipDraft.rows.length === 3)
check('щойно прочитана чернетка — без змін', !mod.isDirty(store, 'vip', vipDraft))

const priced = { ...vipDraft, rows: vipDraft.rows.map((r) => (r.days === '7' ? { ...r, price: '111' } : r)) }
const pricedChanges = mod.draftChanges(store, 'vip', priced)
check('VIP: 7 днів 149 → 111 — одна зміна', pricedChanges.total === 1 && pricedChanges.price[0]?.to === 111)
check(
  'VIP: смуга називає стару й нову ціну',
  has(mod.changesSummary(pricedChanges), '149 ₴ → 111 ₴'),
  mod.changesSummary(pricedChanges),
)
check('VIP: чернетка стала «брудною»', mod.isDirty(store, 'vip', priced))

const grown = {
  ...vipDraft,
  rows: [...vipDraft.rows, { uid: 'new', days: '10', price: '199', active: true }],
}
const grownChanges = mod.draftChanges(store, 'vip', grown)
check('новий строк — це доданий тариф', grownChanges.added.length === 1 && has(mod.changesSummary(grownChanges), 'додано тарифів: 1'))

const thinner = { ...vipDraft, rows: vipDraft.rows.filter((r) => r.days !== '30') }
check('прибраний строк — це прибраний тариф', mod.draftChanges(store, 'vip', thinner).removed.length === 1)

const offTariff = { ...vipDraft, rows: vipDraft.rows.map((r) => (r.days === '3' ? { ...r, active: false } : r)) }
check('вимкнений тариф названо окремо', mod.draftChanges(store, 'vip', offTariff).off.length === 1)

const offService = { ...vipDraft, enabled: false }
check('вимкнена послуга — це зміна', mod.draftChanges(store, 'vip', offService).serviceOff === true)

const topDraft = mod.draftOf(store, 'top')
check('ПОКИ VIP редагують, ТОП не змінюється', !mod.isDirty(store, 'top', topDraft))
check('у ТОП немає чужої зміни ціни', mod.draftChanges(store, 'top', topDraft).total === 0)

check('порожній список тарифів не зберігається', mod.validateDraft({ enabled: true, rows: [] }, mod.pricingServiceDef('vip')).error.includes('хоча б один тариф'))
check(
  'дубль строку не зберігається',
  mod.validateDraft(
    { enabled: true, rows: [{ uid: '1', days: '7', price: '1', active: true }, { uid: '2', days: '7', price: '2', active: true }] },
    mod.pricingServiceDef('vip'),
  ).error.includes('дублювати не можна'),
)
check(
  'тов-баннер не приймає чужий строк',
  mod.validateDraft(
    { enabled: true, rows: [{ uid: '1', days: '7', price: '100', active: true }] },
    mod.pricingServiceDef('tv_banner'),
  ).error.includes('1, 2, 3, 4, 5, 15, 30'),
)
check(
  'на сервер іде лише ціле число й ціла ціна',
  JSON.stringify(mod.toPayload({ enabled: true, rows: [{ uid: '1', days: '7 ', price: ' 111.4 ', active: true }] })) ===
    '{"enabled":true,"tariffs":[{"days":7,"price":111,"active":true}]}',
)

// ===========================================================================
// C — the panel's save route, on a throwaway copy of the project
// ===========================================================================

const PORT = 4300 + Math.floor(Math.random() * 400)
const BASE = `http://127.0.0.1:${PORT}/api`
const SANDBOX = mkdtempSync(join(tmpdir(), 'ads-pricing-panel-server-'))

for (const name of ['server.js', 'db.json', 'admin.config.json', '.session-secret']) {
  if (existsSync(join(ROOT, name))) cpSync(join(ROOT, name), join(SANDBOX, name))
}
for (const name of readdirSync(ROOT)) {
  if (!/^server[-.].*\.js$/.test(name)) continue
  cpSync(join(ROOT, name), join(SANDBOX, name))
}
cpSync(join(ROOT, 'src'), join(SANDBOX, 'src'), { recursive: true })
mkdirSync(join(SANDBOX, 'public', 'uploads'), { recursive: true })
mkdirSync(join(SANDBOX, 'storage', 'receipts'), { recursive: true })
symlinkSync(join(ROOT, 'node_modules'), join(SANDBOX, 'node_modules'), 'dir')

const CONFIG = JSON.parse(readFileSync(join(SANDBOX, 'admin.config.json'), 'utf8'))
const DB_PATH = join(SANDBOX, 'db.json')
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))

const server = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stderr.on('data', (chunk) => process.stderr.write(chunk))
// The sandbox server must not outlive the check: a second run would otherwise
// answer from the previous run's database and prove nothing.
const stopServer = () => {
  try {
    server.kill('SIGKILL')
  } catch {
    /* already gone */
  }
}
process.on('exit', stopServer)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function call(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

const priceOf = (state, code, days) =>
  (state?.tariffs || []).find((row) => row.serviceCode === code && row.days === days)?.price

try {
  let ready = false
  for (let i = 0; i < 60; i += 1) {
    try {
      const probe = await fetch(`${BASE}/promotion-pricing`)
      if (probe.ok) {
        ready = true
        break
      }
    } catch {
      /* not yet */
    }
    await sleep(300)
  }
  if (!ready) throw new Error('сервер не піднявся')

  const before = readDb()

  const publicBefore = await call('/promotion-pricing')
  check('прайс читається без входу', publicBefore.status === 200)
  check('шість послуг у прайсі', (publicBefore.data?.services || []).length === 6)
  const tvDays = (publicBefore.data?.tariffs || []).filter((r) => r.serviceCode === 'tv_banner').map((r) => r.days)
  check('тов-баннер: 1, 2, 3, 4, 5, 15, 30 днів', JSON.stringify(tvDays) === JSON.stringify([1, 2, 3, 4, 5, 15, 30]), tvDays.join(','))

  // The server must answer from ITS sandbox, not from a leftover process: the
  // price it serves has to be the price in the copy we made a moment ago.
  const vipBefore = priceOf(publicBefore.data, 'vip', 7)
  const dbVipBefore = (before.promotionTariffs || []).find((r) => r.serviceCode === 'vip' && r.days === 7)?.price
  check('сервер відповідає зі своєї копії бази', vipBefore === dbVipBefore, `${vipBefore} / ${dbVipBefore}`)
  const newVipPrice = dbVipBefore === 111 ? 121 : 111
  // Every other service, as the buyer sees it before the save.
  const othersBefore = JSON.stringify(
    (publicBefore.data?.tariffs || []).filter((r) => r.serviceCode !== 'vip'),
  )

  const guarded = await call('/admin/promotion-pricing')
  check('панельний прайс без токена закритий', guarded.status === 401, String(guarded.status))

  const captcha = await call('/captcha')
  const login = await call('/admin/login', {
    method: 'POST',
    body: { password: CONFIG.password, captchaId: captcha.data?.id, captchaAnswer: '1' },
  })
  const token = login.data?.token
  check('вхід у панель', Boolean(token), `${login.status}`)

  const panelBefore = await call('/admin/promotion-pricing', { token })
  check('панель читає прайс із журналом', panelBefore.status === 200 && Array.isArray(panelBefore.data?.history))

  // The exact payload the panel sends for one service (see toPayload()).
  const savedVip = await call('/admin/promotion-pricing/vip', {
    method: 'PATCH',
    token,
    body: {
      enabled: true,
      tariffs: [
        { days: 3, price: 79, active: true },
        { days: 7, price: newVipPrice, active: true },
        { days: 30, price: 449, active: true },
      ],
    },
  })
  check('панель зберігає один прайс', savedVip.status === 200, String(savedVip.status))
  check('збережена ціна приходить у відповіді', priceOf(savedVip.data, 'vip', 7) === newVipPrice)

  const publicAfter = await call('/promotion-pricing')
  check('публічна ціна одразу нова', priceOf(publicAfter.data, 'vip', 7) === newVipPrice)
  check(
    'інші послуги не зрушили',
    JSON.stringify((publicAfter.data?.tariffs || []).filter((r) => r.serviceCode !== 'vip')) === othersBefore,
  )
  check('прибраний строк зник із продажу', priceOf(publicAfter.data, 'vip', 14) === undefined)

  const duplicate = await call('/admin/promotion-pricing/vip', {
    method: 'PATCH',
    token,
    body: { enabled: true, tariffs: [{ days: 7, price: 111, active: true }, { days: 7, price: 99, active: true }] },
  })
  check('дубль строку відхилено сервером', duplicate.status === 400, `${duplicate.status} ${duplicate.data?.error || ''}`)

  const badTv = await call('/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: { enabled: true, tariffs: [{ days: 7, price: 200, active: true }] },
  })
  check('тов-баннер на 7 днів відхилено', badTv.status === 400)

  const tvSaved = await call('/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: {
      enabled: true,
      tariffs: [
        { days: 1, price: 150, active: true },
        { days: 2, price: 280, active: true },
        { days: 3, price: 555, active: true },
        { days: 4, price: 520, active: true },
        { days: 5, price: 640, active: true },
        { days: 15, price: 1700, active: true },
        { days: 30, price: 3200, active: true },
      ],
    },
  })
  check('тов-баннер: ціну строку змінено', priceOf(tvSaved.data, 'tv_banner', 3) === 555)
  check(
    'тов-баннер: сім строків лишилися',
    (tvSaved.data?.tariffs || []).filter((r) => r.serviceCode === 'tv_banner').length === 7,
  )

  const offService = await call('/admin/promotion-pricing/highlight', {
    method: 'PATCH',
    token,
    body: { enabled: false, tariffs: [{ days: 7, price: 59, active: true }] },
  })
  check(
    'послугу можна вимкнути, не втративши ціну',
    (offService.data?.services || []).find((r) => r.code === 'highlight')?.enabled === false &&
      priceOf(offService.data, 'highlight', 7) === 59,
  )

  const after = readDb()
  const same = (key) => JSON.stringify(before[key] || []) === JSON.stringify(after[key] || [])
  check('замовлення не змінилися', same('tariffOrders'))
  check('квитанції та платежі не змінилися', same('paymentRequests') && same('orderReceipts'))
  check('підписки й пакети не змінилися', same('tariffSubscriptions') && same('tariffPlans'))
  check('наявні просування не змінилися', same('promotions') && same('promotionAllocations'))
  check('журнал цін поповнився', (after.promotionPriceHistory || []).length > (before.promotionPriceHistory || []).length, `${(before.promotionPriceHistory || []).length} → ${(after.promotionPriceHistory || []).length}`)
  check(
    'у журналі саме ця зміна',
    (after.promotionPriceHistory || []).some((r) => r.serviceCode === 'vip' && r.days === 7 && r.newPrice === newVipPrice),
  )
  check(
    'журнал без дублів «послуга + строк + ціни»',
    new Set((after.promotionPriceHistory || []).map((r) => `${r.serviceCode}|${r.days}|${r.oldPrice}|${r.newPrice}`)).size ===
      (after.promotionPriceHistory || []).length,
  )
  check(
    '«послуга + строк» у сховищі унікальні',
    new Set((after.promotionTariffs || []).map((r) => `${r.serviceCode}|${r.days}`)).size ===
      (after.promotionTariffs || []).length,
  )
} catch (error) {
  check('перевірка завершилася без винятку', false, String(error?.message || error))
} finally {
  stopServer()
}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} перевірок пройдено`)
if (failed.length) {
  console.log(failed.map((r) => `  · ${r.name}`).join('\n'))
  process.exitCode = 1
}
