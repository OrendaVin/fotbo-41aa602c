// Наскрізний сценарій публікації банера — ПРИЙМАЛЬНА ПЕРЕВІРКА.
//
//   node scripts/banner-publish-flow-check.mjs
//
// Попередні перевірки довели окремі частини: форму (banner-form-ui-check.mjs),
// строки й керування зі списку (banner-list-actions-check.mjs). Ця проходить
// ДЕСЯТЬ КРОКІВ ЗАВДАННЯ ОДНИМ СЦЕНАРІЄМ — так, як їх проходить власник, — і
// перевіряє, що ланцюг не рветься між кроками:
//
//   1. СТОРІНКА. Пошук за назвою знаходить справжню сторінку каталогу; вибір
//      заповнює ключ, тип і адресу; службова сторінка (кошик, кабінет) не
//      пропонується для реклами.
//   2. МІСЦЕ. Для обраної сторінки показуються ЛИШЕ її місця: полоса каталогу є,
//      смуги головної й магазинів — ні; рейка в полі сторінки, якої каталог не
//      малює, лежить окремо й обрати її не можна; ключі не дублюються.
//   3. РОЗМІР. Розмір не вводиться руками — він читається з місця: макет
//      1240 × 155, комп’ютер 1240 × 155, планшет 768 × 96, телефон 360 × 45, і
//      пропорція на всіх трьох екранах та сама.
//   4. ОДИН ФАЙЛ. PNG приймається, текстовий файл і завеликий файл — ні; у формі
//      рівно одне поле файлу й жодного другого «для телефона».
//   5. ТРИ ЕКРАНИ. Перегляд показує той самий файл у трьох розмірах, вписаним
//      цілком (`object-contain`), без обрізання (`object-cover`).
//   6. ПОСИЛАННЯ, ЦІНА, СТРОК. Повний макет проходить перевірку; посилання з
//      пробілом, кінець раніше за початок і строк, що вже минув, — відхиляються
//      з поясненням під своїм полем.
//   7. ЧЕРНЕТКА. «Зберегти чернетку» створює банер, він одразу в списку «Усі
//      банери» зі станом «Чернетка» — і його немає на сайті.
//   8. ПУБЛІКАЦІЯ. «Опублікувати» зі списку ставить його на сайт; у рядку є
//      «Редагувати» з адресою цього банера, «Призупинити» та «Історія».
//   9. ВИБРАНА СТОРІНКА. Сайт віддає банер саме в його місці саме цієї сторінки
//      (з посиланням і картинкою), а головна його не бачить; та сама функція, що
//      малює сторінку, знаходить його за адресою.
//  10. СТРОК. Банер із датою початку в майбутньому — «Запланований» і на сайті
//      не видно; банер із коротким строком показується, а коли строк минає —
//      сайт знімає його сам, і в історії з’являється «Строк показу минув».
//
// Рендер справжній: таблиця списку й перегляд розмірів складаються esbuild-ом і
// рендеряться react-dom/server. Сценарій іде по живому серверу — тим самим
// маршрутам, якими ходить панель.
//
// db.json копіюється перед запуском і повертається назад: тестових банерів у
// базі власника не лишається.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(6100 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

/** The mark every row this check creates carries, so the restore can prove it. */
const MARK = 'Перевірка публікації'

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
const read = (file) => readFileSync(resolve(ROOT, file), 'utf8')
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

// ── The form's own arithmetic, the site's own numbers ─────────────────────
const {
  DRAWABLE_SLOT_KEYS,
  boxesOfSlot,
  describePage,
  draftIsEmpty,
  emptyDraft,
  pageChoices,
  pageFieldsOf,
  payloadOf,
  placeGroups,
  problemsOf,
  sizeRowsOfSlot,
  slotOfDraft,
} = await import(url('src/features/admin/bannerAds/bannerFormDraft.js'))
const { bannersForTarget, formSettings, toInputMoment, validateImageFile } = await import(
  url('src/lib/bannerSchedule.js')
)
const { buildAdSlotRegistry } = await import(url('src/lib/adSlotRegistry.js'))
const { DEVICE_KEYS, displayBox, resolveSlotSize, sizeLabel } = await import(url('src/lib/bannerSize.js'))

