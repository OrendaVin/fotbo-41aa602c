// ── СТРОКИ ПОКАЗУ БЕЗ АДМІНІСТРАТОРА — ПРИЙМАЛЬНА ПЕРЕВІРКА ЧАСТИНИ 7.4 ────
//
//   node scripts/banner-lifecycle-scheduler-check.mjs
//
// Завдання 7.4 просить три речі, які не вміє браузер:
//
//   «у встановлену дату й час автоматично активувати банер»;
//   «працювати без ручного входу адміністратора»;
//   «після перезапуску обробити пропущені події» — і не зробити це двічі.
//
// Перевірка складається з чотирьох частин, і кожна відповідає на своє питання:
//
//   1. КИЇВСЬКИЙ ГОДИННИК. Сервер працює в контейнері з TZ=UTC, власник думає
//      київським часом. 09:00 у Києві — це 07:00 UTC узимку і 06:00 UTC влітку;
//      дата без часу («01.12») закінчується останньою мілісекундою київської
//      доби. Обидві обіцянки перевіряються числами, а не на око, і саме в
//      процесі з TZ=UTC — тобто так, як на сервері.
//
//   2. ПЛАН ПЕРЕХОДІВ (чиста функція, без мережі й без запису). До дати початку
//      нічого не відбувається; у мить початку банер активується; повторний
//      прогін не пише другого разу; після дати завершення банер завершується і
//      ЛИШАЄТЬСЯ в базі. Окремо: неоплачений не запускається, призупинений не
//      чіпається, чернетка й «готовий» не чіпаються, зламані та перевернуті
//      дати не запускаються.
//
//   3. САМА АВТОМАТИКА (runner із підставними readDb/writeDb). Тихий прогін НЕ
//      переписує db.json; прогін, що щось зробив, пише рівно один раз; другий
//      runner на тій самій базі (перезапуск) не дублює нічого; boot-прогін
//      записує пропущене вікно З ЙОГО СПРАВЖНІМИ МОМЕНТАМИ, а не з «зараз».
//
//   4. СПРАВЖНІЙ СЕРВЕР (node server.js, TZ=UTC, копія байта в байт). Через
//      звичайні маршрути: банер активується на старті, історія підписана
//      «Автоматика», неоплачений не активується й не потрапляє на публічну
//      сторінку, призупинений лишається призупиненим, ручний прогін нічого не
//      дублює, /api/banner-lifecycle/* закритий адмінським токеном, а після
//      перезапуску банер завершується і його запис лишається в панелі.
//
// НІЧОГО НЕ ЗАЛИШАЄТЬСЯ: робоча база копіюється в tmp/, перевірка пише лише
// власні тестові рядки з ідентифікаторами «check-life-…», а в кінці db.json
// повертається байт у байт. Реальні оплачені розміщення, тарифи, ціни,
// VIP/ТОП і публічні сторінки не змінюються.

import { spawn } from 'node:child_process'
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

// The container's clock — deliberately NOT Kyiv: the whole point of the engine is
// that the date means the same thing on both machines.
process.env.TZ = 'UTC'

const DB = 'db.json'
const BACKUP = 'tmp/.banner-lifecycle-backup.json'
const DB_BEFORE = readFileSync(DB, 'utf8')
copyFileSync(DB, BACKUP)

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return true
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  return false
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readDbFile = () => JSON.parse(readFileSync(DB, 'utf8'))
const writeDbFile = (db) => writeFileSync(DB, JSON.stringify(db, null, 2))

const lifecycle = await import('../src/lib/bannerLifecycle.js')
const {
  BANNER_LIFECYCLE_TIMEZONE,
  applyBannerTransitions,
  bannerLifecycle,
  kyivMomentMs,
  planBannerTransitions,
  remainingLabel,
  withKyivWindow,
} = lifecycle
const { createBannerLifecycleRunner } = await import('../server-banner-lifecycle.js')

