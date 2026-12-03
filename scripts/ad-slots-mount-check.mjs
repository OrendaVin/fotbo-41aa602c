// Смуги реклами на справжніх сторінках — ПРИЙМАЛЬНА ПЕРЕВІРКА МОНТУВАННЯ.
//
//   node scripts/ad-slots-mount-check.mjs
//
// Перевіряються ОБІЦЯНКИ цього кроку, а не окрема функція:
//
//   1. кожне місце, яке сторінка монтує, існує в реєстрі (src/lib/adSlotRegistry.js):
//      жодного вигаданого ключа, жодної сторінки з місцем, якого сайт не малює;
//   2. сторінки справді монтують свої місця — головна, каталог, оголошення,
//      магазини, вакансії, статті;
//   3. оплачений банер малюється в місці: картинка, підпис «Реклама», посилання
//      рекламодавця з rel="sponsored";
//   4. порожнє місце не малює НІЧОГО — ні рамки, ні порожньої смуги, ні
//      технічної заглушки;
//   5. вимкнене місце (перемикач у панелі) зникає зі сторінки;
//   6. місце, вимкнене для телефонів, отримує `hidden md:block`, а не зникає
//      на комп’ютері;
//   7. банер без картинки, вимкнений банер, банер із простроченим строком і
//      банер, що ще не почався, не показуються;
//   8. місце, чию сторінку прибрано (orphan-рядок у базі), не малюється.
//
// Рендер справжній: компонент складається esbuild-ом і рендериться
// react-dom/server проти рядків із db.json. Мережа не потрібна — запит до API
// підмінено, тож перевірка не залежить від того, чи запущений сервер.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const { AD_SLOT_KEYS } = await import('../src/lib/adSlotRegistry.js')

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
const storedRows = Array.isArray(db.adSlots) ? db.adSlots : []

console.log('Місця в базі')
check(
  'кожне місце реєстру має рядок у db.json → adSlots',
  AD_SLOT_KEYS.every((key) => storedRows.some((row) => (row.key || row.id) === key)),
  AD_SLOT_KEYS.filter((key) => !storedRows.some((row) => (row.key || row.id) === key)).join(', ')
)

// ── 1. The places the pages mount ──────────────────────────────────────────

const PAGES = [
  ['src/features/home/HomePage.jsx', ['home_bottom']],
  ['src/features/catalog/CatalogPage.jsx', ['catalog', 'catalog_grid', 'catalog_bottom']],
  ['src/features/product/ProductDetailPage.jsx', ['listing_inline']],
  ['src/features/sellers/SellersPage.jsx', ['shop_top', 'shop_bottom']],
  ['src/features/sellers/SellerProfilePage.jsx', ['shop_top', 'shop_bottom']],
  ['src/features/jobs/JobsPage.jsx', ['content_top', 'content_bottom']],
  ['src/features/articles/ArticlesPage.jsx', ['content_top', 'content_bottom']],
  // The gutter rail is mounted once, by the shell: the same two rails every
  // page already had now also draw the place the panel sells as «Поля сторінки
  // — вузька рейка».
  ['src/components/ads/SideBanners.jsx', ['sidebar']],
]

console.log('Місця, які монтують сторінки')

const mounted = new Set()
PAGES.forEach(([file, expected]) => {
  const source = readFileSync(file, 'utf8')
  const keys = [...source.matchAll(/slotKey="([a-z_]+)"/g)].map((match) => match[1])
  keys.forEach((key) => mounted.add(key))
  check(
    `${file.split('/').pop()} тримає ${expected.join(', ')}`,
    expected.every((key) => keys.includes(key)),
    `знайдено: ${keys.join(', ') || 'нічого'}`
  )
})

check(
  'жодного вигаданого місця: усі змонтовані ключі є в реєстрі',
  [...mounted].every((key) => AD_SLOT_KEYS.includes(key)),
  [...mounted].filter((key) => !AD_SLOT_KEYS.includes(key)).join(', ')
)

