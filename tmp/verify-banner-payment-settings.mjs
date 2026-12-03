// Temporary verification for the banner payment requisites module (task 2).
// Copies db.json aside, boots the real server, exercises every route, restores.

import { spawn } from 'child_process'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(4650 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = existsSync(DB_PATH) ? readFileSync(DB_PATH, 'utf8') : '{}'
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const startDb = JSON.parse(backup)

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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let serverErrors = ''
let serverReady = false
server.stdout.on('data', (chunk) => {
  if (chunk.toString().includes(`server on ${PORT}`)) serverReady = true
})
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})
const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch {
    /* gone */
  }
}

async function waitForServer(attempts = 80) {
  for (let i = 0; i < attempts; i += 1) {
    if (serverReady) {
      try {
        const response = await fetch(`${BASE}/api/banner-payment-settings`)
        if (response.ok) return true
      } catch {
        /* not yet */
      }
    }
    if (server.exitCode !== null) return false
    await sleep(300)
  }
  return false
}

const jsonRequest = async (path, { method = 'GET', token, body } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const payload = await response.json().catch(() => null)
  return { status: response.status, body: payload }
}

const captchaId = async () => (await (await fetch(`${BASE}/api/captcha`)).json()).id

async function adminLogin() {
  const response = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      password: config.password,
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  const body = await response.json().catch(() => null)
  return body?.token || ''
}

