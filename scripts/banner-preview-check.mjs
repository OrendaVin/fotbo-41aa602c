// ── ОДИН ФАЙЛ, ТРИ ЕКРАНИ — ПРИЙМАЛЬНА ПЕРЕВІРКА КРОКА 05 ──────────────────
//
//   node scripts/banner-preview-check.mjs
//
// Завдання, частина 5: «Предпросмотр баннера на компьютере, планшете и
// телефоне». Ця перевірка доводить те, на що власник спирається, коли натискає
// «Tablet» або «Mobile» у формі банера:
//
//   1. АРИФМЕТИКА (src/lib/bannerSize.js → containBox). Один і той самий файл у
//      трьох смугах: числа беруться з пропорції, а не з припущення. Приклад із
//      завдання — макет 1200 × 600 у смузі телефона 360 px — дає рівно 360 × 180.
//      Файл іншої пропорції показується ЦІЛКОМ, а поля по краях названі числом.
//      Порожні числа не перетворюються на вигаданий розмір.
//
//   2. ЩО НАМАЛЬОВАНО (esbuild + react-dom/server, справжній компонент, справжні
//      місця з db.json). Три перемикачі, рівно ОДНЕ зображення на всі екрани,
//      `object-contain` без `object-cover`, точні пікселі під рамкою, чесна
//      заглушка без файлу й жодної рамки без обраного місця.
//
//   3. ПЕРЕГЛЯД = САЙТ. Смуга, яку малює публічна сторінка
//      (src/lib/adSlotMount.js → slotCapStyle / slotBoxStyle), збігається з
//      рамкою перегляду: те саме число, та сама пропорція. Це і є «не
//      растягивать, не обрезать»: обидві сторони читають один модуль.
//
//   4. МІСЦЕ КРОКУ В ФОРМІ. Крок 05 стоїть ПІСЛЯ поля файлу (перегляд показує
//      файл, якого до кроку 04 ще немає), у формі одне поле вибору файлу й
//      жодного «мобільного» завантаження.
//
// Нічого не пише в базу: перевірка читає db.json і рендерить компоненти.

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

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
const read = (file) => readFileSync(resolve(ROOT, file), 'utf8')
const url = (file) => pathToFileURL(resolve(ROOT, file)).href

// ── 1. The arithmetic ──────────────────────────────────────────────────────
const {
  containBox,
  displayBox,
  resolveSlotSize,
  sizeLabel,
  DEVICE_KEYS,
} = await import(url('src/lib/bannerSize.js'))
const { buildAdSlotRegistry } = await import(url('src/lib/adSlotRegistry.js'))
const { slotBoxStyle, slotCapStyle, slotDisplayBoxes } = await import(url('src/lib/adSlotMount.js'))
// The one fit engine (part 7.3): the class the picture is drawn with and the
// geometry the storefront prints live there, not in each component.
const engine = await import(url('src/lib/bannerFit.js'))

const db = JSON.parse(read('db.json'))
const registry = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] })
const slots = registry.slots
const slotByKey = (key) => slots.find((slot) => slot.key === key) || null

console.log('\n1. Арифметика: один файл, три смуги')

// The example the brief gives, on a place whose phone cap is 360 px.
const phoneStrip = { width: 360, height: 180 }
const brief = containBox(phoneStrip, { width: 1200, height: 600 })
check(
  'макет 1200 × 600 у смузі 360 px показується як 360 × 180',
  brief?.width === 360 && brief?.height === 180,
  JSON.stringify(brief)
)
check(
  'пропорція збережена — жодного розтягування',
  Math.abs(brief.width / brief.height - 1200 / 600) < 0.01
)
check('коли пропорції збігаються, полів немає', brief.bandWidth === 0 && brief.bandHeight === 0)

// A 2:1 creative in a 6:1 strip: shown WHOLE, with air at the sides.
const wideStrip = { width: 1240, height: 207 }
const square = containBox(wideStrip, { width: 1200, height: 600 })
check(
  '2:1 макет у смузі 6:1 вписується цілком: 414 × 207',
  square?.width === 414 && square?.height === 207,
  JSON.stringify(square)
)
check('поля по краях названі числом (по 413 px)', square.bandWidth === 413)
check('висота ніколи не перевищує смугу', square.height <= wideStrip.height)