// Two places are mounted by the front page's own two paid bands (`AdSlot`, the
// block-composed strips the owner moves in «Блоки головної»). The gutter rail
// is mounted by the shell (see `SideBanners` in the list above): it draws the
// place inside the 120px the margin really has, which is the adaptive rule
// working — the 240px of the place is a MAXIMUM, so the picture is scaled down
// to the gutter, never laid over the content and never cropped.
const homeSource = readFileSync('src/features/home/HomePage.jsx', 'utf8')
check(
  'головна тримає home_top і home_mid своїми рекламними смугами',
  homeSource.includes('home_top') && homeSource.includes('home_mid') && homeSource.includes('<AdSlot')
)

const MOUNTED_ELSEWHERE = {
  home_top: 'головна → смуга «Реклама під банером» (AdSlot)',
  home_mid: 'головна → смуга «Реклама всередині сторінки» (AdSlot)',
}
const unmounted = AD_SLOT_KEYS.filter((key) => !mounted.has(key))
check(
  'кожне місце реєстру або змонтоване, або має чесну причину',
  unmounted.every((key) => MOUNTED_ELSEWHERE[key]),
  `без сторінки: ${unmounted.join(', ')}`
)
unmounted.forEach((key) => console.log(`    · ${key} — ${MOUNTED_ELSEWHERE[key]}`))

// ── 2. The rows the render reads ───────────────────────────────────────────

const day = 24 * 60 * 60 * 1000
const iso = (offset) => new Date(Date.now() + offset * day).toISOString().slice(0, 10)

// The owner's stored rows, with two switches flipped so the check can prove they
// reach the page: one place closed, one place closed for phones only.
const rows = storedRows.map((row) => {
  if (row.key === 'catalog_bottom') return { ...row, status: 'disabled', visible: false }
  if (row.key === 'content_top') return { ...row, deviceMobile: false, devices: ['desktop'] }
  return row
})
// A row whose page no longer exists — history kept by the panel, nothing drawn.
rows.push({
  id: 'old_page_strip',
  key: 'old_page_strip',
  name: 'Стара сторінка — прибрана',
  pageType: 'content',
  position: 'bottom',
  status: 'active',
  visible: true,
})

const banners = [
  // live in the catalogue
  { id: 'b1', slotKey: 'catalog', title: 'Тестовий магазин', imageUrl: '/uploads/test.png', href: 'https://example.com/promo', enabled: true, startsAt: iso(-1), endsAt: iso(3) },
  // live inside the grid — reaches the `col-span-full` row
  { id: 'b2', slotKey: 'catalog_grid', title: 'Сітка', imageUrl: '/uploads/grid.png', href: '/catalog', enabled: true },
  // switched off by the owner
  { id: 'b3', slotKey: 'catalog_bottom', title: 'Вимкнений', imageUrl: '/uploads/off.png', enabled: false },
  // paid window already over
  { id: 'b4', slotKey: 'listing_inline', title: 'Прострочений', imageUrl: '/uploads/old.png', enabled: true, endsAt: iso(-1) },
  // sold without a picture
  { id: 'b5', slotKey: 'home_bottom', title: 'Без картинки', imageUrl: '', enabled: true },
  // scheduled — starts tomorrow
  { id: 'b6', slotKey: 'shop_top', title: 'За розкладом', imageUrl: '/uploads/soon.png', enabled: true, startsAt: iso(1) },
  // live, in a place closed for phones
  { id: 'b7', slotKey: 'content_top', title: 'Інформаційна сторінка', imageUrl: '/uploads/content.png', href: 'content.example.com', enabled: true },
  // live, but its page is gone
  { id: 'b8', slotKey: 'old_page_strip', title: 'Стара', imageUrl: '/uploads/gone.png', enabled: true },
]

// ── 3. The real render ─────────────────────────────────────────────────────

const dir = mkdtempSync(join(tmpdir(), 'slot-mount-'))
const entryPath = join(dir, 'entry.jsx')

const entry = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import AdSlotMount from ${JSON.stringify(join(ROOT, 'src/components/ads/AdSlotMount.jsx'))}
import { preloadAdSlotBanners } from ${JSON.stringify(join(ROOT, 'src/hooks/useAdSlotBanners.js'))}

const DATA = ${JSON.stringify({ adSlots: rows, adBanners: banners })}

