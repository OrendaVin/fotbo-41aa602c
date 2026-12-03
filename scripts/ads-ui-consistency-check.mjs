// РЕКЛАМА › єдине оформлення — ПРИЙМАЛЬНА ПЕРЕВІРКА ЕКРАНІВ.
//
//   node scripts/ads-ui-consistency-check.mjs
//
// Цей скрипт не перевіряє гроші (це роблять ads-*-check.mjs) і нічого не пише:
// він перевіряє, що шість екранів адмінки, «Моя реклама» в кабінеті й рекламне
// місце на сторінці оголошення виглядають як ОДИН сайт. Кожна перевірка нижче —
// це правило з src/design-system.md, застосоване до файлів реклами:
//
//   1. одна палітра: жодного чужого кольору (red-*, amber-*, slate-*, …);
//   2. один стан: пігулка стану — тільки StatusChip, а не власна копія;
//   3. одна шкала заголовків: заголовок картки — font-serif text-base;
//   4. назва екрана не дублюється заголовком під собою (h2 ≠ назва підрозділу);
//   5. радіуси лише зі шкали (8 / 12 / 16 / пігулка);
//   6. жодного тексту, дрібнішого за 9px;
//   7. горизонтальний скрол живе у власній рамці (`.table-scroll`), а не в
//      `overflow-x-auto`, який тягне за собою всю сторінку на телефоні;
//   8. телефон: фіксована ширина вкладається у 288px, сітки — від 2 колонок;
//   9. рекламне місце «Тов-баннер»: дві форми, правильні пропорції, підпис,
//      і ПОВНА відсутність блоку, коли банера немає;
//  10. усі шість панелей і «Моя реклама» імпортуються й рендеряться (перший
//      кадр), тобто зміни оформлення не зламали жоден екран.
//
// Нічого не пише: лише читання файлів і рендер у рядок. Мережа не потрібна.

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

const read = (path) => readFileSync(path, 'utf8')

/** The advertising screens this pass owns: six panels, the cabinet, the place. */
const SCREENS = {
  'src/features/admin/AdsPricingPanel.jsx': 'prices',
  'src/features/admin/AdsPromotionsPanel.jsx': 'promotions',
  'src/features/admin/ProductBannerPanel.jsx': 'top-banner',
  'src/features/admin/ProductBannerPreview.jsx': null,
  'src/features/admin/AdsOrdersPanel.jsx': 'orders',
  'src/features/admin/AdsPaymentsPanel.jsx': 'payments',
  'src/features/admin/AdsStatsPanel.jsx': 'stats',
  'src/features/admin/AdsSectionPage.jsx': null,
  'src/features/account/AccountAdsPanel.jsx': null,
}

/** The advertising place on a listing page — markup, not a panel. */
const SLOT = 'src/components/ads/ProductBannerSlot.jsx'

// «Реклама» більше немає власного розділу: шість панелей живуть усередині
// «Банерної реклами» (див. bannerAdsNav.js). Тому підпис екрана беру з карти
// нового розділу — адреса старої назви веде в потрібну вкладку, а звідти
// читається її підпис. Один список імен, а не другий, що дрейфує.
const bannerNav = await import(pathToFileURL(resolve('src/features/admin/bannerAdsNav.js')).href)
const labelOf = (id) => {
  const target = bannerNav.legacyBannerPath(id)
  const [, , , tab, view] = target.split('/')
  const screen = bannerNav.bannerAdsScreen(tab, view || '')
  return screen ? screen.view?.label || screen.tab.label : ''
}

// ---------------------------------------------------------------------------
// 1. Одна палітра
// ---------------------------------------------------------------------------
console.log('\nОдна палітра: лише токени системи')
const FOREIGN =
  /\b(?:bg|text|border|ring|from|via|to|divide|shadow)-(?:red|amber|sky|slate|emerald|green|rose|orange|yellow|blue|indigo|purple|violet|teal|cyan|pink|lime|zinc|stone|gray|neutral)-\d{2,3}\b/g