const realDb = readDbFile()
const slots = realDb.adSlots || []
const IMAGE = '/uploads/1796085657389-3f0a8aff.png'
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

/** A banner the way the panel stores one — every fact the gate asks for. */
function banner(overrides = {}) {
  const at = (offsetMs) => new Date(Date.now() + offsetMs).toISOString()
  return {
    id: 'check-life-a',
    title: 'Перевірка строків',
    pageId: 'catalog',
    pageType: 'catalog',
    pagePath: '/catalog',
    pageLabel: 'Каталог',
    slotKey: 'catalog',
    imageUrl: IMAGE,
    imageWidth: 1200,
    imageHeight: 200,
    href: '/catalog',
    price: 400,
    priceFinal: 400,
    termDays: 7,
    paymentStatus: 'paid',
    paidAt: at(-3 * 24 * 60 * 60 * 1000),
    status: 'published',
    enabled: true,
    createdAt: at(-3 * 24 * 60 * 60 * 1000),
    startsAt: at(-2 * 60 * 1000),
    endsAt: at(2 * 24 * 60 * 60 * 1000),
    ...overrides,
  }
}

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// ═══════════════════════════════════════════════════════════════════════════
// 1. The Kyiv clock
// ═══════════════════════════════════════════════════════════════════════════
console.log(`\n1. Годинник: процес ${Intl.DateTimeFormat().resolvedOptions().timeZone}, строки — ${BANNER_LIFECYCLE_TIMEZONE}`)

check(
  '09:00 у Києві взимку — це 07:00 UTC',
  kyivMomentMs('2026-12-01T09:00') === Date.parse('2026-12-01T07:00:00.000Z'),
  new Date(kyivMomentMs('2026-12-01T09:00')).toISOString()
)
check(
  '09:00 у Києві влітку — це 06:00 UTC (перехід на літній час враховано)',
  kyivMomentMs('2026-07-01T09:00') === Date.parse('2026-07-01T06:00:00.000Z'),
  new Date(kyivMomentMs('2026-07-01T09:00')).toISOString()
)
check(
  'момент із поясом читається як абсолютний, без перерахунку',
  kyivMomentMs('2026-12-01T09:00:00.000Z') === Date.parse('2026-12-01T09:00:00.000Z')
)
check(
  'дата без часу як КІНЕЦЬ — остання мілісекунда київської доби',
  kyivMomentMs('2026-12-01', { end: true }) === Date.parse('2026-12-01T21:59:59.999Z'),
  new Date(kyivMomentMs('2026-12-01', { end: true })).toISOString()
)
check(
  'дата без часу як ПОЧАТОК — київська північ (30.11 22:00 UTC = 01.12 00:00 у Києві)',
  kyivMomentMs('2026-12-01') === Date.parse('2026-11-30T22:00:00.000Z'),
  new Date(kyivMomentMs('2026-12-01')).toISOString()
)
check(
  'рядок без пояса зводиться до того самого моменту, а не до «плюс дві години»',
  withKyivWindow({ startsAt: '2026-12-01T09:00' }).startsAt === '2026-12-01T07:00:00.000Z',
  withKyivWindow({ startsAt: '2026-12-01T09:00' }).startsAt
)
check('порожня дата — це відсутня дата, а не «зараз»', Number.isNaN(kyivMomentMs('')))

// ═══════════════════════════════════════════════════════════════════════════
// 2. The plan
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n2. План переходів: початок і завершення за датами')

const start = Date.parse('2026-12-01T09:00:00.000Z')
const end = Date.parse('2026-12-08T09:00:00.000Z')
const planDb = () => ({
  ...readDbFile(),
  adBanners: [{ ...banner(), startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() }],
  bannerHistory: [],
})

const before = planBannerTransitions(planDb(), { now: start - DAY, slots, imageExists: () => true })
check('до дати початку нічого не записується', before.transitions.length === 0, JSON.stringify(before.transitions.map((t) => t.kind)))
check(
  'наступний перехід названо — «показ почнеться <дата>»',
  before.waits.some((wait) => wait.kind === 'activate' && wait.at === start),
  JSON.stringify(before.waits)
)

