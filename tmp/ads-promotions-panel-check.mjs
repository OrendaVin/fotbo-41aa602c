// РЕКЛАМА › АКЦІЇ ТА ЗНИЖКИ — the proof for the panel itself, in two halves.
//
//   A. RENDER (no request): the screen is rendered for real with react-dom/server,
//      through the real routes, so what the owner sees is read from markup instead
//      of imagined — the address /admin/ads/promotions, the six service tabs, a
//      campaign's state/discount/price line, its five actions, the empty state,
//      the journal, and the create/edit dialog with its «base → promo» preview.
//
//   B. RULES: the draft module — a campaign's own window and discount, the
//      sentence that blocks a wrong one, the payload that goes to the server, the
//      price preview (including the «another campaign gives more» warning), and
//      the proof that one service's campaign cannot price another service.
//
//   C. SERVER (throwaway copy of the project): the panel's own routes — create,
//      edit, pause, resume, end early, extend, delete — with the public price
//      following every step, one discount per purchase, and nothing else in
//      db.json moving. The owner's db.json is never touched.
//
//      node tmp/ads-promotions-panel-check.mjs

import { spawn } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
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
import Panel from './src/features/admin/AdsPromotionsPanel.jsx'
import Dialog from './src/features/admin/AdPromotionDialog.jsx'
import * as rules from './src/features/admin/adPromotionDraft.js'
import { readAdminPayload } from './src/services/adPromotionsApi.js'
import { resolveAdPrice, discountFor, liveAdStatus, formatKyivStamp } from './src/lib/adPromotions.js'
import { dayLabel } from './src/lib/promotionPricing.js'

export const screenAt = (path) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: [path] },
      React.createElement(Routes, null,
        React.createElement(Route, { path: '/admin/ads/:tab', element: React.createElement(AdsSectionPage) }),
        React.createElement(Route, { path: '/admin/ads', element: React.createElement(AdsSectionPage) }),
      )))

export const panel = (state) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(Panel, { initialState: state })))

export const dialog = (props) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, null,
      React.createElement(Dialog, {
        open: true,
        onClose: () => {},
        onSubmit: async () => {},
        ...props,
      })))

