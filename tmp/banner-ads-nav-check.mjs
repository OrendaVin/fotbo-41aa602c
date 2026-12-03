// Приймальна перевірка ЗАВДАННЯ 2: меню, маршрути й реєстр панелі ведуть в ОДИН
// розділ «Банерна реклама».
//
//   node tmp/banner-ads-nav-check.mjs
//
// Нічого не змінює: ні db.json, ні мережу. Перевіряє саме те, що обіцяє завдання:
//
//   1. у бічній панелі немає жодного окремого пункту банерної реклами — ні
//      «Банери», ні «Заявки на банери», ні «Рекламні місця», ні «Рекламні банери
//      головної», ні «Рекламні банери», ні старого блоку «Реклама»;
//   2. «Просування» (VIP і ТОП) не зачеплене — лишається у своєму розділі;
//   3. усі старі адреси відкривають реальну вкладку нового розділу;
//   4. «Поля й підвал» справді малює список колекції `banners` через наявний
//      ResourceList (це єдиний вхід до бане-рейок тепер);
//   5. жоден рядок даних не зник із db.json;
//   6. дашборд веде в новий розділ, а не в старі адреси.
import { build } from 'esbuild'
import { writeFileSync, readFileSync, unlinkSync } from 'node:fs'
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
const config = JSON.parse(read('admin.config.json'))

// ── 1. Меню ────────────────────────────────────────────────────────────────
console.log('\nБічна панель:')

const navModule = await import(pathToFileURL(resolve('src/features/admin/adminNav.js')).href)
const { buildNav, CUSTOM_LINKS, BANNER_ADS_REPLACES } = navModule

const sections = buildNav(config.resources || {}, config.groups || [], CUSTOM_LINKS)
const items = sections.flatMap((section) =>
  section.items.map((item) => ({ ...item, section: section.id, to: item.to || `/admin/${item.name}` })),
)

const BANNER_PATHS = ['/admin/banners', '/admin/bannerRequests', '/admin/adSlots', '/admin/adBanners', '/admin/home-banners', '/admin/ads']
const leftovers = items.filter((item) => BANNER_PATHS.includes(item.to))
check(
  'жодного окремого пункту банерної реклами в меню',
  leftovers.length === 0,
  leftovers.map((item) => `${item.label} → ${item.to}`).join(', '),
)

const replaced = BANNER_ADS_REPLACES || []
check(
  'колекції банерів не малюються окремими рядками',
  ['banners', 'bannerRequests', 'adSlots', 'adBanners'].every((name) => replaced.includes(name)),
  JSON.stringify(replaced),
)
check(
  'жодна колекція банерів не потрапила в sections',
  !items.some((item) => ['banners', 'bannerRequests', 'adSlots', 'adBanners'].includes(item.name)),
  items.filter((item) => ['banners', 'bannerRequests', 'adSlots', 'adBanners'].includes(item.name)).map((i) => i.name).join(', '),
)

// «Просування» (VIP/ТОП) — не чіпаємо: його екран мусить лишитися на місці.
// (Список колекції `promotions` і до цього замінювався цим екраном — так було
// задовго до банерної реклами, і ми цього не змінюємо.)
check(
  'екран цін VIP/ТОП лишився у панелі',
  items.some((item) => item.to === '/admin/promotions/settings'),
  items.filter((item) => item.to.includes('promotion')).map((i) => i.to).join(', '),
)

// ── 2. Модель розділу й старі адреси ───────────────────────────────────────
console.log('\nРозділ «Банерна реклама» і старі адреси:')

const bannerNav = await import(pathToFileURL(resolve('src/features/admin/bannerAdsNav.js')).href)
const adsNav = await import(pathToFileURL(resolve('src/features/admin/adsNav.js')).href)
const { BANNER_ADS_TABS, bannerAdsPath, bannerTabById, bannerAdsScreen } = bannerNav

check('рівно чотири вкладки', BANNER_ADS_TABS.length === 4, String(BANNER_ADS_TABS.length))
check(
  'вкладки в порядку власника',
  BANNER_ADS_TABS.map((tab) => tab.label).join('|') ===
    'Усі банери|Місця розміщення|Ціни та знижки|Статистика',
  BANNER_ADS_TABS.map((tab) => tab.label).join('|'),
)
check(
  'кожна вкладка має власну адресу',
  new Set(BANNER_ADS_TABS.map((tab) => bannerAdsPath(tab.id))).size === 4,
)

const OLD_TO_NEW = {
  stats: 'stats',
  prices: 'pricing',
  promotions: 'pricing',
  orders: 'pricing',
  payments: 'pricing',
  'top-banner': 'banners',
}
for (const [oldSegment, newTabId] of Object.entries(OLD_TO_NEW)) {
  const target = adsNav.adsPath(oldSegment)
  const screen = bannerAdsScreen(target.split('/')[3] || '', target.split('/')[4] || '')
  check(
    `стара адреса «${oldSegment}» відкриває вкладку «${bannerTabById(newTabId).label}»`,
    Boolean(screen) && screen.tab.id === newTabId,
    target,
  )
}

check(
  'незнайома стара адреса не показує порожній екран',
  bannerAdsScreen(adsNav.adsPath('щось').split('/')[3] || '', '') !== null,
  adsNav.adsPath('щось'),
)

// ── 3. Маршрути й шал перенесення ──────────────────────────────────────────
console.log('\nМаршрути панелі:')

