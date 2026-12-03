// ── ФОРМА БАНЕРА, КРОК 03: РОЗМІР, ЯКИЙ БЕРЕТЬСЯ З МІСЦЯ — ПРИЙМАЛЬНА ПЕРЕВІРКА
//
//   node scripts/banner-form-size-check.mjs
//
// Частина 3 із 8: після вибору рекламного місця форма сама показує розмір
// банера. Перевіряється те, на що власник спирається, коли платить за смугу:
//
//   1. ЦИФРИ ФОРМИ — ЦЕ ЦИФРИ МІСЦЯ. Кожне місце з GET /api/banner-form/options
//      (та сама відповідь, яку отримує браузер) дає у формі рівно ту ширину й
//      висоту, які віддає сервер і які малює вітрина. Раніше форма читала числа
//      не з того рівня запису й друкувала типовий розмір макета (1240 × 155) для
//      всіх місць — тут це впіймано на кожному з них.
//   2. МАКЕТ → ТРИ ЕКРАНИ. Desktop, Tablet і Mobile зберігають пропорцію, телефон
//      не ширший за 360 px, і жоден екран не ширший за власний розмір місця.
//   3. ЗМІНА МІСЦЯ → ЗМІНА РОЗМІРУ. «Каталог — над товарами» й «Каталог — усередині
//      сітки» показують різні числа в тому самому блоці.
//   4. РОЗМІР НЕ ВВОДИТЬСЯ РУКАМИ. У формі немає жодного поля ширини/висоти —
//      тільки читання; змінити розмір можна лише у вкладці «Місця розміщення»,
//      і посилання туди стоїть під числами.
//   5. МІСЦЕ БЕЗ ВЛАСНОГО РОЗМІРУ. Чернетку зберегти можна (з попередженням),
//      публікацію — ні: валідатор відмовляє в полі «розмір», бо сайт намалював би
//      картинку на ширині, якої сторінка не резервувала.
//   6. РЕДАГУВАННЯ. Збережений банер відкривається зі своїм місцем, і форма бере
//      АКТУАЛЬНИЙ розмір цього місця, а не той, що був на момент збереження.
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

// ── The places, exactly as the form receives them ─────────────────────────
//
// `bannerFormOptions` is the function behind GET /api/banner-form/options, so the
// slots below are the browser's own objects — nested `size`, `sizeSet`, `sizes`.
const { bannerFormOptions } = await import(url('server-banner-form.js'))
const { buildAdSlotRegistry } = await import(url('src/lib/adSlotRegistry.js'))
const options = bannerFormOptions(db)
const slots = options.slots

// The same places in the REGISTRY's flat shape — the one the storefront and the
// server's validation read. Both shapes must resolve to the same numbers.
const registrySlots = buildAdSlotRegistry({ rows: db.adSlots || [] }).slots

console.log(`\nМісць у реєстрі: ${slots.length}`)

const {
  boxesOfSlot,
  draftFromBanner,
  emptyDraft,
  sizeGuardOf,
  sizeOfSlot,
  sizeRowsOfSlot,
  slotOfDraft,
} = await import(url('src/features/admin/bannerAds/bannerFormDraft.js'))
const { DEVICE_KEYS, displayBox, sizeLabel, slotSizeOf } = await import(url('src/lib/bannerSize.js'))
const { validateBannerDraft } = await import(url('src/lib/bannerSchedule.js'))
const { bannerAdsPath } = await import(url('src/features/admin/bannerAdsNav.js'))

// ── 1. The numbers the form prints are the place's own ────────────────────
console.log('\n1. Розмір приходить від місця, а не з макета')