export { rules, readAdminPayload, resolveAdPrice, discountFor, liveAdStatus, formatKyivStamp, dayLabel }
`

const workDir = mkdtempSync(join(tmpdir(), 'ads-promotions-panel-'))
const bundlePath = join(workDir, 'harness.mjs')
await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'ads-promotions-harness.jsx' },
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
const count = (markup, text) => (String(markup).match(new RegExp(text, 'g')) || []).length

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const iso = (offsetHours) => new Date(Date.now() + offsetHours * HOUR).toISOString()

/** The panel payload as the server sends it, for the render checks. */
const stateOf = ({ promotions = [], events = [], snapshots = [] } = {}) => ({
  timezone: 'Europe/Kyiv',
  currency: 'UAH',
  now: new Date().toISOString(),
  updatedAt: iso(-3),
  counts: { active: 0, scheduled: 0, paused: 0, ended: 0 },
  services: [
    {
      code: 'vip',
      label: 'VIP-об’явлення',
      shortLabel: 'VIP',
      enabled: true,
      tariffs: [
        { planId: 'vip-3', days: 3, price: 79 },
        { planId: 'vip-7', days: 7, price: 149 },
        { planId: 'vip-30', days: 30, price: 449 },
      ],
    },
    {
      code: 'top',
      label: 'ТОП-об’явлення',
      shortLabel: 'ТОП',
      enabled: true,
      tariffs: [{ planId: 'top-7', days: 7, price: 79 }],
    },
    { code: 'bump', label: 'Підняття об’явлення', shortLabel: 'Підняття', enabled: true, tariffs: [{ planId: 'bump-1', days: 1, price: 25 }] },
    { code: 'highlight', label: 'Виділення об’явлення', shortLabel: 'Виділення', enabled: true, tariffs: [{ planId: 'highlight-7', days: 7, price: 59 }] },
    { code: 'site_banner', label: 'Банери на сайті', shortLabel: 'Банери', enabled: true, tariffs: [{ planId: 'site_banner-7', days: 7, price: 900 }] },
    {
      code: 'tv_banner',
      label: 'Тов-баннер',
      shortLabel: 'Тов-баннер',
      enabled: true,
      tariffs: [1, 2, 3, 4, 5, 15, 30].map((days) => ({ planId: `tv_banner-${days}`, days, price: 150 * days })),
    },
  ],
  promotions,
  events,
  snapshots,
})

const vipCampaign = {
  id: 'p-vip',
  serviceKey: 'vip',
  serviceLabel: 'VIP-об’явлення',
  serviceShortLabel: 'VIP',
  title: 'Весняна акція на VIP',
  discountType: 'percent',
  discountValue: 20,
  planIds: ['vip-7'],
  days: [7],
  startsAt: iso(-2),
  endsAt: iso(24 * 5),
  status: 'active',
  endedEarly: false,
  endedAt: '',
  note: 'домовились із постачальником',
  createdAt: iso(-5),
  updatedAt: iso(-2),
}

const topCampaign = {
  id: 'p-top',
  serviceKey: 'top',
  serviceLabel: 'ТОП-об’явлення',
  serviceShortLabel: 'ТОП',
  title: 'ТОП дешевше',
  discountType: 'fixed',
  discountValue: 20,
  planIds: [],
  days: [],
  startsAt: iso(-24 * 10),
  endsAt: iso(-24),
  status: 'ended',
  endedEarly: false,
  endedAt: iso(-24),
  note: '',
  createdAt: iso(-24 * 12),
  updatedAt: iso(-24),
}

const snapshotRow = {
  id: 's1',
  orderId: 'order-1',
  kind: 'promotion',
  serviceKey: 'vip',
  planId: 'vip-7',
  days: 7,
  basePrice: 149,
  discountAmount: 30,
  finalPrice: 119,
  promotionId: 'p-vip',
  promotionTitle: 'Весняна акція на VIP',
  appliedAt: iso(-1),
}

// ── The screen behind the address ─────────────────────────────────────────
const screen = mod.screenAt('/admin/ads/promotions')
check(
  'адреса /admin/ads/promotions відкриває «Акції та знижки»',
  has(screen, 'Акції та знижки') && has(screen, 'animate-pulse'),
)
const alias = mod.screenAt('/admin/ads/promotion')
check('коротка адреса /admin/ads/promotion веде туди ж', has(alias, 'Акції та знижки'))
const pricesScreen = mod.screenAt('/admin/ads/prices')
check(
  'прайс і акції — різні екрани',
  has(pricesScreen, 'Ціни та тарифи') && !has(pricesScreen, 'Акції послуги'),
)
const unknown = mod.screenAt('/admin/ads/whatever')
check('невідомий підрозділ не показує акції', !has(unknown, 'Акції та знижки'))

// ── The panel with a live campaign ────────────────────────────────────────
const live = mod.panel(
  stateOf({
    promotions: [vipCampaign, topCampaign],
    events: [
      { id: 'e2', promotionId: 'p-vip', type: 'paused', label: 'Вимкнено', at: iso(-2), payload: { promotion: 'VIP-об’явлення · −20 % · 7 днів' } },
      { id: 'e1', promotionId: 'p-vip', type: 'created', label: 'Створено', at: iso(-5), payload: { promotion: 'VIP-об’явлення · −20 % · 7 днів' } },
      { id: 'e0', promotionId: 'p-top', type: 'created', label: 'Створено', at: iso(-30), payload: { promotion: 'ТОП-об’явлення · −20 ₴ · усі строки' } },
    ],
    snapshots: [snapshotRow],
  }),
)

const SERVICE_LABELS = [
  'VIP-об’явлення',
  'ТОП-об’явлення',
  'Підняття об’явлення',
  'Виділення об’явлення',
  'Банери на сайті',
  'Тов-баннер',
]
check('шість незалежних послуг на вкладках', SERVICE_LABELS.every((label) => has(live, label)))
check('акція VIP у списку', has(live, 'Весняна акція на VIP'))
check('стан акції порахований із часу', has(live, 'Діє'))
check('знижка показана бейджем', has(live, '−20 %'))
check('економія на строку видна в рядку', has(live, '−30 ₴'), '149 → 119')
check('закреслена звичайна ціна', has(live, 'line-through') && has(live, '149 ₴') && has(live, '119 ₴'))
check('вікно акції надруковане за Києвом', has(live, 'Київ'))
check(
  'дії акції на місці',
  ['Змінити', 'Вимкнути', 'Продовжити', 'Завершити'].every((label) => has(live, label)),
)
check('активну акцію не пропонують видаляти', !has(live, 'Видалити'))
check('рядок показує нотатку власника', has(live, 'домовились із постачальником'))
check('журнал показує лише акції цієї послуги', has(live, 'Журнал акцій послуги') && has(live, 'Вимкнено'))
check('у журналі немає подій іншої послуги', !has(live, 'ТОП-об’явлення · −20 ₴'))
check('ціни, які вже сплатили, видно', has(live, 'Ціни, які вже сплатили') && has(live, '149 ₴ → 119 ₴'))
check('тариф іншої послуги не потрапляє в рядок VIP', !has(live, '79 ₴ → '))
check('порожній стан не показується', !has(live, 'ще немає акцій'))

// ── An empty service ──────────────────────────────────────────────────────
const empty = mod.panel(stateOf({ promotions: [topCampaign] }))
check(
  'без акцій — чесний порожній стан із кнопкою',
  has(empty, 'ще немає акцій') && has(empty, 'Створити акцію'),
)
check('чужі акції не підставляються у порожню послугу', !has(empty, 'ТОП дешевше'))

// ── The dialog: create and edit ───────────────────────────────────────────
const services = stateOf().services
const termsVip = mod.rules.termsOf(services, 'vip')
const createDraft = mod.rules.newDraft('vip')
const dialogMarkup = mod.dialog({
  mode: 'create',
  initialDraft: createDraft,
  serviceLabel: 'VIP-об’явлення',
  terms: termsVip,
  services,
  promotions: [],
})
check('діалог створення: назва й поля', has(dialogMarkup, 'Нова акція') && has(dialogMarkup, 'Назва акції'))
check('діалог: обидва типи знижки', has(dialogMarkup, 'Відсоток') && has(dialogMarkup, 'Фіксована сума'))
check('діалог: строки послуги як вибір', has(dialogMarkup, '3 дні') && has(dialogMarkup, '7 днів') && has(dialogMarkup, '30 днів'))
check('діалог: дати за київським часом', has(dialogMarkup, 'час Києва') && has(dialogMarkup, 'datetime-local'))
check('діалог: лише одна послуга', has(dialogMarkup, 'діє лише для послуги «VIP-об’явлення»'))
check(
  'діалог: попередження «що побачить покупець» із цінами',
  has(dialogMarkup, 'Що побачить покупець') && has(dialogMarkup, '149 ₴') && has(dialogMarkup, '119 ₴'),
)
check('діалог: кнопка створення', has(dialogMarkup, 'Створити акцію'))

const editDraft = mod.rules.draftFromPromotion({ ...vipCampaign, startsAt: iso(2), endsAt: iso(24 * 6) })
const editMarkup = mod.dialog({
  mode: 'edit',
  initialDraft: editDraft,
  serviceLabel: 'VIP-об’явлення',
  terms: termsVip,
  services,
  promotions: [vipCampaign],
})
check('діалог редагування: ті самі поля, інша кнопка', has(editMarkup, 'Змінити акцію') && has(editMarkup, 'Зберегти зміни'))
check('діалог редагування: обраний строк позначений', has(editMarkup, 'aria-pressed="true"'))

const tvDraft = mod.rules.newDraft('tv_banner')
const tvMarkup = mod.dialog({
  mode: 'create',
  initialDraft: tvDraft,
  serviceLabel: 'Тов-баннер',
  terms: mod.rules.termsOf(services, 'tv_banner'),
  services,
  promotions: [],
})
check(
  'тов-баннер: сім строків 1, 2, 3, 4, 5, 15, 30 днів у діалозі',
  ['1 день', '2 дні', '3 дні', '4 дні', '5 днів', '15 днів', '30 днів'].every((label) => has(tvMarkup, label)),
)

// ── B. The rules ──────────────────────────────────────────────────────────
const rules = mod.rules
check(
  'нова акція: 20 %, усі строки, вікно на тиждень',
  createDraft.discountType === 'percent' && createDraft.discountValue === '20' && createDraft.planIds.length === 0,
)
check(
  'нове вікно починається в наступну годину й триває тиждень',
  Math.abs(new Date(rules.defaultWindow().endsAt.slice(0, 16)).getTime() -
    new Date(rules.defaultWindow().startsAt.slice(0, 16)).getTime() - 7 * DAY) < DAY,
)
check('збережений стан читається у чернетку', rules.draftFromPromotion(vipCampaign).planIds[0] === 'vip-7')

const okDraft = rules.validateDraft(createDraft, { services })
check('правильна чернетка зберігається', okDraft.ok && !okDraft.error, okDraft.error)

const wrongTitle = rules.validateDraft({ ...createDraft, title: 'ok' }, { services })
check('коротка назва — помилка під полем', Boolean(wrongTitle.fieldErrors.title))

const tooMuch = rules.validateDraft({ ...createDraft, discountValue: '150' }, { services })
check('відсоток понад 100 відхилено', Boolean(tooMuch.fieldErrors.discountValue) && !tooMuch.ok)

const reversed = rules.validateDraft(
  { ...createDraft, startsAt: '2026-12-10T10:00', endsAt: '2026-12-09T10:00' },
  { services },
)
check('завершення раніше за початок відхилено', Boolean(reversed.fieldErrors.endsAt))

const staleTerm = rules.validateDraft({ ...createDraft, planIds: ['vip-999'] }, { services })
check('строк, якого немає в прайсі, не приймається', Boolean(staleTerm.fieldErrors.planIds), staleTerm.fieldErrors.planIds)

const foreignTerm = rules.validateDraft({ ...createDraft, planIds: ['top-7'] }, { services })
check('строк іншої послуги не можна привʼязати', Boolean(foreignTerm.fieldErrors.planIds) && !foreignTerm.ok)

const payload = rules.toPayload({ ...createDraft, title: '  Тест  ', discountValue: '25', planIds: ['vip-7'] })
check(
  'чернетка перетворюється в те, що чекає сервер',
  payload.serviceKey === 'vip' && payload.title === 'Тест' && payload.discountValue === 25 && payload.planIds[0] === 'vip-7',
  JSON.stringify(payload),
)

const preview = rules.previewRows(createDraft, { services, promotions: [] })
const vip7Preview = preview.rows.find((row) => row.days === 7)
check(
  'попередній перегляд: 149 → 119 і економія 30',
  vip7Preview?.basePrice === 149 && vip7Preview?.finalPrice === 119 && vip7Preview?.savings === 30,
  `${vip7Preview?.basePrice} → ${vip7Preview?.finalPrice}`,
)
check(
  'попередній перегляд рахує всі три строки',
  preview.rows.length === 3 && preview.totals.discounted === 3,
)

const bigCampaign = {
  ...vipCampaign,
  id: 'p-vip-big',
  title: 'Більша знижка',
  discountValue: 50,
  planIds: [],
  days: [],
}
const conflict = rules.previewRows(createDraft, { services, promotions: [bigCampaign] })
const conflictRow = conflict.rows.find((row) => row.days === 7)
check(
  'дві акції не додаються: видно, що інша дає більше',
  conflictRow?.betterElsewhere === true && conflictRow?.betterTitle === 'Більша знижка',
  String(conflictRow?.betterTitle),
)

const scoped = rules.previewRows({ ...createDraft, planIds: ['vip-7'] }, { services, promotions: [] })
check('обрані строки обмежують акцію', scoped.rows.length === 1 && scoped.rows[0].days === 7)

// A VIP campaign must not move a ТОП price — the shared resolver, service by service.
const vipQuote = mod.resolveAdPrice({ basePrice: 149, serviceKey: 'vip', days: 7, promotions: [vipCampaign] })
const topQuote = mod.resolveAdPrice({ basePrice: 79, serviceKey: 'top', days: 7, promotions: [vipCampaign] })
check('акція VIP знижує ціну VIP', vipQuote.finalPrice === 119, `${vipQuote.basePrice} → ${vipQuote.finalPrice}`)
check('та сама акція не чіпає ТОП', topQuote.finalPrice === 79 && topQuote.hasDiscount === false)

const endedTerms = rules.promotionTerms(topCampaign, services)
check(
  'завершена акція все ще показує свою знижку в рядку',
  endedTerms.length === 1 && endedTerms[0].savings === 20,
  JSON.stringify(endedTerms[0]),
)

const ordered = rules.promotionsOf([topCampaign, vipCampaign], 'vip')
check('список послуги містить лише її акції', ordered.length === 1 && ordered[0].id === 'p-vip')
check('стан порахований із вікна', ordered[0].status === 'active' && ordered[0].label === 'Діє')
check('лічильник послуги', rules.serviceCounts([topCampaign, vipCampaign], 'vip').active === 1)
check('область дії — «усі строки», коли нічого не обрано', rules.scopeLabel(topCampaign) === 'усі строки')
check('область дії — конкретний строк', rules.scopeLabel(vipCampaign) === '7 днів')

const journal = rules.eventsForService(
  [
    { promotionId: 'p-vip', type: 'created', payload: { promotion: 'VIP-об’явлення · −20 %' } },
    { promotionId: 'p-top', type: 'created', payload: { promotion: 'ТОП-об’явлення · −20 ₴' } },
    { promotionId: 'gone', type: 'updated', payload: { promotion: 'VIP-об’явлення · −10 %' } },
  ],
  [vipCampaign, topCampaign],
  'vip',
)
check('журнал послуги: її події та події видаленої акції', journal.length === 2, String(journal.length))

// The service payload mapped the way the panel maps it after every save.
const mapped = mod.readAdminPayload({
  now: iso(0),
  promotions: [vipCampaign],
  services,
  counts: { active: 1 },
  events: [],
  snapshots: [snapshotRow],
  extra: 'ignored',
})
check(
  'відповідь сервера читається у стан панелі',
  mapped.promotions.length === 1 && mapped.services.length === 6 && mapped.now && mapped.counts.active === 1,
)

// ===========================================================================
// C — the routes the panel writes through
// ===========================================================================

const PORT = 4239
const BASE = `http://127.0.0.1:${PORT}/api`
const SANDBOX = mkdtempSync(join(tmpdir(), 'ads-promotions-panel-e2e-'))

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
const readDb = () => JSON.parse(readFileSync(join(SANDBOX, 'db.json'), 'utf8'))

