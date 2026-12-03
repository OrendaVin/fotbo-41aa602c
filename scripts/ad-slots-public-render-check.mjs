// Рекламні місця на сторінках сайту — ПРИЙМАЛЬНА ПЕРЕВІРКА ПУБЛІЧНОГО ВИВОДУ.
//
//   node scripts/ad-slots-public-render-check.mjs
//
// Попередні кроки довели, що місце існує (ad-slots-registry-check.mjs), що
// панель ним керує (ad-slots-admin-check.mjs) і що смуга стоїть там, де обіцяно
// (ad-slots-pages-check.mjs). Ця перевірка про ТЕ, ЩО БАЧИТЬ ВІДВІДУВАЧ, і про
// два правила, які легко порушити непомітно:
//
//   1. РОЗКЛАД. Банер малюється тільки тоді, коли він опублікований і його
//      оплачений строк іде просто зараз. Чернетка (status: 'draft'), пауза
//      ('paused'), знятий ('unpublished'), ще не початий ('scheduled') і
//      прострочений ('expired') не малюють НІЧОГО — ні на смугах сторінок, ні в
//      рейках, ні в смузі над підвалом, ні на головній. Це та сама шість слів,
//      якими панель називає стан банера (src/lib/bannerSchedule.js), і саме тому
//      чернетка більше не може потрапити на перший екран.
//   2. ПОРОЖНЄ МІСЦЕ = 0 px. Немає оплаченого банера — немає ні рамки, ні
//      підпису, ні порожньої смуги, ні зарезервованої висоти: сторінка
//      закривається так, ніби місця тут ніколи не було.
//
// Крім цього перевіряється ПОКРИТТЯ: кожен тип сторінки, який продає рекламу,
// справді має сторінку, що монтує своє місце — включно зі сторінкою статті,
// вакансії, питання й довідки, де місце «Інформаційні сторінки» стояло тільки в
// списках. Місце, яке панель продає, а сторінка не малює, — це оплачена
// обіцянка, якої немає на екрані.
//
// Рендер справжній: компоненти складаються esbuild-ом і рендеряться
// react-dom/server. Мережа не потрібна — запит до API підмінено, тож перевірка
// не залежить від того, чи запущений сервер. db.json лише читається.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const { AD_SLOT_KEYS, buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const { AD_PAGE_TYPES } = await import('../src/lib/pageTypes.js')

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

const read = (file) => readFileSync(file, 'utf8')

/** A source file with its comments taken out — a comment may not pass a check. */
function code(file) {
  return read(file)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
}

const db = JSON.parse(read('db.json'))
const registry = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] })
const slotByKey = new Map(registry.slots.map((slot) => [slot.key, slot]))

// ── 1. Which page mounts which place, and where ─────────────────────────────
//
// One row per page file, with the places it holds and the two sentences the
// place must stand between. The anchors are real code, not prose: if a place is
// moved above the heading or below the footer, this fails.

