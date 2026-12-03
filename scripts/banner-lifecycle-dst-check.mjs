// ── ПЕРЕХІД НА ЛІТНІЙ І ЗИМОВИЙ ЧАС — ПРИЙМАЛЬНА ПЕРЕВІРКА ЧАСТИНИ 7.4 ───
//
//   node scripts/banner-lifecycle-dst-check.mjs
//
// Частина 7.4 вимагає: «для MARKET.COM.UA застосовувати час України з
// урахуванням переходу на літній і зимовий час», «банер не запускався раніше
// строку і не продовжував відображатися після завершення» і «після перезапуску
// пропущені події оброблялися коректно». Дві ночі на рік — це єдині моменти,
// коли ці три обіцянки можуть розійтися з правдою:
//
//   ніч на 29 березня 2026   о 03:00 стрілки стрибають на 04:00 → доба 23 години
//   ніч на 25 жовтня 2026    о 04:00 стрілки вертаються на 03:00 → доба 25 годин
//
// Перевірка доводить числами, що обидві ночі нічого не зсувають:
//
//   1. ГОДИННИК. Тривалість київської доби навколо переходів (23 / 24 / 25
//      годин), зимовий і літній зсув, неіснуючий час «03:30» у ніч переходу,
//      двозначний «02:30» у ніч повернення, і те, що момент із поясом читається
//      як абсолютний.
//   2. ВІКНО В БАЗІ. Банер, чий строк закінчується 25 жовтня, живий до
//      23:59:59.999 київської доби — і НЕ зникає на годину раніше (типова
//      помилка «додати +3 до UTC»). Банер, чий строк закінчується 29 березня,
//      теж закінчується рівно о півночі, а не на годину пізніше.
//   3. АКТИВАЦІЯ В МИТЬ, ЩО ІСНУЄ ЛИШЕ В ОДНОМУ ЗСУВІ. «02:30» у ніч повернення
//      буває двічі; система вибирає перший, справжній момент і не активує банер
//      ні секундою раніше. У ніч стрибка «03:30» не існує — система ставить
//      його на перший реальний момент (04:30), а не в порожнечу й не в NaN.
//   4. ТИЖДЕНЬ ЧЕРЕЗ ПЕРЕХІД. Оплачені 7 діб через ніч повернення — це 169
//      абсолютних годин, але власник бачить ті самі «10:00» на обох кінцях.
//      Строк не стає коротшим або довшим від зміни стрілок.
//   5. ПРОПУЩЕНЕ ВІКНО (перезапуск у ніч переходу). Catch-up на старті записує
//      початок і завершення З ЇХНІМИ СПРАВЖНІМИ МОМЕНТАМИ (а не «зараз»),
//      рівно один раз; другий прогін і другий runner (перезапуск) не додають
//      нічого, а тихий прогін не переписує базу.
//
// НІЧОГО НЕ ЗАПИСУЄТЬСЯ: перевірка працює на копії бази В ПАМ'ЯТІ, db.json
// лише читається — його байти порівнюються на початку й у кінці. Процес
// запускається з TZ=UTC, тобто саме так, як сервер у контейнері, — інакше
// перевірка перевіряла б годинник своєї машини, а не проєкту.

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

// The container's clock — deliberately NOT Kyiv.
process.env.TZ = 'UTC'

const DB_BEFORE = readFileSync('db.json', 'utf8')
const db = JSON.parse(DB_BEFORE)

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

const {
  BANNER_LIFECYCLE_TIMEZONE,
  applyBannerTransitions,
  bannerLifecycle,
  bannerWindow,
  kyivMomentMs,
  lifecycleMomentLabel,
  planBannerTransitions,
  withKyivWindow,
} = await import('../src/lib/bannerLifecycle.js')
const { createBannerLifecycleRunner } = await import('../server-banner-lifecycle.js')

const slots = Array.isArray(db.adSlots) ? db.adSlots : []
const IMAGE = '/uploads/1796085657389-3f0a8aff.png'
const HOUR = 60 * 60 * 1000
const MINUTE = 60 * 1000
const iso = (ms) => new Date(ms).toISOString()

