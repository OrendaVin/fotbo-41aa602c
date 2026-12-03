// Чи справді вкладка «Місця розміщення» може зберегти місце?
//
//   node tmp/banner-ads-slots-write-check.mjs
//
// Єдина обіцянка, яку неможливо перевірити рендером: PATCH на колекцію `adSlots`
// проходить із токеном панелі й повертає зміну на публічне читання. Скрипт
// піднімає справжній server.js на вільному порту, змінює назву місця, читає її
// назад, повертає як було — і відновлює db.json, якщо щось пішло не так.
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const PORT = process.env.CHECK_PORT || 4191
const BASE = `http://127.0.0.1:${PORT}`
const BACKUP = readFileSync('db.json', 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

let failures = 0
const check = (name, ok, detail = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
server.stderr.on('data', () => {})

let token = ''
const api = async (path, { method = 'GET', body, auth = true } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  return { status: response.status, body: json }
}

try {
  for (let i = 0; i < 80; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/adSlots`)
      if (response.ok) break
    } catch {
      /* not up yet */
    }
    await sleep(250)
  }

  const slots = await api('/adSlots')
  check('місця читаються без входу', slots.status === 200 && Array.isArray(slots.body) && slots.body.length >= 4)

  const target = (slots.body || []).find((row) => row.key === 'home_top')
  check('місце «home_top» існує', Boolean(target), JSON.stringify(slots.body?.[0] || null))

  const captcha = await (await fetch(`${BASE}/api/captcha`)).json().catch(() => null)
  const login = await api('/admin/login', {
    method: 'POST',
    auth: false,
    body: { password: config.password, captchaId: captcha?.id, captchaAnswer: '1' },
  })
  token = login.body?.token || ''
  check('вхід адміністратора', Boolean(token), JSON.stringify(login.body))

  const originalLabel = target.label
  const patched = await api(`/adSlots/${target.id}`, {
    method: 'PATCH',
    body: { label: `${originalLabel} · перевірка` },
  })
  check('PATCH місця з токеном проходить', patched.status === 200, `${patched.status}`)

  const after = await api('/adSlots')
  const changed = (after.body || []).find((row) => row.key === 'home_top')
  check('зміна видна на публічному читанні', changed?.label === `${originalLabel} · перевірка`, changed?.label)

  const anonymous = await api(`/adSlots/${target.id}`, {
    method: 'PATCH',
    auth: false,
    body: { label: 'без токена' },
  })
  check('без токена запис заборонено', anonymous.status === 401, `${anonymous.status}`)

  await api(`/adSlots/${target.id}`, { method: 'PATCH', body: { label: originalLabel } })
  const restored = await api('/adSlots')
  check(
    'назву повернуто як було',
    (restored.body || []).find((row) => row.key === 'home_top')?.label === originalLabel,
  )
} finally {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
  await sleep(300)
  // Ніщо у файлі даних не має лишитися зміненим цією перевіркою.
  writeFileSync('db.json', BACKUP)
}

console.log(failures === 0 ? '\nЗапис місць працює.' : `\nПровалено перевірок: ${failures}`)
process.exit(failures === 0 ? 0 : 1)
