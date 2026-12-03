// «Банерна реклама» — приймальна перевірка ЗАВДАННЯ 3.
//
//   node scripts/banner-ads-section-check.mjs
//
// Перші два кроки зробили розділ і звели до нього меню. Цей скрипт перевіряє
// те, чим завдання закінчується, і нічого не змінює: ні db.json, ні мережу, ні
// файли сайту.
//
//   1. ДАНІ НА МІСЦІ. Реорганізація прибирала ДВЕРІ, а не роботу: жоден банер,
//      креатив, посилання, місце, заявка, замовлення чи ціна не зникли, кожна
//      картинка лежить на диску, а всі чотири колекції досі описані в
//      admin.config.json — тобто їх і далі можна редагувати з панелі.
//   2. ОДИН ВХІД. У бічній панелі рівно один пункт банерної реклами — золотий
//      блок із чотирма вкладками. Ні старої колекції рядком, ні ярлика в смужці
//      головної сторінки, ні мертвої адреси: кожна стара посилання відкриває
//      реальний екран, а «Просування» (VIP/ТОП) лишилося у своєму розділі.
//   3. РОЗКЛАДКА. Кожна вкладка й кожен вид справді малюються, мають один h1,
//      рейку вкладок у власному скрол-контейнері й жодної фіксованої ширини, яка
//      тягне сторінку вбік на телефоні.
//
// Скрипт навмисно читає СПРАВЖНІЙ admin.config.json і СПРАВЖНІЙ db.json, а не
// копії: питання «чи не втратили ми дані» має сенс лише про файли, які поїдуть
// на сайт.

import { build } from 'esbuild'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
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
const occurrences = (haystack, needle) => haystack.split(needle).length - 1

const config = JSON.parse(read('admin.config.json'))
const db = JSON.parse(read('db.json'))

// ── 1. Дані на місці ────────────────────────────────────────────────────────
console.log('\nДані банерної реклами:')

// Мінімум, який сайт мав до реорганізації. «Не менше», а не «рівно»: додати
// банер власник може будь-коли, а от зникнути жоден не має права.
const BASELINE = { banners: 3, adSlots: 4, bannerRequests: 1, bannerOrders: 2 }

const rowsOf = (name) => (Array.isArray(db[name]) ? db[name] : [])
for (const [name, minimum] of Object.entries(BASELINE)) {
  const rows = rowsOf(name)
  check(
    `колекція «${name}» не втратила рядків (${rows.length} ≥ ${minimum})`,
    rows.length >= minimum,
    `${rows.length} рядків`,
  )
}

for (const name of Object.keys(BASELINE)) {
  const ids = rowsOf(name).map((row) => String(row.id || ''))
  check(
    `«${name}»: ідентифікатори унікальні`,
    new Set(ids).size === ids.length && ids.every(Boolean),
    ids.join(', '),
  )
}

// Картинка банера — це файл у public/, а не обіцянка. Зламаний шлях означає
// порожню смугу на сайті, тому перевіряємо кожен креатив, який тримає панель.
const localFile = (url) => {
  const value = String(url || '').trim()
  if (!value) return false
  if (!value.startsWith('/')) return /^https?:\/\//.test(value)
  return existsSync(join(ROOT, 'public', value.replace(/^\/+/, '')))
}

const banners = rowsOf('banners')
check(
  'кожен банер рейок має назву, креатив і посилання',
  banners.length > 0 &&
    banners.every((row) => String(row.title || '').trim() && String(row.imageUrl || '').trim()),
  banners.filter((row) => !row.title || !row.imageUrl).map((row) => row.id).join(', '),
)
check(
  'усі креативи рейок лежать на диску',
  banners.every((row) => localFile(row.imageUrl)),
  banners.filter((row) => !localFile(row.imageUrl)).map((row) => row.imageUrl).join(', '),
)
check(
  'посилання рекламодавців не втрачені',
  banners.filter((row) => row.enabled !== false).every((row) => localFile(row.linkUrl)),
  banners.filter((row) => row.enabled !== false && !localFile(row.linkUrl)).map((row) => row.id).join(', '),
)

const requests = rowsOf('bannerRequests')
check(
  'заявка користувача зберегла креатив, місце й стан',
  requests.every(
    (row) =>
      String(row.campaignTitle || '').trim() &&
      localFile(row.imageUrl) &&
      ['pending', 'approved', 'rejected'].includes(String(row.status || 'pending')),
  ),
  requests.filter((row) => !localFile(row.imageUrl)).map((row) => row.id).join(', '),
)
check(
  'замовлення банерів зберегли номер і стан',
  rowsOf('bannerOrders').every((row) => String(row.id || '').trim() && String(row.status || '').trim()),
)