for (const [path, id] of Object.entries(SCREENS)) {
  const source = read(path)
  const found = [...source.matchAll(FOREIGN)].map((m) => m[0])
  check(`${path.split('/').pop()} — без чужих кольорів`, found.length === 0, found.slice(0, 4).join(', '))
}

// ---------------------------------------------------------------------------
// 2. Один стан — StatusChip
// ---------------------------------------------------------------------------
console.log('\nСтан: одна пігулка (StatusChip), без власних копій')
const CUSTOM_PILL = /rounded-full[^"'`\n]*uppercase/g
for (const [path] of Object.entries(SCREENS)) {
  const source = read(path)
  const custom = [...source.matchAll(CUSTOM_PILL)].map((m) => m[0])
  check(
    `${path.split('/').pop()} — стан малює StatusChip, а не власна пігулка`,
    custom.length === 0,
    custom.slice(0, 2).join(' | '),
  )
}
check('усі панелі, що показують стан, імпортують StatusChip', 
  ['AdsPricingPanel', 'AdsPromotionsPanel', 'ProductBannerPanel', 'ProductBannerPreview', 'AdsOrdersPanel', 'AdsPaymentsPanel', 'AdsStatsPanel']
    .every((name) => read(`src/features/admin/${name}.jsx`).includes('StatusChip')),
)
check(
  '«Моя реклама» малює стан тим самим StatusChip',
  read('src/features/account/AccountAdsPanel.jsx').includes('StatusChip') ||
    read('src/features/account/MyAdOrderCard.jsx').includes('StatusChip'),
)

// ---------------------------------------------------------------------------
// 3. Одна шкала заголовків + 4. Назва екрана не дублюється
// ---------------------------------------------------------------------------
console.log('\nЗаголовки: одна шкала, назва екрана не повторюється')
for (const [path, id] of Object.entries(SCREENS)) {
  const source = read(path)
  const offScale = [...source.matchAll(/font-serif text-\[1[0-4](?:\.[0-9])?px\] font-bold/g)].map((m) => m[0])
  check(
    `${path.split('/').pop()} — заголовок картки зі шкали (text-base)`,
    offScale.length === 0,
    offScale.slice(0, 3).join(', '),
  )
  if (id) {
    const title = labelOf(id)
    // A section heading that repeats the screen's own name is a second title
    // under the first one — the design system forbids exactly that.
    const headings = [...source.matchAll(/<h2[^>]*>([^<{]+)<\/h2>/g)].map((m) => m[1].trim())
    check(
      `${path.split('/').pop()} — назва «${title}» не повторюється заголовком`,
      !headings.some((text) => text.toLowerCase() === title.toLowerCase()),
      headings.filter((text) => text.toLowerCase() === title.toLowerCase()).join(', '),
    )
  }
}

// ---------------------------------------------------------------------------
// 5. Радіуси зі шкали · 6. Кегль не дрібніший за 9px
// ---------------------------------------------------------------------------
console.log('\nРадіуси й кегль: лише значення системи')
for (const [path] of Object.entries(SCREENS).concat([[SLOT, null]])) {
  const source = read(path)
  const radii = [...source.matchAll(/\brounded-(?:xs|sm|md|3xl|[4-7]xl)\b/g)].map((m) => m[0])
  check(`${path.split('/').pop()} — радіус зі шкали`, radii.length === 0, radii.join(', '))

  const tiny = [...source.matchAll(/\btext-\[(?:[0-8](?:\.[0-9]+)?)px\]/g)].map((m) => m[0])
  check(`${path.split('/').pop()} — текст не дрібніший за 9px`, tiny.length === 0, tiny.join(', '))
}

// ---------------------------------------------------------------------------
// 7. Скрол — у власній рамці
// ---------------------------------------------------------------------------
console.log('\nТелефон: скрол усередині рамки, а не сторінкою')
for (const path of [
  'src/features/admin/AdsPricingPanel.jsx',
  'src/features/admin/AdsPromotionsPanel.jsx',
  'src/features/admin/AdsOrdersPanel.jsx',
  'src/features/admin/AdsPaymentsPanel.jsx',
  'src/features/admin/AdsStatsPanel.jsx',
  'src/features/admin/ProductBannerPanel.jsx',
  'src/features/account/AccountAdsPanel.jsx',
]) {
  const source = read(path)
  check(`${path.split('/').pop()} — без «голого» overflow-x-auto`, !source.includes('overflow-x-auto'))
}
check(
  'рейка послуг у «Цінах» і «Акціях» — у вікні .table-scroll',
  read('src/features/admin/AdsPricingPanel.jsx').includes('table-scroll') &&
    read('src/features/admin/AdsPromotionsPanel.jsx').includes('table-scroll'),
)

// 8. Фіксована ширина й сітки телефону
console.log('\nТелефон: 288px і жодної широкої сітки')
for (const [path] of Object.entries(SCREENS)) {
  const source = read(path)
  // 10.5rem = 168px — найширша плитка послуги; 288px — те, що лишає телефон 320px.
  const wide = [...source.matchAll(/min-w-\[([0-9.]+)rem\]/g)]
    .map((m) => Number(m[1]))
    .filter((rem) => rem * 16 > 288)
  check(`${path.split('/').pop()} — фіксована ширина вкладається в телефон`, wide.length === 0, wide.join(', '))

  const grids = [...source.matchAll(/(?<![:a-z-])grid-cols-([4-9])\b/g)].map((m) => m[0])
  check(`${path.split('/').pop()} — широка сітка лише від breakpoint`, grids.length === 0, grids.join(', '))
}

// ---------------------------------------------------------------------------
// 9 + 10. Рендер: рекламне місце й усі екрани
// ---------------------------------------------------------------------------
console.log('\nРендер: місце «Тов-баннер» і перші кадри екранів')

const OUT = mkdtempSync(join(tmpdir(), 'ads-ui-'))
const HARNESS = join(OUT, 'harness.jsx')
const from = (path) => join(ROOT, path).replace(/\\/g, '/')
writeFileSync(
  HARNESS,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { ProductBanner } from '${from('src/components/ads/ProductBannerSlot.jsx')}'
import ProductBannerPreview from '${from('src/features/admin/ProductBannerPreview.jsx')}'
import AdsPricingPanel from '${from('src/features/admin/AdsPricingPanel.jsx')}'
import AdsPromotionsPanel from '${from('src/features/admin/AdsPromotionsPanel.jsx')}'
import ProductBannerPanel from '${from('src/features/admin/ProductBannerPanel.jsx')}'
import AdsOrdersPanel from '${from('src/features/admin/AdsOrdersPanel.jsx')}'
import AdsPaymentsPanel from '${from('src/features/admin/AdsPaymentsPanel.jsx')}'
import AdsStatsPanel from '${from('src/features/admin/AdsStatsPanel.jsx')}'
import AccountAdsPanel from '${from('src/features/account/AccountAdsPanel.jsx')}'

const NOW = Date.now()
const iso = (days) => new Date(NOW + days * 86400000).toISOString()

const BANNER = {
  id: 'b1',
  name: 'Тестовий банер',
  imageDesktopUrl: '/uploads/desk.jpg',
  imageMobileUrl: '/uploads/mob.jpg',
  linkUrl: 'https://example.com',
  external: true,
  startsAt: iso(-1),
  endsAt: iso(3),
}

export const slot = (banner) =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(ProductBanner, { banner })))

/** «Тов-баннер» у п'яти станах, з якими має справу сторінка оголошення. */
export const slotCase = (kind) => {
  if (kind === 'none') return slot(null)
  if (kind === 'expired') return slot({ ...BANNER, endsAt: iso(-1) })
  if (kind === 'disabled') return slot({ ...BANNER, enabled: false })
  if (kind === 'no-desktop') return slot({ ...BANNER, imageDesktopUrl: '' })
  return slot(BANNER)
}

export const preview = (status) =>
  renderToStaticMarkup(
    React.createElement(ProductBannerPreview, {
      banner: BANNER,
      status,
      statusLabel: status,
      daysLeft: 3,
      endsAtLabel: '12 грудня 2026',
    }),
  )

const screens = {
  pricing: AdsPricingPanel,
  promotions: AdsPromotionsPanel,
  productBanner: ProductBannerPanel,
  orders: AdsOrdersPanel,
  payments: AdsPaymentsPanel,
  stats: AdsStatsPanel,
  accountAds: AccountAdsPanel,
}

/** The FIRST frame of every screen: what the owner sees before the answer. */
export const firstFrame = () =>
  Object.fromEntries(
    Object.entries(screens).map(([name, Panel]) => {
      try {
        return [name, renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Panel)))]
      } catch (err) {
        return [name, 'THROW: ' + (err && err.message ? err.message : String(err))]
      }
    }),
  )

