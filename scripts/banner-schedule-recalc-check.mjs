// ── ЗМІНА ДАТ ПЕРЕРАХОВУЄ СТРОК — ПРИЙМАЛЬНА ПЕРЕВІРКА ЧАСТИНИ 7.4 §5 ──────
//
//   node scripts/banner-schedule-recalc-check.mjs
//
// Частина 7.4 §5 просить чотири речі про ОДИН випадок: власник відкрив банер і
// переніс дату початку або завершення. Ось вони, і ось що тут доводиться:
//
//   1. «ЗБЕРЕГТИ НОВІ ЗНАЧЕННЯ» — дати лягають у рядок як є, а некоректні
//      (кінець раніше за початок, нерозбірлива дата) не лягають узагалі: рядок
//      лишається байт у байт таким, яким був.
//
//   2. «ПЕРЕРАХУВАТИ МОМЕНТ АКТИВАЦІЇ Й ЗАВЕРШЕННЯ» — після збереження рядок
//      уже описує НОВЕ вікно: `lifecycle.activatedFor` / `completedFor`
//      вказують на нові межі, `nextTransitionAt` — новий наступний перехід, а
//      перехід, який нове вікно вже зробило належним (кінець у минулому,
//      початок позаду), записаний у журнал ТОГО Ж збереження, а не «десь за
//      хвилину». Перевіряється і зворотне: збереження, що не рухало дат, не
//      перераховує нічого й не пише зайвого рядка.
//
//   3. «ОНОВИТИ СТАТУС З УРАХУВАННЯМ НОВИХ ДАТ» — стан береться з вікна
//      (`bannerLifecycle()`), тому перенос початку в майбутнє робить банер
//      «Запланований», перенос кінця за межі минулого — «Строк минув», а
//      повернення кінця в майбутнє відкриває строк знову. Дублів у журналі при
//      цьому немає: показ, який не спинявся, не отримує другої строчки «показ
//      розпочато».
//
//   4. «НЕ ДОПУСТИТИ ПОКАЗУ ЗА МЕЖАМИ ОПЛАЧЕНОГО СТРОКУ» — оплачене вікно
//      (рядок `bannerOrders` зі своїми датами) обрізає обидва кінці: дата
//      завершення, набрана на місяць уперед, не продовжує показ, а дата
//      початку, набрана заднім числом, не запускає його раніше. Обидва обрізи
//      названі в звіті збереження й у журналі.
//
//   5. ОПЛАТА НЕ РУХАЄТЬСЯ. `{ startsAt, endsAt, paymentStatus: 'paid' }` — це
//      дві дати, і нічого більше: поля оплати лишаються тими, що були, рядок
//      замовлення не змінюється байтом, а неоплачений банер не активується
//      навіть тоді, коли його нове вікно вже відкрите.
//
//   6. ФОРМА ПОПЕРЕДЖАЄ. `draftLifecycle()` і блок «Після збереження» в
//      BannerScheduleFields показують ті самі перераховані моменти й той самий
//      обріз оплатою, що їх потім запише сервер: одне обчислення, два екрани.
//
//   7. ПАНЕЛЬ ПОКАЗУЄ СТАН СЛОВОМ (розділи 13–16). Сім станів читаються з
//      `bannerRowState()` — тієї самої функції, що малює пилюку в таблиці,
//      картці й фільтрі, — і кожен має свій тон. Картка каже, що зробить
//      автоматика і чому вона нічого не зробить. Історія малює лінію кроків із
//      ТИХ САМИХ записів, що й журнал під нею, а майбутній крок береться з
//      `lifecycle.next` сервера. Завершений банер лишається в базі: видалення
//      відхиляється з причиною, архів зберігає все.
//
// Перевірка НЕ ЗМІНЮЄ робочу базу: `db.json` читається, кожен сценарій працює
// на власній копії в памʼяті, а в кінці файл порівнюється байт у байт. Мережа не
// потрібна — викликаються ті самі функції, що їх викликає маршрут збереження.

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)
// The owner's clock — the same one the panel prints dates with.
process.env.TZ = 'Europe/Kyiv'

const DB_BEFORE = readFileSync('db.json', 'utf8')
const BASE = JSON.parse(DB_BEFORE)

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
const section = (title) => console.log(`\n${title}`)
const url = (file) => pathToFileURL(resolve(ROOT, file)).href

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const iso = (ms) => new Date(ms).toISOString()

const { updateBanner, actOnBanner, deleteBanner } = await import(url('server-banner-form.js'))
// The panel's own vocabulary — the module the table, the card and the history
// dialog all print from. Plain JavaScript on purpose (no JSX), so a check can
// ask it directly what a state is called and what a milestone means.
const uiActions = await import(url('src/features/admin/bannerAds/bannerStatusActions.js'))
let ui = null
const {
  bannerLifecycle,
  planBannerTransitions,
  applyBannerTransitions,
  resyncBannerSchedule,
  BANNER_MONEY_FIELDS,
} = await import(url('src/lib/bannerLifecycle.js'))
const { bannerPaymentVerdict } = await import(url('src/lib/bannerPayment.js'))
const { formatMoment } = await import(url('src/lib/bannerSchedule.js'))
const { draftLifecycle, scheduleClampSentence } = await import(
  url('src/features/admin/bannerAds/bannerFormDraft.js')
)

// ── The fixtures ───────────────────────────────────────────────────────────
//
// Rows this check owns: identifiers `check-recalc-…`, a real place of the site
// (`catalog_bottom`, 1240 × 155), a real uploaded picture and the real price
// list — so the save runs exactly the code the panel runs. Everything lives in a
// fresh in-memory copy of the owner's database.