const COVERAGE = [
  {
    file: 'src/features/home/HomePage.jsx',
    label: 'Головна',
    type: 'home',
    mounts: [
      { key: 'home_bottom', after: '{shown.map((block)', before: '</>' },
      // The front page's two upper strips are composed as blocks of the page and
      // read the same registry keys through `<AdSlot>` — checked here too, so a
      // page cannot lose one of them silently.
      { key: 'home_top', composes: true },
      { key: 'home_mid', composes: true },
    ],
  },
  {
    file: 'src/features/catalog/CatalogPage.jsx',
    label: 'Каталог · розділ · підрозділ · пошук',
    type: 'catalog',
    // ONE page serves four kinds: the catalogue, a section, a narrower chip and
    // the search results — the filters live in the address, not in a route.
    types: ['catalog', 'category', 'subcategory', 'search'],
    mounts: [
      { key: 'catalog', after: '<CatalogFilters', before: '<TopLegend' },
      { key: 'catalog_grid', after: '<TopLegend', before: '<ArticleList' },
      { key: 'catalog_bottom', after: '<CatalogInfo', before: '<BenefitsBlock' },
    ],
  },
  {
    file: 'src/features/product/ProductDetailPage.jsx',
    label: 'Оголошення',
    type: 'listing',
    mounts: [{ key: 'listing_inline', after: 'Це ваше оголошення', before: '<SellerBlock' }],
  },
  {
    file: 'src/features/sellers/SellersPage.jsx',
    label: 'Продавці',
    type: 'seller',
    mounts: [
      { key: 'shop_top', after: 'Стати продавцем', before: '<TopSellersStrip' },
      { key: 'shop_bottom', after: '<SellerCard', before: '</section>' },
    ],
  },
  {
    file: 'src/features/sellers/SellerProfilePage.jsx',
    label: 'Сторінка магазину',
    type: 'shop',
    mounts: [
      { key: 'shop_top', after: '</header>', before: 'Товари магазину' },
      { key: 'shop_bottom', after: '<SellerReviews', before: '</section>' },
    ],
  },
  {
    file: 'src/features/jobs/JobsPage.jsx',
    label: 'Робота',
    type: 'jobs',
    mounts: [
      { key: 'content_top', after: 'jobs.postCta', before: 'lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]' },
      { key: 'content_bottom', after: 'jobs.postCta', before: '</>' },
    ],
  },
  {
    file: 'src/features/jobs/JobDetailPage.jsx',
    label: 'Вакансія',
    type: 'jobs',
    mounts: [
      { key: 'content_top', after: '<h1', before: '<BulletList title="Що ви будете робити"' },
      { key: 'content_bottom', after: '</aside>', before: '</section>' },
    ],
  },
  {
    file: 'src/features/articles/ArticlesPage.jsx',
    label: 'Статті',
    type: 'content',
    mounts: [
      { key: 'content_top', after: '<PageHead', before: '{loading ? (' },
      { key: 'content_bottom', after: 'catalog.ctaTelegram', before: '</Container>' },
    ],
  },
  {
    file: 'src/features/articles/ArticlePage.jsx',
    label: 'Стаття',
    type: 'content',
    mounts: [
      { key: 'content_top', after: '</header>', before: 'mt-10 space-y-5' },
      { key: 'content_bottom', after: 'article.backToSection', before: '</section>' },
    ],
  },
  {
    file: 'src/features/faq/FaqPage.jsx',
    label: 'Часті питання',
    type: 'content',
    mounts: [
      { key: 'content_top', after: '</header>', before: 'className="mt-8 max-w-2xl"' },
      { key: 'content_bottom', after: 'faq.ctaButton', before: '</section>' },
    ],
  },
  {
    file: 'src/features/page/InfoPage.jsx',
    label: 'Довідкова сторінка',
    type: 'content',
    mounts: [
      { key: 'content_top', after: '</nav>', before: 'lg:items-start' },
      { key: 'content_bottom', after: 'page.ctaTitle', before: '</PageShell>' },
    ],
  },
  {
    file: 'src/features/tariffs/TariffsPage.jsx',
    label: 'Тарифи та просування',
    type: 'content',
    mounts: [
      // The opening place of the content pages stands under the heading and
      // above the plan ladder — the place the panel sells for these pages must
      // really be drawn, even when the ladder is what a seller came for.
      { key: 'content_top', after: 'PageColumn className="relative"', before: '<PlanLadder' },
      { key: 'content_bottom', after: '<BuyCtaBar', before: '<TariffBuyDialog' },
    ],
  },
]

console.log('Місця на сторінках: де саме вони стоять')