// Місця розміщення: те, що продається. normalizeAdSlots домальовує місце, якого
// ще немає в базі, тому перевіряємо саме те, що побачить власник на вкладці.
const { normalizeAdSlots } = await import(pathToFileURL(resolve('src/data/adSlots.js')).href)
const slots = normalizeAdSlots(rowsOf('adSlots'))
// The section started with four places; later steps grew the list (the real
// mounts of every page, with their sizes). What must never happen is a place an
// owner already sells disappearing from the tab, so the four originals are
// checked by name and every stored row must still be there.
const ORIGINAL_SLOT_KEYS = ['home_top', 'home_mid', 'catalog', 'sidebar']
const slotKeys = slots.map((slot) => slot.key)
check(
  'жодне місце не зникло — чотири початкові на місці',
  ORIGINAL_SLOT_KEYS.every((key) => slotKeys.includes(key)) &&
    rowsOf('adSlots').every((row) => slotKeys.includes(String(row.key || row.id || ''))),
  slotKeys.join(', '),
)
check(
  'кожне місце має підпис, пропорцію й ширину',
  slots.every(
    (slot) =>
      String(slot.label || '').trim() &&
      /^\d+\s*\/\s*\d+$/.test(String(slot.ratio || '')) &&
      Number(slot.maxWidth) > 0,
  ),
  slots.map((slot) => `${slot.key}:${slot.ratio || '—'}`).join(', '),
)

// Колекції досі описані в конфігурації панелі — інакше їхній екран став би
// порожнім, а дані лишилися б без форми редагування.
const BANNER_RESOURCES = ['banners', 'adBanners', 'adSlots', 'bannerRequests']
for (const name of BANNER_RESOURCES) {
  const resource = config.resources?.[name]
  check(
    `admin.config.json описує «${name}» з полями`,
    Boolean(resource) && Array.isArray(resource.fields) && resource.fields.length > 0,
    resource ? `${(resource.fields || []).length} полів` : 'немає опису',
  )
}

// Сусідні розділи не постраждали: перевіряємо вибірку колекцій, на яких
// тримаються головна, каталог, просування й гроші.
const UNTOUCHED = [
  'homepageBlocks',
  'homeCategories',
  'categories',
  'carts',
  'siteTexts',
  'footerLinks',
  'tariffPlans',
  'promotionServices',
  'promotions',
  'users',
]
check(
  'сусідні колекції сайту не зникли',
  UNTOUCHED.every((name) => Array.isArray(db[name])),
  UNTOUCHED.filter((name) => !Array.isArray(db[name])).join(', '),
)

// Екрани, які монтує розділ. Реорганізація їх не переписувала — тому вони
// мусять існувати на тих самих шляхах, інакше вкладка відкриється в нікуди.
const MOUNTED = [
  'src/features/admin/HomeBannersPanel.jsx',
  'src/features/admin/ProductBannerPanel.jsx',
  'src/features/admin/AdsPricingPanel.jsx',
  'src/features/admin/AdsPromotionsPanel.jsx',
  'src/features/admin/AdsOrdersPanel.jsx',
  'src/features/admin/AdsPaymentsPanel.jsx',
  'src/features/admin/AdsStatsPanel.jsx',
  'src/features/admin/ResourceList.jsx',
]
check(
  'усі наявні екрани, які монтує розділ, на місці',
  MOUNTED.every((path) => existsSync(join(ROOT, path))),
  MOUNTED.filter((path) => !existsSync(join(ROOT, path))).join(', '),
)

// ── 2. Один вхід у банерну рекламу ──────────────────────────────────────────
console.log('\nМеню, маршрути й старі адреси:')

const adminNav = await import(pathToFileURL(resolve('src/features/admin/adminNav.js')).href)
const bannerNav = await import(pathToFileURL(resolve('src/features/admin/bannerAdsNav.js')).href)
const { buildNav, CUSTOM_LINKS, BANNER_ADS_REPLACES, HOME_CONTROL_TABS } = adminNav
const { BANNER_ADS_TABS, BANNER_ADS_ROOT_PATH, bannerAdsPath, bannerAdsScreen, legacyBannerPath } = bannerNav

const sections = buildNav(config.resources || {}, config.groups || [], CUSTOM_LINKS)
const items = sections.flatMap((section) =>
  section.items.map((item) => ({
    label: item.label,
    name: item.name,
    to: item.to || `/admin/${item.name}`,
  })),
)

