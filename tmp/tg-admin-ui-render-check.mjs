// Temporary check for the Telegram admin screen (task 4 of the notification
// wave): does the page draw the ENV token state, the six business event
// switches, the connection check, the test button and the delivery log — and
// does every state read correctly without a browser and without db.json?
//
//   node tmp/tg-admin-ui-render-check.mjs
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { build } from 'esbuild'

const SETTINGS = {
  id: 'telegram',
  enabled: true,
  configured: true,
  reason: '',
  tokenEnvName: 'TELEGRAM_BOT_TOKEN',
  tokenSet: true,
  tokenPreview: '••••TEST',
  tokenSource: 'env',
  legacyTokenPresent: false,
  adminChatId: '987654321',
  chatIdSource: 'settings',
  retryLimit: 6,
  retryBackoffMs: 60000,
  lastCheckAt: '2026-11-28T10:00:00.000Z',
  lastCheckOk: true,
  updatedAt: '2026-11-28T10:00:00.000Z',
  notifyOnVip: true,
  notifyOnTop: true,
  notifyOnBoost: true,
  notifyOnTopup: true,
  notifyOnRegistration: true,
  notifyOnBanner: false,
  notifyOnOrder: true,
  notifyOnReceipt: true,
  notifyOnApprove: true,
  notifyOnReject: true,
  notifyOnExpiry: false,
}

const STATUS = {
  settings: SETTINGS,
  ready: true,
  reason: '',
  queue: { queued: 1, retry: 0, sending: 0, sent: 4, failed: 1, muted: 0, waiting: 1, skipped: 2, total: 7 },
  journal: { sent: 4, failed: 1, skipped: 2, total: 7 },
  retry: { limit: 6, base: 60000 },
  lastSent: null,
  lastProblem: {
    id: 'q-2',
    type: 'banner_purchase',
    status: 'failed',
    text: '🖼️ Куплено рекламний банер',
    attempts: 6,
    error: 'Telegram відхилив токен бота',
    createdAt: '2026-11-28T09:00:00.000Z',
  },
  recent: [
    {
      id: 'q-1',
      type: 'vip_purchase',
      status: 'sent',
      text: '👑 Куплено VIP-розміщення\n\nОголошення: iPhone 15 Pro',
      attempts: 1,
      error: '',
      createdAt: '2026-11-28T09:30:00.000Z',
      sentAt: '2026-11-28T09:30:05.000Z',
    },
  ],
  lastCheck: { at: '2026-11-28T10:00:00.000Z', ok: true },
  runtime: {
    running: false,
    lastTickAt: '2026-11-28T10:05:00.000Z',
    lastSentAt: '2026-11-28T09:30:05.000Z',
    intervalMs: 20000,
    delivered: 4,
    failed: 1,
  },
}

const LOG = {
  total: 7,
  counts: { sent: 4, failed: 1, skipped: 2 },
  rows: [
    {
      id: 'n-1',
      eventType: 'vip_purchase',
      dedupeKey: 'vip_purchase:promo-1',
      entityType: 'promotion',
      entityId: 'promo-1',
      userId: 'u-1',
      title: 'Куплено VIP-розміщення',
      text: '👑 Куплено VIP-розміщення\n\nКористувач: Олена Ковальчук\nСума: 150 ₴',
      status: 'sent',
      attempts: 1,
      lastError: '',
      telegramMessageId: '4242',
      orderId: 'MKT-100001',
      receiptId: 'r-1',
      noticeId: 'nn-1',
      createdAt: '2026-11-28T09:30:00.000Z',
      sentAt: '2026-11-28T09:30:05.000Z',
    },
    {
      id: 'n-2',
      eventType: 'banner_purchase',
      dedupeKey: 'banner_purchase:bo-2',
      entityType: 'bannerOrder',
      entityId: 'bo-2',
      userId: 'u-2',
      title: 'Куплено рекламний банер',
      text: '🖼️ Куплено рекламний банер\n\nРозміщення: головна, 5 днів',
      status: 'failed',
      attempts: 6,
      lastError: 'Telegram відхилив токен бота. Перевірте змінну середовища TELEGRAM_BOT_TOKEN',
      telegramMessageId: '',
      orderId: 'TBN-100002',
      receiptId: '',
      noticeId: 'nn-2',
      createdAt: '2026-11-28T09:00:00.000Z',
      sentAt: '',
    },
    {
      id: 'n-3',
      eventType: 'user_registered',
      dedupeKey: 'user_registered:u-9',
      entityType: 'user',
      entityId: 'u-9',
      userId: 'u-9',
      title: 'Новий користувач на сайті',
      text: '🆕 Новий користувач\n\nНікнейм: @olena_k',
      status: 'skipped',
      attempts: 0,
      lastError: '',
      telegramMessageId: '',
      orderId: '',
      receiptId: '',
      noticeId: 'nn-3',
      createdAt: '2026-11-27T18:00:00.000Z',
      sentAt: '',
    },
  ],
}

const ERRORS = [
  {
    id: 'e-1',
    journalId: 'n-2',
    eventType: 'banner_purchase',
    kind: 'delivery',
    attempt: 6,
    error: 'Telegram відхилив токен бота. Перевірте змінну середовища TELEGRAM_BOT_TOKEN',
    at: '2026-11-28T09:00:10.000Z',
  },
]

const entry = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import TelegramSettingsPanel from './src/features/admin/TelegramSettingsPanel.jsx'
import TelegramNotifyLog from './src/features/admin/TelegramNotifyLog.jsx'

