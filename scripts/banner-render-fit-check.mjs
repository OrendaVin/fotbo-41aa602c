// Розміри місць на САЙТІ — приймальна перевірка публічного виводу.
//
//   node scripts/banner-render-fit-check.mjs
//
// Попередні кроки довели, що місце має розмір у базі (slot-sizes-check.mjs) і що
// його можна змінити в панелі. Ця перевірка про інше: ЧИ БАЧИТЬ ВІДВІДУВАЧ
// рівно той блок, який обіцяє панель. Обіцянки цього кроку:
//
//   1. ОДНА КАРТИНКА — ТРИ ЕКРАНИ. Кожна смуга малює власний розмір місця
//      (width × height з бази) як `aspect-ratio`, а ширину обмежує трьома
//      максимумами: телефон, планшет, комп’ютер. Приклад із завдання — 1200 × 600
//      у колонці 1200 px на телефоні 360 px дає 360 × 180 px.
//   2. НІ ОБРІЗАННЯ, НІ РОЗТЯГУВАННЯ. Жодна публічна поверхня не використовує
//      `object-cover` чи фіксовану ширину; усі — `object-contain` + `max-w-full`,
//      а height походить із пропорції, а не з числа в компоненті.
//   3. БЕЗ ГОРИЗОНТАЛЬНОЇ ПРОКРУТКИ. Максимум — це `max-width`, а не `width`:
//      у розмітці немає жодного `width:`, тому смуга не може бути ширшою за
//      колонку, ким би не був екран.
//   4. НАЛАШТУВАННЯ ВЛАСНИКА ДОХОДЯТЬ ДО САЙТУ. Власний розмір 1200 × 600 і
//      стеля висоти 400 px справді міняють розмітку — не лише цифри в панелі.
//   5. TAILWIND СПРАВДІ ГЕНЕРУЄ ТРИ МЕЖІ. Класи з CSS-змінними компілюються в
//      `max-width` і потрапляють у медіазапити 48rem / 64rem — інакше «адаптація»
//      була б словом у коментарі.
//   6. ПОРОЖНЄ МІСЦЕ НЕ МАЛЮЄТЬСЯ. Немає оплаченого банера — немає ні смуги, ні
//      рамки, ні порожньої висоти.
//   7. РЕЙКИ Й СМУГА НАД ПІДВАЛОМ. Банер малюється у власній пропорції файлу
//      (`imageWidth` / `imageHeight`), без квадратної рамки й без збільшення.
//   8. ТОВ-БАНЕР НА СТОРІНЦІ ОГЛОЛОШЕННЯ не обрізається: `object-contain` у
//      формі 6:1 / 2:1, одне зображення, і нічого не малюється поза оплаченим
//      строком.
//
// Рендер справжній: компоненти складаються esbuild-ом і рендеряться
// react-dom/server. Мережа не потрібна — запит до API підмінено. db.json лише
// читається.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const {
  AD_STRIP_CAP_CLASS,
  slotBoxStyle,
  slotCapStyle,
  slotDisplayBoxes,
  slotFrameStyle,
  slotImageSize,
} = await import('../src/lib/adSlotMount.js')
const {
  AD_CAP_CLASS,
  AD_CARD_IMAGE_CLASS,
  AD_FRAME_CLASS,
  AD_IMAGE_CLASS,
  bannerFit,
  fitRows,
} = await import('../src/lib/bannerFit.js')
const { displaySizes, resolveSlotSize } = await import('../src/lib/bannerSize.js')
const { buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')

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

const read = (file) => readFileSync(file, 'utf8')

/**
 * A source file with its comments taken out.
 *
 * The scans below ask «does this component still crop a picture?», and a comment
 * that explains why it does not — «`object-contain` and not `object-cover`» —
 * must not be mistaken for the thing itself.
 */
function code(file) {
  return read(file)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
}

const db = JSON.parse(read('db.json'))
const rows = Array.isArray(db.adSlots) ? db.adSlots : []
const registry = buildAdSlotRegistry({ rows })
const byKey = new Map(registry.slots.map((slot) => [slot.key, slot]))

/** The numbers inside a rendered `style="…"` attribute, as a map. */
function styleOf(html, needle = '') {
  const at = needle ? html.indexOf(needle) : 0
  const slice = at >= 0 ? html.slice(Math.max(0, at - 1200), at + 1200) : html
  const out = {}
  ;(slice.match(/style="[^"]*"/g) || []).forEach((chunk) => {
    chunk
      .slice(7, -1)
      .split(';')
      .forEach((pair) => {
        const [name, value] = pair.split(':')
        if (name && value) out[name.trim()] = value.trim()
      })
  })
  return out
}

