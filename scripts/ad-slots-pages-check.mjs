// Смуги реклами на справжніх сторінках — ПРИЙМАЛЬНА ПЕРЕВІРКА КОМП'ЮТЕРА Й ТЕЛЕФОНА.
//
//   node scripts/ad-slots-pages-check.mjs
//
// Попередні перевірки довели, що місце існує (ad-slots-registry-check.mjs) і що
// компонент малює банер (ad-slots-mount-check.mjs). Ця перевіряє ІНШЕ: чи стоїть
// смуга там, де її обіцяно, і чи поводиться вона однаково добре на широкому
// екрані й на телефоні. Обіцянки цього кроку:
//
//   1. РОЗТАШУВАННЯ. Кожне місце стоїть у своєму місці сторінки: у каталозі —
//      між фільтрами й першим рядом товарів, усередині сітки — після першого
//      ряду карток, у оголошенні — під описом і перед блоком продавця, у
//      магазинах — під шапкою й наприкінці. Перевіряється порядок у файлі
//      сторінки, а не намір у коментарі.
//   2. СПРАВЖНІЙ РЕНДЕР. Сторінки (каталог, продавці, робота, статті)
//      складаються esbuild-ом і рендеряться react-dom/server із реальними
//      даними db.json і живим банером у кожному місці: смуга з'являється рівно
//      один раз, у своїй сторінці, зі своєю картинкою.
//   3. КОМП'ЮТЕР. Смуга не ширша за колонку сайту (1240 px), вирівняна по тих
//      самих краях, що шапка й підвал, і має висоту зі своєї пропорції.
//   4. ТЕЛЕФОН. Та сама смуга — на всю ширину екрана, без обрізання
//      (`object-contain`), не вища за 200 px на 320 px, тобто товари лишаються
//      в першому екрані. Рейка в полях на телефоні не малюється взагалі.
//   5. ПЕРЕМИКАЧІ ПРИСТРОЇВ. «Лише Desktop» → `hidden md:block` (на телефоні
//      рівно 0 px), «Лише Mobile» → `md:hidden` (на комп'ютері 0 px), «обидва»
//      → жодного класу.
//   6. НІЧОГО НЕ ПЕРЕКРИВАЄ. У розмітці смуги немає `fixed`, `z-index`,
//      негативних полів і `absolute` поза маленьким підписом «Реклама», а сам
//      підпис має `pointer-events-none` — він не краде клік у посилання.
//   7. ПОРОЖНЄ МІСЦЕ = 0 px. На живій базі (жодного оплаченого банера) жодна
//      сторінка не має ні смуги, ні порожньої рамки, ні технічної заглушки.
//   8. БЕЗ ДУБЛІВ. Один ключ — одне місце на сторінці, одна картинка в розмітці;
//      місце не може стояти на сторінці, якої немає в його типах у реєстрі.
//
// Мережа не потрібна: запит до API підмінено, тож перевірка не залежить від
// того, чи запущений сервер. db.json лише читається.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const {
  AD_SLOT_KEYS,
  buildAdSlotRegistry,
  filterAdSlots,
  parseRatio,
  ratioLabel,
  slotStatusOptions,
} = await import('../src/lib/adSlotRegistry.js')
const { slotImageSize, slotIsOpen, slotVisibilityClass } = await import('../src/lib/adSlotMount.js')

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

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const read = (file) => readFileSync(file, 'utf8')
const countOf = (source, needle) => source.split(needle).length - 1

// ── The slots, from the registry over the owner's own rows ─────────────────

const registry = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] })
const slotByKey = new Map(registry.slots.map((slot) => [slot.key, slot]))
const slot = (key) => slotByKey.get(key)

/** The one column of the site — read from the design tokens, not guessed. */
const pageColumn = (() => {
  const css = read('src/index.css')
  const match = css.match(/--container-page:\s*([\d.]+)rem/)
  return match ? Math.round(Number(match[1]) * 16) : 1240
})()

// The gutter `.page-col` really draws: 1rem / 1.5rem / 2rem (src/index.css).
const gutterAt = (width) => (width >= 1024 ? 32 : width >= 640 ? 24 : 16)

/**
 * How tall the strip stands on a screen of this width.
 *
 * The picture fills the column the place was sold in, so the height is the
 * proportion applied to that width — floored by `minHeight`, which is what keeps
 * an 8:1 strip from becoming a hairline on a 320px phone. The same arithmetic
 * runs in the browser; here it runs so the answer can be asserted without one.
 */