const SETTINGS = ${JSON.stringify(SETTINGS)}
const STATUS = ${JSON.stringify(STATUS)}
const LOG = ${JSON.stringify(LOG)}
const ERRORS = ${JSON.stringify(ERRORS)}

export const renderPanel = (settings = SETTINGS, status = STATUS) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(TelegramSettingsPanel, { initialSettings: settings, initialStatus: status }))
  )

export const renderLoading = () =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(TelegramSettingsPanel)))

export const renderLog = (log = LOG, errors = ERRORS) =>
  renderToStaticMarkup(React.createElement(TelegramNotifyLog, { initialLog: log, initialErrors: errors }))
`

const dir = mkdtempSync(join(tmpdir(), 'tg-admin-ui-'))
const outfile = join(dir, 'bundle.mjs')
await build({
  stdin: { contents: entry, resolveDir: process.cwd(), loader: 'jsx', sourcefile: 'entry.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  logLevel: 'silent',
})

const mod = await import(pathToFileURL(outfile).href)

let failures = 0
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
  if (!ok) failures += 1
}

const panel = mod.renderPanel()
const log = mod.renderLog()

console.log('\n— Connection, token and test —')
check('the page is the Telegram bot screen', panel.includes('Telegram-бот'))
check('the token is reported as an ENV variable', panel.includes('TELEGRAM_BOT_TOKEN'))
check('the token state is shown, masked', panel.includes('••••TEST') && panel.includes('задано'))
check('there is no token input any more', !panel.includes('type="password"'))
check('the chat id is editable', panel.includes('987654321'))
check('the connection check exists', panel.includes('Перевірити з’єднання'))
check(
  'the test-message button exists',
  panel.includes('Надіслати тестове повідомлення адміністратору')
)
check('the ID discovery button exists', panel.includes('Дізнатися мій ID'))
check('the queue card is drawn', panel.includes('Черга надсилань') && panel.includes('Надіслати зараз'))
check('the page is not left in its skeleton', panel.includes('Про що повідомляти'))

console.log('\n— Per-event switches —')
const LABELS = [
  'VIP-розміщення',
  'ТОП-розміщення',
  'Підняття в ТОП',
  'Поповнення балансу',
  'Новий користувач',
  'Рекламний банер',
  'Нове замовлення',
  'Квитанція на перевірку',
  'Оплату підтверджено',
  'Оплату відхилено',
  'Тариф завершився',
]
for (const label of LABELS) check(`switch «${label}»`, panel.includes(label))
const offCount = (panel.match(/aria-pressed="false"/g) || []).length
check('a switched-off event is drawn as off (2 of 11)', offCount === 2, `${offCount} off`)
check('the groups are named', panel.includes('Реклама, баланс і реєстрація') && panel.includes('Тарифи'))

console.log('\n— Delivery log —')
check('the log is on the same page', panel.includes('Журнал доставки'))
check('a delivered row says so', log.includes('надіслано'))
check('a failed row says so and carries the reason', log.includes('помилка') && log.includes('Telegram відхилив токен бота'))
check('a skipped row says so', log.includes('пропущено'))
check('every event is named in Ukrainian', log.includes('VIP-розміщення') && log.includes('Рекламний банер') && log.includes('Новий користувач'))
check('attempts are spelled out', log.includes('6 спроб') && log.includes('1 спроба'))
check("Telegram's message id is kept", log.includes('4242'))
check('the order a notice is about is shown', log.includes('TBN-100002'))
check('a failed row carries a resend button', log.includes('Ще раз'))
const resent = (log.match(/Ще раз/g) || []).length
check('the delivered row does not offer a resend', resent === 2, `${resent} buttons for 3 rows`)
check('the status filter is drawn', log.includes('Усі стани') && log.includes('надіслано') && log.includes('вимкнено'))
check('the event filter is drawn', log.includes('Усі події') && log.includes('Поповнення балансу'))
check('the counters are drawn', log.includes('усього') && log.includes('4 надіслано'))
check('the failure journal is folded away with its count', log.includes('Журнал помилок надсилання (1)'))

console.log('\n— States —')
const noToken = mod.renderPanel(
  { ...SETTINGS, enabled: false, tokenSet: false, tokenPreview: '', tokenSource: '', legacyTokenPresent: true, lastCheckOk: false },
  null
)
check('a missing token is explained, not hidden', noToken.includes('не задано') && noToken.includes('змінні середовища сервера'))
check('a legacy token in db.json is flagged', noToken.includes('старий токен'))
check('the bot reads as disconnected', noToken.includes('Бот не підключено'))
check('the loading skeleton still exists', mod.renderLoading().includes('animate-pulse'))

const emptyLog = mod.renderLog({ total: 0, counts: {}, rows: [] }, [])
check('an empty journal says so', emptyLog.includes('Журнал порожній'))
check('no failure journal when there are no failures', !emptyLog.includes('Журнал помилок надсилання'))

console.log('\n— Mobile: no horizontal scroll —')
for (const [name, html] of [
  ['panel', panel],
  ['log', log],
]) {
  check(`${name}: no table layout`, !/<table|<thead|<tr/.test(html))
  check(`${name}: no horizontal scroller`, !/overflow-x-auto|overflow-x-scroll/.test(html))
  check(`${name}: no wide fixed row`, !/min-w-\[\d{3,}px\]|w-\[\d{3,}px\]/.test(html))
}

console.log(`\n${failures ? `${failures} check(s) failed` : 'all checks passed'}`)
process.exit(failures ? 1 : 0)
