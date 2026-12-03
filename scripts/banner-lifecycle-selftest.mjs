// ── ЖИТТЄВИЙ ЦИКЛ БАНЕРА — ПРИЙМАЛЬНА ПЕРЕВІРКА ────────────────────────────
//
//   node scripts/banner-lifecycle-selftest.mjs
//
// Завдання №2, частина 6 (стан, чернетка, історія) і частина 7 (строк показу).
// Попередні частини довели форму: сторінку, місце, розмір, файл, три екрани й
// ціну. Ця перевірка про ТЕ, ЩО ЛЕЖИТЬ У БАЗІ після кожного натискання, і про
// дві обіцянки, які легко порушити непомітно:
//
//   1. ЧЕРНЕТКА НЕ ПОКАЗУЄТЬСЯ НІКОЛИ. «Зберегти чернетку» пише рядок у
//      `adBanners` зі станом «чернетка» і вимкненим показом — і жодна сторінка
//      сайту його не малює, навіть якщо в нього вже є картинка, посилання й
//      оплачений строк.
//
//   2. СТРОК ВЕДЕ САМ. Дата початку в майбутньому — банер «Запланований» і на
//      сайті його не видно; дата завершення позаду — «Строк минув», і сайт зняв
//      його без жодної дії власника. Пауза й зняття з публікації — це рішення
//      власника, і воно перемагає будь-яку дату.
//
// Перевірка складається з п'яти шарів:
//
//   A. СЛОВНИК І ГОДИННИК (чисто, без сервера) — шість станів, їхні підписи й
//      підказки, межа вікна показу з точністю до мілісекунди, «живий» банер
//      лише з картинкою;
//   B. ЧОТИРИ РУХИ ВЛАСНИКА (чисто) — що саме пише кожен рух, чому публікація
//      без картинки або з минулим строком неможлива, які рухи пропонує кожен
//      стан, і що жоден рух не стирає даних;
//   C. БРАМА ПУБЛІКАЦІЇ (чисто) — чернетка може бути напівзаповненою, а
//      публікація називає КОЖНЕ поле, якого не вистачає, під його власним ім'ям;
//   D. ІСТОРІЯ (чисто) — що саме змінилося між двома версіями банера, слова
//      подій і форма запису журналу;
//   E. ЖИВИЙ СЕРВЕР (справжні маршрути, окремий порт, КОПІЯ db.json):
//      чернетка → публікація → показ на сторінці → пауза → відновлення →
//      редагування → зняття → запланований показ → строк, що минув, із записом
//      у журналі рівно один раз. Після кожного кроку перевіряється не відповідь
//      сервера, а САМ db.json на диску: що там справді лежить.
//
//   F. ЩО ЛИШИЛОСЯ В БАЗІ — цілісність: жодного дубля, картинка й ціна на
//      місці, решта колекцій байт у байт та сама, і публічний читач не бачить
//      ні ціни, ні нотатки, ні номера замовлення.
//
// db.json копіюється перед запуском і повертається назад байт у байт: у базі
// власника не лишається жодного тестового рядка. Сервер піднімається з
// TELEGRAM_DISABLE=1 — перевірка не має права щось комусь надіслати.

import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(6700 + Math.floor(Math.random() * 90))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

/** Позначка кожного рядка, який створює ця перевірка. */
const MARK = 'Перевірка життєвого циклу'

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
const url = (file) => pathToFileURL(resolve(ROOT, file)).href

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const NOW = Date.now()
const iso = (ms) => new Date(ms).toISOString()

const db = JSON.parse(BACKUP)

// ── The rules under test — the ONE module the panel, the server and the site share
const rules = await import(url('src/lib/bannerSchedule.js'))
const {
  BANNER_STATUS,
  BANNER_STATUS_LIST,
  bannerActionPatch,
  bannerAvailableActions,
  bannerChanges,
  bannerHistoryEntry,
  bannerIntent,
  bannerIsPublished,
  bannerStatus,
  bannerStatusHint,
  bannerStatusLabel,
  buildBannerRow,
  historyLabel,
  isBannerLive,
  scheduleLabel,
  sortHistory,
  validateBannerDraft,
} = rules
const { buildAdSlotRegistry } = await import(url('src/lib/adSlotRegistry.js'))

const registry = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] })
const slots = registry.slots

/** Місце, на якому ця перевірка будує свої банери: головна, під шапкою. */
const SLOT = 'home_top'
const PAGE = { pageId: 'home', pageType: 'home', pagePath: '/', pageLabel: 'Головна' }
/** Справжній файл сайту — щоб перевірка не завантажувала й не прибирала нічого. */
const PICTURE = '/uploads/1796080738704-278761fb.png'

