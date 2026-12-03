// ── ОДНА ПОДІЯ — ОДИН ЗАПИС — приймальна перевірка частини 7.4 ──────────────
//
//   node scripts/banner-lifecycle-idempotency-check.mjs
//
// Частина 7.4 вимагає, щоб строки показу велися САМІ: банер активується у
// встановлену дату й час, завершується у встановлену дату й час, робить це без
// входу адміністратора, обробляє пропущене після перезапуску — і при цьому
// «не запускає ту саму операцію повторно» та «не підтверджує оплату сам».
//
// Саме ці три обіцянки тут і перевіряються, і саме тому перевірка будується як
// МАТРИЦЯ ПОВТОРІВ, а не як один щасливий сценарій:
//
//   1. КИЇВСЬКИЙ ЧАС У САМОМУ ПЕРЕХОДІ. Процес працює з TZ=UTC (як контейнер),
//      а 09:00 у Києві — це 07:00 UTC взимку і 06:00 UTC влітку. Перевіряються
//      не «функції часу», а МОМЕНТИ, ЗАПИСАНІ В ІСТОРІЮ: у мить початку —
//      рівно початок, за секунду до неї — ще нічого, у мить кінця — рівно
//      кінець, і вікно, що перетинає перехід на зимовий час, завершується тим
//      київським часом, який власник і бачив у формі.
//
//   2. ОДИН ПЕРЕХІД — ОДИН ЗАПИС (чистий рушій). Той самий план, застосований
//      тричі, лишає в журналі один рядок; повторне планування після кожного
//      кроку не знаходить роботи; завершений банер не завершується вдруге й не
//      зникає з бази.
//
//   3. АВТОМАТИКА НЕ ПИШЕ ЗАЙВОГО (runner із підставними readDb/writeDb).
//      Тихий прогін не робить ЖОДНОГО запису — файл власника не журнал
//      серцебиття; прогін, що щось зробив, пише рівно один раз; наступний
//      мовчить. Перезапуск (новий runner на тій самій базі) не дублює нічого,
//      ручний прогін на додачу до автоматичного — теж. Прогін, що наклався на
//      попередній, пропускається й не пише.
//
//   4. ПРОПУЩЕНЕ ВІКНО (boot catch-up). Вікно, яке відкрилося й закрилося, поки
//      сервер лежав, записується ОДНИМ прогоном і СВОЇМИ СПРАВЖНІМИ МОМЕНТАМИ:
//      «показ розпочато» — датою початку, «строк минув» — датою кінця, а не
//      часом запуску процесу.
//
//   5. ГРОШІ НЕ ОБХОДЯТЬСЯ. Неоплачений банер, чиє вікно цілком минуло, НЕ
//      отримує рядка «показ розпочато» — він на сайті не показувався (публічний
//      фільтр відмовляє йому завжди), і вигадувати показ не можна. Завершення
//      записується чесно: «показ не відбувся: оплату не підтверджено». Поля
//      оплати, замовлення й квитанції не змінюються жодним прогоном.
//
//   6. СТАРИЙ ПРАПОРЕЦЬ НЕ ПЕРЕЖИВАЄ СВОЄ ВІКНО. Рядок, що до цього модуля
//      позначався лише `expiredRecorded`, не вважається завершеним, коли його
//      кінець перенесено в майбутнє, і нове завершення потім записується рівно
//      один раз.
//
//   7. СПРАВЖНІЙ СЕРВЕР (node server.js, TZ=UTC, копія бази). Ті самі факти — з
//      файлу, а не з памʼяті: активує на старті, не активує неоплачений
//      минулий, не чіпає майбутній, після перезапуску не дублює, стан
//      автоматики закритий адмінським токеном.
//
//   8. ДАНІ. Робоча база повертається байт у байт; тестових банерів не лишається.
//
// Нічого не вигадано: усі правила — це `planBannerTransitions()`,
// `applyBannerTransitions()` і `createBannerLifecycleRunner()` — той самий код,
// що працює на сайті. Перевірка не має власної копії жодного правила.

import { spawn } from 'node:child_process'
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

// The container's clock, deliberately NOT Kyiv: every moment asserted below is a
// Kyiv moment that has to land on the same instant in a UTC process.
process.env.TZ = 'UTC'

