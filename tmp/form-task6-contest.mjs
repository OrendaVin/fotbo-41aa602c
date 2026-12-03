import { spawn } from 'node:child_process'
import { readFileSync, copyFileSync } from 'node:fs'

const DB = 'db.json'
copyFileSync(DB, 'tmp/db.task6b.backup.json')
const PORT = 5470 + Math.floor(Math.random() * 40)
const BASE = `http://127.0.0.1:${PORT}`
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let fails = 0
const check = (name, ok, extra = '') => {
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${!ok && extra ? ` — ${extra}` : ''}`)
  if (!ok) fails += 1
}

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: 'ignore',
})
for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${BASE}/api/adSlots`)).ok) break
  } catch {}
  await sleep(200)
}

const captcha = await fetch(`${BASE}/api/captcha`).then((r) => r.json())
const { token } = await fetch(`${BASE}/api/admin/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
}).then((r) => r.json())
const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
const call = async (path, options = {}) => {
  const res = await fetch(`${BASE}/api${path}`, options)
  return { status: res.status, body: await res.json().catch(() => null) }
}

const now = Date.now()
const base = {
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  slotKey: 'catalog',
  imageUrl: '/uploads/1796085657389-3f0a8aff.png',
  imageWidth: 1200,
  imageHeight: 200,
  href: '/catalog',
  price: 700,
  startsAt: new Date(now - 3600e3).toISOString().slice(0, 16),
  endsAt: new Date(now + 5 * 864e5).toISOString().slice(0, 16),
}
const first = await call('/banner-form/banners', {
  method: 'POST',
  headers: auth,
  body: JSON.stringify({ ...base, title: 'Перший на місце', publish: true }),
})
check('перший банер на місці', first.status === 201 && first.body?.banner?.status === 'active', JSON.stringify(first.body).slice(0, 200))

const second = await call('/banner-form/banners', {
  method: 'POST',
  headers: auth,
  body: JSON.stringify({ ...base, title: 'Другий на те саме місце', price: 900, publish: true }),
})
check('другий банер теж збережено (не відмовлено)', second.status === 201, JSON.stringify(second.body).slice(0, 200))
const warned = JSON.stringify(second.body?.warnings || {})
check('другий банер отримав попередження про зайняте місце', /зайнят|черг|показу/i.test(warned), warned.slice(0, 300))

const live = await call('/banner-form/live?path=%2Fcatalog')
const strip = live.body?.banners?.catalog
check('на сторінці рівно одна смуга', Boolean(strip))
check('показується сильніший (дорожчий) банер', strip?.bannerId === second.body?.banner?.id || strip?.id === second.body?.banner?.id, JSON.stringify(strip).slice(0, 200))

// Draft without picture stays off the site.
const draft = await call('/banner-form/banners', {
  method: 'POST',
  headers: auth,
  body: JSON.stringify({ ...base, title: 'Чернетка без картинки', imageUrl: '', pageId: 'jobs', pageType: 'jobs', pagePath: '/jobs', slotKey: 'content_top', publish: false }),
})
check('чернетку без картинки збережено', draft.status === 201 && draft.body?.banner?.status === 'draft', JSON.stringify(draft.body).slice(0, 200))
const liveJobs = await call('/banner-form/live?path=%2Fjobs')
check('чернетки на сторінці немає', !liveJobs.body?.banners?.content_top)

server.kill()
copyFileSync('tmp/db.task6b.backup.json', DB)
console.log(fails ? `\n${fails} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(fails ? 1 : 0)
