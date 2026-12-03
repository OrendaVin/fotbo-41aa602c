// ── СТРОКИ ПОКАЗУ ВІД ПОЧАТКУ ДО КІНЦЯ — НАСКРІЗНА ПЕРЕВІРКА ЧАСТИНИ 7.4 ────
//
//   node scripts/banner-lifecycle-e2e.mjs
//
// Попередні перевірки розбирали механізм на частини: годинник Києва, чистий
// план переходів, сам runner із підставними readDb/writeDb (усі — у
// scripts/banner-lifecycle-scheduler-check.mjs). Ця перевірка ставить ІНШЕ
// питання, і саме те, яке власник поставить насправді:
//
//   «я поставив дати й закрив панель. Банер увійде на сайт сам? Вийде сам?
//    А якщо сервер перезапуститься посеред строку — не загубиться нічого?»
//
// Тому тут немає жодної підставної функції: справжній `node server.js`,
// справжні маршрути панелі, справжній `db.json` на диску, і твердження
// читаються з ФАЙЛУ після кожного кроку, а не з відповіді сервера.
//
// ── ЩО ДОВОДИТЬСЯ ─────────────────────────────────────────────────────────
//
// 1. СТАРТ БЕЗ АДМІНІСТРАТОРА (перший прогін сервера — це і є «перезапуск
//    після простою»). Рядок, чий строк уже відкрився, поки нічого не
//    працювало, активується на старті; рядок, чий строк ПОВНІСТЮ минув за цей
//    час, дістає ОБА записи — «показ розпочато» і «строк завершено» — і обидва
//    зі СПРАВЖНІМИ моментами (датою початку й датою завершення), а не з «зараз».
//    Неоплачений, чернетка, призупинений і той, чий строк ще не настав, не
//    чіпаються взагалі.
//
// 2. САЙТ. Активний банер стоїть рівно у своєму місці своєї сторінки; на
//    сусідній сторінці, у сусідньому місці й у місці неоплаченого банера його
//    немає. Після завершення він зникає, лишившись у панелі.
//
// 3. ЖИВИЙ ПЕРЕХІД. Банер, створений через панель у відкритому строці,
//    активується найближчим прогоном; повторний прогін не пише другого разу;
//    власник міняє дату завершення на минулу — банер завершується; міняє дати
//    назад у майбутнє — банер стає «Запланований» і НЕ входить достроково.
//    Зміна дати початку = нова активація з новим моментом (перерахунок), і
//    жодного дубля в межах одного вікна.
//
// 4. ПЕРЕЗАПУСК ПОСЕРЕД СТРОКУ. Сервер зупиняють, строки минають, сервер
//    піднімають знову: пропущене записується на старті, один раз, зі справжніми
//    моментами; третій запуск уже нічого не додає.
//
// 5. ДАНІ. Жодного дубля в `adBanners`, жодного дубля рядка історії; замовлення,
//    квитанції, платежі, гаманець, тарифи й ціни — байт у байт ті самі; кожна
//    картинка банера на диску; опублікований банер неможливо стерти назавжди
//    (сервер відмовляє й пропонує архів).
//
// ── БЕЗПЕКА РОБОЧОЇ БАЗИ ──────────────────────────────────────────────────
//
// `db.json` копіюється ДО старту (tmp/.banner-lifecycle-e2e-backup.json) і
// повертається байт у байт у `finally` — навіть якщо перевірка впаде. Тестові
// рядки мають власні ідентифікатори `e2e-life-…` і власні тимчасові дати;
// тарифи, ціни, замовлення, VIP/ТОП і місця розміщення не змінюються.
// Сервер піднімається з TELEGRAM_DISABLE=1 — перевірка нікому нічого не шле.
//
// ВАЖЛИВО ПРО ПАРАЛЕЛЬНИЙ СЕРВЕР. Робоче превʼю теж тримає цей `db.json` і
// робить власні прогони раз на хвилину. Тому твердження тут стосуються ЛИШЕ
// рядків `e2e-life-…`, а не загальних лічильників: автоматика — та сама, і
// запис, зроблений сусіднім процесом, — це той самий запис, а не інший.

import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

// Контейнер живе в UTC — саме так, як на сервері. Уся київська арифметика
// перевіряється окремо (banner-form-timezone-check.mjs, scheduler-check).
process.env.TZ = 'UTC'

const DB = 'db.json'
const BACKUP = 'tmp/.banner-lifecycle-e2e-backup.json'
const PORT = process.env.CHECK_PORT || String(6100 + Math.floor(Math.random() * 190))
const BASE = `http://127.0.0.1:${PORT}`