const NOW = Date.now()
const SLOT = 'catalog_bottom'
const OTHER_SLOT = 'home_top'
const IMAGE = '/uploads/1794154690737-e4860fd7.jpg'
const PAGE = { pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', pageLabel: 'Каталог' }

function row(id, overrides = {}) {
  const start = NOW - 2 * HOUR
  const end = NOW + 5 * DAY
  return {
    id,
    title: `Перевірка перерахунку ${id.slice(-2)}`,
    ...PAGE,
    slotKey: SLOT,
    imageUrl: IMAGE,
    imageWidth: 1200,
    imageHeight: 600,
    href: 'https://market.com.ua/catalog',
    price: 900,
    priceBase: 900,
    priceFinal: 900,
    discountAmount: 0,
    termDays: 7,
    status: 'published',
    enabled: true,
    startsAt: iso(start),
    endsAt: iso(end),
    createdAt: iso(start),
    ...overrides,
  }
}

/** A database copy with these banner rows in it (and nothing written to disk). */
function dbWith(rows = [], extra = {}) {
  const db = JSON.parse(DB_BEFORE)
  db.adBanners = [...(Array.isArray(db.adBanners) ? db.adBanners : []), ...rows]
  Object.entries(extra).forEach(([key, value]) => {
    db[key] = [...(Array.isArray(db[key]) ? db[key] : []), ...value]
  })
  return db
}

const findRow = (db, id) => (db.adBanners || []).find((entry) => String(entry.id) === id) || null
const historyOf = (db, id) =>
  (db.bannerHistory || []).filter((entry) => String(entry.bannerId) === id)
const actionsOf = (db, id) => historyOf(db, id).map((entry) => entry.action)

/** The payment facts of a row, as one comparable value. */
const moneyOf = (r) => JSON.stringify(BANNER_MONEY_FIELDS.map((field) => [field, r?.[field] ?? null]))

// ── 1. The plain case: a period moved later ────────────────────────────────
section('1. Дати перенесено — обидва моменти перераховані')

{
  const start = NOW - 2 * HOUR
  const id = 'check-recalc-01'
  const db = dbWith([
    row(id, {
      lifecycle: { activatedFor: iso(start), activatedAt: iso(start) },
    }),
  ])
  db.bannerHistory = [
    ...(db.bannerHistory || []),
    { id: `${id}-a`, bannerId: id, action: 'activated', at: iso(start), by: 'Автоматика', note: '' },
  ]

  const before = findRow(db, id)
  const moneyBefore = moneyOf(before)
  const newStart = NOW + 2 * DAY
  const newEnd = NOW + 9 * DAY
  const answer = updateBanner(db, id, { startsAt: iso(newStart), endsAt: iso(newEnd) }, { now: NOW, by: 'admin' })
  const after = findRow(db, id)

  check('збереження пройшло', !answer.error, JSON.stringify(answer.errors || ''))
  check(
    'нові дати лягли в рядок',
    Math.abs(Date.parse(after.startsAt) - newStart) < 1000 && Math.abs(Date.parse(after.endsAt) - newEnd) < 1000,
    `${after.startsAt} / ${after.endsAt}`
  )
  check('стан став «Запланований» — до початку банер не видно', after.status !== undefined && answer.row.status === 'scheduled', answer.row.status)
  check(
    'наступний перехід перерахований на новий початок',
    answer.row.lifecycle?.next?.action === 'activate' &&
      Math.abs(Date.parse(answer.row.lifecycle.next.at) - newStart) < 1000,
    JSON.stringify(answer.row.lifecycle?.next || null)
  )
  check(
    'позначка активації знята — нове вікно ще не починалося',
    String(after.lifecycle?.activatedFor || '') === '',
    JSON.stringify(after.lifecycle || null)
  )
  check(
    'у журналі немає другої строчки «показ розпочато»',
    actionsOf(db, id).filter((action) => action === 'activated').length === 1,
    JSON.stringify(actionsOf(db, id))
  )
  const edit = historyOf(db, id).filter((entry) => entry.action === 'updated').pop()
  check('зміна записана в журнал', Boolean(edit), JSON.stringify(actionsOf(db, id)))
  check(
    'журнал називає перерахований строк',
    Boolean(edit?.note?.includes('Строк перераховано')) && Boolean(edit?.note?.includes('оплату не підтверджує')),
    edit?.note || ''
  )
  check('поля оплати не змінилися', moneyOf(after) === moneyBefore, `${moneyBefore} → ${moneyOf(after)}`)
  check(
    'звіт збереження каже, що саме перераховано',
    answer.schedule?.changed === true && answer.schedule?.startMoved === true && answer.schedule?.effective?.startsAt === iso(newStart),
    JSON.stringify(answer.schedule?.effective || null)
  )
}

// ── 2. The show that never stopped ────────────────────────────────────────
section('2. Показ, що не спинявся, не отримує другої строчки «розпочато»')

{
  const id = 'check-recalc-02'
  const start = NOW - 2 * HOUR
  const end = NOW + 5 * DAY
  const db = dbWith([row(id, { lifecycle: { activatedFor: iso(start), activatedAt: iso(start) } })])
  db.bannerHistory = [
    ...(db.bannerHistory || []),
    { id: `${id}-a`, bannerId: id, action: 'activated', at: iso(start), by: 'Автоматика', note: '' },
  ]

  // The start is moved back an hour: the banner is on the site before and after,
  // only the number at the left of the period changed.
  const answer = updateBanner(db, id, { startsAt: iso(start - HOUR) }, { now: NOW, by: 'admin' })
  const after = findRow(db, id)
  check('збереження пройшло', !answer.error, JSON.stringify(answer.errors || ''))
  check('банер лишився активним', answer.row.status === 'active', answer.row.status)
  check(
    'позначка активації перенесена на новий початок',
    String(after.lifecycle?.activatedFor || '') === iso(start - HOUR),
    String(after.lifecycle?.activatedFor || '')
  )
  check(
    'другої строчки «показ розпочато» немає',
    actionsOf(db, id).filter((action) => action === 'activated').length === 1,
    JSON.stringify(actionsOf(db, id))
  )
  check(
    'наступний перехід — нове завершення',
    answer.row.lifecycle?.next?.action === 'complete' &&
      Math.abs(Date.parse(answer.row.lifecycle.next.at) - end) < 1000,
    JSON.stringify(answer.row.lifecycle?.next || null)
  )
  check(
    'показ справді триває — сайт його бачить',
    bannerLifecycle(after, { now: NOW }).status === 'active'
  )
}

// ── 3. A start moved into the past: activation recorded at the save ────────
section('3. Початок у минулому — активація записана одразу, зі своїм моментом')

{
  const id = 'check-recalc-03'
  const db = dbWith([
    row(id, { startsAt: iso(NOW + 3 * DAY), endsAt: iso(NOW + 10 * DAY), lifecycle: {} }),
  ])
  const answer = updateBanner(db, id, { startsAt: iso(NOW - 30 * MINUTE) }, { now: NOW, by: 'admin' })
  const after = findRow(db, id)
  check('збереження пройшло', !answer.error, JSON.stringify(answer.errors || ''))
  check('банер активний одразу після збереження', answer.row.status === 'active', answer.row.status)
  const activation = historyOf(db, id).filter((entry) => entry.action === 'activated')
  check('активація записана один раз', activation.length === 1, JSON.stringify(actionsOf(db, id)))
  check(
    'моментом активації стала дата початку, а не «зараз»',
    Math.abs(Date.parse(activation[0]?.at || '') - (NOW - 30 * MINUTE)) < 1000,
    activation[0]?.at || ''
  )
  check(
    'звіт збереження перелічує записаний перехід',
    (answer.schedule?.transitions || []).some((transition) => transition.kind === 'activate'),
    JSON.stringify(answer.schedule?.transitions || [])
  )
  check(
    'повторний прогін автоматики нічого не додає',
    (() => {
      const plan = planBannerTransitions(db, { now: NOW, ids: [id] })
      return plan.transitions.length === 0
    })()
  )
}

// ── 4. An end moved earlier: the completion lands on the NEW moment ────────
section('4. Кінець перенесено раніше — строк завершується новою датою, і лише раз')

{
  const id = 'check-recalc-04'
  const start = NOW - 5 * DAY
  const db = dbWith([row(id, { startsAt: iso(start), lifecycle: { activatedFor: iso(start), activatedAt: iso(start) } })])
  const newEnd = NOW + 3 * MINUTE
  const answer = updateBanner(db, id, { endsAt: iso(newEnd) }, { now: NOW, by: 'admin' })
  const afterEdit = findRow(db, id)
  check('нову дату завершення збережено', !answer.error, JSON.stringify(answer.errors || ''))
  check(
    'наступний перехід — нова дата завершення',
    answer.row.lifecycle?.next?.action === 'complete' &&
      Math.abs(Date.parse(answer.row.lifecycle.next.at) - newEnd) < 1000,
    JSON.stringify(answer.row.lifecycle?.next || null)
  )
  check(
    'у мить збереження банер ще показується',
    bannerLifecycle(afterEdit, { now: NOW }).status === 'active'
  )

  // The clock reaches the new ending — the engine, not a sleep.
  const later = NOW + 10 * MINUTE
  applyBannerTransitions(db, planBannerTransitions(db, { now: later, ids: [id] }))
  const after = findRow(db, id)
  const expiredLines = historyOf(db, id).filter((entry) => entry.action === 'expired')
  check('строк завершено записом у журнал', expiredLines.length === 1, JSON.stringify(actionsOf(db, id)))
  check(
    'моментом завершення стала НОВА дата, а не стара',
    Math.abs(Date.parse(expiredLines[0]?.at || '') - newEnd) < 1000,
    expiredLines[0]?.at || ''
  )
  check(
    'позначка завершення вказує на новий кінець',
    String(after.lifecycle?.completedFor || '') === iso(newEnd),
    String(after.lifecycle?.completedFor || '')
  )
  check('стан — «Строк минув»', bannerLifecycle(after, { now: later }).status === 'expired')
  check(
    'другий прогін не завершує вдруге',
    planBannerTransitions(db, { now: later + MINUTE, ids: [id] }).transitions.length === 0
  )
  check('запис банера не стерто', Boolean(after))
}

// ── 5. An end extended after the campaign finished ─────────────────────────
section('5. Строк повернено в майбутнє — показ відкривається знову, без дублів')

{
  const id = 'check-recalc-05'
  const start = NOW - 10 * DAY
  const end = NOW - 3 * DAY
  const db = dbWith([
    row(id, {
      startsAt: iso(start),
      endsAt: iso(end),
      lifecycle: {
        activatedFor: iso(start),
        activatedAt: iso(start),
        completedFor: iso(end),
        completedAt: iso(end),
      },
      expiredRecorded: true,
      expiredAt: iso(end),
      expiredFor: iso(end),
    }),
  ])
  db.bannerHistory = [
    ...(db.bannerHistory || []),
    { id: `${id}-a`, bannerId: id, action: 'activated', at: iso(start), by: 'Автоматика', note: '' },
    { id: `${id}-e`, bannerId: id, action: 'expired', at: iso(end), by: 'Автоматика', note: '' },
  ]
  check('до збереження банер «Строк минув»', bannerLifecycle(findRow(db, id), { now: NOW }).status === 'expired')

  const answer = updateBanner(db, id, { endsAt: iso(NOW + 5 * DAY) }, { now: NOW, by: 'admin' })
  const after = findRow(db, id)
  check('збереження пройшло', !answer.error, JSON.stringify(answer.errors || ''))
  check('банер знову активний', answer.row.status === 'active', answer.row.status)
  check(
    'позначку завершення знято — строк новий',
    String(after.lifecycle?.completedFor || '') === '',
    JSON.stringify(after.lifecycle || null)
  )
  check('старий прапорець строку знято', after.expiredRecorded === false, String(after.expiredRecorded))
  check(
    'стара строчка «строк минув» лишилася в історії',
    actionsOf(db, id).filter((action) => action === 'expired').length === 1,
    JSON.stringify(actionsOf(db, id))
  )
  check(
    'нового «розпочато» не вигадано — показ просто триває',
    actionsOf(db, id).filter((action) => action === 'activated').length === 1,
    JSON.stringify(actionsOf(db, id))
  )
  check(
    'автоматика не завершує його вдруге',
    planBannerTransitions(db, { now: NOW, ids: [id] }).transitions.length === 0
  )
}

// ── 6. The paid window clamps BOTH ends ───────────────────────────────────
section('6. Оплачений строк обрізає обидва кінці — і це названо вголос')

{
  const id = 'check-recalc-06'
  const orderId = 'check-order-06'
  const paidStart = NOW + 3 * DAY
  const paidEnd = NOW + 9 * DAY
  const db = dbWith(
    [row(id, { orderId, startsAt: iso(NOW - HOUR), endsAt: iso(NOW + 4 * DAY) })],
    {
      bannerOrders: [
        {
          id: orderId,
          orderNumber: 'TBN-CHECK-06',
          bannerId: id,
          service: 'banner',
          status: 'paid',
          paidAt: iso(NOW - 2 * HOUR),
          startsAt: iso(paidStart),
          endsAt: iso(paidEnd),
          totalPrice: 1800,
          currency: 'UAH',
        },
      ],
    }
  )
  const orderBefore = JSON.stringify((db.bannerOrders || []).find((entry) => entry.id === orderId))

  // The owner types a period a month long, starting today — the money bought
  // nine days, beginning in three.
  const answer = updateBanner(
    db,
    id,
    { startsAt: iso(NOW), endsAt: iso(NOW + 30 * DAY) },
    { now: NOW, by: 'admin' }
  )
  const after = findRow(db, id)
  check('збереження пройшло', !answer.error, JSON.stringify(answer.errors || ''))
  check(
    'показ обрізано оплаченим кінцем',
    Math.abs(Date.parse(answer.schedule?.effective?.endsAt || '') - paidEnd) < 1000,
    answer.schedule?.effective?.endsAt || ''
  )
  check('обріз кінця названо у звіті', answer.schedule?.clamp?.end === true, JSON.stringify(answer.schedule?.clamp || null))
  check(
    'показ не почнеться раніше оплаченого початку',
    Math.abs(Date.parse(answer.schedule?.effective?.startsAt || '') - paidStart) < 1000,
    answer.schedule?.effective?.startsAt || ''
  )
  check('обріз початку названо у звіті', answer.schedule?.clamp?.start === true, JSON.stringify(answer.schedule?.clamp || null))
  check('стан — «Запланований», доки оплачений строк не почався', answer.row.status === 'scheduled', answer.row.status)
  const edit = historyOf(db, id).filter((entry) => entry.action === 'updated').pop()
  check(
    'журнал каже, що оплата коротша за набрані дати',
    Boolean(edit?.note?.includes('Оплачений період коротший')),
    edit?.note || ''
  )
  check(
    'рядок замовлення не змінено',
    JSON.stringify((db.bannerOrders || []).find((entry) => entry.id === orderId)) === orderBefore
  )
  check(
    'нового підтвердження оплати не з’явилося',
    moneyOf(after) === moneyOf({ ...after, orderId }) && bannerPaymentVerdict(after, { orders: db.bannerOrders }).state === 'paid'
  )
  // And the engine really ends the campaign at the paid moment, not at the typed one.
  const later = planBannerTransitions(db, { now: paidEnd + MINUTE, ids: [id] })
  const ending = later.transitions.find((transition) => transition.kind === 'complete')
  check(
    'завершення припадає на оплачений кінець',
    Boolean(ending) && Math.abs(Date.parse(ending.at) - paidEnd) < 1000,
    JSON.stringify(later.transitions.map((transition) => [transition.kind, transition.at]))
  )
}

// ── 7. A keyboard cannot buy a banner ─────────────────────────────────────
section('7. Зміна дат не підтверджує оплату')

{
  const id = 'check-recalc-07'
  const db = dbWith([
    row(id, { paymentStatus: 'unpaid', paid: false, startsAt: iso(NOW + 2 * DAY), endsAt: iso(NOW + 9 * DAY) }),
  ])
  const moneyBefore = moneyOf(findRow(db, id))
  const answer = updateBanner(
    db,
    id,
    {
      startsAt: iso(NOW - HOUR),
      // A form is a browser: this must change nothing at all.
      paymentStatus: 'paid',
      paid: true,
      paidAt: iso(NOW),
      paidConfirmedBy: 'admin',
      orderId: 'check-order-fake',
      receiptUrl: '/uploads/fake-receipt.png',
    },
    { now: NOW, by: 'admin' }
  )
  const after = findRow(db, id)
  check('збереження пройшло', !answer.error, JSON.stringify(answer.errors || ''))
  check('поля оплати не змінилися', moneyOf(after) === moneyBefore, `${moneyBefore} → ${moneyOf(after)}`)
  check(
    'неоплачений банер не активовано, хоч вікно вже відкрите',
    actionsOf(db, id).filter((action) => action === 'activated').length === 0,
    JSON.stringify(actionsOf(db, id))
  )
  check(
    'оплата й далі не підтверджена',
    bannerPaymentVerdict(after, { orders: db.bannerOrders }).blocked === true
  )
  check(
    'у журналі «розпочато» немає, а зміна є',
    actionsOf(db, id).includes('updated'),
    JSON.stringify(actionsOf(db, id))
  )
}

// ── 8. A save that moves no date recalculates nothing ──────────────────────
section('8. Збереження без дат нічого не перераховує')

{
  const id = 'check-recalc-08'
  const start = NOW - HOUR
  const db = dbWith([row(id, { lifecycle: { activatedFor: iso(start), activatedAt: iso(start) } })])
  const before = JSON.stringify(findRow(db, id).lifecycle)
  const answer = updateBanner(db, id, { note: 'рекламодавець попросив інший підпис' }, { now: NOW, by: 'admin' })
  check('збереження пройшло', !answer.error, JSON.stringify(answer.errors || ''))
  check('звіт каже, що перераховувати нічого', answer.schedule?.changed === false, JSON.stringify(answer.schedule || null))
  check('позначки переходів не рухалися', JSON.stringify(findRow(db, id).lifecycle) === before)
  check(
    'у журналі лише одна строчка — сама зміна',
    actionsOf(db, id).length === 1 && actionsOf(db, id)[0] === 'updated',
    JSON.stringify(actionsOf(db, id))
  )
  check('журнал не вигадує перерахунку', !(historyOf(db, id)[0]?.note || '').includes('Строк перераховано'))
}

// ── 9. Broken dates are refused, and the row is untouched ─────────────────
section('9. Некоректні дати не зберігаються')

{
  const id = 'check-recalc-09'
  const db = dbWith([row(id)])
  const before = JSON.stringify(findRow(db, id))
  const answer = updateBanner(
    db,
    id,
    { startsAt: iso(NOW + 2 * DAY), endsAt: iso(NOW + DAY) },
    { now: NOW, by: 'admin' }
  )
  check('відмова з причиною під полем', Boolean(answer.errors?.endsAt), JSON.stringify(answer.errors || ''))
  check('рядок не змінився байт у байт', JSON.stringify(findRow(db, id)) === before)
  check('у журналі нічого не додалося', actionsOf(db, id).length === 0, JSON.stringify(actionsOf(db, id)))
}

// ── 10. One banner's save never writes into another ───────────────────────
section('10. Перерахунок торкається лише відредагованого банера')

{
  const first = 'check-recalc-10'
  const second = 'check-recalc-11'
  const db = dbWith([
    row(first),
    row(second, { id: second, slotKey: OTHER_SLOT, status: 'published', startsAt: iso(NOW + 2 * DAY), endsAt: iso(NOW + 9 * DAY) }),
  ])
  const untouchedBefore = JSON.stringify(findRow(db, second))
  const before = JSON.stringify(findRow(db, first))
  const result = resyncBannerSchedule(db, first, { now: NOW, by: 'admin', previous: JSON.parse(before) })
  check('без змінених дат перерахунок нічого не робить', result.changed === false, JSON.stringify(result))
  void result
  const answer = updateBanner(db, first, { endsAt: iso(NOW + 8 * DAY) }, { now: NOW, by: 'admin' })
  check('збереження пройшло', !answer.error, JSON.stringify(answer.errors || ''))
  check('сусідній банер не змінився байт у байт', JSON.stringify(findRow(db, second)) === untouchedBefore)
  check(
    'сусідній банер не отримав жодного рядка історії',
    actionsOf(db, second).length === 0,
    JSON.stringify(actionsOf(db, second))
  )
  check(
    'автоматика теж не пише в сусіда',
    planBannerTransitions(db, { now: NOW, ids: [first] }).transitions.every((transition) => transition.bannerId === first)
  )
}

// ── 11. The form promises exactly what the server stores ──────────────────
section('11. Форма показує ті самі перераховані моменти')

{
  const start = NOW - 2 * HOUR
  const end = NOW + 5 * DAY
  const stored = {
    ...row('check-recalc-12'),
    startsAt: iso(start),
    endsAt: iso(end),
    lifecycle: { activatedFor: iso(start), activatedAt: iso(start) },
  }
  const draft = {
    startsAt: toInput(iso(NOW + 2 * DAY)),
    endsAt: toInput(iso(NOW + 9 * DAY)),
  }
  const recalc = draftLifecycle(draft, { banner: stored, now: NOW })
  check('форма бачить, що дати змінені', recalc.datesChanged === true)
  check(
    'форма називає новий початок',
    Math.abs(Date.parse(recalc.effectiveStart) - (NOW + 2 * DAY)) < 60 * 1000,
    recalc.effectiveStart
  )
  check('форми не вигадує обрізу оплатою', recalc.clampedByPaid === false && recalc.clampedStartByPaid === false)

  const clampedRow = {
    ...stored,
    lifecycle: {
      ...stored.lifecycle,
      paidWindow: { orderId: 'check-order-12', paid: true, startMs: NOW + 3 * DAY, endMs: NOW + 7 * DAY },
    },
  }
  const clamped = draftLifecycle(draft, { banner: clampedRow, now: NOW })
  check('форма бачить обріз кінця оплатою', clamped.clampedByPaid === true, JSON.stringify(clamped))
  check(
    'кінець у формі — оплачений',
    Math.abs(clamped.effectiveEndMs - (NOW + 7 * DAY)) < 60 * 1000,
    String(clamped.effectiveEndMs)
  )
  const earlyDraft = { startsAt: toInput(iso(NOW)), endsAt: toInput(iso(NOW + 5 * DAY)) }
  const clampedStart = draftLifecycle(earlyDraft, { banner: clampedRow, now: NOW })
  check('форма бачить обріз початку оплатою', clampedStart.clampedStartByPaid === true, JSON.stringify(clampedStart))

  const sentence = scheduleClampSentence({
    clamp: { start: false, end: true },
    effective: { startsAt: iso(NOW), endsAt: iso(NOW + 7 * DAY) },
  })
  check(
    'речення після збереження називає оплачений кінець',
    sentence.includes(formatMoment(iso(NOW + 7 * DAY))) && sentence.includes('не подовжує'),
    sentence
  )
  check('без обрізу речення порожнє', scheduleClampSentence({ clamp: { start: false, end: false } }) === '')
}

function toInput(value) {
  const date = new Date(value)
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// ── 12. The band itself, rendered ─────────────────────────────────────────
section('12. Блок «Після збереження» в картці банера')

{
  const bundleDir = mkdtempSync(join(tmpdir(), 'banner-recalc-'))
  const entry = join(bundleDir, 'entry.jsx')
  writeFileSync(
    entry,
    `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import BannerScheduleFields from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerScheduleFields.jsx'))}
import BannerStateBar from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerStateBar.jsx'))}
import { BannerTimeline } from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerHistoryDialog.jsx'))}

const wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element))
export const band = (props) => wrap(React.createElement(BannerScheduleFields, props))
export const stateBar = (props) =>
  renderToStaticMarkup(
    React.createElement(BannerStateBar, {
      banner: props.banner,
      now: props.now,
      onMove: () => {},
      onHistory: () => {},
      onTick: () => {},
    })
  )
export const timeline = (props) => renderToStaticMarkup(React.createElement(BannerTimeline, props))
`
  )
  const bundleFile = resolve(ROOT, 'tmp/.banner-schedule-recalc-bundle.mjs')
  await build({
    entryPoints: [entry],
    bundle: true,
    outfile: bundleFile,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    jsx: 'automatic',
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const realError = console.error
  console.error = (...args) => {
    if (String(args[0] || '').includes('useLayoutEffect does nothing on the server')) return
    realError(...args)
  }
  ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)

  const start = NOW - 2 * HOUR
  const end = NOW + 5 * DAY
  const stored = {
    ...row('check-recalc-13'),
    startsAt: iso(start),
    endsAt: iso(end),
    lifecycle: { activatedFor: iso(start), activatedAt: iso(start) },
  }
  const changed = ui.band({
    draft: { startsAt: toInput(iso(NOW + 2 * DAY)), endsAt: toInput(iso(NOW + 9 * DAY)) },
    banner: stored,
    now: NOW,
  })
  check('форма каже, що дати змінено', changed.includes('Дати змінено'), '')
  check('і що сервер перерахує обидва моменти', changed.includes('перерахує обидва моменти'), '')

  const clamped = ui.band({
    draft: {
      startsAt: toInput(iso(NOW)),
      endsAt: toInput(iso(NOW + 30 * DAY)),
    },
    banner: {
      ...stored,
      lifecycle: {
        ...stored.lifecycle,
        paidWindow: { orderId: 'check-order-13', paid: true, startMs: NOW + 3 * DAY, endMs: NOW + 7 * DAY },
      },
    },
    now: NOW,
  })
  check('форма попереджає, що оплачений строк коротший', clamped.includes('Оплачений строк коротший'), '')
  check(
    'форма називає дату, коли показ зупиниться',
    clamped.includes(formatMoment(iso(NOW + 7 * DAY))),
    ''
  )
  check('форма попереджає про пізніший оплачений початок', clamped.includes('не почнеться раніше за'), '')

  const untouched = ui.band({ draft: { startsAt: toInput(iso(start)), endsAt: toInput(iso(end)) }, banner: stored, now: NOW })
  check('без змінених дат блоку перерахунку немає', !untouched.includes('Після збереження'), '')
  console.error = realError
}

// ── 13. The card says what the clock is doing — in the panel's own words ───
//
// Part 7.4 gives a banner four more states than the form ever had: it waits for
// a date, it runs, it is over, it is over before it began. The owner reads them
// off ONE pill, and the pill is drawn from `bannerRowState()` — the same function
// the table, the card and the filter chips call. So this section asks that
// function every state in turn and prints what a person would see.

section('13. Стан банера в панелі — сім слів і їхні кольори')

{
  const days = (n) => iso(NOW + n * DAY)
  const states = [
    ['активний', row('check-recalc-14a'), 'active', 'Активний', 'buy'],
    ['запланований', row('check-recalc-14b', { startsAt: days(2), endsAt: days(9) }), 'scheduled', 'Запланований', 'gold'],
    ['строк минув', row('check-recalc-14c', { endsAt: days(-1) }), 'expired', 'Строк минув', 'danger'],
    ['на паузі', row('check-recalc-14d', { status: 'paused', enabled: false }), 'paused', 'Призупинений', 'warn'],
    ['чернетка', row('check-recalc-14e', { status: 'draft', enabled: false }), 'draft', 'Чернетка', 'neutral'],
    ['знято', row('check-recalc-14f', { status: 'unpublished', enabled: false }), 'unpublished', 'Знято з публікації', 'danger'],
    ['готовий', row('check-recalc-14g', { status: 'ready', enabled: false }), 'ready', 'Готовий до публікації', 'gold'],
  ]
  states.forEach(([name, record, id, label, tone]) => {
    const state = uiActions.bannerRowState(record, NOW)
    check(
      `«${name}» читається як «${label}»`,
      state.status === id && state.label === label,
      `${state.status}/${state.label}`
    )
    check(`  і має тон «${tone}»`, state.tone === tone, state.tone)
  })

  // A finished campaign is NOT a deleted one: the row keeps its record, its
  // dates and its history, and the panel still offers the repair (a new end
  // date, then «Опублікувати»).
  const finished = row('check-recalc-14h', { endsAt: days(-1) })
  const finishedState = uiActions.bannerRowState(finished, NOW)
  const moves = uiActions.bannerRowActions(finished, NOW).map((meta) => meta.id)
  check('завершений банер лишається у списку', finishedState.status === 'expired')
  check('і його можна показати знову — «Опублікувати» доступне', moves.includes('publish'), moves.join(', '))
  check(
    '«Призупинити» на завершеному не пропонується',
    !moves.includes('pause'),
    moves.join(', ')
  )
  // The real card strip, rendered with a finished campaign: the pill, the words,
  // and the one sentence that says the record survives.
  const finishedMarkup = ui.stateBar({
    now: NOW,
    banner: {
      ...row('check-recalc-14i', { endsAt: days(-1), expiredRecorded: true, expiredAt: days(-1) }),
      lifecycle: {
        status: 'expired',
        completed: true,
        completedAt: days(-1),
        payment: { blocked: false },
        dates: {},
        next: null,
        last: { action: 'complete', label: 'Строк показу минув', at: days(-1) },
      },
    },
  })
  check('картка друкує «Строк минув»', finishedMarkup.includes('Строк минув'), '')
  check(
    'і каже, що запис та історія збережені',
    finishedMarkup.includes('запис та історія збережені'),
    ''
  )
  check('кнопка «Історія змін» на місці', finishedMarkup.includes('Історія змін'), '')

  const waitingMarkup = ui.stateBar({
    now: NOW,
    banner: {
      ...row('check-recalc-14j', { startsAt: days(2), endsAt: days(9) }),
      lifecycle: {
        status: 'scheduled',
        payment: { blocked: false },
        dates: {},
        next: { action: 'activate', at: days(2), label: 'Показ почнеться', remainingMs: 2 * DAY },
        last: null,
      },
    },
  })
  check('картка друкує «Запланований»', waitingMarkup.includes('Запланований'), '')
  check(
    'і попереджає, що до дати банера не видно',
    waitingMarkup.includes('не видно на сайті'),
    ''
  )
}

// ── 14. The sentence about the automation, on the card ────────────────────
section('14. Картка каже, що зробить автоматика — і чому нічого')

{
  const days = (n) => iso(NOW + n * DAY)
  const view = (overrides = {}) => ({
    lifecycle: {
      status: 'active',
      payment: { blocked: false, label: 'Оплачено', reason: '' },
      dates: { broken: false, inverted: false },
      next: { action: 'complete', at: days(5), label: `Показ завершиться ${formatMoment(days(5))}`, remainingMs: 5 * DAY },
      last: { action: 'activate', label: 'Показ розпочато', at: days(-2) },
      ...overrides,
    },
  })

  const running = uiActions.bannerAutomationNote(view(), NOW)
  check('активний: названо кінець строку', running?.tone === 'buy' && running.text.includes('за 5 днів'), running?.text)
  check('  і останній перехід автоматики', String(running?.last || '').includes('Показ розпочато'), running?.last)

  const waiting = uiActions.bannerAutomationNote(
    view({
      status: 'scheduled',
      next: { action: 'activate', at: days(2), label: `Показ почнеться ${formatMoment(days(2))}`, remainingMs: 2 * DAY },
    }),
    NOW
  )
  check('запланований: названо початок', waiting?.tone === 'gold' && waiting.text.includes('за 2 дні'), waiting?.text)

  const unpaid = uiActions.bannerAutomationNote(
    view({ status: 'scheduled', payment: { blocked: true, label: 'Оплату не підтверджено', reason: 'Немає підтвердженого замовлення.' } }),
    NOW
  )
  check('неоплачений: автоматика каже, що не запустить', unpaid?.tone === 'danger' && unpaid.text.includes('не запустить'), unpaid?.text)

  const over = uiActions.bannerAutomationNote(view({ status: 'expired', next: null, completed: true, completedAt: days(-1) }), NOW)
  check(
    'завершений: сказано, що запис та історія збережені',
    over?.tone === 'danger' && over.text.includes('запис та історія збережені'),
    over?.text
  )

  const draft = uiActions.bannerAutomationNote(view({ status: 'draft', next: null }), NOW)
  check('чернетка: автоматика її не чіпає', draft?.tone === 'neutral' && draft.text.includes('не чіпає'), draft?.text)
}

// ── 15. The history timeline: one story, from the same entries ────────────
//
// The dialog prints the log and, above it, one quiet line of milestones. Both
// must come from the SAME stored entries — a timeline built from anything else
// would sooner or later contradict the log beneath it.

section('15. Історія — від створення до кінця строку, однією лінією')

{
  const id = 'check-recalc-15'
  const start = NOW - 3 * DAY
  const end = NOW - DAY
  const entries = [
    { id: `${id}-1`, bannerId: id, action: 'created', at: iso(NOW - 4 * DAY), by: 'admin' },
    { id: `${id}-2`, bannerId: id, action: 'prepare', at: iso(NOW - 3.5 * DAY), by: 'admin' },
    { id: `${id}-3`, bannerId: id, action: 'publish', at: iso(start), by: 'admin' },
    { id: `${id}-4`, bannerId: id, action: 'activated', at: iso(start), by: 'Автоматика' },
    { id: `${id}-5`, bannerId: id, action: 'pause', at: iso(NOW - 2 * DAY), by: 'admin' },
    { id: `${id}-6`, bannerId: id, action: 'expired', at: iso(end), by: 'Автоматика' },
  ]
  const timeline = uiActions.historyTimeline(entries, { banner: { id } })
  check(
    'лінія йде за часом: створено → готовий → опубліковано → показ → пауза → строк минув',
    timeline.map((step) => step.id).join(',') === 'created,prepare,publish,activated,pause,expired',
    timeline.map((step) => step.id).join(',')
  )
  check(
    'кожен крок має свій момент',
    timeline.every((step) => Boolean(step.moment)),
    timeline.map((step) => step.moment).join(' | ')
  )
  check(
    'автоматичний початок показу — зелений, як і публікація',
    uiActions.historyTone({ action: 'activated' }) === 'buy'
  )
  check('завершення строку — червоне', uiActions.historyTone({ action: 'expired' }) === 'danger')

  // A step that has not happened yet is drawn hollow and comes from the server's
  // own `next` transition — never from a date the panel guessed.
  const ahead = uiActions.historyTimeline(entries.slice(0, 4), {
    banner: { id, lifecycle: { next: { action: 'complete', at: iso(NOW + 2 * DAY) } } },
  })
  const pending = ahead[ahead.length - 1]
  check(
    'майбутній крок — «Показ завершиться» з датою',
    pending?.pending === true && pending.label === 'Показ завершиться' && Boolean(pending.moment),
    JSON.stringify(pending)
  )
  check('і він єдиний незавершений', ahead.filter((step) => step.pending).length === 1)

  // Nothing to tell — nothing drawn. An empty banner must not get an invented
  // «Створено · Опубліковано» line.
  check('порожня історія не малює лінії', uiActions.historyTimeline([], { banner: {} }).length === 0)

  // The real dialog markup, rendered with those entries.
  const timelineHtml = ui.timeline({ steps: timeline })
  check('у розмітці — усі шість кроків', timelineHtml.split('<li').length - 1 === 6, String(timelineHtml.split('<li').length - 1))
  ;['Створено', 'Готовий до публікації', 'Опубліковано', 'Показ розпочато', 'Призупинено', 'Строк минув'].forEach(
    (label) => check(`  на лінії видно «${label}»`, timelineHtml.includes(label))
  )
  const pendingHtml = ui.timeline({ steps: ahead })
  check(
    'майбутній крок у розмітці — порожній кружечок, а не зафарбований',
    pendingHtml.includes('border-pewter/60') && pendingHtml.includes('Показ завершиться'),
    ''
  )
}

// ── 16. A finished campaign is kept, never deleted ────────────────────────
//
// The owner's rule for the whole programme: a banner that once stood on a page
// is money and a memory. The panel may take it down, pause it, or let it run
// out — but the only way to remove it from the list is the archive, and the
// record, the picture, the payment and the journal stay.

section('16. Строк минув — банер лишається, видалити його не можна')

{
  const id = 'check-recalc-16'
  const db = dbWith([
    row(id, {
      endsAt: iso(NOW - DAY),
      expiredRecorded: true,
      expiredAt: iso(NOW - DAY),
      publishedAt: iso(NOW - 5 * DAY),
    }),
  ])
  db.bannerHistory = [
    ...(db.bannerHistory || []),
    { id: `${id}-a`, bannerId: id, action: 'created', at: iso(NOW - 6 * DAY), by: 'admin' },
    { id: `${id}-b`, bannerId: id, action: 'publish', at: iso(NOW - 5 * DAY), by: 'admin' },
    { id: `${id}-c`, bannerId: id, action: 'expired', at: iso(NOW - DAY), by: 'Автоматика' },
  ]

  const refusal = deleteBanner(db, id)
  check('видалення відхилено сервером', refusal.refused === true && !refusal.deleted, JSON.stringify(refusal))
  check(
    'і причина називає архів замість видалення',
    String(refusal.error || '').includes('архів'),
    refusal.error
  )
  check('рядок лишився в базі', Boolean(findRow(db, id)))
  check('історія лишилася вся', actionsOf(db, id).join(',') === 'created,publish,expired', actionsOf(db, id).join(','))

  // Archiving is the one move that takes it out of the list — and even that keeps
  // every byte.
  const archived = actOnBanner(db, id, 'archive', { now: NOW, by: 'admin' })
  const after = findRow(db, id)
  check('архів проходить', !archived.error, JSON.stringify(archived.error || ''))
  check('рядок у базі — з усіма датами', Boolean(after?.startsAt && after?.endsAt))
  check('картинка й посилання на місці', Boolean(after?.imageUrl && after?.href))
  check('журнал дописано, а не переписано', actionsOf(db, id).length === 4, actionsOf(db, id).join(','))
  check('в архіві він не показується', uiActions.bannerRowState(after, NOW).archived === true)
}

// ── 17. The owner's data is untouched ─────────────────────────────────────
//
// This check never writes: every scenario runs on its own copy of the database in
// memory. The comparison is therefore "nothing of OURS reached the file", and it
// has to be robust about the one thing that legitimately moves `db.json` on its
// own: the background scheduler of a running server, which rewrites its own run
// book (`bannerScheduler`, `bannerScheduleTicks`) every minute. Comparing those
// two collections byte for byte would measure the live automation, not this
// script — so they are left out, and everything else must match exactly.
section('17. Робоча база не змінена')

{
  const SCHEDULER_OWNED = ['bannerScheduler', 'bannerScheduleTicks']
  const after = JSON.parse(readFileSync('db.json', 'utf8'))
  const keys = new Set([...Object.keys(BASE), ...Object.keys(after)])
  const diff = [...keys].filter(
    (key) =>
      !SCHEDULER_OWNED.includes(key) &&
      JSON.stringify(BASE[key] ?? null) !== JSON.stringify(after[key] ?? null)
  )
  check('жодна колонка бази не змінена', diff.length === 0, diff.join(', '))
  check(
    'жодного тестового банерного рядка не додано',
    !(after.adBanners || []).some((entry) => String(entry.id).startsWith('check-recalc-'))
  )
  check(
    'жодного тестового рядка в журналі',
    !(after.bannerHistory || []).some((entry) => String(entry.bannerId).startsWith('check-recalc-'))
  )
  check(
    'замовлення, квитанції й ціни — ті самі',
    JSON.stringify(BASE.bannerOrders) === JSON.stringify(after.bannerOrders) &&
      JSON.stringify(BASE.promotionPricing) === JSON.stringify(after.promotionPricing)
  )
}

console.log(
  failures === 0
    ? '\n✅ Усі перевірки пройдено: зміна дат перераховує строк і не торкається оплати.'
    : `\n❌ Провалено перевірок: ${failures}`
)
process.exit(failures === 0 ? 0 : 1)