const db = JSON.parse(BACKUP)
const slots = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] }).slots
const settings = formSettings(db.bannerFormSettings || [])

// The real pages and the real components, bundled — the route list lives in the
// app layer (router.jsx), and node cannot import JSX directly.
const bundleDir = mkdtempSync(join(tmpdir(), 'banner-publish-flow-'))
const entryFile = join(bundleDir, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { SITE_PAGES } from ${JSON.stringify(resolve(ROOT, 'src/app/router.jsx'))}
import { registerSiteRoutes, getSitePages, pageTargetOf } from ${JSON.stringify(resolve(ROOT, 'src/lib/sitePages.js'))}
import { BannerLedger } from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerBannersTab.jsx'))}
import BannerDevicePreview from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerDevicePreview.jsx'))}
import BannerPreviewPanel from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerPreviewPanel.jsx'))}

registerSiteRoutes(SITE_PAGES)

const wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element))

export const pages = getSitePages()
export const renderLedger = (rows, now) =>
  wrap(React.createElement(BannerLedger, { rows, now, busyId: '', onAct: () => {}, onHistory: () => {} }))
export const renderPreview = (props) => wrap(React.createElement(BannerPreviewPanel, props))
export const renderSize = (props) => wrap(React.createElement(BannerDevicePreview, props))
export const targetOf = (path) => pageTargetOf(path)
`
)
// The bundle lives INSIDE the project (tmp/), so React resolves from node_modules
// and stays external — React ships CommonJS, which cannot be inlined into an ESM.
const bundleFile = resolve(ROOT, 'tmp/.banner-publish-flow-bundle.mjs')
await build({
  entryPoints: [entryFile],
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

const pages = ui.pages
const IMAGE = '/uploads/1796080738704-278761fb.png'

// ── 1. The page ────────────────────────────────────────────────────────────
console.log('Крок 1. Сторінка розміщення')

const catalogPage = pages.find((page) => page.key === 'catalog') || pages.find((page) => page.type === 'catalog')
const found = pageChoices(pages, { query: 'каталог' })
check(
  'у списку сторінок — справжні сторінки сайту',
  pages.length > 50,
  `${pages.length}`
)
check(
  'пошук за назвою знаходить сторінку «Каталог»',
  Boolean(catalogPage) && found.some((page) => page.key === catalogPage.key),
  `${found.length} збігів`
)

const catalogDraft = { ...emptyDraft(), ...pageFieldsOf(catalogPage) }
check(
  'вибір сторінки заповнює ключ, тип і адресу одразу',
  catalogDraft.pageId === 'catalog' && catalogDraft.pageType === 'catalog' && catalogDraft.pagePath === '/catalog',
  JSON.stringify({ pageId: catalogDraft.pageId, pageType: catalogDraft.pageType, pagePath: catalogDraft.pagePath })
)

const closedPage = pages.find((page) => page.adEnabled === false) || null
const adOnly = pageChoices(pages, { adOnly: true })
check(
  'службова сторінка є в списку, але не пропонується для реклами',
  Boolean(closedPage) && !adOnly.some((page) => page.key === closedPage.key) && pages.length > adOnly.length,
  closedPage ? `закрита: ${closedPage.path}` : 'закритих сторінок не знайдено'
)
check(
  'категорія називає свою батьківську сторінку',
  (() => {
    const category = pages.find((page) => page.type === 'category')
    const described = describePage(category)
    return Boolean(category) && described.parent === 'Каталог' && described.own !== described.name
  })()
)

// ── 2. The place ───────────────────────────────────────────────────────────
console.log('\nКрок 2. Рекламне місце на цій сторінці')

const group = placeGroups(slots, catalogDraft)
const offered = group.drawn.map((slot) => slot.key)
check(
  'для каталогу пропонується його власна смуга',
  offered.includes('catalog'),
  offered.join(', ')
)
check(
  'місця інших сторінок не пропонуються',
  !offered.includes('home_top') && !offered.includes('shop_top'),
  offered.join(', ')
)
check(
  'кожне запропоноване місце справді малюється якоюсь сторінкою',
  offered.every((key) => DRAWABLE_SLOT_KEYS.has(key)),
  offered.filter((key) => !DRAWABLE_SLOT_KEYS.has(key)).join(', ')
)
check(
  'однакових місць у списку немає',
  new Set(offered).size === offered.length,
  offered.join(', ')
)
check(
  'рейка в полі сторінки не пропонується для каталогу — її там не малюють',
  group.undrawn.every((slot) => !DRAWABLE_SLOT_KEYS.has(slot.key)) && !offered.includes('sidebar'),
  group.undrawn.map((slot) => slot.key).join(', ')
)

const wrongSlot = problemsOf(
  { ...catalogDraft, slotKey: 'shop_top', title: 'Чуже місце' },
  { slots, settings, publish: true, now: Date.now() }
)
check(
  'форма відмовляє у місці, якого на цій сторінці немає',
  Boolean(wrongSlot.errors?.slotKey),
  JSON.stringify(wrongSlot.errors)
)

const catalogSlot = slotOfDraft(slots, 'catalog')
check('обране місце знаходиться у списку за ключем', Boolean(catalogSlot) && catalogSlot.name.includes('Каталог'))

// ── 3. The size ────────────────────────────────────────────────────────────
console.log('\nКрок 3. Розмір, який успадковується від місця')

const sizeRows = sizeRowsOfSlot(catalogSlot)
const boxes = boxesOfSlot(catalogSlot)
const storedSize = resolveSlotSize(catalogSlot, catalogSlot)
check(
  'форма показує шість рядків розміру: макет, три екрани, стеля, правило',
  sizeRows.length === 6,
  String(sizeRows.length)
)
check(
  'цифри прев’ю — ті самі, що віддає місце',
  ['desktop', 'tablet', 'mobile'].every(
    (device) => sizeLabel(displayBox(storedSize, device)) === sizeLabel(boxes[device])
  ),
  JSON.stringify(Object.fromEntries(DEVICE_KEYS.map((device) => [device, sizeLabel(boxes[device])])))
)
check(
  'планшет і телефон менші за комп’ютер, а пропорція та сама',
  boxes.desktop.width >= boxes.tablet.width &&
    boxes.tablet.width >= boxes.mobile.width &&
    Math.abs(boxes.desktop.width / boxes.desktop.height - boxes.mobile.width / boxes.mobile.height) < 0.02,
  DEVICE_KEYS.map((device) => sizeLabel(boxes[device])).join(' · ')
)
check(
  'телефон не ширший за 360 px — смуга не тягне сторінку вбік',
  boxes.mobile.width <= 360,
  sizeLabel(boxes.mobile)
)

// ── 4. One file ────────────────────────────────────────────────────────────
console.log('\nКрок 4. Один файл для всіх екранів')

check(
  `PNG до ${settings.maxFileSizeMb} МБ приймається`,
  validateImageFile({ name: 'banner.png', type: 'image/png', size: 2 * 1024 * 1024 }, settings).ok
)
const badType = validateImageFile({ name: 'banner.txt', type: 'text/plain', size: 2048 }, settings)
check(
  'текстовий файл відхиляється з переліком дозволених форматів',
  !badType.ok && /PNG|JPEG/.test(badType.error),
  badType.error
)
const tooBig = validateImageFile(
  { name: 'huge.png', type: 'image/png', size: (settings.maxFileSizeMb + 1) * 1024 * 1024 },
  settings
)
check('завеликий файл відхиляється з межею в повідомленні', !tooBig.ok && /МБ/.test(tooBig.error), tooBig.error)

const formSource = read('src/features/admin/bannerAds/BannerFormPanel.jsx')
const uploadSource = read('src/features/admin/bannerAds/BannerImageUploadField.jsx')
check(
  'у формі рівно одне поле файлу',
  (uploadSource.match(/type="file"/g) || []).length === 1 &&
    (formSource.match(/type="file"/g) || []).length === 0
)
check(
  'окремого файлу для телефона не існує — ні поля, ні ключа в чернетці',
  !Object.keys(emptyDraft()).some((key) => /mobile|phone|tablet/i.test(key)) &&
    !/mobileImage|imageMobile/i.test(formSource + uploadSource)
)

const uploaded = {
  ...catalogDraft,
  title: `${MARK} — шини`,
  slotKey: 'catalog',
  imageUrl: IMAGE,
  imageWidth: 1200,
  imageHeight: 600,
  avgColor: '#22262b',
  href: 'https://example.com/promo',
  price: '900',
}
check(
  'завантажений файл потрапляє у збереження разом зі своїм розміром',
  payloadOf(uploaded).imageUrl === IMAGE &&
    payloadOf(uploaded).imageWidth === 1200 &&
    payloadOf(uploaded).imageHeight === 600
)

// ── 5. Three screens ───────────────────────────────────────────────────────
console.log('\nКрок 5. Перегляд на трьох екранах')

const preview = ui.renderPreview({
  slot: catalogSlot,
  image: { url: IMAGE, width: 1200, height: 600, filename: 'promo.png' },
  title: 'Макет банера',
})
const previewSizes = DEVICE_KEYS.map((device) => sizeLabel(boxes[device]))
check(
  'перегляд показує той самий файл у трьох розмірах',
  previewSizes.every((label) => preview.includes(label)),
  previewSizes.filter((label) => !preview.includes(label)).join(', ')
)
check(
  'зображення вписане цілком — object-contain, без обрізання',
  preview.includes('object-contain') && !preview.includes('object-cover')
)
check(
  'у перегляді лише одне зображення — не по копії на пристрій',
  (preview.match(/<img/g) || []).length === 1,
  String((preview.match(/<img/g) || []).length)
)

// ── 6. Link, price, period ─────────────────────────────────────────────────
console.log('\nКрок 6. Посилання, вартість і строк')

const nowForRules = Date.now()
const complete = {
  ...uploaded,
  startsAt: toInputMoment(nowForRules - HOUR),
  endsAt: toInputMoment(nowForRules + 5 * DAY),
}
const accepted = problemsOf(complete, { slots, settings, publish: true, now: nowForRules })
check('повний макет проходить перевірку для публікації', accepted.ok, JSON.stringify(accepted.errors))
check(
  'посилання з пробілом відхиляється з поясненням',
  Boolean(problemsOf({ ...complete, href: 'ht tp://example.com' }, { slots, settings, publish: true, now: nowForRules }).errors.href)
)
check(
  'дата завершення раніше за початок відхиляється',
  Boolean(
    problemsOf(
      { ...complete, startsAt: toInputMoment(nowForRules + DAY), endsAt: toInputMoment(nowForRules - DAY) },
      { slots, settings, publish: true, now: nowForRules }
    ).errors.endsAt
  )
)
check(
  'строк, що вже минув, не публікується й просить нову дату',
  /минув/i.test(
    problemsOf(
      { ...complete, startsAt: toInputMoment(nowForRules - 2 * DAY), endsAt: toInputMoment(nowForRules - DAY) },
      { slots, settings, publish: true, now: nowForRules }
    ).errors.endsAt || ''
  )
)
check(
  'без зображення публікація неможлива, а чернетка — можлива',
  Boolean(problemsOf({ ...complete, imageUrl: '', imageWidth: '', imageHeight: '' }, { slots, settings, publish: true, now: nowForRules }).errors.imageUrl) &&
    problemsOf({ ...complete, imageUrl: '', imageWidth: '', imageHeight: '' }, { slots, settings, publish: false, now: nowForRules }).ok
)

// ── 7–10. The flow on the real server ──────────────────────────────────────
const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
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
    adPromotions: source.adPromotions,
    bannerOrders: source.bannerOrders,
    productBanners: source.productBanners,
    orderReceipts: source.orderReceipts,
    paymentRequests: source.paymentRequests,
    tariffPlans: source.tariffPlans,
    promotionServices: source.promotionServices,
  })
const before = snapshot(db)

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

    const live = (query) => request(`/banner-form/live?${query}`)
    const catalogLive = () => live('pageId=catalog&pageType=catalog&path=%2Fcatalog')
    const homeLive = () => live('pageId=home&pageType=home&path=%2F')

    // ── 7. Draft ────────────────────────────────────────────────────────────
    console.log('\nКрок 7. «Зберегти чернетку»')

    const wall = Date.now()
    const draftBody = {
      ...payloadOf({
        ...complete,
        startsAt: toInputMoment(wall - HOUR),
        endsAt: toInputMoment(wall + 5 * DAY),
      }),
      publish: false,
    }
    const createdDraft = await request('/banner-form/banners', { token, method: 'POST', body: draftBody })
    const draftId = createdDraft.body?.banner?.id || ''
    check('чернетку створено через API', createdDraft.status === 201 && Boolean(draftId), `код ${createdDraft.status}, ${JSON.stringify(createdDraft.body?.errors || '')}`)

    const listAfterDraft = await request('/banner-form/banners', { token })
    const draftRow = (listAfterDraft.body?.banners || []).find((row) => row.id === draftId) || null
    check(
      'чернетка одразу у списку «Усі банери» зі станом «Чернетка»',
      Boolean(draftRow) && draftRow.status === 'draft',
      draftRow ? draftRow.status : 'рядка немає'
    )
    check(
      'у рядку видно сторінку, місце й вартість',
      Boolean(draftRow) &&
        draftRow.pagePath === '/catalog' &&
        draftRow.slotName.includes('Каталог') &&
        Number(draftRow.price) === 900,
      draftRow ? `${draftRow.pagePath} · ${draftRow.slotName} · ${draftRow.price}` : '—'
    )
    check('чернетки немає на сайті', (await catalogLive()).body?.banners?.catalog == null)

    // ── 8. Publish from the list ────────────────────────────────────────────
    console.log('\nКрок 8. Публікація зі списку')

    const published = await request(`/banner-form/banners/${draftId}/actions/publish`, { token, method: 'POST' })
    check(
      '«Опублікувати» ставить банер на сайт',
      published.status === 200 && published.body?.banner?.status === 'active',
      `код ${published.status}, стан ${published.body?.banner?.status}`
    )

    const listAfterPublish = await request('/banner-form/banners', { token })
    const liveRow = (listAfterPublish.body?.banners || []).find((row) => row.id === draftId) || null
    check(
      'рядок показує «Активний» і пропонує саме ті дії, що можливі',
      Boolean(liveRow) &&
        liveRow.status === 'active' &&
        ['pause', 'unpublish'].every((action) => (liveRow.actions || []).includes(action)),
      liveRow ? `${liveRow.status} · ${(liveRow.actions || []).join(',')}` : 'рядка немає'
    )

    const ledger = ui.renderLedger(listAfterPublish.body?.banners || [], Date.now())
    check(
      'у таблиці списку є назва, сторінка й місце банера',
      ledger.includes(`${MARK} — шини`) && ledger.includes('/catalog') && ledger.includes('Каталог')
    )
    check(
      'у рядку є «Редагувати» з адресою саме цього банера',
      ledger.includes(`?id=${draftId}`),
      `?id=${draftId}`
    )
    check(
      'у рядку є «Призупинити» та «Історія»',
      ledger.includes('Призупинити') && ledger.includes('Історія')
    )
    check('рядок активного банера підписано «Активний»', ledger.includes('Активний'))
    // The size column answers «який розмір у цього банера?» without opening the
    // form — and it has to be the PLACE's number, not the file's: this banner's
    // picture is 1200 × 600 while the catalog strip is 1240 × 155, so a column
    // that printed the file would be caught here.
    check(
      'стовпець «Розмір» показує розмір місця з налаштувань, а не файлу',
      ledger.includes('>Розмір<') &&
        ledger.includes(`${storedSize.width} × ${storedSize.height}`) &&
        !ledger.includes('1200 × 600'),
      `місце ${storedSize.width} × ${storedSize.height}, файл 1200 × 600`
    )
    check(
      'рядок від сервера несе розмір місця — число не зберігалося в банері',
      Number(liveRow?.slotSize?.width) === storedSize.width &&
        Number(liveRow?.slotSize?.height) === storedSize.height,
      JSON.stringify(liveRow?.slotSize || null)
    )

    // ── 9. The chosen page ──────────────────────────────────────────────────
    console.log('\nКрок 9. Поява на вибраній сторінці')

    const onCatalog = await catalogLive()
    check(
      'банер стоїть саме в місці «Каталог — над товарами»',
      onCatalog.body?.banners?.catalog?.id === draftId,
      JSON.stringify(Object.keys(onCatalog.body?.banners || {}))
    )
    check(
      'він несе своє посилання й картинку',
      onCatalog.body?.banners?.catalog?.href === 'https://example.com/promo' &&
        onCatalog.body?.banners?.catalog?.imageUrl === IMAGE
    )
    check('на головній сторінці його немає — він куплений для каталогу', (await homeLive()).body?.banners?.catalog == null)

    const pageTarget = ui.targetOf('/catalog')
    const storefront = bannersForTarget(
      (listAfterPublish.body?.banners || []).filter((row) => row.id === draftId),
      pageTarget || {},
      Date.now()
    )
    check(
      'та сама функція, що малює сторінку, знаходить банер за адресою',
      storefront.catalog?.id === draftId,
      JSON.stringify(pageTarget)
    )

    // ── 10. The clock ───────────────────────────────────────────────────────
    console.log('\nКрок 10. Строк показу')

    const scheduled = await request('/banner-form/banners', {
      token,
      method: 'POST',
      body: {
        ...payloadOf({
          ...complete,
          title: `${MARK} — запланований`,
          slotKey: 'catalog_bottom',
          startsAt: toInputMoment(Date.now() + HOUR),
          endsAt: toInputMoment(Date.now() + 3 * DAY),
        }),
        publish: true,
      },
    })
    check(
      'банер із датою початку в майбутньому — «Запланований»',
      scheduled.body?.banner?.status === 'scheduled',
      String(scheduled.body?.banner?.status || scheduled.status)
    )
    check(
      'до дати початку сайт його не показує',
      (await catalogLive()).body?.banners?.catalog_bottom == null
    )

    const shortCreated = await request('/banner-form/banners', {
      token,
      method: 'POST',
      body: {
        ...payloadOf({
          ...complete,
          title: `${MARK} — короткий строк`,
          slotKey: 'catalog_grid',
          startsAt: new Date(Date.now() - HOUR).toISOString(),
          endsAt: new Date(Date.now() + 2500).toISOString(),
        }),
        publish: true,
      },
    })
    const shortId = shortCreated.body?.banner?.id || ''
    check('банер із коротким строком опубліковано', Boolean(shortId), JSON.stringify(shortCreated.body?.errors || shortCreated.status))
    check(
      'поки строк не минув — він у своєму місці',
      (await catalogLive()).body?.banners?.catalog_grid?.id === shortId
    )

    await sleep(3000)

    check(
      'дата завершення минула — сайт зняв його сам, без жодної дії власника',
      (await catalogLive()).body?.banners?.catalog_grid == null
    )
    check(
      'банер із довгим строком лишився на місці — строки не переплуталися',
      (await catalogLive()).body?.banners?.catalog?.id === draftId
    )

    const swept = await request('/banner-form/sweep', { token, method: 'POST' })
    const shortHistory = await request(`/banner-form/banners/${shortId}/history`, { token })
    const shortLabels = (shortHistory.body?.history || []).map((row) => row.label)
    check(
      'в історії короткого банера є «Строк показу минув»',
      Number(swept.body?.count) >= 1 && shortLabels.includes('Строк показу минув'),
      shortLabels.join(' · ')
    )
    const fullHistory = await request(`/banner-form/banners/${draftId}/history`, { token })
    const fullLabels = (fullHistory.body?.history || []).map((row) => row.label)
    check(
      'історія опублікованого банера містить створення й публікацію',
      ['Створено', 'Опубліковано'].every((label) => fullLabels.includes(label)),
      fullLabels.join(' · ')
    )

    // ── Nothing else moved ──────────────────────────────────────────────────
    const stillThere = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    check(
      'місця, категорії, ціни, акції, замовлення й квитанції не зрушили',
      snapshot(stillThere) === before
    )
  }
} finally {
  server.kill()
  writeFileSync(DB_PATH, BACKUP)
  const restored = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  // By the EXACT titles this run creates — not by the MARK prefix. The base may
  // already hold rows an older check left behind (they belong to no run of this
  // script), and the byte-for-byte restore below is what really proves that this
  // run put the file back.
  const createdTitles = [`${MARK} — шини`, `${MARK} — запланований`, `${MARK} — короткий строк`]
  check(
    'база повернута назад — тестових банерів цього прогону не лишилося',
    !(restored.adBanners || []).some((row) => createdTitles.includes(String(row.title || '')))
  )
  check('db.json побайтово той самий, що до перевірки', readFileSync(DB_PATH, 'utf8') === BACKUP)
  rmSync(bundleFile, { force: true })
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