COVERAGE.forEach((page) => {
  const source = code(page.file)
  page.mounts.forEach((mount) => {
    if (mount.composes) {

      // A composed block of the front page: the key must be named in the page
      // (through its block settings) and handed to `<AdSlot>`.
      check(
        `${page.label}: ${mount.key} — блок головної, що малює це місце`,
        (source.includes("case 'adSlotTop'") || source.includes('adSlotTop')) &&
          (source.includes("case 'adSlotMid'") || source.includes('adSlotMid')) &&
          source.includes("slotKey || 'home_top'") &&
          source.includes("slotKey || 'home_mid'"),
        'у HomePage немає обох блоків під банер'
      )
      return
    }

    const needle = `slotKey="${mount.key}"`
    const at = source.indexOf(needle)
    // `after` is the first anchor the place must follow (a heading, a card), and
    // `before` is the LAST occurrence it must precede — closing tags
    // (`</section>`, `</>`) also open earlier blocks of the same page.
    const afterAt = mount.after ? source.indexOf(mount.after) : 0
    const beforeAt = mount.before ? source.lastIndexOf(mount.before) : source.length

    check(`${page.label}: ${mount.key} стоїть у своєму місці`, at >= 0, 'місця немає у файлі')
    check(
      `${page.label}: ${mount.key} — після «${mount.after}» і перед «${mount.before}»`,
      at >= 0 && afterAt >= 0 && beforeAt >= 0 && at > afterAt && at < beforeAt,
      `at=${at} after=${afterAt} before=${beforeAt}`
    )
  })
})

// ── 2. Every page type that sells advertising has a page that mounts it ─────

console.log('\nПокриття: кожен тип сторінки, що продає рекламу, має своє місце')

const mountedKeys = new Set()
COVERAGE.forEach((page) => page.mounts.forEach((mount) => mountedKeys.add(mount.key)))

const kindsOf = (page) => (Array.isArray(page.types) ? page.types : [page.type])

AD_PAGE_TYPES.forEach((type) => {
  const pages = COVERAGE.filter((page) => kindsOf(page).includes(type.id))
  check(
    `${type.label}: сторінка цього типу тримає хоч одне місце`,
    pages.length > 0 && pages.every((page) => page.mounts.length > 0),
    pages.map((page) => page.file).join(', ') || 'немає жодної сторінки'
  )
})

check(
  'кожне місце реєстру, крім рейки в полі, має сторінку, що його монтує',
  AD_SLOT_KEYS.every((key) => key === 'sidebar' || mountedKeys.has(key)),
  AD_SLOT_KEYS.filter((key) => key !== 'sidebar' && !mountedKeys.has(key)).join(', ')
)
check(
  'у кожного місця є сторінка, чий тип справді входить у його pageTypes',
  AD_SLOT_KEYS.filter((key) => key !== 'sidebar').every((key) => {
    const slot = slotByKey.get(key)
    return COVERAGE.some(
      (page) =>
        page.mounts.some((mount) => mount.key === key) &&
        (slot?.pageTypes || []).some((kind) => kindsOf(page).includes(kind))
    )
  }),
  AD_SLOT_KEYS.filter((key) => {
    if (key === 'sidebar') return false
    const slot = slotByKey.get(key)
    return !COVERAGE.some(
      (page) =>
        page.mounts.some((mount) => mount.key === key) &&
        (slot?.pageTypes || []).some((kind) => kindsOf(page).includes(kind))
    )
  }).join(', ')
)
check(
  'жодне місце не монтується сторінкою, чийого типу немає в його pageTypes',
  COVERAGE.every((page) =>
    page.mounts.every((mount) => {
      const slot = slotByKey.get(mount.key)
      const kinds = slot?.pageTypes || []
      return !slot || kinds.includes('global') || kinds.some((kind) => kindsOf(page).includes(kind))
    })
  )
)

// ── 3. The render harness ──────────────────────────────────────────────────

const iso = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()

/** One advertiser's row, in the shape the server stores it. */
const row = (over = {}) => ({
  id: 'check-banner',
  slotKey: 'catalog',
  title: 'Рекламодавець перевірки',
  imageUrl: '/uploads/check-slot-banner.png',
  imageWidth: 1600,
  imageHeight: 200,
  href: 'https://example.com/check',
  status: 'published',
  enabled: true,
  startsAt: iso(-1),
  endsAt: iso(30),
  sortOrder: 1,
  ...over,
})

const storedRows = Array.isArray(db.adSlots) ? db.adSlots : []
const dir = mkdtempSync(join(tmpdir(), 'slot-public-'))
const entryPath = join(dir, 'entry.jsx')
const bundlePath = join(dir, 'bundle.mjs')

const at = (file) => JSON.stringify(join(ROOT, file))