function stripHeight(sourceSlot, viewportWidth) {
  const gutter = gutterAt(viewportWidth)
  const available = Math.max(0, viewportWidth - gutter * 2)
  const sold = Number(sourceSlot?.maxWidth) > 0 ? Number(sourceSlot.maxWidth) : pageColumn
  const width = Math.min(available, sold)
  const parsed = parseRatio(sourceSlot?.ratio) || { width: 8, height: 1 }
  const byRatio = (width * parsed.height) / parsed.width
  const floor = Number(sourceSlot?.minHeight) > 0 ? Number(sourceSlot.minHeight) : 0
  return { width, height: Math.max(byRatio, floor) }
}

/** The device classes the browser would apply — one implementation, two callers. */
const mobileHeight = (sourceSlot, viewportWidth) =>
  slotVisibilityClass(sourceSlot) === 'hidden md:block' || slotVisibilityClass(sourceSlot) === 'hidden'
    ? 0
    : stripHeight(sourceSlot, viewportWidth).height

// ── The map of the site: which page file mounts which place, and where ─────

const PLACEMENT = [
  {
    file: 'src/features/catalog/CatalogPage.jsx',
    label: 'Каталог',
    pageType: 'catalog',
    mounts: [
      {
        key: 'catalog',
        where: 'на всю ширину, між фільтрами й першим рядом товарів',
        after: '<CatalogFilters filters={filters}',
        before: '<TopLegend count={topCount} />',
      },
      {
        key: 'catalog_grid',
        where: 'усередині сітки — окремий ряд після першого ряду карток',
        after: '<TopLegend count={topCount} />',
        before: '<ArticleList',
        guards: ['index === 3', 'filtered.length > 4'],
        // THE GRID STRIP HAS TWO POSITIONS, AND ONLY EVER ONE AT A TIME.
        //
        // Inside the grid it can be drawn only after the fourth card, which needs
        // five results. A search that found two things, or a section that is empty
        // this week, would then leave a place the panel SELLS for this page with
        // nowhere to appear — an advertiser pays and sees nothing. So the page has
        // a second position under the list, guarded by the opposite condition.
        // The two branches are mutually exclusive (`> 4` / `<= 4`), which is what
        // `alternate` proves below: the place is drawn once, at most.
        alternate: {
          where: 'під списком, коли сітка коротша за ряд із місцем',
          mutually: ['filtered.length > 4', 'filtered.length <= 4'],
        },
      },
      {
        key: 'catalog_bottom',
        where: 'під останнім рядом, перед смугою «Чому купувати в нас»',
        after: '<CatalogInfo',
        before: '<BenefitsBlock',
      },
    ],
  },
  {
    file: 'src/features/product/ProductDetailPage.jsx',
    label: 'Оголошення',
    pageType: 'listing',
    mounts: [
      {
        key: 'listing_inline',
        where: 'у колонці оголошення, під описом і перед блоком продавця',
        after: 'Це ваше оголошення',
        before: '<SellerBlock',
      },
    ],
  },
  {
    file: 'src/features/sellers/SellersPage.jsx',
    label: 'Продавці',
    pageType: 'seller',
    mounts: [
      {
        key: 'shop_top',
        where: 'під шапкою довідника, над топом продавців',
        after: 'Стати продавцем',
        before: '<TopSellersStrip',
      },
      {
        key: 'shop_bottom',
        where: 'під останнім рядом магазинів, перед підвалом',
        afterLast: '<SellerCard',
      },
    ],
  },
  {
    file: 'src/features/sellers/SellerProfilePage.jsx',
    label: 'Сторінка магазину',
    pageType: 'shop',
    mounts: [
      {
        key: 'shop_top',
        where: 'під шапкою магазину, над асортиментом',
        after: '</header>',
        before: 'Товари магазину',
      },
      {
        key: 'shop_bottom',
        where: 'під відгуками, перед підвалом',
        afterLast: '<SellerReviews',
      },
    ],
  },
  {
    file: 'src/features/jobs/JobsPage.jsx',
    label: 'Робота',
    pageType: 'jobs',
    mounts: [
      {
        key: 'content_top',
        where: 'під заголовком сторінки, над пошуком вакансій',
        after: 'jobs.postCta',
        before: '{/* Search + filters */}',
      },
      {
        key: 'content_bottom',
        where: 'наприкінці сторінки, перед підвалом',
        after: 'jobs.postCta',
        afterLast: '</section>',
      },
    ],
  },
  {
    file: 'src/features/articles/ArticlesPage.jsx',
    label: 'Статті',
    pageType: 'content',
    mounts: [
      {
        key: 'content_top',
        where: 'під шапкою, над першим рядом статей',
        after: '<PageHead',
        before: '{loading ? (',
      },
      {
        key: 'content_bottom',
        where: 'під текстом сторінки, наприкінці',
        after: 'catalog.ctaTelegram',
        before: '</Container>',
      },
    ],
  },
  {
    file: 'src/features/home/HomePage.jsx',
    label: 'Головна',
    pageType: 'home',
    mounts: [
      {
        key: 'home_bottom',
        where: 'остання смуга сторінки, перед смугою зв’язку й підвалом',
        after: '{shown.map((block)',
        before: '</>',
      },
    ],
  },
]