const SPRING_NIGHT = '2026-03-29' // 03:00 → 04:00 (доба 23 години)
const AUTUMN_NIGHT = '2026-10-25' // 04:00 → 03:00 (доба 25 годин)

/** A banner the way the panel stores one — every fact the readiness gate asks. */
function banner(overrides = {}) {
  return {
    id: 'check-dst-a',
    title: 'Перевірка переходу часу',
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
    priceBase: 400,
    termDays: 7,
    paymentStatus: 'paid',
    paidAt: '2026-10-18T09:00:00.000Z',
    status: 'published',
    enabled: true,
    createdAt: '2026-10-18T09:00:00.000Z',
    ...overrides,
  }
}

/** A database of one banner, built from the owner's real places. */
const dbWith = (...rows) => ({
  adBanners: rows,
  adSlots: slots,
  bannerOrders: [],
  bannerFormSettings: { historyLimit: 50 },
})

/**
 * The plan for one banner at one moment — what the clock would record.
 *
 * `imageExists` is a stub returning true: the acceptance gate also asks whether
 * the file is on disk, and this check is about time, not about storage.
 */
const planAt = (row, now) => planBannerTransitions(dbWith(row), { now, imageExists: () => true })

console.log(
  `\n1. Годинник: процес ${Intl.DateTimeFormat().resolvedOptions().timeZone}, строки — ${BANNER_LIFECYCLE_TIMEZONE}`
)

// ── The length of the Kyiv day, either side of each clock change ───────────
const dayStart = (day) => kyivMomentMs(day)
const dayEnd = (day) => kyivMomentMs(day, { end: true })
const dayHours = (day) => (dayEnd(day) - dayStart(day) + 1) / HOUR

check(
  'доба перед стрибком (28 березня) — 24 години',
  dayHours('2026-03-28') === 24,
  `${dayHours('2026-03-28')} год`
)
check(
  'доба стрибка (29 березня) — 23 години',
  dayHours(SPRING_NIGHT) === 23,
  `${dayHours(SPRING_NIGHT)} год`
)
check(
  'доба повернення (25 жовтня) — 25 годин',
  dayHours(AUTUMN_NIGHT) === 25,
  `${dayHours(AUTUMN_NIGHT)} год`
)
check(
  'звичайна доба (1 грудня) — 24 години',
  dayHours('2026-12-01') === 24,
  `${dayHours('2026-12-01')} год`
)
check(
  'північ 29 березня — це 22:00 UTC напередодні (зимовий зсув +2)',
  iso(dayStart(SPRING_NIGHT)) === '2026-03-28T22:00:00.000Z',
  iso(dayStart(SPRING_NIGHT))
)
check(
  'північ 25 жовтня — це 21:00 UTC напередодні (літній зсув +3)',
  iso(dayStart(AUTUMN_NIGHT)) === '2026-10-24T21:00:00.000Z',
  iso(dayStart(AUTUMN_NIGHT))
)
check(
  'кінець 25 жовтня — 21:59:59.999 UTC (двадцять п’ять годин потому)',
  iso(dayEnd(AUTUMN_NIGHT)) === '2026-10-25T21:59:59.999Z',
  iso(dayEnd(AUTUMN_NIGHT))
)
check(
  'кінець 29 березня — 20:59:59.999 UTC (двадцять три години потому)',
  iso(dayEnd(SPRING_NIGHT)) === '2026-03-29T20:59:59.999Z',
  iso(dayEnd(SPRING_NIGHT))
)

// ── Winter and summer offsets, and the two awkward wall clocks ─────────────
check(
  '09:00 узимку — 07:00 UTC',
  kyivMomentMs('2026-12-01T09:00') === Date.parse('2026-12-01T07:00:00.000Z')
)
check(
  '09:00 влітку — 06:00 UTC',
  kyivMomentMs('2026-07-01T09:00') === Date.parse('2026-07-01T06:00:00.000Z')
)
check(
  'момент із власним поясом не перераховується вдруге',
  kyivMomentMs('2026-03-28T22:00:00.000Z') === Date.parse('2026-03-28T22:00:00.000Z')
)
check(
  'старий рядок без пояса зводиться до того самого моменту, а не до «+2 години»',
  withKyivWindow({ startsAt: '2026-10-24T12:00' }).startsAt === '2026-10-24T09:00:00.000Z',
  withKyivWindow({ startsAt: '2026-10-24T12:00' }).startsAt
)