const atStart = planBannerTransitions(planDb(), { now: start + 1000, slots, imageExists: () => true })
check(
  'у мить початку банер активується',
  atStart.transitions.length === 1 && atStart.transitions[0].kind === 'activate',
  JSON.stringify(atStart.transitions.map((t) => t.kind))
)
check(
  'запис активності ставиться РЕАЛЬНИМ моментом початку',
  atStart.transitions[0]?.patch?.lifecycle?.activatedFor === new Date(start).toISOString(),
  JSON.stringify(atStart.transitions[0]?.patch?.lifecycle)
)
check(
  'наступний перехід після активації — завершення',
  Number(atStart.transitions[0]?.patch?.lifecycle?.nextTransitionAt ? Date.parse(atStart.transitions[0].patch.lifecycle.nextTransitionAt) : 0) === end
)

const db1 = planDb()
applyBannerTransitions(db1, atStart)
check(
  'в історії рівно один рядок «показ розпочато», підписаний автоматикою',
  db1.bannerHistory.length === 1 &&
    db1.bannerHistory[0].action === 'activated' &&
    db1.bannerHistory[0].by === 'Автоматика',
  JSON.stringify(db1.bannerHistory.map((entry) => `${entry.action}:${entry.by}`))
)
check(
  'рядок історії датований моментом початку, а не часом прогону',
  Date.parse(db1.bannerHistory[0]?.at || 0) === start,
  String(db1.bannerHistory[0]?.at)
)

const again = planBannerTransitions(db1, { now: start + HOUR, slots, imageExists: () => true })
check('повторний прогін не пише другого разу', again.transitions.length === 0, JSON.stringify(again.transitions.map((t) => t.kind)))
applyBannerTransitions(db1, again)
check('історія не подвоїлася', db1.bannerHistory.length === 1, String(db1.bannerHistory.length))

const afterEnd = planBannerTransitions(db1, { now: end + MINUTE, slots, imageExists: () => true })
check(
  'після дати завершення банер завершується',
  afterEnd.transitions.length === 1 && afterEnd.transitions[0].kind === 'complete',
  JSON.stringify(afterEnd.transitions.map((t) => t.kind))
)
applyBannerTransitions(db1, afterEnd)
check(
  'завершення теж підписане й датоване кінцем строку',
  db1.bannerHistory.length === 2 &&
    db1.bannerHistory[1].action === 'expired' &&
    Date.parse(db1.bannerHistory[1].at) === end,
  JSON.stringify(db1.bannerHistory.map((entry) => `${entry.action}@${entry.at}`))
)
check(
  'запис банера ПІСЛЯ завершення лишається в базі',
  db1.adBanners.length === 1 && Boolean(db1.adBanners[0].lifecycle?.completedFor),
  JSON.stringify(db1.adBanners.map((row) => row.id))
)
check('завершений банер не завершується вдруге', planBannerTransitions(db1, { now: end + DAY, slots, imageExists: () => true }).transitions.length === 0)

// ── Owner decisions and broken data ───────────────────────────────────────
const runPlan = (row, nowIso) => {
  const db = { ...readDbFile(), adBanners: [row], bannerHistory: [] }
  return planBannerTransitions(db, { now: Date.parse(nowIso), slots, imageExists: () => true })
}
const NOW = '2026-12-02T00:00:00.000Z'