/** Один рядок банера в тій формі, у якій його зберігає сервер. */
const banner = (over = {}) => ({
  id: 'selftest-banner',
  title: MARK,
  ...PAGE,
  slotKey: SLOT,
  imageUrl: PICTURE,
  imageWidth: 1240,
  imageHeight: 207,
  href: 'https://example.com/promo',
  price: 900,
  startsAt: iso(NOW - HOUR),
  endsAt: iso(NOW + 7 * DAY),
  status: 'published',
  enabled: true,
  sortOrder: 1,
  createdAt: iso(NOW - HOUR),
  updatedAt: iso(NOW - HOUR),
  ...over,
})

// ───────────────────────────────────────────────────────────────────────────
// A. Словник і годинник
// ───────────────────────────────────────────────────────────────────────────

section('A. Словник станів і годинник показу')

check(
  'кожен стан має підпис, підказку й колір — і жодного безіменного',
  // Part 7.1 added «Готовий до публікації» to the six words the panel already
  // spoke, so the dictionary is counted by what it must COVER, not by a number
  // frozen in a check: every state the rules can return is described here.
  [BANNER_STATUS.DRAFT, BANNER_STATUS.READY, BANNER_STATUS.SCHEDULED, BANNER_STATUS.ACTIVE, BANNER_STATUS.PAUSED, BANNER_STATUS.EXPIRED, BANNER_STATUS.UNPUBLISHED].every(
    (id) => BANNER_STATUS_LIST.some((item) => item.id === id)
  ) &&
    BANNER_STATUS_LIST.every(
      (item) => item.id && bannerStatusLabel(item.id) && bannerStatusHint(item.id) && item.tone
    ) &&
    new Set(BANNER_STATUS_LIST.map((item) => item.id)).size === BANNER_STATUS_LIST.length,
  BANNER_STATUS_LIST.map((item) => `${item.id}=${bannerStatusLabel(item.id)}`).join(' · ')
)
note(
  `словник: ${BANNER_STATUS_LIST.map((item) => bannerStatusLabel(item.id)).join(' · ')}`
)

check(
  'чернетка — це чернетка, і вона не на сайті',
  bannerStatus(banner({ status: 'draft', enabled: false }), NOW) === BANNER_STATUS.DRAFT &&
    bannerIsPublished(banner({ status: 'draft', enabled: false })) === false
)

check(
  'опублікований банер із датою початку в майбутньому — «Запланований» і не живий',
  bannerStatus(banner({ startsAt: iso(NOW + HOUR) }), NOW) === BANNER_STATUS.SCHEDULED &&
    isBannerLive(banner({ startsAt: iso(NOW + HOUR) }), NOW) === false
)

check(
  'у межах вікна — «Активний» і живий',
  bannerStatus(banner(), NOW) === BANNER_STATUS.ACTIVE && isBannerLive(banner(), NOW) === true
)

check(
  'рівно в мить початку показ уже йде',
  bannerStatus(banner({ startsAt: iso(NOW) }), NOW) === BANNER_STATUS.ACTIVE
)

check(
  'на мілісекунду пізніше за кінець — «Строк минув» і не живий',
  bannerStatus(banner({ endsAt: iso(NOW - 1) }), NOW) === BANNER_STATUS.EXPIRED &&
    isBannerLive(banner({ endsAt: iso(NOW - 1) }), NOW) === false
)

check(
  'активний банер без картинки на сайт не потрапляє',
  isBannerLive(banner({ imageUrl: '' }), NOW) === false,
  'порожня рамка між товарами — гірше за відсутній банер'
)

check(
  'пауза й зняття перемагають будь-яку дату',
  bannerStatus(banner({ status: 'paused', enabled: false }), NOW) === BANNER_STATUS.PAUSED &&
    isBannerLive(banner({ status: 'paused', enabled: false }), NOW) === false &&
    bannerStatus(banner({ status: 'unpublished', enabled: false }), NOW) === BANNER_STATUS.UNPUBLISHED &&
    isBannerLive(banner({ status: 'unpublished', enabled: false }), NOW) === false
)

check(
  'старий рядок із вимкненим перемикачем читається як пауза, а не як «активний»',
  bannerStatus({ status: 'active', enabled: false, startsAt: iso(NOW - HOUR) }, NOW) ===
    BANNER_STATUS.PAUSED
)

check(
  'вікно показу читається словами',
  /з .*по /.test(scheduleLabel(banner())) &&
    scheduleLabel(banner({ endsAt: '' })).includes('без дати завершення') &&
    scheduleLabel({}).includes('Без обмеження')
)

// ───────────────────────────────────────────────────────────────────────────
// B. Чотири рухи власника
// ───────────────────────────────────────────────────────────────────────────

section('B. Чотири рухи власника — що саме пишеться в базу')

const publishOfDraft = bannerActionPatch(banner({ status: 'draft', enabled: false }), 'publish', {
  now: NOW,
})
check(
  'публікація пише і намір, і старий перемикач показу',
  publishOfDraft.patch?.status === 'published' &&
    publishOfDraft.patch?.enabled === true &&
    Boolean(publishOfDraft.patch?.publishedAt),
  JSON.stringify(publishOfDraft.patch)
)
check(
  'і каже, чим банер став насправді',
  publishOfDraft.to === BANNER_STATUS.ACTIVE,
  String(publishOfDraft.to)
)