let sizeMismatch = []
let phoneTooWide = []
let proportionBroken = []
let widerThanPlace = []
slots.forEach((slot) => {
  const size = sizeOfSlot(slot)
  const server = slot.size
  if (!size || size.width !== server.width || size.height !== server.height) {
    sizeMismatch.push(`${slot.key}: форма ${size?.width}×${size?.height}, сервер ${server.width}×${server.height}`)
  }
  const boxes = boxesOfSlot(slot)
  if (boxes.mobile.width > 360) phoneTooWide.push(`${slot.key}: ${sizeLabel(boxes.mobile)}`)
  DEVICE_KEYS.forEach((device) => {
    const box = boxes[device]
    const expected = displayBox(size, device)
    if (sizeLabel(box) !== sizeLabel(expected)) {
      proportionBroken.push(`${slot.key}/${device}`)
    }
    if (box.width > size.width) widerThanPlace.push(`${slot.key}/${device}`)
  })
  // The storefront reads the FLAT record: the very same arithmetic must answer
  // the same numbers, or the panel would promise a size the page does not draw.
  const flat = registrySlots.find((one) => one.key === slot.key)
  const flatSize = flat ? slotSizeOf(flat) : null
  if (!flatSize || flatSize.width !== size.width || flatSize.height !== size.height) {
    sizeMismatch.push(`${slot.key}: реєстр ${flatSize?.width}×${flatSize?.height} ≠ форма ${size.width}×${size.height}`)
  }
})
note(
  slots
    .map((slot) => {
      const size = sizeOfSlot(slot)
      return `${slot.key} ${size.width}×${size.height}`
    })
    .join(' · ')
)
check('кожне місце дає формі свою ширину й висоту', sizeMismatch.length === 0, sizeMismatch.join('; '))
check(
  'розмір не сходиться до типового 1240 × 155 для всіх місць',
  new Set(slots.map((slot) => `${sizeOfSlot(slot).width}×${sizeOfSlot(slot).height}`)).size > 1,
  slots.map((slot) => `${slot.key}=${sizeOfSlot(slot).width}×${sizeOfSlot(slot).height}`).join(', ')
)
check(
  'різні місця мають різні розміри (600, 760, 240 — не 1240)',
  sizeOfSlot(slots.find((slot) => slot.key === 'catalog_grid')).width === 600 &&
    sizeOfSlot(slots.find((slot) => slot.key === 'listing_inline')).width === 760 &&
    sizeOfSlot(slots.find((slot) => slot.key === 'sidebar')).width === 240
)
check('телефон не ширший за 360 px у жодному місці', phoneTooWide.length === 0, phoneTooWide.join('; '))
check('кожен екран має ту саму пропорцію, що макет', proportionBroken.length === 0, proportionBroken.join('; '))
check('жоден екран не ширший за розмір місця', widerThanPlace.length === 0, widerThanPlace.join('; '))

// The brief's own example: 1240 × 207 in a 360px phone column → 360 × 60.
const homeTop = slots.find((slot) => slot.key === 'home_top')
check(
  'макет 1240 × 207 на телефоні стає 360 × 60 — пропорція збережена',
  sizeLabel(boxesOfSlot(homeTop).mobile) === '360 × 60 px',
  sizeLabel(boxesOfSlot(homeTop).mobile)
)
check(
  'розмір місця — це шість рядків: макет, три екрани, стеля висоти, правило',
  sizeRowsOfSlot(homeTop).length === 6 &&
    sizeRowsOfSlot(homeTop)[0].value === sizeLabel(sizeOfSlot(homeTop))
)

// ── 2. A place without its own size cannot be published into ──────────────
console.log('\n2. Місце без власного розміру')

const unsized = { ...registrySlots.find((slot) => slot.key === 'catalog'), sizeSet: false }
check('місце без власного розміру впізнається', sizeGuardOf(unsized).state === 'unset')
check(
  'форма каже, який розмір узято і де його задати',
  /типовий розмір макета сторінки/.test(sizeGuardOf(unsized).message) &&
    /Місцях розміщення/.test(sizeGuardOf(unsized).message),
  sizeGuardOf(unsized).message
)
const sizedSlot = registrySlots.find((slot) => slot.key === 'catalog')
const sizedGuard = sizeGuardOf(sizedSlot)
check('місце зі своїм розміром — готове', sizedGuard.state === 'ok' && sizedGuard.width > 0)

const catalogDraft = {
  title: 'Каталог — грудень',
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  pageLabel: 'Каталог',
  slotKey: 'catalog',
  imageUrl: '/uploads/some-banner.png',
  imageWidth: 1240,
  imageHeight: 155,
  href: '/catalog',
  price: '900',
  startsAt: '2026-12-01T09:00',
  endsAt: '2026-12-08T09:00',
}
const now = Date.parse('2026-12-02T09:00')