// 03:30 навесні просто не існує: стрілки вже показують 04:30.
const gapMoment = kyivMomentMs('2026-03-29T03:30')
check('неіснуючий час «03:30» у ніч стрибка не стає NaN', Number.isFinite(gapMoment), iso(gapMoment))
check(
  'і лягає на перший реальний момент — 04:30 за Києвом (01:30 UTC)',
  gapMoment === Date.parse('2026-03-29T01:30:00.000Z'),
  iso(gapMoment)
)
check(
  'у панелі цей момент так і читається — 04:30, без «зсуву на годину»',
  lifecycleMomentLabel(iso(gapMoment)) === '29 бер. 2026, 04:30',
  lifecycleMomentLabel(iso(gapMoment))
)

// 02:30 восени буває двічі — система бере перший, справжній.
const ambiguous = kyivMomentMs('2026-10-25T02:30')
check(
  'двозначний «02:30» у ніч повернення читається як перший момент (23:30 UTC напередодні)',
  ambiguous === Date.parse('2026-10-24T23:30:00.000Z'),
  iso(ambiguous)
)
check(
  'і показується власнику тим самим часом, який він ввів',
  lifecycleMomentLabel(iso(ambiguous)) === '25 жовт. 2026, 02:30',
  lifecycleMomentLabel(iso(ambiguous))
)

console.log('\n2. Вікно в базі: строк не зсувається на годину')

// A campaign paid until the very end of 25 October.
const autumnEndRow = banner({
  id: 'check-dst-autumn',
  startsAt: '2026-10-20T10:00',
  endsAt: AUTUMN_NIGHT,
})
const autumnWindow = bannerWindow(autumnEndRow)
check(
  'вікно банера читається в київському часі, а не в часі контейнера',
  iso(autumnWindow.startMs) === '2026-10-20T07:00:00.000Z',
  iso(autumnWindow.startMs)
)
check(
  'кінець строку — остання мілісекунда 25 жовтня за Києвом',
  iso(autumnWindow.endMs) === '2026-10-25T21:59:59.999Z',
  iso(autumnWindow.endMs)
)
check(
  'строк не «минає» на годину раніше — 23:59 за Києвом ще в межах строку',
  planAt(autumnEndRow, Date.parse('2026-10-25T21:00:00.000Z')).transitions.every(
    (entry) => entry.kind !== 'complete'
  )
)
check(
  'і завершується рівно тоді, коли настала північ 26 жовтня',
  planAt(autumnEndRow, Date.parse('2026-10-25T22:00:00.000Z')).transitions.some(
    (entry) => entry.kind === 'complete'
  )
)

// A campaign whose window ends on the short spring day.
const springEndRow = banner({
  id: 'check-dst-spring',
  startsAt: '2026-03-25T10:00',
  endsAt: SPRING_NIGHT,
})
const springWindow = bannerWindow(springEndRow)
check(
  'кінець короткого дня — 20:59:59.999 UTC, тобто 23:59:59.999 за Києвом',
  iso(springWindow.endMs) === '2026-03-29T20:59:59.999Z',
  iso(springWindow.endMs)
)
check(
  'і не триває на годину довше — о 22:30 UTC банер уже завершено',
  planAt(springEndRow, Date.parse('2026-03-29T22:30:00.000Z')).transitions.some(
    (entry) => entry.kind === 'complete'
  )
)

console.log('\n3. Активація в мить, що існує лише в одному зсуві')