const unpaid = runPlan(banner({ paymentStatus: 'unpaid' }), NOW)
check(
  'неоплачений банер не запускається навіть у строк',
  unpaid.transitions.length === 0 && unpaid.skipped.some((row) => row.reason === 'payment'),
  JSON.stringify(unpaid.skipped.map((row) => row.reason))
)
const rejected = runPlan(banner({ paymentStatus: 'rejected' }), NOW)
check('відхилена оплата — теж не запуск', rejected.transitions.length === 0)
const paused = runPlan(banner({ status: 'paused', enabled: false }), NOW)
check(
  'призупинений не активується автоматикою',
  paused.transitions.length === 0 && paused.skipped.some((row) => row.reason === 'owner-decision')
)
check('чернетка не активується', runPlan(banner({ status: 'draft', enabled: false }), NOW).transitions.length === 0)
check('«готовий до публікації» не активується', runPlan(banner({ status: 'ready', enabled: false }), NOW).transitions.length === 0)
const broken = runPlan(banner({ endsAt: 'не дата' }), NOW)
check(
  'зламана дата — не запуск і не падіння',
  broken.transitions.length === 0 && broken.skipped.some((row) => row.reason === 'bad-dates')
)
const inverted = runPlan(banner({ startsAt: new Date(Date.parse(NOW) + DAY).toISOString(), endsAt: NOW }), NOW)
check('перевернуті дати — не запуск', inverted.transitions.length === 0)
const noImage = runPlan(banner({ imageUrl: '' }), NOW)
check(
  'без зображення банер не активується (перевірка готовності 7.1)',
  noImage.transitions.length === 0 && noImage.skipped.some((row) => row.blockers?.some((b) => b.key === 'image')),
  JSON.stringify(noImage.skipped[0]?.blockers?.map((b) => b.key))
)
const noPrice = runPlan(banner({ price: 0, priceFinal: 0 }), NOW)
check(
  'без вартості банер не активується',
  noPrice.transitions.length === 0 && noPrice.skipped.some((row) => row.blockers?.some((b) => b.key === 'price'))
)

// ── A window that passed entirely (the restart case) ──────────────────────
const missed = { ...readDbFile(), adBanners: [{ ...banner(), startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() }], bannerHistory: [] }
const caughtUp = planBannerTransitions(missed, { now: end + 5 * DAY, slots, imageExists: () => true })
check(
  'пропущене вікно дає ОБА записи — початок і завершення',
  caughtUp.transitions.length === 2 &&
    caughtUp.transitions[0].kind === 'activate' &&
    caughtUp.transitions[1].kind === 'complete',
  JSON.stringify(caughtUp.transitions.map((t) => t.kind))
)
applyBannerTransitions(missed, caughtUp)
check(
  'обидва записи мають справжні моменти, а не «зараз»',
  missed.bannerHistory.length === 2 &&
    Date.parse(missed.bannerHistory[0].at) === start &&
    Date.parse(missed.bannerHistory[1].at) === end,
  JSON.stringify(missed.bannerHistory.map((entry) => entry.at))
)
check(
  'після обробки вікна наступний прогін мовчить',
  planBannerTransitions(missed, { now: end + 6 * DAY, slots, imageExists: () => true }).transitions.length === 0
)

// ── The paid window clamps a longer campaign ──────────────────────────────
const withOrder = {
  ...readDbFile(),
  bannerOrders: [
    {
      id: 'check-life-order',
      bannerId: 'check-life-a',
      status: 'paid',
      paidAt: new Date(start - HOUR).toISOString(),
      startsAt: new Date(start).toISOString(),
      endsAt: new Date(start + 3 * DAY).toISOString(),
    },
  ],
  adBanners: [{ ...banner(), startsAt: new Date(start).toISOString(), endsAt: new Date(start + 20 * DAY).toISOString() }],
  bannerHistory: [],
}
const infoOrder = bannerLifecycle(withOrder.adBanners[0], {
  now: start + DAY,
  orders: withOrder.bannerOrders,
})
check(
  'оплачений строк обрізає довший показ',
  infoOrder.effective.hasEnd && infoOrder.effective.endMs === start + 3 * DAY && infoOrder.effective.clampedByPaid,
  JSON.stringify(infoOrder.effective)
)

