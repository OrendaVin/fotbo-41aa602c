// ── ОБРАНА СТОРІНКА БАНЕРА — ПРИЙМАЛЬНА ПЕРЕВІРКА ЗБЕРЕЖЕННЯ ───────────────
//
//   node scripts/banner-form-page-persist-check.mjs
//
// Завдання 2, частина 2: форма банера — компактна чорно-золота оболонка, а
// вибір сторінки не просто показано, а ЗБЕРЕЖЕНО. Перша частина довела, що
// список сторінок справжній і пошук працює (banner-page-picker-check.mjs). Ця
// перевірка про те, що стається ПІСЛЯ натискання «Обрати»:
//
//   1. ВИБІР ПЕРЕТВОРЮЄТЬСЯ НА П'ЯТЬ ПОЛІВ. Не лише адреса й тип, а й назва
//      сторінки та гілка каталогу — те саме, що власник бачив у рядку.
//   2. СЕРВЕР ЦЕ ЗБЕРІГАЄ. Той самий модуль, який пише db.json
//      (server-banner-form.js), отримує вибір і кладе його в рядок банера.
//   3. ФОРМА ВІДКРИВАЄТЬСЯ ЗНОВУ З ТИМ САМИМ ВИБОРОМ. Рядок із бази → чернетка
//      → ті самі п'ять полів; нічого не втрачено й не переплутано.
//   4. СТОРІНКА, ЯКОЇ ВЖЕ НЕМАЄ В СПИСКУ, не стає порожнім полем: збережена
//      назва лишається, і форма каже про це одним реченням.
//   5. ІСТОРІЯ ЧИТАБЕЛЬНА. Переїзд банера на іншу сторінку пише в журнал
//      «Сторінка» й «Адреса сторінки», а не ще й дві похідні назви.
//   6. ТАБЛИЦЯ БАНЕРІВ ДРУКУЄ НАЗВУ, А НЕ АДРЕСУ З ВІДСОТКАМИ:
//      «Каталог · Одяг · Кросівки», а для старого рядка без назв — адресу.
//   7. ОБОЛОНКА МАЛЮЄТЬСЯ: справжній BannerFormPanel рендериться (заголовок,
//      вибір сторінки, макет, параметри, дві кнопки рішення) і не тягне
//      горизонтальної прокрутки на телефоні.
//
// НІЧОГО НЕ ПИШЕ. Серверні функції викликаються на КОПІЇ db.json у пам'яті, а
// writeDb не викликається взагалі: справжня база лишається байт у байт такою,
// якою була — це перевіряється в кінці. Мережа не потрібна.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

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
const note = (line) => console.log(`    · ${line}`)

const url = (file) => pathToFileURL(resolve(ROOT, file)).href

// The owner's database, read once and never written: everything below happens on
// a copy, and the last check compares this text with the file on disk.
const DB_TEXT = readFileSync('db.json', 'utf8')
const db = JSON.parse(DB_TEXT)

// ── The real pages, exactly as the panel builds them ───────────────────────
//
// The route list lives in JSX, so the page registry is assembled the way the app
// assembles it: router.jsx hands its routes over, sitePages derives the pages.
const bundleDir = mkdtempSync(join(tmpdir(), 'banner-page-persist-'))
const entryFile = join(bundleDir, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { SITE_PAGES } from ${JSON.stringify(resolve(ROOT, 'src/app/router.jsx'))}
import { registerSiteRoutes, getSitePages } from ${JSON.stringify(resolve(ROOT, 'src/lib/sitePages.js'))}
import BannerFormPanel from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerFormPanel.jsx'))}

registerSiteRoutes(SITE_PAGES)

export const pages = getSitePages()
export const drawForm = () =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={['/admin/banner-ads/banners/form']}>
      <BannerFormPanel />
    </MemoryRouter>
  )
