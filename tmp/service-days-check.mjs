// Перевірка виправлення «Cannot read properties of null (reading 'days')» на
// сторінці оплати послуги (/payment/tier/:id).
//
//   node tmp/service-days-check.mjs
//
// Що саме доводиться, і чому саме так:
//
//   1. ПРИЧИНА. Сторінка оплати спитала в сервера «чи є вже відкрита заявка на
//      це оголошення» — і одразу прочитала в неї строк (`open.days`). Коли
//      заявки немає (звичайний випадок: щойно обрали VIP), відповідь — null, і
//      читання `.days` у ній і було тим винятком. Тут це відтворено буквально:
//      старий вираз кидає, новий — ні.
//   2. СТРОК. Строк оплати береться з налаштувань/прайсу власника, коли адреса
//      його не називає, і з адреси, коли називає. Перевіряється на живому
//      сервері (у копії проєкту): 30 днів у адресі → 30 днів і ціна 30 днів;
//      без строку → строк із налаштувань; сміття в адресі → без 500.
//   3. КВИТАНЦІЯ. Компонент квитанції рендериться (react-dom/server) із
//      реальною відповіддю сервера — без заявки і з заявкою, у якої свій строк.
//      Друкований строк = строк заявки, а не типовий строк ряду.
//
// Дані власника не змінюються: сервер працює в тимчасовій копії проєкту.

import { spawn } from 'child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  symlinkSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { dirname, join, resolve } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = process.env.CHECK_PORT || 4247
const BASE = `http://127.0.0.1:${PORT}/api`
const SANDBOX = mkdtempSync(join(tmpdir(), 'service-days-'))

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------------------
// 1. Причина: null замість заявки
// ---------------------------------------------------------------------------
console.log('\n[1] Першопричина — читання строку у відповіді, якої немає')

const { safeTerm, normalizeServiceQuote, termOf } = await import(
  pathToFileURL(join(ROOT, 'src/features/payment/serviceCheckout.js')).href
)

// `openListingPayment()` віддає null, коли відкритих заявок немає.
const open = null
let oldCodeThrew = false
try {
  // Рівно той вираз, що стояв на сторінці до виправлення.
  void (safeTerm(open.days) || safeTerm(open.durationDays))
} catch (error) {
  oldCodeThrew = /null/.test(String(error?.message)) && /days/.test(String(error?.message))
}
check('старий вираз падав саме на «reading \'days\'»', oldCodeThrew)
check('новий вираз повертає 0 замість падіння', safeTerm(open?.days) === 0)

const source = readFileSync(join(ROOT, 'src/features/payment/ServiceCheckoutPage.jsx'), 'utf8')
check('на сторінці не лишилось жодного `open.days`', !/\bopen\.days\b/.test(source))
check('на сторінці строк читається через `open?.days`', /safeTerm\(open\?\.days\)/.test(source))

// ---------------------------------------------------------------------------
// 2. Нормалізатор рахунку
// ---------------------------------------------------------------------------
console.log('\n[2] Нормалізатор рахунку — завжди повний об’єкт або null')

check('null → null', normalizeServiceQuote(null) === null)
check('порожній об’єкт → null-поля, але строк 7', normalizeServiceQuote({})?.durationDays === 7)
check('сміттєвий строк у рахунку → строк із адреси', normalizeServiceQuote({ days: 'abc' }, { fallbackDays: 14 })?.durationDays === 14)
check('строк сервера має приоритет над адресою', normalizeServiceQuote({ durationDays: 30 }, { fallbackDays: 7 })?.durationDays === 30)
check('рядковий строк сервера читається', normalizeServiceQuote({ durationDays: '30' })?.durationDays === 30)
check('строк у знімку (meta.days) читається', normalizeServiceQuote({ meta: { days: 3 } })?.durationDays === 3)
check(
  'сума, базова ціна й знижка — числа, не NaN',
  Number.isFinite(normalizeServiceQuote({ amount: '149', basePrice: null, discountAmount: 'x' })?.amount),
)
check('від’ємна сума не проходить', normalizeServiceQuote({ amount: -50 })?.amount === 0)
check('termOf рахує з meta.days', termOf({ meta: { days: 5 } }) === 5)

