// «Банерна реклама» — приймальна перевірка нового розділу панелі.
//
//   node tmp/banner-ads-section-check.mjs
//
// Завдання 1 з трьох: зібрати ОДИН розділ «Банерна реклама» з чотирма
// вкладками. Цей скрипт перевіряє саме обіцянки екрана, не чіпаючи db.json і не
// роблячи жодного запиту в мережу:
//
//   1. модель розділу містить рівно чотири вкладки в порядку власника;
//   2. кожна вкладка має власну адресу, а адреса без третього сегмента
//      відкриває перший вид вкладки;
//   3. жодна вкладка не є порожньою заглушкою: сторінка справді малює екран;
//   4. «Усі банери» тримає три види (головна, сторінка оголошення, заявки) і
//      монтує саме ті панелі, які вже працювали;
//   5. «Ціни та знижки» монтує чотири наявні панелі, а не нові копії;
//   6. старі адреси рекламного розділу ведуть на реальний екран нової секції;
//   7. верхня смуга панелі називає розділ і вкладку;
//   8. розкладка телефону не тягне сторінку вбік: рейка вкладок має свій скрол.

import { build } from 'esbuild'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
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
const count = (haystack, needle) => haystack.split(needle).length - 1

// ── 1. Модель розділу ───────────────────────────────────────────────────────
console.log('\nМодель розділу «Банерна реклама»:')

const nav = await import(pathToFileURL(resolve('src/features/admin/bannerAdsNav.js')).href)
const {
  BANNER_ADS_HUB,
  BANNER_ADS_TABS,
  BANNER_TAB_VIEWS,
  bannerAdsPath,
  bannerAdsScreen,
  bannerAdsScreenLabel,
  bannerAdsScreenTitle,
  legacyBannerPath,
  BANNER_ADS_ROOT_PATH,
} = nav

check('розділ має назву «Банерна реклама»', BANNER_ADS_HUB.label === 'Банерна реклама')
check(
  'рівно чотири вкладки, у порядку власника',
  BANNER_ADS_TABS.map((tab) => tab.label).join('|') ===
    'Усі банери|Місця розміщення|Ціни та знижки|Статистика',
  BANNER_ADS_TABS.map((tab) => tab.label).join('|'),
)
check(
  'адреса розділу — /admin/banner-ads',
  BANNER_ADS_ROOT_PATH === '/admin/banner-ads',
  BANNER_ADS_ROOT_PATH,
)

check(
  'адреса першої вкладки відкриває її перший вид',
  bannerAdsPath('banners') === '/admin/banner-ads/banners' &&
    bannerAdsScreen('banners').view?.id === 'home',
  bannerAdsPath('banners'),
)
check(
  'нестандартний вид має власний третій сегмент',
  bannerAdsPath('banners', 'requests') === '/admin/banner-ads/banners/requests' &&
    bannerAdsScreen('banners', 'requests').view.id === 'requests',
)
check(
  'вкладка без видів має просту адресу',
  bannerAdsPath('slots') === '/admin/banner-ads/slots' && bannerAdsScreen('slots').view === null,
)
check('вигадана адреса не відкриває екран', bannerAdsScreen('nope') === null)

check(
  // Завдання 2 додало четвертий вид: «Поля й підвал» — це колекція `banners`
  // (вузькі рейки й смуга над підвалом), яка раніше була окремим пунктом меню.
  // Три початкові види лишилися на своїх місцях і в тому ж порядку.
  '«Усі банери» тримає види: головна, сторінка оголошення, заявки, поля й підвал',
  BANNER_TAB_VIEWS.banners.map((view) => view.id).join('|') === 'home|listing|requests|rails',
  BANNER_TAB_VIEWS.banners.map((view) => view.id).join('|'),
)
check(
  '«Ціни та знижки» тримає ціни, знижки, замовлення й оплати',
  BANNER_TAB_VIEWS.pricing.map((view) => view.id).join('|') === 'prices|promotions|orders|payments',
  BANNER_TAB_VIEWS.pricing.map((view) => view.id).join('|'),
)

// ── 6. Старі адреси ─────────────────────────────────────────────────────────
console.log('\nСтарі адреси рекламного розділу:')

const legacy = {
  stats: '/admin/banner-ads/stats',
  prices: '/admin/banner-ads/pricing',
  promotions: '/admin/banner-ads/pricing/promotions',
  orders: '/admin/banner-ads/pricing/orders',
  payments: '/admin/banner-ads/pricing/payments',
  banner: '/admin/banner-ads/banners/listing',
  'top-banner': '/admin/banner-ads/banners/listing',
}
for (const [segment, expected] of Object.entries(legacy)) {
  const actual = legacyBannerPath(segment)
  check(`«${segment}» веде на ${expected}`, actual === expected, actual)
}
check(
  'незнайома стара адреса веде на вхід розділу, а не в порожнечу',
  legacyBannerPath('zzz') === '/admin/banner-ads/banners',
  legacyBannerPath('zzz'),
)