// ── 1. Жодна поверхня не ріже картинку ─────────────────────────────────────

console.log('Публічні поверхні: без обрізання й розтягування')

// Since part 7.3 the geometry AND the two classes that carry the promise live in
// ONE engine (src/lib/bannerFit.js), so the guarantee is checked there once and
// every surface is checked for actually using it — rather than each file holding
// its own copy of the same string, which is how these four surfaces could drift
// apart in the first place.
const ENGINE_CLASSES = [AD_CAP_CLASS, AD_FRAME_CLASS, AD_IMAGE_CLASS, AD_CARD_IMAGE_CLASS].join(' ')

check('двигун вписування: не обрізає (жодного object-cover)', !ENGINE_CLASSES.includes('object-cover'))
check('двигун вписування: вписує картинку (object-contain)', ENGINE_CLASSES.includes('object-contain'))
check(
  'двигун вписування: картинка не може бути ширшою за свій блок (max-w-full)',
  ENGINE_CLASSES.includes('max-w-full')
)
check('двигун вписування: жодної фіксованої ширини в класах (w-[…])', !/w-\[/.test(ENGINE_CLASSES))

const SURFACES = [
  ['src/components/ads/AdSlotMount.jsx', 'смуги на сторінках сайту', 'AD_IMAGE_CLASS'],
  ['src/features/home/AdSlot.jsx', 'дві платні смуги головної', 'AD_IMAGE_CLASS'],
  ['src/components/ads/BannerSlot.jsx', 'рейки в полях і смуга над підвалом', 'AD_CARD_IMAGE_CLASS'],
  ['src/components/ads/ProductBannerSlot.jsx', 'тов-банер на сторінці оголошення', null],
]

SURFACES.forEach(([file, what, engineClass]) => {
  const source = code(file)
  check(`${what}: не обрізає (жодного object-cover)`, !source.includes('object-cover'))
  if (engineClass) {
    // The surface draws the engine's own class and asks the engine for its box.
    check(`${what}: бере клас картинки з єдиного двигуна (${engineClass})`, source.includes(engineClass))
    check(`${what}: рахує геометрію через bannerFit(), а не власними сумами`, source.includes('bannerFit'))
    check(
      `${what}: не тримає власної копії класів вписування`,
      !source.includes('object-contain')
    )
  } else {
    check(`${what}: вписує картинку (object-contain)`, source.includes('object-contain'))
    check(`${what}: картинка не може бути ширшою за свій блок (max-w-full)`, source.includes('max-w-full'))
  }
  check(
    `${what}: жодної фіксованої ширини в класах (w-[…])`,
    !source.includes('w-['),
    (source.match(/\bw-\[[^\]]*\]/) || ['—'])[0]
  )
})

check(
  'усі три межі — це саме максимуми, а смуга завжди `w-full`',
  AD_STRIP_CAP_CLASS.includes('w-full') &&
    !/(^|\s)w-\d/.test(AD_STRIP_CAP_CLASS) &&
    AD_STRIP_CAP_CLASS.split(' ').filter((name) => name.includes('max-w-')).length === 3,
  AD_STRIP_CAP_CLASS
)

// ── 2. Tailwind справді генерує ці межі ────────────────────────────────────

console.log('\nТри межі в справжньому CSS')