// ---------------------------------------------------------------------------
// 3. Сервер у копії проєкту
// ---------------------------------------------------------------------------
console.log('\n[3] Живий сервер: строк із налаштувань і з адреси')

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

const DB_PATH = join(SANDBOX, 'db.json')
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDb = (db) => writeFileSync(DB_PATH, JSON.stringify(db, null, 2))

const server = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
server.stderr.on('data', (chunk) => (serverErrors += chunk.toString()))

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

try {
  let ready = false
  for (let i = 0; i < 80; i += 1) {
    try {
      const probe = await fetch(`${BASE}/promotion-pricing`)
      if (probe.ok) {
        ready = true
        break
      }
    } catch {
      /* not up yet */
    }
    await sleep(300)
  }
  if (!ready) throw new Error(`сервер не піднявся: ${serverErrors.slice(0, 400)}`)

  const startDb = readDb()
  const settings = startDb.promotionSettings?.[0] || {}
  const vipTariffs = (startDb.promotionTariffs || [])
    .filter((row) => row.serviceCode === 'vip' && row.active !== false)
    .sort((a, b) => a.days - b.days)

  // A visitor with one published listing.
  const answer = await call('/captcha')
  const email = `days.check.${Date.now()}@example.com`
  const register = await call('/auth/register', {
    method: 'POST',
    body: {
      name: 'Тест Строку',
      email,
      password: 'Market2026!',
      captchaId: answer.data?.id,
      captchaAnswer: '1',
    },
  })
  const token = register.data?.token
  const userId = String(register.data?.user?.id || '')
  check('акаунт продавця створено', Boolean(token) && Boolean(userId), String(register.status))

  const listingId = 'days-check-listing'
  const dbNow = readDb()
  dbNow.electronics = [
    {
      id: listingId,
      name: 'Тестовий смартфон для перевірки строку',
      price: 5200,
      userId,
      sellerId: 'seed-seller-2',
      moderationStatus: 'approved',
      promotionTier: 'none',
      images: [],
      createdAt: new Date().toISOString(),
    },
    ...(dbNow.electronics || []),
  ]
  writeDb(dbNow)

  const prepare = (body) => call('/me/payments/service/prepare', { method: 'POST', token, body })

  // --- no term in the address ---------------------------------------------
  const noTerm = await prepare({ serviceType: 'promotion', productId: listingId, tier: 'vip' })
  check('адреса без строку — 200', noTerm.status === 200, `${noTerm.status} ${JSON.stringify(noTerm.data).slice(0, 120)}`)
  const defaultDays = Number(noTerm.data?.service?.durationDays)
  check('строк узято з налаштувань (не порожній)', Number.isFinite(defaultDays) && defaultDays > 0, String(defaultDays))
  const fallbackTerm = vipTariffs.some((row) => row.days === defaultDays) || defaultDays === Number(settings.vipDurationDays)
  check(
    `строк ${defaultDays} — це строк із прайсу або з налаштувань`,
    fallbackTerm,
    `прайс: ${vipTariffs.map((row) => row.days).join(',')} · налаштування: ${settings.vipDurationDays}`,
  )
  check('ціна не порожня', Number.isFinite(Number(noTerm.data?.service?.amount)) && Number(noTerm.data?.service?.amount) > 0, String(noTerm.data?.service?.amount))

  // --- the chosen term survives -------------------------------------------------
  const thirty = await prepare({ serviceType: 'promotion', productId: listingId, tier: 'vip', days: 30 })
  check('адреса зі строком 30 — 200', thirty.status === 200, String(thirty.status))
  check('строк 30 днів доїхав до рахунку', Number(thirty.data?.service?.durationDays) === 30, String(thirty.data?.service?.durationDays))
  const price30 = vipTariffs.find((row) => row.days === 30)?.price
  const amount30 = Number(thirty.data?.service?.amount)
  check(
    'ціна — це ціна 30 днів із прайсу (або акційна від неї)',
    price30 ? amount30 > 0 && amount30 <= price30 : amount30 > 0,
    `${amount30} ₴ проти ${price30} ₴ у прайсі`,
  )
  check(
    'звичайна ціна й знижка — у рахунку, разом дають ціну',
    Number(thirty.data?.service?.basePrice) - Number(thirty.data?.service?.discountAmount) === amount30,
    `${thirty.data?.service?.basePrice} − ${thirty.data?.service?.discountAmount} = ${amount30}`,
  )

  // --- broken terms never 500 ---------------------------------------------
  for (const broken of ['abc', '-5', '0', '9999', '30.7']) {
    const answerRow = await prepare({ serviceType: 'promotion', productId: listingId, tier: 'vip', days: broken })
    const service = answerRow.data?.service
    check(
      `сміттєвий строк «${broken}» — без 500 і без падіння`,
      answerRow.status < 500 && (answerRow.status === 200 ? Number.isFinite(Number(service?.durationDays)) : true),
      `${answerRow.status} ${JSON.stringify(answerRow.data).slice(0, 100)}`,
    )
  }

  // --- the crash scenario: no open request at all --------------------------
  const myPayments = await call('/me/payments', { token })
  check('у продавця немає відкритих заявок', myPayments.status === 200 && Array.isArray(myPayments.data) && myPayments.data.length === 0, `${myPayments.status} · ${JSON.stringify(myPayments.data).slice(0, 80)}`)

  // -------------------------------------------------------------------------
  // 4. Квитанція рендериться з реальним рахунком
  // -------------------------------------------------------------------------
  console.log('\n[4] Квитанція: без заявки і з заявкою свого строку')

  const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Receipt from './src/features/payment/ServiceCheckoutReceipt.jsx'

export function receiptMarkup(props) {
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/'] },
      React.createElement(Receipt, props),
    ),
  )
}
`
  const workDir = mkdtempSync(join(tmpdir(), 'receipt-'))
  const bundlePath = join(workDir, 'harness.mjs')
  await build({
    stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'harness.jsx' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    packages: 'external',
    outfile: bundlePath,
    jsx: 'automatic',
    logLevel: 'error',
  })
  const harness = await import(`${pathToFileURL(bundlePath).href}?t=${Date.now()}`)

  const quote = normalizeServiceQuote(thirty.data?.service, { fallbackDays: 30 })
  const card = thirty.data?.card || {}

  let markup = ''
  let renderError = ''
  try {
    markup = harness.receiptMarkup({
      service: quote,
      card,
      listing: { name: 'Тестовий смартфон для перевірки строку' },
      request: null,
      paid: null,
      phase: 'ready',
      termDays: 30,
      balance: 3652,
    })
  } catch (error) {
    renderError = error?.message || String(error)
  }
  check('квитанція рендериться без заявки', !renderError, renderError)
  check('у квитанції є строк 30 днів', markup.includes('30 днів'))
  check('у квитанції є назва послуги', markup.includes('VIP-розміщення'))
  check('у квитанції є сума', markup.includes(amount30.toLocaleString('uk-UA')))
  check(
    'баланс 3652 ₴ показує кнопку «Сплатити з балансу»',
    markup.includes('Сплатити з балансу'),
  )

  // A request for 30 days, while the address no longer names a term: the
  // request's own term must win over the row's default (7 days).
  const pending = {
    id: 'pending-1',
    reference: 'PAY-000123',
    amount: amount30,
    days: 30,
    status: 'pending',
    tier: 'vip',
  }
  let requestMarkup = ''
  let requestError = ''
  try {
    requestMarkup = harness.receiptMarkup({
      service: normalizeServiceQuote({ ...thirty.data?.service, durationDays: 7 }, { fallbackDays: 7 }),
      card,
      listing: { name: 'Тестовий смартфон' },
      request: pending,
      paid: null,
      phase: 'created',
      termDays: 0,
      balance: 0,
    })
  } catch (error) {
    requestError = error?.message || String(error)
  }
  check('квитанція рендериться із заявкою', !requestError, requestError)
  check(
    'строк береться із заявки, а не типовий строк ряду',
    requestMarkup.includes('30 днів') && !requestMarkup.includes('>7 днів<'),
  )
  check('код заявки у квитанції', requestMarkup.includes('PAY-000123'))
} catch (error) {
  failures += 1
  console.log(`  ✗ перевірка обірвалась — ${error?.message || error}`)
  if (serverErrors) console.log(serverErrors.slice(0, 1200))
} finally {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}

console.log(failures ? `\nПровалено: ${failures}` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