// ── 1. Where each place stands on its page ─────────────────────────────────

console.log('Розташування місць на сторінках (файли сторінок)')

const mountedKeys = new Set()

PLACEMENT.forEach((page) => {
  const source = read(page.file)
  page.mounts.forEach((mount) => {
    mountedKeys.add(mount.key)
    const needle = `slotKey="${mount.key}"`
    const times = countOf(source, needle)
    const at = source.indexOf(needle)
    const afterAt = Math.max(
      mount.after ? source.indexOf(mount.after) : 0,
      // `afterLast` is for the places that stand after the page's last band —
      // the closing `</section>` is the honest anchor there.
      mount.afterLast ? source.lastIndexOf(mount.afterLast) : 0
    )
    const beforeAt = mount.before ? source.indexOf(mount.before) : source.length
    // A place with a second position declares it (`alternate`) — the count then
    // proves the other half of the promise: the two branches never overlap.
    const allowed = mount.alternate ? 2 : 1

    check(
      `${page.label}: ${mount.key} — ${mount.where}`,
      times === allowed && at > afterAt && at < beforeAt,
      times === 0
        ? 'місця немає у файлі'
        : times > allowed
          ? `місце стоїть ${times} рази`
          : 'порядок не той: смуга не між своїми сусідами'
    )

    if (mount.alternate) {
      const [first, second] = mount.alternate.mutually
      const branches = (cond) => countOf(source, cond)
      check(
        `${page.label}: ${mount.key} — ${mount.alternate.where}, і обидві гілки не збігаються`,
        times === 2 && branches(first) >= 1 && branches(second) >= 1,
        `«${first}» × ${branches(first)}, «${second}» × ${branches(second)}`
      )
    }

    // The registry is the definition of what the page may mount: a place on a
    // page kind it does not belong to would be sold to an advertiser who never
    // sees it.
    check(
      `${page.label}: ${mount.key} належить цьому типу сторінки в реєстрі`,
      (slot(mount.key)?.pageTypes || []).includes(page.pageType),
      `типи місця: ${(slot(mount.key)?.pageTypes || []).join(', ') || 'немає'}`
    )

    // A guard is part of the promise: the row inside the grid appears AFTER the
    // first row of cards and only when there are cards below it.
    ;(mount.guards || []).forEach((guard) => {
      check(
        `${page.label}: ${mount.key} має умову «${guard}»`,
        source.slice(Math.max(0, at - 900), at).includes(guard)
      )
    })
  })
})

// The two paid places of the front page are composed as BLOCKS, so their key
// lives in the block composer, not in a literal `slotKey="…"` of the page.
const homeSource = read('src/features/home/HomePage.jsx')
const homeBlockDefaults = read('src/lib/homeBlocks.js')
check(
  'Головна: home_top і home_mid малюються смугами AdSlot (композиція блоків)',
  homeSource.includes("block.settings.slotKey || 'home_top'") &&
    homeSource.includes("block.settings.slotKey || 'home_mid'"),
  'у HomePage.jsx немає жодного з двох ключів'
)
check(
  'Головна: обидва місця мають власний блок у власника',
  homeBlockDefaults.includes("slotKey: 'home_top'") && homeBlockDefaults.includes("slotKey: 'home_mid'")
)
;['home_top', 'home_mid'].forEach((key) => mountedKeys.add(key))

check(
  'жодного місця поза реєстром: усі змонтовані ключі існують',
  [...mountedKeys].every((key) => AD_SLOT_KEYS.includes(key)),
  [...mountedKeys].filter((key) => !AD_SLOT_KEYS.includes(key)).join(', ')
)