const { compile } = await import('tailwindcss')
const tailwindRoot = join(process.cwd(), 'node_modules/tailwindcss')
const compiler = await compile('@import "tailwindcss";', {
  base: process.cwd(),
  onDependency() {},
  loadStylesheet: async (id) => {
    const file = id === 'tailwindcss' ? join(tailwindRoot, 'index.css') : join(tailwindRoot, id.replace('tailwindcss/', ''))
    return { path: file, base: dirname(file), content: read(file) }
  },
})
const css = compiler.build(AD_STRIP_CAP_CLASS.split(' '))

check(
  'телефон: max-width: var(--ad-w-mobile)',
  css.includes('max-width: var(--ad-w-mobile)'),
  (css.match(/max-width:[^;]+/g) || []).slice(0, 3).join(' | ')
)
check(
  'планшет: та сама змінна в медіазапиті 48rem (768 px)',
  /@media \(width >= 48rem\)[\s\S]*?max-width: var\(--ad-w-tablet\)/.test(css)
)
check(
  'комп’ютер: та сама змінна в медіазапиті 64rem (1024 px)',
  /@media \(width >= 64rem\)[\s\S]*?max-width: var\(--ad-w-desktop\)/.test(css)
)
check('`w-full` теж генерується — смуга не може «звузитись» до нуля', css.includes('width: 100%'))

// ── 3. Числа кожного місця ────────────────────────────────────────────────

console.log('\nБлок кожного місця (з бази, без вигаданих чисел)')

check(
  'межі кожного місця дорівнюють його розрахованому блоку',
  registry.slots.every((slot) => {
    const boxes = slotDisplayBoxes(slot)
    const caps = slotCapStyle(slot)
    return (
      caps['--ad-w-mobile'] === `${boxes.mobile.width}px` &&
      caps['--ad-w-tablet'] === `${boxes.tablet.width}px` &&
      caps['--ad-w-desktop'] === `${boxes.desktop.width}px`
    )
  })
)
check(
  'межа ніколи не більша за картинку — жодного збільшення',
  registry.slots.every((slot) => {
    const boxes = slotDisplayBoxes(slot)
    return (
      boxes.desktop.width <= Number(slot.width) &&
      boxes.tablet.width <= Number(slot.width) &&
      boxes.mobile.width <= Number(slot.width)
    )
  })
)
check(
  'межа ніколи не більша за колонку сторінки (1240 px)',
  registry.slots.every((slot) => slotDisplayBoxes(slot).desktop.width <= 1240)
)
check(
  'пропорція в рамці — це власні пікселі місця (1240 / 155), а не заокруглене 8:1',
  byKey.get('catalog')?.ratio === '1240/155' &&
    slotBoxStyle(byKey.get('catalog')).aspectRatio === '1240 / 155',
  slotBoxStyle(byKey.get('catalog')).aspectRatio
)
check(
  'width/height для <img> — власний розмір місця',
  JSON.stringify(slotImageSize(byKey.get('home_top'))) === JSON.stringify({ width: 1240, height: 207 }),
  JSON.stringify(slotImageSize(byKey.get('home_top')))
)
check(
  'рамка обмежена блоком місця, а не числом у компоненті',
  JSON.stringify(slotFrameStyle(byKey.get('catalog_grid'))) === JSON.stringify({ maxWidth: '600px' }),
  JSON.stringify(slotFrameStyle(byKey.get('catalog_grid')))
)
check(
  'приклад із завдання: 1200 × 600 у колонці 1200 px → телефон 360 × 180',
  (() => {
    const size = resolveSlotSize({ width: 1200, height: 600, maxWidth: 1200 }, { maxWidth: 1240, ratio: '6/1' })
    const boxes = displaySizes(size)
    return boxes.mobile.width === 360 && boxes.mobile.height === 180
  })()
)

// ── 3b. Один двигун — одна геометрія ──────────────────────────────────────
//
// The point of part 7.3: the panel's three boxes and the storefront's three caps
// are not two similar sums, they are THE SAME call. If these numbers ever
// disagree, the owner approves a preview the site will not draw.

console.log('\nОдин двигун — панель і сайт рахують однаково')