// ── 7. Верхня смуга ─────────────────────────────────────────────────────────
console.log('\nВерхня смуга панелі:')
check(
  'називає розділ і вкладку',
  bannerAdsScreenTitle('/admin/banner-ads/pricing/promotions') ===
    'Банерна реклама · Ціни та знижки · Знижки',
  bannerAdsScreenTitle('/admin/banner-ads/pricing/promotions'),
)
check(
  'поза розділом нічого не називає',
  bannerAdsScreenTitle('/admin/boxes') === null,
  String(bannerAdsScreenTitle('/admin/boxes')),
)
check(
  'підпис вкладки без виду — сама вкладка',
  bannerAdsScreenLabel(bannerAdsScreen('slots')) === 'Місця розміщення',
)

// ── 3-5, 8. Рендер сторінки та вкладок ──────────────────────────────────────
console.log('\nРендер сторінки й вкладок:')

const entry = `
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import BannerAdsSectionPage from ${JSON.stringify(resolve('src/features/admin/BannerAdsSectionPage.jsx'))}

globalThis.fetch = async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } })

const page = (path) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/banner-ads/:tab" element={<BannerAdsSectionPage />} />
        <Route path="/admin/banner-ads/:tab/:view" element={<BannerAdsSectionPage />} />
      </Routes>
    </MemoryRouter>,
  )

export const pages = {
  banners: page('/admin/banner-ads/banners'),
  listing: page('/admin/banner-ads/banners/listing'),
  requests: page('/admin/banner-ads/banners/requests'),
  slots: page('/admin/banner-ads/slots'),
  prices: page('/admin/banner-ads/pricing'),
  promotions: page('/admin/banner-ads/pricing/promotions'),
  orders: page('/admin/banner-ads/pricing/orders'),
  payments: page('/admin/banner-ads/pricing/payments'),
  stats: page('/admin/banner-ads/stats'),
}
`

const outdir = mkdtempSync(join(tmpdir(), 'banner-ads-'))
const entryPath = join(ROOT, 'tmp', '.banner-ads-entry.jsx')
writeFileSync(entryPath, entry)
// The bundle has to live INSIDE the project: react and react-router stay
// external so node resolves them from ./node_modules, exactly like the other
// render checks in scripts/.
const bundlePath = join(ROOT, 'tmp', '.banner-ads-bundle.mjs')
await build({
  entryPoints: [entryPath],
  outfile: bundlePath,
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom', 'react/jsx-runtime'],
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
})

// react-router warns on every <Link> in a server render — expected here, because
// the check only looks at the markup. Real errors are printed as always.
const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect does nothing on the server')) return
  realError(...args)
}

const { pages } = await import(pathToFileURL(bundlePath).href)

console.error = realError
void outdir

for (const [name, html] of Object.entries(pages)) {
  check(`вкладка «${name}» щось малює`, html.length > 400, `${html.length} символів`)
}

check(
  'рейка чотирьох вкладок є на кожній вкладці',
  ['banners', 'slots', 'prices', 'stats'].every((name) =>
    pages[name].includes('Розділи банерної реклами'),
  ),
)
check(
  'на відкритій вкладці видно всі чотири назви',
  ['Усі банери', 'Місця розміщення', 'Ціни та знижки', 'Статистика'].every((label) =>
    pages.banners.includes(label),
  ),
)
check(
  '«Усі банери» малює три види',
  ['Головна й сторінки', 'Сторінка оголошення', 'Заявки користувачів'].every((label) =>
    pages.banners.includes(label),
  ),
)
check(
  '«Головна й сторінки» монтує наявну панель банерів головної',
  pages.banners.includes('Читаємо рекламні банери'),
)
check(
  '«Сторінка оголошення» монтує наявну панель тов-банера',
  pages.listing.includes('Місце на сторінці оголошення'),
)
check(
  '«Заявки користувачів» — окремий екран заявок',
  pages.requests.includes('Читаємо заявки'),
)
check(
  '«Ціни та знижки» малює рейку з чотирьох видів',
  ['Ціни', 'Знижки', 'Замовлення', 'Оплати'].every((label) => pages.prices.includes(label)),
)
check(
  '«Місця розміщення» показує місця сайту',
  pages.slots.includes('Читаємо рекламні місця'),
)

// ── 8. Телефон ──────────────────────────────────────────────────────────────
console.log('\nТелефон і розкладка:')
check(
  'рейка вкладок скролиться всередині своєї картки',
  (pages.banners.match(/table-scroll/g) || []).length >= 2,
)
const pageSource = read('src/features/admin/BannerAdsSectionPage.jsx')
check('нічого не тягне сторінку вбік фіксованою шириною', !/w-\[\d{3,}px\]/.test(pageSource))
check(
  'сторінка не пише в базу — лише читає й показує',
  !/\b(create|update|remove)\('/.test(pageSource) && !/method:\s*'POST'/.test(pageSource),
)

// ── Підсумок ────────────────────────────────────────────────────────────────
console.log(
  failures === 0
    ? '\nУсе гаразд: розділ «Банерна реклама» має чотири вкладки й малює наявні екрани.'
    : `\nПровалено перевірок: ${failures}`,
)
process.exit(failures === 0 ? 0 : 1)