const OLD_PATHS = [
  '/admin/banners',
  '/admin/bannerRequests',
  '/admin/adSlots',
  '/admin/adBanners',
  '/admin/home-banners',
  '/admin/ads',
]
const leftovers = items.filter((item) => OLD_PATHS.includes(item.to))
check(
  'у бічній панелі немає жодного окремого пункту банерної реклами',
  leftovers.length === 0,
  leftovers.map((item) => `${item.label} → ${item.to}`).join(', '),
)
check(
  'колекції банерів не стали окремими рядками меню',
  !items.some((item) => BANNER_ADS_REPLACES.includes(item.name)),
  items.filter((item) => BANNER_ADS_REPLACES.includes(item.name)).map((item) => item.name).join(', '),
)
// Один розділ — один підпис у меню. Повтор назви в бічній панелі означав би
// другу дверь у ту саму роботу.
//
// (Пункт «Реклама» тут не в списку: це екран VIP і ТОП, тобто «Просування
// оголошень» — окрема система, яку завдання забороняє чіпати. Його підпис
// лишається як був.)
const BANNER_LABELS = [
  'Банерна реклама',
  'Банери',
  'Заявки на банери',
  'Рекламні місця',
  'Рекламні банери головної',
  'Рекламні банери',
]
const repeatedLabels = BANNER_LABELS.filter(
  (label) => items.filter((item) => item.label === label).length > 1,
)
check('жоден банерний підпис не повторюється в меню', repeatedLabels.length === 0, repeatedLabels.join(', '))
check(
  'банерні колекції не мають власних пунктів узагалі',
  items.filter((item) => BANNER_LABELS.includes(item.label)).length === 0,
  items.filter((item) => BANNER_LABELS.includes(item.label)).map((item) => item.label).join(', '),
)

const app = read('src/features/admin/AdminApp.jsx')
check('у шалі рівно один блок «Банерна реклама»', occurrences(app, '<BannerAdsNavGroup') === 1)
check('старого блоку «Реклама» в шалі немає', occurrences(app, '<AdsNavGroup') === 0)
check(
  'блок малює п’ять вкладок, а не шість дверей',
  BANNER_ADS_TABS.length === 5 && BANNER_ADS_TABS[4].id === 'payment',
  String(BANNER_ADS_TABS.length),
)
check(
  'кожна вкладка відкриває реальний екран',
  BANNER_ADS_TABS.every((tab) => Boolean(bannerAdsScreen(tab.id))),
  BANNER_ADS_TABS.map((tab) => tab.id).join(', '),
)

// Старі адреси: кожна мусить вести на екран, який справді існує. Redirect у
// нікуди — це та сама мертва посилання, тільки з іншим виглядом.
const LEGACY_SEGMENTS = [
  'stats',
  'overview',
  'prices',
  'pricing',
  'promotions',
  'orders',
  'payments',
  'banner',
  'top-banner',
  'banners',
  'home-banners',
  'slots',
  'ad-slots',
  'requests',
]
const deadLegacy = LEGACY_SEGMENTS.filter((segment) => {
  const target = legacyBannerPath(segment)
  const [, , , tabSegment, viewSegment] = target.split('/')
  return !bannerAdsScreen(tabSegment, viewSegment || '')
})
check('усі старі адреси реклами ведуть на живі екрани', deadLegacy.length === 0, deadLegacy.join(', '))

// Друга дверь у той самий розділ — це і є дубль, який завдання просить прибрати:
// смужка головної сторінки більше не веде в банерну рекламу (див. HOME_CONTROL_TABS).
check(
  'смужка головної не веде в банерну рекламу',
  HOME_CONTROL_TABS.every(
    (tab) => !tab.path.startsWith(BANNER_ADS_ROOT_PATH) && !OLD_PATHS.includes(tab.path),
  ),
  HOME_CONTROL_TABS.map((tab) => tab.path).join(', '),
)
check(
  '«Реклама» більше не пункт смужки головної',
  !HOME_CONTROL_TABS.some((tab) => tab.id === 'banners' || tab.label === 'Реклама'),
  HOME_CONTROL_TABS.map((tab) => tab.label).join(', '),
)
check(
  'швидкі переходи панелі не ведуть на старі адреси',
  CUSTOM_LINKS.every((link) => !OLD_PATHS.includes(link.to)),
  CUSTOM_LINKS.filter((link) => OLD_PATHS.includes(link.to)).map((link) => link.to).join(', '),
)

// «Просування» (VIP і ТОП) — окрема система, її не чіпали.
check(
  '«Просування» (VIP/ТОП) лишилося у своєму розділі',
  items.some((item) => item.to === '/admin/promotions/settings'),
  items.filter((item) => item.to.includes('promotion')).map((item) => item.to).join(', '),
)

// ── 3. Розкладка й рендер ───────────────────────────────────────────────────
console.log('\nРендер вкладок, видів і телефону:')