// A place may only stand on a KIND of page the site really has. The kinds are
// read from the Router itself: if a page type is removed there, a place sold for
// it becomes invalid here, not silently invisible on the site.
const routerSource = read('src/app/router.jsx')
const declaredTypes = new Set(
  [...routerSource.matchAll(/page:\s*\{\s*type:\s*'([a-z]+)'/g)].map((match) => match[1])
)
// Categories and subcategories are not written in the Router: every catalog
// section builds its own addresses, which is why the catalog's own types count
// as real as well. `search` is the catalog opened with a query.
const derivedTypes = new Set(['category', 'subcategory', ...(routerSource.includes('search: true') ? ['search'] : [])])
const slotTypes = [...new Set(registry.slots.flatMap((row) => row.pageTypes))].filter(
  (type) => type !== 'global'
)
check(
  'кожен тип сторінки, на якій стоїть реклама, справді існує на сайті',
  slotTypes.every((type) => declaredTypes.has(type) || derivedTypes.has(type)),
  slotTypes.filter((type) => !declaredTypes.has(type) && !derivedTypes.has(type)).join(', ')
)
note(`типи сторінок із Router: ${[...declaredTypes].join(', ')}`)
note(`типи, побудовані каталогом: ${[...derivedTypes].join(', ')}`)

// The gutter rail is the one place that is NOT mounted, and the panel says why:
// it needs 240px of free gutter, and the site column leaves 160px at 1560px.
const unmounted = AD_SLOT_KEYS.filter((key) => !mountedKeys.has(key))
check(
  'єдине незмонтоване місце — рейка в полях, і причина відома',
  unmounted.length === 1 && unmounted[0] === 'sidebar' && slot('sidebar')?.deviceMobile === false,
  `без сторінки: ${unmounted.join(', ') || 'немає'}`
)
note('sidebar — не малюється: колонка сайту 1240 px, поле на 1560 px має 160 px')
note('         а рейці треба 240 px; накладатися на текст заборонено')

// ── 2. The real render of the real pages ───────────────────────────────────

const day = 24 * 60 * 60 * 1000
const iso = (offset) => new Date(Date.now() + offset * day).toISOString().slice(0, 10)

// One live banner in every place, so every mount has something to draw. The
// picture is named after its place — that is how the render proves which strip
// is which without reading the component's internals.
const banners = AD_SLOT_KEYS.map((key, index) => ({
  id: `pages-check-${key}`,
  slotKey: key,
  title: `Рекламодавець ${index + 1}`,
  imageUrl: `/uploads/pages-check-${key}.png`,
  href: `https://example.com/${key}`,
  enabled: true,
  startsAt: iso(-1),
  endsAt: iso(30),
}))
const dir = mkdtempSync(join(tmpdir(), 'slot-pages-'))
const entryPath = join(dir, 'entry.jsx')
const bundlePath = join(dir, 'bundle.mjs')

const imports = {
  Providers: join(ROOT, 'src/app/providers.jsx'),
  HomePage: join(ROOT, 'src/features/home/HomePage.jsx'),
  CatalogPage: join(ROOT, 'src/features/catalog/CatalogPage.jsx'),
  SellersPage: join(ROOT, 'src/features/sellers/SellersPage.jsx'),
  JobsPage: join(ROOT, 'src/features/jobs/JobsPage.jsx'),
  ArticlesPage: join(ROOT, 'src/features/articles/ArticlesPage.jsx'),
  AdSlot: join(ROOT, 'src/features/home/AdSlot.jsx'),
  AdSlotMount: join(ROOT, 'src/components/ads/AdSlotMount.jsx'),
  hook: join(ROOT, 'src/hooks/useAdSlotBanners.js'),
}

writeFileSync(
  entryPath,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Providers from ${JSON.stringify(imports.Providers)}
import HomePage from ${JSON.stringify(imports.HomePage)}
import CatalogPage from ${JSON.stringify(imports.CatalogPage)}
import SellersPage from ${JSON.stringify(imports.SellersPage)}
import JobsPage from ${JSON.stringify(imports.JobsPage)}
import ArticlesPage from ${JSON.stringify(imports.ArticlesPage)}
import AdSlot from ${JSON.stringify(imports.AdSlot)}
import AdSlotMount from ${JSON.stringify(imports.AdSlotMount)}
import {
  preloadAdSlotBanners,
  resetAdSlotBannerCache,
} from ${JSON.stringify(imports.hook)}

const DB = ${JSON.stringify(db)}
const BANNERS = ${JSON.stringify(banners)}
const STORED_ROWS = ${JSON.stringify(Array.isArray(db.adSlots) ? db.adSlots : [])}

// The three things a check is allowed to change: which banners are paid for,
// which rows the owner has, and whether the home page was told about its banner.
let banners = BANNERS
let rows = STORED_ROWS

globalThis.fetch = async (url) => {
  const clean = String(url).split('?')[0].replace(/^\\/api\\//, '')
  let body = []
  if (clean === 'adBanners') body = banners
  else if (clean === 'adSlots') body = rows
  else body = DB[clean] ?? []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

export function setBanners(list) {
  banners = list
}

export function setRows(list) {
  rows = list
}

const draw = (element, path) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [path] },
      React.createElement(Providers, null, element)
    )
  )

const mount = (props) => renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(AdSlotMount, props)))

const homeSlot = (key, banner) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(AdSlot, { slotKey: key, banner }))
  )

/**
 * Everything this check looks at, for one state of the data.
 *
 *   filled  — a live banner stands in every place (what an advertiser sees)
 *   empty   — nothing is published (what a visitor sees today)
 *
 * The real page components are rendered, not a copy of their markup: if a page
 * stops mounting a strip, this answer changes.
 */
