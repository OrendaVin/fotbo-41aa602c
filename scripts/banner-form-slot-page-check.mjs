// ── ФОРМА БАНЕРА, КРОК 02: РЕКЛАМНЕ МІСЦЕ ОБРАНОЇ СТОРІНКИ — ПРИЙМАЛЬНА ПЕРЕВІРКА
//
//   node scripts/banner-form-slot-page-check.mjs
//
// Частина 2 із 8: після вибору сторінки форма пропонує лише ті рекламні місця,
// які справді стоять на цій сторінці. Перевіряється те, на що власник спирається:
//
//   1. СТОРІНКИ НЕ ОБРАНО → ПОЛЕ ЗАКРИТЕ. Воно є на екрані (з підписом
//      «Рекламне місце»), але недоступне, з причиною під ним, і жодного місця не
//      пропонує: обрати можна лише те, що сторінка малює.
//   2. ОБРАНО СТОРІНКУ → ЛИШЕ ЇЇ МІСЦЯ. Рядки беруться з того самого правила,
//      яким сервер перевіряє збереження (slotsForPage / validateBannerDraft):
//      місце іншої сторінки в списку не з'являється жодного разу.
//   3. КОЖЕН РЯДОК НАЗИВАЄ ТРИ РЕЧІ: назву місця, розташування на сторінці й
//      сторінку, якій воно належить, — плюс три реальні розміри.
//   4. ПОШУК. Знаходить за назвою, за розташуванням і за ключем; кілька слів
//      звужують, а не розширюють; порожній запит показує все. Поле пошуку є там,
//      де списку справді багато (3+ місця), і його немає над двома рядками.
//   5. СТОРІНКА БЕЗ МІСЦЬ каже про це одним реченням, а не порожнечею.
//   6. ЗБЕРЕЖЕНЕ МІСЦЕ, ЯКОГО СТОРІНКА ВЖЕ НЕ ПРОПОНУЄ, не зникає мовчки: форма
//      лишає його в чернетці й пише, що треба обрати інше.
//   7. РЕДАГУВАННЯ БАНЕРА. Збережений рядок → чернетка → те саме місце в списку
//      тієї самої сторінки (draftFromBanner + placeGroups).
//   8. ЧУЖЕ МІСЦЕ НЕ ЗБЕРЕЖЕТЬСЯ. Валідатор відмовляє: «Це місце не стоїть на
//      вибраній сторінці».
//
// НІЧОГО НЕ ПИШЕ: db.json читається один раз і в кінці порівнюється байт у байт.
// Мережа не потрібна.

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

// The owner's database, read once and never written.
const DB_TEXT = readFileSync('db.json', 'utf8')
const db = JSON.parse(DB_TEXT)

// ── The real places, exactly as the form receives them ─────────────────────
//
// `bannerFormOptions` is the function behind GET /api/banner-form/options: the
// registry overlaid by the owner's rows in db.json. The check therefore works on
// what the panel really gets, not on a fixture.
const { bannerFormOptions } = await import(url('server-banner-form.js'))
const options = bannerFormOptions(db)
const slots = options.slots

console.log(`\nМісця з реєстру: ${slots.length}`)

const { placeGroups, placesForDraft, slotIsDrawn } = await import(
  url('src/features/admin/bannerAds/bannerFormDraft.js')
)
const { draftFromBanner } = await import(url('src/features/admin/bannerAds/bannerFormDraft.js'))
const { slotServesPage, validateBannerDraft } = await import(url('src/lib/bannerSchedule.js'))

// ── The component, rendered for real ──────────────────────────────────────
//
// The picker is JSX, so it is bundled and rendered to markup. Props come from a
// JSON file written next to it, so the check feeds the component the SAME rows
// the API answered with.

const bundleDir = mkdtempSync(join(tmpdir(), 'banner-slot-page-'))
const dataFile = join(bundleDir, 'slots.json')
writeFileSync(dataFile, JSON.stringify({ slots: JSON.parse(JSON.stringify(slots)) }))
const entryFile = join(bundleDir, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import BannerSlotPicker, { matchesQuery } from ${JSON.stringify(
    resolve(ROOT, 'src/features/admin/bannerAds/BannerSlotPicker.jsx')
  )}

const { slots } = JSON.parse(readFileSync(${JSON.stringify(dataFile)}, 'utf8'))

export const draw = (props) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <BannerSlotPicker slots={slots} {...props} />
    </MemoryRouter>
  )
