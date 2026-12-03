// ── ЧЕРНЕТКА, СТАН І ПРИЧИНИ ВІДМОВИ — ПРИЙМАЛЬНА ПЕРЕВІРКА ────────────────
//
//   node scripts/banner-form-draft-check.mjs
//
// Завдання, частина 6 (другий крок): форма мусить У САМОМУ СПРАВЖНЬОМУ СЕНСІ
// зберігати чернетку, показувати стан банера, писати історію й називати
// конкретну причину, коли публікація неможлива. Перевірка доводить те, на що
// власник спирається, коли натискає «Зберегти чернетку»:
//
//   1. ЩО БЛОКУЄ ЧЕРНЕТКУ, А ЩО — ЛИШЕ ПУБЛІКАЦІЮ (bannerFormDraft.js →
//      publishChecklist). Валідатор вимагає назву, сторінку й місце навіть для
//      чернетки — і перелік перед публікацією мусить сказати саме це, а не
//      обіцяти порожню чернетку. Кожен пункт, якого бракує, несе речення
//      валідатора, а не власний здогад.
//
//   2. ЩО НАМАЛЬОВАНО (esbuild + react-dom/server, справжні компоненти):
//      перелік відмов друкує причини під своїми пунктами; смужка стану чернетки
//      пропонує лише публікацію й несе «Історія змін».
//
//   3. ЖИВИЙ СЕРВЕР (справжні маршрути панелі): чернетка з назвою, сторінкою й
//      місцем зберігається без картинки, посилання й дат і НЕ показується;
//      правки пишуть рядок історії з переліком змінених полів; публікація
//      неповного банера відмовляється з ПРИЧИНОЮ в кожному полі й не змінює
//      збережений рядок; повний банер публікується, історія зберігає автора й
//      час кожної дії; пауза прибирає його з показу.
//
// db.json копіюється перед запуском і повертається назад: тестових банерів у
// базі власника не лишається.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

// The owner's clock; the server below keeps UTC, exactly as in production.
process.env.TZ = 'Europe/Kyiv'