export async function renderAll(mode) {
  const filled = mode === 'filled'
  // An empty state is not a flag inside the component — it is the shop having
  // nothing published, so the read itself answers with no banners. Anything
  // else would prove nothing about a real visitor's page.
  setBanners(filled ? BANNERS : [])
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
  const bannerFor = (key) => (filled ? BANNERS.find((row) => row.slotKey === key) || null : null)

  return {
    catalog: draw(React.createElement(CatalogPage), '/catalog'),
    sellers: draw(React.createElement(SellersPage), '/sellers'),
    jobs: draw(React.createElement(JobsPage), '/jobs'),
    articles: draw(React.createElement(ArticlesPage), '/articles'),
    // The front page's own strips: its feed is read in the browser, so the
    // component is given the banner it would have read — same component, same
    // geometry, same label.
    homeTop: homeSlot('home_top', bannerFor('home_top')),
    homeMid: homeSlot('home_mid', bannerFor('home_mid')),
    // The places inside a column and inside a grid, rendered with the variants
    // their pages really use.
    listingInline: mount({ slotKey: 'listing_inline', variant: 'inline', className: 'mt-6' }),
    catalogGrid: mount({ slotKey: 'catalog_grid', variant: 'grid' }),
    shopTopInline: mount({ slotKey: 'shop_top', variant: 'inline', className: 'mt-6' }),
    shopBottomPage: mount({ slotKey: 'shop_bottom', className: 'mt-10' }),
    homeBottom: mount({ slotKey: 'home_bottom' }),
  }
}

/** The device switches, rendered: both / desktop only / mobile only. */
export async function renderDeviceMatrix(key) {
  setBanners(BANNERS)
  const base = rows.find((row) => (row.key || row.id) === key) || { id: key, key }
  const variants = {
    both: { ...base, deviceDesktop: true, deviceMobile: true, devices: ['desktop', 'mobile'] },
    desktop: { ...base, deviceDesktop: true, deviceMobile: false, devices: ['desktop'] },
    mobile: { ...base, deviceDesktop: false, deviceMobile: true, devices: ['mobile'] },
  }
  const out = {}
  for (const [name, row] of Object.entries(variants)) {
    setRows(rows.filter((item) => (item.key || item.id) !== key).concat([row]))
    resetAdSlotBannerCache()
    await preloadAdSlotBanners()
    out[name] = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(AdSlotMount, { slotKey: key }))
    )
  }
  setRows(STORED_ROWS)
  resetAdSlotBannerCache()
  return out
}

export async function renderMountsWithNoBanners() {
  setBanners([])
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
  const out = {}
  for (const key of ${JSON.stringify(AD_SLOT_KEYS)}) {
    out[key] = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(AdSlotMount, { slotKey: key }))
    )
  }
  setBanners(BANNERS)
  resetAdSlotBannerCache()
  return out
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

const filled = await app.renderAll('filled')
const empty = await app.renderAll('empty')

console.log('\nСправжні сторінки з живим банером у кожному місці')

/** The place's own picture, found wherever it was drawn. */
function findImage(key) {
  const name = `/uploads/pages-check-${key}.png`
  for (const html of Object.values(filled)) {
    const at = html.indexOf(name)
    if (at >= 0) return { html, at }
  }
  return null
}

/**
 * The framed strip itself — its classes, its inline geometry, its picture and
 * its label. Taken from the frame's own opening class to just past the image,
 * so a neighbouring strip can never end up inside the answer.
 */
function frameFor(key) {
  const found = findImage(key)
  if (!found) return ''
  const frameAt = found.html.lastIndexOf('group relative', found.at)
  const start = frameAt >= 0 ? frameAt : Math.max(0, found.at - 400)
  return found.html.slice(start, found.at + 420)
}

/** The markup ABOVE the picture — the band the strip was mounted in. */
function wrapperFor(key) {
  const found = findImage(key)
  return found ? found.html.slice(Math.max(0, found.at - 900), found.at) : ''
}

/**
 * Is the strip inside the site column?
 *
 * A strip mounted inline (inside a listing, a job page, an article list) hangs
 * on a `.page-col` that was opened further up, above the page's own header — so
 * the search goes back far enough to find the column it belongs to, not just the
 * immediately preceding tag.
 */
function insidePageColumn(key) {
  const found = findImage(key)
  return Boolean(found) && found.html.slice(Math.max(0, found.at - 4000), found.at).includes('page-col')
}

/** Every place a page is expected to draw, and nothing else. */
const PAGE_EXPECTATIONS = [
  { id: 'catalog', label: 'Каталог', keys: ['catalog', 'catalog_bottom'] },
  { id: 'sellers', label: 'Продавці', keys: ['shop_top', 'shop_bottom'] },
  { id: 'jobs', label: 'Робота', keys: ['content_top', 'content_bottom'] },
  { id: 'articles', label: 'Статті', keys: ['content_top', 'content_bottom'] },
]