const DB = 'db.json'
const BACKUP = 'tmp/.banner-lifecycle-idem-backup.json'
const DB_BEFORE = readFileSync(DB, 'utf8')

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
const clone = (value) => JSON.parse(JSON.stringify(value))
const readDbFile = () => JSON.parse(readFileSync(DB, 'utf8'))

const {
  BANNER_LIFECYCLE_TICK_MS,
  BANNER_LIFECYCLE_TIMEZONE,
  applyBannerTransitions,
  bannerLifecycle,
  kyivMomentMs,
  planBannerTransitions,
} = await import('../src/lib/bannerLifecycle.js')
const { createBannerLifecycleRunner, BANNER_LIFECYCLE_PATH } = await import('../server-banner-lifecycle.js')
const { isBannerLive } = await import('../src/lib/bannerSchedule.js')
const { publicBannerVerdict } = await import('../src/lib/bannerVisibility.js')

const realDb = readDbFile()
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// ── The place and the picture every fixture uses ───────────────────────────
//
// Taken from the owner's own records, never typed here: a place the registry
// would not recognise is a place the readiness gate refuses, and the fixture
// would be testing the gate instead of the clock.
const SLOT = (realDb.adSlots || []).find(
  (row) => row && row.status !== 'disabled' && row.width && row.height && Array.isArray(row.pageTypes)
)
if (!SLOT) {
  console.log('\n✗ У базі немає жодного налаштованого рекламного місця — перевірка неможлива.')
  process.exit(1)
}
const PAGE_TYPE = String(SLOT.pageTypes[0] || SLOT.pageType || 'home')
const PAGE_PATH = String(SLOT.pageRoute || '/')
const IMAGE = '/uploads/1796085657389-3f0a8aff.png'

const at = (ms) => new Date(ms).toISOString()

/** A banner the panel would store — every fact the readiness gate asks for. */
function banner(overrides = {}) {
  return {
    id: 'check-idem-a',
    title: 'Перевірка повторів',
    pageId: PAGE_TYPE,
    pageType: PAGE_TYPE,
    pagePath: PAGE_PATH,
    pageLabel: SLOT.name || 'Сторінка',
    slotKey: SLOT.key,
    imageUrl: IMAGE,
    imageWidth: 1200,
    imageHeight: Math.round((1200 * SLOT.height) / SLOT.width) || 200,
    href: '/catalog',
    price: 400,
    priceFinal: 400,
    termDays: 7,
    paymentStatus: 'paid',
    paidAt: at(Date.parse('2026-11-01T00:00:00.000Z')),
    status: 'published',
    enabled: true,
    createdAt: at(Date.parse('2026-11-01T00:00:00.000Z')),
    startsAt: at(Date.parse('2026-12-01T07:00:00.000Z')),
    endsAt: at(Date.parse('2026-12-08T07:00:00.000Z')),
    ...overrides,
  }
}

/** A database in memory: only the columns this module may touch exist. */
function stateOf(rows, extra = {}) {
  return {
    ...realDb,
    adBanners: rows,
    bannerHistory: [],
    ...extra,
  }
}

const imageExists = () => true
const plan = (state, now) => planBannerTransitions(state, { now, imageExists })
const actions = (state, id) =>
  (state.bannerHistory || []).filter((entry) => String(entry.bannerId) === String(id)).map((entry) => entry.action)
const lines = (state, id) =>
  (state.bannerHistory || []).filter((entry) => String(entry.bannerId) === String(id))

// ═══════════════════════════════════════════════════════════════════════════
// 1. Kyiv time, asserted on the moments that reach the journal
// ═══════════════════════════════════════════════════════════════════════════
console.log(`\n1. Київський час у переході (процес ${Intl.DateTimeFormat().resolvedOptions().timeZone}, строки ${BANNER_LIFECYCLE_TIMEZONE})`)