const PORT = process.env.CHECK_PORT || String(6600 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

/** The mark every row this check creates carries, so the restore can prove it. */
const MARK = 'Перевірка чернетки'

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
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const url = (file) => pathToFileURL(resolve(ROOT, file)).href

const DAY = 24 * 60 * 60 * 1000

const draftLib = await import(url('src/features/admin/bannerAds/bannerFormDraft.js'))
const {
  emptyDraft,
  problemsOf,
  publishChecklist,
  actionLabels,
  formModeOf,
  draftFromBanner,
  draftIsDirty,
  payloadOf,
} = draftLib
const { toInputMoment } = await import(url('src/lib/bannerSchedule.js'))

const db0 = JSON.parse(BACKUP)
const slots = (db0.adSlots || [])
  .filter((slot) => Number(slot.width) > 0 && Number(slot.height) > 0)
  .map((slot) => ({
    key: slot.key,
    id: slot.id || slot.key,
    name: slot.name || slot.key,
    pageType: slot.pageType,
    pageTypes: slot.pageTypes || [slot.pageType],
    positionLabel: slot.positionLabel || '',
    status: slot.status || 'active',
    deviceDesktop: slot.deviceDesktop !== false,
    deviceMobile: slot.deviceMobile !== false,
    sizeSet: true,
    size: { width: slot.width, height: slot.height },
  }))

const CATALOG_SLOT = slots.find((slot) => slot.key === 'catalog')
const HOME_SLOT = slots.find((slot) => slot.key === 'home_top')
if (!CATALOG_SLOT || !HOME_SLOT) {
  console.error('Немає рекламних місць у db.json — перевірка не може працювати.')
  process.exit(1)
}

/** A draft with only what the validator demands even from a draft. */
const minimal = () => ({
  ...emptyDraft(),
  title: MARK,
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  pageLabel: 'Каталог',
  parentCategoryLabel: '',
  slotKey: CATALOG_SLOT.key,
})

// ═══ 1. Що блокує чернетку, а що — лише публікацію ════════════════════════
console.log('\n1. Чернетка й публікація: два різні пороги')

const emptyCheck = problemsOf(emptyDraft(), { slots })
check(
  'порожню форму не зберегти навіть чернеткою — і сказано чому',
  !emptyCheck.ok && Boolean(emptyCheck.errors.title && emptyCheck.errors.pageId),
  JSON.stringify(emptyCheck.errors)
)

const mini = problemsOf(minimal(), { slots })
check('назва, сторінка й місце — чернетку збереже', mini.ok, JSON.stringify(mini.errors))

const miniPublish = problemsOf(minimal(), { slots, publish: true })
check(
  'а публікацію — ні, і причини названі по полях',
  !miniPublish.ok && Boolean(miniPublish.errors.imageUrl) && Boolean(miniPublish.errors.href),
  JSON.stringify(miniPublish.errors)
)
check(
  'відмова про картинку каже, що для публікації потрібне зображення',
  /публікації потрібне зображення/i.test(miniPublish.errors.imageUrl || ''),
  miniPublish.errors.imageUrl
)
check(
  'відмова про посилання каже, куди перейде відвідувач',
  /куди перейде відвідувач/i.test(miniPublish.errors.href || ''),
  miniPublish.errors.href
)

const checklist = publishChecklist(minimal(), { slots })
const byId = Object.fromEntries(checklist.rows.map((row) => [row.id, row]))
check('перелік має вісім пунктів', checklist.rows.length === 8, `${checklist.rows.length}`)
check('назва виконана', byId.title?.ok === true)
check('картинки бракує', byId.image?.ok === false)
check('і це НЕ блокує чернетку', byId.image?.blocksDraft === false, String(byId.image?.blocksDraft))
check('сторінка блокує чернетку, коли її немає', publishChecklist(emptyDraft(), { slots }).rows.find((row) => row.id === 'page')?.blocksDraft === true)
check(
  'чернетка з мінімумом готова до збереження',
  checklist.draftReady === true,
  JSON.stringify({ draftReady: checklist.draftReady, missing: checklist.draftMissing })
)
check('а до публікації — ні', checklist.ready === false)
check(
  'підсумок називає саме те, чого бракує для публікації',
  /бракує/i.test(checklist.summary) && /зображення/i.test(checklist.summary),
  checklist.summary
)
check(
  'і окремо — що чернетку зберегти можна',
  /чернетку/i.test(checklist.draftSummary || ''),
  checklist.draftSummary
)

const full = {
  ...minimal(),
  imageUrl: '/uploads/test-banner.png',
  imageWidth: 1240,
  imageHeight: 155,
  href: '/catalog',
  // The money is one of the eight facts a publication stands on (see
  // src/lib/bannerPublishGate.js): a banner with no amount settled by the price
  // list and none named by the owner would run for free, so the checklist names
  // it. The fixture stands for the form that has already quoted a tariff.
  price: '900',
  startsAt: toInputMoment(Date.now() - 60 * 60 * 1000),
  endsAt: toInputMoment(Date.now() + 7 * DAY),
}
const fullCheck = problemsOf(full, { slots, publish: true })
check('повний банер публікується без зауважень', fullCheck.ok, JSON.stringify(fullCheck.errors))
const fullChecklist = publishChecklist(full, { slots })
check('і перелік каже «готовий»', fullChecklist.ready === true && fullChecklist.summary.includes('на місці'), fullChecklist.summary)

check('нова форма — «створити»', formModeOf(null) === 'create')
check('кнопки нової форми', actionLabels('create').publish === 'Опублікувати')
check('кнопки чернетки — «опублікувати»', actionLabels('draft').publish === 'Опублікувати')
check('банер на сайті — «оновити на сайті»', actionLabels('published').publish === 'Оновити на сайті')
check('на паузі — «відновити на сайті»', actionLabels('paused').publish === 'Відновити на сайті')

// A period that ran out changes the ADVICE, not just the pill: «Оновити на
// сайті» would be a button the server refuses, so the form must offer «знову».
check(
  'прострочений банер — «опублікувати знову»',
  formModeOf({ status: 'published', startsAt: '', endsAt: new Date(Date.now() - DAY).toISOString() }) === 'expired' &&
    actionLabels('expired').publish === 'Опублікувати знову'
)

// The moment travels as an instant: the owner types 10:00 on the Kyiv clock,
// the server keeps UTC. Sent raw, the two disagree by the offset.
const zoned = payloadOf({ ...full, startsAt: toInputMoment(Date.now() + 3 * DAY), endsAt: '' })
check(
  'форма надсилає момент із зоною, а не голий настінний час',
  /(Z|[+-]\d\d:\d\d)$/.test(String(zoned.startsAt || '')),
  zoned.startsAt
)

// «Є незбережені зміни» — the fact behind the mark in the head of the form.
const storedRow = {
  id: 'x2',
  title: MARK,
  status: 'draft',
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  pageLabel: 'Каталог',
  slotKey: CATALOG_SLOT.key,
  imageUrl: '/uploads/test-banner.png',
  href: '',
  startsAt: '',
  endsAt: '',
}
check('щойно прочитана форма не вважається зміненою', draftIsDirty(draftFromBanner(storedRow), storedRow) === false)
check(
  'а надрукована назва — вважається',
  draftIsDirty({ ...draftFromBanner(storedRow), title: 'Інша назва' }, storedRow) === true
)
check('нова форма з одним полем — уже змінена', draftIsDirty({ ...emptyDraft(), title: MARK }, null) === true)

// ═══ 2. Що намальовано ════════════════════════════════════════════════════
console.log('\n2. Що намальовано')

const bundleDir = mkdtempSync(join(tmpdir(), 'banner-draft-'))
const entry = join(bundleDir, 'entry.jsx')
writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import BannerPublishGate from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerPublishGate.jsx'))}
import BannerStateBar from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerStateBar.jsx'))}
import BannerFormPanel from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerFormPanel.jsx'))}

const wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element))

