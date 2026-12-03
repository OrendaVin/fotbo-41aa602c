// Адмінка · розміри рекламного місця й живий предпросмотр — ПРИЙМАЛЬНА ПЕРЕВІРКА.
//
//   node scripts/banner-fit-admin-check.mjs
//
// Перевіряються обіцянки цього кроку, а не окрема функція:
//
//   1. АРИФМЕТИКА ЗАВДАННЯ. Макет 1200 × 600 у місці, яке на комп’ютері
//      показується 1240 px, на планшеті — 768 × 384, на телефоні — 360 × 180.
//      Пропорція зберігається завжди: жоден пристрій не розтягує картинку;
//   2. РЕДАКТО Р МІСЦЯ має шість числових полів розміру (ширина й висота макета,
//      максимум на комп’ютері, планшеті, телефоні, обмеження висоти) і вибір
//      правила показу — зі значеннями, які вже лежать у базі;
//   3. ЖИВИЙ ПРЕДПРОСМОТР показує ОДНЕ завантажене зображення у трьох
//      адаптивних розмірах: Desktop / Tablet / Mobile перемикаються, цифри під
//      кадром — точні пікселі, картинка вписана цілком (`object-contain`) і
//      ніколи не обрізана (`object-cover` немає в розмітці);
//   4. ПОРОЖНЄ МІСЦЕ не малює вигаданого кадру: без банера в розмітці немає
//      жодного <img>, а є чесний напис;
//   5. ВИМКНЕНИЙ ПРИСТРІЙ не бреше: смуга, вимкнена для телефона, так і каже;
//   6. ТАБЛИЦЯ місць показує розмір макета поруч із розміром показу, а підпис
//      під нею більше не каже «розміри не редагуються» — тепер вони ваші;
//   7. КАРТКА «ПЕРЕГЛЯНУТИ» показує макет, три екрани й правило показу;
//   8. ПОПЕРЕДНІЙ ПЕРЕГЛЯД «ТОВ-БАННЕРА» більше не обіцяє обрізання, якого
//      сторінка не робить: широке зображення вписується цілком.
//
// Рендер справжній: компоненти складаються esbuild-ом і рендеряться
// react-dom/server із реальними рядками db.json → adSlots. Мережа не потрібна.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const { buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const { displayBox, resolveSlotSize, sizeLabel, validateSlotSize } = await import('../src/lib/bannerSize.js')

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

// ── 1. The arithmetic of the brief ─────────────────────────────────────────
console.log('Один макет — три екрани (чиста логіка)')

const creative = resolveSlotSize(
  { width: 1200, height: 600, maxWidth: 1240, tabletMaxWidth: 768, mobileMaxWidth: 360, maxHeight: 0 },
  { maxWidth: 1240, ratio: '6/1' }
)
const desktop = displayBox(creative, 'desktop')
const tablet = displayBox(creative, 'tablet')
const phone = displayBox(creative, 'mobile')

check('макет 1200 × 600 зберігає свою ширину на комп’ютері', desktop.width === 1200 && desktop.height === 600, JSON.stringify(desktop))
check('на планшеті той самий макет стає 768 × 384', tablet.width === 768 && tablet.height === 384, JSON.stringify(tablet))
check('на телефоні — рівно 360 × 180, як у завданні', phone.width === 360 && phone.height === 180, JSON.stringify(phone))
check(
  'пропорція однакова на всіх трьох екранах',
  Math.abs(desktop.width / desktop.height - tablet.width / tablet.height) < 0.001 &&
    Math.abs(tablet.width / tablet.height - phone.width / phone.height) < 0.001
)
check('цифри підписані як «1200 × 600 px»', sizeLabel(desktop) === '1200 × 600 px', sizeLabel(desktop))

// ── 2. The components, rendered ────────────────────────────────────────────
const db = JSON.parse(readFileSync('db.json', 'utf8'))
const slots = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] }).slots
const slot = slots.find((one) => one.key === 'home_top') || slots[0]

const entry = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import BannerFitPreview from './src/features/admin/bannerSlots/BannerFitPreview.jsx'
import SlotEditorDialog, { SlotViewDialog } from './src/features/admin/bannerSlots/SlotEditorDialog.jsx'
import SlotsPanel from './src/features/admin/bannerSlots/SlotsPanel.jsx'
import ProductBannerPreview from './src/features/admin/ProductBannerPreview.jsx'

export const renderPreview = (props) =>
  renderToStaticMarkup(React.createElement(BannerFitPreview, props))

export const renderProductPreview = (banner) =>
  renderToStaticMarkup(
    React.createElement(ProductBannerPreview, {
      banner,
      status: 'active',
      statusLabel: 'Показується',
      daysLeft: 3,
      endsAtLabel: '01.12.2026',
    })
  )