const DB_BEFORE = readFileSync(DB, 'utf8')
copyFileSync(DB, BACKUP)
const ORIGINAL = JSON.parse(DB_BEFORE)
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

/** Позначка кожного рядка цієї перевірки — щоб прибирання було довідним. */
const MARK = 'Перевірка строків 7.4'
const ID = (name) => `e2e-life-${name}`
const IMAGE = '/uploads/1796085657389-3f0a8aff.png'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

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
const note = (line) => console.log(`    · ${line}`)
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

const readDb = () => JSON.parse(readFileSync(DB, 'utf8'))
const saveDb = (db) => writeFileSync(DB, JSON.stringify(db, null, 2))
const at = (offsetMs) => new Date(Date.now() + offsetMs).toISOString()

// The resolver the server itself answers with (server-public-banners.js imports
// this very module). It is needed for ONE thing only: the REASON a place is
// empty. The public answer deliberately carries counts and pictures, not the
// shop's paperwork («цей банер не оплачено» is not a visitor's business), so the
// reason is asked of the same rule over the same file instead of being scraped
// from a visitor's payload.
const { resolvePublicBanners } = await import('../src/lib/bannerVisibility.js')
const refusalOf = (db, id, target) => {
  const answer = resolvePublicBanners(db, target)
  const entry = (answer.refused || []).find((row) => String(row.bannerId) === String(id))
  return entry ? entry.reason : ''
}

// ═══════════════════════════════════════════════════════════════════════════
// Прибирання за попереднім (обірваним) прогоном і підготовка рядків
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Скільки разів пробуємо повернути базу.
 *
 * Превʼю-сервер пише `db.json` сам (його прогін раз на хвилину), тож після
 * повернення файлу він теоретично може дописати свій рядок журналу. Тихого
 * прогону це не стосується (він нічого не пише), але перевірка не має права
 * мовчки лишити свій тестовий рядок у робочій базі — тому повернення
 * повторюється, доки тестових рядків у файлі не стане нуль.
 */
function restoreOriginal() {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    writeFileSync(DB, DB_BEFORE)
    const current = readDb()
    const mine =
      (current.adBanners || []).filter((row) => String(row.id || '').startsWith('e2e-life-')).length +
      (current.bannerHistory || []).filter((row) => String(row.bannerId || '').startsWith('e2e-life-')).length
    if (mine === 0) return true
    // Сусідній процес записав свій (байдуже який) стан на основі нашої бази —
    // повертаємо ще раз.
  }
  return (readDb().adBanners || []).filter((row) => String(row.id || '').startsWith('e2e-life-')).length === 0
}

/** Прибирає наші рядки з бази перед стартом (на випадок обірваного прогону). */
function scrubOwnRows() {
  const db = readDb()
  const mine = (row) => String(row?.id || '').startsWith('e2e-life-') || String(row?.bannerId || '').startsWith('e2e-life-')
  db.adBanners = (db.adBanners || []).filter((row) => !mine(row))
  db.bannerHistory = (db.bannerHistory || []).filter((row) => !mine(row))
  saveDb(db)
}

/** Один банер у тій самій формі, у якій його зберігає панель. */
function banner(overrides = {}) {
  return {
    id: ID('a'),
    title: MARK,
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
    paidAt: at(-3 * DAY),
    status: 'published',
    enabled: true,
    createdAt: at(-3 * DAY),
    startsAt: at(-2 * HOUR),
    endsAt: at(3 * DAY),
    ...overrides,
  }
}

// ── П'ять банерів, які живуть у базі ДО старту сервера ────────────────────
//
// Це і є «сервер стояв, а строки йшли»: B відпрацював повністю, поки ніщо не
// було запущене, A саме в строці, C не оплачений, D ще не почався, E чернетка,
// F на паузі.
const A = banner({ id: ID('a'), title: `${MARK} · у строці` })
const B = banner({
  id: ID('b'),
  title: `${MARK} · строк минув під час простою`,
  pageId: 'home',
  pageType: 'home',
  pagePath: '/',
  pageLabel: 'Головна',
  slotKey: 'home_mid',
  startsAt: at(-3 * DAY),
  endsAt: at(-1 * DAY),
})
const C = banner({
  id: ID('c'),
  title: `${MARK} · не оплачено`,
  slotKey: 'catalog_grid',
  paymentStatus: 'unpaid',
  paidAt: '',
})
const D = banner({
  id: ID('d'),
  title: `${MARK} · запланований`,
  pageId: 'home',
  pageType: 'home',
  pagePath: '/',
  pageLabel: 'Головна',
  slotKey: 'home_top',
  startsAt: at(2 * DAY),
  endsAt: at(9 * DAY),
})
const E = banner({ id: ID('e'), title: `${MARK} · чернетка`, slotKey: 'catalog_bottom', status: 'draft', enabled: false })
const F = banner({
  id: ID('f'),
  title: `${MARK} · пауза`,
  pageId: 'home',
  pageType: 'home',
  pagePath: '/',
  pageLabel: 'Головна',
  slotKey: 'home_bottom',
  status: 'paused',
  enabled: false,
})