export const gate = (props) => wrap(React.createElement(BannerPublishGate, props))
export const bar = (props) => wrap(React.createElement(BannerStateBar, props))
export const panel = (props) => wrap(React.createElement(BannerFormPanel, props))
`
)
const bundleFile = resolve(ROOT, 'tmp/.banner-draft-bundle.mjs')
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
const ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)
console.error = realError

const gateHtml = ui.gate({ checklist, saving: false })
const has = (html, needle) => html.includes(needle)
check('перелік названо своїм заголовком', has(gateHtml, 'Банер ще не готовий до публікації'))
check(
  'причина про картинку надрукована',
  /публікації потрібне зображення/i.test(gateHtml),
  'причини немає'
)
check('причина про посилання надрукована', has(gateHtml, 'куди перейде відвідувач'))
check('виконані пункти показані значенням', has(gateHtml, MARK))
check('сказано, що чернетку зберегти можна', /[Чч]ернетку/.test(gateHtml))

const readyHtml = ui.gate({ checklist: fullChecklist, saving: false })
check('готовий банер каже це одним рядком', has(readyHtml, 'Банер готовий до публікації'))
check('і пропонує розгорнути пункти', has(readyHtml, 'Показати пункти'))

const draftRow = {
  id: 'x1',
  status: 'draft',
  title: MARK,
  startsAt: '',
  endsAt: '',
}
const barHtml = ui.bar({ banner: draftRow, now: Date.now(), onMove: () => {}, onHistory: () => {} })
check('смужка чернетки називає стан', has(barHtml, 'Чернетка'), '')
check('і пропонує публікацію', has(barHtml, 'Опублікувати'))
check('і не пропонує паузу', !has(barHtml, 'Призупинити'))
check('історія доступна зі смужки', has(barHtml, 'Історія змін'))

// ── The form itself, as the owner meets it ────────────────────────────────
//
// A brand-new form: two buttons with two different promises, and a bar that
// says WHICH of the two will work — the honest sentence the old strip could not
// give, because it promised a draft for a blank page it would have refused.
const panelHtml = ui.panel({})
check('нова форма зветься «Новий банер»', has(panelHtml, 'Новий банер'))
check('і має обидві кнопки', has(panelHtml, 'Зберегти чернетку') && has(panelHtml, 'Опублікувати'))
check(
  'смуга внизу каже, що навіть чернетка не збережеться без назви',
  /Не збережеться, доки немає: [^<]*назви/.test(panelHtml),
  (panelHtml.match(/Не збережеться[^<]*/) || ['—'])[0]
)
check(
  'порожня нова форма не прикрашена позначкою «Збережено»',
  !has(panelHtml, '>Збережено<') && !has(panelHtml, 'Є незбережені зміни')
)
check('перелік перед публікацією стоїть у формі', has(panelHtml, 'Перед публікацією'))
check(
  'і в ньому є група «не збережеться навіть як чернетка»',
  has(panelHtml, 'Не збережеться навіть як чернетка')
)

// ═══ 3. Живий сервер ══════════════════════════════════════════════════════
console.log('\n3. Живий сервер: справжнє збереження, справжня історія')

const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1', TZ: 'UTC' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let ready = false
let serverErrors = ''
server.stdout.on('data', (chunk) => {
  if (chunk.toString().includes(`server on ${PORT}`)) ready = true
})
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

const stop = async () => {
  server.kill('SIGTERM')
  await sleep(120)
  writeFileSync(DB_PATH, BACKUP)
}

for (let i = 0; i < 120 && !ready; i) {
  if (server.exitCode != null) break
  await sleep(250)
  if (!ready) i += 1
}
if (!ready) {
  console.log(`  ✗ сервер не піднявся ${serverErrors.slice(0, 400)}`)
  await stop()
  process.exit(1)
}

const api = async (path, options = {}) => {
  const response = await fetch(`${BASE}${path}`, options)
  const body = await response.json().catch(() => null)
  return { status: response.status, body }
}

let token = ''
{
  // The panel's own door: a challenge, then the password. Without the captcha
  // the login is refused, exactly as it is for anybody who opens /admin.
  const challenge = await api('/api/captcha')
  const login = await api('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      password: CONFIG.password,
      captchaId: challenge.body?.id,
      captchaAnswer: '1',
    }),
  })
  token = String(login.body?.token || '')
}
check('адмінський токен отримано', Boolean(token), '')

const auth = () => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' })

const created = await api('/api/banner-form/banners', {
  method: 'POST',
  headers: auth(),
  body: JSON.stringify({
    title: MARK,
    pageId: 'catalog',
    pageType: 'catalog',
    pagePath: '/catalog',
    pageLabel: 'Каталог',
    slotKey: CATALOG_SLOT.key,
    publish: false,
  }),
})
const draftRowLive = created.body?.banner || null
check('чернетку без картинки, посилання й дат створено (201)', created.status === 201, `${created.status}`)
check('вона справді «чернетка»', draftRowLive?.status === 'draft', draftRowLive?.status)
check('у чернетки вже є номер', Boolean(draftRowLive?.id))
const draftId = String(draftRowLive?.id || '')

const history1 = await api(`/api/banner-form/banners/${draftId}/history`, { headers: auth() })
const entries1 = history1.body?.history || []
check('історія має створення', entries1.some((entry) => entry.action === 'created'))
check(
  'і каже, що це чернетка',
  /чернетку/i.test(entries1.find((entry) => entry.action === 'created')?.note || ''),
  entries1.find((entry) => entry.action === 'created')?.note
)
check('автор дії записаний', Boolean(entries1[0]?.by))

const listed = await api('/api/banner-form/banners', { headers: auth() })
const listedRow = (listed.body?.banners || []).find((row) => row.id === draftId)
check('чернетка у списку зі своїм станом', listedRow?.status === 'draft', listedRow?.status)
check('і з полем історії', Number(listedRow?.historyCount) >= 1, String(listedRow?.historyCount))

const liveDraft = await api(`/api/banner-form/live?pageId=catalog&pageType=catalog&path=/catalog`)
check(
  'чернетка НЕ показується на сторінці',
  !(liveDraft.body?.entries || []).some((entry) => String(entry.banner?.id) === draftId)
)

const refused = await api(`/api/banner-form/banners/${draftId}/actions/publish`, {
  method: 'POST',
  headers: auth(),
  body: '{}',
})
check('публікація неповного банера відмовлена (400)', refused.status === 400, `${refused.status}`)
check(
  'відмова називає поля',
  Boolean(refused.body?.errors?.imageUrl) && Boolean(refused.body?.errors?.href),
  JSON.stringify(refused.body?.errors)
)
check(
  'текст відмови перелічує причини словами',
  /бракує/i.test(refused.body?.error || '') && /зображення/i.test(refused.body?.error || ''),
  refused.body?.error
)

const afterRefusal = await api('/api/banner-form/banners', { headers: auth() })
const stillDraft = (afterRefusal.body?.banners || []).find((row) => row.id === draftId)
check('невдала публікація не змінила банер', stillDraft?.status === 'draft', stillDraft?.status)

const patched = await api(`/api/banner-form/banners/${draftId}`, {
  method: 'PATCH',
  headers: auth(),
  body: JSON.stringify({
    // A picture that is really in public/uploads: the gate asks the disk whether
    // the file is still there (task 1), so a made-up address would be refused —
    // correctly — as «файл не знайдено на сервері».
    imageUrl: '/uploads/1796064800464-103d0e8b.png',
    imageWidth: 1240,
    imageHeight: 155,
    href: '/catalog',
    // Instants, not wall clocks: the FORM sends normalized moments
    // (payloadOf → normalizeMomentInput), and this check stands in for it. A raw
    // «datetime-local» string would be read in the SERVER's zone, not the owner's.
    startsAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    endsAt: new Date(Date.now() + 7 * DAY).toISOString(),
  }),
})
check('правки збережено (200)', patched.status === 200, `${patched.status}`)
check('банер лишився чернеткою', patched.body?.banner?.status === 'draft', patched.body?.banner?.status)

const history2 = await api(`/api/banner-form/banners/${draftId}/history`, { headers: auth() })
const entries2 = history2.body?.history || []
const updatedEntry = entries2.find((entry) => entry.action === 'updated')
check('історія має рядок правок', Boolean(updatedEntry))
check(
  'рядок правок перелічує змінені поля',
  (updatedEntry?.changes || []).length > 0,
  JSON.stringify((updatedEntry?.changes || []).map((change) => change.field))
)
check(
  'поля названі словами, а не ключами',
  (updatedEntry?.changes || []).every((change) => change.label && change.label !== change.field),
  JSON.stringify((updatedEntry?.changes || []).map((change) => change.label))
)

const published = await api(`/api/banner-form/banners/${draftId}/actions/publish`, {
  method: 'POST',
  headers: auth(),
  body: '{}',
})
check('повний банер опубліковано', published.status === 200, `${published.status}`)
check('і він «активний»', published.body?.banner?.status === 'active', published.body?.banner?.status)

const liveNow = await api(`/api/banner-form/live?pageId=catalog&pageType=catalog&path=/catalog`)
const drawn = (liveNow.body?.entries || []).find((entry) => String(entry.banner?.id) === draftId)
check('банер з’явився на своїй сторінці', Boolean(drawn))
check('у своєму місці', drawn?.slotKey === CATALOG_SLOT.key, drawn?.slotKey)

const paused = await api(`/api/banner-form/banners/${draftId}/actions/pause`, {
  method: 'POST',
  headers: auth(),
  body: '{}',
})
check('пауза прийнята', paused.status === 200, `${paused.status}`)
const livePaused = await api(`/api/banner-form/live?pageId=catalog&pageType=catalog&path=/catalog`)
check(
  'на паузі банер зникає зі сторінки',
  !(livePaused.body?.entries || []).some((entry) => String(entry.banner?.id) === draftId)
)

const history3 = await api(`/api/banner-form/banners/${draftId}/history`, { headers: auth() })
const actions = (history3.body?.history || []).map((entry) => entry.action)
check(
  'історія зберегла весь шлях: створення → правки → публікація → пауза',
  ['created', 'updated', 'publish', 'pause'].every((action) => actions.includes(action)),
  JSON.stringify(actions)
)
check(
  'кожен рядок історії має час',
  (history3.body?.history || []).every((entry) => Boolean(entry.at))
)
check(
  'нове попереду',
  (history3.body?.history || [])[0]?.action === 'pause',
  (history3.body?.history || [])[0]?.action
)

console.log('\n4. Прибирання')
await stop()
await sleep(200)

const after = JSON.parse(readFileSync(DB_PATH, 'utf8'))
check(
  'у базі не лишилося тестових банерів',
  !(after.adBanners || []).some((row) => String(row.title || '').includes(MARK))
)
check('файл бази повернуто байт у байт', readFileSync(DB_PATH, 'utf8') === BACKUP)

console.log(
  failures ? `\n✗ Провалено перевірок: ${failures}` : '\n✓ Чернетка, стан, причини відмови та історія — усе на місці.'
)
process.exit(failures ? 1 : 0)
