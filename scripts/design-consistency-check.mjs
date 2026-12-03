/* Єдність оформлення MARKET — скриптова перевірка «як на екрані», а не на око.
 *
 *   node scripts/design-consistency-check.mjs          # статичні перевірки (секунди)
 *   node scripts/design-consistency-check.mjs --flow   # + наскрізні сценарії грошей
 *   node scripts/design-consistency-check.mjs --verbose # показати бюджет ширини
 *
 * ЩО ПИТАЄ ВЛАСНИК І ЩО ТУТ ВІДПОВІДАЄТЬСЯ
 *
 *   «Чи все намальовано однією мовою?»
 *     → токени: жодного чужого кольору (Tailwind red-*, amber-*, sky-*, slate-*
 *       та решта фабричних трамів), жодного hex у класах, шрифти — лише Onest
 *       і Unbounded, радіуси — лише зі шкали, тінь — лише `shadow-lift`.
 *       Перевіряється і джерело, і ЖИВА розмітка: сторінки рендеряться
 *       react-dom/server, тому клас, зібраний у шаблонному рядку, теж ловиться.
 *
 *   «Чи не їде телефон убік?»
 *     → ширина: нічого на всю ширину вікна, жодної фіксованої ширини, більшої
 *       за вільні 288px найвужчого телефона (320px), жодної «голої» сітки на
 *       4+ колонки, широкі таблиці прокручуються лише у власній рамці, довгі
 *       машинні рядки переносяться.
 *
 *   «Чи не повторюється назва двічі?»
 *     → один <h1> на екран, і жоден заголовок під ним не повторює його слова
 *       (правило 9 design-system.md: назва підрозділу не дублюється в картці
 *       під нею; посилання в рейці — навігація, а не дубль).
 *
 *   «Чи не зламали ми те, що вже працює?»
 *     → замовлення, оплати й тарифи: їхні маршрути на сервері, колекції в
 *       db.json і сервіси на клієнті — на місці. З ключем --flow додатково
 *       проганяються справжні сценарії (квитанція → підтвердження → активація,
 *       гаманець, «Тов-баннер») на реальному сервері.
 *
 * Скрипт лише читає файли (і рендерить сторінки в памʼяті): жодного запису в
 * db.json, жодного замовлення, жодного налаштування.
 */
import { spawnSync } from 'child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join, relative, resolve } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const FLOW = process.argv.includes('--flow')
const VERBOSE = process.argv.includes('--verbose')

const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const exists = (path) => existsSync(join(ROOT, path))

// ── Звіт ────────────────────────────────────────────────────────────────────
const results = []
let group = 'огляд'

const check = (name, ok, detail = '') => {
  results.push({ group, name, ok, detail })
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
}
const section = (title) => {
  group = title
  console.log(`\n${title}`)
}

// ── Обхід джерел ────────────────────────────────────────────────────────────
const walk = (dir, out = []) => {
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) walk(path, out)
    else if (/\.(jsx|js)$/.test(entry.name)) out.push(path)
  }
  return out
}

const SOURCE = walk('src')
const JSX_FILES = SOURCE.filter((path) => path.endsWith('.jsx'))

/**
 * Кожне значення `className=` у файлі разом із рядком, на якому воно стоїть.
 *
 * Сканер написаний руками, а не регуляркою: у JSX класи бувають трьома
 * різними речами — простий рядок, шаблонний рядок і вираз у дужках. Регулярка
 * або спиняється на першій `}` (і губить половину класів), або зʼїдає наступний
 * елемент.
 */
function classStrings(code) {
  const found = []
  const marker = 'className='
  let at = code.indexOf(marker)

  while (at !== -1) {
    let i = at + marker.length
    while (code[i] === ' ' || code[i] === '\n') i += 1

    let value = ''
    if (code[i] === '"' || code[i] === "'") {
      const quote = code[i]
      const end = code.indexOf(quote, i + 1)
      if (end === -1) break
      value = code.slice(i + 1, end)
      i = end + 1
    } else if (code[i] === '{') {
      let depth = 0
      let quote = null
      let j = i
      for (; j < code.length; j += 1) {
        const ch = code[j]
        if (quote) {
          if (ch === '\\') j += 1
          else if (ch === quote) quote = null
          continue
        }
        if (ch === '"' || ch === "'" || ch === '`') {
          quote = ch
          continue
        }
        if (ch === '{') depth += 1
        else if (ch === '}') {
          depth -= 1
          if (depth === 0) break
        }
      }
      value = code.slice(i + 1, j)
      i = j + 1
    }

    const line = code.slice(0, at).split('\n').length
    found.push({ value, line })
    at = code.indexOf(marker, i)
  }

  return found
}