const catalogPlace = byKey.get('catalog')
const engineFit = bannerFit({ slot: catalogPlace })
const componentBoxes = slotDisplayBoxes(catalogPlace)

check(
  'двигун і компоненти дають ті самі три межі',
  engineFit.caps.desktop === componentBoxes.desktop.width &&
    engineFit.caps.tablet === componentBoxes.tablet.width &&
    engineFit.caps.mobile === componentBoxes.mobile.width,
  JSON.stringify(engineFit.caps)
)
check(
  'двигун віддає ту саму пропорцію кадру, що малює сторінка',
  engineFit.aspectRatio === slotBoxStyle(catalogPlace).aspectRatio,
  engineFit.aspectRatio
)
check(
  'двигун віддає ту саму стелю кадру',
  JSON.stringify(engineFit.styles.frame) === JSON.stringify(slotFrameStyle(catalogPlace)),
  JSON.stringify(engineFit.styles.frame)
)
check(
  'двигун віддає ті самі три змінні, що читають класи',
  JSON.stringify(engineFit.styles.caps) === JSON.stringify(slotCapStyle(catalogPlace))
)

// The brief's own example, asked through the engine.
const exampleSlot = { width: 1200, height: 600, maxWidth: 1240, tabletMaxWidth: 768, mobileMaxWidth: 360 }
const exampleFit = bannerFit({
  slot: exampleSlot,
  banner: { imageWidth: 1200, imageHeight: 600 },
})
const phone = exampleFit.picture.frames.mobile
check(
  'приклад із завдання через двигун: телефон 360 × 180, без полів',
  phone.box.width === 360 &&
    phone.picture.width === 360 &&
    phone.picture.height === 180 &&
    phone.bandWidth === 0,
  JSON.stringify(phone)
)
check(
  'жоден екран не збільшує файл понад його пікселі',
  ['desktop', 'tablet', 'mobile'].every((device) => !exampleFit.picture.frames[device].upscaled)
)

// A file whose proportion differs from the place is shown WHOLE inside it, with
// the empty band reported — never cropped, never squeezed.
const squareFile = bannerFit({ slot: exampleSlot, banner: { imageWidth: 1200, imageHeight: 1200 } })
check(
  'файл іншої пропорції видно цілком (180 × 180 у смузі 360 × 180), поля по 90 px',
  squareFile.picture.frames.mobile.picture.width === 180 &&
    squareFile.picture.frames.mobile.picture.height === 180 &&
    squareFile.picture.frames.mobile.bandWidth === 90,
  JSON.stringify(squareFile.picture.frames.mobile)
)

// A tiny file is never blown up to fill a wide strip: its own pixels are the
// ceiling, and the picture stands centred.
const tinyFile = bannerFit({ slot: exampleSlot, banner: { imageWidth: 200, imageHeight: 100 } })
check(
  'маленький файл 200 × 100 не розтягується до 1200 px',
  tinyFile.picture.frames.desktop.frame.width === 200 &&
    tinyFile.picture.frames.desktop.picture.width === 200 &&
    tinyFile.picture.frames.desktop.picture.height === 100,
  JSON.stringify(tinyFile.picture.frames.desktop)
)

check(
  'смуга має власний запобіжник у CSS (min-width: 0) — і він не перекриває три межі',
  (() => {
    const css = read('src/index.css')
    const rule = /\.ad-strip\s*\{([^}]*)\}/.exec(css)
    const body = rule ? rule[1] : ''
    return body.includes('min-width: 0') && !body.includes('max-width')
  })()
)

// The three rows the owner's panel prints (part 7.3, step 05) come from the same
// call, so a screen that shows them cannot disagree with the strip below it.
const rowsOfFit = fitRows(exampleFit)
check(
  'двигун віддає три рядки для перегляду — по одному на екран',
  rowsOfFit.length === 3 && rowsOfFit.every((row) => row.box && row.picture && row.frame),
  JSON.stringify(rowsOfFit.map((row) => row.device))
)