const publishScheduled = bannerActionPatch(
  banner({ status: 'draft', enabled: false, startsAt: iso(NOW + DAY) }),
  'publish',
  { now: NOW }
)
check(
  'публікація на майбутню дату — це «Запланований», а не «Активний»',
  publishScheduled.to === BANNER_STATUS.SCHEDULED,
  String(publishScheduled.to)
)

const publishNoPicture = bannerActionPatch(
  banner({ status: 'draft', enabled: false, imageUrl: '' }),
  'publish',
  { now: NOW }
)
check(
  'без картинки публікація відмовляє словами про картинку',
  Boolean(publishNoPicture.error) && /зображення/i.test(publishNoPicture.error),
  publishNoPicture.error
)

const publishPastEnd = bannerActionPatch(
  banner({ status: 'draft', enabled: false, endsAt: iso(NOW - MINUTE) }),
  'publish',
  { now: NOW }
)
check(
  'із минулим строком публікація відмовляє й просить нову дату',
  Boolean(publishPastEnd.error) && /строк/i.test(publishPastEnd.error),
  publishPastEnd.error
)

const pause = bannerActionPatch(banner(), 'pause', { now: NOW })
check(
  'пауза вимикає показ і не чіпає нічого іншого',
  pause.patch?.status === 'paused' &&
    pause.patch?.enabled === false &&
    !('imageUrl' in pause.patch) &&
    !('price' in pause.patch) &&
    !('endsAt' in pause.patch),
  JSON.stringify(pause.patch)
)

const publishedRow = banner({ publishedAt: iso(NOW - 3 * DAY) })
const resume = bannerActionPatch(banner({ status: 'paused', enabled: false, publishedAt: iso(NOW - 3 * DAY) }), 'resume', {
  now: NOW,
})
check(
  'відновлення повертає банер на сайт, зберігаючи дату першої публікації',
  resume.patch?.status === 'published' &&
    resume.patch?.enabled === true &&
    resume.patch?.publishedAt === publishedRow.publishedAt,
  String(resume.patch?.publishedAt)
)

const unpublish = bannerActionPatch(banner(), 'unpublish', { now: NOW })
check(
  'зняття з публікації лишає рядок і його дані',
  unpublish.patch?.status === 'unpublished' &&
    unpublish.patch?.enabled === false &&
    Boolean(unpublish.patch?.unpublishedAt) &&
    !('imageUrl' in unpublish.patch),
  JSON.stringify(unpublish.patch)
)

check(
  'невідомий рух — чесна відмова, а не мовчазна дія',
  Boolean(bannerActionPatch(banner(), 'delete-everything', { now: NOW }).error)
)

const movesByStatus = {
  draft: bannerAvailableActions(banner({ status: 'draft', enabled: false }), NOW),
  active: bannerAvailableActions(banner(), NOW),
  scheduled: bannerAvailableActions(banner({ startsAt: iso(NOW + DAY) }), NOW),
  paused: bannerAvailableActions(banner({ status: 'paused', enabled: false }), NOW),
  expired: bannerAvailableActions(banner({ endsAt: iso(NOW - DAY) }), NOW),
  unpublished: bannerAvailableActions(banner({ status: 'unpublished', enabled: false }), NOW),
}
check(
  'кожен стан пропонує лише ті рухи, які справді можливі',
  // Part 7.1 added «Позначити готовим» — a CHECK, not a publication — so a
  // draft now offers two quiet moves before the gold one.
  movesByStatus.draft.join() === 'prepare,publish' &&
    movesByStatus.active.join() === 'pause,unpublish' &&
    movesByStatus.scheduled.join() === 'pause,unpublish' &&
    movesByStatus.paused.join() === 'resume,unpublish' &&
    movesByStatus.expired.join() === 'publish,unpublish' &&
    movesByStatus.unpublished.join() === 'publish',
  JSON.stringify(movesByStatus)
)

check(
  'у жодному стані немає руху, який стирає банер',
  // A published or sold banner is never removed by a state button: it is taken
  // down or archived, and its record, money and history stay. Deletion is a
  // separate, guarded door (`bannerDeleteAllowed`) and it is not a «move».
  Object.values(movesByStatus)
    .flat()
    .every((move) => ['prepare', 'publish', 'pause', 'resume', 'unpublish'].includes(move))
)

// ───────────────────────────────────────────────────────────────────────────
// C. Брама публікації
// ───────────────────────────────────────────────────────────────────────────

section('C. Брама публікації — що саме заважає й під яким полем')

const halfDraft = validateBannerDraft(
  { title: MARK, pageType: 'home', pageId: 'home', slotKey: SLOT },
  { slots, now: NOW, publish: false }
)
check('чернетку можна зберегти напівзаповненою', halfDraft.ok === true, JSON.stringify(halfDraft.errors))

