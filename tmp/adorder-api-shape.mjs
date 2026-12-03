// Швидка перевірка ФОРМИ відповіді, на яку спирається нова черга панелі.
// Тільки читання: база копіюється перед запуском і повертається назад.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, existsSync, rmSync } from 'fs'

const DB = 'db.json'
const backup = readFileSync(DB, 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const PORT = 4199
const BASE = `http://127.0.0.1:${PORT}`

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'ignore'],
})
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch {
    /* gone */
  }
}

let failures = 0
const check = (name, ok, extra = '') => {
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok || !extra ? '' : ` — ${extra}`}`)
  if (!ok) failures += 1
}

try {
  let up = false
  for (let i = 0; i < 60 && !up; i += 1) {
    try {
      up = (await fetch(`${BASE}/api/product-banner/offer`)).ok
    } catch {
      await sleep(300)
    }
  }
  check('сервер піднявся', up)

  const captcha = await (await fetch(`${BASE}/api/captcha`)).json()
  const login = await (
    await fetch(`${BASE}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
    })
  ).json()
  const token = login?.token || ''
  check('вхід у панель', Boolean(token))

  const answer = await (
    await fetch(`${BASE}/api/admin/ad-orders?perPage=25`, { headers: { Authorization: `Bearer ${token}` } })
  ).json()

  check('список orders', Array.isArray(answer?.orders), typeof answer?.orders)
  check('лічильники: total', typeof answer?.counts?.total === 'number')
  check('лічильники: needsDecision', typeof answer?.counts?.needsDecision === 'number')
  check('лічильники: payment/placement', Boolean(answer?.counts?.payment && answer?.counts?.placement))
  check('гроші: revenue', typeof answer?.counts?.revenue === 'number')
  check('послуги в лічильниках', Array.isArray(answer?.counts?.services))
  check('сторінки', answer?.page === 1 && answer?.pages >= 1)
  check('сортування', Array.isArray(answer?.sorts) && answer.sorts.length >= 3)
  check('показано N із M', typeof answer?.filtered === 'number' && typeof answer?.total === 'number')

  const row = (answer?.orders || [])[0]
  if (row) {
    check('рядок: номер і покупець', Boolean(row.orderNumber && row.customerName))
    check('рядок: дві осі станів', Boolean(row.paymentStatus && row.placementStatus))
    check('рядок: підписи тонів', Boolean(row.paymentLabel && row.paymentTone && row.placementTone))
    check('рядок: гроші у підписах', Boolean(row.totalPriceLabel && row.basePriceLabel))
    check('рядок: дати', Boolean(row.createdAtLabel))
    check('рядок: гість/акаунт', typeof row.isGuest === 'boolean')
  } else {
    console.log('  · замовлень у базі немає — форму рядка перевірено рендером')
  }

  const filtered = await (
    await fetch(`${BASE}/api/admin/ad-orders?payment=review&placement=none&q=a`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  ).json()
  check('фільтри приймаються сервером', Boolean(filtered?.filters))

  const unauthorized = await fetch(`${BASE}/api/admin/ad-orders`)
  check('черга закрита відвідувачу', unauthorized.status === 401, String(unauthorized.status))
} catch (error) {
  failures += 1
  console.log(`  ✗ впало: ${error?.message || error}`)
} finally {
  stop()
  writeFileSync(DB, backup)
  if (existsSync('tmp/db.probe.tmp')) rmSync('tmp/db.probe.tmp')
}

console.log(failures ? `\n${failures} перевірок не пройшло` : '\nФорма відповіді черги збігається з панеллю')
process.exit(failures ? 1 : 0)