// The banner starts inside the repeated hour — 02:30 Kyiv, first occurrence.
const repeatedRow = banner({
  id: 'check-dst-repeated',
  startsAt: '2026-10-25T02:30',
  endsAt: '2026-11-01T10:00',
})
const beforeStart = planAt(repeatedRow, Date.parse('2026-10-24T23:30:00.000Z') - MINUTE)
check(
  'за хвилину до початку нічого не відбувається',
  beforeStart.transitions.length === 0,
  JSON.stringify(beforeStart.transitions.map((entry) => entry.kind))
)
const atStart = planAt(repeatedRow, Date.parse('2026-10-24T23:30:00.000Z'))
const activation = atStart.transitions.find((entry) => entry.kind === 'activate')
check('у мить початку банер активовано', Boolean(activation))
check(
  'записано СПРАВЖНІЙ момент початку, а не час прогону',
  activation?.at === '2026-10-24T23:30:00.000Z',
  activation?.at
)
check(
  'у журналі цей момент названо київським часом, який ввів власник',
  activation?.history?.note?.includes('02:30') || false,
  activation?.history?.note
)
const secondHourDb = dbWith(repeatedRow)
applyBannerTransitions(
  secondHourDb,
  planBannerTransitions(secondHourDb, {
    now: Date.parse('2026-10-24T23:30:00.000Z'),
    imageExists: () => true,
  })
)
const secondHour = planBannerTransitions(secondHourDb, {
  now: Date.parse('2026-10-25T00:30:00.000Z'),
  imageExists: () => true,
})
check(
  'коли та сама «02:30» приходить удруге, активація не повторюється',
  secondHour.transitions.every((entry) => entry.kind !== 'activate'),
  JSON.stringify(secondHour.transitions.map((entry) => entry.kind))
)
// A banner starting at a wall clock that does not exist.
const gapRow = banner({
  id: 'check-dst-gap',
  startsAt: '2026-03-29T03:30',
  endsAt: '2026-04-05T10:00',
})
const gapWindow = bannerWindow(gapRow)
check(
  'неіснуючий час початку стає реальним моментом 04:30 за Києвом',
  iso(gapWindow.startMs) === '2026-03-29T01:30:00.000Z',
  iso(gapWindow.startMs)
)
check('вікно не вважається зламаним', gapWindow.broken === false)
check(
  'за секунду до цього моменту банер ще не активний',
  planAt(gapRow, Date.parse('2026-03-29T01:29:59.000Z')).transitions.length === 0
)
check(
  'у цей момент — активний',
  planAt(gapRow, Date.parse('2026-03-29T01:30:00.000Z')).transitions.some(
    (entry) => entry.kind === 'activate'
  )
)

console.log('\n4. Тиждень через перехід: ті самі «10:00» на обох кінцях')

const weekRow = banner({
  id: 'check-dst-week',
  startsAt: '2026-10-20T10:00',
  endsAt: '2026-10-27T10:00',
})
const weekWindow = bannerWindow(weekRow)
check(
  'абсолютна тривалість — 169 годин: доба повернення справді має 25 годин',
  (weekWindow.endMs - weekWindow.startMs) / HOUR === 169,
  `${(weekWindow.endMs - weekWindow.startMs) / HOUR} год`
)
check(
  'початок і кінець показуються власнику тим самим часом «10:00»',
  lifecycleMomentLabel(iso(weekWindow.startMs)).endsWith('10:00') &&
    lifecycleMomentLabel(iso(weekWindow.endMs)).endsWith('10:00'),
  `${lifecycleMomentLabel(iso(weekWindow.startMs))} → ${lifecycleMomentLabel(iso(weekWindow.endMs))}`
)
const weekSpring = bannerWindow(
  banner({ id: 'check-dst-week-spring', startsAt: '2026-03-24T10:00', endsAt: '2026-03-31T10:00' })
)
check(
  'тиждень через стрибок — 167 годин, і власник знову бачить «10:00»',
  (weekSpring.endMs - weekSpring.startMs) / HOUR === 167 &&
    lifecycleMomentLabel(iso(weekSpring.endMs)).endsWith('10:00'),
  `${(weekSpring.endMs - weekSpring.startMs) / HOUR} год, ${lifecycleMomentLabel(iso(weekSpring.endMs))}`
)