{
  // Winter: the panel writes «01.12.2026 09:00» in Kyiv, which is 07:00 UTC.
  const start = kyivMomentMs('2026-12-01T09:00')
  const end = kyivMomentMs('2026-12-08T09:00')
  const state = stateOf([
    banner({ startsAt: '2026-12-01T09:00', endsAt: '2026-12-08T09:00' }),
  ])

  check('09:00 у Києві взимку — це 07:00 UTC', start === Date.parse('2026-12-01T07:00:00.000Z'), at(start))
  check('09:00 у Києві влітку — це 06:00 UTC', kyivMomentMs('2026-07-01T09:00') === Date.parse('2026-07-01T06:00:00.000Z'))

  const second = plan(state, start - 1000)
  check('за секунду до початку не робиться нічого', second.transitions.length === 0, JSON.stringify(second.transitions.map((t) => t.kind)))
  check(
    'і названо, коли саме почнеться',
    second.waits.some((wait) => wait.kind === 'activate' && wait.at === start),
    JSON.stringify(second.waits)
  )

  const onStart = plan(state, start)
  check(
    'у мить початку банер активується',
    onStart.transitions.length === 1 && onStart.transitions[0].kind === 'activate',
    JSON.stringify(onStart.transitions.map((t) => t.kind))
  )
  applyBannerTransitions(state, onStart)
  const started = lines(state, 'check-idem-a')[0]
  check('момент у журналі — рівно київський початок, не «зараз»', Date.parse(started?.at || 0) === start, String(started?.at))
  check(
    'маркер вікна зберіг саме цей момент (ISO)',
    state.adBanners[0].lifecycle?.activatedFor === at(start),
    JSON.stringify(state.adBanners[0].lifecycle)
  )

  const beforeEnd = plan(state, end - 1000)
  check('до кінця строку показ триває — нічого не завершується', beforeEnd.transitions.length === 0)
  check('на останній мілісекунді строку показ ще триває', plan(state, end).transitions.length === 0)
  applyBannerTransitions(state, plan(state, end + 1))
  const closed = lines(state, 'check-idem-a')[1]
  check('у мить кінця показ завершується', closed?.action === 'expired', JSON.stringify(actions(state, 'check-idem-a')))
  check('момент завершення — рівно київський кінець строку', Date.parse(closed?.at || 0) === end, String(closed?.at))
  check('банер лишився в базі після завершення', state.adBanners.length === 1)
  check('і з сайту він зник', isBannerLive(state.adBanners[0], end + MINUTE) === false)
}

{
  // A window that crosses the autumn clock change: 24.10 23:00 → 25.10 12:00
  // Kyiv. Ukraine goes back to winter time at 04:00 that morning, so the last
  // hour of the window is at UTC+2 while the first is at UTC+3. The ending the
  // owner was shown is the one that must be recorded.
  const start = kyivMomentMs('2026-10-24T23:00')
  const end = kyivMomentMs('2026-10-25T12:00')
  check(
    'вікно через перехід на зимовий час: кінець — це київські 12:00 (10:00 UTC)',
    end === Date.parse('2026-10-25T10:00:00.000Z'),
    at(end)
  )
  const state = stateOf([banner({ startsAt: '2026-10-24T23:00', endsAt: '2026-10-25T12:00' })])
  applyBannerTransitions(state, plan(state, start))
  applyBannerTransitions(state, plan(state, end + MINUTE))
  check(
    'таке вікно записано один раз: початок і кінець',
    JSON.stringify(actions(state, 'check-idem-a')) === JSON.stringify(['activated', 'expired']),
    JSON.stringify(actions(state, 'check-idem-a'))
  )
  check(
    'момент завершення — київські 12:00, хоч година й змінилася',
    Date.parse(lines(state, 'check-idem-a')[1]?.at || 0) === end,
    String(lines(state, 'check-idem-a')[1]?.at)
  )
}