// ═══════════════════════════════════════════════════════════════════════════
// 3. The runner: writes only when something changed, and never twice
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n3. Автоматика: тихий прогін не переписує базу, перезапуск не дублює')

function fakeStore(initial) {
  let db = JSON.parse(JSON.stringify(initial))
  const writes = []
  return {
    readDb: () => JSON.parse(JSON.stringify(db)),
    writeDb: (next) => {
      db = JSON.parse(JSON.stringify(next))
      writes.push(Date.now())
    },
    snapshot: () => JSON.parse(JSON.stringify(db)),
    writes: () => writes.length,
  }
}

const quietStore = fakeStore({ ...readDbFile(), adBanners: [], bannerHistory: [] })
const quietRunner = createBannerLifecycleRunner({
  readDb: quietStore.readDb,
  writeDb: quietStore.writeDb,
  imageExists: () => true,
  log: { log() {}, error() {} },
  tickMs: 60_000,
})
const quietRun = quietRunner.tick({ reason: 'interval' })
check('тихий прогін не робить жодного запису в db.json', quietStore.writes() === 0, String(quietStore.writes()))
check('тихий прогін повідомляє, що нічого не сталося', quietRun.activated === 0 && quietRun.completed === 0)

const busyStore = fakeStore({
  ...readDbFile(),
  adBanners: [{ ...banner(), startsAt: new Date(Date.now() - 2 * MINUTE).toISOString() }],
  bannerHistory: [],
})
// The owner's own file may already hold runs of the LIVE server (its tick writes
// one line per boot and per run that did something), so the journal is counted
// as a DELTA: what this runner added, not what the file happened to contain.
// A check that demanded «рівно один рядок у файлі» would fail on a working site
// the first time the preview restarted.
const ticksBefore = (readDbFile().bannerScheduleTicks || []).length
const busyRunner = createBannerLifecycleRunner({
  readDb: busyStore.readDb,
  writeDb: busyStore.writeDb,
  imageExists: () => true,
  log: { log() {}, error() {} },
})
const busyRun = busyRunner.tick({ reason: 'boot' })
const afterBoot = busyStore.snapshot()
check('boot-прогін активував банер', busyRun.activated === 1, JSON.stringify(busyRun))
check('запис у базу стався рівно один раз', busyStore.writes() === 1, String(busyStore.writes()))
check(
  'у базі один рядок історії',
  (afterBoot.bannerHistory || []).length === 1,
  JSON.stringify((afterBoot.bannerHistory || []).map((entry) => entry.action))
)
check(
  'стан автоматики збережено (коли востаннє дивилася)',
  Array.isArray(afterBoot.bannerScheduler) && afterBoot.bannerScheduler[0]?.lastTickAt,
  JSON.stringify(afterBoot.bannerScheduler)
)
check(
  'журнал прогонів зберігся',
  Array.isArray(afterBoot.bannerScheduleTicks) &&
    afterBoot.bannerScheduleTicks.length === ticksBefore + 1,
  `${(afterBoot.bannerScheduleTicks || []).length} (було ${ticksBefore})`
)

const writesAfterBoot = busyStore.writes()
const quietSecond = busyRunner.tick({ reason: 'interval' })
check('другий прогін не пише й не дублює', busyStore.writes() === writesAfterBoot && quietSecond.activated === 0)
check(
  'історія не подвоїлася після другого прогону',
  (busyStore.snapshot().bannerHistory || []).length === 1,
  String((busyStore.snapshot().bannerHistory || []).length)
)

// A restart: a fresh runner on the same file must find nothing to do.
const restartedRunner = createBannerLifecycleRunner({
  readDb: busyStore.readDb,
  writeDb: busyStore.writeDb,
  imageExists: () => true,
  log: { log() {}, error() {} },
})
const writesBeforeRestart = busyStore.writes()
const restartRun = restartedRunner.tick({ reason: 'boot' })
check(
  'після перезапуску статуси лишаються коректними й нічого не дублюється',
  restartRun.activated === 0 && restartRun.completed === 0 && (busyStore.snapshot().bannerHistory || []).length === 1,
  JSON.stringify(restartRun)
)