/** A rendered screen that already has its answer on hand. */
export const withData = (name, props) => {
  const Panel = screens[name]
  return renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Panel, props)))
}
`,
)

const ENTRY = join(OUT, 'entry.js')
writeFileSync(ENTRY, "export * from './harness.jsx'\n")

await build({
  entryPoints: [ENTRY],
  outfile: join(OUT, 'bundle.mjs'),
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  logLevel: 'silent',
  absWorkingDir: ROOT,
  nodePaths: [resolve('node_modules')],
})

const ui = await import(pathToFileURL(join(OUT, 'bundle.mjs')).href)

// --- the place -------------------------------------------------------------
const liveSlot = ui.slotCase('live')
check('місце показано, коли банер чинний', liveSlot.includes('Реклама') && liveSlot.includes('desk.jpg'))
check('на телефоні — окреме зображення (source)', liveSlot.includes('max-width: 639px') && liveSlot.includes('mob.jpg'))
check('пропорції: 2/1 на телефоні й 6/1 на комп’ютері', liveSlot.includes('aspect-[2/1]') && liveSlot.includes('sm:aspect-[6/1]'))
check('розміри з полотна 1200 × 200', liveSlot.includes('width="1200"') && liveSlot.includes('height="200"'))
check('посилання відкривається у новій вкладці', liveSlot.includes('target="_blank"') && liveSlot.includes('sponsored'))
check('немає банера — немає блоку', ui.slotCase('none') === '')
check('строк минув — блок зникає', ui.slotCase('expired') === '')
check('показ вимкнено — блок зникає', ui.slotCase('disabled') === '')
check('без широкого зображення блок не малюється', ui.slotCase('no-desktop') === '')

// --- the preview -----------------------------------------------------------
check('прев’ю показує обидві форми', ui.preview('active').includes('Комп’ютер') && ui.preview('active').includes('Телефон'))
check('прев’ю показує обидва розміри', ui.preview('active').includes('1200 × 200') && ui.preview('active').includes('600 × 300'))
check(
  'прев’ю: стан — та сама пігулка (buy / gold / neutral / danger)',
  ui.preview('active').includes('border-buy/25') &&
    ui.preview('scheduled').includes('border-primary/25') &&
    ui.preview('disabled').includes('border-line bg-bg') &&
    ui.preview('expired').includes('border-danger/30'),
)

// --- first frames ----------------------------------------------------------
const frames = ui.firstFrame()
for (const [name, html] of Object.entries(frames)) {
  check(`перший кадр «${name}» рендериться`, html.length > 80 && !html.startsWith('THROW'), html.slice(0, 90))
}
for (const [name, html] of Object.entries(frames)) {
  check(`перший кадр «${name}» не має горизонтального скролу`, !html.includes('overflow-x-auto'), name)
}

console.log('\n' + '─'.repeat(64))
console.log(
  failures === 0
    ? `Перевірок пройдено: ${'усі'} · провалено 0 — реклама оформлена як один сайт.`
    : `Провалено перевірок: ${failures}`,
)
process.exit(failures === 0 ? 0 : 1)