// ── 4. Справжній рендер ────────────────────────────────────────────────────

const day = 24 * 60 * 60 * 1000
const iso = (offset) => new Date(Date.now() + offset * day).toISOString().slice(0, 10)

const banners = [
  { id: 'b-catalog', slotKey: 'catalog', title: 'Тестовий магазин', imageUrl: '/uploads/fit-catalog.png', href: 'https://example.com/promo', enabled: true, startsAt: iso(-1), endsAt: iso(3) },
  { id: 'b-grid', slotKey: 'catalog_grid', title: 'Сітка', imageUrl: '/uploads/fit-grid.png', href: '/catalog', enabled: true },
  { id: 'b-home', slotKey: 'home_top', title: 'Головна', imageUrl: '/uploads/fit-home.png', href: 'https://example.com/home', enabled: true, startsAt: iso(-1), endsAt: iso(3) },
]

const dir = mkdtempSync(join(tmpdir(), 'banner-fit-'))
const entryPath = join(dir, 'entry.jsx')

writeFileSync(
  entryPath,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import AdSlotMount from ${JSON.stringify(join(ROOT, 'src/components/ads/AdSlotMount.jsx'))}
import AdSlot from ${JSON.stringify(join(ROOT, 'src/features/home/AdSlot.jsx'))}
import BannerSlot from ${JSON.stringify(join(ROOT, 'src/components/ads/BannerSlot.jsx'))}
import { ProductBanner } from ${JSON.stringify(join(ROOT, 'src/components/ads/ProductBannerSlot.jsx'))}
import {
  preloadAdSlotBanners,
  resetAdSlotBannerCache,
} from ${JSON.stringify(join(ROOT, 'src/hooks/useAdSlotBanners.js'))}

let BANNERS = ${JSON.stringify(banners)}
let rows = ${JSON.stringify(rows)}

globalThis.fetch = async (url) => {
  const clean = String(url).split('?')[0].replace(/^\\/api\\//, '')
  const body = clean === 'adBanners' ? BANNERS : clean === 'adSlots' ? rows : []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

export async function useRows(next) {
  rows = next
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
}

/** Nothing published — what a visitor sees on the live shop today. */
export async function publishNothing() {
  BANNERS = []
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
}

export async function boot() {
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
}

const wrap = (element) =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, element))

export const mount = (slotKey, props = {}) =>
  wrap(React.createElement(AdSlotMount, { slotKey, ...props }))

export const home = (slotKey) =>
  wrap(
    React.createElement(AdSlot, {
      slotKey,
      banner: BANNERS.find((row) => row.slotKey === slotKey) || null,
    })
  )

export const banner = (record, variant) =>
  wrap(React.createElement(BannerSlot, { banner: record, variant }))

export const product = (record) =>
  wrap(React.createElement(ProductBanner, { banner: record }))
`
)

const bundlePath = join(dir, 'bundle.mjs')
await build({
  entryPoints: [entryPath],
  bundle: true,
  outfile: bundlePath,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  logLevel: 'silent',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
})

const app = await import(pathToFileURL(bundlePath).href)
await app.boot()

console.log('\nСмуга каталогу — розмітка, яку бачить відвідувач')

const catalog = app.mount('catalog')
const catalogStyle = styleOf(catalog, '/uploads/fit-catalog.png')

check(
  'одна картинка на смугу — без другої версії для телефона',
  (catalog.match(/<img/g) || []).length === 1
)
check(
  'пропорція блока — власні пікселі місця: 1240 / 155',
  (catalog.match(/aspect-ratio:[^;"]+/) || ['—'])[0] === 'aspect-ratio:1240 / 155',
  (catalog.match(/aspect-ratio:[^;"]+/) || ['—'])[0]
)
check(
  'три межі стоять у розмітці числами з бази (360 / 768 / 1240)',
  catalogStyle['--ad-w-mobile'] === '360px' &&
    catalogStyle['--ad-w-tablet'] === '768px' &&
    catalogStyle['--ad-w-desktop'] === '1240px',
  JSON.stringify({
    mobile: catalogStyle['--ad-w-mobile'],
    tablet: catalogStyle['--ad-w-tablet'],
    desktop: catalogStyle['--ad-w-desktop'],
  })
)
check(
  'три класи читають ці межі на своїх екранах',
  catalog.includes('max-w-(--ad-w-mobile)') &&
    catalog.includes('md:max-w-(--ad-w-tablet)') &&
    catalog.includes('lg:max-w-(--ad-w-desktop)')
)
check(
  'у розмітці немає жодної ФІКСОВАНОЇ ширини — лише максимуми',
  !/style="[^"]*(?<![-a-z])width:/.test(catalog),
  (catalog.match(/style="[^"]*"/) || ['—'])[0]
)
check(
  'картинка вписана (object-contain) і не може переповнити рамку (max-w-full)',
  catalog.includes('object-contain') && catalog.includes('max-w-full')
)
check(
  'width/height картинки — власний розмір місця: 1240 × 155',
  catalog.includes('width="1240"') && catalog.includes('height="155"')
)
check(
  'рамка не ширша за блок місця (max-width:1240px) і стоїть у колонці сайту',
  catalog.includes('max-width:1240px') && catalog.includes('page-col')
)

console.log('\nВласник змінює розмір — сайт змінюється разом')

// The owner types a 1200 × 600 creative into the catalog place and keeps the
// place's own column as the ceiling. Nothing in the component knows that number.
const custom = rows.map((row) =>
  (row.key || row.id) === 'catalog'
    ? { ...row, width: 1200, height: 600, maxWidth: 1240, tabletMaxWidth: 768, mobileMaxWidth: 360, maxHeight: 0, fitMode: 'contain' }
    : row
)
await app.useRows(custom)
const customHtml = app.mount('catalog')
const customStyle = styleOf(customHtml, '/uploads/fit-catalog.png')

check(
  'пропорція стала 1200 / 600 — як у файлі власника',
  (customHtml.match(/aspect-ratio:[^;"]+/) || ['—'])[0] === 'aspect-ratio:1200 / 600',
  (customHtml.match(/aspect-ratio:[^;"]+/) || ['—'])[0]
)
check(
  'на телефоні 360 px, на планшеті 768 px, на комп’ютері 1200 px',
  customStyle['--ad-w-mobile'] === '360px' &&
    customStyle['--ad-w-tablet'] === '768px' &&
    customStyle['--ad-w-desktop'] === '1200px',
  JSON.stringify(customStyle)
)
check(
  'картинка не збільшується понад власні 1200 px (max-width:1200px)',
  customHtml.includes('max-width:1200px')
)
check(
  'width/height для браузера теж 1200 × 600 — смуга не «стрибає»',
  customHtml.includes('width="1200"') && customHtml.includes('height="600"')
)

// A height ceiling shrinks the strip instead of cutting the picture.
const tall = rows.map((row) =>
  (row.key || row.id) === 'catalog'
    ? { ...row, width: 800, height: 800, maxWidth: 800, tabletMaxWidth: 768, mobileMaxWidth: 360, maxHeight: 400, fitMode: 'contain' }
    : row
)
await app.useRows(tall)
const tallHtml = app.mount('catalog')
const tallStyle = styleOf(tallHtml, '/uploads/fit-catalog.png')
check(
  'стеля висоти 400 px дає блок 400 × 400 — смуга вужча, картинка ціла',
  tallStyle['--ad-w-desktop'] === '400px' && tallHtml.includes('aspect-ratio:800 / 800'),
  JSON.stringify({ cap: tallStyle['--ad-w-desktop'], html: (tallHtml.match(/aspect-ratio:[^;"]+/) || ['—'])[0] })
)

await app.boot()

console.log('\nГоловна сторінка — ті самі правила')

const homeHtml = app.home('home_top')
check(
  'смуга головної теж бере пропорцію й межі з місця',
  homeHtml.includes('aspect-ratio:1240 / 207') &&
    homeHtml.includes('max-w-(--ad-w-mobile)') &&
    homeHtml.includes('md:max-w-(--ad-w-tablet)') &&
    homeHtml.includes('lg:max-w-(--ad-w-desktop)') &&
    !/style="[^"]*(?<![-a-z])width:/.test(homeHtml),
  (homeHtml.match(/style="[^"]*"/) || ['—'])[0]
)
check(
  'на телефоні головна показує 360 px, а не 1240',
  styleOf(homeHtml, '/uploads/fit-home.png')['--ad-w-mobile'] === '360px'
)

console.log('\nРейки в полях і смуга над підвалом')

// The advertiser's own file: 700 × 700 in the gutter, 1200 × 300 as a strip.
const square = { id: 'r1', slot: 'right', title: 'Квадратний банер', imageUrl: '/uploads/rail.png', imageWidth: 700, imageHeight: 700, linkUrl: 'https://example.com/x', enabled: true }
const rail = app.banner(square, 'rail')
const strip = app.banner({ ...square, id: 'r2', slot: 'bottom', imageWidth: 1200, imageHeight: 300 }, 'strip')

;[
  ['рейка', rail],
  ['смуга', strip],
].forEach(([label, html]) => {
  check(`${label}: картинка у власній пропорції — без квадратної рамки й без обрізання`, !html.includes('aspect-square') && html.includes('object-contain') && html.includes('h-auto'))
  check(`${label}: не збільшується понад власні пікселі (max-width із запису банера)`, html.includes('max-width:') && html.includes('max-w-full'))
  check(`${label}: немає фіксованої ширини в розмітці`, !/style="[^"]*(?<![-a-z])width:/.test(html))
})
check('рейка знає власні 700 × 700', rail.includes('width="700"') && rail.includes('height="700"'))
check('смуга знає власні 1200 × 300', strip.includes('width="1200"') && strip.includes('height="300"'))
check('банер без картинки не малює нічого', app.banner({ ...square, imageUrl: '' }, 'rail') === '')

console.log('\nТов-банер на сторінці оголошення')

const liveProduct = {
  id: 'p1',
  name: 'Тест',
  imageDesktopUrl: '/uploads/product.png',
  imageMobileUrl: '/uploads/product-phone.png',
  linkUrl: 'https://example.com/product',
  enabled: true,
  startsAt: iso(-1),
  endsAt: iso(3),
}
const productHtml = app.product(liveProduct)
check(
  'обидві форми місця збережені: 2:1 на телефоні, 6:1 на комп’ютері',
  productHtml.includes('aspect-[2/1]') && productHtml.includes('sm:aspect-[6/1]')
)
check(
  'картинка вписана, а не обрізана (object-contain, без object-cover)',
  productHtml.includes('object-contain') && !productHtml.includes('object-cover')
)
check('одне зображення — друга форма не дублюється', (productHtml.match(/<img/g) || []).length === 1)
check(
  'рамка не ширша за оголошені 1200 px — без збільшення',
  productHtml.includes('max-width:1200px'),
  (productHtml.match(/style="[^"]*"/) || ['—'])[0]
)
check(
  'без оплаченого строку тов-банер не малюється',
  app.product({ ...liveProduct, endsAt: iso(-1) }) === '' &&
    app.product({ ...liveProduct, imageDesktopUrl: '' }) === ''
)

// ── 5. Порожнє місце ───────────────────────────────────────────────────────

console.log('\nПорожнє місце на живій базі')

await app.publishNothing()
const emptyKeys = registry.slots.map((slot) => slot.key)
const drawnWithoutBanners = emptyKeys
  .map((key) => ({ key, html: app.mount(key) }))
  .filter((entry) => entry.html !== '')

check(
  'без оплаченого банера жодне місце не малює ні рамки, ні порожньої висоти',
  drawnWithoutBanners.length === 0,
  drawnWithoutBanners.map((entry) => entry.key).join(', ')
)

console.log('')
if (failures) {
  console.log(`✗ ${failures} перевірок не пройдено`)
  process.exit(1)
}
console.log('✓ Усі перевірки пройдено')