try {
  const up = await waitForServer()
  if (!up) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(-1500))
    throw new Error('no server')
  }

  console.log('Публічний читач (сторінка оплати)')
  const publicOpen = await jsonRequest('/banner-payment-settings')
  check('публічний GET відповідає 200', publicOpen.status === 200)
  check('прийом оплати відкрито', publicOpen.body?.enabled === true)
  check('картка віддана покупцеві', /^\d{4} \d{4} \d{4} \d{4}$/.test(publicOpen.body?.cardNumber || ''), publicOpen.body?.cardNumber)
  check('назва сервісу — MARKET.COM.UA', publicOpen.body?.serviceName === 'MARKET.COM.UA')
  check('немає адмінських полів', !('updatedBy' in (publicOpen.body || {})) && !('history' in (publicOpen.body || {})))
  check('є інструкція та її рядки', (publicOpen.body?.instructionLines || []).length === 3)

  console.log('\nЗакритий розділ')
  const noToken = await jsonRequest('/admin/banner-payment-settings')
  check('без токена адмінський GET — 401', noToken.status === 401)
  const rawCollection = await jsonRequest('/bannerPaymentSettings')
  check('сира колекція без токена — 401', rawCollection.status === 401)
  const rawHistory = await jsonRequest('/bannerPaymentSettingsHistory')
  check('сирий журнал без токена — 401', rawHistory.status === 401)

  const token = await adminLogin()
  check('адмінський токен отримано', Boolean(token))
  if (!token) throw new Error('no token')

  console.log('\nАдмінський читач')
  const adminGet = await jsonRequest('/admin/banner-payment-settings', { token })
  check('адмінський GET — 200', adminGet.status === 200)
  check('у відповіді є реквізити', adminGet.body?.settings?.cardNumber === '5355 5714 1684 1005')
  check('у відповіді є маска картки', adminGet.body?.settings?.cardNumberMask === '•••• 1005')
  check('опис полів для форми віддано', (adminGet.body?.meta?.fields || []).length === 5)
  check('валюта — UAH', adminGet.body?.meta?.currency === 'UAH')
  check('стан перемикача описано словами', adminGet.body?.status?.open === true && adminGet.body?.status?.label === 'Прийом оплати відкрито')
  check('журнал порожній на старті', Array.isArray(adminGet.body?.history) && adminGet.body.history.length === 0)

  console.log('\nПеревірка перед збереженням')
  const badCard = await jsonRequest('/admin/banner-payment-settings', {
    method: 'PUT',
    token,
    body: { ...startDb.bannerPaymentSettings[0], cardNumber: '1234 5678' },
  })
  check('коротка картка відхилена — 400', badCard.status === 400)
  check('помилка прийшла під своїм полем', Boolean(badCard.body?.errors?.cardNumber), JSON.stringify(badCard.body))
  const dbAfterReject = readDb()
  check('відхилене збереження НЕ змінило базу', dbAfterReject.bannerPaymentSettings[0].cardNumber === startDb.bannerPaymentSettings[0].cardNumber)
  check('відхилене збереження НЕ пише журнал', (dbAfterReject.bannerPaymentSettingsHistory || []).length === 0)

  const emptyPatch = await jsonRequest('/admin/banner-payment-settings', { method: 'PATCH', token, body: {} })
  check('порожній PATCH відхилено — 400', emptyPatch.status === 400)

  console.log('\nСправжнє збереження')
  const saved = await jsonRequest('/admin/banner-payment-settings', {
    method: 'PUT',
    token,
    body: {
      recipientName: 'Олена Ковальчук',
      bankName: 'monobank',
      cardNumber: '4441111100007777',
      iban: 'ua903052992990004149123456789',
      instructions: '1. Перекажіть суму.\n2. Вкажіть номер замовлення.',
      paymentsEnabled: true,
    },
  })
  check('збереження — 200 і saved:true', saved.status === 200 && saved.body?.saved === true)
  check('картка збережена з пробілами', saved.body?.settings?.cardNumber === '4441 1111 0000 7777', saved.body?.settings?.cardNumber)
  check('IBAN збережений без пробілів і великими', saved.body?.settings?.iban === 'UA903052992990004149123456789')
  check('хто змінив записано', saved.body?.settings?.updatedBy === 'Адміністратор')
  check('журнал отримав рівно один рядок', (saved.body?.history || []).length === 1)
  const entry = saved.body?.history?.[0] || {}
  check('у журналі — хто, коли, які поля', entry.adminName === 'Адміністратор' && Boolean(entry.changedAt) && (entry.changedFields || []).length >= 3)
  check('номер картки в журналі замасковано', JSON.stringify(entry.after || {}).includes('•••• 7777') && !JSON.stringify(entry).includes('4441111100007777'))
  const dbSaved = readDb()
  check('база справді записана', dbSaved.bannerPaymentSettings[0].cardNumber === '4441 1111 0000 7777')
  check('загальний журнал панелі отримав рядок', (dbSaved.auditLog || []).some((row) => row.action === 'banner_payment_settings_saved'))
  check('сторонні колекції не змінені', JSON.stringify(dbSaved.topupSettings) === JSON.stringify(startDb.topupSettings) && JSON.stringify(dbSaved.paymentSettings) === JSON.stringify(startDb.paymentSettings))

  const publicAfterSave = await jsonRequest('/banner-payment-settings')
  check('покупець одразу бачить нові реквізити', publicAfterSave.body?.cardNumber === '4441 1111 0000 7777')
  check('покупець бачить нову інструкцію', (publicAfterSave.body?.instructionLines || []).length === 2)

  console.log('\nПеремикач прийому оплати')
  const closed = await jsonRequest('/admin/banner-payment-settings', {
    method: 'PATCH',
    token,
    body: { paymentsEnabled: false },
  })
  check('перемикач вимкнено — 200', closed.status === 200 && closed.body?.settings?.paymentsEnabled === false)
  check('стан описано як «зупинено»', closed.body?.status?.open === false)

  const publicClosed = await jsonRequest('/banner-payment-settings')
  check('покупець більше не бачить картку', publicClosed.body?.enabled === false && !('cardNumber' in publicClosed.body))
  check('покупець не бачить отримувача й банку', !('recipientName' in publicClosed.body) && !('bankName' in publicClosed.body))
  check('покупець бачить пояснення', typeof publicClosed.body?.notice === 'string' && publicClosed.body.notice.length > 20)

  const enableWithoutCard = await jsonRequest('/admin/banner-payment-settings', {
    method: 'PUT',
    token,
    body: { ...readDb().bannerPaymentSettings[0], cardNumber: '', paymentsEnabled: true },
  })
  check('увімкнути без картки неможливо', enableWithoutCard.status === 400 && Boolean(enableWithoutCard.body?.errors?.cardNumber))

  const reopened = await jsonRequest('/admin/banner-payment-settings', {
    method: 'PATCH',
    token,
    body: { paymentsEnabled: true },
  })
  check('перемикач повернено — 200', reopened.status === 200 && reopened.body?.settings?.paymentsEnabled === true)
  const publicReopen = await jsonRequest('/banner-payment-settings')
  check('картка повернулася покупцеві', publicReopen.body?.cardNumber === '4441 1111 0000 7777')
  check('журнал має три рядки: збереження, вимкнення, увімкнення', (reopened.body?.history || []).length === 3, String((reopened.body?.history || []).length))

  const noChange = await jsonRequest('/admin/banner-payment-settings', {
    method: 'PUT',
    token,
    body: { ...readDb().bannerPaymentSettings[0] },
  })
  check('збереження без змін не росте в журналі', noChange.body?.saved === false && (noChange.body?.history || []).length === 3, String((noChange.body?.history || []).length))

  console.log('\nЖурнал окремо')
  const historyOnly = await jsonRequest('/admin/banner-payment-settings/history', { token })
  check('GET журналу — 200 і три рядки', historyOnly.status === 200 && (historyOnly.body?.history || []).length === 3)
  check('журнал без токена — 401', (await jsonRequest('/admin/banner-payment-settings/history')).status === 401)
} catch (error) {
  failures += 1
  console.log(`\n  ✗ перевірка перервана: ${error.message}`)
  if (serverErrors) console.log(serverErrors.slice(-2000))
} finally {
  stop()
  writeFileSync(DB_PATH, JSON.stringify(startDb, null, 2))
  console.log(`\n${failures === 0 ? 'УСІ ПЕРЕВІРКИ ПРОЙДЕНО' : `ПРОВАЛЕНО: ${failures}`}`)
  process.exit(failures === 0 ? 0 : 1)
}
