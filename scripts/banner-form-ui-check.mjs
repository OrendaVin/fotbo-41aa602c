// The banner form's UI — ACCEPTANCE CHECK.
//
//   node scripts/banner-form-ui-check.mjs
//
// Task 1 proved the form's DATA LAYER (server-banner-form.js + the rules in
// src/lib/bannerSchedule.js). This check proves the SCREEN the owner meets, and
// that what the screen sends is what the server really stores and shows:
//
//   A. THE FORM'S OWN ARITHMETIC (pure, bannerAds/bannerFormDraft.js)
//      a draft is empty, a stored banner round-trips through the form, a chosen
//      page sets its three fields, a category page names its parent section, a
//      page sells only ITS places, the sizes come from the place, the two
//      buttons say the truth about the banner's state, and a publish without a
//      picture is refused in the field that caused it;
//
//   B. WHAT IS RENDERED (esbuild + react-dom/server, real components, the real
//      route registry, the real places from db.json)
//      step 01 lists every real page with its type and address and marks the
//      service pages «реклами немає»; step 02 says «спершу оберіть сторінку» and
//      then offers exactly the places of that page with their three sizes; step
//      03 prints the inherited size of the place; step 05 is the owner's own
//      file on the three screens; the picture field states the limits, the
//      file's own pixels and the fit;
//      the panel prints the five parameter fields and the two bar buttons;
//
//   C. THE WHOLE WAY ROUND (the REAL server on a spare port)
//      upload one picture through the same endpoint the field uses → choose a
//      real page and its real place → save a draft (not on the site) → publish
//      (on the site, in that place, on that page) → move the end date into the
//      past (the site drops it by itself) → extend it and publish again (it comes
//      back) → pause (gone) → the history keeps every move → a place from another
//      page is refused with the message the picker prevents;
//
//   D. NOTHING ELSE MOVED: places, categories, prices, orders, receipts, VIP/ТОП
//      are byte-identical, and the uploaded test picture is deleted again.
//
// db.json is copied before the run and put back afterwards, so the owner's data
// keeps not a single test row.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, unlinkSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(5500 + Math.floor(Math.random() * 300))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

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
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms))

const url = (file) => pathToFileURL(resolve(ROOT, file)).href

// ── A. The form's arithmetic ───────────────────────────────────────────────
const draftLib = await import(url('src/features/admin/bannerAds/bannerFormDraft.js'))
const {
  DATE_PRESETS,
  actionLabels,
  describePage,
  draftFromBanner,
  draftIsEmpty,
  emptyDraft,
  endAfterDays,
  fitOf,
  pageFieldsOf,
  pageOfDraft,
  payloadOf,
  placeGroups,
  placesForDraft,
  presetOf,
  problemsOf,
  publishChecklist,
  sizeRowsOfSlot,
  slotIsDrawn,
  slotOfDraft,
} = draftLib
const { buildAdSlotRegistry } = await import(url('src/lib/adSlotRegistry.js'))
const { bannerStatus } = await import(url('src/lib/bannerSchedule.js'))
const { sizeLabel, displayBox, resolveSlotSize, proportionLabel } = await import(url('src/lib/bannerSize.js'))

const db = JSON.parse(BACKUP)
const registry = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] })
const slots = registry.slots
const settingsRow = (db.bannerFormSettings || [])[0] || {}

