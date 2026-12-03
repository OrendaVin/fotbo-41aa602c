// ── THE PUBLISH GATE — ACCEPTANCE CHECK ────────────────────────────────────
//
//   node scripts/banner-publish-gate-check.mjs
//
// A banner reaches the site through three doors: «Опублікувати» in the form, the
// same label on the card's state strip, and the row's button in «Усі банери».
// This check proves that all three are guarded by ONE gate, that the gate names
// every missing fact in the field it belongs to, and that the card prints those
// facts as a checklist the owner can act on:
//
//   1. THE GATE ITSELF (pure — bannerAds/bannerFormDraft.js → publishChecklist,
//      over the validator in src/lib/bannerSchedule.js)
//      an empty banner names exactly the five facts it lacks; filling them one
//      by one clears exactly one blocker each; a complete banner is ready; a
//      place from another page, a place with no size of its own and a mistyped
//      link are refused where they belong; a DRAFT may be saved without any of
//      them; and the money informs but never blocks.
//
//   2. WHAT IS RENDERED (esbuild + react-dom/server, the real component)
//      not ready → the strip says «не готовий», prints one row per fact with a
//      cross and the validator's own sentence; ready → one quiet line, «7 з 7»,
//      no rows until «Показати пункти» is pressed.
//
//   3. THE SAME GATE ON THE SERVER (the real server, on a spare port)
//      a draft saved without a link cannot be published — the refusal carries
//      `errors.href`, which the card prints under its own field; a draft with
//      no picture is refused in `errors.imageUrl`; then the gaps are filled and
//      the banner publishes, appears in its place on its page, pauses, resumes,
//      is taken down, runs out by itself — and every move is a line in the
//      banner's history.
//
//   4. NOTHING ELSE MOVED: places, categories, prices, orders, receipts and the
//      tariff plans are byte-identical, and db.json is put back exactly as it
//      was, so the owner's base keeps not a single test row.
//
// The server runs with TZ=UTC while this check keeps Europe/Kyiv: the panel
// resolves the moment the owner typed, exactly as it does in life.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

// The owner's own clock, while the server below keeps UTC.
process.env.TZ = 'Europe/Kyiv'

