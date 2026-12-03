// What the new Dashboard card reads: /api/home/admin/config answered with the
// blocks, the tiles and the paid banners — and the summary sentence it shows.
import { spawn } from 'child_process'
import { readFileSync } from 'fs'

const PORT = process.env.CHECK_PORT || 4198
const BASE = `http://127.0.0.1:${PORT}`
const PASSWORD = JSON.parse(readFileSync('admin.config.json', 'utf8')).password

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch {}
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
  for (let i = 0; i < 80; i += 1) {
    try {
      const r = await fetch(`${BASE}/api/home`)
      if (r.ok) break
    } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
  const captcha = await api('/api/captcha')
  const login = await api('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: PASSWORD, captchaId: captcha.body?.id, captchaAnswer: '1' }),
  })
  const config = await api('/api/home/admin/config', {
    headers: { Authorization: `Bearer ${login.body?.token}` },
  })
  const c = config.body
  const tiles = (c?.categories?.tiles || []).filter((t) => t.visible !== false)
  console.log('status', config.status)
  console.log('blocks', (c?.blocks || []).length, 'hidden', (c?.blocks || []).filter((b) => b.visible === false).length)
  console.log('tiles visible', tiles.length, 'with children key', tiles.filter((t) => Array.isArray(t.children)).length, 'chips', tiles.reduce((n, t) => n + (t.children || []).length, 0))
  console.log('slots', (c?.slots || []).length, 'banners', (c?.banners || []).length)
  console.log('tile sample', JSON.stringify(tiles[0]).slice(0, 240))
} catch (error) {
  console.log('FAILED', error.message)
} finally {
  stop()
}
