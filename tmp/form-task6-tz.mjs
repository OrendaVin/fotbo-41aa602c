// The owner's clock vs the server's clock.
//
// The panel runs in the owner's browser (Europe/Kyiv), the server in the
// container (UTC). A <input type="datetime-local"> gives a wall clock with no
// zone — «2026-12-01T10:00» — so the same text means two different instants to
// the two machines. This probe fills the form the way the browser does and
// checks that the moment survives the trip unchanged: typed 10:00 → starts at
// 10:00 Kyiv → reads back as 10:00.
import { spawn } from 'node:child_process'
import { readFileSync, copyFileSync } from 'node:fs'

const DB = 'db.json'
copyFileSync(DB, 'tmp/db.task6tz.backup.json')
const PORTP = 5520 + Math.floor(Math.random() * 40)
const BASE = `http://127.0.0.1:${PORTP}`
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// The client side, on the owner's clock.
process.env.TZ = 'Europe/Kyiv'
const { payloadOf, draftFromBanner, emptyDraft } = await import('../src/features/admin/bannerAds/bannerFormDraft.js')

let fails = 0
const check = (name, ok, extra = '') => {
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${!ok && extra ? ` — ${extra}` : ''}`)
  if (!ok) fails += 1
}

console.log('Клієнт (Київ):', Intl.DateTimeFormat().resolvedOptions().timeZone)

const typed = { ...emptyDraft(), title: 'Проба часу', pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', slotKey: 'catalog', imageUrl: '/uploads/1796085657389-3f0a8aff.png', imageWidth: 1200, imageHeight: 200, href: '/catalog', price: 400, startsAt: '2026-12-01T10:00', endsAt: '2026-12-08T10:00' }
const payload = payloadOf(typed)
check('дата їде з поясом, а не голим циферблатом', /Z$/.test(payload.startsAt), payload.startsAt)
check('10:00 у Києві — це 08:00 UTC у грудні', payload.startsAt === '2026-12-01T08:00:00.000Z', payload.startsAt)
check('порожня дата лишається порожньою', payloadOf({ ...typed, endsAt: '' }).endsAt === '')

// The server side, on its own clock.
const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORTP), TELEGRAM_DISABLE: '1', TZ: 'UTC' },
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

const created = await fetch(`${BASE}/api/banner-form/banners`, {
  method: 'POST',
  headers: auth,
  body: JSON.stringify({ ...payload, publish: false }),
}).then((r) => r.json())

const row = created.banner
check('сервер (UTC) зберіг саме той момент', row?.startsAt === '2026-12-01T08:00:00.000Z', String(row?.startsAt))

const back = draftFromBanner(row)
check('у полі знову 10:00 — те, що власник набрав', back.startsAt === '2026-12-01T10:00', back.startsAt)
check('і дата завершення теж без зсуву', back.endsAt === '2026-12-08T10:00', back.endsAt)

server.kill()
copyFileSync('tmp/db.task6tz.backup.json', DB)
console.log(fails ? `\n${fails} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(fails ? 1 : 0)