const PORT = process.env.CHECK_PORT || String(6500 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

/** The mark every row this check creates carries, so the restore can prove it. */
const MARK = 'Перевірка шлюзу публікації'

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

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

const db = JSON.parse(BACKUP)
const { bannerFormOptions } = await import(url('server-banner-form.js'))
const options = bannerFormOptions(db)
const slots = options.slots
const settings = options.settings
const terms = options.pricing?.terms || []

const draftLib = await import(url('src/features/admin/bannerAds/bannerFormDraft.js'))
const { emptyDraft, publishChecklist, draftFromBanner } = draftLib
const { validateBannerDraft, toInputMoment } = await import(url('src/lib/bannerSchedule.js'))

const NOW = Date.now()

/**
 * A banner that has everything: the catalog strip, a picture, a link, a week of
 * show. `over` changes one fact at a time — the gate is asked about the change,
 * never about a fixture nobody would type.
 */
const complete = (over = {}) => ({
  ...emptyDraft(),
  title: MARK,
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  pageLabel: 'Каталог',
  parentCategoryLabel: '',
  slotKey: 'catalog',
  imageUrl: '/uploads/1796080738704-278761fb.png',
  imageWidth: 1240,
  imageHeight: 155,
  href: '/catalog?category=boxes',
  startsAt: toInputMoment(NOW - HOUR),
  endsAt: toInputMoment(NOW + 7 * DAY),
  ...over,
})

const gateOf = (draft, extra = {}) =>
  publishChecklist(draft, {
    slots,
    settings,
    now: NOW,
    banners: [],
    selfId: '',
    terms,
    ...extra,
  })

const rowOf = (gate, id) => gate.rows.find((row) => row.id === id) || null
const blockerIds = (gate) => gate.blockers.map((row) => row.id)

// ── 1. The gate itself ─────────────────────────────────────────────────────
console.log('\n1. Шлюз: кожна відсутня умова названа у своєму полі')

const empty = gateOf(emptyDraft())
check(
  'порожній банер не готовий до публікації',
  empty.ready === false && empty.blockers.length > 0,
  `${empty.blockers.length}`
)
check(
  'названо саме вісім обов’язкових умов — і жодної вигаданої',
  empty.required === 8,
  String(empty.required)
)
check(
  'порожній банер бракує назви, сторінки, місця, файла, посилання й вартості',
  blockerIds(empty).join(',') === 'title,page,place,image,link,price',
  blockerIds(empty).join(',')
)
// The money now BLOCKS: a banner that would run for free is a decision nobody
// made, so a strip with no amount — from the price list or typed by hand — is
// not fit to be shown.
check(
  'рядок «вартість» обов’язковий і блокує, коли суми немає ніде',
  rowOf(empty, 'price')?.required === true && blockerIds(empty).includes('price')
)
check(
  'і сказано, де суму взяти',
  /прайса/i.test(rowOf(empty, 'price')?.message || '') && /індивідуальну суму/i.test(rowOf(empty, 'price')?.message || ''),
  rowOf(empty, 'price')?.message
)
check(
  'підсумок перелічує саме те, чого бракує',
  /бракує/i.test(empty.summary) && /назв/i.test(empty.summary) && /посиланн/i.test(empty.summary),
  empty.summary
)

const filled = gateOf(complete())
check(
  'заповнений банер готовий — 8 з 8',
  filled.ready === true && filled.done === 8 && filled.blockers.length === 0,
  `${filled.done} з ${filled.required}`
)
check(
  'підсумок готового банера це підтверджує',
  /усе, що потрібно/i.test(filled.summary),
  filled.summary
)

// One fact removed at a time: the gate must point at that field and at no other.
const single = (over, expected = []) => {
  const gate = gateOf(complete(over))
  const ids = blockerIds(gate)
  return check(
    `без ${expected.join(' і ')} — підсвічено саме це`,
    ids.join(',') === expected.join(','),
    ids.join(',') || 'нічого'
  )
}
single({ title: '' }, ['title'])
// Without a page the chosen place cannot be checked against it, so the gate
// names the PAGE alone: fixing the page is what fixes the both.
single({ pageId: '', pageType: '', pagePath: '' }, ['page'])
single({ slotKey: '' }, ['place'])
single({ imageUrl: '' }, ['image'])
single({ href: '' }, ['link'])

check(
  'без посилання публікація неможлива — причина названа словами',
  /посилання/i.test(rowOf(gateOf(complete({ href: '' })), 'link')?.message || ''),
  rowOf(gateOf(complete({ href: '' })), 'link')?.message
)
check(
  'а ЧЕРНЕТКУ без посилання зберегти можна',
  validateBannerDraft(
    { ...complete({ href: '' }), imageUrl: '' },
    { slots, now: NOW, publish: false, settings }
  ).ok === true
)
check(
  'криве посилання відхиляється і в чернетці',
  Boolean(
    validateBannerDraft({ ...complete({ href: 'ht tp://example.com' }) }, {
      slots,
      now: NOW,
      publish: false,
      settings,
    }).errors.href
  )
)

// A place of ANOTHER page: the gate refuses it in the place field.
const foreignPlace = gateOf(complete({ slotKey: 'home_top' }))
check(
  'місце з іншої сторінки відхиляється у полі «рекламне місце»',
  Boolean(rowOf(foreignPlace, 'place')?.message) && foreignPlace.ready === false,
  rowOf(foreignPlace, 'place')?.message
)

// A banner bought for a whole KIND of page has no single address — the row must
// say so in words instead of «не обрана» beside a tick.
const familyGate = gateOf(
  complete({ pageId: 'type:catalog', pageType: 'catalog', pagePath: '', pageLabel: '', parentCategoryLabel: '' })
)
check(
  'банер на весь тип сторінок названо словами',
  /Усі сторінки типу/.test(rowOf(familyGate, 'page')?.value || ''),
  rowOf(familyGate, 'page')?.value
)
check('і він готовий до публікації', familyGate.ready === true, blockerIds(familyGate).join(','))

// A place switched off by the owner is a NOTE, not a refusal: the banner waits
// for the place to come back instead of being un-sellable.
const offPlace = slots.map((slot) => (slot.key === 'catalog' ? { ...slot, status: 'disabled' } : slot))
const offGate = publishChecklist(complete(), { slots: offPlace, settings, now: NOW, terms })
check(
  'вимкнене місце — попередження, а не відмова',
  offGate.ready === true && Boolean(rowOf(offGate, 'place')?.hint),
  rowOf(offGate, 'place')?.hint || 'підказки немає'
)

// A place registered by its layout alone — its room is known, but nobody ever
// set the size of the creative that stands there. Publishing must stop, and the
// sentence must say where the number lives (the card has no size input).
const unsized = slots.map((slot) => (slot.key === 'catalog' ? { ...slot, sizeSet: false } : slot))
const unsizedGate = publishChecklist(complete(), { slots: unsized, settings, now: NOW, terms })
check(
  'місце без власного розміру — публікація зупиняється',
  Boolean(rowOf(unsizedGate, 'size')?.message) && unsizedGate.ready === false,
  rowOf(unsizedGate, 'size')?.message
)
check(
  'і сказано, де саме задається розмір',
  /Місця розміщення/i.test(rowOf(unsizedGate, 'size')?.message || ''),
  rowOf(unsizedGate, 'size')?.message
)

// The period and the money.
const overdue = gateOf(complete({ endsAt: toInputMoment(NOW - 2 * HOUR), startsAt: toInputMoment(NOW - DAY) }))
check(
  'строк, що вже минув, не дає опублікувати',
  Boolean(rowOf(overdue, 'period')?.message) && overdue.ready === false,
  rowOf(overdue, 'period')?.message
)
const indefinite = gateOf(complete({ startsAt: '', endsAt: '' }))
check(
  '«без обмеження строку» без суми блокує лише вартість — і тільки вона',
  indefinite.ready === false && blockerIds(indefinite).join(',') === 'price',
  blockerIds(indefinite).join(',')
)
check(
  'вартість без строку названа «не визначена»',
  rowOf(indefinite, 'price')?.value === 'не визначена',
  rowOf(indefinite, 'price')?.value
)
const indefinitePriced = gateOf(complete({ startsAt: '', endsAt: '', price: '1500' }))
check(
  'а з індивідуальною сумою безстроковий банер публікується',
  indefinitePriced.ready === true,
  blockerIds(indefinitePriced).join(',')
)
check(
  'вартість за прайсом показана в переліку',
  Number.isFinite(Number(String(rowOf(filled, 'price')?.value || '').replace(/[^\d]/g, ''))) &&
    /₴/.test(rowOf(filled, 'price')?.value || ''),
  rowOf(filled, 'price')?.value
)
check(
  'а індивідуальна сума перемагає прайс',
  rowOf(gateOf(complete({ price: '500' })), 'price')?.value?.startsWith('500'),
  rowOf(gateOf(complete({ price: '500' })), 'price')?.value
)

// The card's checklist and the server's refusal are the SAME gate: the errors
// the validator produces are exactly the rows the strip marks with a cross.
const validatorErrors = validateBannerDraft(
  { ...complete({ title: '', href: '' }) },
  { slots, now: NOW, publish: true, settings, siblings: [] }
).errors
const gateRows = gateOf(complete({ title: '', href: '' })).blockers.flatMap((row) => row.fields)
check(
  'позначки шлюзу й помилки валідатора — це ті самі поля',
  Object.keys(validatorErrors).sort().join(',') === 'href,title' &&
    gateRows.sort().join(',') === 'href,title',
  `${Object.keys(validatorErrors).join(',')} / ${gateRows.join(',')}`
)

// ── 1б. «Готовий до публікації» — стан, який шлюз має право записати ───────
//
// The gate's verdict is written into the row as a state of its own, and that
// state must never be the site's: passing every check is not publishing. The
// public pages stay exactly as they were — a ready banner is not drawn.
console.log('\n1б. Стан «Готовий до публікації»')

const {
  BANNER_STATUS,
  BANNER_STATUS_LIST,
  bannerActionPatch,
  bannerAvailableActions,
  bannerStatus,
  bannerStatusLabel,
  isBannerLive,
} = await import(url('src/lib/bannerSchedule.js'))

const readyRow = {
  id: 'gate-ready-row',
  title: 'Готовий банер',
  status: BANNER_STATUS.READY,
  enabled: false,
  imageUrl: '/uploads/1796080738704-278761fb.png',
  startsAt: new Date(NOW - HOUR).toISOString(),
  endsAt: new Date(NOW + 7 * DAY).toISOString(),
}

check(
  'стан має власне слово',
  bannerStatusLabel(BANNER_STATUS.READY) === 'Готовий до публікації',
  bannerStatusLabel(BANNER_STATUS.READY)
)
check(
  'він є у списку станів — фільтр і лічильники його бачать',
  BANNER_STATUS_LIST.some((status) => status.id === BANNER_STATUS.READY)
)
check('банер у цьому стані читається як «ready»', bannerStatus(readyRow, NOW) === BANNER_STATUS.READY)
check(
  'але на сайті його НЕМА — пройдена перевірка це не показ',
  isBannerLive(readyRow, NOW) === false
)
check(
  'єдиний рух із цього стану — «Опублікувати»',
  bannerAvailableActions(readyRow, NOW).join(',') === 'publish',
  bannerAvailableActions(readyRow, NOW).join(',')
)
const preparedPatch = bannerActionPatch({ id: 'x', title: 'Чернетка', status: 'draft' }, 'prepare', { now: NOW })
check(
  'перехід у «готовий» не вмикає показ у спадковому перемикачі',
  preparedPatch.patch?.status === BANNER_STATUS.READY && preparedPatch.patch?.enabled === false,
  JSON.stringify(preparedPatch.patch || preparedPatch)
)
check('і записує, коли саме банер перевірено', Boolean(preparedPatch.patch?.preparedAt))
check(
  'чернетка пропонує спершу перевірку, потім публікацію',
  bannerAvailableActions({ status: 'draft' }, NOW).join(',') === 'prepare,publish',
  bannerAvailableActions({ status: 'draft' }, NOW).join(',')
)

// ── 2. What is rendered ────────────────────────────────────────────────────
console.log('\n2. Що намальовано')

const bundleDir = mkdtempSync(join(tmpdir(), 'publish-gate-'))
const entry = join(bundleDir, 'entry.jsx')
writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import BannerPublishGate from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerPublishGate.jsx'))}

export const strip = (props) => renderToStaticMarkup(React.createElement(BannerPublishGate, props))
`
)
const bundleFile = resolve(ROOT, 'tmp/.banner-publish-gate-bundle.mjs')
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
const ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)

const notReadyHtml = ui.strip({ checklist: gateOf(emptyDraft()) })
const has = (html, needle) => html.includes(needle)
check('є смуга «Перед публікацією»', has(notReadyHtml, 'Перед публікацією'))
check('і вона каже, що банер не готовий', has(notReadyHtml, 'Банер ще не готовий до публікації'))
check(
  'у ній видно, скільки умов виконано',
  has(notReadyHtml, 'з 8'),
  (notReadyHtml.match(/\d+ з \d+/) || ['—'])[0]
)
check(
  'кожна умова — окремий рядок із хрестиком',
  (notReadyHtml.match(/bg-danger\/60/g) || []).length === gateOf(emptyDraft()).blockers.length,
  `${(notReadyHtml.match(/bg-danger\/60/g) || []).length}`
)
check(
  'поруч із хрестиком — причина від валідатора',
  has(notReadyHtml, 'Назва банера обов’язкова'),
  'причини немає'
)
// The two buttons ask for different things, and the strip must say so: an empty
// banner cannot even be stored, a banner missing only its picture can.
check('порожню чернетку зберегти не можна — і це сказано', has(notReadyHtml, 'Чернетку не зберегти'))
const draftableHtml = ui.strip({ checklist: gateOf(complete({ imageUrl: '' })) })
check(
  'а банер, якому бракує лише картинки, збережеться чернеткою — і це теж сказано',
  has(draftableHtml, 'Чернетку вже можна зберегти'),
  'підказки про чернетку немає'
)
check(
  'і такий банер усе одно не готовий до публікації',
  has(draftableHtml, 'Банер ще не готовий до публікації')
)

const readyHtml = ui.strip({ checklist: filled })
check('готовий банер — один спокійний рядок', has(readyHtml, 'Банер готовий до публікації'))
check('із цифрою «8 з 8»', has(readyHtml, '8 з 8'))
check(
  'у згорнутому вигляді пунктів не друкують',
  !has(readyHtml, 'Рекламне місце') && has(readyHtml, 'Показати пункти')
)

// ── 3. The same gate on the server ─────────────────────────────────────────
console.log('\n3. Той самий шлюз на живому сервері')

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

const snapshot = (source) =>
  JSON.stringify({
    adSlots: source.adSlots,
    categories: source.categories,
    promotionPricing: source.promotionPricing,
    bannerOrders: source.bannerOrders,
    productBanners: source.productBanners,
    orderReceipts: source.orderReceipts,
    tariffPlans: source.tariffPlans,
  })
const before = snapshot(db)
// The history the owner's base already holds. A check runs on the REAL db.json,
// so the only honest promise about the log is «this run added no line that
// belongs to another banner» — an empty log is not ours to assume.
const historyBefore = (db.bannerHistory || []).map((line) => line.id).sort().join(',')

try {
  for (let i = 0; i < 160 && !ready; i += 1) await sleep(100)
  check('сервер піднявся', ready, serverErrors.slice(0, 300))

  if (ready) {
    const request = async (path, { token, method = 'GET', body } = {}) => {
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

    const captcha = await request('/captcha')
    const login = await request('/admin/login', {
      method: 'POST',
      body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
    })
    const token = login.body?.token || ''
    check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

    const live = async () => {
      const answer = await request('/banner-form/live?pageId=catalog&pageType=catalog&path=%2Fcatalog')
      if (!answer.body || answer.body.error) {
        console.log(`      (live ${answer.status}: ${JSON.stringify(answer.body).slice(0, 240)})`)
      }
      return answer
    }

    const wall = Date.now()
    // ── A place that is FREE right now ────────────────────────────────────
    //
    // A place draws one banner. This check runs against the OWNER's base, where
    // a paid banner may already stand in «каталог — над товарами» — publishing
    // beside it is legal but QUEUES, and the banner is then never drawn. So the
    // check picks the first free place on the catalogue page and asserts on
    // THAT one: what it proves is the gate and the drawing, not «the site was
    // empty when the check ran».
    const liveBefore = await live()
    const freeSlot =
      ['catalog', 'catalog_grid', 'catalog_bottom'].find((key) => !liveBefore.body?.banners?.[key]) || 'catalog'
    const drawnOf = (body, wanted) =>
      Object.values(body?.banners || {}).some((one) => String(one?.id || '') === String(wanted))
    // A stored draft as the form would leave it if the owner stopped at the
    // picture: everything but the link and the period.
    const draftBody = {
      title: MARK,
      pageId: 'catalog',
      pageType: 'catalog',
      pagePath: '/catalog',
      pageLabel: 'Каталог',
      parentCategoryLabel: '',
      slotKey: freeSlot,
      imageUrl: '/uploads/1796080738704-278761fb.png',
      imageWidth: 1240,
      imageHeight: 155,
      href: '',
      price: 0,
      startsAt: '',
      endsAt: '',
      note: 'Перевірка: чернетка без посилання',
      publish: false,
    }

    const created = await request('/banner-form/banners', { token, method: 'POST', body: draftBody })
    const id = created.body?.banner?.id || ''
    check('чернетку без посилання збережено', created.status === 201 && Boolean(id), `код ${created.status}`)
    check('вона «Чернетка»', created.body?.banner?.status === 'draft', String(created.body?.banner?.status))
    check('і на сайті її немає', !drawnOf((await live()).body, id))

    // ── The gate holds the same rule behind the OTHER door ────────────────
    const refused = await request(`/banner-form/banners/${id}/actions/publish`, { token, method: 'POST' })
    check(
      'публікація чернетки без посилання відхилена',
      refused.status === 400 && Boolean(refused.body?.errors?.href),
      `${refused.status} ${JSON.stringify(refused.body?.errors || {}).slice(0, 140)}`
    )
    check(
      'і причина названа словами про посилання',
      /посилання/i.test(refused.body?.errors?.href || ''),
      refused.body?.errors?.href || ''
    )
    check('банер після відмови лишився чернеткою', !drawnOf((await live()).body, id))

    // ── The same checklist, asked on demand ───────────────────────────────
    //
    // A card can ask BEFORE it offers the gold button: the answer is the
    // server's own gate, with every fact, its value and the sentence to print.
    // Reading changes nothing — the banner is not touched by being checked.
    const readiness = await request(`/banner-form/banners/${id}/readiness`, { token })
    check(
      'перевірка готовності відповідає',
      readiness.status === 200 && readiness.body?.readiness?.ok === false,
      `код ${readiness.status}`
    )
    check(
      'вона перелічує всі вісім умов',
      (readiness.body?.checks || []).length === 8,
      String((readiness.body?.checks || []).length)
    )
    check(
      'і називає саме те, чого бракує',
      (readiness.body?.readiness?.blockers || []).some((row) => row.key === 'link'),
      JSON.stringify(readiness.body?.readiness?.blockers || []).slice(0, 200)
    )

    // ── «Позначити готовим» is refused by the SAME record ─────────────────
    const refusedPrepare = await request(`/banner-form/banners/${id}/actions/prepare`, {
      token,
      method: 'POST',
    })
    check(
      '«позначити готовим» на неготовому банері відхилено — у полі «посилання»',
      refusedPrepare.status === 400 && Boolean(refusedPrepare.body?.errors?.href),
      `${refusedPrepare.status} ${JSON.stringify(refusedPrepare.body?.errors || {}).slice(0, 140)}`
    )
    const afterRefusal = await request('/banner-form/banners', { token })
    check(
      'і банер лишився чернеткою, а не «готовим»',
      (afterRefusal.body?.banners || []).find((one) => one.id === id)?.status === 'draft',
      String((afterRefusal.body?.banners || []).find((one) => one.id === id)?.status)
    )

    // A draft with no picture is refused in its own field, too.
    const noPicture = await request(`/banner-form/banners/${id}`, {
      token,
      method: 'PATCH',
      body: { imageUrl: '', href: '/catalog?category=boxes' },
    })
    check('чернетку можна зберегти й без картинки', noPicture.status === 200, `код ${noPicture.status}`)
    const refusedPicture = await request(`/banner-form/banners/${id}/actions/publish`, {
      token,
      method: 'POST',
    })
    check(
      'а публікацію без картинки відхилено у полі «зображення»',
      refusedPicture.status === 400 && Boolean(refusedPicture.body?.errors?.imageUrl),
      `${refusedPicture.status} ${JSON.stringify(refusedPicture.body?.errors || {}).slice(0, 140)}`
    )

    // ── Filling the gaps and publishing ───────────────────────────────────
    const filledPatch = await request(`/banner-form/banners/${id}`, {
      token,
      method: 'PATCH',
      body: {
        imageUrl: draftBody.imageUrl,
        imageWidth: 1240,
        imageHeight: 155,
        href: '/catalog?category=boxes',
        startsAt: new Date(wall - HOUR).toISOString(),
        endsAt: new Date(wall + 7 * DAY).toISOString(),
      },
    })
    check('прогалини заповнено', filledPatch.status === 200, `код ${filledPatch.status}`)

    // ── Ready is not published ────────────────────────────────────────────
    //
    // The gate's verdict, written into the row. It must leave the site exactly
    // as it was: a banner that passed every check is a banner the owner MAY
    // show, and the showing is the next, separate click.
    const prepared = await request(`/banner-form/banners/${id}/actions/prepare`, {
      token,
      method: 'POST',
    })
    check(
      'заповнений банер стає «Готовий до публікації»',
      prepared.status === 200 && prepared.body?.banner?.status === 'ready',
      `${prepared.status} ${String(prepared.body?.banner?.status || prepared.body?.error || '')}`
    )
    check(
      'і саме тому на сайті його ще НЕМА',
      !drawnOf((await live()).body, id),
      JSON.stringify((await live()).body?.banners || {})
    )
    check(
      'а картка бачить готовність числом',
      prepared.body?.readiness?.ok === true && prepared.body?.readiness?.done === 8,
      JSON.stringify(prepared.body?.readiness || {}).slice(0, 160)
    )

    const published = await request(`/banner-form/banners/${id}/actions/publish`, {
      token,
      method: 'POST',
    })
    check(
      'тепер публікація проходить',
      published.status === 200 && published.body?.banner?.status === 'active',
      `${published.status} ${String(published.body?.banner?.status || published.body?.error || '')}`
    )
    const liveAfter = await live()
    check(
      'банер одразу стоїть у своєму місці на своїй сторінці',
      liveAfter.body?.banners?.[freeSlot]?.id === id,
      JSON.stringify(liveAfter.body?.banners || {})
    )
    check(
      'на сторінці він із своїм посиланням і своєю картинкою',
      liveAfter.body?.banners?.[freeSlot]?.href === '/catalog?category=boxes' &&
        liveAfter.body?.banners?.[freeSlot]?.imageUrl === draftBody.imageUrl
    )
    const onOtherPage = await request('/banner-form/live?pageId=home&pageType=home&path=%2F')
    check(
      'на іншій сторінці його немає',
      !drawnOf(onOtherPage.body, id),
      JSON.stringify(onOtherPage.body?.banners || {})
    )

    // ── The four moves, each with its own line in the history ─────────────
    const pause = await request(`/banner-form/banners/${id}/actions/pause`, { token, method: 'POST' })
    check('«Призупинити» знімає з показу', !drawnOf((await live()).body, id))
    check('стан — «Призупинений»', pause.body?.banner?.status === 'paused', String(pause.body?.banner?.status))
    const resume = await request(`/banner-form/banners/${id}/actions/resume`, { token, method: 'POST' })
    check('«Відновити» повертає на сайт', (await live()).body?.banners?.[freeSlot]?.id === id)
    check('стан — «Активний»', resume.body?.banner?.status === 'active', String(resume.body?.banner?.status))
    const unpublish = await request(`/banner-form/banners/${id}/actions/unpublish`, {
      token,
      method: 'POST',
    })
    check('«Зняти з публікації» прибирає банер', !drawnOf((await live()).body, id))
    check(
      'стан — «Знято з публікації»',
      unpublish.body?.banner?.status === 'unpublished',
      String(unpublish.body?.banner?.status)
    )

    const history = await request(`/banner-form/banners/${id}/history`, { token })
    const labels = (history.body?.history || []).map((line) => line.label)
    check(
      'кожен крок записано в історію',
      ['Створено', 'Готовий до публікації', 'Опубліковано', 'Призупинено', 'Відновлено', 'Знято з публікації'].every(
        (label) => labels.includes(label)
      ),
      labels.join(' · ')
    )
    check(
      'а відмови в історії не лишили сліду',
      !labels.some((label) => /відмов|помилк/i.test(label)),
      labels.join(' · ')
    )

    // ── The clock takes the banner down by itself ─────────────────────────
    const shortLive = await request(`/banner-form/banners/${id}/actions/publish`, {
      token,
      method: 'POST',
    })
    check('банер знову на сайті', shortLive.status === 200)
    await request(`/banner-form/banners/${id}`, {
      token,
      method: 'PATCH',
      body: {
        startsAt: new Date(Date.now() - 2000).toISOString(),
        endsAt: new Date(Date.now() + 1500).toISOString(),
      },
    })
    const runningNow = await live()
    check('доки строк іде — банер видно', runningNow.body?.banners?.[freeSlot]?.id === id)
    await sleep(2200)
    check('після дати завершення сайт його вже не показує', !drawnOf((await live()).body, id))
    const expiredList = await request('/banner-form/banners', { token })
    const expiredRow = (expiredList.body?.banners || []).find((one) => one.id === id) || null
    check('стан у списку — «Строк минув»', expiredRow?.status === 'expired', String(expiredRow?.status))
    const swept = await request('/banner-form/sweep', { token, method: 'POST' })
    check('прибирання записує строк у журнал', (swept.body?.expired || []).includes(id), JSON.stringify(swept.body || {}))
    const expiredHistory = await request(`/banner-form/banners/${id}/history`, { token })
    check(
      'у журналі є «Строк показу минув»',
      (expiredHistory.body?.history || []).some((line) => line.label === 'Строк показу минув'),
      (expiredHistory.body?.history || []).map((line) => line.label).join(' · ')
    )

    // ── Nothing else moved, and the test row is the only one ──────────────
    const stillThere = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    check('місця, категорії, ціни, замовлення й квитанції не зрушили', snapshot(stillThere) === before)
    check(
      'тестовий банер є в базі лише як цей один рядок',
      (stillThere.adBanners || []).filter((one) => one.id === id).length === 1
    )
    check(
      'жодного рядка історії іншого банера не втрачено',
      historyBefore
        .split(',')
        .filter(Boolean)
        .every((lineId) => (stillThere.bannerHistory || []).some((line) => line.id === lineId))
    )
  }
} finally {
  server.kill()
  writeFileSync(DB_PATH, BACKUP)
  const restored = readFileSync(DB_PATH, 'utf8')
  check('база власника повернена до початкового стану', restored === BACKUP)
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