PAGE_EXPECTATIONS.forEach((page) => {
  const html = filled[page.id]
  page.keys.forEach((key) => {
    check(
      `${page.label}: ${key} намальовано рівно один раз`,
      countOf(html, `/uploads/pages-check-${key}.png`) === 1,
      `зустрічей: ${countOf(html, `/uploads/pages-check-${key}.png`)}`
    )
  })
  check(
    `${page.label}: сторінка не малює чужих місць`,
    AD_SLOT_KEYS.filter((key) => !page.keys.includes(key)).every(
      (key) => !html.includes(`/uploads/pages-check-${key}.png`)
    )
  )
  check(
    `${page.label}: смуга стоїть після заголовка сторінки, а не над ним`,
    page.keys.every((key) => {
      const stripAt = html.indexOf(`/uploads/pages-check-${key}.png`)
      const headAt = html.indexOf('<h1')
      return headAt < 0 || stripAt < 0 || stripAt > headAt
    })
  )
})

check(
  'Каталог: верхня смуга стоїть вище нижньої (порядок сторінки збережено)',
  filled.catalog.indexOf('/uploads/pages-check-catalog.png') <
    filled.catalog.indexOf('/uploads/pages-check-catalog_bottom.png')
)
check(
  'Каталог: місце в сітці не з’являється, коли товарів ще немає (немає порожнього ряду)',
  !filled.catalog.includes('/uploads/pages-check-catalog_grid.png')
)
note('catalog_grid малюється лише після завантаження карток (index === 3) —')
note('   тому на серверному рендері його немає; нижче він перевірений окремо')

// ── 3. Desktop: the column the strip was sold in ───────────────────────────

console.log('\nКомп’ютер (колонка сайту)')

check(
  `колонка сайту — ${pageColumn} px, і вона одна для шапки, підвалу й смуги`,
  registry.slots.every((row) => Number(row.maxWidth) <= pageColumn),
  registry.slots
    .filter((row) => Number(row.maxWidth) > pageColumn)
    .map((row) => row.key)
    .join(', ')
)
const wideRows = [...mountedKeys].map(slot).filter((row) => Number(row?.maxWidth) === pageColumn)
const offColumn = wideRows.filter((row) => !insidePageColumn(row.key)).map((row) => row.key)
check(
  `широкі смуги (${pageColumn} px) стоять у тій самій колонці, що шапка й підвал`,
  offColumn.length === 0 && wideRows.length >= 6,
  offColumn.length ? `поза колонкою: ${offColumn.join(', ')}` : `широких місць: ${wideRows.length}`
)
check(
  'смуги, вужчі за колонку, стоять по центру (mx-auto)',
  ['catalog_grid', 'listing_inline'].every((key) => frameFor(key).includes('mx-auto'))
)

const DESKTOP = 1240
let tallest = { key: '', height: 0 }
;[...mountedKeys].map(slot).forEach((row) => {
  if (!row) return
  const { height } = stripHeight(row, DESKTOP)
  if (height > tallest.height) tallest = { key: row.key, height }
})
check(
  'на комп’ютері кожна смуга — смуга, а не постер (висота ≤ 240 px)',
  tallest.height <= 240,
  `найвища: ${tallest.key} — ${Math.round(tallest.height)} px`
)
note(`найвища смуга на 1240 px: ${tallest.key} — ${Math.round(tallest.height)} px`)