`
)
const bundleFile = resolve(ROOT, 'tmp/.banner-page-persist-bundle.mjs')
await build({
  entryPoints: [entryFile],
  bundle: true,
  outfile: bundleFile,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  jsx: 'automatic',
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': 'production' },
})
const ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)
const pages = ui.pages

const { buildPagePickerIndex } = await import(url('src/features/admin/bannerAds/pagePickerIndex.js'))
const {
  draftFromBanner,
  emptyDraft,
  pageFieldsOf,
  pageSummaryOf,
  payloadOf,
  placeGroups,
  problemsOf,
} = await import(url('src/features/admin/bannerAds/bannerFormDraft.js'))
const { BANNER_HISTORY_FIELDS, bannerPageText } = await import(url('src/lib/bannerSchedule.js'))
const { bannerPageOf } = await import(url('src/features/admin/bannerAds/bannerStatusActions.js'))
const { buildAdSlotRegistry } = await import(url('src/lib/adSlotRegistry.js'))
const server = await import(url('server-banner-form.js'))

const index = buildPagePickerIndex(pages)
const slots = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] }).slots
const settings = (db.bannerFormSettings || [])[0] || null

const sectionOf = (path) => {
  const query = String(path || '').split('?')[1] || ''
  return query ? String(new URLSearchParams(query).get('category') || '') : ''
}

const categoryPage =
  index.options.find((option) => option.type === 'category' && sectionOf(option.path) === 'clothing') ||
  index.options.find((option) => option.type === 'category') ||
  null
const subcategoryPage =
  index.options.find(
    (option) => option.type === 'subcategory' && sectionOf(option.path) === (categoryPage?.section || '')
  ) ||
  index.options.find((option) => option.type === 'subcategory') ||
  null

// ── 1. A chosen page → five stored fields ─────────────────────────────────
console.log('\n1. Вибір сторінки стає п’ятьма полями')

const categoryFields = pageFieldsOf(categoryPage?.raw, index)
const subFields = pageFieldsOf(subcategoryPage?.raw, index)

check(
  `категорія «${categoryPage?.own}» зберігає ключ, тип, адресу, назву й гілку`,
  Boolean(categoryPage) &&
    categoryFields.pageId === categoryPage.id &&
    categoryFields.pageType === categoryPage.type &&
    categoryFields.pagePath === categoryPage.path &&
    categoryFields.pageLabel === categoryPage.own &&
    categoryFields.parentCategoryLabel === categoryPage.branch.join(' · '),
  JSON.stringify(categoryFields)
)
note(`зберігається: ${categoryFields.parentCategoryLabel} · ${categoryFields.pageLabel} — ${categoryFields.pagePath}`)

check(
  `підкатегорія «${subcategoryPage?.own}» зберігає свою гілку, а не саму себе`,
  Boolean(subcategoryPage) &&
    subFields.pageLabel === subcategoryPage.own &&
    subFields.parentCategoryLabel === subcategoryPage.branch.join(' · ') &&
    subFields.parentCategoryLabel !== subFields.pageLabel,
  JSON.stringify(subFields)
)
note(`зберігається: ${subFields.parentCategoryLabel} · ${subFields.pageLabel} — ${subFields.pagePath}`)

check(
  'сторінка без гілки не вигадує батьківську категорію',
  (() => {
    const plain = index.options.find((option) => !option.branch.length && option.adEnabled)
    if (!plain) return true
    return pageFieldsOf(plain.raw, index).parentCategoryLabel === ''
  })()
)
check(
  'вибір без сторінки не кладе в банер чужих назв',
  (() => {
    const empty = pageFieldsOf(null, index)
    return (
      empty.pageId === '' &&
      empty.pagePath === '' &&
      empty.pageLabel === '' &&
      empty.parentCategoryLabel === ''
    )
  })(),
  JSON.stringify(pageFieldsOf(null, index))
)
check(
  'те саме зберігає те, що посилає форма (payloadOf)',
  (() => {
    const payload = payloadOf({ ...emptyDraft(), ...subFields })
    return (
      payload.pageId === subFields.pageId &&
      payload.pageType === subFields.pageType &&
      payload.pagePath === subFields.pagePath &&
      payload.pageLabel === subFields.pageLabel &&
      payload.parentCategoryLabel === subFields.parentCategoryLabel
    )
  })()
)

// ── 2. The server stores it ────────────────────────────────────────────────
console.log('\n2. Сервер кладе вибір у рядок банера')

// A copy of the owner's base. `writeDb` is never called: these functions mutate
// the object they are handed, and the object is ours.
const scratch = JSON.parse(DB_TEXT)
const before = JSON.stringify(scratch)

const draft = { ...emptyDraft(), title: 'Перевірка збереження сторінки', ...subFields }
const group = placeGroups(slots, draft)
draft.slotKey = group.drawn[0]?.key || ''
const validation = problemsOf(draft, { slots, settings, publish: false })
check(
  'чернетка з обраною сторінкою проходить перевірку форми',
  validation.ok,
  JSON.stringify(validation.errors)
)

const created = server.createBanner(scratch, payloadOf(draft), { now: Date.parse('2026-12-01T09:00:00Z') })
check('сервер створив банер', Boolean(created?.row) && !created.error, created?.error || '')
const saved = created?.row || {}
check(
  'у збереженому рядку є назва сторінки та її гілка',
  saved.pageLabel === subFields.pageLabel &&
    saved.parentCategoryLabel === subFields.parentCategoryLabel &&
    saved.pageId === subFields.pageId &&
    saved.pagePath === subFields.pagePath,
  JSON.stringify({
    pageId: saved.pageId,
    pagePath: saved.pagePath,
    pageLabel: saved.pageLabel,
    parentCategoryLabel: saved.parentCategoryLabel,
  })
)
check(
  'рядок у базі справді несе ці поля (не лише відповідь екрана)',
  (() => {
    const row = (scratch.adBanners || []).find((one) => String(one.id) === String(saved.id))
    return Boolean(row) && row.pageLabel === subFields.pageLabel && row.parentCategoryLabel === subFields.parentCategoryLabel
  })()
)
check(
  'сторінку збережено в тому вигляді, у якому її бачив власник',
  bannerPageOf(saved).name === `${subFields.parentCategoryLabel} · ${subFields.pageLabel}`,
  bannerPageOf(saved).name
)
check(
  'банерна таблиця друкує цю саму назву (а не адресу з відсотками)',
  bannerPageText(saved) === bannerPageOf(saved).name,
  `${bannerPageText(saved)} / ${bannerPageOf(saved).name}`
)

// ── 3. Reopening the form keeps the choice ────────────────────────────────
console.log('\n3. Форма відкривається знову з тим самим вибором')

const reopened = draftFromBanner(saved)
check(
  'рядок із бази → чернетка: усі п’ять полів на місці',
  reopened.pageId === subFields.pageId &&
    reopened.pageType === subFields.pageType &&
    reopened.pagePath === subFields.pagePath &&
    reopened.pageLabel === subFields.pageLabel &&
    reopened.parentCategoryLabel === subFields.parentCategoryLabel,
  JSON.stringify({
    pageId: reopened.pageId,
    pageLabel: reopened.pageLabel,
    parentCategoryLabel: reopened.parentCategoryLabel,
  })
)
const summary = pageSummaryOf(reopened, index)
check(
  'форма впізнає сторінку у списку сайту й показує ту саму гілку',
  Boolean(summary) && summary.known && summary.label === bannerPageOf(saved).name,
  summary?.label
)
check(
  'повторне збереження не змінює вибір (нічого не «переїжджає»)',
  (() => {
    const again = payloadOf(reopened)
    return (
      again.pageId === subFields.pageId &&
      again.pageLabel === subFields.pageLabel &&
      again.parentCategoryLabel === subFields.parentCategoryLabel
    )
  })()
)

// ── 4. A page the site no longer lists ────────────────────────────────────
console.log('\n4. Сторінка, якої вже немає в списку')

const ghost = {
  ...saved,
  pageId: 'category-that-left-the-catalogue',
  pagePath: '/catalog?category=left',
  pageLabel: 'Знятий розділ',
  parentCategoryLabel: 'Каталог',
}
check(
  'назва збереженої сторінки не зникає разом зі сторінкою',
  bannerPageOf(ghost).name === 'Каталог · Знятий розділ',
  bannerPageOf(ghost).name
)
const ghostSummary = pageSummaryOf(draftFromBanner(ghost), index)
check(
  'форма каже, що сторінки немає в списку, і не показує порожнє поле',
  Boolean(ghostSummary) &&
    ghostSummary.known === false &&
    ghostSummary.label === 'Каталог · Знятий розділ',
  JSON.stringify(ghostSummary && { known: ghostSummary.known, label: ghostSummary.label })
)
check(
  'порожній вибір не вигадує сторінки',
  pageSummaryOf(emptyDraft(), index) === null
)

// ── 5. The history stays readable ─────────────────────────────────────────
console.log('\n5. Історія переїзду на іншу сторінку')

const moved = server.updateBanner(
  scratch,
  saved.id,
  payloadOf({ ...draft, ...categoryFields }),
  { now: Date.parse('2026-12-01T10:00:00Z') }
)
check('сервер прийняв переїзд', Boolean(moved?.row) && !moved.error, moved?.error || '')
const changedFields = (moved?.changed || []).map((entry) => entry.field)
check(
  'журнал пише сторінку та адресу, а не ще й дві похідні назви',
  changedFields.includes('pageId') &&
    changedFields.includes('pagePath') &&
    !changedFields.includes('pageLabel') &&
    !changedFields.includes('parentCategoryLabel'),
  changedFields.join(', ')
)
check(
  'похідні назви справді виключені зі списку полів історії',
  !BANNER_HISTORY_FIELDS.includes('pageLabel') &&
    !BANNER_HISTORY_FIELDS.includes('parentCategoryLabel'),
  BANNER_HISTORY_FIELDS.join(', ')
)
check(
  'після переїзду банер називає нову сторінку',
  (moved?.row?.pageLabel === categoryFields.pageLabel) &&
    bannerPageOf(moved.row).name === `${categoryFields.parentCategoryLabel} · ${categoryFields.pageLabel}`,
  bannerPageOf(moved?.row || {}).name
)
check(
  'історія банера поповнилася одним записом',
  (scratch.bannerHistory || []).filter((entry) => String(entry.bannerId) === String(saved.id)).length >= 2
)

// ── 6. An old row without names still reads ───────────────────────────────
console.log('\n6. Старі рядки без назв сторінок')

check(
  'рядок лише з адресою показує адресу',
  bannerPageOf({ pageId: 'catalog-category-boxes', pagePath: '/catalog?category=boxes' }).name ===
    '/catalog?category=boxes'
)
check(
  'рядок без сторінки взагалі — «Увесь сайт», як і раніше',
  bannerPageOf({}).name === 'Увесь сайт'
)
check(
  'рядок на всі сторінки типу не вдає одну сторінку',
  bannerPageOf({ pageId: 'type:listing' }).name.toLowerCase().includes('оголошення')
)

// ── 7. The shell draws ────────────────────────────────────────────────────
console.log('\n7. Оболонка форми')

const html = ui.drawForm()
const needed = [
  'Новий банер',
  'Крок 01 · Сторінка розміщення',
  'Де стоїть банер',
  'Пошук за назвою',
  'Назва банера',
  'Посилання банера',
  'Зберегти чернетку',
  'Опублікувати',
]
const missing = needed.filter((needle) => !html.includes(needle))
check('форма малює заголовок, вибір сторінки, поля й дві кнопки', missing.length === 0, missing.join(', '))
check(
  'жодного hex-кольору в розмітці — лише токени системи',
  !/#[0-9a-fA-F]{6}/.test(html.replace(/&#x27;/g, "'"))
)
check(
  'немає фіксованої ширини, ширшої за телефон',
  !/\bw-\[(?:3[89]\d|[4-9]\d\d|\d{4,})px\]/.test(html) && !/min-w-\[\d{2,}rem\]/.test(html)
)
check('форма не тягне горизонтальної прокрутки файлу', !/overflow-x/.test(html))

// ── 8. The owner's base is untouched ──────────────────────────────────────
console.log('\n8. Робоча база не змінена')

check('db.json байт у байт такий, як був', readFileSync('db.json', 'utf8') === DB_TEXT)
check('перевірка працювала на копії, а не на робочій базі', before !== JSON.stringify(scratch))
note('копія в пам’яті змінена навмисно — жоден рядок не записано у файл')

// ── The verdict ────────────────────────────────────────────────────────────
console.log('')
if (failures) {
  console.log(`Перевірок не пройдено: ${failures}`)
  process.exit(1)
}
console.log('Усі перевірки пройдено.')
