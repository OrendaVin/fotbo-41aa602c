// Debug: what does /api/admin/login answer right now?
import { spawn } from 'child_process'
import { readFileSync, writeFileSync } from 'fs'

const PORT = 4811
const BASE = `http://127.0.0.1:${PORT}`
const backup = readFileSync('db.json', 'utf8')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
server.stderr.on('data', (c) => process.stderr.write(`[srv] ${c}`))
try {
  for (let i = 0; i < 100; i += 1) {
    try {
      const r = await fetch(`${BASE}/api/tariffs/plans`)
      if (r.ok) break
    } catch {
      /* wait */
    }
    await sleep(300)
  }
  const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
  console.log('config password length', String(config.password || '').length)
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const challenge = await (await fetch(`${BASE}/api/captcha`)).json()
    console.log('challenge', JSON.stringify(challenge))
    const response = await fetch(`${BASE}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: config.password, captchaId: challenge.id, captchaAnswer: '1' }),
    })
    console.log('login', response.status, (await response.text()).slice(0, 300))
  }
} finally {
  server.kill('SIGTERM')
  writeFileSync('db.json', backup)
}
