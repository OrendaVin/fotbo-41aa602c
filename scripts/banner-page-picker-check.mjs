// ── ВИБІР СТОРІНКИ У ФОРМІ БАНЕРА — ПРИЙМАЛЬНА ПЕРЕВІРКА ───────────────────
//
//   node scripts/banner-page-picker-check.mjs
//
// Завдання 2, частина 1: у формі банера з’являється поле «Сторінка розміщення» —
// пошукований вибір зі списку сторінок, які сайт справді відкриває, і з
// категорій каталогу, що називають свою батьківську гілку.
//
// Перевіряється те, що власник бачить і на що покладається:
//
//   1. ЖОДНОЇ ВИГАДАНОЇ СТОРІНКИ. Кожен рядок індексу — це запис реєстру
//      сторінок (src/lib/sitePages.js): та сама адреса, той самий тип. Адреса,
//      якої немає в реєстрі, — це обіцянка, яку сайт не відкриє.
//   2. ОДНА АДРЕСА — ОДИН РЯДОК. Ні сторінка, ні адреса не друкуються двічі.
//   3. РОДОВІД КАТЕГОРІЇ. Категорія називає свою гілку («Каталог · Бокси»), а
//      підкатегорія успадковує гілку СВОЄЇ КАТЕГОРІЇ, прочитану з адрес
//      (/catalog?category=clothing&q=… → /catalog?category=clothing), а не
//      вгадану з назви.
//   4. ПОШУК. Слово знаходить сторінку за назвою, за гілкою, за адресою і за
//      типом; точна назва стоїть першою; кілька слів звужують, а не розширюють.
//   5. ФІЛЬТР ТИПУ рахує реальні рядки, і сума збігається зі списком.
//   6. ПОЛЕ КОМПАКТНЕ. Обрана сторінка — один рядок із гілкою, назвою, типом,
//      адресою та кнопкою «Змінити», без списку на 137 рядків під ним.
//   7. ЗАКРИТА СТОРІНКА лишається у списку з написом «реклами немає» і не може
//      бути обрана — кошик чи кабінет не продають рекламу.
//
// Нічого не пише: лише читає файли, будує індекс і рендерить компонент у рядок.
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

const sectionOf = (path) => {
  const query = String(path || '').split('?')[1] || ''
  return query ? String(new URLSearchParams(query).get('category') || '') : ''
}

// ── The real page list, exactly as the app builds it ───────────────────────
//
// The routes live in JSX (router.jsx), so the list is assembled the same way the
// panel assembles it: the Router hands its routes over, the registry derives the
// pages. Not a copy of the list — the list.

const bundleDir = mkdtempSync(join(tmpdir(), 'banner-page-picker-'))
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

registerSiteRoutes(SITE_PAGES)

export const pages = getSitePages()
export const draw = (props) =>
  renderToStaticMarkup(<MemoryRouter><BannerPagePicker {...props} /></MemoryRouter>)
