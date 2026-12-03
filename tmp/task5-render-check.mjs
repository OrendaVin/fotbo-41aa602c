// Крок 5 — те, що бачить покупець, коли власник зупинив прийом оплати.
//
//   node tmp/task5-render-check.mjs
//
// Перевіряються обіцянки саме цього кроку:
//   1. закрита сторінка оплати не друкує НІ ОДНОЇ цифри картки й не пропонує
//      «я переказав(ла)» чи квитанцію — тільки причину;
//   2. відкрита сторінка друкує картку з копії замовлення (вона ж — з панелі);
//   3. «оплату надіслано на перевірку» лишається видимим навіть тоді, коли
//      власник зупинив нові перекази;
//   4. пошук замовлення не малює посилання «Оплатити», поки прийом закритий;
//   5. блок реквізитів у закритому режимі не має жодного CopyField із цифрами;
//   6. сервіс розрізняє «закрито» і «не достукалися» (друге — ok: false).
//
// Мережа потрібна лише частині 6 — там піднімається справжній сервер.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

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
const has = (markup, text) => String(markup || '').includes(text)
const digits = (markup) => String(markup || '').replace(/[^\d]/g, '')

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Pay from './src/features/advertising/ProductBannerPayPage.jsx'
import Status from './src/features/advertising/BannerOrderStatusPage.jsx'
import Requisites from './src/features/payment/PaymentRequisitesBlock.jsx'
import { AuthProvider } from './src/store/authStore.jsx'

const page = (node) => renderToStaticMarkup(React.createElement(MemoryRouter, null, node))

export const payMarkup = (props) =>
  page(React.createElement(AuthProvider, null, React.createElement(Pay, props)))

export const statusMarkup = (props) =>
  page(React.createElement(AuthProvider, null, React.createElement(Status, props)))