const emptyPublish = validateBannerDraft({}, { slots, now: NOW, publish: true })
check(
  'порожня публікація називає назву, сторінку, місце й картинку',
  ['title', 'pageType', 'pageId', 'slotKey', 'imageUrl'].every((field) => emptyPublish.errors[field]),
  Object.keys(emptyPublish.errors).join(', ')
)

const noLink = validateBannerDraft(
  {
    ...banner({ href: '' }),
    slotKey: SLOT,
    pageType: 'home',
    pageId: 'home',
    imageUrl: PICTURE,
  },
  { slots, now: NOW, publish: true }
)
check(
  'публікація без посилання відмовляє під полем посилання',
  Boolean(noLink.errors.href) && /посилання/i.test(noLink.errors.href),
  noLink.errors.href
)

const wrongSlot = validateBannerDraft(
  { ...banner(), slotKey: 'shop_top', pageType: 'home', pageId: 'home' },
  { slots, now: NOW, publish: true }
)
check(
  'місце з іншої сторінки не приймається',
  Boolean(wrongSlot.errors.slotKey),
  wrongSlot.errors.slotKey
)

const pastPeriod = validateBannerDraft(
  { ...banner(), endsAt: iso(NOW - MINUTE), pageType: 'home', pageId: 'home' },
  { slots, now: NOW, publish: true }
)
check(
  'минулий строк не публікується й просить нову дату',
  Boolean(pastPeriod.errors.endsAt) && /строк/i.test(pastPeriod.errors.endsAt),
  pastPeriod.errors.endsAt
)

const backwards = validateBannerDraft(
  { ...banner(), endsAt: iso(NOW - DAY), startsAt: iso(NOW + DAY), pageType: 'home', pageId: 'home' },
  { slots, now: NOW, publish: false }
)
check(
  'кінець раніше за початок відхиляється навіть у чернетці',
  Boolean(backwards.errors.endsAt),
  backwards.errors.endsAt
)

const badLink = validateBannerDraft(
  { ...banner(), href: 'ht tp://nope', pageType: 'home', pageId: 'home' },
  { slots, now: NOW, publish: false }
)
check('криве посилання відхиляється', Boolean(badLink.errors.href), badLink.errors.href)

const fullPublish = validateBannerDraft(
  { ...banner(), pageType: 'home', pageId: 'home', slotKey: SLOT },
  { slots, now: NOW, publish: true }
)
check(
  'повністю заповнений банер публікується без помилок',
  fullPublish.ok === true,
  JSON.stringify(fullPublish.errors)
)
check(
  'разом із публікацією зберігаються назва сторінки й гілка каталогу',
  'pageLabel' in fullPublish.value && 'parentCategoryLabel' in fullPublish.value
)

// ───────────────────────────────────────────────────────────────────────────
// D. Історія змін
// ───────────────────────────────────────────────────────────────────────────

section('D. Історія змін — що саме змінилося')

const changes = bannerChanges(banner(), banner({ href: 'https://example.com/new', price: 1200 }))
check(
  'зміна посилання й ціни — це рівно два рядки, з підписами',
  changes.length === 2 &&
    changes.map((change) => change.field).sort().join() === 'href,price' &&
    changes.every((change) => change.label),
  changes.map((change) => `${change.label}: ${change.from} → ${change.to}`).join(' · ')
)
check(
  'збереження без змін не вигадує жодного рядка',
  bannerChanges(banner(), banner()).length === 0
)

check(
  'слова подій читаються людиною',
  historyLabel('created') === 'Створено' &&
    historyLabel('updated') === 'Змінено' &&
    historyLabel('publish') === 'Опубліковано' &&
    historyLabel('publish', { toStatus: 'scheduled' }) === 'Заплановано показ' &&
    historyLabel('pause') === 'Призупинено' &&
    historyLabel('resume') === 'Відновлено' &&
    historyLabel('unpublish') === 'Знято з публікації' &&
    historyLabel('expired') === 'Строк показу минув'
)

const entry = bannerHistoryEntry({
  bannerId: 'selftest-banner',
  action: 'pause',
  by: 'admin',
  at: NOW,
  fromStatus: 'active',
  toStatus: 'paused',
  changes: [],
  snapshot: banner(),
})
check(
  'запис журналу має все, що потрібно прочитати через роки',
  Boolean(entry.id) &&
    entry.bannerId === 'selftest-banner' &&
    entry.action === 'pause' &&
    entry.label === 'Призупинено' &&
    entry.at === iso(NOW) &&
    entry.by === 'admin' &&
    entry.fromStatus === 'active' &&
    entry.toStatus === 'paused' &&
    entry.snapshot?.title === MARK,
  JSON.stringify({ id: entry.id, label: entry.label, at: entry.at })
)

const sorted = sortHistory([
  { at: iso(NOW - DAY) },
  { at: iso(NOW) },
  { at: iso(NOW - HOUR) },
])
check(
  'журнал читається від найновішого',
  sorted[0].at === iso(NOW) && sorted[2].at === iso(NOW - DAY)
)