// The ring is capped: a hundred manual runs must not grow the file forever.
for (let index = 0; index < 60; index += 1) restartedRunner.tick({ reason: 'manual' })
const ring = busyStore.snapshot().bannerScheduleTicks || []
check(
  `журнал прогонів обмежений (${lifecycle.BANNER_TICK_LIMIT})`,
  ring.length <= lifecycle.BANNER_TICK_LIMIT,
  String(ring.length)
)
check(
  'лічильники прогонів накопичуються, а не скидаються',
  Number(busyStore.snapshot().bannerScheduler?.[0]?.totals?.ticks) > 60,
  JSON.stringify(busyStore.snapshot().bannerScheduler?.[0]?.totals)
)
check('банер не завершився сам, коли строк ще триває', !busyStore.snapshot().adBanners[0]?.lifecycle?.completedFor)

// A countdown a card can print
const countInfo = bannerLifecycle(banner({ startsAt: new Date(Date.now() + 2 * DAY).toISOString() }), { now: Date.now() })
check(
  'картка банера отримує наступний перехід і зворотний відлік',
  countInfo.next?.action === 'activate' && Boolean(remainingLabel(countInfo.remainingMs)),
  `${countInfo.next?.label} · ${remainingLabel(countInfo.remainingMs)}`
)

// ═══════════════════════════════════════════════════════════════════════════
// 4. The real server
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n4. Справжній сервер: активація, завершення, перезапуск')

const PORT = process.env.CHECK_PORT || String(5700 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
let server = null

const at = (offsetMs) => new Date(Date.now() + offsetMs).toISOString()

// The test rows: only «check-life-…» ids, only temporary dates.
function inject(rows) {
  const db = readDbFile()
  db.adBanners = [...(db.adBanners || []).filter((row) => !String(row.id).startsWith('check-life-')), ...rows]
  db.bannerHistory = (db.bannerHistory || []).filter((row) => !String(row.bannerId).startsWith('check-life-'))
  writeDbFile(db)
}

const ACTIVE_BANNER = banner({ id: 'check-life-a', title: 'Перевірка строків А' })
const UNPAID_BANNER = banner({
  id: 'check-life-b',
  title: 'Перевірка строків Б (не оплачено)',
  slotKey: 'catalog_bottom',
  paymentStatus: 'unpaid',
  paidAt: '',
})
const PAUSED_BANNER = banner({
  id: 'check-life-c',
  title: 'Перевірка строків В (пауза)',
  slotKey: 'catalog_grid',
  status: 'paused',
  enabled: false,
})
const ENDED_BANNER = banner({
  id: 'check-life-e',
  title: 'Перевірка строків Д (строк минув)',
  pageId: 'home',
  pageType: 'home',
  pagePath: '/',
  pageLabel: 'Головна',
  slotKey: 'home_mid',
  startsAt: at(-3 * DAY),
  endsAt: at(-MINUTE),
})

inject([ACTIVE_BANNER, UNPAID_BANNER, PAUSED_BANNER, ENDED_BANNER])

async function bootServer() {
  server = spawn('node', ['server.js'], {
    env: { ...process.env, PORT, TELEGRAM_DISABLE: '1', TZ: 'UTC' },
    stdio: 'ignore',
  })
  let ready = false
  for (let i = 0; i < 120 && !ready; i += 1) {
    try {
      ready = (await fetch(`${BASE}/api/adSlots`)).ok
    } catch {
      ready = false
    }
    if (!ready) await sleep(150)
  }
  return ready
}

async function stopServer() {
  if (!server) return
  server.kill('SIGKILL')
  server = null
  await sleep(300)
}

async function adminToken() {
  const captcha = await fetch(`${BASE}/api/captcha`).then((r) => r.json())
  const login = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: config.password, captchaId: captcha.id, captchaAnswer: '1' }),
  }).then((r) => r.json())
  return login.token || ''
}