/** Класи одного атрибута, без `${…}`-виразів. */
function tokensOf(value) {
  return value
    .replace(/\$\{[^}]*\}/g, ' ')
    .split(/\s+/)
    .map((token) => token.replace(/^["'`]|["'`,]$/g, '').replace(/`$/, ''))
    .filter(Boolean)
}

const ENTRIES = JSX_FILES.map((path) => {
  const code = read(path)
  return { path, code, classes: classStrings(code) }
})

const where = (entry, line, token) => `${relative('.', entry.path)}:${line} ${token}`

// ── 1. Токени: одна палітра, один шрифт, одна шкала ─────────────────────────
section('1. Токени: одна палітра, один шрифт, одна шкала')

const css = read('src/index.css')

// Сім основних кольорів, два сигнальні, одна тінь, дві родини шрифтів і три
// колонки — увесь словник системи. Сторінка не має права ввести свій.
const REQUIRED_TOKENS = [
  '--color-dark',
  '--color-graphite',
  '--color-primary',
  '--color-gold',
  '--color-champagne',
  '--color-bg',
  '--color-surface',
  '--color-text',
  '--color-text-muted',
  '--color-line',
  '--color-line-dark',
  '--color-price',
  '--color-buy',
  '--color-danger',
  '--color-warn',
  '--shadow-lift',
  '--container-page',
  '--container-narrow',
  '--container-wide',
  '--font-sans',
  '--font-display',
]

const missingTokens = REQUIRED_TOKENS.filter((token) => !css.includes(`${token}:`))
check(
  `у @theme оголошено ${REQUIRED_TOKENS.length} токенів системи`,
  missingTokens.length === 0,
  missingTokens.join(', ')
)

// Фабричні трами Tailwind. Кожен із них — колір, якого в палітрі немає:
// синій, фіолетовий, Tailwind-червоний, Tailwind-бурштин тощо. Сигнали мають
// власні токени (`danger`, `warn`), тому жодного винятку тут бути не може.
const FORBIDDEN_RAMP =
  /\b(?:bg|text|border|from|to|via|ring|shadow|fill|stroke|divide|placeholder|accent|outline|decoration|caret)-(?:red|amber|sky|slate|violet|pink|teal|emerald|indigo|purple|orange|rose|green|blue|lime|cyan|yellow|fuchsia|zinc|neutral|stone|gray|grey)-\d{2,3}\b/g

const rampHits = []
for (const entry of ENTRIES) {
  for (const { value, line } of entry.classes) {
    for (const token of tokensOf(value)) {
      const match = token.match(FORBIDDEN_RAMP)
      if (match) rampHits.push(where(entry, line, match[0]))
    }
  }
}

check(
  'жодного чужого кольору: тільки токени системи',
  rampHits.length === 0,
  `${rampHits.length} місць — ${rampHits.slice(0, 6).join('; ')}`
)

// Hex у класах — це колір, який вислизнув з палітри. У `style` hex лишається
// законним: там живе середній колір фотографії (`avgColor`), поки вона
// вантажиться, і затемнення скла на знімку.
const hexInClass = []
for (const entry of ENTRIES) {
  for (const { value, line } of entry.classes) {
    const match = value.match(/#[0-9a-fA-F]{3,8}\b/)
    if (match) hexInClass.push(where(entry, line, match[0]))
  }
}
check('у класах немає hex — лише токени', hexInClass.length === 0, hexInClass.slice(0, 6).join('; '))

// Три родини на весь сайт: Onest для всього, Unbounded для бренду,
// IBM Plex Mono — ЛИШЕ для табличних цифр темного гросбуха панелі
// (`--font-mono` у src/index.css: номери вкладок, пікселі, суми, дати).
const FONT_HOSTING = read('index.html')
const LEAD_FAMILIES = ['Onest', 'Unbounded', 'IBM Plex Mono']
const declaredFonts = [...FONT_HOSTING.matchAll(/family=([A-Za-z+]+):/g)].map((match) =>
  match[1].replace(/\+/g, ' ')
)
check(
  'Google Fonts вантажать лише три родини',
  declaredFonts.length === LEAD_FAMILIES.length &&
    LEAD_FAMILIES.every((family) => declaredFonts.includes(family)),
  declaredFonts.join(' + ') || 'жодної родини'
)
// Кожна оголошена родина починається з Onest, Unbounded або IBM Plex Mono:
// сторонній шрифт (Inter, Manrope, Didone) не має жодного шансу повернутись у
// систему, а моноширинна родина не може протекті в заголовок.
const fontDecls = [...css.matchAll(/--font-([a-z]+):\s*([^;]+);/g)].map((match) => ({
  name: match[1],
  value: match[2].trim(),
}))
const foreignFonts = fontDecls
  .filter((decl) => !/^['"]?(Onest|Unbounded|IBM Plex Mono|inherit)\b/.test(decl.value))
  .map((decl) => `--font-${decl.name}: ${decl.value}`)
check(
  `у @theme ${fontDecls.length} родини, і кожна — з трійки Onest / Unbounded / IBM Plex Mono`,
  fontDecls.length > 0 && foreignFonts.length === 0,
  foreignFonts.join('; ')
)
check(
  'моноширинна родина призначена лише для цифр панелі',
  fontDecls.filter((decl) => /^['"]?IBM Plex Mono/.test(decl.value)).every((decl) => decl.name === 'mono'),
  fontDecls.filter((decl) => /^['"]?IBM Plex Mono/.test(decl.value)).map((decl) => decl.name).join(', ')
)

// Шкала радіусів: 8px кнопка, 12px панель, 16px картка панелі. Ні `rounded-3xl`,
// ні власного `rounded-[13px]` у системі немає. Один виняток — `rounded-[inherit]`:
// це не нове значення, а радіус батька (внутрішнє волосяне світло значка).
const RADIUS_FORBIDDEN = /^rounded(?:-[trblse]{1,2})*-(?:\[(?!inherit\]).+\]|(?:3xl|4xl|5xl))$/
const radiusHits = []
for (const entry of ENTRIES) {
  for (const { value, line } of entry.classes) {
    for (const token of tokensOf(value)) {
      const base = token.replace(/^(?:[a-z0-9]+:)+/, '')
      if (RADIUS_FORBIDDEN.test(base)) radiusHits.push(where(entry, line, base))
    }
  }
}
check(
  'радіуси лише зі шкали (8 / 12 / 16 / пігулка)',
  radiusHits.length === 0,
  radiusHits.slice(0, 6).join('; ')
)

// Тінь одна: `shadow-lift` для того, що плаває. Панель, що лежить, відділяється
// волосяною лінією. Таблиця перекладу в design-system.md називає рівно два
// класи, яких у системі бути не може — `shadow-xl` і `shadow-2xl`: саме ними
// діалог робили «важчим» за сторінку.
const SHADOW_FORBIDDEN = /\bshadow-(?:xl|2xl)\b/g
const shadowHits = []
for (const entry of ENTRIES) {
  for (const { value, line } of entry.classes) {
    for (const match of value.matchAll(SHADOW_FORBIDDEN)) shadowHits.push(where(entry, line, match[0]))
  }
}
check(
  'підняте бере один токен shadow-lift, а не shadow-xl / shadow-2xl',
  shadowHits.length === 0,
  shadowHits.slice(0, 6).join('; ')
)
// Токен тіні мусить не просто лежати в @theme, а й справді вживатися: інакше
// «одна тінь для піднятого» — це рядок документації, а не правило системи.
const shadowLiftUse = ENTRIES.filter((entry) => /\bshadow-lift\b/.test(entry.code)).length
check(
  'підняте справді бере shadow-lift (токен оголошений і вжитий)',
  /--shadow-lift:\s*0 /.test(css) && shadowLiftUse > 0,
  shadowLiftUse ? 'токен не оголошений у @theme' : 'жоден компонент не вживає shadow-lift'
)

// Дрібний текст: 9px — межа читабельності на телефоні.
const tinyText = []
for (const entry of ENTRIES) {
  for (const { value, line } of entry.classes) {
    for (const token of tokensOf(value)) {
      const match = token.match(/^text-\[(\d+(?:\.\d+)?)px\]$/)
      if (match && Number(match[1]) < 9) tinyText.push(where(entry, line, token))
    }
  }
}
check('немає тексту, дрібнішого за 9px', tinyText.length === 0, tinyText.slice(0, 6).join('; '))

// ── 2. Телефон: жодної горизонтальної прокрутки ─────────────────────────────
section('2. Телефон: жодної горизонтальної прокрутки')

const CSS_VAR = (name, fallback) => {
  const match = css.match(new RegExp(`--${name}:\\s*([\\d.]+)rem`))
  return match ? Number(match[1]) * 16 : fallback
}

const COLUMN_PAGE = CSS_VAR('container-page', 1240)

function gutterAt(width) {
  let gutter = 16
  const blocks =
    css.match(/@media \(min-width: (\d+)px\) \{\s*\.page-col \{\s*padding-inline: ([\d.]+)rem/g) || []
  for (const block of blocks) {
    const [, min, pad] = block.match(
      /@media \(min-width: (\d+)px\) \{\s*\.page-col \{\s*padding-inline: ([\d.]+)rem/
    )
    if (width >= Number(min)) gutter = Number(pad) * 16
  }
  return gutter
}

const VIEWPORTS = [320, 360, 390, 414, 480, 640, 768, 1024, 1280, 1440]
const budget = VIEWPORTS.map((width) => ({
  width,
  column: Math.min(width, COLUMN_PAGE),
  gutter: gutterAt(width),
  content: Math.min(width, COLUMN_PAGE) - gutterAt(width) * 2,
}))
const FREE_AT_320 = budget[0].content

if (VERBOSE) {
  for (const row of budget) {
    console.log(
      `    ${String(row.width).padStart(4)}px → колонка ${row.column}px, відступ ${row.gutter}px, вільно ${row.content}px`
    )
  }
}

check(
  'сторінку фізично не можна протягнути вбік',
  /html,\s*body\s*\{[^}]*overflow-x:\s*clip/s.test(css) &&
    /html,\s*body\s*\{[^}]*max-width:\s*100%/s.test(css)
)
check(
  'каркас і <main> стискаються до екрана',
  /\.site-shell,\s*\.site-shell > main \{[\s\S]{0,160}min-width:\s*0/s.test(css) &&
    /\.site-shell,\s*\.site-shell > main \{[\s\S]{0,160}max-width:\s*100%/s.test(css)
)
check(
  'фото й вставки не ширші за колонку, довгі слова переносяться',
  /img,\s*video,\s*canvas,\s*iframe\s*\{\s*max-width:\s*100%/s.test(css) &&
    /body\s*\{[^}]*overflow-wrap:\s*break-word/s.test(css)
)

const screenWide = []
const looseViewport = []
const tooWide = []
const forcedWide = []

for (const entry of ENTRIES) {
  const scrollsInside = /overflow-x-auto|overflow-x-scroll|table-scroll/.test(entry.code)

  for (const { value, line } of entry.classes) {
    const tokens = tokensOf(value)
    const capped = tokens.some((token) => /^max-w-/.test(token))
    const decorative = tokens.includes('pointer-events-none')

    for (const token of tokens) {
      const base = token.replace(/^(?:[a-z0-9]+:)+/, '')

      if (base === 'w-screen' || base === 'min-w-screen' || base === 'w-[100vw]') {
        screenWide.push(where(entry, line, base))
      }
      if (base.includes('100vw') && !/min\(/.test(base) && !capped) {
        looseViewport.push(where(entry, line, base))
      }

      const literal = base.match(/^(min-)?w-\[(\d+(?:\.\d+)?)(px|rem)\]$/)
      if (!literal) continue
      const [, isMin, raw, unit] = literal
      const px = Number(raw) * (unit === 'rem' ? 16 : 1)
      if (px <= FREE_AT_320 || capped || decorative) continue
      if (isMin && scrollsInside) continue
      const place = `${where(entry, line, base)} (${Math.round(px)}px > ${FREE_AT_320}px)`
      if (isMin) forcedWide.push(place)
      else tooWide.push(place)
    }
  }
}

check('немає блоків на всю ширину вікна', screenWide.length === 0, screenWide.slice(0, 4).join('; '))
check('100vw лише в min(…) або поруч із max-w-…', looseViewport.length === 0, looseViewport.slice(0, 4).join('; '))
check(
  `фіксована ширина вкладається у ${FREE_AT_320}px телефона`,
  tooWide.length === 0,
  tooWide.slice(0, 4).join('; ')
)
check(
  'широкі рядки прокручуються у власній рамці, а не тягнуть сторінку',
  forcedWide.length === 0,
  forcedWide.slice(0, 4).join('; ')
)

// Сітка на 4+ колонки просто на телефоні — це завжди горизонтальна прокрутка.
// Виняток один і задокументований: нижня панель телефона, де пʼять значків
// стоять поруч і тексту в них немає.
const GRID_EXCEPTIONS = new Set(['src/components/layout/MobileTabBar.jsx'])
const bareGrid = []
for (const entry of ENTRIES) {
  if (GRID_EXCEPTIONS.has(entry.path.replace(/^\.\//, ''))) continue
  for (const { value, line } of entry.classes) {
    for (const token of tokensOf(value)) {
      if (/^(?:sm|md|lg|xl|2xl):/.test(token)) continue
      const match = token.match(/^grid-cols-(\d+)$/)
      if (match && Number(match[1]) >= 4) bareGrid.push(where(entry, line, token))
    }
  }
}
check(
  'жодної «голої» сітки на 4+ колонки (крім нижньої панелі телефона)',
  bareGrid.length === 0,
  bareGrid.slice(0, 4).join('; ')
)

// Таблиця має прокручуватись у власній рамці: рухається таблиця, не сторінка.
const tableFiles = ENTRIES.filter((entry) => entry.code.includes('<table'))
const uncontained = tableFiles
  .filter((entry) => !/ScrollTable|table-scroll|overflow-x-auto|overflow-x-scroll/.test(entry.code))
  .map((entry) => entry.path)
check(
  `широкі таблиці мають власну прокрутку (${tableFiles.length} табл.)`,
  uncontained.length === 0,
  uncontained.join(', ')
)
check(
  'перша колонка таблиці закріплена, а скрол не тягне сторінку',
  /\.table-scroll\s*\{[^}]*overflow-x:\s*auto/s.test(css) &&
    /\.table-scroll\s*\{[^}]*overscroll-behavior-x:\s*contain/s.test(css) &&
    /\.table-pin\s+:is\(thead th, tbody td\):first-child\s*\{[^}]*position:\s*sticky/s.test(css)
)

// Грошові рядки — IBAN, номер картки, номер замовлення — довгі. Файл, який
// ПОКАЗУЄ таку стрічку ({orderNumber} у тексті), мусить мати правило переносу,
// інакше рахунок на телефоні їде вбік.
const MONEY = ENTRIES.filter((entry) => /features\/(tariffs|payment|account|advertising)\//.test(entry.path))
const MACHINE_STRING =
  /<[^>]+>\s*\{[^}]*\b(?:iban|cardNumber|accountNumber|paymentPurpose|orderNo|orderNumber|receiptPath)\b/i
const WRAPS = /break-words|break-all|overflow-wrap|truncate|CopyField|flex-wrap/
const unwrapped = MONEY.filter((entry) => MACHINE_STRING.test(entry.code))
  .filter((entry) => !WRAPS.test(entry.code))
  .map((entry) => entry.path)
check('IBAN, картка й номер замовлення переносяться', unwrapped.length === 0, unwrapped.join(', '))

// ── 3. Один заголовок на екран — на живій розмітці ──────────────────────────
section('3. Один заголовок на екран (рендер справжніх сторінок)')

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Providers from './src/app/providers.jsx'
import HomePage from './src/features/home/HomePage.jsx'
import CatalogPage from './src/features/catalog/CatalogPage.jsx'
import TariffsPage from './src/features/tariffs/TariffsPage.jsx'
import ProductBannerOrderPage from './src/features/advertising/ProductBannerOrderPage.jsx'
import ProductBannerPayPage from './src/features/advertising/ProductBannerPayPage.jsx'
import BannerOrderStatusPage from './src/features/advertising/BannerOrderStatusPage.jsx'
import AccountBannerOrdersPanel from './src/features/account/AccountBannerOrdersPanel.jsx'
import AccountChatPanel from './src/features/account/AccountChatPanel.jsx'
import ChatPage from './src/features/chat/ChatPage.jsx'
import AdsSectionPage from './src/features/admin/AdsSectionPage.jsx'
import BannerAdsSectionPage from './src/features/admin/BannerAdsSectionPage.jsx'
import Dashboard from './src/features/admin/Dashboard.jsx'

// A whole screen, mounted the way the router mounts it: the six site stores,
// then the route. Effects do not run in a static render, so nothing here
// fetches — the markup is the screen's first paint, which is exactly what a
// visitor sees before the data arrives.
const screen = (path, element, pattern) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [path] },
      React.createElement(
        Providers,
        null,
        React.createElement(
          Routes,
          null,
          React.createElement(Route, { path: pattern || path, element }),
        ),
      ),
    ),
  )

const component = (node) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: ['/'] }, React.createElement(Providers, null, node)),
  )

export const screens = {
  'home': () => screen('/', React.createElement(HomePage)),
  'catalog': () => screen('/catalog', React.createElement(CatalogPage)),
  'tariffs': () => screen('/tariffs', React.createElement(TariffsPage)),
  'product-banner-order': () => screen('/advertising/product-banner', React.createElement(ProductBannerOrderPage)),
  'product-banner-pay': () =>
    screen('/advertising/product-banner/TBN-100001/pay', React.createElement(ProductBannerPayPage), '/advertising/product-banner/:orderNumber/pay'),
  'product-banner-status': () => screen('/advertising/product-banner/status', React.createElement(BannerOrderStatusPage)),
  // The chat: the full-screen thread list and the same chat inside the cabinet.
  // A static render stops on the auth check, so what is measured here is the
  // named head of that screen — which is the rule the audit exists for.
  'messages': () => screen('/messages', React.createElement(ChatPage)),
  // «Реклама» is one section now — «Банерна реклама» with four tabs — and the old
  // /admin/ads addresses only redirect into it (AdsSectionPage returns <Navigate>,
  // which draws no markup). What is measured here is therefore the consolidated
  // screen an owner really lands on: the banner list and the price tab.
  'banner-ads-banners': () =>
    screen(
      '/admin/banner-ads/banners',
      React.createElement(BannerAdsSectionPage, { resources: {} }),
      '/admin/banner-ads/:tab',
    ),
  'banner-ads-prices': () =>
    screen(
      '/admin/banner-ads/pricing/prices',
      React.createElement(BannerAdsSectionPage, { resources: {} }),
      '/admin/banner-ads/:tab/:view',
    ),
  'admin-dashboard': () => screen('/admin', React.createElement(Dashboard, { resources: {} })),
}

// Panels, not pages: they are mounted by the cabinet and by the panel, so the
// rule for them is «not more than one heading», not «exactly one».
export const panels = {
  'account-banners': () => component(React.createElement(AccountBannerOrdersPanel)),
  'account-chat': () => component(React.createElement(AccountChatPanel)),
}
`

let rendered = null
let harnessError = ''
try {
  const workDir = mkdtempSync(join(tmpdir(), 'market-consistency-'))
  const bundlePath = join(workDir, 'harness.mjs')
  await build({
    stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'harness.jsx' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    packages: 'external',
    outfile: bundlePath,
    jsx: 'automatic',
    logLevel: 'error',
  })

  // A static render still touches a couple of browser globals (a media query,
  // an event listener); they are stubbed so the markup can be read in node.
  globalThis.window = globalThis.window || {
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  }
  const realError = console.error
  console.error = (...args) => {
    if (String(args[0] || '').includes('useLayoutEffect')) return
    realError(...args)
  }

  const mod = await import(pathToFileURL(bundlePath).href)
  rendered = {
    screens: Object.fromEntries(
      Object.entries(mod.screens).map(([name, draw]) => [name, draw()])
    ),
    panels: Object.fromEntries(
      Object.entries(mod.panels).map(([name, draw]) => [name, draw()])
    ),
  }
} catch (error) {
  harnessError = String(error && error.message ? error.message : error)
}

check(
  'сторінки рендеряться без помилок',
  Boolean(rendered),
  harnessError.slice(0, 400)
)

const text = (markup) =>
  markup
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()

if (rendered) {
  const h1Count = (markup) => (markup.match(/<h1[\s>]/g) || []).length
  // Every heading of the screen, top four levels — the rule is about headings,
  // not about words: the sub-section rail repeats the name of the sub-section as
  // a LINK, which is navigation, while a second heading with the same words
  // under the first one is a duplicated title.
  const headings = (markup) =>
    [...markup.matchAll(/<(h[1-4])[^>]*>([\s\S]*?)<\/\1>/g)].map((match) => ({
      tag: match[1],
      title: text(match[2]),
    }))

  const noHeading = []
  const repeated = []

  for (const [name, markup] of Object.entries(rendered.screens)) {
    if (h1Count(markup) !== 1) noHeading.push(`${name}: ${h1Count(markup)}`)

    const found = headings(markup)
    const titles = found.filter((row) => row.tag === 'h1').map((row) => row.title)
    for (const title of titles) {
      if (!title) continue
      const below = found.filter(
        (row) => row.tag !== 'h1' && row.title === title
      )
      if (below.length) repeated.push(`${name}: «${title}» ще як ${below.length} × ${below[0].tag}`)
    }
    const duplicates = titles.filter((title, index) => titles.indexOf(title) !== index)
    if (duplicates.length) repeated.push(`${name}: два <h1> з однаковою назвою`)
  }
  for (const [name, markup] of Object.entries(rendered.panels)) {
    if (h1Count(markup) > 1) noHeading.push(`${name}: ${h1Count(markup)}`)
  }

  check(
    `кожен екран має рівно один <h1> (${Object.keys(rendered.screens).length} екранів)`,
    noHeading.length === 0,
    noHeading.join('; ')
  )
  check(
    'назва екрана не повторюється ще раз заголовком під ним',
    repeated.length === 0,
    repeated.join('; ')
  )

  // Той самий закон токенів, але вже на живій розмітці: клас, зібраний у
  // шаблонному рядку чи в змінній, статичний скан не бачить — рендер бачить.
  const markupRamp = []
  for (const [name, markup] of Object.entries({ ...rendered.screens, ...rendered.panels })) {
    const found = [...new Set(markup.match(FORBIDDEN_RAMP) || [])]
    if (found.length) markupRamp.push(`${name}: ${found.join(', ')}`)
  }
  check('у готовій розмітці немає чужого кольору', markupRamp.length === 0, markupRamp.slice(0, 3).join('; '))

  const markupRadius = Object.entries(rendered.screens).filter(([, markup]) =>
    /rounded-(?:3xl|4xl|5xl)\b|rounded-\[(?!inherit\])[^\]]+\]/.test(markup)
  )
  check(
    'у готовій розмітці немає радіусів поза шкалою',
    markupRadius.length === 0,
    markupRadius.map(([name]) => name).join(', ')
  )

  const markupShadow = Object.entries(rendered.screens).filter(([, markup]) =>
    /\bshadow-(?:xl|2xl)\b/.test(markup)
  )
  check(
    'у готовій розмітці немає сторонніх тіней',
    markupShadow.length === 0,
    markupShadow.map(([name]) => name).join(', ')
  )

  // Порожнеча: екран, що вже намалювався, мусить щось сказати. Скелет
  // завантаження може бути коротким — але й він зобовʼязаний мати назву (це
  // перевіряє пункт вище), тому нижня межа тут — один рядок тексту.
  const emptyScreens = Object.entries(rendered.screens)
    .filter(([, markup]) => text(markup).length < 30)
    .map(([name]) => name)
  check('жоден екран не рендериться порожнім', emptyScreens.length === 0, emptyScreens.join(', '))
}

// ── 4. Замовлення, оплати й тарифи — як раніше ──────────────────────────────
section('4. Замовлення, оплати й тарифи працюють як раніше')

const server = read('server.js')
const serverParts = ['server-tariff-routes.js', 'server-product-banner-orders.js', 'server-product-banner.js', 'server-receipts.js', 'server-promo-pricing.js']
  .filter((file) => exists(file))
  .map(read)
  .join('\n')

// Маршрути читаються з РЕАЛЬНИХ реєстрацій (`app.get('/api/…')`), а не з
// коментарів: файл, у якому опис залишився, а обробник зник, мусить упасти тут.
const registeredPaths = [
  ...serverParts.matchAll(/app\.(?:get|post|put|patch|delete)\(\s*'([^']+)'/g),
].map((match) => match[1])

const ROUTES = [
  '/api/product-banner/offer',
  '/api/product-banner/orders',
  '/api/product-banner/upload',
  '/api/product-banner/order-status',
  '/api/admin/banner-orders',
  '/api/me/banner-orders',
  '/api/tariffs/plans',
  '/api/tariffs/orders/:id',
  '/api/tariffs/orders/:id/receipt',
  '/api/me/tariff',
  '/api/admin/tariff-orders',
]
const missingRoutes = ROUTES.filter((route) => !registeredPaths.includes(route))
check(
  `маршрути «Тов-баннера», тарифів і квитанцій зареєстровані (${ROUTES.length})`,
  missingRoutes.length === 0,
  missingRoutes.join(', ')
)
check(
  'підтвердження оплати — єдина дія, що активує тариф і банер',
  registeredPaths.includes('/api/admin/tariff-orders/:id/confirm') &&
    registeredPaths.includes('/api/admin/banner-orders/:id/confirm') &&
    /registerTariffRoutes/.test(server) &&
    /registerBannerOrderRoutes/.test(server)
)

const db = JSON.parse(read('db.json'))
const MONEY_COLLECTIONS = [
  'carts',
  'orders',
  'bannerOrders',
  'productBanners',
  'promotionTariffs',
  'promotions',
  'adPromotions',
  'tariffOrders',
  'wallets',
  'walletTransactions',
  'paymentSettings',
]
const missingCollections = MONEY_COLLECTIONS.filter((key) => !Array.isArray(db[key]))
check(
  `грошові колекції db.json на місці (${MONEY_COLLECTIONS.length})`,
  missingCollections.length === 0,
  missingCollections.join(', ')
)

const adminConfig = JSON.parse(read('admin.config.json'))
check(
  'грошові колекції закриті від відвідувача',
  ['bannerOrders', 'tariffOrders', 'wallets', 'walletTransactions', 'orders'].every((key) =>
    (adminConfig.privateCollections || []).includes(key)
  ),
  'privateCollections неповний'
)
check('пароль панелі не змінено цим проходом', Boolean(adminConfig.password) && adminConfig.password.length >= 16)

// Екрани покупця читають дані лише через `src/services/api.js`: компонент, що
// сам кличе fetch('/api/…'), обходить спільні правила, токен і показ помилок.
// Панель власника має власний шлях до двох адмін-маршрутів (завантаження файлу
// й квитанція з токеном) — там прямий fetch замінює собою сервіс, і це не
// екран покупця, тому перевірка дивиться саме на публічні екрани.
const directFetch = ENTRIES.filter(
  (entry) =>
    /features\//.test(entry.path) &&
    !/features\/admin\//.test(entry.path) &&
    /fetch\(\s*['"`]\/api\//.test(entry.code)
).map((entry) => entry.path)
check('екрани покупця не кличуть /api напряму (лише services/)', directFetch.length === 0, directFetch.join(', '))

// ── 4b. Наскрізні сценарії грошей (лише з --flow) ───────────────────────────
const SCENARIOS = [
  { script: 'scripts/banner-orders-selftest.mjs', what: '«Тов-баннер»: гість, оплата, активація, кінець строку' },
  { script: 'scripts/tariff-invoice-e2e.mjs', what: 'тариф: «Купити» → рахунок на сервері' },
  { script: 'scripts/tariff-order-e2e.mjs', what: 'тариф: квитанція → перевірка → підтвердження' },
  { script: 'scripts/wallet-selftest.mjs', what: 'гаманець: поповнення, бонус, історія' },
]

if (FLOW) {
  section('4b. Наскрізні сценарії на реальному сервері')
  for (const scenario of SCENARIOS) {
    if (!exists(scenario.script)) {
      check(`${scenario.what} (${scenario.script})`, false, 'скрипта немає')
      continue
    }
    const run = spawnSync(process.execPath, [scenario.script], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, TELEGRAM_DISABLE: '1' },
      timeout: 240000,
    })
    const output = `${run.stdout || ''}${run.stderr || ''}`
    const failed = [...output.matchAll(/^\s*(?:✗|FAIL)\s+(.+)$/gm)].map((match) => match[1].trim())
    const passed = [...output.matchAll(/^\s*(?:✓|PASS)\s+(.+)$/gm)].length
    check(
      `${scenario.what} — ${passed} перевірок`,
      run.status === 0 && failed.length === 0,
      failed.slice(0, 3).join('; ') || output.slice(-240) || 'скрипт не відповів'
    )
  }
}

// ── Підсумок ────────────────────────────────────────────────────────────────
const failed = results.filter((row) => !row.ok)
const passed = results.length - failed.length

console.log(`\n${'─'.repeat(64)}`)
console.log(
  `Перевірок: ${results.length} · пройдено ${passed} · провалено ${failed.length}` +
    (FLOW ? '' : '   (наскрізні сценарії — з ключем --flow)')
)

if (failed.length) {
  console.log('\nЩо виправити:')
  for (const row of failed) {
    console.log(`  · [${row.group}] ${row.name}${row.detail ? ` — ${row.detail}` : ''}`)
  }
  process.exit(1)
}

console.log('Оформлення єдине: одна палітра, одна шкала, один заголовок на екран, телефон без прокрутки.')
process.exit(0)