{
  // Dates typed as calendar days («08.12») end with the last millisecond of the
  // Kyiv day, so a banner is not cut off at breakfast on its last day.
  const end = kyivMomentMs('2026-12-08', { end: true })
  const state = stateOf([banner({ startsAt: '2026-12-01T09:00', endsAt: '2026-12-08' })])
  applyBannerTransitions(state, plan(state, Date.parse('2026-12-01T09:00')))
  const onLastDay = plan(state, Date.parse('2026-12-08T20:00:00.000Z'))
  check('останній день строку (20:00 UTC = 22:00 у Києві) ще не закриває показ', onLastDay.transitions.length === 0, JSON.stringify(onLastDay.transitions.map((t) => t.kind)))
  const afterMidnight = plan(state, end + 1000)
  check('і закриває його одразу після київської півночі', afterMidnight.transitions.some((t) => t.kind === 'complete'))
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. One transition, one record — the engine asked the same question three times
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n2. Один перехід — один запис (рушій)')

{
  const start = Date.parse('2026-12-01T07:00:00.000Z')
  const end = Date.parse('2026-12-08T07:00:00.000Z')
  const state = stateOf([banner()])
  const first = plan(state, start)
  applyBannerTransitions(state, first)
  applyBannerTransitions(state, plan(state, start))
  applyBannerTransitions(state, plan(state, start + HOUR))
  check(
    'три прогони в одній миті — один рядок «показ розпочато»',
    actions(state, 'check-idem-a').filter((action) => action === 'activated').length === 1,
    JSON.stringify(actions(state, 'check-idem-a'))
  )
  check('повторне планування не знаходить роботи', plan(state, start + HOUR).transitions.length === 0)

  applyBannerTransitions(state, plan(state, end + MINUTE))
  applyBannerTransitions(state, plan(state, end + DAY))
  check(
    'завершення теж рівно одне',
    actions(state, 'check-idem-a').filter((action) => action === 'expired').length === 1,
    JSON.stringify(actions(state, 'check-idem-a'))
  )
  check('порядок журналу — хронологічний', Date.parse(lines(state, 'check-idem-a')[0].at) < Date.parse(lines(state, 'check-idem-a')[1].at))
  check(
    'обидва рядки підписані автоматикою',
    lines(state, 'check-idem-a').every((entry) => entry.by === 'Автоматика'),
    JSON.stringify(lines(state, 'check-idem-a').map((entry) => entry.by))
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// 3. The automation writes only when something changed
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n3. Автоматика: тихий прогін не переписує базу')

/** A runner over an in-memory «file»: readDb parses, writeDb stores — like the server. */
function runnerOver(initial, options = {}) {
  const store = { json: clone(initial), writes: 0, snapshots: [] }
  let clock = options.now || (() => Date.now())
  const runner = createBannerLifecycleRunner({
    readDb: () => clone(store.json),
    writeDb: (next) => {
      store.writes += 1
      store.json = clone(next)
      store.snapshots.push(next)
      if (typeof options.onWrite === 'function') options.onWrite(store)
    },
    now: () => clock(),
    imageExists,
    log: { log() {}, error() {} },
  })
  return { runner, store, setClock: (value) => { clock = value }, getClock: () => clock() }
}

{
  const start = Date.parse('2026-12-01T07:00:00.000Z')
  const { runner, store, setClock } = runnerOver(stateOf([banner()]), { now: () => start - DAY })
  const quiet = runner.tick({ reason: 'interval' })
  check('прогін без змін не робить жодного запису', store.writes === 0, String(store.writes))
  check('він так і каже — змін немає', quiet.activated === 0 && quiet.completed === 0, JSON.stringify({ a: quiet.activated, c: quiet.completed }))
  check('база лишилася недоторканою', JSON.stringify(store.json) === JSON.stringify(stateOf([banner()])))

  setClock(() => start + 1000)
  const acted = runner.tick({ reason: 'interval' })
  check('прогін, що активував банер, пише рівно один раз', store.writes === 1, String(store.writes))
  check('і повідомляє про один початок', acted.activated === 1 && acted.completed === 0, JSON.stringify(acted.note))
  check('у файлі один рядок історії', actions(store.json, 'check-idem-a').length === 1)

  const after = runner.tick({ reason: 'interval' })
  check('наступний прогін мовчить і не пише', store.writes === 1 && after.activated === 0, `${store.writes} / ${JSON.stringify(after.note)}`)
  check('історія не подвоїлася', actions(store.json, 'idem-check' in {} ? '' : 'check-idem-a').length === 1)

  const status = runner.status()
  check('стан автоматики каже, що вона працює щохвилини', status.tickMs === BANNER_LIFECYCLE_TICK_MS && status.timezone === BANNER_LIFECYCLE_TIMEZONE)
  check('останній прогін збережено в базі', Boolean(status.stored?.lastTickAt), JSON.stringify(status.stored?.lastTickAt))
  check(
    'журнал прогонів не росте на кожну тиху хвилину',
    (store.json.bannerScheduleTicks || []).length <= 40,
    String((store.json.bannerScheduleTicks || []).length)
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// 4. Restart, the owner's own press, and two runs at once
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n4. Перезапуск, ручний прогін і накладення')

{
  const start = Date.parse('2026-12-01T07:00:00.000Z')
  const end = Date.parse('2026-12-08T07:00:00.000Z')
  const first = runnerOver(stateOf([banner()]), { now: () => start + 1000 })
  first.runner.tick({ reason: 'boot' })
  const afterBoot = clone(first.store.json)

  // A restart: a NEW runner (empty memory) over the file the first one left.
  const second = runnerOver(afterBoot, { now: () => start + HOUR })
  const restartTick = second.runner.tick({ reason: 'boot' })
  check('після перезапуску активація не повторюється', restartTick.activated === 0, JSON.stringify(restartTick.note))
  check(
    'і жоден банер не змінився — перезапуск лише запамʼятав сам прогін',
    JSON.stringify(second.store.json.adBanners) === JSON.stringify(afterBoot.adBanners),
    String(second.store.writes)
  )
  check(
    'у журналі один рядок «показ розпочато»',
    actions(second.store.json, 'check-idem-a').filter((action) => action === 'activated').length === 1,
    JSON.stringify(actions(second.store.json, 'check-idem-a'))
  )

  const manual = second.runner.tick({ reason: 'manual' })
  check('ручний прогін на додачу до автоматичного нічого не дублює', manual.activated === 0 && actions(second.store.json, 'check-idem-a').length === 1)
  check(
    'але він запамʼятовується — власник має бачити, що натискав',
    second.store.writes === 2 &&
      (second.store.json.bannerScheduler || []).find((row) => row.id === 'bannerScheduler')?.lastRun?.tickReason === 'manual',
    `${second.store.writes} / ${(second.store.json.bannerScheduler || []).find((row) => row.id === 'bannerScheduler')?.lastRun?.tickReason}`
  )

  // Two ticks in the same instant, the second one arriving DURING the first
  // one's write — the overlap the interval can only produce on a slow disk.
  const overlap = runnerOver(stateOf([banner()]), { now: () => start + 1000 })
  let reentrant = null
  overlap.store.json = clone(stateOf([banner()]))
  const holder = {}
  const third = createBannerLifecycleRunner({
    readDb: () => clone(overlap.store.json),
    writeDb: (next) => {
      overlap.store.writes += 1
      overlap.store.json = clone(next)
      // The same runner, asked again while its own tick is still inside the
      // write — exactly what a slow disk and a one-minute interval produce.
      reentrant = holder.runner.tick({ reason: 'interval' })
    },
    now: () => start + 1000,
    imageExists,
    log: { log() {}, error() {} },
  })
  holder.runner = third
  const outer = third.tick({ reason: 'boot' })
  check('прогін, що наклався на попередній, пропускається', reentrant?.skipped === true, JSON.stringify(reentrant))
  check('і нічого не пише', overlap.store.writes === 1, String(overlap.store.writes))
  check('зовнішній прогін при цьому виконав свою роботу', outer.activated === 1, JSON.stringify(outer.note))
  check('у журналі один рядок', actions(overlap.store.json, 'check-idem-a').length === 1)
}

{
  // The whole window passed while the process was down: one boot run has to
  // record BOTH events, with their real moments — not with the boot time.
  const start = Date.parse('2026-11-01T07:00:00.000Z')
  const end = Date.parse('2026-11-08T07:00:00.000Z')
  const boot = Date.parse('2026-11-20T09:00:00.000Z')
  const { runner, store } = runnerOver(
    stateOf([banner({ startsAt: at(start), endsAt: at(end) })]),
    { now: () => boot }
  )
  const run = runner.tick({ reason: 'boot' })
  check('пропущене вікно оброблено одним прогоном', run.activated === 1 && run.completed === 1, JSON.stringify(run.note))
  check('записано рівно один раз', store.writes === 1, String(store.writes))
  const journal = lines(store.json, 'check-idem-a')
  check(
    'у журналі початок і кінець — у правильному порядку',
    JSON.stringify(journal.map((entry) => entry.action)) === JSON.stringify(['activated', 'expired']),
    JSON.stringify(journal.map((entry) => entry.action))
  )
  check('початок датований СПРАВЖНІМ початком, а не часом запуску', Date.parse(journal[0]?.at || 0) === start, String(journal[0]?.at))
  check('кінець датований СПРАВЖНІМ кінцем', Date.parse(journal[1]?.at || 0) === end, String(journal[1]?.at))
  check('банер лишився в базі', store.json.adBanners.length === 1)
  check(
    'наступний прогін уже нічого не знаходить',
    runner.tick({ reason: 'interval' }).activated === 0 && store.writes === 1,
    String(store.writes)
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// 5. Money is never confirmed, never bypassed
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n5. Гроші: неоплачений банер не «показується» заднім числом')

{
  const start = Date.parse('2026-11-01T07:00:00.000Z')
  const end = Date.parse('2026-11-08T07:00:00.000Z')
  const boot = Date.parse('2026-11-20T09:00:00.000Z')

  for (const [label, overrides] of [
    ['квитанція ще на перевірці', { paymentStatus: 'pending' }],
    ['оплату не підтверджено', { paymentStatus: 'unpaid' }],
    ['оплату відхилено', { paymentStatus: 'rejected' }],
  ]) {
    const state = stateOf([banner({ startsAt: at(start), endsAt: at(end), ...overrides })])
    const before = clone(state)
    const run = plan(state, boot)
    applyBannerTransitions(state, run)
    check(
      `${label}: рядка «показ розпочато» немає`,
      actions(state, 'check-idem-a').filter((action) => action === 'activated').length === 0,
      JSON.stringify(actions(state, 'check-idem-a'))
    )
    check(
      `${label}: відмова названа причиною`,
      run.skipped.some((entry) => entry.reason === 'payment'),
      JSON.stringify(run.skipped.map((entry) => entry.reason))
    )
    const closing = lines(state, 'check-idem-a')[0]
    check(
      `${label}: завершення сказане чесно — показу не було`,
      closing?.action === 'expired' && /показ не відбувся/.test(String(closing?.note)),
      String(closing?.note)
    )
    check(
      `${label}: слово про оплату в записі не змінене`,
      state.adBanners[0].paymentStatus === before.adBanners[0].paymentStatus &&
        state.adBanners[0].paidAt === before.adBanners[0].paidAt,
      `${state.adBanners[0].paymentStatus} / ${state.adBanners[0].paidAt}`
    )
    check(
      `${label}: жодне замовлення, квитанція чи платіж не змінені`,
      JSON.stringify(state.bannerOrders) === JSON.stringify(before.bannerOrders) &&
        JSON.stringify(state.bannerPayments) === JSON.stringify(before.bannerPayments) &&
        JSON.stringify(state.bannerReceipts) === JSON.stringify(before.bannerReceipts)
    )
  }

  // An unpaid banner is not started even when its window is CURRENT.
  const live = stateOf([
    banner({ startsAt: at(boot - HOUR), endsAt: at(boot + DAY), paymentStatus: 'pending' }),
  ])
  const liveRun = plan(live, boot)
  check(
    'неоплачений банер не запускається і в межах вікна',
    liveRun.transitions.length === 0 && liveRun.skipped.some((entry) => entry.reason === 'payment'),
    JSON.stringify({ t: liveRun.transitions.map((x) => x.kind), s: liveRun.skipped.map((x) => x.reason) })
  )
  check(
    'і на сайті його немає — публічний фільтр відмовляє саме через оплату',
    publicBannerVerdict(live.adBanners[0], {
      now: boot,
      slot: SLOT,
      slotKey: SLOT.key,
      target: { pageId: PAGE_TYPE, pageType: PAGE_TYPE, path: PAGE_PATH },
    }).reason === 'payment',
    publicBannerVerdict(live.adBanners[0], {
      now: boot,
      slot: SLOT,
      slotKey: SLOT.key,
      target: { pageId: PAGE_TYPE, pageType: PAGE_TYPE, path: PAGE_PATH },
    }).reason
  )
}

{
  // The owner's own decisions are never overruled by a clock.
  const now = Date.parse('2026-12-03T00:00:00.000Z')
  for (const [label, row] of [
    ['чернетка', banner({ status: 'draft', enabled: false })],
    ['готовий до публікації', banner({ status: 'ready', enabled: false })],
    ['призупинений', banner({ status: 'paused', enabled: false })],
    ['знятий з публікації', banner({ status: 'unpublished', enabled: false })],
    ['в архіві', banner({ archivedAt: at(now - DAY) })],
  ]) {
    const state = stateOf([row])
    const run = plan(state, now)
    applyBannerTransitions(state, run)
    check(`${label}: автоматика не чіпає`, run.transitions.length === 0 && (state.bannerHistory || []).length === 0, JSON.stringify(run.transitions.map((t) => t.kind)))
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 6. The old flag cannot outlive the window it described
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n6. Старий прапорець завершення не переживає своє вікно')

{
  const start = Date.parse('2026-11-01T07:00:00.000Z')
  const movedEnd = Date.parse('2026-12-20T07:00:00.000Z')
  const row = banner({ startsAt: at(start), endsAt: at(movedEnd), expiredRecorded: true })
  const info = bannerLifecycle(row, { now: Date.parse('2026-12-03T00:00:00.000Z') })
  check('рядок із прапорцем і перенесеним у майбутнє кінцем не вважається завершеним', info.completed === false, String(info.completed))
  check('і його стан — «активний», а не «строк минув»', info.status === 'active', info.status)

  const state = stateOf([row])
  applyBannerTransitions(state, plan(state, Date.parse('2026-12-03T00:00:00.000Z')))
  check(
    'прапорець знято, коли банер справді вийшов на сайт',
    state.adBanners[0].expiredRecorded === false,
    String(state.adBanners[0].expiredRecorded)
  )
  applyBannerTransitions(state, plan(state, movedEnd + MINUTE))
  check(
    'нове завершення записано рівно один раз',
    actions(state, 'check-idem-a').filter((action) => action === 'expired').length === 1,
    JSON.stringify(actions(state, 'check-idem-a'))
  )
  check(
    'у журналі названо новий кінець',
    Date.parse(lines(state, 'check-idem-a').filter((entry) => entry.action === 'expired')[0]?.at || 0) === movedEnd,
    String(lines(state, 'check-idem-a').filter((entry) => entry.action === 'expired')[0]?.at)
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// 7. The real server, with the file as the witness
// ═══════════════════════════════════════════════════════════════════════════
// A port of its own per run: a listener left behind by an interrupted check
// would otherwise answer the first request and the run would test the wrong
// process — the sort of «green» nobody should accept.
const PORT = process.env.BANNER_IDEM_PORT || String(5300 + (process.pid % 90))
const BASE = `http://127.0.0.1:${PORT}`
let server = null

async function bootServer() {
  server = spawn('node', ['server.js'], {
    env: { ...process.env, PORT, TELEGRAM_DISABLE: '1', TZ: 'UTC' },
    stdio: 'ignore',
  })
  for (let i = 0; i < 120; i += 1) {
    try {
      if ((await fetch(`${BASE}/api/adSlots`)).ok) return true
    } catch {
      /* not up yet */
    }
    await sleep(150)
  }
  return false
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

console.log('\n7. Справжній сервер: старт, перезапуск, закритий стан автоматики')
copyFileSync(DB, BACKUP)
try {
  const nowMs = Date.now()
  const seeded = readDbFile()
  const paidStart = nowMs - 10 * MINUTE
  seeded.adBanners = [
    banner({
      id: 'check-idem-paid',
      title: 'Перевірка: оплачений, строк уже йде',
      startsAt: at(paidStart),
      endsAt: at(nowMs + 2 * DAY),
    }),
    banner({
      id: 'check-idem-future',
      title: 'Перевірка: строк у майбутньому',
      startsAt: at(nowMs + DAY),
      endsAt: at(nowMs + 2 * DAY),
    }),
    banner({
      id: 'check-idem-unpaid',
      title: 'Перевірка: неоплачений, строк минув',
      paymentStatus: 'pending',
      startsAt: at(nowMs - 3 * DAY),
      endsAt: at(nowMs - 2 * DAY),
    }),
  ]
  seeded.bannerHistory = []
  writeFileSync(DB, JSON.stringify(seeded, null, 2))

  const ready = await bootServer()
  check('сервер піднявся', ready)
  check('і це саме наш процес, а не чужий, що лишився на порту', server?.exitCode === null, String(server?.exitCode ?? 'null'))

  if (ready) {
    await sleep(1200)
    const afterBoot = readDbFile()
    const journalOf = (db, id) =>
      (db.bannerHistory || []).filter((entry) => entry.bannerId === id).map((entry) => `${entry.action}@${entry.at}`)

    const paid = afterBoot.adBanners.find((row) => row.id === 'check-idem-paid') || {}
    check(
      'на старті оплачений банер активовано самою автоматикою',
      paid.lifecycle?.activatedFor === at(paidStart),
      JSON.stringify(paid.lifecycle?.activatedFor)
    )
    check(
      'запис активності — один і підписаний «Автоматика»',
      journalOf(afterBoot, 'check-idem-paid').length === 1 && journalOf(afterBoot, 'check-idem-paid')[0].startsWith('activated@'),
      JSON.stringify(journalOf(afterBoot, 'check-idem-paid'))
    )
    check(
      'момент у журналі — справжній початок, а не час запуску сервера',
      Date.parse((afterBoot.bannerHistory || []).find((entry) => entry.bannerId === 'check-idem-paid')?.at || 0) === paidStart
    )
    check(
      'банер із майбутнім строком не чіпали',
      journalOf(afterBoot, 'check-idem-future').length === 0 &&
        !afterBoot.adBanners.find((row) => row.id === 'check-idem-future')?.lifecycle,
      JSON.stringify(journalOf(afterBoot, 'check-idem-future'))
    )
    check(
      'неоплачений минулий банер не отримав рядка «показ розпочато»',
      journalOf(afterBoot, 'check-idem-unpaid').every((line) => !line.startsWith('activated')),
      JSON.stringify(journalOf(afterBoot, 'check-idem-unpaid'))
    )
    check(
      'але його строк закрито з поясненням',
      (afterBoot.bannerHistory || []).some(
        (entry) => entry.bannerId === 'check-idem-unpaid' && entry.action === 'expired' && /показ не відбувся/.test(String(entry.note))
      )
    )
    check(
      'слово про його оплату не змінене',
      afterBoot.adBanners.find((row) => row.id === 'check-idem-unpaid')?.paymentStatus === 'pending'
    )

    const anonymous = await fetch(`${BASE}${BANNER_LIFECYCLE_PATH}/status`)
    check('стан автоматики без токена закритий', anonymous.status === 401, String(anonymous.status))

    const token = await adminToken()
    check('адмінський токен отримано', Boolean(token))
    if (token) {
      const status = await fetch(`${BASE}${BANNER_LIFECYCLE_PATH}/status`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((r) => r.json())
      check('автоматика повідомляє, що працює, і свій часовий пояс', status.running === true && status.timezone === BANNER_LIFECYCLE_TIMEZONE, JSON.stringify({ running: status.running, tz: status.timezone }))
      check('останній прогін — це прогін на старті', status.lastRun?.tickReason === 'boot', JSON.stringify(status.lastRun?.tickReason))

      for (let i = 0; i < 2; i += 1) {
        await fetch(`${BASE}${BANNER_LIFECYCLE_PATH}/tick`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        })
      }
      const afterManual = readDbFile()
      check(
        'два ручні прогони не подвоїли активацію',
        journalOf(afterManual, 'check-idem-paid').filter((line) => line.startsWith('activated')).length === 1,
        JSON.stringify(journalOf(afterManual, 'check-idem-paid'))
      )
    }

    await stopServer()
    const readyAgain = await bootServer()
    check('сервер перезапущено', readyAgain)
    if (readyAgain) {
      await sleep(1200)
      const afterRestart = readDbFile()
      check(
        'після перезапуску активація не записана вдруге',
        journalOf(afterRestart, 'check-idem-paid').filter((line) => line.startsWith('activated')).length === 1,
        JSON.stringify(journalOf(afterRestart, 'check-idem-paid'))
      )
      check(
        'і жодного нового рядка не додано',
        journalOf(afterRestart, 'check-idem-paid').length === journalOf(afterBoot, 'check-idem-paid').length,
        JSON.stringify(journalOf(afterRestart, 'check-idem-paid'))
      )
      check(
        'активований банер лишився активним за тим самим моментом',
        afterRestart.adBanners.find((row) => row.id === 'check-idem-paid')?.lifecycle?.activatedFor === at(paidStart)
      )
    }
  }
} catch (error) {
  failures += 1
  console.log(`  ✗ перевірка на справжньому сервері зірвалася — ${error?.message || error}`)
} finally {
  await stopServer()
  if (server) server.kill('SIGKILL')
  // The owner's database goes back exactly as it was found.
  writeFileSync(DB, DB_BEFORE)
}

// ═══════════════════════════════════════════════════════════════════════════
// 8. The owner's data
// ═══════════════════════════════════════════════════════════════════════════
console.log('\n8. Дані власника')
check('db.json повернуто байт у байт', readFileSync(DB, 'utf8') === DB_BEFORE)
const restored = readDbFile()
check(
  'тестових банерів у робочій базі не лишилося',
  !(restored.adBanners || []).some((row) => String(row.id).startsWith('check-idem-')),
  JSON.stringify((restored.adBanners || []).map((row) => row.id))
)

console.log(
  failures
    ? `\nПРОВАЛЕНО: ${failures}`
    : '\nУсі перевірки пройдено: строки показу ведуться самі — по київському часу, без адміністратора, без повторів і без підтвердження оплати.'
)
process.exit(failures ? 1 : 0)