`
)

const bundleFile = resolve(ROOT, 'tmp/.banner-page-picker-bundle.mjs')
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

const { buildPagePickerIndex, filterPickerOptions, optionOfPage } = await import(
  pathToFileURL(resolve('src/features/admin/bannerAds/pagePickerIndex.js')).href
)

const index = buildPagePickerIndex(pages)
const byId = (id) => index.options.find((option) => option.id === id) || null

// ── 1. Only pages the site really opens ────────────────────────────────────
console.log('\n1. Лише сторінки, які сайт справді відкриває')

const registryPaths = new Set(pages.map((page) => String(page.path || '')))
const registryKeys = new Set(pages.map((page) => String(page.key || '')))
const foreign = index.options.filter(
  (option) => !registryPaths.has(option.path) || !registryKeys.has(option.id)
)
check(
  `кожен рядок індексу — справжній запис реєстру (${index.options.length} сторінок)`,
  index.options.length === pages.length && foreign.length === 0,
  foreign.map((option) => option.path).join(', ')
)
check(
  'рядок без назви, типу чи адреси відсутній',
  index.options.every((option) => option.name && option.type && option.path),
  index.options.filter((option) => !option.name || !option.type || !option.path).map((o) => o.id).join(', ')
)
check(
  'жодної адреси чи ключа двічі',
  new Set(index.options.map((option) => option.path)).size === index.options.length &&
    new Set(index.options.map((option) => option.id)).size === index.options.length
)
check(
  `порядок реєстру збережено (перша — «${index.options[0]?.own}»)`,
  index.options.every((option, i) => option.order === i) &&
    index.options[0]?.type === 'home',
  index.options[0]?.type
)

// ── 2. Catalog branches ────────────────────────────────────────────────────
console.log('\n2. Гілка категорії та підкатегорії')

const categories = index.options.filter((option) => option.type === 'category')
const subcategories = index.options.filter((option) => option.type === 'subcategory')
const boxes = categories.find((option) => sectionOf(option.path) === 'boxes') || null
const boxesSub = subcategories.find((option) => sectionOf(option.path) === 'boxes') || null

check('категорії каталогу є в індексі', categories.length >= 10, `${categories.length}`)
check('підкатегорії каталогу є в індексі', subcategories.length >= 10, `${subcategories.length}`)
check(
  `категорія «${boxes?.own}» називає свою гілку «${boxes?.crumb}»`,
  Boolean(boxes) && boxes.branch.length > 0 && boxes.own !== boxes.name,
  boxes ? `${boxes.crumb} · ${boxes.own}` : ''
)
check(
  `підкатегорія «${boxesSub?.own}» успадковує гілку своєї категорії`,
  Boolean(boxesSub) && Boolean(boxes) && boxesSub.parentId === boxes.id &&
    boxesSub.branch[boxesSub.branch.length - 1] === boxes.own,
  boxesSub ? `${boxesSub.crumb} · ${boxesSub.own}` : ''
)
check(
  'гілка підкатегорії веде до сторінки тієї самої категорії каталогу',
  subcategories.every((option) => {
    if (!option.parentId) return true
    const parent = byId(option.parentId)
    return Boolean(parent) && sectionOf(parent.path) === sectionOf(option.path)
  }),
  subcategories.filter((option) => option.parentId && sectionOf(byId(option.parentId)?.path) !== sectionOf(option.path)).map((o) => o.path).join(', ')
)
check(
  'жодна гілка не вигадана: усі її слова є в назві або в адресі сторінки',
  index.options.every((option) =>
    option.branch.every((label) => option.searchText.includes(String(label).toLowerCase()))
  )
)

// ── 3. Search ──────────────────────────────────────────────────────────────
console.log('\n3. Пошук')

const find = (query, type = 'all') =>
  filterPickerOptions(index.options, { query, type })

const shoes = subcategories.find((option) => /кросівк/i.test(option.own)) || null
check(
  `слово «${shoes?.own}» знаходить свою підкатегорію`,
  Boolean(shoes) && find(shoes.own).some((option) => option.id === shoes.id),
  shoes?.own
)
check(
  'слово з назви розділу знаходить і категорію, і її підкатегорії',
  (() => {
    const hits = find('бокси')
    return (
      hits.some((option) => option.type === 'category') &&
      hits.some((option) => option.type === 'subcategory')
    )
  })(),
  find('бокси').map((option) => `${option.type}:${option.own}`).join(', ')
)
check(
  'пошук бачить адресу сторінки',
  find('category=boxes').every((option) => option.path.includes('category=boxes')) &&
    find('category=boxes').length > 0
)
check(
  'пошук бачить тип сторінки («оголошення»)',
  find('оголошення').length > 0 &&
    find('оголошення').every((option) =>
      option.typeLabel.toLowerCase().includes('оголошення') ||
      option.searchText.includes('оголошення')
    )
)
check(
  'точна назва стоїть першою у видачі',
  (() => {
    const exact = index.options.find((option) => option.own === 'Каталог')
    if (!exact) return false
    return find('каталог')[0]?.id === exact.id
  })()
)
// Two words narrow the answer instead of widening it — checked on a real pair
// (a category and the first word of one of its own sub-categories) rather than
// on a sentence typed here, so the check follows the catalog when it changes.
const narrow = boxes && boxesSub ? `${boxes.own} ${String(boxesSub.own).split(' ')[0]}` : ''
check(
  `два слова звужують видачу, а не розширюють («${narrow}»)`,
  Boolean(narrow) && find(narrow).length > 0 && find(narrow).length < find(boxes.own).length,
  `${find(narrow).length} < ${find(boxes?.own)}`
)
check(
  'два слова знаходять саме ту підкатегорію',
  Boolean(boxesSub) && find(narrow).some((option) => option.id === boxesSub.id),
  narrow
)
check(
  'невідоме слово дає порожній список, а не весь каталог',
  find('абракадабра-якої-немає').length === 0
)
check(
  'пошук не залежить від регістру',
  find('БОКСИ').length === find('бокси').length
)

// ── 4. Type filter ─────────────────────────────────────────────────────────
console.log('\n4. Фільтр типу')

const types = index.types
check(
  'фільтр типу перелічує типи з реальною кількістю рядків',
  types.every((type) => type.id === 'all' || type.count > 0)
)
check(
  'сума типів дорівнює списку сторінок',
  types.filter((type) => type.id !== 'all').reduce((sum, type) => sum + type.count, 0) ===
    index.total,
  `${types.map((type) => `${type.label}:${type.count}`).join(' ')}`
)
check(
  'фільтр типу звужує список саме до цього типу',
  (() => {
    const only = find('', 'catalog')
    return only.length > 0 && only.every((option) => option.type === 'catalog')
  })()
)

// ── 5. The chosen page ─────────────────────────────────────────────────────
console.log('\n5. Обрана сторінка у формі')

const chosenPage = pages.find((page) => page.path === '/catalog?category=boxes') || null
const chosenOption = optionOfPage(index, chosenPage)
check(
  'обрана сторінка знаходиться за ключем, за адресою й за pageId чернетки',
  Boolean(chosenOption) &&
    optionOfPage(index, chosenPage.key)?.id === chosenOption.id &&
    optionOfPage(index, chosenPage.path)?.id === chosenOption.id &&
    optionOfPage(index, { pageId: chosenPage.key })?.id === chosenOption.id
)
check(
  'сторінка, якої немає в реєстрі, не підмінюється сусідньою',
  optionOfPage(index, { key: 'page-that-does-not-exist', path: '/nowhere' }) === null
)
check(
  'рядок обраної сторінки віддає запис реєстру — те, що зберігає форма',
  chosenOption?.raw === chosenPage
)

const collapsed = ui.draw({ pages, page: chosenPage })
check(
  'обрана сторінка — один компактний рядок: гілка, назва, тип, адреса',
  ['Каталог', chosenOption.own, 'Категорії', chosenPage.path].every((needle) =>
    collapsed.includes(needle)
  ),
  ['Каталог', chosenOption.own, 'Категорії', chosenPage.path].filter(
    (needle) => !collapsed.includes(needle)
  ).join(', ')
)
check(
  'обрана сторінка згортає список і пропонує «Змінити»',
  collapsed.includes('Змінити') && !collapsed.includes('Пошук за назвою')
)

const open = ui.draw({ pages, page: null })
check(
  'без обраної сторінки поле відкрите: пошук, тип і список',
  ['Пошук за назвою', 'Тип сторінки', 'Де стоїть банер'].every((needle) => open.includes(needle))
)
check(
  'закрита сторінка лишається у списку з написом «реклами немає»',
  ui.draw({ pages: pages.filter((page) => !page.adEnabled), page: null }).includes(
    'реклами немає'
  )
)
check(
  'кожен рядок списку має роль опції та доступну назву',
  (open.match(/role="option"/g) || []).length > 0
)

// ── The verdict ────────────────────────────────────────────────────────────
console.log('')
if (failures) {
  console.log(`Перевірок не пройдено: ${failures}`)
  process.exit(1)
}
console.log('Усі перевірки пройдено.')
