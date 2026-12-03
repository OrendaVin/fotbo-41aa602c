// Probe: does a banner published FROM THE FORM land on the page it was sold for
// — including a category page with a query in the address — and does moving it
// to another page take it off the first one? Also: the upload field's own rules.
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'

const DB = 'db.json'
copyFileSync(DB, 'tmp/db.task6.backup.json')
const PORT = 5410 + Math.floor(Math.random() * 60)
const BASE = `http://127.0.0.1:${PORT}`
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

const { getSitePages } = await import('../src/lib/sitePages.js')
const { validateImageFile } = await import('../src/lib/bannerSchedule.js')
const { formSettings } = await import('../src/lib/bannerSchedule.js')

let fails = 0
const check = (name, ok, extra = '') => {
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${!ok && extra ? ` — ${extra}` : ''}`)
  if (!ok) fails += 1
}

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: 'ignore',
})
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 60; i += 1) {
  try {
    const ping = await fetch(`${BASE}/api/adSlots`)
    if (ping.ok) break
  } catch {}
  await sleep(250)
}

const captcha = await fetch(`${BASE}/api/captcha`).then((r) => r.json())
const login = await fetch(`${BASE}/api/admin/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
}).then((r) => r.json())
const token = login.token
if (!token) console.log('LOGIN FAILED:', JSON.stringify(login))
const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

const call = async (path, options = {}) => {
  const res = await fetch(`${BASE}/api${path}`, options)
  const body = await res.json().catch(() => null)
  return { status: res.status, body }
}

const options = await call('/banner-form/options', { headers: auth })
const slots = options.body?.slots || []

const pages = getSitePages()
const catPages = pages.filter((p) => p.type === 'category' && p.adEnabled)
console.log('Сторінки категорій у реєстрі:', catPages.slice(0, 3).map((p) => `${p.name} ${p.path}`).join(' | '))

const pageA = catPages[0]
const pageB = catPages[1]

const slotsForA = slots.filter((s) => (s.pageTypes || []).includes('category'))
console.log('Місць для сторінок категорій:', slotsForA.map((s) => s.key).join(', '))

const draft = {
  title: 'Проба: категорія',
  pageId: pageA.key,
  pageType: pageA.type,
  pagePath: pageA.path,
  slotKey: slotsForA[0]?.key,
  imageUrl: '/uploads/1796085657389-3f0a8aff.png',
  imageWidth: 1200,
  imageHeight: 200,
  href: '/catalog',
  price: 500,
  startsAt: new Date(Date.now() - 3600e3).toISOString().slice(0, 16),
  endsAt: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 16),
  publish: true,
}

const created = await call('/banner-form/banners', { method: 'POST', headers: auth, body: JSON.stringify(draft) })
check('банер на сторінку категорії створено й опубліковано', created.status === 201 && created.body?.banner?.status === 'active', JSON.stringify(created.body).slice(0, 300))
const id = created.body?.banner?.id

const liveA = await call(`/banner-form/live?path=${encodeURIComponent(pageA.path)}`)
check('він на своїй сторінці категорії', Boolean(liveA.body?.banners?.[slotsForA[0]?.key]), JSON.stringify(Object.keys(liveA.body?.banners || {})))
const liveB = await call(`/banner-form/live?path=${encodeURIComponent(pageB.path)}`)
check('на сусідній категорії його немає', !liveB.body?.banners?.[slotsForA[0]?.key])
const livePlain = await call('/banner-form/live?path=%2Fcatalog')
check('на чистому каталозі його теж немає', !livePlain.body?.banners?.[slotsForA[0]?.key])

const moved = await call(`/banner-form/banners/${id}`, {
  method: 'PATCH',
  headers: auth,
  body: JSON.stringify({ ...draft, pageId: pageB.key, pageType: pageB.type, pagePath: pageB.path }),
})
check('перенос на іншу сторінку збережено', moved.status === 200, JSON.stringify(moved.body).slice(0, 200))
const liveA2 = await call(`/banner-form/live?path=${encodeURIComponent(pageA.path)}`)
check('зі старої сторінки він зник', !liveA2.body?.banners?.[slotsForA[0]?.key])
const liveB2 = await call(`/banner-form/live?path=${encodeURIComponent(pageB.path)}`)
check('на новій сторінці він з’явився', Boolean(liveB2.body?.banners?.[slotsForA[0]?.key]))

const hist = await call(`/banner-form/banners/${id}/history`, { headers: auth })
const change = (hist.body?.history || []).find((e) => e.action === 'updated' || e.action === 'edit')
check('історія пам’ятає перенос із назвою поля', Boolean(change) && /page|сторін/i.test(JSON.stringify(change)), JSON.stringify(change || {}).slice(0, 300))

// The upload field's own rules, run in isolation.
const limits = formSettings(null)
const txt = validateImageFile({ name: 'a.txt', type: 'text/plain', size: 100 }, limits)
check('текстовий файл не приймається', !txt.ok, JSON.stringify(txt))
const big = validateImageFile({ name: 'a.png', type: 'image/png', size: (limits.maxFileSizeMb + 5) * 1024 * 1024 }, limits)
check('завеликий файл не приймається', !big.ok, JSON.stringify(big))
const ok = validateImageFile({ name: 'a.png', type: 'image/png', size: 400 * 1024 }, limits)
check('нормальний png приймається', ok.ok === true, JSON.stringify(ok))

server.kill()
copyFileSync('tmp/db.task6.backup.json', DB)
console.log(fails ? `\n${fails} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(fails ? 1 : 0)