const tall = containBox(phoneStrip, { width: 600, height: 1200 })
check(
  'високий макет у широкій смузі теж не обрізається',
  tall.height === phoneStrip.height && tall.width < phoneStrip.width,
  JSON.stringify(tall)
)
check('смуга без розмірів не дає вигаданої рамки', containBox({ width: 0, height: 0 }, brief) === null)
check(
  'файл без читаного розміру не вигадує пропорцію',
  containBox(wideStrip, { width: 0, height: 0 })?.known === false
)

// Real places, real numbers: the three boxes of a place and the file inside them.
const catalogSlot = slotByKey('catalog')
const catalogSize = resolveSlotSize(catalogSlot, catalogSlot)
const catalogBoxes = slotDisplayBoxes(catalogSlot)
DEVICE_KEYS.forEach((device) => {
  const box = displayBox(catalogSize, device)
  check(
    `${device}: смуга ${sizeLabel(box)} — та сама у перегляді й на сайті`,
    catalogBoxes[device].width === box.width && catalogBoxes[device].height === box.height,
    `${sizeLabel(catalogBoxes[device])} / ${sizeLabel(box)}`
  )
})

// ── 2. What is rendered ───────────────────────────────────────────────────
console.log('\n2. Що бачить власник у формі')

const bundleDir = mkdtempSync(join(tmpdir(), 'banner-preview-'))
const entryFile = join(bundleDir, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import BannerPreviewPanel from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerPreviewPanel.jsx'))}

export const draw = (props) =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(BannerPreviewPanel, props)))
`
)
const bundleFile = resolve(ROOT, 'tmp/.banner-preview-bundle.mjs')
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

const missing = (html, needles) => needles.filter((needle) => !html.includes(needle))

const filled = ui.draw({
  slot: catalogSlot,
  image: { url: '/uploads/photo_2026-10-12_13-12-14-f5946bca.jpg', width: 1200, height: 600, filename: 'box-banner.png' },
  title: 'Бокси — листопад',
})

check(
  'блок називає себе кроком 05 і показує три екрани',
  missing(filled, ['Крок 05 · Перегляд', 'Один файл — три екрани', 'Desktop', 'Tablet', 'Mobile']).length === 0,
  missing(filled, ['Крок 05 · Перегляд', 'Tablet']).join(', ')
)
check(
  'рівно одне зображення — не по копії на пристрій',
  (filled.match(/<img/g) || []).length === 1,
  String((filled.match(/<img/g) || []).length)
)
check(
  'зображення вписане цілком: object-contain, без object-cover',
  filled.includes('object-contain') && !filled.includes('object-cover')
)
check(
  'перемикачі — це кнопки зі станом, а не малюнок',
  (filled.match(/aria-pressed=/g) || []).length === 3
)
check(
  'ім’я файлу видно в перегляді',
  filled.includes('box-banner.png')
)
check(
  'під рамкою названі точні пікселі кожного екрана',
  missing(
    filled,
    DEVICE_KEYS.map((device) => sizeLabel(displayBox(catalogSize, device)))
  ).length === 0,
  missing(filled, DEVICE_KEYS.map((device) => sizeLabel(displayBox(catalogSize, device)))).join(', ')
)
check(
  'файл іншої пропорції: сказано, скільки він займає і які поля',
  filled.includes('у смузі') && /поля по \d+ px/.test(filled)
)

const empty = ui.draw({ slot: catalogSlot, image: null })
check(
  'без файлу — чесна заглушка, жодної вигаданої картинки',
  !empty.includes('<img') && empty.includes('Файл ще не обрано'),
  empty.includes('<img') ? 'є <img>' : ''
)
check(
  'без файлу перемикачі лишаються — можна подивитися саму смугу',
  ['Desktop', 'Tablet', 'Mobile'].every((device) => empty.includes(device))
)
check(
  'порожній перегляд не обіцяє банер на сайті',
  empty.includes('на сайті в цьому місці нічого не показується')
)

const noPlace = ui.draw({ slot: null, image: { url: '/uploads/x.png', width: 1200, height: 600 } })
check(
  'без обраного місця рамки немає — розмір не вигадується',
  !noPlace.includes('<img') && !noPlace.includes('У смузі') && noPlace.includes('Перегляд з’явиться'),
  noPlace.slice(0, 120)
)

const match = ui.draw({
  slot: catalogSlot,
  image: { url: '/uploads/x.png', width: catalogSize.width, height: catalogSize.height },
})
check(
  'макет у пропорції місця позначений як «без полів»',
  match.includes('без полів') && !/поля по \d+ px/.test(match)
)

const mobileOff = ui.draw({
  slot: { ...catalogSlot, deviceMobile: false },
  image: { url: '/uploads/x.png', width: 1200, height: 600 },
})
check(
  'місце, вимкнене для телефона, не обіцяє показ на телефоні',
  mobileOff.includes('не показується') && mobileOff.includes('вимкнене для цього екрана'),
  ''
)

// ── 3. The preview and the site read the same module ──────────────────────
console.log('\n3. Перегляд і сайт — одні й ті самі числа')

const siteCaps = slotCapStyle(catalogSlot)
DEVICE_KEYS.forEach((device) => {
  const box = slotDisplayBoxes(catalogSlot)[device]
  check(
    `сайт обмежує ${device} тим самим числом, що показує перегляд`,
    siteCaps[`--ad-w-${device}`] === `${box.width}px`,
    `${siteCaps[`--ad-w-${device}`]} / ${box.width}px`
  )
})
check(
  'рамка сайту має ту саму пропорцію, що рамка перегляду',
  slotBoxStyle(catalogSlot).aspectRatio === `${catalogSize.width} / ${catalogSize.height}`,
  String(slotBoxStyle(catalogSlot).aspectRatio)
)
check(
  'на сайті картинка теж object-contain, а max-w-full не дає горизонтальної прокрутки',
  (() => {
    // Since part 7.3 the picture's class comes from the one fit engine, so the
    // promise is checked where it is defined and the surface is checked for
    // actually using it (rather than holding a copy that could drift).
    const { AD_IMAGE_CLASS, bannerFit } = engine
    const mount = read('src/components/ads/AdSlotMount.jsx')
    return (
      AD_IMAGE_CLASS.includes('object-contain') &&
      AD_IMAGE_CLASS.includes('max-w-full') &&
      !AD_IMAGE_CLASS.includes('object-cover') &&
      typeof bannerFit === 'function' &&
      mount.includes('AD_IMAGE_CLASS') &&
      !mount.includes('object-cover')
    )
  })()
)

// ── 4. Where the band stands in the form ──────────────────────────────────
console.log('\n4. Місце кроку 05 у формі')

const formSource = read('src/features/admin/bannerAds/BannerFormPanel.jsx')
const uploadAt = formSource.indexOf('<BannerImageUploadField')
const previewAt = formSource.indexOf('<BannerPreviewPanel')
check(
  'крок 05 стоїть після поля файлу — перегляд показує вже обраний файл',
  previewAt > 0 && uploadAt > 0 && previewAt > uploadAt,
  `upload@${uploadAt} preview@${previewAt}`
)
check(
  'перегляд отримує саме те місце й той файл, що в формі',
  /<BannerPreviewPanel[\s\S]{0,400}slot=\{selectedSlot\}[\s\S]{0,400}url: draft\.imageUrl/.test(formSource)
)
check(
  'другого завантаження для телефона немає',
  !/mobileImage|imageMobile|мобільн[а-я]* макет/i.test(formSource) &&
    (formSource.match(/type="file"/g) || []).length === 0
)
check(
  'перегляд не пише в базу — лише читає',
  !/fetch\(|create\(|update\(/.test(read('src/features/admin/bannerAds/BannerPreviewPanel.jsx'))
)

console.log('')
if (failures) {
  console.log(`ПРОВАЛЕНО: ${failures}`)
  process.exitCode = 1
} else {
  console.log('Усі перевірки пройдено.')
}