const builtRow = buildBannerRow(
  { title: MARK, slotKey: SLOT },
  { id: 'selftest-banner', createdAt: iso(NOW - DAY), publish: false, now: NOW }
)
check(
  'новий рядок чернетки: намір чернетки, показ вимкнено, дата створення збережена',
  builtRow.status === 'draft' &&
    builtRow.enabled === false &&
    builtRow.createdAt === iso(NOW - DAY) &&
    builtRow.updatedAt === iso(NOW) &&
    bannerIntent(builtRow) === 'draft'
)

// ───────────────────────────────────────────────────────────────────────────
// E. Живий сервер на копії база
// ───────────────────────────────────────────────────────────────────────────

section('E. Живий сервер: чернетка → публікація → строк')

/**
 * Один рядок, який ця перевірка кладев базу ДО старту сервера.
 *
 * Це банер, у якого строк показу минув, поки власник не дивився в панель —
 * рівно те, що лишається від оплаченого замовлення. Журналу про це ще немає:
 * саме його має дописати прибирання (`/api/banner-form/sweep`).
 */
const EXPIRED_ID = 'selftest-expired'
const seed = JSON.parse(BACKUP)
seed.adBanners = [
  ...(Array.isArray(seed.adBanners) ? seed.adBanners : []),
  {
    id: EXPIRED_ID,
    title: `${MARK} · строк минув`,
    ...PAGE,
    slotKey: SLOT,
    imageUrl: PICTURE,
    imageWidth: 1240,
    imageHeight: 207,
    href: 'https://example.com/old',
    price: 900,
    startsAt: iso(NOW - 10 * DAY),
    endsAt: iso(NOW - DAY),
    status: 'published',
    enabled: true,
    createdAt: iso(NOW - 10 * DAY),
    updatedAt: iso(NOW - 10 * DAY),
  },
]
writeFileSync(DB_PATH, JSON.stringify(seed, null, 2))

const readDbFile = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const findRow = (id) => (readDbFile().adBanners || []).find((row) => String(row.id) === String(id)) || null
const historyOf = (id) =>
  (readDbFile().bannerHistory || []).filter((line) => String(line.bannerId) === String(id))

const request = async (path, { token = '', method = 'GET', body = null } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1', NODE_ENV: 'production' },
  stdio: ['ignore', 'ignore', 'ignore'],
})

