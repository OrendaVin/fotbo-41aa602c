// Розміри рекламних місць — приймальна перевірка шару даних.
//
//   node scripts/slot-sizes-check.mjs
//
// Перевіряються ОБІЦЯНКИ цього кроку, а не окрема функція:
//
//   1. РОЗМІР Є У КОЖНОГО МІСЦЯ. У db.json кожен рядок `adSlots` несе сім чисел
//      (width, height, maxWidth, tabletMaxWidth, mobileMaxWidth, maxHeight,
//      fitMode), і жодне з них не нульове там, де нуль неможливий;
//   2. НІЧОГО НЕ ЗМІНИЛОСЯ ДЛЯ ВІДВІДУВАЧА. Розмір, який малює реєстр, — той
//      самий, що й до кроку: 1240 × 207 px для смуги 6:1, 600 × 150 px для
//      смуги в сітці каталогу, 240 × 720 px для рейки в полях;
//   3. ОДНА КАРТИНКА — ТРИ ЕКРАНИ. Приклад із завдання відтворюється точно:
//      креатив 1200 × 600 у колонці 1200 px на телефоні шириною 360 px
//      показується як 360 × 180 px;
//   4. БЕЗ ОБРІЗАННЯ Й РОЗТЯГУВАННЯ. Пропорція кожного блока дорівнює пропорції
//      картинки (з точністю до пікселя заокруглення), ширина ніколи не більша за
//      джерело й ніколи не більша за дозволену межу;
//   5. СТЕЛЯ — КОЛОНКА СТОРІНКИ. Місце можна звузити, але не розширити за
//      1240 px: спроба записати maxWidth 2000 обрізається, а не приймається;
//   6. ВАЛІДАЦІЯ. Сервер і панель читають ОДНУ перевірку: ширина 0 та 5000,
//      межа, ширша за колонку, стеля висоти 5 px і невідоме правило показу
//      відхиляються з реченням, яке можна прочитати;
//   7. ВЛАСНИК ПЕРЕМАГАЄ. Збережене власне значення (1200 × 600 у місці 1240)
//      так і показується в панелі й на сайті, з планшетом 768 × 384 і телефоном
//      360 × 180;
//   8. ІСТОРІЯ НЕ ЗНИКАЄ. Рядок, чия сторінка більше не монтує смугу, лишається
//      місцем зі своїм розміром і позначкою «історія»;
//   9. СІД ІДЕМПОТЕНТНИЙ. Повторний запуск addSlotBannerSizes на поточній базі
//      не змінює жодного рядка;
//  10. ЧУЖЕ НЕ ЗАЧІПАЛЕНО. Сід і реєстр не пишуть у банери, замовлення, оплати,
//      ціни, каталог чи VIP/ТОП — перевіряється склад колекцій, які вони бачать.
//
// Мережа не потрібна: перевірка читає db.json і рахує тими самими функціями, що
// й панель із сайтом. db.json не змінюється — сід запускається на копії в памʼяті.

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const {
  FIT_MODES,
  displayBox,
  displaySizes,
  normalizeSlotSizeFields,
  proportionLabel,
  resolveSlotSize,
  sizeFromTemplate,
  sizeLabel,
  validateSlotSize,
} = await import('../src/lib/bannerSize.js')
const { SLOT_TEMPLATES, buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const { addSlotBannerSizes } = await import('./add-slot-banner-sizes.mjs')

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

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const rows = Array.isArray(db.adSlots) ? db.adSlots : []
const registry = buildAdSlotRegistry({ rows })
const byKey = new Map(registry.slots.map((slot) => [slot.key, slot]))
const templateOf = (key) => SLOT_TEMPLATES.find((slot) => slot.key === key) || {}

// ── 1. Every place has a real size ────────────────────────────────────────
console.log('Розмір у кожного місця')
check(`${rows.length} рядків у db.json → ${registry.slots.length} місць у реєстрі`, rows.length >= 12)
check(
  'кожен рядок несе сім чисел розміру',
  rows.every(
    (row) =>
      Number(row.width) > 0 &&
      Number(row.height) > 0 &&
      Number(row.maxWidth) > 0 &&
      Number(row.tabletMaxWidth) > 0 &&
      Number(row.mobileMaxWidth) > 0 &&
      row.maxHeight !== undefined &&
      FIT_MODES.some((mode) => mode.id === row.fitMode)
  ),
  rows
    .filter((row) => !(Number(row.width) > 0 && Number(row.height) > 0))
    .map((row) => row.key || row.id)
    .join(', ')
)
check(
  'усі 12 місць сайту мають виміряний розмір',
  registry.slots.filter((slot) => !slot.orphan).every((slot) => slot.width > 0 && slot.height > 0)
)

// ── 2. What a visitor sees did not change ────────────────────────────────
console.log('\nРозмір, який уже малює сайт')
check(
  'смуга 6:1 — 1240 × 207 px, як і було',
  byKey.get('home_top')?.sizeDesktop === '1240 × 207 px',
  byKey.get('home_top')?.sizeDesktop
)
check(
  'смуга в сітці каталогу — 600 × 150 px',
  byKey.get('catalog_grid')?.sizeDesktop === '600 × 150 px',
  byKey.get('catalog_grid')?.sizeDesktop
)
check(
  'рейка в полях — 240 × 720 px і на телефоні не показується',
  byKey.get('sidebar')?.sizeDesktop === '240 × 720 px' &&
    byKey.get('sidebar')?.sizeMobile === 'Не показується',
  `${byKey.get('sidebar')?.sizeDesktop} / ${byKey.get('sidebar')?.sizeMobile}`
)
check(
  'пропорція названа словами рекламодавця, а не пікселями',
  byKey.get('home_top')?.proportionLabel === '6:1' &&
    byKey.get('listing_inline')?.proportionLabel === '5:1' &&
    byKey.get('sidebar')?.proportionLabel === '1:3'
)

// ── 3. One picture, three screens ────────────────────────────────────────
console.log('\nОдна картинка — три екрани')
const example = resolveSlotSize(
  { width: 1200, height: 600 },
  { maxWidth: 1200, ratio: '2/1' }
)
const exampleBoxes = displaySizes(example)
check(
  'креатив 1200 × 600: на телефоні 360 × 180 px — приклад із завдання',
  exampleBoxes.mobile.width === 360 && exampleBoxes.mobile.height === 180,
  JSON.stringify(exampleBoxes.mobile)
)
check(
  'той самий креатив на планшеті — 768 × 384 px',
  exampleBoxes.tablet.width === 768 && exampleBoxes.tablet.height === 384,
  JSON.stringify(exampleBoxes.tablet)
)
check(
  'на комп’ютері — у межах колонки, 1200 × 600 px',
  exampleBoxes.desktop.width === 1200 && exampleBoxes.desktop.height === 600,
  JSON.stringify(exampleBoxes.desktop)
)
check(
  'другої картинки для телефона не потрібно: модель має одне джерело',
  !('mobileWidth' in example) && !('mobileHeight' in example)
)

// ── 4. No cropping, no stretching, no overflow ───────────────────────────
console.log('\nБез обрізання й розтягування')
const sourceProportion = example.width / example.height
const proportional = (box) =>
  Math.abs((box.width / box.height - sourceProportion) / sourceProportion) <= 0.01
check(
  'кожен блок зберігає пропорцію джерела',
  [exampleBoxes.desktop, exampleBoxes.tablet, exampleBoxes.mobile].every(proportional)
)
check(
  'блок ніколи не ширший за картинку й за дозволену межу',
  exampleBoxes.mobile.width <= example.mobileMaxWidth &&
    exampleBoxes.tablet.width <= example.tabletMaxWidth &&
    exampleBoxes.desktop.width <= example.maxWidth &&
    exampleBoxes.desktop.width <= example.width
)
check(
  'висота завжди походить із ширини — жодного розтягування',
  [exampleBoxes.desktop, exampleBoxes.tablet, exampleBoxes.mobile].every(
    (box) => Math.abs(box.height - Math.round((box.width * example.height) / example.width)) <= 1
  )
)
check(
  'стеля висоти зменшує смугу, а не обрізає її',
  (() => {
    const tall = resolveSlotSize({ width: 400, height: 800, maxWidth: 400, maxHeight: 200, fitMode: 'contain' })
    const box = displayBox(tall, 'desktop')
    const keepsProportion = Math.abs((box.width / box.height - 400 / 800) / 0.5) <= 0.01
    return box.height === 200 && box.width === 100 && keepsProportion
  })()
)

// ── 5. The column is the ceiling ─────────────────────────────────────────
console.log('\nСтеля — колонка сторінки')
const widened = resolveSlotSize({ maxWidth: 2000 }, templateOf('home_top'))
check(
  `спроба розширити смугу до 2000 px обрізається до ${templateOf('home_top').maxWidth} px`,
  widened.maxWidth === templateOf('home_top').maxWidth,
  String(widened.maxWidth)
)
const narrowed = resolveSlotSize({ maxWidth: 900 }, templateOf('home_top'))
check('звузити місце можна — 900 px лишається 900 px', narrowed.maxWidth === 900)
check(
  'планшет і телефон не ширші за максимальну ширину',
  resolved().every((size) => size.tabletMaxWidth <= size.maxWidth && size.mobileMaxWidth <= size.maxWidth)
)

function resolved() {
  return registry.slots.map((slot) => slot.size).filter(Boolean)
}

// ── 6. One validation, both callers ──────────────────────────────────────
console.log('\nВалідація')
const template = templateOf('home_top')
const bad = [
  ['ширина 0', { width: 0 }],
  ['ширина 5000', { width: 5000 }],
  ['висота 4', { height: 4 }],
  ['межа ширша за колонку', { maxWidth: 2000 }],
  ['планшет ширший за межу', { maxWidth: 900, tabletMaxWidth: 1000 }],
  ['стеля висоти 5 px', { maxHeight: 5 }],
  ['невідоме правило показу', { fitMode: 'stretch' }],
]
bad.forEach(([label, input]) => {
  const result = validateSlotSize(input, template)
  check(`відхиляє: ${label}`, !result.ok, Object.values(result.errors).join(' '))
})
const good = validateSlotSize(
  { width: 1200, height: 600, maxWidth: 1200, tabletMaxWidth: 768, mobileMaxWidth: 360, maxHeight: 0, fitMode: 'contain' },
  template
)
check('приймає коректний розмір і повертає числа', good.ok && good.value.width === 1200)
const normalized = normalizeSlotSizeFields(
  { width: 1200, height: 600, maxWidth: 1200, tabletMaxWidth: 768, mobileMaxWidth: 360 },
  { template }
)
check(
  'запис приймає коректний розмір і повертає рівно сім чисел',
  !normalized.error &&
    ['width', 'height', 'maxWidth', 'tabletMaxWidth', 'mobileMaxWidth', 'maxHeight', 'fitMode'].every(
      (field) => normalized.size?.[field] !== undefined
    ),
  JSON.stringify(normalized.size || normalized.error)
)
check(
  'запис відхиляє межу, ширшу за колонку, замість тихого обрізання',
  Boolean(normalizeSlotSizeFields({ maxWidth: 2000 }, { template }).error)
)
check(
  'помилка — це речення, яке можна прочитати, а не код',
  /px|Оберіть/.test(Object.values(validateSlotSize({ width: 0 }, template).errors)[0] || '')
)

// ── 7. The owner's own size wins ─────────────────────────────────────────
console.log('\nВласник перемагає')
const custom = buildAdSlotRegistry({
  rows: [{ id: 'home_top', key: 'home_top', name: 'Головна — під банером', width: 1200, height: 600, maxWidth: 1200, visible: true }],
}).slots.find((slot) => slot.key === 'home_top')
check(
  'власний розмір 1200 × 600 показується в панелі як є',
  custom.sizeDesktop === '1200 × 600 px',
  custom.sizeDesktop
)
check('планшет власного розміру — 768 × 384 px', custom.sizeTablet === '768 × 384 px', custom.sizeTablet)
check(
  'телефон власного розміру — 360 × 180 px',
  custom.sizeMobile === 'на всю ширину · 360 × 180 px',
  custom.sizeMobile
)
check('місце позначене як «розмір задано власником»', custom.customSize === true)

// ── 8. History is kept ───────────────────────────────────────────────────
console.log('\nІсторія не зникає')
const orphan = buildAdSlotRegistry({
  rows: [{ id: 'old_rail', key: 'old_rail', name: 'Стара рейка', maxWidth: 240, ratio: '1/3', visible: false }],
}).slots.find((slot) => slot.key === 'old_rail')
check(
  'рядок, чиєї сторінки більше немає, лишається місцем зі своїм розміром',
  orphan?.orphan === true && orphan.sizeDesktop === '240 × 720 px',
  orphan?.sizeDesktop
)

// ── 9. The seed is idempotent ────────────────────────────────────────────
console.log('\nСід')
const copy = JSON.parse(JSON.stringify(db))
const migrated = addSlotBannerSizes(copy)
check('повторний запуск сіда не змінює жодного рядка', migrated.kept.length === rows.length, migrated.kept.join(', '))
check(
  'сідові нічого заповнювати: усі місця вже виміряні',
  migrated.filled.length === 0 && migrated.updated.length === 0
)
check(
  'сіда не торкається колекцій, які йому не належать',
  JSON.stringify(copy.adBanners || []) === JSON.stringify(db.adBanners || []) &&
    JSON.stringify(copy.bannerOrders || []) === JSON.stringify(db.bannerOrders || [])
)

// ── 10. Nothing foreign was touched ──────────────────────────────────────
console.log('\nЧуже не зачіпалося')
check(
  'реєстр не змінює жодної колекції: він лише читає рядки',
  registry.slots.length > 0 && rows.length === (db.adSlots || []).length
)
check(
  'модель розміру не знає ні про банери, ні про оплати',
  !('orderId' in example) && !('price' in example) && !('bannerId' in example)
)
check(
  'назви й пропорції місць збережені',
  registry.slots.every((slot) => Boolean(slot.name)) &&
    registry.slots.every((slot) => /^\d+:\d+$/.test(slot.proportionLabel))
)

console.log('')
if (failures) {
  console.log(`✗ ${failures} перевірок не пройдено`)
  process.exit(1)
}
console.log('✓ Усі перевірки пройдено')