// The real pages, registered exactly as router.jsx registers them. The bundle is
// needed because the route list lives in the app layer and node cannot import it
// directly (router.jsx → blocks.jsx → the panel; the arrow points one way).
const bundleDir = mkdtempSync(join(tmpdir(), 'banner-form-ui-'))
const entryFile = join(bundleDir, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { SITE_PAGES } from ${JSON.stringify(resolve(ROOT, 'src/app/router.jsx'))}
import { registerSiteRoutes, getSitePages } from ${JSON.stringify(resolve(ROOT, 'src/lib/sitePages.js'))}
import BannerPagePicker from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerPagePicker.jsx'))}
import BannerSlotPicker from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerSlotPicker.jsx'))}
import BannerDevicePreview from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerDevicePreview.jsx'))}
import BannerPreviewPanel from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerPreviewPanel.jsx'))}
import BannerImageUploadField from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerImageUploadField.jsx'))}
import BannerFormPanel from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerFormPanel.jsx'))}
import BannerStateBar from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerStateBar.jsx'))}
import BannerPublishGate from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerPublishGate.jsx'))}
import BannerBannersTab from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerBannersTab.jsx'))}

registerSiteRoutes(SITE_PAGES)

const draw = (element) => renderToStaticMarkup(<MemoryRouter>{element}</MemoryRouter>)

export const pages = getSitePages()
export const renderPagePicker = (props) => draw(<BannerPagePicker {...props} />)
export const renderSlotPicker = (props) => draw(<BannerSlotPicker {...props} />)
export const renderPreview = (props) => draw(<BannerPreviewPanel {...props} />)
export const renderSize = (props) => draw(<BannerDevicePreview {...props} />)
export const renderUpload = (props) => draw(<BannerImageUploadField {...props} />)
export const renderPanel = (props) => draw(<BannerFormPanel {...props} />)
export const renderStateBar = (props) => draw(<BannerStateBar {...props} />)
export const renderGate = (props) => draw(<BannerPublishGate {...props} />)
export const renderTab = (props) => draw(<BannerBannersTab {...props} />)
`
)
// The bundle lives INSIDE the project (tmp/), so React resolves from node_modules.
// It stays external because React ships CommonJS, which cannot be inlined into an
// ES module («Dynamic require of «stream» is not supported»).
const bundleFile = resolve(ROOT, 'tmp/.banner-form-ui-bundle.mjs')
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
const ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)
const pages = ui.pages

/** Is every needle in the html? Returns the first one that is not. */
const missing = (html, needles) => needles.filter((needle) => !html.includes(needle))

const catalogPage = pages.find((page) => page.path === '/catalog?category=boxes') || null
const homePage = pages.find((page) => page.type === 'home') || null
const listingPage = pages.find((page) => page.type === 'listing') || null
const servicePage = pages.find((page) => page.adEnabled === false) || null

console.log('A. Арифметика форми (чиста логіка)')

const fresh = emptyDraft()
check(
  'порожня форма має всі поля й жодного заповненого',
  Object.keys(fresh).length >= 15 && draftIsEmpty(fresh)
)
check(
  'у списку сторінок — справжні сторінки сайту (маршрути + каталог)',
  pages.length > 50,
  `${pages.length}`
)
check(
  'головна, каталог, категорія, оголошення й службова сторінка — у списку',
  Boolean(homePage && catalogPage && listingPage && servicePage),
  [homePage, catalogPage, listingPage, servicePage].map((page) => page && page.type).join(', ')
)
check(
  'службова сторінка (кошик / кабінет) позначена як закрита для реклами',
  Boolean(servicePage) && servicePage.adEnabled === false
)
check(
  `категорія «${catalogPage?.name}» називає свою батьківську категорію`,
  describePage(catalogPage).parent === 'Каталог' && describePage(catalogPage).own === 'Бокси',
  JSON.stringify(describePage(catalogPage))
)
const subPage = pages.find((page) => page.type === 'subcategory')
check(
  `підкатегорія «${subPage?.name}» називає свій розділ`,
  Boolean(subPage) && Boolean(describePage(subPage).parent) && describePage(subPage).own !== subPage.name,
  JSON.stringify(describePage(subPage))
)

const homeDraft = { ...emptyDraft(), ...pageFieldsOf(homePage) }
const catalogDraft = { ...emptyDraft(), ...pageFieldsOf(catalogPage) }
const listingDraft = { ...emptyDraft(), ...pageFieldsOf(listingPage) }

check(
  'обрана сторінка заповнює три поля одразу (ключ, тип, адреса)',
  catalogDraft.pageId === catalogPage.key &&
    catalogDraft.pageType === catalogPage.type &&
    catalogDraft.pagePath === catalogPage.path
)
check(
  'головна продає лише свої місця',
  placeGroups(slots, homeDraft).drawn.every((slot) => slot.pageTypes.includes('home')) &&
    placeGroups(slots, homeDraft).drawn.length >= 3,
  placeGroups(slots, homeDraft).drawn.map((slot) => slot.key).join(',')
)
check(
  'сторінка категорії продає місця каталогу',
  placeGroups(slots, catalogDraft).drawn.map((slot) => slot.key).join(',') ===
    'catalog,catalog_grid,catalog_bottom',
  placeGroups(slots, catalogDraft).drawn.map((slot) => slot.key).join(',')
)
check(
  'сторінка оголошення продає смугу під описом',
  placeGroups(slots, listingDraft).drawn.map((slot) => slot.key).join(',') === 'listing_inline'
)
check(
  'місце головної не пропонується на сторінці категорії',
  !placesForDraft(slots, catalogDraft).some((slot) => slot.key === 'home_top')
)
check(
  'рейка в полях не пропонується: її ніхто не малює',
  placeGroups(slots, catalogDraft).undrawn.some((slot) => slot.key === 'sidebar') &&
    !placeGroups(slots, catalogDraft).drawn.some((slot) => slot.key === 'sidebar') &&
    slotIsDrawn(slots.find((slot) => slot.key === 'sidebar')) === false
)
check(
  'без обраної сторінки місць немає — жодного вгадування',
  placesForDraft(slots, emptyDraft()).length === 0
)

const catalogSlot = slots.find((slot) => slot.key === 'catalog')
const rows = sizeRowsOfSlot(catalogSlot)
check(
  'розмір місця розписаний шістьма рядками: макет, три екрани, стеля, правило',
  rows.length === 6 && rows[0].value === sizeLabel(resolveSlotSize(catalogSlot, catalogSlot)),
  rows.map((row) => `${row.label}: ${row.value}`).join(' | ')
)
check(
  'три екрани місця збігаються з тим, що малює сайт',
  ['desktop', 'tablet', 'mobile'].every(
    (device) => rows.find((row) => row.id === device).value === sizeLabel(displayBox(resolveSlotSize(catalogSlot, catalogSlot), device))
  )
)
check(
  'успадкований розмір доходить до телефону (менший за комп’ютер)',
  displayBox(resolveSlotSize(catalogSlot, catalogSlot), 'mobile').width <= 360
)

const squareImage = { imageWidth: 1200, imageHeight: 600 }
check(
  'пропорція 2:1 у місці 6:1 дає попередження, а не відмову',
  fitOf(squareImage, catalogSlot).level === 'warn'
)
check(
  'макет у пропорції місця позначений як точний',
  fitOf({ imageWidth: catalogSlot.width, imageHeight: catalogSlot.height }, catalogSlot).level === 'ok'
)

const draftForSave = {
  ...catalogDraft,
  title: 'Реклама боксів — грудень',
  slotKey: 'catalog',
  href: 'shop.example/boxes',
  price: '900',
  startsAt: '2026-12-01T09:00',
  endsAt: '2026-12-08T09:00',
  imageUrl: '/uploads/test.png',
  imageWidth: 1200,
  imageHeight: 200,
}
const payload = payloadOf(draftForSave)
check(
  'подання форми містить лише поля, які форма справді веде',
  ['title', 'pageId', 'slotKey', 'href', 'price', 'startsAt', 'endsAt', 'imageUrl'].every(
    (key) => key in payload
  ) && !('status' in payload) && !('enabled' in payload)
)
check(
  'ціна з поля стає числом, порожня ціна — 0',
  payload.price === 900 && payloadOf({ ...draftForSave, price: '' }).price === 0
)
check(
  'публікація без картинки відхиляється у полі «зображення»',
  Boolean(problemsOf({ ...draftForSave, imageUrl: '' }, { slots, publish: true, now: Date.parse('2026-12-02T09:00') }).errors.imageUrl)
)
check(
  'чернетку можна зберегти без картинки',
  problemsOf({ ...draftForSave, imageUrl: '' }, { slots, publish: false, now: Date.parse('2026-12-02T09:00') }).ok
)
check(
  'чуже місце відхиляється з поясненням у полі «місце»',
  Boolean(problemsOf({ ...draftForSave, slotKey: 'home_top' }, { slots, publish: true, now: Date.parse('2026-12-02T09:00') }).errors.slotKey)
)
check(
  'без обраної сторінки — відмова у полі сторінки',
  Boolean(problemsOf({ ...draftForSave, ...pageFieldsOf(null) }, { slots, publish: false }).errors.pageId)
)
check(
  'збережений банер повертається у форму без втрат',
  (() => {
    const stored = {
      ...payloadOf(draftForSave),
      status: 'published',
      startsAt: '2026-12-01T07:00:00.000Z',
      endsAt: '2026-12-08T07:00:00.000Z',
      imageUrl: '/uploads/test.png',
    }
    const back = payloadOf(draftFromBanner(stored))
    return (
      back.title === stored.title &&
      back.slotKey === stored.slotKey &&
      back.pageId === stored.pageId &&
      back.href === stored.href &&
      back.price === stored.price &&
      Date.parse(back.startsAt) === Date.parse(stored.startsAt)
    )
  })()
)
check(
  'сторінка банера знаходиться у списку за ключем',
  pageOfDraft(draftForSave, pages)?.path === catalogPage.path
)
check(
  'місце банера знаходиться серед місць сторінки',
  slotOfDraft(slots, 'catalog')?.key === 'catalog'
)
check(
  'у нової форми кнопки кажуть «чернетка» й «опублікувати»',
  actionLabels('create').save === 'Зберегти чернетку' && actionLabels('create').publish === 'Опублікувати'
)
check(
  'у банера на сайті кнопки кажуть «зберегти зміни» й «оновити на сайті»',
  actionLabels('published').save === 'Зберегти зміни' && actionLabels('published').publish === 'Оновити на сайті'
)
check(
  'швидкі строки ставлять справжню дату, а «без кінця» — порожню',
  (() => {
    const now = Date.parse('2026-12-01T10:00')
    const week = endAfterDays(7, now)
    const draft = { endsAt: week }
    return (
      DATE_PRESETS.length === 4 &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(week) &&
      presetOf(draft, now) === '7' &&
      presetOf({ endsAt: '' }, now) === '0'
    )
  })()
)
check(
  'налаштування завантаження мають дієві ліміти',
  Array.isArray(settingsRow.allowedMimeTypes) && settingsRow.maxFileSizeMb > 0
)

// ── B. What is rendered ────────────────────────────────────────────────────
console.log('\nB. Що бачить власник (справжній рендер)')

const pagePickerHtml = ui.renderPagePicker({ pages, page: null })
check(
  'крок 01 називає себе й показує реальні сторінки',
  missing(pagePickerHtml, [
    'Крок 01 · Сторінка розміщення',
    'Пошук за назвою',
    'Тип сторінки',
    homePage.name,
    catalogPage.path,
  ]).length === 0,
  missing(pagePickerHtml, ['Крок 01 · Сторінка розміщення', homePage.name]).join(', ')
)
check(
  'закрита сторінка показана з написом «реклами немає»',
  ui.renderPagePicker({ pages: pages.filter((page) => !page.adEnabled), page: null }).includes(
    'реклами немає'
  )
)
check(
  'порожній вибір чесно каже, що сторінки ще немає',
  pagePickerHtml.includes('Сторінку ще не обрано')
)

const pagePickerChosen = ui.renderPagePicker({ pages, page: catalogPage })
check(
  'обрана категорія показана з батьківською категорією, типом і адресою',
  missing(pagePickerChosen, ['Каталог', 'Бокси', 'Категорії', catalogPage.path]).length === 0
)

const slotPickerEmpty = ui.renderSlotPicker({ slots, draft: emptyDraft() })
check(
  'крок 02 без сторінки каже «спершу оберіть сторінку»',
  slotPickerEmpty.includes('Крок 02 · Рекламне місце') &&
    slotPickerEmpty.includes('Спершу оберіть сторінку')
)

const slotPickerCatalog = ui.renderSlotPicker({ slots, draft: catalogDraft })
check(
  'крок 02 показує саме місця обраної сторінки з трьома розмірами',
  missing(slotPickerCatalog, [
    catalogSlot.name,
    slots.find((slot) => slot.key === 'catalog_grid').name,
    'Desktop',
    'Mobile',
  ]).length === 0
)
check(
  'місце іншої сторінки не показано',
  !slotPickerCatalog.includes(slots.find((slot) => slot.key === 'home_top').name)
)
check(
  'незмонтована рейка перелічена окремо з поясненням',
  slotPickerCatalog.includes('Не показано') &&
    slotPickerCatalog.includes(slots.find((slot) => slot.key === 'sidebar').name)
)

const sizeHtml = ui.renderSize({ slot: catalogSlot })
check(
  'крок 03 друкує успадковані розміри місця',
  missing(sizeHtml, [
    'Крок 03 · Розмір банера',
    'Макет банера',
    sizeLabel(resolveSlotSize(catalogSlot, catalogSlot)),
    'Правило показу',
    'без обмеження',
  ]).length === 0,
  missing(sizeHtml, ['Макет банера', sizeLabel(resolveSlotSize(catalogSlot, catalogSlot))]).join(', ')
)

const previewHtml = ui.renderPreview({
  slot: catalogSlot,
  image: { url: '/uploads/photo_2026-10-12_13-12-14-f5946bca.jpg', width: 1200, height: 600, filename: 'box-banner.png' },
  title: 'Тестовий банер',
})
check(
  'крок 05 — це перегляд власного файлу, а не розмірів місця',
  previewHtml.includes('Крок 05 · Перегляд') &&
    !previewHtml.includes('Крок 03 · Розмір банера') &&
    previewHtml.includes('box-banner.png')
)
check(
  'перемикачі Desktop / Tablet / Mobile на місці',
  ['Desktop', 'Tablet', 'Mobile'].every((device) => previewHtml.includes(device))
)
check(
  'картинка вписана цілком, без обрізання',
  previewHtml.includes('object-contain') && !previewHtml.includes('object-cover')
)
check(
  'перегляд показує саме один файл — не копію на кожен екран',
  (previewHtml.match(/<img/g) || []).length === 1,
  String((previewHtml.match(/<img/g) || []).length)
)
check(
  'порожній перегляд не вигадує картинку',
  !ui.renderPreview({ slot: catalogSlot, image: null }).includes('<img') &&
    ui.renderPreview({ slot: catalogSlot, image: null }).includes('Файл ще не обрано') &&
    ui.renderSize({ slot: null }).includes('Розмір успадковується від місця')
)

const uploadEmpty = ui.renderUpload({ value: {}, settings: settingsRow, slot: catalogSlot })
check(
  'поле файлу друкує ліміти й чесний порожній стан',
  missing(uploadEmpty, ['Зображення банера', 'Файл не обрано', 'PNG', 'МБ']).length === 0,
  missing(uploadEmpty, ['Файл не обрано', 'PNG']).join(', ')
)
check(
  'поле файлу радить розмір саме цього місця',
  uploadEmpty.includes(`Рекомендований макет для цього місця — ${sizeLabel(resolveSlotSize(catalogSlot, catalogSlot))}`)
)

const uploadFilled = ui.renderUpload({
  value: { url: '/uploads/test.png', width: 1200, height: 600, filename: 'box-banner.png' },
  settings: settingsRow,
  slot: catalogSlot,
})
check(
  'після завантаження видно ім’я файлу, його пікселі й кнопки «Замінити» / «Видалити»',
  missing(uploadFilled, ['box-banner.png', '1200 × 600 px', 'Замінити', 'Видалити']).length === 0
)
check(
  'невідповідна пропорція названа словами',
  uploadFilled.includes('Пропорція макета')
)

// ── The field as a door: one file, a real drop frame, nothing invented ─────
const placeSize = resolveSlotSize(catalogSlot, catalogSlot)
const uploadNoSlot = ui.renderUpload({ value: {}, settings: settingsRow, slot: null })
check(
  'без місця поле не обіцяє пропорцію, а просить спершу обрати місце',
  !uploadNoSlot.includes('Пропорція') && uploadNoSlot.includes('Спершу оберіть рекламне місце')
)
check(
  'пропорція місця надрукована як підказка для макета',
  uploadEmpty.includes(`Пропорція ${proportionLabel(placeSize.width, placeSize.height)}`),
  proportionLabel(placeSize.width, placeSize.height)
)

const uploadMatch = ui.renderUpload({
  value: { url: '/uploads/test.png', width: placeSize.width, height: placeSize.height },
  settings: settingsRow,
  slot: catalogSlot,
})
check(
  'макет у пропорції місця позначений як точний',
  uploadMatch.includes('Пропорція макета збігається з місцем')
)

const uploadNarrow = ui.renderUpload({
  value: { url: '/uploads/test.png', width: 640, height: 640 },
  settings: settingsRow,
  slot: catalogSlot,
})
check(
  'вужчий за смугу макет попереджає про збільшення',
  uploadNarrow.includes('Картинку буде збільшено')
)
check(
  'порожня рамка пропонує перетягнути файл і обрати його',
  missing(uploadEmpty, ['Перетягніть файл', 'Обрати файл']).length === 0
)

const uploadSource = readFileSync('src/features/admin/bannerAds/BannerImageUploadField.jsx', 'utf8')
check(
  'поле бере правила картинки з одного модуля, який читає й сервер',
  /from '\.\.\/\.\.\/\.\.\/lib\/bannerImageRules\.js'/.test(uploadSource) &&
    uploadSource.includes('validateBannerImagePick') &&
    uploadSource.includes('imageRatioFit')
)
check(
  'файл можна перетягнути в рамку, а не лише обрати у провіднику',
  uploadSource.includes('onDrop={handleDrop}') && uploadSource.includes('dataTransfer')
)
check(
  'видалення файлу питає підтвердження, а не зникає від одного кліку',
  uploadSource.includes('Видалити файл із банера?') && uploadSource.includes('Так, видалити')
)
check(
  'поле ніколи не малює картинку, якої немає',
  !/<img[^>]*src="(?!\{url\})/.test(uploadSource)
)

const panelHtml = ui.renderPanel({ bannerId: '' })
check(
  'форма містить обидва кроки, макет, параметри й обидві кнопки',
  missing(panelHtml, [
    'Новий банер',
    'Крок 01 · Сторінка розміщення',
    'Крок 02 · Рекламне місце',
    'Крок 03 · Розмір банера',
    'Крок 04 · Зображення',
    'Крок 05 · Перегляд',
    'Одне зображення',
    'Назва банера',
    'Посилання банера',
    // The money is read from « Ціни та знижки » now: the card carries no
    // «Вартість, грн» of its own, only the owner's individual amount beside the
    // ledger the price list produced (Крок 07).
    'Індивідуальна вартість, грн',
    'Крок 06 · Основна інформація',
    'Крок 07 · Вартість розміщення',
    'Крок 08 · Строк показу',
    'Початок показу',
    'Завершення показу',
    'Зберегти чернетку',
    'Опублікувати',
  ]).length === 0,
  missing(panelHtml, ['Крок 02 · Рекламне місце', 'Зберегти чернетку']).join(', ')
)
check(
  'кнопка «Відновити» недоступна на незайманій формі',
  panelHtml.includes('disabled')
)
check(
  'у формі немає другого завантаження для телефона',
  !panelHtml.includes('Мобільна версія') && panelHtml.includes('Один файл для всіх пристроїв')
)

// The form is a VIEW of «Усі банери», reachable by address, not a tab of its own.
const nav = await import(url('src/features/admin/bannerAdsNav.js'))
check(
  'форма — це вид вкладки «Усі банери», а не окрема вкладка',
  nav.BANNER_ADS_TABS.length === 5 &&
    !nav.BANNER_ADS_TABS.some((tab) => tab.id === 'form') &&
    nav.bannerAdsPath('banners', 'form') === '/admin/banner-ads/banners/form'
)
check(
  'адреса /admin/banner-ads/banners/form відкриває саме вид «Новий банер»',
  nav.bannerAdsScreen('banners', 'form')?.view?.id === 'form'
)

const tabHtml = ui.renderTab({ view: 'form' })
check(
  'вкладка «Усі банери» тримає форму всередині себе',
  missing(tabHtml, ['Новий банер', 'Крок 01 · Сторінка розміщення', 'Головна й сторінки']).length === 0,
  missing(tabHtml, ['Крок 01 · Сторінка розміщення', 'Головна й сторінки']).join(', ')
)

// ── B2. The banner's own state, changed from inside the form ─────────────
//
// A banner is published, paused, resumed and taken down from the LIST — and the
// form is where the owner stands when a period needs extending, so it offers the
// same moves and the same history beside the fields. These checks read the four
// moves off the shared rules (`bannerRowActions`) and confirm the form mounts
// them, so the two screens can never offer different sets of buttons.

console.log('\nB2. Стан банера у формі')

const actions = await import(url('src/features/admin/bannerAds/bannerStatusActions.js'))
const NOW = Date.parse('2026-12-10T12:00:00Z')
const rowOf = (patch) => ({
  id: 'form-state-1',
  title: 'Банер для перевірки стану',
  slotKey: 'catalog',
  pageId: 'catalog',
  pageType: 'catalog',
  imageUrl: '/uploads/state.png',
  href: '/catalog',
  startsAt: '2026-12-01T00:00',
  endsAt: '2027-01-08T00:00',
  status: 'published',
  enabled: true,
  ...patch,
})
const movesOf = (patch) => actions.bannerRowActions(rowOf(patch), NOW).map((meta) => meta.id).join(',')

check(
  'чернетці пропонують перевірку готовності й публікацію — і нічого більше',
  movesOf({ status: 'draft', enabled: false }) === 'prepare,publish'
)
check('активному — «Призупинити» і «Зняти»', movesOf({}) === 'pause,unpublish')
check('на паузі — «Відновити» і «Зняти»', movesOf({ status: 'paused', enabled: false }) === 'resume,unpublish')
check('зі знятого — «Опублікувати»', movesOf({ status: 'unpublished', enabled: false }) === 'publish')
check(
  'готовому до публікації лишається одне рішення — «Опублікувати»',
  movesOf({ status: 'ready', enabled: false }) === 'publish',
  movesOf({ status: 'ready', enabled: false })
)
check(
  'простроченому — «Опублікувати» і «Зняти» (строк можна поправити тут же)',
  movesOf({ endsAt: '2026-12-09T00:00' }) === 'publish,unpublish'
)
check(
  'кожна дія має свою назву в панелі',
  ['Опублікувати', 'Призупинити', 'Відновити', 'Зняти', 'Позначити готовим'].every(
    (label) => Object.values(actions.ACTION_META).some((meta) => meta.label === label)
  )
)
check(
  '«позначити готовим» — тиха дія, а не друга золота кнопка',
  actions.actionMeta('prepare').tone !== 'gold' &&
    actions.actionMeta('prepare').className !== actions.actionMeta('publish').className &&
    Boolean(actions.actionMeta('prepare').hint)
)

const barOf = (patch) => ui.renderStateBar({ banner: rowOf(patch), now: NOW })

check(
  'смужка активного банера називає стан і обидві дії',
  missing(barOf({}), ['Стан банера', 'Активний', 'Призупинити', 'Зняти', 'Історія змін']).length === 0,
  missing(barOf({}), ['Активний', 'Призупинити']).join(', ')
)
check(
  'смужка чернетки пропонує перевірку готовності й публікацію',
  missing(barOf({ status: 'draft', enabled: false }), ['Чернетка', 'Позначити готовим', 'Опублікувати'])
    .length === 0 && !barOf({ status: 'draft', enabled: false }).includes('Призупинити'),
  missing(barOf({ status: 'draft', enabled: false }), ['Чернетка', 'Позначити готовим']).join(', ')
)
check(
  'смужка готового банера каже «Готовий до публікації» і не пропонує перевіряти ще раз',
  missing(barOf({ status: 'ready', enabled: false }), ['Готовий до публікації', 'Опублікувати']).length === 0 &&
    !barOf({ status: 'ready', enabled: false }).includes('Позначити готовим'),
  missing(barOf({ status: 'ready', enabled: false }), ['Готовий до публікації']).join(', ')
)
check(
  'і нагадує, що на сайті його ще немає',
  barOf({ status: 'ready', enabled: false }).includes('на сайті банера ще немає'),
  'немає нагадування'
)
check(
  'смужка банера на паузі пропонує «Відновити»',
  missing(barOf({ status: 'paused', enabled: false }), ['Призупинений', 'Відновити']).length === 0
)
check(
  'пігулка стану бере тон свого стану, а не один на всі',
  barOf({}).includes('bg-buy/15') &&
    barOf({ status: 'paused', enabled: false }).includes('bg-warn/15') &&
    barOf({ status: 'unpublished', enabled: false }).includes('bg-danger/15')
)
check(
  'жодна смужка не має порожнього обробника — дії приходять ззовні',
  !/onClick=\{\(\) => \{\}\}/.test(readFileSync('src/features/admin/bannerAds/BannerStateBar.jsx', 'utf8'))
)
check('нова форма не малює порожньої смужки стану', ui.renderStateBar({ banner: null }) === '')

const formSource = readFileSync('src/features/admin/bannerAds/BannerFormPanel.jsx', 'utf8')
check(
  'форма показує стан і дії банера, який редагується',
  formSource.includes('<BannerStateBar') && formSource.includes('onMove={move}')
)
check(
  'дії у формі йдуть через той самий API, що й у списку',
  formSource.includes('actOnBanner(currentId, meta.id)')
)
check(
  'у формі є історія змін цього банера',
  formSource.includes('BannerHistoryDialog') && formSource.includes('onHistory={() => setHistoryOpen(true)}')
)
check(
  'відмова через минулий строк підсвічує саме поле дати завершення',
  /setErrors\(\(prev\) => \(\{ \.\.\.prev, endsAt: message \}\)\)/.test(formSource)
)
check(
  'нова форма не показує порожню смужку стану',
  ui.renderPanel({ bannerId: '' }).includes('Стан банера') === false
)

// ── B3. «Готовий до публікації»: перевірка, а не публікація ───────────────
//
// The gate's verdict can be RECORDED — that is what «Позначити готовим» does —
// and the two things this section proves are the two an owner would be misled
// by: the button must never put anything on the site, and the panel must never
// offer it on a banner the server would refuse it for.

console.log('\nB3. Готовність записується, а не публікується')

const gateNow = Date.parse('2026-12-02T09:00:00Z')
const readyChecklist = publishChecklist(draftForSave, {
  slots,
  settings: settingsRow,
  now: gateNow,
})
const emptyChecklist = publishChecklist(emptyDraft(), { slots, settings: settingsRow, now: gateNow })

check('заповнена форма проходить перевірку готовності', readyChecklist.ready === true, readyChecklist.summary)
check('порожня — ні', emptyChecklist.ready === false, emptyChecklist.summary)

const draftRow = rowOf({ status: 'draft', enabled: false })
const readyRow = rowOf({ status: 'ready', enabled: false, preparedAt: '2026-12-01T10:00:00.000Z' })

const gateDraftHtml = ui.renderGate({ checklist: readyChecklist, banner: draftRow, now: NOW, onPrepare: () => {} })
check(
  'готова чернетка бачить кнопку «Позначити готовим»',
  missing(gateDraftHtml, ['Позначити готовим', 'Банер готовий до публікації']).length === 0,
  missing(gateDraftHtml, ['Позначити готовим']).join(', ')
)
check(
  'і та сама смужка каже, що на сайті його ще немає',
  gateDraftHtml.includes('показ почнеться з кнопки «Опублікувати»'),
  'застереження немає'
)

const gateReadyHtml = ui.renderGate({ checklist: readyChecklist, banner: readyRow, now: NOW, onPrepare: () => {} })
check(
  'у стані «Готовий до публікації» кнопки вже немає — є позначка',
  gateReadyHtml.includes('Позначено готовим') && !gateReadyHtml.includes('Позначити готовим'),
  'кнопка лишилася'
)
check(
  'і пояснює, що запис не виводить банер на сайт',
  gateReadyHtml.includes('На сайті його ще немає'),
  'пояснення немає'
)

const gateNewHtml = ui.renderGate({ checklist: readyChecklist, banner: null, now: NOW, onPrepare: () => {} })
check(
  'незбереженому банеру готовність не записати — кнопки немає',
  !gateNewHtml.includes('Позначити готовим'),
  'кнопка на незбереженому банері'
)

const gateEmptyHtml = ui.renderGate({ checklist: emptyChecklist, banner: draftRow, now: NOW, onPrepare: () => {} })
check(
  'неготовому банеру кнопки немає, зате є перелік із причинами',
  !gateEmptyHtml.includes('Позначити готовим') && gateEmptyHtml.includes('Назва банера обов’язкова'),
  'смужка не та'
)
check(
  'кожна причина названа разом із тим, що треба виправити',
  emptyChecklist.blockers.every((row) => row.message.length > 0),
  emptyChecklist.blockers.filter((row) => !row.message).map((row) => row.key).join(', ')
)

// The sentence after the move, and the line it leaves in the history.
const prepareNotice = actions.actionNotice('prepare', readyRow, NOW)
check(
  'після «позначити готовим» власник читає, що банер готовий',
  prepareNotice.includes('Готовий до публікації') && prepareNotice.includes('Готовність перевірено'),
  prepareNotice
)
check(
  '…і що на сайті його ще немає',
  prepareNotice.includes('на сайті його ще немає'),
  prepareNotice
)
const { historyLabel, bannerStatus: readStatus, BANNER_STATUS: STATUSES } = await import(url('src/lib/bannerSchedule.js'))
check('запис у журналі називається «Готовий до публікації»', historyLabel('prepare') === 'Готовий до публікації')
check('а тон запису — золотий, як у рішення власника', actions.historyTone({ action: 'prepare' }) === 'gold')
check(
  'стан «готовий» не вважається опублікованим',
  readStatus({ status: 'ready', enabled: false }, NOW) === STATUSES.READY
)

const panelSource = readFileSync('src/features/admin/bannerAds/BannerFormPanel.jsx', 'utf8')
check(
  'форма передає готовність тій самій смужці й тому самому API дій',
  panelSource.includes('onPrepare={prepareReady}') &&
    panelSource.includes("move(actionMeta('prepare'))") &&
    panelSource.includes('actOnBanner(currentId, meta.id)')
)
check(
  'після збереження форма не обіцяє показ на сайті для «готового»',
  panelSource.includes('на сайті його ще немає')
)

// ── C. The whole way round, on the real server ────────────────────────────
console.log('\nC. Повний шлях: файл → чернетка → публікація → сайт')

const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1', NODE_ENV: 'production' },
  stdio: ['ignore', 'ignore', 'ignore'],
})

const created = []
const uploadedFiles = []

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

try {
  let up = false
  for (let attempt = 0; attempt < 60 && !up; attempt += 1) {
    try {
      const ping = await fetch(`${BASE}/api/adSlots`)
      up = ping.ok
    } catch {
      await sleep(250)
    }
  }
  if (!up) throw new Error('сервер не піднявся')

  const captcha = await request('/captcha')
  const login = await request('/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
  })
  const token = login.body?.token || ''
  check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

  // Everything that must NOT move during the run.
  const snapshotOf = (state) =>
    JSON.stringify({
      adSlots: state.adSlots,
      categories: state.categories,
      homeCategories: state.homeCategories,
      promotionPricing: state.promotionPricing,
      promotionTariffs: state.promotionTariffs,
      bannerOrders: state.bannerOrders,
      productBanners: state.productBanners,
      orderReceipts: state.orderReceipts,
      paymentRequests: state.paymentRequests,
    })
  const beforeRun = snapshotOf(JSON.parse(BACKUP))

  // The picture, through the very endpoint the field uses.
  const fileBytes = readFileSync('public/favicon-512.png')
  const form = new FormData()
  form.append('file', new Blob([fileBytes], { type: 'image/png' }), 'banner-form-check.png')
  const uploadResponse = await fetch(`${BASE}/api/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  })
  const uploaded = await uploadResponse.json().catch(() => null)
  check('файл банера завантажено (201)', uploadResponse.status === 201 || uploadResponse.status === 200, `код ${uploadResponse.status}`)
  check('сервер повернув адресу файлу', Boolean(uploaded?.url), JSON.stringify(uploaded).slice(0, 120))
  if (uploaded?.url) uploadedFiles.push(String(uploaded.url).replace(/^\//, ''))

  // The draft, built by the form's own module: page → place → picture → period.
  const chosenDraft = {
    ...draftForSave,
    imageUrl: uploaded?.url || '',
    imageWidth: 512,
    imageHeight: 512,
    startsAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    endsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  }
  const draftCheck = problemsOf(chosenDraft, { slots, publish: false, now: Date.now() })
  check('форма не має зауважень до чернетки', draftCheck.ok, JSON.stringify(draftCheck.errors))

  const createdDraft = await request('/banner-form/banners', {
    token,
    method: 'POST',
    body: { ...payloadOf(chosenDraft), publish: false },
  })
  const bannerId = createdDraft.body?.banner?.id || ''
  if (bannerId) created.push(bannerId)
  check('чернетку створено (201)', createdDraft.status === 201, `код ${createdDraft.status} ${JSON.stringify(createdDraft.body?.errors || '')}`)
  check('чернетка не на сайті', createdDraft.body?.banner?.status === 'draft')

  const target = `pageId=${encodeURIComponent(catalogPage.key)}&pageType=${encodeURIComponent(catalogPage.type)}&path=${encodeURIComponent(catalogPage.path)}`
  const liveAfterDraft = await request(`/banner-form/live?${target}`)
  check(
    'на сторінці категорії чернетки немає',
    !Object.keys(liveAfterDraft.body?.banners || {}).length
  )

  // Publish → the banner is on that page, in that place, with that link.
  const published = await request(`/banner-form/banners/${bannerId}/actions/publish`, { token, method: 'POST' })
  check('публікація (200) і статус «активний»', published.body?.banner?.status === 'active', `код ${published.status}`)

  const liveNow = await request(`/banner-form/live?${target}`)
  const liveBanner = liveNow.body?.banners?.catalog || null
  check('банер з’явився саме в місці «каталог — над товарами»', Boolean(liveBanner))
  check(
    'відвідувач бачить картинку й посилання, але не ціну',
    liveBanner?.imageUrl === chosenDraft.imageUrl &&
      String(liveBanner?.href).includes('shop.example/boxes') &&
      !('price' in (liveBanner || {}))
  )
  const otherPage = `pageId=${encodeURIComponent(homePage.key)}&pageType=${encodeURIComponent(homePage.type)}&path=${encodeURIComponent(homePage.path)}`
  const liveOnHome = await request(`/banner-form/live?${otherPage}`)
  check('на головній цього банера немає', !liveOnHome.body?.banners?.catalog)

  // ── A second banner whose period runs out while the check waits ─────
  //
  // The site must drop it WITHOUT anybody pressing anything: the end date is a
  // fact, not a button. So the second banner is published with an end two
  // seconds ahead, is checked to be on the page, and is checked again after it
  // has passed — this is the only way to prove the clock and not a status word.
  const soonDraft = {
    ...chosenDraft,
    slotKey: 'catalog_grid',
    title: 'Короткий банер — 2 секунди',
    endsAt: new Date(Date.now() + 2500).toISOString(),
  }
  const soonCreated = await request('/banner-form/banners', {
    token,
    method: 'POST',
    body: { ...payloadOf(soonDraft), publish: true },
  })
  const soonId = soonCreated.body?.banner?.id || ''
  if (soonId) created.push(soonId)
  check(
    'другий банер опубліковано на місце «усередині сітки»',
    soonCreated.status === 201 && soonCreated.body?.banner?.status === 'active',
    `код ${soonCreated.status} ${JSON.stringify(soonCreated.body?.errors || '')}`
  )
  const liveSoon = await request(`/banner-form/live?${target}`)
  check('він справді на сторінці, поки строк не минув', liveSoon.body?.banners?.catalog_grid?.id === soonId)

  await sleep(3200)
  const liveAfterExpiry = await request(`/banner-form/live?${target}`)
  check(
    'коли строк минув, сайт знімає банер сам — без жодної дії в панелі',
    !liveAfterExpiry.body?.banners?.catalog_grid
  )
  check(
    'перший банер на своєму місці лишився',
    liveAfterExpiry.body?.banners?.catalog?.id === bannerId
  )

  // Extending the period brings it back without a second row.
  const extended = await request(`/banner-form/banners/${soonId}`, {
    token,
    method: 'PATCH',
    body: { endsAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString() },
  })
  check('продовження строку повертає банер у «активний»', extended.body?.banner?.status === 'active')
  const liveAgain = await request(`/banner-form/live?${target}`)
  check('банер знову на сторінці', liveAgain.body?.banners?.catalog_grid?.id === soonId)

  // Pause → gone, resume → back.
  const paused = await request(`/banner-form/banners/${bannerId}/actions/pause`, { token, method: 'POST' })
  check('пауза прибирає банер зі сторінки', paused.body?.banner?.status === 'paused')
  check(
    'на паузі сайт його не показує',
    !(await request(`/banner-form/live?${target}`)).body?.banners?.catalog
  )
  const resumed = await request(`/banner-form/banners/${bannerId}/actions/resume`, { token, method: 'POST' })
  check('відновлення повертає банер на сайт', resumed.body?.banner?.status === 'active')

  // A place from another page is refused with the message the picker prevents.
  const wrongPlace = await request(`/banner-form/banners/${bannerId}`, {
    token,
    method: 'PATCH',
    body: { slotKey: 'home_top' },
  })
  check('чуже місце відхилено сервером (400)', wrongPlace.status === 400, `код ${wrongPlace.status}`)
  check('відмова називає саме поле «місце»', Boolean(wrongPlace.body?.errors?.slotKey))

  // The history keeps every move the form made.
  const history = await request(`/banner-form/banners/${bannerId}/history`, { token })
  const actions = (history.body?.history || []).map((entry) => entry.action)
  check(
    'історія містить створення, публікацію, паузу й відновлення',
    ['created', 'publish', 'pause', 'resume'].every((action) => actions.includes(action)),
    actions.join(', ')
  )
  const soonHistory = await request(`/banner-form/banners/${soonId}/history`, { token })
  check(
    'історія другого банера пам’ятає зміну строку',
    (soonHistory.body?.history || []).some(
      (entry) =>
        entry.action === 'updated' &&
        (entry.changes || []).some((change) => change.field === 'endsAt')
    ),
    (soonHistory.body?.history || []).map((entry) => entry.action).join(', ')
  )
  check(
    'банер у списку «Усі банери» — зі своїм місцем і сторінкою',
    (() => {
      const listRows = createdDraft.body?.banner
      return Boolean(listRows?.slotName) && listRows?.pageId === catalogPage.key
    })()
  )

  // ── C2. «Готовий до публікації»: перевірка, яку видно на живому сервері ──
  //
  // The one claim this section has to prove is the one an owner could be misled
  // by: recording the gate's verdict does NOT put anything on a page, and the
  // record stops claiming it the moment the facts behind it change.
  console.log('\nC2. Готовність на живому сервері')

  const readyDraft = {
    ...chosenDraft,
    pageId: homePage.key,
    pageType: homePage.type,
    pagePath: homePage.path,
    pageLabel: homePage.label || '',
    parentCategoryLabel: '',
    slotKey: 'home_top',
    title: 'Готовність — перевірка на сервері',
  }
  const readyCreated = await request('/banner-form/banners', {
    token,
    method: 'POST',
    body: { ...payloadOf(readyDraft), publish: false },
  })
  const readyId = readyCreated.body?.banner?.id || ''
  if (readyId) created.push(readyId)
  check('третю чернетку створено', readyCreated.status === 201 && readyCreated.body?.banner?.status === 'draft', `код ${readyCreated.status}`)

  const preparedOnce = await request(`/banner-form/banners/${readyId}/actions/prepare`, { token, method: 'POST' })
  check('«позначити готовим» записує стан «Готовий до публікації»', preparedOnce.body?.banner?.status === 'ready', `код ${preparedOnce.status} ${JSON.stringify(preparedOnce.body?.errors || '')}`)
  check('і картка бачить готовність числом', preparedOnce.body?.readiness?.ok === true, JSON.stringify(preparedOnce.body?.readiness || {}).slice(0, 120))

  const liveReady = await request(`/banner-form/live?pageId=${encodeURIComponent(homePage.key)}&pageType=${encodeURIComponent(homePage.type)}&path=${encodeURIComponent(homePage.path)}`)
  check('на сайті після цього НЕ з’явилося нічого', !Object.keys(liveReady.body?.banners || {}).length, JSON.stringify(liveReady.body?.banners || {}))

  const reopened = await request('/banner-form/banners', { token })
  const reopenedRow = (reopened.body?.banners || []).find((row) => String(row.id) === String(readyId))
  check('банер зберігся між відкриттями — «Готовий до публікації»', reopenedRow?.status === 'ready', String(reopenedRow?.status))

  const preparedHistory = await request(`/banner-form/banners/${readyId}/history`, { token })
  check(
    'у журналі є рядок «Готовий до публікації»',
    (preparedHistory.body?.history || []).some(
      (entry) => entry.action === 'prepare' && entry.label === 'Готовий до публікації'
    ),
    (preparedHistory.body?.history || []).map((entry) => entry.action).join(', ')
  )

  // The facts behind the verdict go away → the verdict goes with them.
  const broken = await request(`/banner-form/banners/${readyId}`, { token, method: 'PATCH', body: { href: '' } })
  check('правка, що ламає умову, повертає стан у «Чернетку»', broken.body?.banner?.status === 'draft', String(broken.body?.banner?.status))
  check('і про це сказано окремо', broken.body?.readyDropped === true)
  check('на сайті його так і немає', !Object.keys((await request(`/banner-form/live?pageId=${encodeURIComponent(homePage.key)}&pageType=${encodeURIComponent(homePage.type)}&path=${encodeURIComponent(homePage.path)}`)).body?.banners || {}).length)

  // Restoring the fact does not re-record the verdict by itself: the check is
  // the owner's click, exactly like а publication.
  const restoredHref = await request(`/banner-form/banners/${readyId}`, {
    token,
    method: 'PATCH',
    body: { href: 'shop.example/boxes' },
  })
  check('виправлення не робить банер «готовим» саме по собі', restoredHref.body?.banner?.status === 'draft', String(restoredHref.body?.banner?.status))
  check('але перевірка вже не має зауважень', restoredHref.body?.banner?.readiness?.ok === true, JSON.stringify(restoredHref.body?.banner?.readiness || {}).slice(0, 120))

  const publishedReady = await request(`/banner-form/banners/${readyId}/actions/publish`, { token, method: 'POST' })
  check('публікація проходить — і лише тепер банер на сайті', publishedReady.body?.banner?.status === 'active', String(publishedReady.body?.banner?.status))

  const preparedLive = await request(`/banner-form/banners/${readyId}/actions/prepare`, { token, method: 'POST' })
  check('на опублікованому банері «позначити готовим» відхилено (400)', preparedLive.status === 400, `код ${preparedLive.status}`)
  check(
    'і банер не зник із сайту від цієї відмови',
    (await request(`/banner-form/banners`, { token })).body?.banners?.find((row) => String(row.id) === String(readyId))?.status === 'active'
  )

  // Nothing else moved.
  const afterRun = snapshotOf(JSON.parse(readFileSync(DB_PATH, 'utf8')))
  check('місця, категорії, ціни, замовлення, квитанції й VIP/ТОП не змінилися', beforeRun === afterRun)
  check(
    'нових рекламних місць не створено',
    JSON.parse(readFileSync(DB_PATH, 'utf8')).adSlots.length === (db.adSlots || []).length
  )
} finally {
  server.kill()
  await sleep(400)
  writeFileSync(DB_PATH, BACKUP)
  uploadedFiles.forEach((relative) => {
    const target = resolve(ROOT, relative)
    if (existsSync(target)) {
      try {
        unlinkSync(target)
      } catch {
        // A file that cannot be removed is reported by the line below.
        console.log(`    · не вдалося прибрати ${relative}`)
      }
    }
  })
}

console.log('')
if (failures) {
  console.log(`ПРОВАЛЕНО: ${failures}`)
  process.exitCode = 1
} else {
  console.log('Усі перевірки пройдено.')
}
console.log(`(тестові банери: ${created.length}; картинок прибрано: ${uploadedFiles.length}; db.json повернуто як був)`)
