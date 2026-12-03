// Строк показу банера на двох годинниках — ПРИЙМАЛЬНА ПЕРЕВІРКА.
//
//   node scripts/banner-form-timezone-check.mjs
//
// Панель відкрита у браузері власника (Київ), сервер працює в контейнері (UTC).
// Поле «Початок показу» — це `datetime-local`: воно дає циферблат без поясу
// («2026-12-01T10:00»), а один і той самий текст означає РІЗНІ моменти для двох
// машин. Помилка тут не видна в панелі — вона видна рекламодавцю, який купив
// «з 10:00», а смуга вийшла о 12:00, і полю, яке після збереження саме
// перестрибнуло на дві години.
//
// Обіцянки цього кроку:
//
//   1. форма віддає на сервер момент ІЗ ПОЯСОМ, а не голий циферблат;
//   2. 10:00 у Києві в грудні — це 08:00 UTC, і саме це лягає в базу;
//   3. прочитаний назад рядок показує власнику знову 10:00 — те, що він набрав;
//   4. порожня дата («без обмеження строку») лишається порожньою, а не «зараз»;
//   5. сервер під час перевірки бачить той самий момент, що й панель, тому
//      «строк уже минув» не спрацьовує на дві години раніше або пізніше.
//
// Клієнтська частина виконується з TZ=Europe/Kyiv, сервер піднімається з
// TZ=UTC — тобто рівно так, як у житті. db.json копіюється й повертається назад.

import { spawn } from 'node:child_process'
import { copyFileSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

process.env.TZ = 'Europe/Kyiv'

const DB = 'db.json'
const BACKUP = 'tmp/.banner-form-tz-backup.json'
copyFileSync(DB, BACKUP)

const PORT = process.env.CHECK_PORT || String(5600 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const { draftFromBanner, emptyDraft, payloadOf } = await import('../src/features/admin/bannerAds/bannerFormDraft.js')
const { parseMoment } = await import('../src/lib/bannerSchedule.js')

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  }
}

console.log(`Годинник панелі: ${Intl.DateTimeFormat().resolvedOptions().timeZone}, годинник сервера: UTC`)

// ── 1. Що саме летить на сервер ────────────────────────────────────────────
const typed = {
  ...emptyDraft(),
  title: 'Проба строку',
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  slotKey: 'catalog',
  imageUrl: '/uploads/1796085657389-3f0a8aff.png',
  imageWidth: 1200,
  imageHeight: 200,
  href: '/catalog',
  price: 400,
  startsAt: '2026-12-01T10:00',
  endsAt: '2026-12-08T10:00',
}
const payload = payloadOf(typed)

console.log('\nФорма → сервер')
check('дата їде з поясом, а не голим циферблатом', /Z$/.test(String(payload.startsAt)), String(payload.startsAt))
check('10:00 у Києві = 08:00 UTC у грудні', payload.startsAt === '2026-12-01T08:00:00.000Z', String(payload.startsAt))
check('дата завершення — так само', payload.endsAt === '2026-12-08T08:00:00.000Z', String(payload.endsAt))
check('порожня дата лишається порожньою', payloadOf({ ...typed, endsAt: '' }).endsAt === '')
check(
  'момент, який бачить панель, дорівнює моменту в базі',
  parseMoment(payload.startsAt) === Date.parse('2026-12-01T08:00:00.000Z')
)

// ── 2. Через справжній сервер у UTC ────────────────────────────────────────
const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1', TZ: 'UTC' },
  stdio: 'ignore',
})
let ready = false
for (let i = 0; i < 100 && !ready; i += 1) {
  try {
    ready = (await fetch(`${BASE}/api/adSlots`)).ok
  } catch {
    ready = false
  }
  if (!ready) await sleep(150)
}
check('сервер піднявся', ready)

if (ready) {
  const captcha = await fetch(`${BASE}/api/captcha`).then((r) => r.json())
  const login = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
  }).then((r) => r.json())
  const token = login.token || ''
  check('адмінський токен отримано', Boolean(token), JSON.stringify(login).slice(0, 160))

  if (token) {
    const created = await fetch(`${BASE}/api/banner-form/banners`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, publish: false }),
    }).then((r) => r.json())

    const row = created.banner || null
    check('банер збережено', Boolean(row), JSON.stringify(created).slice(0, 200))
    check('у базі саме той момент, а не «плюс дві години»', row?.startsAt === '2026-12-01T08:00:00.000Z', String(row?.startsAt))

    const back = draftFromBanner(row || {})
    check('у полі знову 10:00 — те, що власник набрав', back.startsAt === '2026-12-01T10:00', back.startsAt)
    check('дата завершення теж без зсуву', back.endsAt === '2026-12-08T10:00', back.endsAt)

    // The same row read as the SITE reads it: the window has not started yet,
    // and it must still be «майбутнє», not «уже минуле».
    //
    // Asked by THIS banner's id, not by «is the place empty»: the owner's base
    // may already hold a paid banner in that very place, and a check that read
    // somebody else's advert as its own would be testing the wrong banner.
    const live = await fetch(`${BASE}/api/banner-form/live?path=%2Fcatalog`).then((r) => r.json())
    const drawn = Object.values(live?.banners || {}).some((one) => one?.id && one.id === row?.id)
    check('запланований банер не показано достроково', !drawn, JSON.stringify(live?.banners || {}).slice(0, 200))
  }
}

server.kill()
copyFileSync(BACKUP, DB)
console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