const server = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stderr.on('data', (chunk) => process.stderr.write(chunk))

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

/** A Kyiv wall clock moment `offsetHours` from now — exactly what a field sends. */
function kyivMoment(offsetHours) {
  const date = new Date(Date.now() + offsetHours * HOUR)
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const map = {}
  for (const part of parts) if (part.type !== 'literal') map[part.type] = part.value
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`
}

const offerOf = (payload, service, days) =>
  (payload?.offers?.[service]?.tariffs || []).find((row) => Number(row.days) === Number(days)) || null

let failed = 0
try {
  let ready = false
  for (let i = 0; i < 80; i += 1) {
    try {
      const probe = await fetch(`${BASE}/ad-promotions`)
      if (probe.ok) {
        ready = true
        break
      }
    } catch {
      /* not yet */
    }
    await sleep(300)
  }
  if (!ready) throw new Error('server did not start')

  const captured = readDb()
  const base = await call('/ad-promotions')
  const vipBase = offerOf(base.data, 'vip', 7)
  const topBase = offerOf(base.data, 'top', 7)
  check('прайс VIP 7 днів читається', Boolean(vipBase), String(vipBase?.basePrice))
  check('прайс ТОП 7 днів читається', Boolean(topBase), String(topBase?.basePrice))

  const captcha = await call('/captcha')
  const login = await call('/admin/login', {
    method: 'POST',
    body: { password: CONFIG.password, captchaId: captcha.data?.id, captchaAnswer: '1' },
  })
  const token = login.data?.token
  check('вхід у панель', Boolean(token), String(login.status))

  const anonymous = await call('/admin/ad-promotions', {
    method: 'POST',
    body: { serviceKey: 'vip', title: 'Без токена', discountType: 'percent', discountValue: 10, planIds: [], startsAt: kyivMoment(1), endsAt: kyivMoment(48) },
  })
  check('без токена акцію не створити', anonymous.status === 401, String(anonymous.status))

  const create = (body) => call('/admin/ad-promotions', { method: 'POST', token, body })

  // --- VIP, 20 % on 7 days only -------------------------------------------
  const percentOff = Math.round((vipBase.basePrice * 20) / 100)
  const vip = await create({
    serviceKey: 'vip',
    title: 'Перевірка VIP',
    discountType: 'percent',
    discountValue: 20,
    planIds: ['vip-7'],
    startsAt: kyivMoment(-1),
    endsAt: kyivMoment(48),
  })
  const vipId = vip.data?.promotion?.id
  check('акцію VIP створено через панель', vip.status === 201 && Boolean(vipId), `${vip.status} ${vip.data?.error || ''}`)
  check('відповідь містить свіжий стан панелі', Array.isArray(vip.data?.services) && (vip.data?.promotions || []).length > 0)

  const afterVip = await call('/ad-promotions')
  const vipNow = offerOf(afterVip.data, 'vip', 7)
  check(
    'акційна ціна діє одразу',
    vipNow?.finalPrice === vipBase.basePrice - percentOff && vipNow?.discountAmount === percentOff,
    `${vipNow?.basePrice} → ${vipNow?.finalPrice}`,
  )
  const vipOther = offerOf(afterVip.data, 'vip', 3)
  check('інший строк VIP не змінився', vipOther?.finalPrice === vipOther?.basePrice)
  const topBefore = offerOf(afterVip.data, 'top', 7)
  check('акція VIP не змінила ТОП', topBefore?.finalPrice === topBase.basePrice)

  // --- ТОП, its own campaign ----------------------------------------------
  const topFixed = Math.min(20, topBase.basePrice)
  const top = await create({
    serviceKey: 'top',
    title: 'Перевірка ТОП',
    discountType: 'fixed',
    discountValue: 20,
    planIds: [],
    startsAt: kyivMoment(-1),
    endsAt: kyivMoment(48),
  })
  const topId = top.data?.promotion?.id
  const afterTop = await call('/ad-promotions')
  check(
    'акція ТОП знижує лише ТОП',
    offerOf(afterTop.data, 'top', 7)?.finalPrice === topBase.basePrice - topFixed &&
      offerOf(afterTop.data, 'vip', 7)?.finalPrice === vipBase.basePrice - percentOff,
  )

  // --- Pause, resume -------------------------------------------------------
  const paused = await call(`/admin/ad-promotions/${vipId}/pause`, { method: 'POST', token, body: {} })
  check('вимкнення акції', paused.status === 200 && paused.data?.promotion?.status === 'paused', String(paused.status))
  const afterPause = await call('/ad-promotions')
  check('вимкнена акція не діє', offerOf(afterPause.data, 'vip', 7)?.finalPrice === vipBase.basePrice)
  check('вимкнення VIP не чіпає ТОП', offerOf(afterPause.data, 'top', 7)?.finalPrice === topBase.basePrice - topFixed)

  const resumed = await call(`/admin/ad-promotions/${vipId}/resume`, { method: 'POST', token, body: {} })
  check('увімкнення акції', resumed.status === 200 && resumed.data?.promotion?.status === 'active')
  const afterResume = await call('/ad-promotions')
  check('знижка повернулася', offerOf(afterResume.data, 'vip', 7)?.finalPrice === vipBase.basePrice - percentOff)

  // --- A second VIP campaign: one discount, the better one -----------------
  const better = await create({
    serviceKey: 'vip',
    title: 'Перевірка VIP — більша',
    discountType: 'percent',
    discountValue: 40,
    planIds: ['vip-7'],
    startsAt: kyivMoment(-1),
    endsAt: kyivMoment(24),
  })
  const betterId = better.data?.promotion?.id
  const afterBetter = await call('/ad-promotions')
  const doubled = offerOf(afterBetter.data, 'vip', 7)
  check(
    'дві акції не додаються — діє більша',
    doubled?.finalPrice === vipBase.basePrice - Math.round((vipBase.basePrice * 40) / 100) &&
      doubled?.promotionTitle === 'Перевірка VIP — більша',
    `${doubled?.finalPrice} ${doubled?.promotionTitle}`,
  )

  const quote = await call('/ad-promotions/quote?service=vip&days=7')
  check('точкова ціна покупки збігається зі списком', quote.data?.finalPrice === doubled?.finalPrice)

  // --- Ending early --------------------------------------------------------
  const ended = await call(`/admin/ad-promotions/${betterId}/end`, { method: 'POST', token, body: {} })
  check('дострокове завершення', ended.status === 200 && ended.data?.promotion?.status === 'ended')
  const afterEnd = await call('/ad-promotions')
  check(
    'після завершення діє попередня акція, а не обидві',
    offerOf(afterEnd.data, 'vip', 7)?.finalPrice === vipBase.basePrice - percentOff,
    String(offerOf(afterEnd.data, 'vip', 7)?.finalPrice),
  )

  // --- Extending -----------------------------------------------------------
  const beforeExtend = (await call('/admin/ad-promotions', { token })).data?.promotions?.find((row) => row.id === vipId)
  const extended = await call(`/admin/ad-promotions/${vipId}/extend`, {
    method: 'POST',
    token,
    body: { days: 3 },
  })
  const extendedRow = extended.data?.promotions?.find((row) => row.id === vipId)
  const grew = new Date(extendedRow?.endsAt).getTime() - new Date(beforeExtend?.endsAt).getTime()
  check(
    'продовження додає дні до завершення',
    extended.status === 200 && Math.abs(grew - 3 * DAY) < HOUR,
    `${Math.round(grew / HOUR)} год`,
  )
  check('продовжена акція діє', extendedRow?.status === 'active')

  // --- Editing -------------------------------------------------------------
  const edited = await call(`/admin/ad-promotions/${vipId}`, {
    method: 'PATCH',
    token,
    body: { title: 'Перевірка VIP — змінено', discountValue: 30, planIds: ['vip-3', 'vip-7'] },
  })
  const editedRow = edited.data?.promotions?.find((row) => row.id === vipId)
  check(
    'редагування акції зберігається',
    edited.status === 200 && editedRow?.title === 'Перевірка VIP — змінено' && editedRow?.days?.length === 2,
    JSON.stringify(editedRow?.days),
  )
  const afterEdit = await call('/ad-promotions')
  check(
    'нова знижка діє для обох обраних строків',
    offerOf(afterEdit.data, 'vip', 7)?.finalPrice === vipBase.basePrice - Math.round((vipBase.basePrice * 30) / 100) &&
      offerOf(afterEdit.data, 'vip', 3)?.discountAmount > 0,
  )

  // --- Refusals ------------------------------------------------------------
  const badWindow = await create({
    serviceKey: 'vip',
    title: 'Погане вікно',
    discountType: 'percent',
    discountValue: 10,
    planIds: [],
    startsAt: kyivMoment(48),
    endsAt: kyivMoment(1),
  })
  check('сервер відхиляє перевернуте вікно', badWindow.status === 400 && Boolean(badWindow.data?.error), String(badWindow.status))

  const badPercent = await create({
    serviceKey: 'vip',
    title: 'Поганий відсоток',
    discountType: 'percent',
    discountValue: 150,
    planIds: [],
    startsAt: kyivMoment(-1),
    endsAt: kyivMoment(24),
  })
  check('сервер відхиляє відсоток понад 100', badPercent.status === 400, String(badPercent.status))

  const deleteActive = await call(`/admin/ad-promotions/${vipId}`, { method: 'DELETE', token })
  check('активну акцію не видаляють — спершу вимикають', deleteActive.status === 409, String(deleteActive.status))

  const scheduled = await create({
    serviceKey: 'vip',
    title: 'Ще не почалася',
    discountType: 'percent',
    discountValue: 10,
    planIds: [],
    startsAt: kyivMoment(24),
    endsAt: kyivMoment(72),
  })
  const scheduledId = scheduled.data?.promotion?.id
  check('запланована акція не діє зараз', scheduled.data?.promotion?.status === 'scheduled')
  const deleteScheduled = await call(`/admin/ad-promotions/${scheduledId}`, { method: 'DELETE', token })
  check('заплановану акцію можна видалити', deleteScheduled.status === 200, String(deleteScheduled.status))
  const gone = (deleteScheduled.data?.promotions || []).some((row) => row.id === scheduledId)
  check('видаленої акції більше немає', !gone)

  // --- Nothing else moved --------------------------------------------------
  const after = readDb()
  const same = (key) => JSON.stringify(captured[key] || []) === JSON.stringify(after[key] || [])
  check('прайс не переписано акціями', same('promotionTariffs') && same('promotionPricing'))
  check('тарифні плани й підписки не змінилися', same('tariffPlans') && same('tariffSubscriptions'))
  check('квитанції не змінилися', same('orderReceipts'))
  check('замовлення та платежі не змінилися', same('orders') && same('payments') && same('paymentRequests'))
  check(
    'журнал акцій поповнився без порожніх рядків',
    (after.adPromotionEvents || []).length >= 6 &&
      (after.adPromotionEvents || []).every((row) => Boolean(row.type) && Boolean(row.at)),
    String((after.adPromotionEvents || []).length),
  )
} catch (error) {
  failed = 1
  console.log(`❌ ${error.message}`)
} finally {
  server.kill('SIGTERM')
  rmSync(SANDBOX, { recursive: true, force: true })
  rmSync(workDir, { recursive: true, force: true })
}

const passed = results.filter((row) => row.ok).length
console.log(`\n${passed}/${results.length} перевірок пройдено`)
process.exit(failed || passed !== results.length ? 1 : 0)