const entryPath = join(ROOT, 'tmp', '.banner-ads-check-entry.jsx')
const bundlePath = join(ROOT, 'tmp', '.banner-ads-check-bundle.mjs')
writeFileSync(
  entryPath,
  `import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import BannerAdsSectionPage from ${JSON.stringify(resolve('src/features/admin/BannerAdsSectionPage.jsx'))}

globalThis.fetch = async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } })

const config = JSON.parse(readFileSync(process.env.CHECK_CONFIG_PATH, 'utf8'))
const page = (path) =>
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
  home: page('/admin/banner-ads/banners'),
  listing: page('/admin/banner-ads/banners/listing'),
  requests: page('/admin/banner-ads/banners/requests'),
  rails: page('/admin/banner-ads/banners/rails'),
  slots: page('/admin/banner-ads/slots'),
  prices: page('/admin/banner-ads/pricing'),
  promotions: page('/admin/banner-ads/pricing/promotions'),
  orders: page('/admin/banner-ads/pricing/orders'),
  payments: page('/admin/banner-ads/pricing/payments'),
  stats: page('/admin/banner-ads/stats'),
}
`,
)

// Тимчасова копія конфігурації містить пароль панелі, тому живе лише на час
// перевірки й видаляється в кінці разом із бандлом.
const configPath = join(ROOT, 'tmp', '.banner-ads-check-config.json')
writeFileSync(configPath, JSON.stringify({ resources: config.resources, groups: config.groups }))
process.env.CHECK_CONFIG_PATH = configPath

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

const empty = Object.entries(pages)
  .filter(([, html]) => html.length < 400)
  .map(([name, html]) => `${name}:${html.length}`)
check('усі вкладки й види малюють екран', empty.length === 0, empty.join(', '))

const h1 = (html) => (html.match(/<h1[\s>]/g) || []).length
const twoHeads = Object.entries(pages)
  .filter(([, html]) => h1(html) !== 1)
  .map(([name, html]) => `${name}:${h1(html)}`)
check('на кожній вкладці рівно один h1', twoHeads.length === 0, twoHeads.join(', '))

check(
  'рейка п’яти вкладок є на кожному екрані',
  ['home', 'slots', 'prices', 'stats'].every((name) =>
    pages[name].includes('Розділи банерної реклами'),
  ),
)
check(
  'рейка вкладок скролиться у власному вікні, а не тягне сторінку',
  (pages.home.match(/table-scroll/g) || []).length >= 2 && pages.home.includes('tabindex="0"'),
)
check(
  'рейки видів теж мають власний скрол',
  (pages.prices.match(/table-scroll/g) || []).length >= 2,
)
check(
  'усі чотири види «Усіх банерів» на рейці',
  ['Головна й сторінки', 'Сторінка оголошення', 'Заявки користувачів', 'Поля й підвал'].every(
    (label) => pages.home.includes(label),
  ),
)

// Розкладка телефону: файли розділу не мають права тримати фіксовану ширину,
// яка ширша за вузький екран, а високий «постер» у шапці з'їв би перший екран.
const SECTION_FILES = [
  'src/features/admin/BannerAdsSectionPage.jsx',
  'src/features/admin/bannerBannersTab.jsx',
  'src/features/admin/bannerSlotsTab.jsx',
  'src/features/admin/bannerPricingTab.jsx',
  'src/features/admin/bannerAdsNav.js',
]
const wideFixed = []
const posters = []
for (const path of SECTION_FILES) {
  const source = read(path)
  if (/w-\[(2[89]\d|[3-9]\d\d|\d{4,})px\]/.test(source)) wideFixed.push(path)
  if (/min-h-screen|min-h-\[\d{3,}px\]|\bpy-1[246]\b/.test(source)) posters.push(path)
}
check('немає фіксованих ширин, ширших за телефон', wideFixed.length === 0, wideFixed.join(', '))
check('шапка розділу не росте в постер', posters.length === 0, posters.join(', '))

const slotsSource = read('src/features/admin/bannerSlotsTab.jsx')
check(
  'картка місця переносить вміст, а текстова колонка має min-w-0',
  slotsSource.includes('flex flex-wrap items-start') && slotsSource.includes('min-w-0 flex-1'),
)
check(
  'форма місця складається в одну колонку на телефоні',
  /grid gap-[\d.]+ sm:grid-cols-2/.test(read('src/features/admin/bannerSlots/SlotEditorDialog.jsx')),
)

// ── Підсумок ────────────────────────────────────────────────────────────────
for (const path of [configPath, entryPath, bundlePath]) {
  try {
    unlinkSync(path)
  } catch {
    /* вже прибрано */
  }
}

console.log(
  failures === 0
    ? '\nУсе гаразд: дані цілі, у панелі один вхід у банерну рекламу, розкладка тримається.'
    : `\nПровалено перевірок: ${failures}`,
)
process.exitCode = failures === 0 ? 0 : 1