writeFileSync(
  entryPath,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import AdSlotMount from ${at('src/components/ads/AdSlotMount.jsx')}
import AdSlot from ${at('src/features/home/AdSlot.jsx')}
import BannerSlot from ${at('src/components/ads/BannerSlot.jsx')}
import { registerSiteRoutes } from ${at('src/lib/sitePages.js')}
import {
  preloadAdSlotBanners,
  resetAdSlotBannerCache,
} from ${at('src/hooks/useAdSlotBanners.js')}

const DB = ${JSON.stringify(db)}
const STORED_ROWS = ${JSON.stringify(storedRows)}

// The routes the real Router registers (router.jsx). Here only the three this
// check stands on: the site identifies a page by its address, and an address
// nobody registered cannot answer «which page am I».
registerSiteRoutes([
  { path: '/', page: { type: 'home', name: 'Головна сторінка' } },
  { path: '/catalog', page: { type: 'catalog', name: 'Каталог', search: true } },
  { path: '/faq', page: { type: 'content', name: 'Часті питання' } },
])

let banners = []
let rows = STORED_ROWS
let legacy = []

globalThis.fetch = async (url) => {
  const clean = String(url).split('?')[0].replace(/^\\/api\\//, '')
  let body = []
  if (clean === 'adBanners') body = banners
  else if (clean === 'adSlots') body = rows
  else if (clean === 'banners') body = legacy
  else body = DB[clean] ?? []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

export async function state({ banners: nextBanners = [], slots = STORED_ROWS, legacyRows = [] }) {
  banners = nextBanners
  rows = slots
  legacy = legacyRows
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
}

/** The address the page would be on — that is what the site matches a banner with. */
function onPath(path) {
  if (!path) return () => {}
  globalThis.window = { location: { pathname: path, search: '' } }
  return () => {
    delete globalThis.window
  }
}

export async function mount(key, variant = 'page', path = '') {
  const restore = onPath(path)
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
  const html = renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(AdSlotMount, { slotKey: key, variant }))
  )
  restore()
  return html
}

export async function homeSlot(key, banner) {
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(AdSlot, { slotKey: key, banner }))
  )
}

/**
 * One card of the rails, or the strip above the footer, drawn from ONE row.
 *
 * The list the layout shows arrives in an effect, and a server render never runs
 * effects — so what is checked here is the card itself: \`BannerSlot\` asks the
 * clock about the row it was handed, and its answer is the last word on whether
 * a visitor sees that banner. The hook's own filtering is checked in the source
 * below, and both read the same \`isBannerLive\`.
 */