export const requisitesMarkup = (props) => page(React.createElement(Requisites, props))
`

const workDir = mkdtempSync(join(tmpdir(), 'task5-render-'))
const bundlePath = join(workDir, 'harness.mjs')
await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'harness.jsx' },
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
const ui = await import(pathToFileURL(bundlePath).href)
console.error = quiet

const NOW = Date.now()
const iso = (offset) => new Date(NOW + offset).toISOString()

const CARD = '5355571416841005'
const PRETTY = '5355 5714 1684 1005'
const NOTICE =
  'Прийом оплати реклами тимчасово зупинено. Нові замовлення зараз не приймаються — напишіть нам, і ми підкажемо, коли оплата відкриється знову.'

const ORDER = {
  id: 'bo-5',
  orderNumber: 'TBN-100555',
  serviceLabel: 'Тов-баннер',
  customerName: 'ФОП Перевірка',
  phone: '+380 (67) 111-22-33',
  email: 'step5@example.com',
  termDays: 7,
  basePrice: 900,
  discountAmount: 0,
  totalPrice: 900,
  desktopImageUrl: '/uploads/1796068658664-0c97a51a.png',
  mobileImageUrl: '/uploads/1796068658664-0c97a51a.png',
  targetUrl: 'https://example.com/promo',
  status: 'pending_payment',
  createdAt: iso(-60 * 60 * 1000),
}

const OPEN_PAYMENT = {
  enabled: true,
  serviceName: 'MARKET.COM.UA',
  currency: 'UAH',
  source: 'order',
  frozenAt: iso(-60 * 60 * 1000),
  recipientName: 'Market',
  bankName: 'monobank',
  cardNumber: PRETTY,
  iban: '',
  instructions: '1. Перекажіть суму\n2. Вкажіть номер замовлення',
  instructionLines: ['Перекажіть суму', 'Вкажіть номер замовлення'],
}

const CLOSED_PAYMENT = {
  enabled: false,
  serviceName: 'MARKET.COM.UA',
  currency: 'UAH',
  notice: NOTICE,
  hasFrozenCopy: true,
  frozenAt: iso(-60 * 60 * 1000),
}

console.log('Сторінка оплати — прийом оплати відкрито')

const open = ui.payMarkup({
  initialPayload: { now: iso(0), order: ORDER, payment: OPEN_PAYMENT, paymentsOpen: true },
})
check('картка надрукована', has(open, PRETTY) || has(open, CARD))
check('отримувач надрукований', has(open, 'Market'))
check('кнопка «Я переказав(ла)» є', has(open, 'Я переказав'))
check('призначення платежу є', has(open, 'Призначення платежу'))
check('квитанцію можна надіслати', has(open, 'Квитанція про оплату'))

console.log('\nСторінка оплати — прийом оплати зупинено')

const closed = ui.payMarkup({
  initialPayload: { now: iso(0), order: ORDER, payment: CLOSED_PAYMENT, paymentsOpen: false },
})
check('сторінка каже, що прийом зупинено', has(closed, 'Прийом оплати'))
check('причина надрукована', has(closed, 'тимчасово зупинено'))
check('номера картки немає', !digits(closed).includes(CARD), digits(closed).slice(0, 40))
check('маскованого номера теж немає', !has(closed, '••••'))
check('кнопки «Я переказав(ла)» немає', !has(closed, 'Я переказав'))
check('завантаження квитанції немає', !has(closed, 'Квитанція про оплату'))
check('призначення платежу не пропонується', !has(closed, 'Призначення платежу'))
check('покупець бачить, що копія реквізитів збережена', has(closed, 'збережено в замовленні'))
check('номер замовлення на місці', has(closed, 'TBN-100555'))
check('сума на місці', has(closed, '900 ₴'))
check('можна перевірити стан', has(closed, 'Перевірити'))
check('можна закрити замовлення', has(closed, 'Скасувати замовлення'))

console.log('\nСторінка оплати — переказ уже на перевірці, а прийом закрито')

const reviewClosed = ui.payMarkup({
  initialPayload: {
    now: iso(0),
    order: {
      ...ORDER,
      claim: { at: iso(-10 * 60 * 1000), method: 'card' },
      receipt: {
        fileName: 'slip.png',
        originalName: 'kvitancya.png',
        mimeType: 'image/png',
        size: 1000,
        uploadedAt: iso(-10 * 60 * 1000),
      },
    },
    payment: CLOSED_PAYMENT,
    paymentsOpen: false,
  },
})
check('стан «на перевірці» не загубився', has(reviewClosed, 'перевірку'))
check('і картки при цьому немає', !digits(reviewClosed).includes(CARD))

console.log('\nПошук замовлення — посилання на оплату')

const statusOpen = ui.statusMarkup({
  initialResult: {
    now: iso(0),
    order: ORDER,
    payment: OPEN_PAYMENT,
    paymentsOpen: true,
    accessToken: 'key',
  },
})
check('відкрито: є «Оплатити»', has(statusOpen, 'Оплатити'))

const statusClosed = ui.statusMarkup({
  initialResult: {
    now: iso(0),
    order: ORDER,
    payment: CLOSED_PAYMENT,
    paymentsOpen: false,
    accessToken: 'key',
  },
})
check('закрито: посилання «Оплатити» зникло', !has(statusClosed, 'Оплатити'))
check('закрито: причина названа', has(statusClosed, 'зупинено'))
check('закрито: картки немає', !digits(statusClosed).includes(CARD))

console.log('\nБлок реквізитів окремо')

const blockClosed = ui.requisitesMarkup({
  closed: true,
  notice: NOTICE,
  amount: 900,
  settings: { cardNumber: PRETTY, recipientName: 'Market' },
})
check('закритий блок: жодної картки', !digits(blockClosed).includes(CARD))
check('закритий блок: причина', has(blockClosed, 'зупинено'))
check('закритий блок: сума названа', has(blockClosed, '900'))

const blockOpen = ui.requisitesMarkup({
  settings: { cardNumber: PRETTY, recipientName: 'Market', bankName: 'monobank' },
  amount: 900,
})
check('відкритий блок: картка на місці', has(blockOpen, PRETTY))
check('відкритий блок: отримувач', has(blockOpen, 'Market'))

// ---------------------------------------------------------------------------
// Сервіс: «закрито» ≠ «не достукалися»
// ---------------------------------------------------------------------------

console.log('\nСервіс реквізитів')

const serviceWork = mkdtempSync(join(tmpdir(), 'task5-service-'))
const servicePath = join(serviceWork, 'service.mjs')
await build({
  stdin: {
    contents: `export { getPublicBannerPaymentSettings, readPublicBannerPaymentSettings } from './src/services/bannerPaymentSettingsApi.js'`,
    resolveDir: ROOT,
    loader: 'js',
    sourcefile: 'service.js',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node18',
  packages: 'external',
  outfile: servicePath,
  logLevel: 'silent',
})
const service = await import(pathToFileURL(servicePath).href)

// Nothing is listening on this port: the request cannot reach a server at all.
const unreachable = await service.readPublicBannerPaymentSettings()
check('недоступний сервер → ok: false', unreachable.ok === false)
check('недоступний сервер → картки немає', !unreachable.settings.cardNumber)

const DB = 'db.json'
const BACKUP = readFileSync(DB, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const PORT = String(5000 + Math.floor(Math.random() * 60))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT, NODE_ENV: 'production', TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stderr.on('data', (chunk) => {
  const line = String(chunk)
  if (!/ExperimentalWarning|DeprecationWarning/.test(line)) process.stderr.write(line)
})

try {
  let up = false
  for (let i = 0; i < 80 && !up; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/api/banner-payment-settings`)
      up = res.status < 500
    } catch {
      await new Promise((r) => setTimeout(r, 250))
    }
  }
  check('сервер піднявся', up)

  const live = await fetch(`http://127.0.0.1:${PORT}/api/banner-payment-settings`).then((r) => r.json())
  check('живі реквізити віддають картку', Boolean(live.cardNumber))
  check('живі реквізити відкриті', live.enabled === true)
} catch (error) {
  failures += 1
  console.error('ПОМИЛКА:', error?.message || error)
} finally {
  server.kill('SIGKILL')
  writeFileSync(DB, BACKUP)
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
