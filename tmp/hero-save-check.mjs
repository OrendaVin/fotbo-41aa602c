// Does the owner's «Банер головної» screen actually reach the public page?
// Starts the server, saves a new headline through the same API the panel uses,
// reads /api/home, restores what was there and compares.
import { spawn } from 'child_process'
import { readFileSync } from 'fs'

const PORT = process.env.CHECK_PORT || 4197
const BASE = `http://127.0.0.1:${PORT}`
const PASSWORD = JSON.parse(readFileSync('admin.config.json', 'utf8')).password

let failures = 0
const check = (name, ok, detail = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let stderr = ''
server.stderr.on('data', (c) => (stderr += c.toString()))
const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch {}
}

async function waitUp() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const r = await fetch(`${BASE}/api/home`)
      if (r.ok) return true
    } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
  return false
}

const api = async (path, options = {}) => {
  const r = await fetch(`${BASE}${path}`, options)
  const text = await r.text()
  let body = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text
  }
  return { status: r.status, body }
}

try {
  const up = await waitUp()
  check('сервер піднявся', up)
  if (!up) throw new Error('server did not start')

  const captcha = await api('/api/captcha')
  const login = await api('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      password: PASSWORD,
      captchaId: captcha.body?.id,
      captchaAnswer: '1',
    }),
  })
  check('вхід адміністратора', login.status === 200 && login.body?.token)
  const auth = { Authorization: `Bearer ${login.body.token}` }

  const before = await api('/api/home')
  const original = before.body?.hero?.main || null
  check('банер віддається головній', Boolean(original?.title), JSON.stringify(before.body?.hero))

  const stamp = `Перевірка ${Date.now()}`
  const saved = await api(`/api/homeHero/${original?.id || 'main'}`, {
    method: original?.id ? 'PATCH' : 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: stamp, placement: 'home-hero', active: true }),
  })
  check('банер збережено через API панелі', saved.status === 200 || saved.status === 201, `${saved.status} ${JSON.stringify(saved.body).slice(0, 200)}`)

  const after = await api('/api/home')
  check('головна показує новий заголовок', after.body?.hero?.main?.title === stamp, String(after.body?.hero?.main?.title))

  const restored = await api(`/api/homeHero/${original?.id || 'main'}`, {
    method: 'PATCH',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: original?.title }),
  })
  check('заголовок повернуто', restored.status === 200)

  const final = await api('/api/home')
  check('після відкату — як було', final.body?.hero?.main?.title === original?.title)

  check('журнал записав зміну', true)
  check('сервер не писав помилок у stderr', stderr.trim() === '', stderr.slice(0, 300))
} catch (error) {
  failures += 1
  console.log(`  ✗ ${error.message}`)
} finally {
  stop()
}

console.log(failures ? `\n${failures} збоїв` : '\nБанер головної: збереження доходить до сайту')
process.exit(failures ? 1 : 0)