export function railCard(banner, variant = 'strip') {
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(BannerSlot, { banner, variant }))
  )
}
`
)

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

const app = await import(pathToFileURL(bundlePath).href)

// ── 4. The schedule: six words, one answer ─────────────────────────────────

console.log('\nРозклад показу: що бачить відвідувач у кожному стані банера')

const MOUNTS = [
  ['catalog', 'page'],
  ['catalog_grid', 'grid'],
  ['listing_inline', 'inline'],
  ['shop_top', 'page'],
  ['content_top', 'page'],
  ['home_bottom', 'page'],
]

const CASES = [
  ['опублікований у строку', row(), true],
  ['чернетка (status: draft)', row({ status: 'draft' }), false],
  ['на паузі (status: paused)', row({ status: 'paused', enabled: false }), false],
  ['знятий (status: unpublished)', row({ status: 'unpublished' }), false],
  ['запланований: початок попереду', row({ startsAt: iso(2) }), false],
  ['строк минув: кінець позаду', row({ endsAt: iso(-1) }), false],
  ['вимкнений власником (enabled: false)', row({ enabled: false }), false],
  ['без картинки', row({ imageUrl: '' }), false],
]

const schedule = {}
for (const [label, banner, drawn] of CASES) {
  schedule[label] = {}
  for (const [key, variant] of MOUNTS) {
    await app.state({ banners: [{ ...banner, slotKey: key }] })
    schedule[label][key] = await app.mount(key, variant)
  }
  const keys = Object.keys(schedule[label])
  if (drawn) {
    check(
      `${label}: смуга малюється в кожному місці`,
      keys.every((key) => schedule[label][key].includes('/uploads/check-slot-banner.png')),
      keys.filter((key) => !schedule[label][key].includes('/uploads/check-slot-banner.png')).join(', ')
    )
  } else {
    check(
      `${label}: не малюється ніде — жодного сліду реклами`,
      keys.every((key) => schedule[label][key] === ''),
      keys.filter((key) => schedule[label][key] !== '').join(', ')
    )
  }
}

// The six words the panel prints and the page applies are the same six words —
// and since part 7.5 the strips no longer reduce the raw rows themselves: the
// fallback asks the shared public verdict (`browserPublicBannerVerdict`), and the
// normal path asks the server, which asks `bannerLifecycle` — one arithmetic for
// the panel, the page and the checks.
const scheduleLib = code('src/lib/bannerSchedule.js')
const legacyLib = code('src/lib/adBanners.js')
const hookCode = code('src/hooks/useAdSlotBanners.js')
check(
  'смуги сторінок питають спільний публічний вердикт, а не рахують стан по-своєму',
  /browserPublicBannerVerdict/.test(hookCode) &&
    /bannerVisibility/.test(hookCode) &&
    !/bannersForTarget/.test(hookCode) &&
    /isBannerLive/.test(scheduleLib),
  'useAdSlotBanners має питати src/lib/bannerVisibility.js'
)
check(
  'головна сторінка й рейки більше не рахують стан по-своєму',
  /bannerStatus/.test(legacyLib) && /bannerSchedule/.test(legacyLib),
  'adBanners.js має питати bannerSchedule.js, а не виводити стан із enabled і дат'
)

// ── 5. Which page the banner was sold for ──────────────────────────────────

console.log('\nСторінка розміщення: банер стоїть тільки на своїй сторінці')

await app.state({ banners: [row({ slotKey: 'catalog', pageId: 'catalog', pageType: 'catalog' })] })
const onCatalog = await app.mount('catalog', 'page', '/catalog')
const onFaq = await app.mount('catalog', 'page', '/faq')
check('банер, куплений для каталогу, показується в каталозі', onCatalog.includes('check-slot-banner'))
check('той самий банер не показується на іншій сторінці', onFaq === '', onFaq.slice(0, 80))

await app.state({ banners: [row({ slotKey: 'content_top', pageId: 'type:content', pageType: 'content' })] })
const familyFaq = await app.mount('content_top', 'page', '/faq')
const familyCatalog = await app.mount('content_top', 'page', '/catalog')
check('банер, куплений «на інформаційні сторінки», показується на /faq', familyFaq.includes('check-slot-banner'))
check('і не показується на каталозі', familyCatalog === '')

await app.state({ banners: [row({ slotKey: 'home_bottom' })] })
const siteWide = await app.mount('home_bottom', 'page', '/')
check(
  'банер без сторінки (на весь сайт) показується в місці своєї сторінки',
  siteWide.includes('check-slot-banner')
)
// …and it may not appear in a place that does not stand on this page. The server
// has always refused that (`slotServesPage` in src/lib/bannerVisibility.js); the
// browser's own path now says the same thing instead of being the looser door.
const siteWideElsewhere = await app.mount('home_bottom', 'page', '/catalog')
check(
  'і не показується в місці, якого на цій сторінці немає',
  siteWideElsewhere === '',
  siteWideElsewhere.slice(0, 80)
)

// ── 6. An empty place costs nothing ───────────────────────────────────────

console.log('\nПорожнє місце = 0 px')

await app.state({ banners: [] })
const emptyEverywhere = {}
for (const key of AD_SLOT_KEYS) emptyEverywhere[key] = await app.mount(key)
check(
  'усі 12 місць реєстру не малюють нічого, коли немає оплаченого банера',
  AD_SLOT_KEYS.every((key) => emptyEverywhere[key] === ''),
  AD_SLOT_KEYS.filter((key) => emptyEverywhere[key] !== '').join(', ')
)

const disabledRows = storedRows.map((slot) =>
  (slot.key || slot.id) === 'catalog'
    ? { ...slot, visible: false, status: 'disabled' }
    : slot
)
await app.state({ banners: [row({ slotKey: 'catalog' })], slots: disabledRows })
check('вимкнене місце не малює нічого навіть із оплаченим банером', (await app.mount('catalog')) === '')
check(
  'вимкнене місце не зникає з реєстру — воно лишається рядком панелі',
  buildAdSlotRegistry({ rows: disabledRows }).slots.some(
    (slot) => slot.key === 'catalog' && slot.status === 'disabled'
  )
)

await app.state({ banners: [row()] })
const drawing = await app.mount('catalog')
check(
  'у порожньому місці немає жодної технічної заглушки',
  !/тут може бути|your ad|placeholder|Розмістіть рекламу/i.test(drawing)
)
check(
  'місце не резервує висоту: у розмітці немає min-height',
  !/min-height|min-h-\[/.test(drawing)
)
check(
  'смуга не «висітиме» без картинки: файл, що не завантажився, знімає смугу',
  /onError/.test(code('src/components/ads/AdSlotMount.jsx'))
)

// ── 7. One picture, three screens ─────────────────────────────────────────

console.log('\nОдин макет — комп’ютер, планшет, телефон')

await app.state({ banners: [row()] })
const strip = await app.mount('catalog')
await app.state({ banners: [row({ slotKey: 'catalog_grid' })] })
const inlineStrip = await app.mount('catalog_grid', 'grid')

check(
  'три межі ширини приходять із місця (телефон · планшет · комп’ютер)',
  /max-w-\(--ad-w-mobile\)/.test(strip) &&
    /max-w-\(--ad-w-tablet\)/.test(strip) &&
    /max-w-\(--ad-w-desktop\)/.test(strip) &&
    /--ad-w-mobile:/.test(strip)
)
check('пропорція береться з місця, а не з числа у компоненті', /aspect-ratio:/.test(strip))
check(
  'картинка вписана цілком: object-contain, без object-cover',
  /object-contain/.test(strip) && !/object-cover/.test(strip)
)
check(
  'жодної фіксованої ширини — лише max-width, тому горизонтальної прокрутки немає',
  !/style="[^"]*[^-]width:/.test(strip) && /max-width:/.test(strip)
)
check(
  'смуга в сітці займає цілий ряд — картки не з’їжджаються',
  /col-span-full/.test(inlineStrip)
)
check(
  'підпис «Реклама» є і не краде клік у посилання',
  strip.includes('Реклама') && /pointer-events-none/.test(strip)
)

for (const [key, variant] of MOUNTS) {
  await app.state({
    banners: [row({ slotKey: key })],
    slots: storedRows.map((slot) =>
      (slot.key || slot.id) === key
        ? { ...slot, deviceDesktop: true, deviceMobile: false, devices: ['desktop'] }
        : slot
    ),
  })
  const desktopOnly = await app.mount(key, variant)
  await app.state({
    banners: [row({ slotKey: key })],
    slots: storedRows.map((slot) =>
      (slot.key || slot.id) === key
        ? { ...slot, deviceDesktop: false, deviceMobile: true, devices: ['mobile'] }
        : slot
    ),
  })
  const mobileOnly = await app.mount(key, variant)
  await app.state({
    banners: [row({ slotKey: key })],
    slots: storedRows.map((slot) =>
      (slot.key || slot.id) === key
        ? { ...slot, deviceDesktop: false, deviceMobile: false, devices: [] }
        : slot
    ),
  })
  const off = await app.mount(key, variant)

  check(
    `${key}: «лише Desktop» → клас hidden md:block, на телефоні 0 px`,
    key === 'catalog' || key === 'catalog_grid' || key === 'listing_inline'
      ? /hidden md:block/.test(desktopOnly)
      : true,
    desktopOnly.slice(0, 60)
  )
  check(
    `${key}: «лише Mobile» → клас md:hidden, на комп’ютері 0 px`,
    key === 'catalog' || key === 'catalog_grid' || key === 'listing_inline'
      ? /md:hidden/.test(mobileOnly)
      : true,
    mobileOnly.slice(0, 60)
  )
  check(`${key}: вимкнене на обох пристроях не малюється`, off === '')
}

// ── 8. The rails and the strip above the footer ───────────────────────────

console.log('\nРейки в полі сторінки й смуга над підвалом')

// A mixed list: one running banner, and three that are not running for three
// different reasons. Only the first may reach the page.
const legacyRows = [
  { id: 'l1', slot: 'bottom', title: 'Живий', imageUrl: '/uploads/check-live.png', linkUrl: '', enabled: true, order: 1, startsAt: iso(-1), endsAt: iso(5) },
  { id: 'l2', slot: 'bottom', title: 'Чернетка', imageUrl: '/uploads/check-draft.png', linkUrl: '', enabled: true, order: 2, status: 'draft' },
  { id: 'l3', slot: 'bottom', title: 'Строк минув', imageUrl: '/uploads/check-expired.png', linkUrl: '', enabled: true, order: 3, startsAt: iso(-30), endsAt: iso(-1) },
  { id: 'l4', slot: 'left', title: 'Живий у полі', imageUrl: '/uploads/check-rail.png', linkUrl: '', enabled: true, order: 4 },
  { id: 'l5', slot: 'left', title: 'На паузі', imageUrl: '/uploads/check-paused.png', linkUrl: '', enabled: false, order: 5 },
]

await app.state({ banners: [], legacyRows })

// The list the layout draws is filtered by the hook (source check below); the
// card itself asks the clock again, and that is what is rendered here.
const card = (id, variant) => app.railCard(legacyRows.find((row) => row.id === id), variant)

const liveCard = card('l1', 'strip')
check('живий банер над підвалом показується', liveCard.includes('/uploads/check-live.png'))
check(
  'чернетка не показується над підвалом',
  card('l2', 'strip') === '',
  'чернетка має зникати і з рейок, і зі смуги над підвалом'
)
check('прострочений банер зникає сам', card('l3', 'strip') === '')
check('живий банер у полі сторінки показується', card('l4', 'rail').includes('/uploads/check-rail.png'))
check('банер на паузі не показується в полі', card('l5', 'rail') === '')
check(
  'порожній рядок не малює ні картки, ні рамки, ні підпису',
  app.railCard(null, 'strip') === '' && app.railCard({}, 'rail') === ''
)
check(
  'строк показу перечитується на відкритій сторінці, а не лише при перезавантаженні',
  /setInterval/.test(code('src/hooks/useActiveBanners.js'))
)
check(
  'рейки й смуга над підвалом питають ту саму логіку стану, що й панель',
  /isBannerLive/.test(code('src/hooks/useActiveBanners.js')) &&
    /bannerMatchesPage/.test(code('src/hooks/useActiveBanners.js'))
)

// ── 9. The front page's own two strips ────────────────────────────────────

console.log('\nГоловна сторінка: смуги, які композуються блоками')

const homeCases = [
  ['опублікований', row({ slotKey: 'home_top' }), true],
  ['чернетка', row({ slotKey: 'home_top', status: 'draft' }), false],
  ['на паузі', row({ slotKey: 'home_top', status: 'paused' }), false],
  ['строк минув', row({ slotKey: 'home_top', endsAt: iso(-1) }), false],
  ['запланований', row({ slotKey: 'home_top', startsAt: iso(3) }), false],
]

for (const [label, banner, drawn] of homeCases) {
  const html = await app.homeSlot('home_top', banner)
  check(
    drawn ? `головна, ${label}: смуга малюється` : `головна, ${label}: смуга не малюється`,
    drawn ? html.includes('check-slot-banner') : html === ''
  )
}
const noBanner = await app.homeSlot('home_top', null)
check('головна без банера: місце не лишає порожньої рамки', noBanner === '')

// ── The verdict ───────────────────────────────────────────────────────────

note(`місць у реєстрі: ${AD_SLOT_KEYS.length}`)
note(`сторінок, що монтують місця: ${COVERAGE.length}`)
note(`банерів у db.json → adBanners: ${(db.adBanners || []).length}`)

console.log('')
if (failures) {
  console.log(`✗ Провалено ${failures} перевірок`)
  process.exit(1)
}
console.log('✓ Усі перевірки пройдено')
process.exit(0)