const draftSave = validateBannerDraft(catalogDraft, { slots: [unsized], publish: false, now })
check(
  'чернетку в місце без розміру зберегти можна — з попередженням',
  draftSave.ok && Boolean(draftSave.warnings.size),
  JSON.stringify(draftSave.errors)
)
const publishSave = validateBannerDraft(catalogDraft, { slots: [unsized], publish: true, now })
check(
  'публікацію в місце без розміру відхилено — у полі «розмір»',
  !publishSave.ok && Boolean(publishSave.errors.size),
  JSON.stringify(publishSave.errors)
)
check(
  'відмова називає, де задати розмір',
  /Місця розміщення/.test(publishSave.errors.size || ''),
  publishSave.errors.size
)
check(
  'місце зі своїм розміром публікується без відмов у полі «розмір»',
  validateBannerDraft(catalogDraft, { slots: [sizedSlot], publish: true, now }).errors.size === undefined
)
check(
  'місце, про розмір якого нічого не сказано, не блокується (старі виклики)',
  validateBannerDraft(catalogDraft, { slots: registrySlots, publish: true, now }).errors.size === undefined
)

// ── 3. The band, rendered for real ────────────────────────────────────────
//
// The numbers above are arithmetic; the owner sees markup. So the component is
// bundled and rendered to static markup with the same slot objects the API
// returned, and the check reads the pixels out of the HTML.
const bundleDir = mkdtempSync(join(tmpdir(), 'banner-size-'))
const casesFile = join(bundleDir, 'cases.json')
const entryFile = join(bundleDir, 'entry.jsx')

const cases = {
  grid: { slot: slots.find((slot) => slot.key === 'catalog_grid'), image: { url: '/uploads/some-banner.png' } },
  catalog: { slot: slots.find((slot) => slot.key === 'catalog'), image: {} },
  unset: {
    slot: {
      ...slots.find((slot) => slot.key === 'catalog'),
      sizeSet: false,
    },
    image: {},
    warning: 'Власний розмір цього місця не задано — показано типовий розмір макета сторінки.',
  },
  none: { slot: null, image: {} },
}
writeFileSync(casesFile, JSON.stringify({ cases }))
writeFileSync(
  entryFile,
  `
  import React from 'react'
  import { renderToStaticMarkup } from 'react-dom/server'
  import { MemoryRouter } from 'react-router-dom'
  import { readFileSync } from 'node:fs'
  import BannerDevicePreview from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerDevicePreview.jsx'))}

  const cases = JSON.parse(readFileSync(${JSON.stringify(casesFile)}, 'utf8')).cases

  export function draw(name) {
    const one = cases[name] || {}
    return renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(BannerDevicePreview, {
          slot: one.slot || null,
          image: one.image || {},
          error: one.error || '',
          warning: one.warning || '',
          title: one.title || '',
        })
      )
    )
  }
  `
)
const bundleFile = resolve(ROOT, 'tmp/.banner-size-bundle.mjs')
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

console.log('\n3. Те, що бачить власник')

const gridSlot = slots.find((slot) => slot.key === 'catalog_grid')
const grid = ui.draw('grid')
check('блок називає повний розмір макета', grid.includes('600 × 150 px'), 'немає «600 × 150 px»')
check('блок називає ширину окремо', grid.includes('Ширина') && grid.includes('600 px'))
check('блок називає висоту окремо', grid.includes('Висота') && grid.includes('150 px'))
check('блок називає пропорцію', grid.includes('4:1'))
check(
  'блок показує три екрани й правило показу',
  grid.includes('Desktop') && grid.includes('Tablet') && grid.includes('Mobile') && grid.includes('Правило показу')
)
check(
  'числа телефону в блоці — ті самі, що малює сайт',
  grid.includes(sizeLabel(boxesOfSlot(gridSlot).mobile)),
  sizeLabel(boxesOfSlot(gridSlot).mobile)
)
check(
  'біля чисел сказано, що розмір не вводиться у картці банера',
  /не вводиться в картці банера/.test(grid)
)
check(
  'посилання веде в «Місця розміщення»',
  grid.includes('Змінити розмір місця') && grid.includes(`href="${bannerAdsPath('slots')}"`),
  bannerAdsPath('slots')
)
check(
  'у блоці немає жодного поля вводу розміру',
  !/<input/.test(grid) && !/<select/.test(grid)
)