// ═══════════════════════════════════════════════════════════════════════════
// Сервер і маршрути
// ═══════════════════════════════════════════════════════════════════════════

let server = null
let token = ''

async function boot() {
  server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT, TZ: 'UTC', NODE_ENV: 'production', TELEGRAM_DISABLE: '1' },
    stdio: 'ignore',
  })
  let ready = false
  for (let attempt = 0; attempt < 140 && !ready; attempt += 1) {
    try {
      ready = (await fetch(`${BASE}/api/adSlots`)).ok
    } catch {
      ready = false
    }
    if (!ready) await sleep(150)
  }
  return ready
}

async function stop() {
  if (!server) return
  server.kill('SIGKILL')
  server = null
  await sleep(300)
}

const request = async (path, { token: useToken = '', method = 'GET', body = null } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(useToken ? { Authorization: `Bearer ${useToken}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

async function login() {
  const captcha = await request('/captcha')
  const answer = await request('/admin/login', {
    method: 'POST',
    body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
  })
  return answer.body?.token || ''
}

/** Скільки секунд чекаємо, поки автоматика на старті зробить свою роботу. */
async function waitFor(predicate, { attempts = 40, gap = 200 } = {}) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      if (predicate(readDb())) return true
    } catch {
      /* файл саме переписується — читаємо ще раз */
    }
    await sleep(gap)
  }
  return false
}

const rowById = (db, id) => (db.adBanners || []).find((row) => String(row.id) === id) || null
const historyOf = (db, id) => (db.bannerHistory || []).filter((entry) => String(entry.bannerId) === id)
const actionsOf = (db, id) => historyOf(db, id).map((entry) => entry.action)

/** Те, що сторінка справді отримує для цієї адреси. */
const publicFor = async (pageId, pageType, path) => {
  const query = new URLSearchParams({ pageId, pageType, path })
  const answer = await request(`/public/banners?${query}`)
  return answer.body || {}
}

let restored = false
const restore = () => {
  if (restored) return
  restored = restoreOriginal()
}
process.on('SIGINT', () => {
  restore()
  process.exit(130)
})
process.on('uncaughtException', (error) => {
  restore()
  console.error(error)
  process.exit(1)
})

try {
  restoreOriginal()
  scrubOwnRows()

  // ── тестові рядки лягають у файл, сервер ще не запущений ────────────────
  const seeded = readDb()
  seeded.adBanners = [...(seeded.adBanners || []), A, B, C, D, E, F]
  saveDb(seeded)

  // ═════════════════════════════════════════════════════════════════════════
  // 1. Старт: строки, що йшли без сервера
  // ═════════════════════════════════════════════════════════════════════════
  section('1. Старт сервера: строки, що йшли без нього')

  const up = await boot()
  check('сервер піднявся', up)
  if (!up) throw new Error('сервер не піднявся')

  // Чекаємо не «фіксовану секунду», а самого результату: прогін на старті
  // видно у файлі.
  const booted = await waitFor((db) => Boolean(rowById(db, A.id)?.lifecycle?.activatedFor))
  check('автоматика відпрацювала на старті без жодного входу в панель', booted)

  const afterBoot = readDb()
  const rowA = rowById(afterBoot, A.id) || {}
  const rowB = rowById(afterBoot, B.id) || {}
  const rowC = rowById(afterBoot, C.id) || {}
  const rowD = rowById(afterBoot, D.id) || {}
  const rowE = rowById(afterBoot, E.id) || {}
  const rowF = rowById(afterBoot, F.id) || {}

  check(
    'банер у строці активовано',
    Boolean(rowA.lifecycle?.activatedFor),
    JSON.stringify(rowA.lifecycle || null)
  )
  check(
    'активація датована датою ПОЧАТКУ, а не моментом прогону',
    rowA.lifecycle?.activatedFor === A.startsAt && rowA.lifecycle?.activatedAt === A.startsAt,
    `${rowA.lifecycle?.activatedFor} / ${A.startsAt}`
  )
  check(
    'у журналі рівно один рядок «показ розпочато», підписаний «Автоматика»',
    JSON.stringify(actionsOf(afterBoot, A.id)) === JSON.stringify(['activated']) &&
      historyOf(afterBoot, A.id)[0].by === 'Автоматика',
    JSON.stringify(historyOf(afterBoot, A.id).map((entry) => `${entry.action}:${entry.by}`))
  )
  note(`наступний перехід: ${rowA.lifecycle?.nextTransitionAt || '—'}`)

  check(
    'строк, що минув під час простою, дістав ОБА записи',
    JSON.stringify(actionsOf(afterBoot, B.id)) === JSON.stringify(['activated', 'expired']),
    JSON.stringify(actionsOf(afterBoot, B.id))
  )
  check(
    'обидва записи — зі справжніми моментами (початок і завершення)',
    historyOf(afterBoot, B.id)[0]?.at === B.startsAt && historyOf(afterBoot, B.id)[1]?.at === B.endsAt,
    JSON.stringify(historyOf(afterBoot, B.id).map((entry) => entry.at))
  )
  check(
    'завершений банер ЛИШИВСЯ в базі — зі строком, оплатою й історією',
    Boolean(rowById(afterBoot, B.id)) && rowB.lifecycle?.completedFor === B.endsAt,
    JSON.stringify(rowB.lifecycle || null)
  )

  check('неоплачений банер не активовано', !rowC.lifecycle?.activatedFor && historyOf(afterBoot, C.id).length === 0)
  check('банер, чий строк ще не настав, не активовано', !rowD.lifecycle?.activatedFor)
  check('чернетку автоматика не чіпала', !rowE.lifecycle?.activatedFor && historyOf(afterBoot, E.id).length === 0)
  check('призупинений банер автоматика не поновлює', !rowF.lifecycle?.activatedFor && historyOf(afterBoot, F.id).length === 0)

  token = await login()
  check('адмінський токен отримано', Boolean(token))

  if (token) {
    const list = await request('/banner-form/banners', { token })
    const rows = Array.isArray(list.body?.banners) ? list.body.banners : []
    const view = (id) => rows.find((row) => String(row.id) === id) || {}
    const word = (id) => String(view(id).status || '')
    check(
      'панель називає стани тими самими словами: активний · строк минув · запланований · чернетка · пауза',
      word(A.id) === 'active' &&
        word(B.id) === 'expired' &&
        word(D.id) === 'scheduled' &&
        word(E.id) === 'draft' &&
        word(F.id) === 'paused',
      [A.id, B.id, D.id, E.id, F.id].map((id) => `${id}:${word(id)}`).join(' · ')
    )
    check(
      'неоплачений банер панель супроводжує причиною, а не обіцянкою показу',
      view(C.id)?.lifecycle?.payment?.blocked === true,
      JSON.stringify(view(C.id)?.lifecycle?.payment || null)
    )

    const status = await request('/banner-lifecycle/status', { token })
    check('стан автоматики читається адміністратором', status.status === 200 && status.body?.running === true)
    check('автоматика працює в київському часі', status.body?.timezone === 'Europe/Kyiv', String(status.body?.timezone))
    check(
      'перший прогін — це прогін на старті (наздоганяючий)',
      status.body?.lastRun?.tickReason === 'boot',
      String(status.body?.lastRun?.tickReason)
    )
    check(
      'прогін на старті записано в журнал прогонів',
      Array.isArray(status.body?.storedRuns) && status.body.storedRuns.some((run) => run.tickReason === 'boot')
    )

    const anon = await request('/banner-lifecycle/tick', { method: 'POST' })
    check('ручний прогін без токена закритий', anon.status === 401, String(anon.status))
  }

  // ── що бачить відвідувач ────────────────────────────────────────────────
  const CATALOG = { pageId: 'catalog', pageType: 'catalog', path: '/catalog' }
  const HOME = { pageId: 'home', pageType: 'home', path: '/' }

  const catalog = await publicFor(CATALOG.pageId, CATALOG.pageType, CATALOG.path)
  const home = await publicFor(HOME.pageId, HOME.pageType, HOME.path)

  check('на сторінці каталогу в своєму місці стоїть саме той банер', catalog.banners?.catalog?.id === A.id, String(catalog.banners?.catalog?.id))
  check(
    'у місці неоплаченого банера — порожньо, і сторінка знає, що відмовила через оплату',
    !catalog.banners?.catalog_grid &&
      catalog.counts?.paymentRequired === 1 &&
      refusalOf(readDb(), C.id, CATALOG) === 'payment',
    `${JSON.stringify(catalog.counts || null)} · ${refusalOf(readDb(), C.id, CATALOG)}`
  )
  check(
    'чернетка на сторінку не потрапила',
    !catalog.banners?.catalog_bottom && refusalOf(readDb(), E.id, CATALOG) === 'draft'
  )
  check(
    'на головній сторінці завершений банер не показано, з причиною «строк минув»',
    !home.banners?.home_mid && refusalOf(readDb(), B.id, HOME) === 'expired',
    refusalOf(readDb(), B.id, HOME)
  )
  check(
    'запланований банер не показано до дати початку',
    !home.banners?.home_top && refusalOf(readDb(), D.id, HOME) === 'scheduled'
  )
  check('призупинений банер на сторінку не потрапив', !home.banners?.home_bottom && refusalOf(readDb(), F.id, HOME) === 'paused')
  check(
    'банер каталогу не зʼявився на головній сторінці',
    !Object.values(home.banners || {}).some((entry) => entry.id === A.id)
  )

  // ═════════════════════════════════════════════════════════════════════════
  // 2. Живі переходи: створення, активація, завершення, зміна дат
  // ═════════════════════════════════════════════════════════════════════════
  section('2. Живі переходи: панель → сайт → завершення → нові дати')

  let createdId = ''
  if (token) {
    const created = await request('/banner-form/banners', {
      token,
      method: 'POST',
      body: {
        title: MARK,
        pageId: 'catalog',
        pageType: 'catalog',
        pagePath: '/catalog',
        pageLabel: 'Каталог',
        slotKey: 'catalog_bottom',
        imageUrl: IMAGE,
        imageWidth: 1200,
        imageHeight: 200,
        href: '/catalog',
        startsAt: at(-1 * MINUTE),
        endsAt: at(2 * DAY),
        publish: true,
      },
    })
    createdId = String(created.body?.banner?.id || '')
    check('банер опубліковано через панель у відкритому строці', created.status === 201 && Boolean(createdId), `код ${created.status}: ${JSON.stringify(created.body?.errors || '')}`)
  }

  if (createdId) {
    const beforeTick = readDb()
    check(
      'до прогону автоматики показ ще не записано — тільки створення й публікація',
      !actionsOf(beforeTick, createdId).includes('activated') && actionsOf(beforeTick, createdId).includes('publish'),
      JSON.stringify(actionsOf(beforeTick, createdId))
    )

    const firstTick = await request('/banner-lifecycle/tick', { token, method: 'POST' })
    check('ручний прогін виконано', firstTick.status === 200 && firstTick.body?.activated >= 1, JSON.stringify(firstTick.body).slice(0, 200))

    const afterTick = readDb()
    const createdRow = rowById(afterTick, createdId) || {}
    check(
      'банер активовано найближчим прогоном',
      Boolean(createdRow.lifecycle?.activatedFor),
      JSON.stringify(createdRow.lifecycle || null)
    )
    check(
      'запис датований датою початку цього банера',
      historyOf(afterTick, createdId).find((entry) => entry.action === 'activated')?.at === createdRow.startsAt,
      String(historyOf(afterTick, createdId).find((entry) => entry.action === 'activated')?.at)
    )

    const afterActivation = await publicFor('catalog', 'catalog', '/catalog')
    check('банер зʼявився в своєму місці на сторінці', afterActivation.banners?.catalog_bottom?.id === createdId, String(afterActivation.banners?.catalog_bottom?.id))
    check(
      'сусіднє місце тієї самої сторінки не зайняте ним',
      afterActivation.banners?.catalog?.id === A.id
    )

    const secondTick = await request('/banner-lifecycle/tick', { token, method: 'POST' })
    const afterSecond = readDb()
    check('повторний прогін не активує вдруге', secondTick.body?.activated === 0, JSON.stringify(secondTick.body).slice(0, 200))
    check(
      'у журналі одна активація, а не дві',
      actionsOf(afterSecond, createdId).filter((action) => action === 'activated').length === 1,
      JSON.stringify(actionsOf(afterSecond, createdId))
    )

    // ── власник скорочує строк: банер має піти сам ────────────────────────
    // Дату завершення переносять на кілька секунд уперед — і далі ніхто нічого
    // не робить: строк минає сам, а банер має зникнути зі сторінки найближчим
    // прогоном автоматики. (Минулу дату сервер у відповіді на редагування не
    // приймає — опублікований банер із минулим строком не публікується; ранній
    // вихід із показу робиться кнопками «Пауза» / «Зняти».)
    const shortened = await request(`/banner-form/banners/${createdId}`, {
      token,
      method: 'PATCH',
      body: { endsAt: at(3000) },
    })
    check('нову дату завершення збережено', shortened.status === 200, `код ${shortened.status}: ${JSON.stringify(shortened.body?.errors || '')}`)

    // Строк минає, поки сервер працює.
    await sleep(3500)

    await request('/banner-lifecycle/tick', { token, method: 'POST' })
    const afterEnd = readDb()
    check(
      'після настання дати завершення банер завершено',
      Boolean(rowById(afterEnd, createdId)?.lifecycle?.completedFor),
      JSON.stringify(rowById(afterEnd, createdId)?.lifecycle || null)
    )
    check(
      'у журналі «строк минув» рівно один раз',
      actionsOf(afterEnd, createdId).filter((action) => action === 'expired').length === 1,
      JSON.stringify(actionsOf(afterEnd, createdId))
    )
    check('запис банера не стерто', Boolean(rowById(afterEnd, createdId)))
    const afterRemovalPublic = await publicFor('catalog', 'catalog', '/catalog')
    check('на сайті його більше немає', !afterRemovalPublic.banners?.catalog_bottom, JSON.stringify(afterRemovalPublic.banners?.catalog_bottom || null))
    check(
      'і причина названа — «строк минув»',
      refusalOf(readDb(), createdId, CATALOG) === 'expired',
      refusalOf(readDb(), createdId, CATALOG)
    )

    await request('/banner-lifecycle/tick', { token, method: 'POST' })
    check(
      'третій прогін не завершує вдруге',
      actionsOf(readDb(), createdId).filter((action) => action === 'expired').length === 1
    )

    // ── власник переносить строк у майбутнє ───────────────────────────────
    const moved = await request(`/banner-form/banners/${createdId}`, {
      token,
      method: 'PATCH',
      body: { startsAt: at(1 * DAY), endsAt: at(8 * DAY) },
    })
    check('нові дати збережено', moved.status === 200, `код ${moved.status}`)

    await request('/banner-lifecycle/tick', { token, method: 'POST' })
    const afterMove = readDb()
    check(
      'банер став «Запланований» і НЕ вийшов достроково',
      actionsOf(afterMove, createdId).filter((action) => action === 'activated').length === 1 &&
        !(await publicFor('catalog', 'catalog', '/catalog')).banners?.catalog_bottom,
      JSON.stringify(actionsOf(afterMove, createdId))
    )
    const movedView = (await request('/banner-form/banners', { token })).body?.banners?.find(
      (row) => String(row.id) === createdId
    )
    check(
      'картка банера показує перерахований наступний перехід — на нову дату початку',
      String(movedView?.lifecycle?.next?.action || '') === 'activate' &&
        String(movedView?.lifecycle?.next?.at || '') === String(movedView?.startsAt || ''),
      `${movedView?.lifecycle?.next?.at} / ${movedView?.startsAt}`
    )

    // ── і повертає початок у минуле: нове вікно → нова активація ──────────
    await request(`/banner-form/banners/${createdId}`, {
      token,
      method: 'PATCH',
      body: { startsAt: at(-2 * MINUTE) },
    })
    await request('/banner-lifecycle/tick', { token, method: 'POST' })
    const afterReopen = readDb()
    check(
      'після перерахунку дат активація записана ще раз — з новим моментом',
      actionsOf(afterReopen, createdId).filter((action) => action === 'activated').length === 2,
      JSON.stringify(historyOf(afterReopen, createdId).map((entry) => `${entry.action}@${entry.at}`))
    )
    check(
      'у межах одного вікна дубля немає — два записи мають РІЗНІ моменти',
      (() => {
        const moments = historyOf(afterReopen, createdId)
          .filter((entry) => entry.action === 'activated')
          .map((entry) => entry.at)
        return new Set(moments).size === moments.length
      })()
    )
    check(
      'на сайті банер знову стоїть у своєму місці',
      (await publicFor('catalog', 'catalog', '/catalog')).banners?.catalog_bottom?.id === createdId
    )
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 3. Перезапуск посеред строку
  // ═════════════════════════════════════════════════════════════════════════
  section('3. Перезапуск: строки минають, поки сервер стоїть')

  let lateId = ''
  if (token) {
    // A завершується за півтори секунди; H народиться й помре, поки сервер
    // стоятиме. Обидва строки задані ДО зупинки — далі їх веде годинник.
    const shortenedA = await request(`/banner-form/banners/${A.id}`, {
      token,
      method: 'PATCH',
      body: { endsAt: at(1500) },
    })
    check('строк A скорочено до кількох секунд', shortenedA.status === 200, `код ${shortenedA.status}: ${JSON.stringify(shortenedA.body?.errors || '')}`)
    const late = await request('/banner-form/banners', {
      token,
      method: 'POST',
      body: {
        title: `${MARK} · короткий строк`,
        pageId: 'home',
        pageType: 'home',
        pagePath: '/',
        pageLabel: 'Головна',
        slotKey: 'home_bottom',
        imageUrl: IMAGE,
        imageWidth: 1200,
        imageHeight: 200,
        href: '/',
        startsAt: at(2000),
        endsAt: at(3000),
        publish: true,
      },
    })
    lateId = String(late.body?.banner?.id || '')
    check('банер із коротким строком у майбутньому створено', late.status === 201 && Boolean(lateId), `код ${late.status}: ${JSON.stringify(late.body?.errors || '')}`)
  }

  await stop()
  // Строки минають без жодного процесу, який би їх обробляв.
  await sleep(6000)

  const whileDown = readDb()
  const aDown = rowById(whileDown, A.id) || {}
  check(
    'поки сервер стояв, A НЕ завершено (автоматика не працює без процесу)',
    !aDown.lifecycle?.completedFor,
    JSON.stringify(aDown.lifecycle || null)
  )
  if (lateId) {
    check(
      'короткий строк теж ще не оброблено',
      !rowById(whileDown, lateId)?.lifecycle?.activatedFor,
      JSON.stringify(rowById(whileDown, lateId)?.lifecycle || null)
    )
  }

  const upAgain = await boot()
  check('сервер піднявся після перезапуску', upAgain)
  if (upAgain) {
    const caughtUp = await waitFor((db) => Boolean(rowById(db, A.id)?.lifecycle?.completedFor) && (!lateId || Boolean(rowById(db, lateId)?.lifecycle?.completedFor)), {
      attempts: 60,
    })
    check('пропущене оброблено на старті', caughtUp)

    const afterRestart = readDb()
    const aRestart = rowById(afterRestart, A.id) || {}
    check(
      'A завершено моментом його дати завершення, а не «зараз»',
      Boolean(aRestart.lifecycle?.completedFor) &&
        aRestart.lifecycle.completedFor === aRestart.endsAt &&
        historyOf(afterRestart, A.id).find((entry) => entry.action === 'expired')?.at === aRestart.endsAt,
      `${aRestart.lifecycle?.completedFor} / ${aRestart.endsAt}`
    )
    check(
      'у журналі A рівно одна активація й одне завершення',
      actionsOf(afterRestart, A.id).filter((action) => action === 'activated').length === 1 &&
        actionsOf(afterRestart, A.id).filter((action) => action === 'expired').length === 1,
      JSON.stringify(actionsOf(afterRestart, A.id))
    )

    if (lateId) {
      const lateRow = rowById(afterRestart, lateId) || {}
      check(
        'банер, чиє вікно минуло під час простою, дістав обидва записи',
        JSON.stringify(actionsOf(afterRestart, lateId)) === JSON.stringify(['created', 'publish', 'activated', 'expired']),
        JSON.stringify(actionsOf(afterRestart, lateId))
      )
      check(
        'обидва записи зі справжніми моментами',
        historyOf(afterRestart, lateId).find((entry) => entry.action === 'activated')?.at === lateRow.startsAt &&
          historyOf(afterRestart, lateId).find((entry) => entry.action === 'expired')?.at === lateRow.endsAt,
        JSON.stringify(historyOf(afterRestart, lateId).map((entry) => `${entry.action}@${entry.at}`))
      )
      check('він лишився в базі після завершення', Boolean(lateRow.id) && Boolean(lateRow.lifecycle?.completedFor))
    }

    const statusAfter = await request('/banner-lifecycle/status', { token })
    check('після перезапуску автоматика знову працює', statusAfter.body?.running === true)
    check(
      'і перший її прогін після перезапуску — наздоганяючий',
      statusAfter.body?.lastRun?.tickReason === 'boot',
      String(statusAfter.body?.lastRun?.tickReason)
    )

    // ── третій запуск: нічого не додається ────────────────────────────────
    const countsBefore = { a: actionsOf(readDb(), A.id).length, late: lateId ? actionsOf(readDb(), lateId).length : 0 }
    await stop()
    const upThird = await boot()
    check('сервер піднявся втретє', upThird)
    if (upThird) {
      await sleep(1500)
      const third = readDb()
      check(
        'третій запуск не додав жодного рядка історії',
        actionsOf(third, A.id).length === countsBefore.a &&
          (!lateId || actionsOf(third, lateId).length === countsBefore.late),
        `${actionsOf(third, A.id).length} / ${countsBefore.a}`
      )
      check(
        'завершені банери не завершено вдруге',
        actionsOf(third, A.id).filter((action) => action === 'expired').length === 1
      )
    }
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 4. Дані
  // ═════════════════════════════════════════════════════════════════════════
  section('4. Дані: без дублів, без втрат, без стирання')

  const final = readDb()
  const ids = (final.adBanners || []).map((row) => String(row.id))
  check('немає двох банерів з одним ідентифікатором', new Set(ids).size === ids.length, ids.join(', '))

  const historyKeys = (final.bannerHistory || []).map((entry) => `${entry.bannerId}|${entry.action}|${entry.at}`)
  check('немає двох однакових рядків історії', new Set(historyKeys).size === historyKeys.length)

  check(
    'кожен тестовий банер має свою картинку на диску',
    (final.adBanners || [])
      .filter((row) => String(row.id).startsWith('e2e-life-') || String(row.id) === createdId)
      .every((row) => !String(row.imageUrl || '').startsWith('/uploads/') || existsSync(`public${row.imageUrl}`))
  )

  /**
   * Що мало право змінитися: самі банери, їхній журнал і книга прогонів
   * автоматики.
   *
   * Операційні таблиці безпеки (`sessions`, `captchaChallenges`,
   * `securityEvents`) змінюються від самого факту входу в панель — це робота
   * захисту, а не вміст сайту, і саме тому вони тут названі окремо. Усе інше —
   * замовлення, квитанції, платежі, гаманець, тарифи, ціни, місця, каталог,
   * налаштування — мусить бути байт у байт тим самим.
   */
  const BY_DESIGN = new Set(['adBanners', 'bannerHistory', 'bannerScheduler', 'bannerScheduleTicks'])
  const OPERATIONAL = new Set(['sessions', 'captchaChallenges', 'securityEvents', 'auditLog', 'adminNotifications'])
  const changed = Object.keys(ORIGINAL).filter(
    (key) => !BY_DESIGN.has(key) && !OPERATIONAL.has(key) && JSON.stringify(ORIGINAL[key]) !== JSON.stringify(final[key])
  )
  check(
    'замовлення, квитанції, платежі, гаманець, тарифи, ціни, місця й налаштування не змінилися',
    changed.length === 0,
    changed.join(', ')
  )
  const added = Object.keys(final).filter((key) => !(key in ORIGINAL) && !BY_DESIGN.has(key) && !OPERATIONAL.has(key))
  check('нових колекцій, крім книги прогонів автоматики, не зʼявилося', added.length === 0, added.join(', '))

  if (token && createdId) {
    const removed = await request(`/banner-form/banners/${createdId}`, { token, method: 'DELETE' })
    check(
      'опублікований банер неможливо стерти назавжди — сервер відмовляє',
      removed.status === 409,
      `код ${removed.status}: ${JSON.stringify(removed.body || null).slice(0, 160)}`
    )
    check('його запис і історія лишилися на місці', Boolean(rowById(readDb(), createdId)) && historyOf(readDb(), createdId).length > 0)
  }

  check(
    'ціна й оплата банера не переписана автоматикою',
    Boolean(rowById(readDb(), A.id)?.price) && rowById(readDb(), A.id)?.paymentStatus === 'paid'
  )
} catch (error) {
  failures += 1
  console.log(`\n  ✗ перевірка обірвалася: ${error?.message || error}`)
} finally {
  await stop()
  restore()
}

// ═══════════════════════════════════════════════════════════════════════════
// 5. Робоча база
// ═══════════════════════════════════════════════════════════════════════════
section('5. Робоча база власника')

const restoredDb = readDb()
check('db.json повернуто байт у байт', readFileSync(DB, 'utf8') === DB_BEFORE)
check(
  'тестових банерів у робочій базі не лишилося',
  !(restoredDb.adBanners || []).some((row) => String(row.id || '').startsWith('e2e-life-')) &&
    !(restoredDb.bannerHistory || []).some((row) => String(row.bannerId || '').startsWith('e2e-life-'))
)
check('записів власника не зменшилося', (restoredDb.adBanners || []).length === (ORIGINAL.adBanners || []).length)

console.log('')
console.log(
  failures === 0
    ? '✓ Строки показу працюють наскрізно: старт, завершення, перезапуск, зміна дат і дані — без адміністратора.'
    : `✗ Провалено перевірок: ${failures}`
)
process.exit(failures === 0 ? 0 : 1)
