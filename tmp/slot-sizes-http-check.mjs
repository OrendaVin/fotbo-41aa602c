// Temporary end-to-end check of the adSlots size validation (server.js).
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const DB = 'db.json'
const backup = readFileSync(DB, 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const PORT = 4777 + Math.floor(Math.random() * 100)
const BASE = `http://127.0.0.1:${PORT}`

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  }
}

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
const ready = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('server did not start')), 20000)
  server.stdout.on('data', (chunk) => {
    if (String(chunk).includes('server on')) {
      clearTimeout(timer)
      resolve()
    }
  })
  server.stderr.on('data', (chunk) => process.stderr.write(String(chunk)))
})

const api = async (path, options = {}) => {
  const res = await fetch(BASE + path, options)
  const text = await res.text()
  let body = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text
  }
  return { status: res.status, body }
}

try {
  await ready
  const challenge = await api('/api/captcha')
  const login = await api('/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      password: config.password,
      captchaId: challenge.body?.id,
      captchaAnswer: '1',
    }),
  })
  const token = login.body?.token
  check('вхід адміністратора працює', Boolean(token), JSON.stringify(login.body))
  const auth = { 'content-type': 'application/json', authorization: `Bearer ${token}` }

  const before = await api('/api/adSlots/home_top', { headers: auth })
  check('місце читається', before.status === 200 && before.body.key === 'home_top')
  check(
    'у місці вже є виміряний розмір',
    before.body.width === 1240 && before.body.height === 207,
    JSON.stringify({ w: before.body.width, h: before.body.height })
  )

  const sized = await api('/api/adSlots/home_top', {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ width: 1200, height: 600, maxWidth: 1200, tabletMaxWidth: 768, mobileMaxWidth: 360 }),
  })
  check('коректний розмір зберігається', sized.status === 200, JSON.stringify(sized.body))
  check('збережено 1200 × 600', sized.body?.width === 1200 && sized.body?.height === 600)
  check('пропорція переписана на 1200/600', sized.body?.ratio === '1200/600', sized.body?.ratio)
  check('назва не змінилася випадково', sized.body?.name === before.body.name)

  const tooWide = await api('/api/adSlots/home_top', {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ maxWidth: 5000 }),
  })
  check('межа 5000 px відхиляється', tooWide.status === 400, JSON.stringify(tooWide.body))
  check('причина сказана словами', /px/.test(String(tooWide.body?.error || '')), tooWide.body?.error)

  const zeroWidth = await api('/api/adSlots/home_top', {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ width: 0 }),
  })
  check('ширина 0 відхиляється', zeroWidth.status === 400, JSON.stringify(zeroWidth.body))

  const rename = await api('/api/adSlots/home_top', {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ name: 'Головна — головна смуга' }),
  })
  check('перейменування проходить', rename.status === 200 && rename.body.name === 'Головна — головна смуга')
  check(
    'перейменування не зіпсувало розмір',
    rename.body.width === 1200 && rename.body.height === 600,
    JSON.stringify({ w: rename.body.width, h: rename.body.height })
  )

  const status = await api('/api/adSlots/home_top', {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ status: 'disabled', visible: false }),
  })
  check('вимкнення проходить і зберігає розмір', status.status === 200 && status.body.width === 1200)

  const inventory = await api('/api/banner-inventory', { headers: auth })
  const slot = (inventory.body?.slots || []).find((one) => one.key === 'home_top')
  check('інвентар віддає розмір місця', slot?.width === 1200 && slot?.sizeMobile === 'на всю ширину · 360 × 180 px', JSON.stringify({ w: slot?.width, m: slot?.sizeMobile }))
  check('інвентар рахує виміряні розміри', inventory.body?.slotSizes?.sized === 12, JSON.stringify(inventory.body?.slotSizes))
} catch (error) {
  failures += 1
  console.log(`  ✗ ${error.message}`)
} finally {
  server.kill('SIGTERM')
  writeFileSync(DB, backup)
}

console.log(failures ? `✗ ${failures} помилок` : '✓ HTTP-перевірку пройдено')
process.exit(failures ? 1 : 0)