const catalogBand = ui.draw('catalog')
check(
  'інше місце — інші числа в тому самому блоці',
  catalogBand.includes('1240 × 155 px') && !catalogBand.includes('600 × 150 px')
)

const unsetBand = ui.draw('unset')
check(
  'місце без власного розміру попереджає просто в блоці',
  /типовий розмір макета сторінки/.test(unsetBand)
)

const noneBand = ui.draw('none')
check(
  'без обраного місця блок каже, що розмір з’явиться після вибору',
  /Розмір з’явиться/.test(noneBand) && !noneBand.includes('Змінити розмір місця')
)

// ── 4. Nothing in the form lets a size be typed ───────────────────────────
console.log('\n4. Розмір не вводиться руками')

const formSource = readFileSync('src/features/admin/bannerAds/BannerFormPanel.jsx', 'utf8')
const pickerSource = readFileSync('src/features/admin/bannerAds/BannerSlotPicker.jsx', 'utf8')
const previewSource = readFileSync('src/features/admin/bannerAds/BannerDevicePreview.jsx', 'utf8')
const dialogSource = readFileSync('src/features/admin/bannerSlots/SlotEditorDialog.jsx', 'utf8')

check(
  'у формі баннера немає поля ширини/висоти',
  !/setField\('(width|height|maxWidth|mobileMaxWidth|tabletMaxWidth)'/.test(formSource) &&
    !/name="(width|height)"/.test(formSource + pickerSource)
)
check(
  'розмір у формі лише читається з місця',
  /sizeGuardOf/.test(previewSource) && /sizeRowsOfSlot/.test(previewSource)
)
check(
  'розмір місця редагують в іншому місці — у редакторі місця',
  /width/.test(dialogSource) && /height/.test(dialogSource)
)

// ── 5. Editing a stored banner reads the CURRENT size ─────────────────────
console.log('\n5. Редагування банера')

const storedRow = {
  id: 'check-banner-1',
  title: 'Каталог — сітка',
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  pageLabel: 'Каталог',
  slotKey: 'catalog_grid',
  imageUrl: '/uploads/some-banner.png',
  imageWidth: 600,
  imageHeight: 150,
  status: 'draft',
}
const draft = draftFromBanner(storedRow)
check(
  'збережений банер відкривається зі своєю сторінкою й місцем',
  draft.pageId === 'catalog' && draft.slotKey === 'catalog_grid'
)
const storedSlot = slotOfDraft(slots, draft.slotKey)
const storedGuard = sizeGuardOf(storedSlot)
check(
  'форма бере актуальний розмір цього місця',
  storedGuard.state === 'ok' && storedGuard.width === 600 && storedGuard.height === 150,
  `${storedGuard.width}×${storedGuard.height}`
)
const movedSlot = slotOfDraft(slots, 'catalog')
check(
  'після зміни місця розмір інший — старого числа ніде не лишилось',
  sizeGuardOf(movedSlot).width === 1240 && sizeGuardOf(movedSlot).height === 155
)
check(
  'банер, чиє місце зникло, каже про це, а не показує «0 × 0»',
  sizeGuardOf(null).state === 'none' && /Розмір з’явиться/.test(sizeGuardOf(null).message)
)
check('порожня чернетка не містить розміру як поля', !('width' in emptyDraft()) && !('height' in emptyDraft()))

// ── 6. Nothing was written ────────────────────────────────────────────────
console.log('\n6. Дані не змінені')
check('db.json після перевірки — байт у байт той самий', readFileSync('db.json', 'utf8') === DB_TEXT)

console.log(
  failures
    ? `\n${failures} перевірок не пройдено.`
    : '\nУсі перевірки пройдено: розмір береться з рекламного місця.'
)
process.exit(failures ? 1 : 0)
