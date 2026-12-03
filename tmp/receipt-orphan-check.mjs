// Does a REFUSED receipt leave its file behind? Boots the server, uploads an
// HTML file named .png and compares the uploads folder before and after.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, readdirSync } from 'fs'

const PORT = 4235
const BASE = `http://127.0.0.1:${PORT}`
const backup = readFileSync('db.json', 'utf8')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
try {
  for (let i = 0; i < 80; i += 1) {
    try {
      if ((await fetch(`${BASE}/api/tariffs/plans`)).ok) break
    } catch { /* wait */ }
    await sleep(300)
  }
  const challenge = await (await fetch(`${BASE}/api/captcha`)).json()
  const reg = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Тест Сміття', email: `trash.${Date.now()}@example.com`, password: 'MarketTest2026',
      phone: '+380 (67) 444 55 66', captchaId: challenge.id, captchaAnswer: '1',
    }),
  }).then((r) => r.json())

  const before = new Set(readdirSync('public/uploads'))
  const form = new FormData()
  form.append('file', new Blob([Buffer.from('<html>x</html>')], { type: 'image/png' }), 'fake.png')
  const res = await fetch(`${BASE}/api/me/payments/receipt`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${reg.token}` },
    body: form,
  })
  const after = readdirSync('public/uploads').filter((n) => !before.has(n))
  console.log('status', res.status, '| new files left behind:', after.length, after.join(','))
  console.log(after.length === 0 ? '  ✓ відхилений файл прибрано' : '  ✗ відхилений файл лишився')
} finally {
  server.kill('SIGTERM')
  writeFileSync('db.json', backup)
}