try {
  const ready = await bootServer()
  check('сервер піднявся', ready)

  if (ready) {
    // The boot tick has already run — give it a moment in case the first request
    // raced it, then read the FILE (the strongest place to look).
    await sleep(1200)
    const afterBootDb = readDbFile()
    const rowA = (afterBootDb.adBanners || []).find((row) => row.id === 'check-life-a') || {}
    const rowB = (afterBootDb.adBanners || []).find((row) => row.id === 'check-life-b') || {}
    const rowC = (afterBootDb.adBanners || []).find((row) => row.id === 'check-life-c') || {}
    const rowE = (afterBootDb.adBanners || []).find((row) => row.id === 'check-life-e') || {}
    const historyOf = (id) => (afterBootDb.bannerHistory || []).filter((entry) => entry.bannerId === id)

    check(
      'у строку — банер активовано самою автоматикою на старті сервера',
      Boolean(rowA.lifecycle?.activatedFor) && historyOf('check-life-a').some((entry) => entry.action === 'activated'),
      JSON.stringify(rowA.lifecycle)
    )
    check(
      'запис активності підписаний «Автоматика»',
      historyOf('check-life-a').some((entry) => entry.action === 'activated' && entry.by === 'Автоматика'),
      JSON.stringify(historyOf('check-life-a').map((entry) => `${entry.action}:${entry.by}`))
    )
    check(
      'неоплачений банер НЕ активовано',
      !rowB.lifecycle?.activatedFor && !historyOf('check-life-b').some((entry) => entry.action === 'activated')
    )
    check('призупинений банер не чіпали', !rowC.lifecycle?.activatedFor && historyOf('check-life-c').length === 0)
    check(
      'строк який минув — завершено, запис лишився',
      Boolean(rowE.lifecycle?.completedFor) && historyOf('check-life-e').some((entry) => entry.action === 'expired'),
      JSON.stringify(historyOf('check-life-e').map((entry) => entry.action))
    )

    const token = await adminToken()
    check('адмінський токен отримано', Boolean(token), '')

    if (token) {
      const auth = { Authorization: `Bearer ${token}` }

      // ── The public page ────────────────────────────────────────────────
      const publicAnswer = await fetch(
        `${BASE}/api/public/banners?pageId=catalog&pageType=catalog&path=${encodeURIComponent('/catalog')}`
      ).then((r) => r.json())
      const drawn = Object.values(publicAnswer.banners || {})
      check(
        'активований оплачений банер стоїть у своєму місці',
        drawn.some((row) => row.id === 'check-life-a'),
        JSON.stringify(drawn.map((row) => row.id))
      )
      check(
        'неоплачений банер на публічну сторінку не потрапив',
        !drawn.some((row) => row.id === 'check-life-b')
      )
      check(
        'завершений і призупинений банери на сторінку не потрапили',
        !drawn.some((row) => row.id === 'check-life-c' || row.id === 'check-life-e')
      )

      // ── The panel's list and history ───────────────────────────────────
      const list = await fetch(`${BASE}/api/banner-form/banners`, { headers: auth }).then((r) => r.json())
      const listed = (list.banners || []).find((row) => row.id === 'check-life-a')
      check('банер видно в панелі з його станом', Boolean(listed), JSON.stringify(list).slice(0, 160))
      check('стан банера в панелі — «активний»', listed?.status === 'active', String(listed?.status))

      const history = await fetch(`${BASE}/api/banner-form/banners/check-life-a/history`, { headers: auth }).then((r) => r.json())
      check(
        'історія доступна в панелі й містить рівно один початок',
        (history.history || []).filter((entry) => entry.action === 'activated').length === 1,
        JSON.stringify((history.history || []).map((entry) => entry.action))
      )

      // ── The scheduler's own door ───────────────────────────────────────
      const status = await fetch(`${BASE}/api/banner-lifecycle/status`, { headers: auth }).then((r) => r.json())
      check('стан автоматики читається адміністратором', status?.timezone === 'Europe/Kyiv', JSON.stringify(status).slice(0, 200))
      check('автоматика повідомляє, що працює', status?.running === true, String(status?.running))
      check('останній прогін — це прогін на старті', status?.lastRun?.tickReason === 'boot', String(status?.lastRun?.tickReason))

      const tick = await fetch(`${BASE}/api/banner-lifecycle/tick`, { method: 'POST', headers: auth, body: '{}' }).then((r) => r.json())
      check(
        'ручний прогін нічого не дублює',
        tick.activated === 0 && tick.completed === 0,
        JSON.stringify(tick).slice(0, 200)
      )
      const afterManual = readDbFile()
      check(
        'історія після ручного прогону не подвоїлася',
        (afterManual.bannerHistory || []).filter((entry) => entry.bannerId === 'check-life-a' && entry.action === 'activated').length === 1,
        String((afterManual.bannerHistory || []).filter((entry) => entry.bannerId === 'check-life-a').length)
      )

      const unauthorized = await fetch(`${BASE}/api/banner-lifecycle/status`)
      check('без адмінського токена стан автоматики закритий', unauthorized.status === 401, String(unauthorized.status))
    }

    // ── Restart: the window ends while the server is down ────────────────
    await stopServer()
    const flipped = readDbFile()
    flipped.adBanners = (flipped.adBanners || []).map((row) =>
      row.id === 'check-life-a' ? { ...row, endsAt: at(-MINUTE) } : row
    )
    writeDbFile(flipped)
    const restarted = await bootServer()
    check('сервер перезапущено', restarted)

    if (restarted) {
      await sleep(1200)
      const afterRestart = readDbFile()
      const row = (afterRestart.adBanners || []).find((entry) => entry.id === 'check-life-a') || {}
      const lines = (afterRestart.bannerHistory || []).filter((entry) => entry.bannerId === 'check-life-a')
      check(
        'після перезапуску строк завершено автоматично',
        Boolean(row.lifecycle?.completedFor) && lines.some((entry) => entry.action === 'expired'),
        JSON.stringify(lines.map((entry) => entry.action))
      )
      check(
        'завершений банер лишився в базі (не видалено)',
        Boolean(row.id) && Boolean(row.imageUrl),
        JSON.stringify(Object.keys(row).slice(0, 8))
      )
      check(
        'дублікатів історії немає — один початок і одне завершення',
        lines.filter((entry) => entry.action === 'activated').length === 1 &&
          lines.filter((entry) => entry.action === 'expired').length === 1,
        JSON.stringify(lines.map((entry) => entry.action))
      )
      const publicAfter = await fetch(
        `${BASE}/api/public/banners?pageId=catalog&pageType=catalog&path=${encodeURIComponent('/catalog')}`
      ).then((r) => r.json())
      check(
        'завершений банер зник зі сторінки сам',
        !Object.values(publicAfter.banners || {}).some((entry) => entry.id === 'check-life-a'),
        JSON.stringify(Object.values(publicAfter.banners || {}).map((entry) => entry.id))
      )
    }
  }
} finally {
  await stopServer()
  copyFileSync(BACKUP, DB)
}

// ═══════════════════════════════════════════════════════════════════════════
// 5. The owner's data is back, byte for byte
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n5. Дані власника')
const restored = readFileSync(DB, 'utf8')
check('db.json повернуто байт у байт', restored === DB_BEFORE)
check(
  'тестових банерів у робочій базі не лишилося',
  !(readDbFile().adBanners || []).some((row) => String(row.id).startsWith('check-life-'))
)

console.log(failures ? `\nПРОВАЛЕНО: ${failures}` : '\nУсі перевірки пройдено.')
process.exit(failures ? 1 : 0)