const app = read('src/features/admin/AdminApp.jsx')
check('у шалі один блок «Банерна реклама»', app.includes('<BannerAdsNavGroup'))
check('старий блок «Реклама» з панелі прибрано', !app.includes('<AdsNavGroup'))
check('адреси розділу зареєстровані', app.includes('path="banner-ads/:tab"') && app.includes('path="banner-ads/:tab/:view"'))
check(
  'старі адреси перенаправлені, а не втрачені',
  ['path="ads"', 'path="ads/:tab"', 'path="home-banners"', 'path="adBanners"', 'path="adSlots"', 'path="bannerRequests"', 'path="banners"'].every(
    (needle) => app.includes(needle),
  ),
)
check('«Рекламні банери» більше не пункт меню', !CUSTOM_LINKS.some((link) => link.id === 'homeBanners'))

const adsSectionPage = read('src/features/admin/AdsSectionPage.jsx')
check('стара сторінка розділу тепер лише перенаправляє', adsSectionPage.includes('<Navigate') && adsSectionPage.includes('adsPath'))

// ── 4. «Поля й підвал» малює наявний список ────────────────────────────────
console.log('\nВкладка «Поля й підвал» (колекція `banners`):')

const configPath = join(ROOT, 'tmp', '.banner-ads-nav-config.json')
writeFileSync(configPath, JSON.stringify({ resources: config.resources, groups: config.groups }))

const entryPath = join(ROOT, 'tmp', '.banner-ads-nav-entry.jsx')
writeFileSync(
  entryPath,
  `import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import BannerAdsSectionPage from '/workspace/src/features/admin/BannerAdsSectionPage.jsx'

globalThis.fetch = async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } })

const config = JSON.parse(readFileSync(process.env.CHECK_CONFIG_PATH, 'utf8'))
const render = (path) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/admin/banner-ads/:tab"
          element={<BannerAdsSectionPage resources={config.resources} groups={config.groups} />}
        />
        <Route
          path="/admin/banner-ads/:tab/:view"
          element={<BannerAdsSectionPage resources={config.resources} groups={config.groups} />}
        />
      </Routes>
    </MemoryRouter>,
  )

export const pages = {
  rails: render('/admin/banner-ads/banners/rails'),
  banners: render('/admin/banner-ads/banners'),
  slots: render('/admin/banner-ads/slots'),
  pricing: render('/admin/banner-ads/pricing'),
  stats: render('/admin/banner-ads/stats'),
}
`,
)

process.env.CHECK_CONFIG_PATH = configPath

const bundlePath = join(ROOT, 'tmp', '.banner-ads-nav-bundle.mjs')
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

const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect does nothing on the server')) return
  realError(...args)
}
const { pages } = await import(`${pathToFileURL(bundlePath).href}?t=${Date.now()}`)
console.error = realError

check('«Поля й підвал» щось малює', pages.rails.length > 400, `${pages.rails.length} символів`)
check(
  '«Поля й підвал» — це наявний список колекції «Банери»',
  pages.rails.includes('Банери') && pages.rails.includes('Створити'),
  pages.rails.slice(0, 0),
)
check('рейка видів містить новий вид', pages.rails.includes('Поля й підвал'))
check('інші вкладки не зламані', pages.banners.length > 400 && pages.slots.length > 400 && pages.pricing.length > 400 && pages.stats.length > 400)

// ── 5. Дані на місці ───────────────────────────────────────────────────────
console.log('\nДані сайту:')

const db = JSON.parse(read('db.json'))
const counts = Object.fromEntries(
  ['banners', 'adBanners', 'adSlots', 'bannerRequests', 'productBanners', 'bannerOrders'].map((name) => [
    name,
    Array.isArray(db[name]) ? db[name].length : -1,
  ]),
)
check('колекції банерів не втратили рядків', counts.banners === 3 && counts.adSlots === 4 && counts.bannerRequests === 1, JSON.stringify(counts))
check('замовлення банерів на місці', counts.bannerOrders === 2, String(counts.bannerOrders))

// ── 6. Дашборд веде в новий розділ ─────────────────────────────────────────
console.log('\nДашборд:')

const panels = await import(pathToFileURL(resolve('src/features/admin/panels.js')).href)
const quick = panels.quickLinks(config.resources || {})
const bannerQuick = quick.find((link) => link.label === 'Банерна реклама')
check('швидкий перехід веде у «Банерну рекламу»', Boolean(bannerQuick) && bannerQuick.to === bannerAdsPath('banners'), bannerQuick?.to)

const attention = panels.buildAttention({
  banners: [{ id: '1', enabled: false }],
  bannerRequests: [{ id: '1', status: 'pending' }],
})
const requestTask = attention.find((item) => item.id === 'banner-requests')
check(
  'заявка на банер видна як робота, що чекає',
  Boolean(requestTask) && requestTask.to === bannerAdsPath('banners', 'requests'),
  requestTask?.to,
)
const offTask = attention.find((item) => item.id === 'off-banners')
check('вимкнений банер веде на «Поля й підвал»', Boolean(offTask) && offTask.to === bannerAdsPath('banners', 'rails'), offTask?.to)
check(
  'лічильник заявок є в moderationCounts',
  panels.moderationCounts({ bannerRequests: [{ status: 'pending' }, { status: 'approved' }] }).pendingBannerRequests === 1,
)

console.log(failures ? `\nПровалено: ${failures}` : '\nУсі перевірки пройдено.')

// Прибирання: тимчасова копія admin.config.json містить пароль панелі, тому її
// не можна лишати на диску після перевірки.
for (const path of [configPath, entryPath, bundlePath]) {
  try {
    unlinkSync(path)
  } catch {
    /* вже прибрано */
  }
}

process.exitCode = failures ? 1 : 0