export { matchesQuery }
`
)
const bundleFile = resolve(ROOT, 'tmp/.banner-slot-page-bundle.mjs')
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

const CATALOG_PAGE = { pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', pageLabel: 'Каталог' }
const HOME_PAGE = { pageId: 'home', pageType: 'home', pagePath: '/', pageLabel: 'Головна' }
const LISTING_PAGE = {
  pageId: 'listing',
  pageType: 'listing',
  pagePath: '/listing/:id',
  pageLabel: 'Сторінка оголошення',
}

// ── 1. No page chosen: the field is there, and it is closed ───────────────
console.log('\n1. Сторінку не обрано')
const blank = ui.draw({ draft: {}, pageSummary: null })
check('поле «Рекламне місце» є на екрані', blank.includes('Рекламне місце'))
check('поле недоступне (disabled)', /<input[^>]*disabled/.test(blank), 'немає disabled у полі')
check(
  'під полем сказано причину',
  blank.includes('Спершу оберіть сторінку вище'),
  'немає підказки'
)
check('жодного місця не пропонується', !blank.includes('Головна — під банером'))
check('немає поля пошуку', !blank.includes('type="search"'))

// ── 2. A page chosen: only its places ─────────────────────────────────────
console.log('\n2. Сторінка «Каталог» → лише її місця')
const catalogSlots = placesForDraft(slots, CATALOG_PAGE)
// Rows the owner may actually CHOOSE: a place no page draws is listed at the
// bottom as a sentence, never as a row (see «Не показано» in the component).
const catalogRows = catalogSlots.filter((slot) => slotIsDrawn(slot))
const foreign = slots.filter(
  (slot) => !slotServesPage(slot, { pageId: CATALOG_PAGE.pageId, pageType: CATALOG_PAGE.pageType, path: CATALOG_PAGE.pagePath })
)
note(`на сторінці: ${catalogSlots.map((slot) => slot.name).join(' · ')}`)
note(`рядків для вибору: ${catalogRows.map((slot) => slot.name).join(' · ')}`)
note(`належать іншим сторінкам: ${foreign.map((slot) => slot.name).join(' · ')}`)

const catalog = ui.draw({ draft: CATALOG_PAGE, pageSummary: { label: 'Каталог' } })
check('кожне місце сторінки показане', catalogSlots.every((slot) => catalog.includes(slot.name)))
check(
  'жодне чуже місце не показане',
  foreign.every((slot) => !catalog.includes(`>${slot.name}<`)),
  foreign.filter((slot) => catalog.includes(`>${slot.name}<`)).map((slot) => slot.name).join(', ')
)
check(
  'рядок називає сторінку, якій належить місце',
  catalog.includes('Сторінка:') && catalog.includes('Каталог')
)
check(
  'рядок називає розташування',
  catalogRows.every((slot) => catalog.includes(slot.positionLabel)),
  catalogRows.filter((slot) => !catalog.includes(slot.positionLabel)).map((slot) => slot.name).join(', ')
)
check('рядок називає розміри', catalog.includes('Desktop') && catalog.includes('Mobile'))

// The list is a radio group: every row is choosable, exactly one is marked.
const radios = (catalog.match(/role="radio"/g) || []).length
check(
  'рядків у списку — стільки, скільки місць сторінка справді малює',
  radios === catalogRows.length,
  `${radios} рядків проти ${catalogRows.length} місць`
)

// ── 3. Search ─────────────────────────────────────────────────────────────
console.log('\n3. Пошук серед місць')
const { matchesQuery } = ui
check('поле пошуку є, коли місць багато (3)', catalog.includes('type="search"'))

// The word «каталог» is in the names of the catalogue bands, and it is the
// PAGE's name too — a place may be written differently, so the expected rows are
// derived, not assumed.
const named = catalogRows.filter((slot) => matchesQuery(slot, 'каталог'))
check(
  'слово «каталог» знаходить саме ті місця, у назві яких воно є',
  named.length > 0 && named.every((slot) => /каталог/i.test(slot.name)),
  named.map((slot) => slot.name).join(', ')
)
const byPosition = catalogRows.filter((slot) => matchesQuery(slot, 'сітк'))
check(
  'слово «сітк» знаходить місце «усередині сітки»',
  byPosition.length === 1 && /сітк/i.test(byPosition[0].positionLabel),
  byPosition.map((slot) => slot.name).join(', ')
)
const narrowed = catalogRows.filter((slot) => matchesQuery(slot, 'каталог сітк'))
check('два слова звужують, а не розширюють', narrowed.length === 1, `${narrowed.length}`)
check('порожній запит показує все', catalogSlots.every((slot) => matchesQuery(slot, '')))
check('вигаданого слова не знаходить ніщо', catalogSlots.every((slot) => !matchesQuery(slot, 'zzz')))

const twoRowPage = ui.draw({ draft: LISTING_PAGE, pageSummary: { label: 'Сторінка оголошення' } })
check(
  'над двома рядками поля пошуку немає — воно зайве',
  !twoRowPage.includes('type="search"'),
  'поле пошуку намальоване над коротким списком'
)

// ── 4. A page without places ──────────────────────────────────────────────
console.log('\n4. Сторінка без місць')
const emptyType = 'page-without-places'
const empty = ui.draw({
  draft: { pageId: emptyType, pageType: emptyType, pagePath: '/nowhere' },
  pageSummary: { label: 'Сторінка без позицій' },
})
check(
  'сказано, що місць немає',
  empty.includes('немає рекламних місць'),
  'немає речення про порожню сторінку'
)
check('жодного рядка не намальовано', !empty.includes('role="radio"'))

// ── 5. A stored place the page no longer offers ───────────────────────────
console.log('\n5. Збережене місце, якого сторінка вже не пропонує')
const staleDraft = { ...CATALOG_PAGE, slotKey: 'home_top' }
const stale = ui.draw({ draft: staleDraft, pageSummary: { label: 'Каталог' } })
check(
  'збережене місце не зникає мовчки',
  stale.includes('більше не пропонується'),
  'немає попередження про збережене місце'
)

// ── 6. Editing a banner: the stored place comes back ──────────────────────
console.log('\n6. Редагування збереженого банера')
const storedRow = {
  id: 'check-1',
  title: 'Перевірка',
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  pageLabel: 'Каталог',
  parentCategoryLabel: '',
  slotKey: 'catalog_grid',
  status: 'draft',
}
const editDraft = draftFromBanner(storedRow)
check('сторінку відновлено', editDraft.pageType === 'catalog' && editDraft.pageId === 'catalog')
check('місце відновлено', editDraft.slotKey === 'catalog_grid')
const editGroups = placeGroups(slots, editDraft)
check(
  'відновлене місце є серед місць цієї сторінки',
  editGroups.drawn.some((slot) => slot.key === 'catalog_grid')
)
const editMarkup = ui.draw({ draft: editDraft, pageSummary: { label: 'Каталог' } })
check('рядок обраного місця позначений', /aria-checked="true"/.test(editMarkup))

// ── 7. A place of another page cannot be saved ────────────────────────────
console.log('\n7. Чуже місце не збережеться')
const refused = validateBannerDraft(
  { title: 'Перевірка', pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', slotKey: 'home_top' },
  { slots }
)
check(
  'валідатор відмовляє чужому місцю',
  /не стоїть на вибраній сторінці/.test(refused.errors.slotKey || ''),
  refused.errors.slotKey || 'помилки немає'
)
const missing = validateBannerDraft({ title: 'Перевірка', pageId: 'catalog', pageType: 'catalog' }, { slots })
check(
  'без місця зберегти не можна',
  /Оберіть рекламне місце/.test(missing.errors.slotKey || ''),
  missing.errors.slotKey || 'помилки немає'
)
const ownPlace = validateBannerDraft(
  { title: 'Перевірка', pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', slotKey: 'catalog_grid', href: '/catalog' },
  { slots }
)
check('своє місце приймається', !ownPlace.errors.slotKey, ownPlace.errors.slotKey || '')

// ── 8. Every page type offers only its own places ─────────────────────────
console.log('\n8. Кожен тип сторінки отримує лише свої місця')
const pageTypes = [...new Set(slots.flatMap((slot) => slot.pageTypes || [slot.pageType]))].filter(
  (type) => type && type !== 'global'
)
let leaks = 0
pageTypes.forEach((type) => {
  const own = placesForDraft(slots, { pageId: type, pageType: type })
  own.forEach((slot) => {
    const kinds = slot.pageTypes || [slot.pageType]
    if (!kinds.includes('global') && !kinds.includes(type)) leaks += 1
  })
})
check('жодного чужого місця в списку кожної сторінки', leaks === 0, `${leaks} протікань`)

// ── 9. Nothing was written ────────────────────────────────────────────────
console.log('\n9. База не змінена')
check('db.json байт у байт такий, як був', readFileSync('db.json', 'utf8') === DB_TEXT)

console.log(
  failures ? `\n✗ Провалених перевірок: ${failures}\n` : '\n✓ Крок 02 форми банера працює: місця належать сторінці\n'
)
process.exit(failures ? 1 : 0)