export const renderEditor = (slot) =>
  renderToStaticMarkup(
    React.createElement(SlotEditorDialog, { slot, open: true, onClose: () => {}, onSaved: () => {} })
  )

export const renderView = (slot) =>
  renderToStaticMarkup(
    React.createElement(SlotViewDialog, { slot, open: true, onClose: () => {}, onEdit: () => {} })
  )

export const renderPanel = (inventory) =>
  renderToStaticMarkup(React.createElement(SlotsPanel, { inventory }))
`

const dir = mkdtempSync(join(tmpdir(), 'banner-fit-'))
const outfile = join(dir, 'bundle.mjs')
await build({
  stdin: { contents: entry, resolveDir: process.cwd(), loader: 'jsx', sourcefile: 'entry.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server'],
  logLevel: 'silent',
})
const mod = await import(pathToFileURL(outfile).href)

// ── 3. The live preview ────────────────────────────────────────────────────
console.log('\nЖивий предпросмотр на реальному зображенні')
const imageUrl = '/uploads/1796064800464-103d0e8b.png'
const previewHtml = mod.renderPreview({
  size: creative,
  imageUrl,
  imageTitle: 'Тиждень знижок',
  imageLive: true,
  devices: { desktop: true, mobile: true },
})

check('кадр рендериться', previewHtml.length > 800)
check('є перемикач трьох екранів', ['Desktop', 'Tablet', 'Mobile'].every((label) => previewHtml.includes(label)))
check('показано розмір макета', previewHtml.includes('1200 × 600 px'))
check('показано, що дістає комп’ютер', previewHtml.includes('1200 × 600 px'))
check('показано, що дістає планшет', previewHtml.includes('768 × 384 px'))
check('показано, що дістає телефон', previewHtml.includes('360 × 180 px'))
check('зображення вписане цілком — object-contain', previewHtml.includes('object-contain'))
check('зображення не обрізане — object-cover немає', !previewHtml.includes('object-cover'))
check('пропорція задана через aspect-ratio', /aspect-ratio:\s*1200\s*\/\s*600/.test(previewHtml), 'aspect-ratio не знайдено')
check('у розмітці справжнє зображення банера', previewHtml.includes(imageUrl))
check('кадр має width/height, щоб не стрибати', /width="1200"/.test(previewHtml) && /height="600"/.test(previewHtml))
check('сказано, що банер показується зараз', previewHtml.includes('показується в місці зараз'))
check('друге фото для телефона не потрібне — так і написано', previewHtml.includes('друге фото для телефона не потрібне'))

const emptyHtml = mod.renderPreview({ size: creative, imageUrl: '', devices: { desktop: true, mobile: true } })
check('без банера кадр не малює <img>', !emptyHtml.includes('<img'))
check('без банера сказано чесно', emptyHtml.includes('Банер ще не завантажено'))
check('порожня смуга не займає місця на сайті — так і написано', emptyHtml.includes('на сайті не займає місця'))

const phoneOffHtml = mod.renderPreview({ size: creative, imageUrl, devices: { desktop: true, mobile: false } })
check('вимкнений телефон названий словом', phoneOffHtml.includes('не показується'))

const ceiling = resolveSlotSize(
  { width: 1200, height: 1200, maxWidth: 1240, tabletMaxWidth: 768, mobileMaxWidth: 360, maxHeight: 200, fitMode: 'contain' },
  { maxWidth: 1240, ratio: '8/1' }
)
const ceilingHtml = mod.renderPreview({ size: ceiling, imageUrl, devices: { desktop: true, mobile: true } })
check('обмеження висоти пояснене, а не приховане', ceilingHtml.includes('Висота обмежена 200 px'))

// ── 4. The place editor ────────────────────────────────────────────────────
console.log(`\nРедактор місця «${slot.name}»`)
const editorHtml = mod.renderEditor(slot)
check('редактор рендериться', editorHtml.length > 3000)
check('є блок розміру', editorHtml.includes('Розмір банера'))
check('є поле ширини макета', editorHtml.includes('Ширина макета, px'))
check('є поле висоти макета', editorHtml.includes('Висота макета, px'))
check('є максимум на комп’ютері', editorHtml.includes('Ширина на комп’ютері'))
check('є ширина планшета', editorHtml.includes('На планшеті'))
check('є ширина телефона', editorHtml.includes('На телефоні'))
check('є обмеження висоти', editorHtml.includes('Обмеження висоти, px'))
check('є правило показу', editorHtml.includes('Вписувати повністю') && editorHtml.includes('Заповнювати ширину'))
check('поля заповнені розміром із бази', editorHtml.includes(`value="${slot.width}"`) && editorHtml.includes(`value="${slot.height}"`))
check('поля показу заповнені з бази', editorHtml.includes(`value="${slot.maxWidth}"`) && editorHtml.includes(`value="${slot.mobileMaxWidth}"`))
check('у редакторі є живий предпросмотр', editorHtml.includes('Попередній перегляд'))
check('предпросмотр має три екрани', ['Desktop', 'Tablet', 'Mobile'].every((label) => editorHtml.includes(label)))
check('пропорція макета порахована й показана', editorHtml.includes(slot.proportion))
check('сказано, що колонку задає верстка', editorHtml.includes('Ширину колонки задає верстка сторінки'))
check('перевірка розміру справді є в коді', read('src/features/admin/bannerSlots/SlotEditorDialog.jsx').includes('validateSlotSize'))
check(
  'розмір зберігається тими самими сімома полями',
  ['width:', 'height:', 'maxWidth:', 'tabletMaxWidth:', 'mobileMaxWidth:', 'maxHeight:', 'fitMode:'].every(
    (field) => read('src/features/admin/bannerSlots/SlotEditorDialog.jsx').includes(field)
  )
)

// ── 5. The «Переглянути» sheet and the table ───────────────────────────────
console.log('\nКартка місця й таблиця')
const viewHtml = mod.renderView(slot)
check('картка показує розмір макета', viewHtml.includes(sizeLabel({ width: slot.width, height: slot.height })))
check('картка показує три екрани', viewHtml.includes('Розмір Desktop') && viewHtml.includes('Розмір Tablet') && viewHtml.includes('Розмір Mobile'))
check('картка показує правило показу', viewHtml.includes('Правило показу'))
check('картка має предпросмотр', viewHtml.includes('Попередній перегляд'))

const panelHtml = mod.renderPanel({ status: 'ready', slots, error: '', reload: () => {} })
check('таблиця має сім колонок завдання', [
  'Сторінка сайту',
  'Назва рекламного місця',
  'Розташування',
  'Розмір Desktop',
  'Розмір Mobile',
  'Статус',
  'Дія',
].every((title) => panelHtml.includes(title)))
check('у колонці розміру видно макет', panelHtml.includes('макет '))
check('підпис під таблицею більше не каже «не редагуються»', !panelHtml.includes('не редагуються'))
check('підпис каже, що ширину задає власник', panelHtml.includes('Розмір макета задаєте ви'))
check('підпис каже, що колонка сторінки — стеля', panelHtml.includes('не може бути більшою за колонку'))

// ── 6. Saving changes nothing behind the owner's back ──────────────────────
console.log('\nЗбереження без сюрпризів')
const fieldsOf = (one) => ({
  width: one.width,
  height: one.height,
  maxWidth: one.maxWidth,
  tabletMaxWidth: one.tabletMaxWidth,
  mobileMaxWidth: one.mobileMaxWidth,
  maxHeight: one.maxHeight,
  fitMode: one.fitMode,
})
const templateOf = (one) => ({ maxWidth: one.containerWidth || one.maxWidth })

const refused = slots.filter((one) => !validateSlotSize(fieldsOf(one), templateOf(one)).ok)
check(
  'кожне місце з бази проходить ту саму перевірку, що й у формі',
  refused.length === 0,
  refused.map((one) => one.key).join(', ')
)

const drifted = slots.filter((one) => {
  const resolved = resolveSlotSize(fieldsOf(one), templateOf(one))
  return (
    resolved.width !== one.width ||
    resolved.height !== one.height ||
    resolved.maxWidth !== one.maxWidth ||
    resolved.tabletMaxWidth !== one.tabletMaxWidth ||
    resolved.mobileMaxWidth !== one.mobileMaxWidth ||
    resolved.maxHeight !== one.maxHeight ||
    resolved.fitMode !== one.fitMode
  )
})
check(
  'відкрити місце й натиснути «Зберегти» не змінює жодного числа',
  drifted.length === 0,
  drifted.map((one) => one.key).join(', ')
)

// ── 7. The listing-page place preview tells the same truth ─────────────────
console.log('\nПопередній перегляд «Тов-баннера»')
const productHtml = mod.renderProductPreview({
  imageDesktopUrl: imageUrl,
  linkUrl: '/catalog',
  name: 'Тиждень знижок',
})
check('кадр рендериться', productHtml.length > 800)
check('широке зображення вписане цілком', productHtml.includes('object-contain'))
check('обрізання в розмітці немає', !productHtml.includes('object-cover'))
check('сказано, що обрізання немає', productHtml.includes('Нічого не обрізається'))
check('старий підпис про обрізання прибрано', !productHtml.includes('обрізане по центру'))
check('друге фото позначене як необов’язкове', productHtml.includes('Окремого зображення для телефона немає'))

console.log('')
if (failures) {  console.log(`✗ Провалено ${failures} перевірок.`)
  process.exit(1)
}
console.log('✓ Усі перевірки пройдено: розміри редагуються, предпросмотр показує справжнє зображення у трьох розмірах.')
