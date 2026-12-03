// Part 7.3 / task 2 — does the ADMIN preview really draw the site's geometry?
//
// Renders the panel preview and the public strip from the same place + file and
// compares the numbers that matter: the frame's proportion, the three boxes, the
// picture's class and its natural-pixel ceiling.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const { buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const { slotBoxStyle, slotDisplayBoxes } = await import('../src/lib/adSlotMount.js')
const { DEVICE_KEYS, containBox, sizeLabel } = await import('../src/lib/bannerSize.js')

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const slots = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] }).slots
const byKey = (key) => slots.find((slot) => slot.key === key)

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}

const dir = mkdtempSync(join(tmpdir(), 'preview-engine-'))
const entry = join(dir, 'entry.jsx')
writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import BannerFitPreview from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerSlots/BannerFitPreview.jsx'))}
import BannerPreviewPanel from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerPreviewPanel.jsx'))}
import BannerDevicePreview from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerDevicePreview.jsx'))}
import { MemoryRouter } from 'react-router-dom'

const wrap = (el) => renderToStaticMarkup(React.createElement(MemoryRouter, null, el))

export const preview = (props) => wrap(React.createElement(BannerFitPreview, props))
export const panel = (props) => wrap(React.createElement(BannerPreviewPanel, props))
export const sizes = (props) => wrap(React.createElement(BannerDevicePreview, props))
`
)
const out = join(dir, 'bundle.mjs')
await build({
  entryPoints: [entry],
  bundle: true,
  outfile: out,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  jsx: 'automatic',
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const ui = await import(`${pathToFileURL(out).href}?t=${Date.now()}`)

const aspectOf = (html) =>
  (html.match(/aspect-ratio:\s*[^;"]+/) || [''])[0]
    .replace(/\s*:\s*/, ':')
    .replace(/\s+/g, ' ')
    .trim()
const styleAttrs = (html) => html.match(/style="[^"]*"/g) || []

console.log('1. Перегляд у панелі малює ту саму рамку, що й сайт')

for (const key of ['catalog', 'catalog_grid', 'home_top']) {
  const slot = byKey(key)
  if (!slot) continue
  const html = ui.preview({ size: slot.size, imageUrl: '/uploads/x.png', devices: {} })
  check(
    `${key}: пропорція рамки — та сама, що малює сторінка`,
    aspectOf(html) === `aspect-ratio:${slotBoxStyle(slot).aspectRatio}`,
    `${aspectOf(html)} / aspect-ratio:${slotBoxStyle(slot).aspectRatio}`
  )
  const boxes = slotDisplayBoxes(slot)
  check(
    `${key}: три підписаних блоки — з того самого розрахунку`,
    DEVICE_KEYS.every((device) => html.includes(sizeLabel(boxes[device]))),
    DEVICE_KEYS.map((d) => sizeLabel(boxes[d])).join(' | ')
  )
  check(`${key}: картинка вписана (object-contain), без object-cover`, html.includes('object-contain') && !html.includes('object-cover'))
}

console.log('\n2. Один файл — один кадр: маленький файл не розтягується')

const catalog = byKey('catalog')
const tiny = ui.preview({
  size: catalog.size,
  imageUrl: '/uploads/tiny.png',
  imageWidth: 200,
  imageHeight: 100,
  devices: {},
})
check(
  'максимум картинки — частка кадру, що відповідає власним 200 px файлу',
  styleAttrs(tiny).some((attr) => /max-width:\s*1[0-9]%/.test(attr)),
  styleAttrs(tiny).join(' || ')
)
check('у кадрі рівно одне зображення', (tiny.match(/<img/g) || []).length === 1)

console.log('\n3. Числа під кадром — з двигуна, а не власні')

const panel = ui.panel({
  slot: catalog,
  image: { url: '/uploads/x.png', width: 1200, height: 600, filename: 'banner.png' },
  title: 'Тест',
})
const boxDesktop = slotDisplayBoxes(catalog).desktop
const expected = containBox(boxDesktop, { width: 1200, height: 600 })
check(
  'поля названі числом, яке дає той самий розрахунок',
  panel.includes(`поля по ${expected.bandWidth} px`),
  `очікували ${expected.bandWidth}`
)
check('вказано, який відсоток ширини займає файл', new RegExp(`${Math.round(expected.share * 100)}% ширини`).test(panel))

console.log('\n4. Крок 03 і крок 05 не суперечать один одному')

const sizeBand = ui.sizes({ slot: catalog })
const boxes = slotDisplayBoxes(catalog)
check(
  'крок 03 називає ті самі три блоки, що крок 05',
  DEVICE_KEYS.every((device) => sizeBand.includes(sizeLabel(boxes[device])) && panel.includes(sizeLabel(boxes[device]))),
  DEVICE_KEYS.map((d) => sizeLabel(boxes[d])).join(' | ')
)

console.log('')
if (failures) {
  console.log(`✗ ${failures} перевірок не пройдено`)
  process.exit(1)
}
console.log('✓ Перегляд у панелі й смуга на сайті — одна геометрія')