console.log('\n5. Пропущене вікно в ніч переходу: catch-up і перезапуск')

// The server was down from 24 October to 26 October: the window opened and
// closed during the clock change.
const missedRow = banner({
  id: 'check-dst-missed',
  startsAt: AUTUMN_NIGHT,
  endsAt: AUTUMN_NIGHT,
})
let memoryDb = dbWith(missedRow)
let writes = 0
const makeRunner = (startAt) =>
  createBannerLifecycleRunner({
    readDb: () => memoryDb,
    writeDb: (next) => {
      memoryDb = next
      writes += 1
    },
    now: () => startAt,
    imageExists: () => true,
    log: { log() {}, error() {} },
  })

const bootRunner = makeRunner(Date.parse('2026-10-26T08:00:00.000Z'))
const bootRun = bootRunner.tick({ reason: 'boot' })
check('catch-up обробив пропущене вікно', bootRun.activated === 1 && bootRun.completed === 1, JSON.stringify(bootRun))
check('і записав це в базу рівно одним записом', writes === 1, String(writes))

const history = Array.isArray(memoryDb.bannerHistory) ? memoryDb.bannerHistory : []
const startLine = history.find((line) => line.bannerId === 'check-dst-missed' && line.action === 'activated')
const endLine = history.find((line) => line.bannerId === 'check-dst-missed' && line.action === 'expired')
check('у журналі є рядок початку', Boolean(startLine))
check('у журналі є рядок завершення', Boolean(endLine))
check(
  'початок записано справжнім моментом півночі 25 жовтня, а не часом запуску',
  startLine?.at === '2026-10-24T21:00:00.000Z',
  startLine?.at
)
check(
  'завершення записано останньою мілісекундою 25 жовтня',
  endLine?.at === '2026-10-25T21:59:59.999Z',
  endLine?.at
)
check(
  'обидва рядки підписані автоматикою',
  startLine?.by === 'Автоматика' && endLine?.by === 'Автоматика'
)
check(
  'у журналі рівно два рядки — жодного дубля',
  history.filter((line) => line.bannerId === 'check-dst-missed').length === 2,
  String(history.filter((line) => line.bannerId === 'check-dst-missed').length)
)

// Restart: a second runner on the same database must find nothing to do.
const restartRunner = makeRunner(Date.parse('2026-10-26T09:00:00.000Z'))
const restartRun = restartRunner.tick({ reason: 'boot' })
check(
  'після перезапуску automatic не додає нічого',
  restartRun.activated === 0 && restartRun.completed === 0,
  JSON.stringify(restartRun)
)
check(
  'другого запису початок/завершення не з’явилося',
  history.filter((line) => line.bannerId === 'check-dst-missed').length === 2
)

// A quiet interval tick must not rewrite the owner's file at all.
const writesBefore = writes
restartRunner.tick({ reason: 'interval' })
check('тихий прогін не переписує базу', writes === writesBefore, `${writes} ≠ ${writesBefore}`)

// The stored row still exists: a finished banner is never deleted.
const stored = (memoryDb.adBanners || []).find((row) => row.id === 'check-dst-missed')
check('завершений банер лишився в базі зі своїм зображенням', stored?.imageUrl === IMAGE)
check(
  'його стан — «завершено», а не «видалено»',
  bannerLifecycle(stored, { now: Date.parse('2026-10-26T09:00:00.000Z') }).archived === false
)

console.log('\n6. Дані власника')

check('db.json повернуто байт у байт', readFileSync('db.json', 'utf8') === DB_BEFORE)
check('тестових банерів у робочій базі не лишилося', (JSON.parse(DB_BEFORE).adBanners || []).length === 0)

console.log(
  failures === 0
    ? '\n✓ Перехід на літній і зимовий час нічого не зсуває: строки показу рахуються київським часом і переживають обидві ночі.'
    : `\n✗ Не пройдено перевірок: ${failures}`
)
process.exitCode = failures === 0 ? 0 : 1