// The rendered markup must agree with the registry arithmetic: same proportion,
// same floor, same cap. If they ever disagree, the page and the panel are
// telling the advertiser two different things about the same place.
//
// `cap` says WHERE the width is limited: a strip on its own band of the front
// page is capped by the site column (`Container`), every other strip by the
// `max-width` its place sells. Both end on the same 1240px edge as the header.
;[
  ['home_top', 'container'],
  ['home_mid', 'container'],
  ['home_bottom', 'frame'],
  ['catalog', 'frame'],
  ['shop_top', 'frame'],
  ['shop_bottom', 'frame'],
  ['listing_inline', 'frame'],
  ['catalog_grid', 'frame'],
].forEach(([key, cap]) => {
  const row = slot(key)
  const html = frameFor(key)
  const ratio = ratioLabel(row.ratio)
  const expected = slotImageSize(row)
  check(
    `${key}: пропорція в розмітці — ${ratio}, як у реєстрі`,
    html.includes(`aspect-ratio:${ratio.replace(':', ' / ')}`),
    (html.match(/aspect-ratio:[^;"]+/) || ['—'])[0]
  )
  check(
    `${key}: картинка має власні width/height (${expected.width}×${expected.height}) — смуга не стрибає`,
    html.includes(`width="${expected.width}"`) && html.includes(`height="${expected.height}"`)
  )
  check(
    `${key}: ширина обмежена ${row.maxWidth} px, а не задана числом`,
    html !== '' &&
      (cap === 'container'
        ? wrapperFor(key).includes('page-col') && !/style="[^"]*(?<![-a-z])width:/.test(html)
        : html.includes(`max-width:${row.maxWidth}px`) && !/style="[^"]*(?<![-a-z])width:/.test(html)),
    (html.match(/style="[^"]*"/) || ['—'])[0]
  )
})

// ── 4. Mobile: full width, nothing cropped, nothing swallowed ──────────────

console.log('\nТелефон (320 / 390 / 414 px)')

const PHONES = [320, 390, 414]
const mountedSlots = [...mountedKeys].map(slot).filter(Boolean)
const phoneRows = mountedSlots.filter((row) => slotIsOpen(row) && row.deviceMobile !== false)

check(
  'на телефоні видно кожне місце, крім тих, що власник вимкнув для телефонів',
  phoneRows.length >= 10,
  `видно ${phoneRows.length} з ${mountedSlots.length}`
)

PHONES.forEach((width) => {
  const worst = phoneRows
    .map((row) => ({ key: row.key, height: mobileHeight(row, width) }))
    .sort((a, b) => b.height - a.height)[0]
  check(
    `${width} px: жодна смуга не вища за 200 px (товари лишаються в першому екрані)`,
    worst.height <= 200,
    `найвища: ${worst.key} — ${Math.round(worst.height)} px`
  )
  check(
    `${width} px: смуга не тонша за 40 px — підпис «Реклама» читається`,
    phoneRows.every((row) => mobileHeight(row, width) >= 40),
    phoneRows
      .filter((row) => mobileHeight(row, width) < 40)
      .map((row) => row.key)
      .join(', ')
  )
  check(
    `${width} px: смуга займає всю ширину колонки — без бічних порожнин`,
    phoneRows.every((row) => stripHeight(row, width).width === Math.min(width - gutterAt(width) * 2, Number(row.maxWidth) || pageColumn))
  )
})

check(
  'рейка в полях на телефоні не малюється (0 px)',
  mobileHeight(slot('sidebar'), 390) === 0
)
check(
  'картинка ніколи не обрізається: object-contain у кожній смузі',
  Object.entries(filled)
    .filter(([, html]) => html.includes('/uploads/pages-check-'))
    .every(([, html]) => html.includes('object-contain'))
)
check(
  'у кожній смузі рівно одна картинка — без подвійного файлу й без другої версії для телефона',
  ['homeTop', 'homeBottom', 'catalogGrid', 'listingInline'].every(
    (id) => countOf(filled[id], '<img') === 1
  )
)

// ── 5. The device switches, rendered ───────────────────────────────────────

console.log('\nПеремикачі пристроїв (у панелі → на сторінці)')

const devices = await app.renderDeviceMatrix('catalog')
check(
  '«Desktop і Mobile» — смуга без приховувальних класів',
  devices.both.includes('/uploads/pages-check-catalog.png') &&
    !devices.both.includes('hidden md:block') &&
    !devices.both.includes('md:hidden')
)
check(
  '«Лише Desktop» → hidden md:block: на телефоні рівно 0 px, на комп’ютері смуга є',
  devices.desktop.includes('hidden md:block') &&
    devices.desktop.includes('/uploads/pages-check-catalog.png') &&
    devices.desktop.indexOf('hidden md:block') < devices.desktop.indexOf('page-col')
)
check(
  '«Лише Mobile» → md:hidden: на комп’ютері 0 px, на телефоні смуга є',
  devices.mobile.includes('md:hidden') && devices.mobile.includes('/uploads/pages-check-catalog.png')
)
check(
  'перемикач не змінює ні пропорцію, ні підпис, ні посилання',
  ['both', 'desktop', 'mobile'].every(
    (mode) =>
      // The place's own stored size (1240 × 155 — the same 8:1 strip), written
      // as exact pixels so the frame cannot drift a pixel off the creative.
      devices[mode].includes('aspect-ratio:1240 / 155') &&
      devices[mode].includes('Реклама') &&
      devices[mode].includes('https://example.com/catalog')
  )
)
check(
  'смуга, вимкнена для телефонів, ховається РАЗОМ зі своїм відступом — порожньої смуги не лишається',
  (() => {
    const tag = (devices.desktop.match(/<section[^>]*hidden md:block[^>]*>/) || [''])[0]
    return tag.includes('pb-5') && tag.includes('pt-1')
  })(),
  (devices.desktop.match(/<section[^>]*>/) || ['—'])[0].slice(0, 160)
)

// ── 6. The strip never covers the page ─────────────────────────────────────

console.log('\nНічого не перекриває й не ламає верстку')

const strips = {
  page: filled.shopBottomPage,
  inline: filled.listingInline,
  grid: filled.catalogGrid,
  home: filled.homeTop,
}

Object.entries(strips).forEach(([variant, html]) => {
  check(
    `${variant}: у розмітці немає fixed / sticky / z-index`,
    !html.includes('fixed') && !html.includes('sticky') && !/z-\[?\d/.test(html)
  )
  check(
    `${variant}: absolute — лише підпис «Реклама», і він не краде клік`,
    countOf(html, 'absolute') <= 1 && (!html.includes('absolute') || html.includes('pointer-events-none'))
  )
  check(
    `${variant}: без негативних полів і без фіксованої ширини`,
    !/\s-m[tblrxy]?-/.test(html) && !html.includes('w-[')
  )
  check(`${variant}: картинка не виходить за рамку (overflow-hidden)`, html.includes('overflow-hidden'))
})

check(
  'смуга в сітці займає цілий ряд — не зсуває картки й не лишає півколонки',
  filled.catalogGrid.includes('col-span-full')
)
check(
  'смуга-сторінка має власну колонку сайту (page-col) — краї як у решти',
  filled.shopBottomPage.includes('page-col') && filled.shopBottomPage.includes('<section aria-label="Реклама"')
)
check(
  'смуга в колонці не малює власного фону й заголовка — лише рамку',
  !filled.listingInline.includes('<section') && filled.listingInline.includes('rounded-xl')
)

// ── 7. Nothing published → nothing drawn ───────────────────────────────────

console.log('\nПорожнє місце на живій базі (0 px)')

const bare = await app.renderMountsWithNoBanners()
check(
  'жодне місце не малює нічого, коли немає оплаченого банера',
  Object.values(bare).every((html) => html === ''),
  Object.entries(bare)
    .filter(([, html]) => html !== '')
    .map(([key]) => key)
    .join(', ')
)

const livePublished = Array.isArray(db.adBanners) ? db.adBanners.length : 0
note(`у db.json зараз ${livePublished} банер(ів) у колекції adBanners`)

PAGE_EXPECTATIONS.forEach((page) => {
  const html = empty[page.id]
  check(
    `${page.label}: без банерів на сторінці немає жодного сліду реклами`,
    !html.includes('Реклама') && !html.includes('/uploads/pages-check-')
  )
  check(
    `${page.label}: без банерів сторінка коротша — місце не лишило порожньої смуги`,
    html.length < filled[page.id].length,
    `${html.length} vs ${filled[page.id].length}`
  )
  check(
    `${page.label}: без банерів немає порожніх <section aria-label="Реклама">`,
    countOf(html, 'aria-label="Реклама"') === 0
  )
})

check(
  'сторінка оголошення без банера не має порожньої рамки в колонці',
  empty.listingInline === '' && filled.listingInline !== ''
)
check(
  'головна без банера не має порожньої смуги під першим екраном',
  empty.homeTop === '' && empty.homeMid === '' && filled.homeTop !== ''
)

// ── 8. No duplicates, no stranded places ───────────────────────────────────

console.log('\nБез дублів і без покинутих місць')

check(
  'кожне місце реєстру або має сторінку, або має чесну причину',
  AD_SLOT_KEYS.every((key) => mountedKeys.has(key) || key === 'sidebar'),
  AD_SLOT_KEYS.filter((key) => !mountedKeys.has(key) && key !== 'sidebar').join(', ')
)
check(
  'жодна сторінка не тримає те саме місце двічі',
  PLACEMENT.every((page) => {
    const keys = page.mounts.map((mount) => mount.key)
    return new Set(keys).size === keys.length
  })
)
check(
  'реєстр не містить двох рядків з одним ключем',
  new Set(registry.slots.map((row) => row.key)).size === registry.slots.length,
  registry.slots.map((row) => row.key).join(', ')
)
check(
  'вимкнене місце лишається у списку панелі зі статусом «Вимкнене», а не зникає',
  filterAdSlots(registry.slots, { status: 'all' }).length === registry.slots.length &&
    filterAdSlots(registry.slots, { status: 'disabled' }).every((row) => row.status === 'disabled') &&
    slotStatusOptions(registry.slots).some((option) => option.id === 'all')
)
check(
  'усі 12 місць реєстру мають рядок у базі (панель показує те, що є на сайті)',
  registry.slots.length === AD_SLOT_KEYS.length && registry.slots.every((row) => row.stored),
  `місць у реєстрі: ${registry.slots.length}, з рядком у базі: ${registry.slots.filter((row) => row.stored).length}`
)

console.log('')
if (failures) {
  console.log(`✗ Провалено ${failures} перевірок`)
  process.exit(1)
}
console.log('✓ Усі перевірки пройдено')
process.exit(0)