// The API is the only thing replaced: everything else is the app's own code.
globalThis.fetch = async (url) => {
  const collection = String(url).replace('/api/', '')
  const body = DATA[collection] ?? []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

await preloadAdSlotBanners()

const draw = (props) =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(AdSlotMount, props)))

export const out = {
  catalog: draw({ slotKey: 'catalog' }),
  catalogGrid: draw({ slotKey: 'catalog_grid', variant: 'grid' }),
  catalogBottom: draw({ slotKey: 'catalog_bottom' }),
  listingInline: draw({ slotKey: 'listing_inline', variant: 'inline' }),
  homeBottom: draw({ slotKey: 'home_bottom' }),
  shopTop: draw({ slotKey: 'shop_top' }),
  contentTop: draw({ slotKey: 'content_top', variant: 'inline' }),
  orphan: draw({ slotKey: 'old_page_strip' }),
  unknown: draw({ slotKey: 'no_such_place' }),
  none: draw({ slotKey: '' }),
}
`

writeFileSync(entryPath, entry)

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

const { out } = await import(pathToFileURL(bundlePath).href)

console.log('\nЩо бачить відвідувач')

check(
  'оплачений банер малюється: картинка, підпис «Реклама», посилання рекламодавця',
  out.catalog.includes('/uploads/test.png') &&
    out.catalog.includes('object-contain') &&
    out.catalog.includes('Реклама') &&
    out.catalog.includes('https://example.com/promo') &&
    out.catalog.includes('rel="noopener noreferrer sponsored"')
)
check(
  'банер має власні width/height — смуга не «стрибає» під час завантаження',
  /width="1240"/.test(out.catalog) && /height="155"/.test(out.catalog),
  out.catalog.slice(0, 160)
)
check(
  'пропорція береться з місця: смуга каталогу 8:1 у власних пікселях місця',
  // The frame keeps the picture's exact proportion («1240 / 155» — the stored
  // size of the place), not a rounded 8:1: the same shape, expressed so the
  // frame can never be a pixel off the creative it holds.
  out.catalog.includes('aspect-ratio:1240 / 155'),
  (out.catalog.match(/aspect-ratio:[^;"]+/) || ['—'])[0]
)
check(
  'місце в сітці займає цілий ряд — col-span-full',
  out.catalogGrid.includes('col-span-full') && out.catalogGrid.includes('/uploads/grid.png')
)
check(
  'внутрішнє посилання сайту малюється маршрутом, а не зовнішнім <a>',
  out.catalogGrid.includes('href="/catalog"') && !out.catalogGrid.includes('sponsored')
)
check(
  'посилання без схеми все одно виходить із сайту',
  out.contentTop.includes('href="https://content.example.com"'),
  out.contentTop.slice(0, 200)
)

check('вимкнене місце не малює нічого', out.catalogBottom === '', out.catalogBottom.slice(0, 120))
check('банер без картинки не малює нічого', out.homeBottom === '', out.homeBottom.slice(0, 120))
check('банер із простроченим строком не малюється', out.listingInline === '', out.listingInline.slice(0, 120))
check('банер, що ще не почався, не малюється', out.shopTop === '', out.shopTop.slice(0, 120))
check('місце, чию сторінку прибрано, не малюється', out.orphan === '', out.orphan.slice(0, 120))
check('невідоме (вигадане) місце не малює нічого', out.unknown === '' && out.none === '', out.unknown.slice(0, 120))

check(
  'місце, закрите для телефонів, лишається на комп’ютері',
  out.contentTop.includes('hidden md:block') && out.contentTop.includes('/uploads/content.png')
)
check(
  'смуга без власного фону: усередині колонки малюється лише рамка',
  !out.contentTop.includes('<section') && out.contentTop.includes('rounded-xl'),
  out.contentTop.slice(0, 120)
)
check(
  'у порожньому місці немає жодної технічної заглушки',
  [out.catalogBottom, out.homeBottom, out.listingInline, out.shopTop, out.orphan, out.unknown].every(
    (markup) => markup === ''
  )
)
check(
  'порожнє місце не лишає ні рамки, ні відступу',
  !out.catalogBottom.includes('border') && !out.catalogBottom.includes('padding')
)

console.log(
  failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено'
)
process.exit(failures ? 1 : 0)