try {
  let up = false
  for (let attempt = 0; attempt < 80 && !up; attempt += 1) {
    await sleep(250)
    try {
      const ping = await fetch(`${BASE}/api/adSlots`)
      up = ping.ok
    } catch {
      up = false
    }
  }
  check('сервер піднявся', up)

  const captcha = await request('/captcha')
  const login = await request('/admin/login', {
    method: 'POST',
    body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
  })
  const token = login.body?.token || ''
  check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

  const liveOf = async (target = PAGE) => {
    const query = new URLSearchParams({
      pageId: target.pageId,
      pageType: target.pageType,
      path: target.pagePath,
    })
    const answer = await request(`/banner-form/live?${query}`)
    return answer.body?.banners?.[SLOT] || null
  }

  // ── 1. Чернетка ────────────────────────────────────────────────────────
  const draftBody = {
    title: MARK,
    ...PAGE,
    slotKey: SLOT,
    imageUrl: PICTURE,
    imageWidth: 1240,
    imageHeight: 207,
    href: 'https://example.com/promo',
    startsAt: iso(NOW - MINUTE),
    endsAt: iso(NOW + 7 * DAY),
    publish: false,
  }
  const created = await request('/banner-form/banners', { token, method: 'POST', body: draftBody })
  const createdId = created.body?.banner?.id || ''
  check('чернетку створено', created.status === 201 && Boolean(createdId), `код ${created.status}`)

  const draftRow = findRow(createdId)
  check(
    'у db.json лежить чернетка з вимкненим показом',
    draftRow?.status === 'draft' && draftRow?.enabled === false,
    JSON.stringify({ status: draftRow?.status, enabled: draftRow?.enabled })
  )
  check(
    'чернетка зберегла сторінку, місце, картинку й посилання',
    draftRow?.pageId === 'home' &&
      draftRow?.slotKey === SLOT &&
      draftRow?.imageUrl === PICTURE &&
      draftRow?.href === 'https://example.com/promo'
  )
  const draftHistory = historyOf(createdId)
  check(
    'створення записано в журнал одним рядком',
    draftHistory.length === 1 &&
      draftHistory[0].action === 'created' &&
      draftHistory[0].label === 'Створено' &&
      draftHistory[0].toStatus === 'draft',
    JSON.stringify(draftHistory.map((line) => line.label))
  )
  check(
    'у рядку журналу сказано, що це саме чернетка',
    /чернетк/i.test(String(draftHistory[0]?.note || '')),
    draftHistory[0]?.note
  )
  check('чернетки на сторінці не видно', (await liveOf()) === null)

  const listRead = await request('/banner-form/banners', { token })
  const listedDraft = (listRead.body?.banners || []).find((row) => row.id === createdId)
  check(
    'у списку панелі вона «Чернетка»',
    listedDraft?.status === 'draft' && listedDraft?.statusLabel === 'Чернетка',
    `${listedDraft?.status} / ${listedDraft?.statusLabel}`
  )
  check(
    'у списку видно ціну, розмір місця та кількість записів журналу',
    Number(listedDraft?.pricing?.final) > 0 &&
      Number(listedDraft?.slotSize?.width) === 1240 &&
      Number(listedDraft?.historyCount) === 1,
    JSON.stringify({
      price: listedDraft?.pricing?.final,
      size: listedDraft?.slotSize?.width,
      history: listedDraft?.historyCount,
    })
  )

  // ── 2. Публікація ──────────────────────────────────────────────────────
  const published = await request(`/banner-form/banners/${createdId}/actions/publish`, {
    token,
    method: 'POST',
  })
  check('публікація прийнята', published.status === 200, `код ${published.status}`)
  const publishedRow = findRow(createdId)
  check(
    'у базі — опублікований і ввімкнений рядок',
    publishedRow?.status === 'published' &&
      publishedRow?.enabled === true &&
      Boolean(publishedRow?.publishedAt),
    JSON.stringify({ status: publishedRow?.status, enabled: publishedRow?.enabled })
  )
  check(
    'журнал додав рівно один рядок «Опубліковано»',
    historyOf(createdId).length === 2 &&
      historyOf(createdId).some((line) => line.action === 'publish' && line.label === 'Опубліковано'),
    JSON.stringify(historyOf(createdId).map((line) => line.label))
  )
  const liveAfterPublish = await liveOf()
  check(
    'на своїй сторінці банер уже видно — з посиланням і картинкою',
    liveAfterPublish?.id === createdId &&
      liveAfterPublish?.href === 'https://example.com/promo' &&
      liveAfterPublish?.imageUrl === PICTURE,
    JSON.stringify(liveAfterPublish)
  )
  check(
    'публічний читач не бачить ні ціни, ні нотатки, ні замовлення',
    liveAfterPublish &&
      !('price' in liveAfterPublish) &&
      !('note' in liveAfterPublish) &&
      !('orderId' in liveAfterPublish),
    JSON.stringify(Object.keys(liveAfterPublish || {}))
  )
  check(
    'на сусідній сторінці його немає',
    (await liveOf({ pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog' })) === null
  )

  // Повторне натискання «Опублікувати» на вже опублікованому банері не має
  // писати другий рядок «Опубліковано»: журнал, у якому одна публікація
  // трапляється тричі, нічого не доводить.
  const publishedAgain = await request(`/banner-form/banners/${createdId}/actions/publish`, {
    token,
    method: 'POST',
  })
  check(
    'друге «Опублікувати» нічого не змінює й не пише рядка',
    publishedAgain.status === 200 &&
      publishedAgain.body?.unchanged === true &&
      historyOf(createdId).length === 2,
    JSON.stringify({ unchanged: publishedAgain.body?.unchanged, lines: historyOf(createdId).length })
  )

  // ── 3. Пауза ───────────────────────────────────────────────────────────
  const paused = await request(`/banner-form/banners/${createdId}/actions/pause`, {
    token,
    method: 'POST',
  })
  check('пауза прийнята', paused.status === 200, `код ${paused.status}`)
  check(
    'у базі — пауза з вимкненим показом, дані цілі',
    findRow(createdId)?.status === 'paused' &&
      findRow(createdId)?.enabled === false &&
      findRow(createdId)?.imageUrl === PICTURE &&
      findRow(createdId)?.href === 'https://example.com/promo'
  )
  check('на паузі банера на сторінці немає', (await liveOf()) === null)
  check(
    'журнал додав «Призупинено»',
    historyOf(createdId).some((line) => line.action === 'pause' && line.label === 'Призупинено')
  )

  // ── 4. Відновлення ─────────────────────────────────────────────────────
  const resumed = await request(`/banner-form/banners/${createdId}/actions/resume`, {
    token,
    method: 'POST',
  })
  check('відновлення прийняте', resumed.status === 200, `код ${resumed.status}`)
  check('після відновлення банер знову на сторінці', (await liveOf())?.id === createdId)
  check(
    'дата першої публікації не перезаписана',
    findRow(createdId)?.publishedAt === publishedRow?.publishedAt,
    `${findRow(createdId)?.publishedAt} / ${publishedRow?.publishedAt}`
  )
  check(
    'журнал додав «Відновлено»',
    historyOf(createdId).some((line) => line.action === 'resume' && line.label === 'Відновлено')
  )

  // ── 5. Редагування ─────────────────────────────────────────────────────
  const beforeEdit = historyOf(createdId).length
  const edited = await request(`/banner-form/banners/${createdId}`, {
    token,
    method: 'PATCH',
    body: { href: 'https://example.com/new-offer', title: `${MARK} · новий` },
  })
  check('редагування прийняте', edited.status === 200, `код ${edited.status}`)
  check(
    'у базі — нове посилання й нова назва',
    findRow(createdId)?.href === 'https://example.com/new-offer' &&
      findRow(createdId)?.title === `${MARK} · новий`
  )
  check('на сторінці вже нове посилання', (await liveOf())?.href === 'https://example.com/new-offer')
  const editEntry = historyOf(createdId)[historyOf(createdId).length - 1]
  check(
    'журнал описав саме те, що змінилося',
    historyOf(createdId).length === beforeEdit + 1 &&
      editEntry.action === 'updated' &&
      Array.isArray(editEntry.changes) &&
      editEntry.changes.map((change) => change.field).sort().join() === 'href,title',
    JSON.stringify(editEntry?.changes?.map((change) => change.field))
  )
  check(
    'редагування не змінило стан банера',
    findRow(createdId)?.status === 'published' && findRow(createdId)?.enabled === true
  )

  const sameSave = await request(`/banner-form/banners/${createdId}`, {
    token,
    method: 'PATCH',
    body: { href: 'https://example.com/new-offer', title: `${MARK} · новий` },
  })
  check(
    'збереження без змін не пише зайвого рядка в журнал',
    sameSave.body?.unchanged === true && historyOf(createdId).length === beforeEdit + 1,
    JSON.stringify({ unchanged: sameSave.body?.unchanged, lines: historyOf(createdId).length })
  )

  // ── 6. Зняття з публікації ─────────────────────────────────────────────
  const unpublished = await request(`/banner-form/banners/${createdId}/actions/unpublish`, {
    token,
    method: 'POST',
  })
  check('зняття прийняте', unpublished.status === 200, `код ${unpublished.status}`)
  check('знятий банер на сторінці не показується', (await liveOf()) === null)
  check(
    'рядок, картинка й історія лишилися',
    findRow(createdId)?.status === 'unpublished' &&
      findRow(createdId)?.imageUrl === PICTURE &&
      historyOf(createdId).length > 0
  )
  check(
    'журнал додав «Знято з публікації»',
    historyOf(createdId).some(
      (line) => line.action === 'unpublish' && line.label === 'Знято з публікації'
    )
  )

  // ── 7. Запланований показ ──────────────────────────────────────────────
  const scheduledBody = {
    ...draftBody,
    title: `${MARK} · запланований`,
    slotKey: 'home_mid',
    startsAt: iso(NOW + 2 * DAY),
    endsAt: iso(NOW + 9 * DAY),
    publish: true,
  }
  const scheduled = await request('/banner-form/banners', {
    token,
    method: 'POST',
    body: scheduledBody,
  })
  const scheduledId = scheduled.body?.banner?.id || ''
  check(
    'публікація з майбутньою датою створює «Запланований»',
    scheduled.status === 201 && scheduled.body?.banner?.status === 'scheduled',
    `${scheduled.status} / ${scheduled.body?.banner?.status}`
  )
  check(
    'запланований лежить у базі опублікованим — рішення власника збережено',
    findRow(scheduledId)?.status === 'published' && findRow(scheduledId)?.enabled === true
  )
  check(
    'але на сторінці його ще не видно',
    (await request(`/banner-form/live?pageId=home&pageType=home&path=/`)).body?.banners?.home_mid ===
      undefined
  )
  check(
    'журнал назвав це «Заплановано показ»',
    historyOf(scheduledId).some((line) => line.label === 'Заплановано показ'),
    JSON.stringify(historyOf(scheduledId).map((line) => line.label))
  )

  // ── 8. Строк, що минув, і прибирання ───────────────────────────────────
  const expiredNow = await request('/banner-form/banners', { token })
  const expiredListed = (expiredNow.body?.banners || []).find((row) => row.id === EXPIRED_ID)
  check(
    'банер із минулим строком у списку — «Строк минув»',
    expiredListed?.status === 'expired' && expiredListed?.statusLabel === 'Строк минув',
    `${expiredListed?.status} / ${expiredListed?.statusLabel}`
  )
  check('і його немає на сторінці', (await liveOf()) === null)

  const sweep1 = await request('/banner-form/sweep', { token, method: 'POST' })
  check(
    'строк, що минув, записано РІВНО ОДИН раз — автоматикою (частина 7.4) або прибиранням',
    // Since part 7.4 the expiry is written by the background tick, so by the
    // time the owner presses «прибрати» there may be nothing left to record.
    // What matters is the RESULT: one line in the journal, never two and never
    // none. The sweep stays as the repair path for a row the clock did not see.
    historyOf(EXPIRED_ID).filter((line) => line.action === 'expired').length === 1,
    `прибирання повернуло ${JSON.stringify(sweep1.body)} · журнал: ${JSON.stringify(historyOf(EXPIRED_ID).map((line) => line.action))}`
  )
  note(
    Array.isArray(sweep1.body?.expired) && sweep1.body.expired.includes(EXPIRED_ID)
      ? 'строк записало прибирання (автоматика його ще не бачила)'
      : 'строк уже записала автоматика — прибиранню нічого додавати'
  )
  const expiredHistory = historyOf(EXPIRED_ID)
  check(
    'у журналі рівно один рядок «Строк показу минув»',
    expiredHistory.filter((line) => line.action === 'expired').length === 1,
    JSON.stringify(expiredHistory.map((line) => line.label))
  )
  const sweep2 = await request('/banner-form/sweep', { token, method: 'POST' })
  check(
    'повторне прибирання не пише другого рядка',
    sweep2.body?.count === 0 && historyOf(EXPIRED_ID).length === expiredHistory.length,
    JSON.stringify(sweep2.body)
  )

  // ── 9. Брама публікації в живих маршрутах ──────────────────────────────
  //
  // Чернетка без картинки й без посилання — саме та, яку власник зберіг
  // «на потім». Публікація такої чернетки мусить відмовити НА СЕРВЕРІ (а не
  // лише в панелі) і назвати поля, яких не вистачає.
  const emptyDraft = await request('/banner-form/banners', {
    token,
    method: 'POST',
    body: { title: `${MARK} · без картинки`, ...PAGE, slotKey: SLOT, publish: false },
  })
  const emptyId = emptyDraft.body?.banner?.id || ''
  check(
    'чернетка без картинки зберігається',
    emptyDraft.status === 201 && Boolean(emptyId),
    `код ${emptyDraft.status} · ${JSON.stringify(emptyDraft.body?.errors || {})}`
  )
  const refusedPublish = await request(`/banner-form/banners/${emptyId}/actions/publish`, {
    token,
    method: 'POST',
  })
  check(
    'порожній чернетці публікація відмовлена з переліком полів',
    refusedPublish.status === 400 &&
      refusedPublish.body?.errors &&
      Object.keys(refusedPublish.body.errors).length > 0,
    `код ${refusedPublish.status} · ${JSON.stringify(refusedPublish.body?.errors || {})}`
  )
  check(
    'і стан у базі від цього не змінився',
    findRow(emptyId)?.status === 'draft' && findRow(emptyId)?.enabled === false
  )
  check(
    'відмова не дописала в журнал жодного рядка',
    historyOf(emptyId).length === 1 && historyOf(emptyId)[0].action === 'created'
  )

  const historyRoute = await request(`/banner-form/banners/${createdId}/history`, { token })
  check(
    'історія банера читається окремим маршрутом, найновіше зверху',
    historyRoute.status === 200 &&
      historyRoute.body?.history?.length === historyOf(createdId).length &&
      historyRoute.body.history[0].at >= historyRoute.body.history[1].at,
    `код ${historyRoute.status}, рядків ${historyRoute.body?.history?.length}`
  )

  // ── 10. Хто змінював ───────────────────────────────────────────────────
  check(
    'у кожному рядку журналу названо, хто й коли',
    historyOf(createdId).every(
      (line) => String(line.by || '') === 'admin' && Number.isFinite(Date.parse(line.at))
    ),
    JSON.stringify(historyOf(createdId).map((line) => `${line.by}@${line.at}`))
  )
} finally {
  server.kill()
  await sleep(150)
  writeFileSync(DB_PATH, BACKUP)
}

// ───────────────────────────────────────────────────────────────────────────
// F. Що лишилося в базі
// ───────────────────────────────────────────────────────────────────────────

section('F. Цілісність: база повернута, дублів немає')

const after = JSON.parse(readFileSync(DB_PATH, 'utf8'))
// `adBanners` і `bannerHistory` у базі власника й до перевірки були порожні —
// тому «байт у байт» тут означає: у базі рівно те, що було.
const untouched = Object.keys(db).filter((key) => key !== 'adBanners' && key !== 'bannerHistory')
const changedCollections = untouched.filter(
  (key) => JSON.stringify(after[key]) !== JSON.stringify(db[key])
)
check(
  'жодна інша колекція не змінилася',
  changedCollections.length === 0,
  changedCollections.join(', ')
)
const stillThere = seed.adBanners.filter((row) => !(after.adBanners || []).some((one) => one.id === row.id))
check('база повернута байт у байт — тестових банерів не лишилося', stillThere.length === seed.adBanners.length)
check(
  'історія теж прибрана',
  (after.bannerHistory || []).length === (db.bannerHistory || []).length
)

// ── Підсумок ───────────────────────────────────────────────────────────────

console.log('')
if (failures) {
  console.log(`✗ Провалено перевірок: ${failures}`)
  process.exit(1)
}
console.log('✓ Життєвий цикл банера працює: чернетка → публікація → показ → пауза → відновлення → зняття, строк і журнал — у базі.')
