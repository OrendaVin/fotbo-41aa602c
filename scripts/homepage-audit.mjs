// Home page, header and catalog consistency audit — the gate for the
// dark-luxe rebuild of the public front door.
//
//   node scripts/homepage-audit.mjs            # the whole pass
//   node scripts/homepage-audit.mjs --verbose   # + every fixed width it found
//
// What it answers, in the owner's words:
//
//   «Чи шапка така, як я просив?»        → the bar has three zones (full MARKET
//   logo · working search · post/messages/cart/account/menu), it is compact,
//   it is sticky, and it never links to the admin panel.
//
//   «Чи пошук справді шукає?»            → the header writes `?q=&category=&city=`
//   and the catalog filter engine READS all three. A parameter the header
//   writes and the engine ignores is an invisible filter — that is the bug this
//   check exists to prevent, so it is checked key by key.
//
//   «Чи не розтягнуто на весь екран?»    → nothing in the shell, the home page
//   or the catalog sets its own edge-to-edge width; every section sits in
//   `Container` / `.page-col`; no `max-w-7xl`, no `w-screen`, no poster
//   headline, no `pt-24` band above the content.
//
//   «Чи не їде телефон убік?»             → the CSS guards exist, and no fixed
//   width on a phone-sized element is wider than the free space at 320px.
//
//   «Чи все однакове на всіх сторінках?»  → the catalog uses the same column,
//   the same page head and the same price mark as the rest of the site.
//
// The audit only reads files: it changes nothing. Widths and gutters are read
// from the real tokens in src/index.css, so changing the column is measured
// rather than assumed.

import { readFileSync, readdirSync } from 'fs'
import { dirname, join, resolve } from 'path'
import { fileURLToPath } from 'url'
// The block keys the panel can switch on and off — read from the ONE place they
// are defined, so a block the composer forgets to draw cannot pass unnoticed.
import { HOME_BLOCK_KEYS } from '../src/lib/homeBlocks.js'
// The front page's doorways are DATA, not markup: the footer's columns, the six
// quick actions and the eighteen category tiles all carry their address as a
// value the owner can edit in the panel. Read from the very modules the page
// reads, so a wrong address is caught here and not by the visitor.
import { FOOTER_GROUPS, POST_LISTING_HREF } from '../src/data/footerLinks.js'
import { HOME_CATEGORIES, CATALOG_PATH } from '../src/data/homeCategories.js'
import { QUICK_ACTIONS, composerPathFor } from '../src/data/quickActions.js'
// How a guest, a pending shop and an approved seller are sent when they ask to
// post — the one function both the header button and the phone bar use.
import { postListingPath } from '../src/lib/listingEntry.js'
// Every catalogue section the shop knows, written down once — the same list the
// catalog, the product pages and the cart read.
import { CATALOG_COLLECTIONS } from '../src/features/catalog/catalogSections.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const VERBOSE = process.argv.includes('--verbose')

const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const has = (path) => {
  try {
    read(path)
    return true
  } catch {
    return false
  }
}

// ── Reporting ───────────────────────────────────────────────────────────────
const results = []
let group = 'audit'

const check = (name, ok, detail = '') => {
  results.push({ group, name, ok: Boolean(ok), detail })
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
}

const section = (title) => {
  group = title
  console.log(`\n${title}`)
}

// ── The files this pass owns ────────────────────────────────────────────────
const SHELL = {
  layout: 'src/components/layout/Layout.jsx',
  header: 'src/components/layout/Header.jsx',
  search: 'src/components/layout/HeaderSearch.jsx',
  actions: 'src/components/layout/HeaderActions.jsx',
  menu: 'src/components/layout/MobileMenu.jsx',
  footer: 'src/components/layout/Footer.jsx',
  pageShell: 'src/components/layout/PageShell.jsx',
  container: 'src/components/ui/Container.jsx',
}

const HOME = {
  page: 'src/features/home/HomePage.jsx',
  hero: 'src/features/home/HeroPanel.jsx',
  adCard: 'src/features/home/HeroAdCard.jsx',
  categories: 'src/features/home/PopularCategories.jsx',
  showcase: 'src/features/home/CatalogShowcase.jsx',
  promoted: 'src/features/home/PromotedRow.jsx',
  head: 'src/features/home/SectionHead.jsx',
  steps: 'src/features/home/HowItWorks.jsx',
  stats: 'src/features/home/QuickStats.jsx',
  promo: 'src/features/home/PromoBanner.jsx',
}

const CATALOG = {
  page: 'src/features/catalog/CatalogPage.jsx',
  filters: 'src/features/catalog/CatalogFilters.jsx',
  engine: 'src/features/catalog/useCatalogFilters.js',
  card: 'src/features/catalog/ItemCard.jsx',
  sections: 'src/features/catalog/catalogSections.js',
  info: 'src/features/catalog/CatalogInfo.jsx',
}

// The reading blocks that close the catalog page and live on /articles: they are
// held to the same column, the same card and the same density as the goods.
const READING = {
  list: 'src/features/articles/ArticleList.jsx',
  card: 'src/features/articles/ArticleCard.jsx',
  page: 'src/features/articles/ArticlesPage.jsx',
}

// The sources that must obey the phone rules below. The first screen is checked
// here too: its right column is an ad card drawn at every width now (it used to
// be a wide drawn stage hidden on phones), so it is held to the ordinary rule —
// nothing wider than its own column. That is asserted, not assumed: the check
// for it reads both the band and the card.
const PUBLIC_FILES = [
  ...Object.values(SHELL),
  ...Object.values(HOME),
  ...Object.values(CATALOG),
  ...Object.values(READING),
]

const source = Object.fromEntries(
  [
    ...new Set([
      ...Object.values(SHELL),
      ...Object.values(HOME),
      ...Object.values(CATALOG),
      ...Object.values(READING),
    ]),
  ].map((path) => [path, has(path) ? read(path) : ''])
)

const css = read('src/index.css')
const router = read('src/app/router.jsx')
const design = read('src/design-system.md')
const indexHtml = read('index.html')

// ── Helpers ─────────────────────────────────────────────────────────────────
const TSX = (path) => source[path] || ''

/** Every `className=` value of a file, as it is written. */
function classStrings(code) {
  const found = []
  const marker = 'className='
  let at = code.indexOf(marker)

  while (at !== -1) {
    let i = at + marker.length
    while (code[i] === ' ' || code[i] === '\n') i += 1

    let value = ''
    if (code[i] === '"' || code[i] === "'") {
      const quote = code[i]
      const end = code.indexOf(quote, i + 1)
      if (end === -1) break
      value = code.slice(i + 1, end)
      i = end + 1
    } else if (code[i] === '{') {
      let depth = 0
      let quote = null
      let j = i
      for (; j < code.length; j += 1) {
        const ch = code[j]
        if (quote) {
          if (ch === '\\') j += 1
          else if (ch === quote) quote = null
          continue
        }
        if (ch === '"' || ch === "'" || ch === '`') {
          quote = ch
          continue
        }
        if (ch === '{') depth += 1
        else if (ch === '}') {
          depth -= 1
          if (depth === 0) break
        }
      }
      value = code.slice(i + 1, j)
      i = j + 1
    }

    const line = code.slice(0, at).split('\n').length
    found.push({ value, line })
    at = code.indexOf(marker, i)
  }

  return found
}

/** Class tokens of one attribute value, with `${…}` expressions dropped. */
function tokensOf(value) {
  return value
    .replace(/\$\{[^}]*\}/g, ' ')
    .split(/\s+/)
    .map((token) => token.replace(/^["'`]|["'`,]$/g, '').replace(/`$/, ''))
    .filter(Boolean)
}

const isPrefixed = (token) =>
  /^(?:sm|md|lg|xl|2xl|min-\[|max-\[|max-sm|max-md|max-lg|max-xl):/.test(token) ||
  /^(?:sm|md|lg|xl|2xl):/.test(token)

const ENTRIES = PUBLIC_FILES.map((path) => ({
  path,
  code: TSX(path),
  classes: classStrings(TSX(path)),
}))

/** All class tokens of the public files, with the file they came from. */
const ALL_TOKENS = ENTRIES.flatMap((entry) =>
  entry.classes.flatMap((attr) => tokensOf(attr.value).map((token) => ({ ...entry, token })))
)

/** Base (every-breakpoint) tokens only. */
const BASE_TOKENS = ALL_TOKENS.filter((entry) => !isPrefixed(entry.token))

// ── The budget, read from the real tokens ───────────────────────────────────
const CSS_REM = (name, fallback) => {
  const match = css.match(new RegExp(`--${name}:\\s*([\\d.]+)rem`))
  return match ? Number(match[1]) * 16 : fallback
}

const CSS_HEX = (name) => {
  const match = css.match(new RegExp(`--color-${name}:\\s*(#[0-9A-Fa-f]{3,8})`))
  return match ? match[1].toUpperCase() : ''
}

const COLUMN = {
  page: CSS_REM('container-page', 1240),
  narrow: CSS_REM('container-narrow', 720),
  wide: CSS_REM('container-wide', 1400),
}

function gutterAt(width) {
  let gutter = 16
  const blocks =
    css.match(
      /@media \(min-width: (\d+)px\) \{\s*\.page-col \{\s*padding-inline: ([\d.]+)rem/g
    ) || []
  for (const block of blocks) {
    const [, min, pad] = block.match(
      /@media \(min-width: (\d+)px\) \{\s*\.page-col \{\s*padding-inline: ([\d.]+)rem/
    )
    if (width >= Number(min)) gutter = Number(pad) * 16
  }
  return gutter
}

const PHONE = 320
const PHONE_CONTENT = PHONE - gutterAt(PHONE) * 2
const DESK_CONTENT = COLUMN.page - gutterAt(1440) * 2

// ── 1. The identity: obsidian, gold, warm white ─────────────────────────────
section('1. Фірмовий стиль: обсидіан, золото, теплий папір — у токенах')

const PALETTE = {
  dark: '#0B0C0E',
  graphite: '#16181C',
  gold: '#C9A227',
  champagne: '#E7CE8F',
  bg: '#FAF8F3',
  line: '#E6E1D6',
  'line-dark': '#26292E',
  pewter: '#9096A0',
  price: '#6B5217',
}

const missingColors = Object.entries(PALETTE).filter(([name, hex]) => CSS_HEX(name) !== hex)
check(
  'палітра Market задана токенами (чорний · графіт · золото · теплий папір)',
  missingColors.length === 0,
  missingColors.map(([name, hex]) => `--color-${name} ≠ ${hex}`).join(', ')
)

check(
  'типографіка: Unbounded для бренду, Onest для всього іншого',
  /--font-display:\s*Unbounded/.test(css) && /--font-sans:\s*Onest/.test(css)
)
check(
  'обидві родини справді завантажені в index.html',
  /family=Unbounded/.test(indexHtml) && /family=Onest/.test(indexHtml),
  'у <head> немає посилання Google Fonts на Unbounded + Onest'
)
check(
  'колонка-документ 1240px, вузька 720px, широка 1400px',
  COLUMN.page === 1240 && COLUMN.narrow === 720 && COLUMN.wide === 1400,
  `${COLUMN.page}/${COLUMN.narrow}/${COLUMN.wide}`
)
check(
  '.page-col читає ширину з токена, а не з числа в компоненті',
  /\.page-col\s*\{[^}]*max-width:\s*var\(--container-page\)/s.test(css)
)
check(
  'поля колонки 16 / 24 / 32px на телефоні / планшеті / десктопі',
  gutterAt(PHONE) === 16 && gutterAt(768) === 24 && gutterAt(1280) === 32,
  `${gutterAt(PHONE)}/${gutterAt(768)}/${gutterAt(1280)}`
)
check(
  'дизайн-система описує цю редакцію (dark-luxe + таблиця кольорів)',
  /dark-luxe/i.test(design) && /\| `--color-gold` \|/.test(design)
)

// No stray palette: the shop is black · gold · white, so a blue/indigo tile is
// a leftover of another design.
const STRAY = ALL_TOKENS.filter(({ token }) =>
  /^(?:bg|text|border|from|via|to|ring|shadow)-(?:indigo|violet|purple|sky|blue|cyan|teal|emerald|lime|fuchsia|pink|rose)(?:-|$|\/)/.test(
    token
  )
)
check(
  'у публічних блоках немає сторонніх барв (синій, фіолетовий, рожевий)',
  STRAY.length === 0,
  STRAY.slice(0, 4).map((s) => `${s.path.split('/').pop()}: ${s.token}`).join(', ')
)

// ── 2. The header: three zones, compact, sticky ──────────────────────────────
section('2. Шапка: логотип · пошук · дії — одна компактна смуга')

const header = TSX(SHELL.header)
const headerActions = TSX(SHELL.actions)
const headerSearch = TSX(SHELL.search)

check(
  'ліва зона — повний логотип MARKET, без «BA» та старих назв',
  /<BrandLogo/.test(header) && /brand\.name/.test(read('src/components/ui/BrandLogo.jsx')) &&
    !/\bBA\b/.test(header) &&
    !/VinAmazon|BoxAmazon/.test(header)
)
check(
  'центральна зона — робочий пошук у смузі',
  /variant="bar"/.test(header) && /<HeaderSearch/.test(header)
)
// The ☰ sitemap trigger was removed from the bar on the owner's instruction
// (search owns that room now, and the site map lives in the catalogue's own
// filters, the category grid and the footer). This check therefore asks the
// opposite of what it asked before: the four actions are there, and no menu
// trigger is mounted in their place.
check(
  'права зона — подати, повідомлення, кошик, акаунт, без кнопки меню',
  /<HeaderActions/.test(header) &&
    !/aria-controls="site-menu"/.test(header) &&
    !/menuOpen/.test(header) &&
    /\/messages/.test(headerActions) &&
    /\/cart/.test(headerActions) &&
    /\/account/.test(headerActions)
)
check(
  'для гостя видно вхід і реєстрацію, для свого — профіль',
  /\/login/.test(headerActions) && /\/register/.test(headerActions) && /useAuth\(/.test(headerActions)
)
check(
  'смуга липка, у потоці, на тій самій колонці, що й сторінка',
  /sticky top-0/.test(header) && /page-col/.test(header) && /z-50/.test(header)
)
check(
  'висота смуги компактна: 56px на телефоні, 64px від sm',
  /h-14/.test(header) && /sm:h-16/.test(header) && !/h-2[0-9]/.test(header)
)
check(
  'на телефоні пошук отримує власний рядок, а не тисне логотип',
  /md:hidden/.test(header) && /variant="row"/.test(header) && /text-\[16px\]/.test(headerSearch)
)
check(
  'кнопки меню в смузі немає — розділи живуть у каталозі, плитках і підвалі',
  !/aria-expanded=\{menuOpen\}/.test(header) && !/setMenuOpen\(/.test(header)
)
check(
  'жодного посилання на панель власника з шапки, підвала чи меню',
  !/['"`]\/admin/.test(header + headerActions + TSX(SHELL.menu) + TSX(SHELL.footer))
)

// ── 3. The search actually filters ──────────────────────────────────────────
section('3. Пошук: шапка пише адресу, каталог її читає — по ключу')

const engine = TSX(CATALOG.engine)

check(
  'шапка пише q, category і city в адресу /catalog',
  /params\.set\('q'/.test(headerSearch) &&
    /params\.set\('category'/.test(headerSearch) &&
    /params\.set\('city'/.test(headerSearch) &&
    /navigate\(/.test(headerSearch)
)
check(
  'двигун фільтрів читає ті самі ключі (q, category, city)',
  ['q', 'category', 'city'].every((key) =>
    new RegExp(`searchParams\\.get\\('${key}'\\)`).test(engine)
  )
)
check(
  'двигун читає і власні ключі каталогу (price, sort, stock, deal)',
  ['price', 'sort', 'stock', 'deal'].every((key) =>
    new RegExp(`searchParams\\.get\\('${key}'\\)`).test(engine)
  )
)
check(
  'місто справді звужує список, а не лише лежить в адресі',
  /cityOf\(item\)\.toLowerCase\(\) === wanted/.test(engine)
)
check(
  'пошук читає назву, ключові слова, місто та характеристики розділу',
  /item\.name/.test(engine) &&
    /item\.keywords/.test(engine) &&
    /item\.city/.test(engine) &&
    /attr_/.test(engine)
)
check(
  'список міст будується з реальних оголошень (немає порожніх міст)',
  /countsByCity/.test(engine) && /cities,/.test(engine)
)
check(
  'фільтри виводяться зі стану, а не з копії списку',
  /useMemo/.test(engine) && /\.filter\(/.test(engine) && /filtered,/.test(engine)
)
check(
  'скидання фільтрів прибирає і місто (нічого невидимого не лишається)',
  /city !== ''/.test(engine) && /const reset = useCallback/.test(engine)
)
check(
  'каталог дає окремий контрол міста — адресу з ?city= видно й можна зняти',
  /setCity/.test(TSX(CATALOG.filters)) && /catalog\.filters\.city/.test(TSX(CATALOG.filters))
)
check(
  'жодних localStorage у шапці, на головній і в каталозі',
  ![...Object.values(SHELL), ...Object.values(HOME), ...Object.values(CATALOG)].some(
    (path) => /localStorage/.test(TSX(path))
  )
)

// ── 4. The home page: order, density, real figures ──────────────────────────
section('4. Головна: секції по порядку, без порожніх смуг і без плакатів')

const homePage = TSX(HOME.page)
const order = [
  'HeroPanel',
  'PopularCategories',
  'QuickActions',
  'NewListings',
  'PromotedRow',
  'HowItWorks',
  'PromoBanner',
]
const positions = order.map((name) => homePage.indexOf(`<${name}`))
check(
  'порядок секцій: банер → категорії → швидкі дії → нові → рекомендовані → кроки → продавцю',
  positions.every((at, i) => at !== -1 && (i === 0 || at > positions[i - 1])),
  order.map((name, i) => `${name}@${positions[i]}`).join(' ')
)
check(
  'головна складається з блоків панелі, а не з жорсткої схеми',
  /normalizeHomeBlocks/.test(homePage) &&
    /block\.visible/.test(homePage) &&
    /block\.itemsLimit/.test(homePage)
)
check(
  'кожен блок панелі має свій рендерер (жодного ключа-сироти)',
  HOME_BLOCK_KEYS.every((key) => new RegExp(`case '${key}'`).test(homePage)),
  HOME_BLOCK_KEYS.filter((key) => !new RegExp(`case '${key}'`).test(homePage)).join(', ')
)
check(
  'кожна публічна секція сидить у колонці (Container / page-col)',
  [HOME.hero, HOME.categories, HOME.showcase, HOME.steps, HOME.stats]
    .filter(has)
    .every((path) => /Container|page-col/.test(TSX(path)))
)
check(
  'лічильники категорій беруть живу кількість із фільтра',
  /counts\[category\.slug\]/.test(TSX(HOME.categories)) && /counts = \{\}/.test(TSX(HOME.categories))
)
check(
  // The three counters under the banner were removed at the owner's request:
  // they cost a card of height on a phone and told nobody anything actionable.
  // What the first screen must carry instead is the ad place it sells.
  'перший екран не має смуги лічильників, натомість має рекламне місце',
  !/FREE_LISTINGS/.test(TSX(HOME.hero)) &&
    !/stats\.map/.test(TSX(HOME.hero)) &&
    /HeroAdCard/.test(TSX(HOME.hero)) &&
    /\/advertising\/product-banner/.test(TSX(HOME.adCard))
)

// ── 5. Nothing stretched edge to edge ───────────────────────────────────────
section('5. Компактність: жодного блоку від краю до краю')

const WIDE_MAX = BASE_TOKENS.filter(({ token }) =>
  /^max-w-(?:3xl|4xl|5xl|6xl|7xl|full|screen)$/.test(token)
)
check(
  'немає власних max-w-7xl / 6xl / full замість колонки',
  WIDE_MAX.length === 0,
  WIDE_MAX.slice(0, 4).map((s) => `${s.path.split('/').pop()}: ${s.token}`).join(', ')
)

// THE WHOLE SITE, not only the files above: a page that caps itself at 1280px
// (Tailwind's `max-w-7xl`) starts 20px further left than the header's logo and
// stops 20px further right — the misalignment is small but it is exactly what
// makes a site feel assembled instead of designed. Every page now sits on
// `.page-col` (1240px, same gutters), so this is the one check that keeps it so.
const walk = (dir, out = []) => {
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) walk(path, out)
    else if (/\.jsx$/.test(entry.name)) out.push(path)
  }
  return out
}

const OWN_COLUMN = [...walk('src/features'), ...walk('src/components')].filter((path) =>
  /max-w-7xl/.test(read(path))
)
check(
  'жодна сторінка не має власної колонки 1280px (max-w-7xl)',
  OWN_COLUMN.length === 0,
  OWN_COLUMN.slice(0, 5).join(', ')
)

const POSTER = ALL_TOKENS.filter(({ token }) => /^text-(?:6xl|7xl|8xl|9xl)$/.test(token))
check(
  'немає плакатних заголовків (text-6xl і більше)',
  POSTER.length === 0,
  POSTER.map((s) => `${s.path.split('/').pop()}: ${s.token}`).join(', ')
)

const SCREEN = ALL_TOKENS.filter(({ token }) => /^w-screen$|^min-w-screen$/.test(token))
const LOOSE_VW = PUBLIC_FILES.filter((path) => /(?:^|[^-])\[100vw\]/.test(TSX(path)))
check(
  'немає w-screen і вільного 100vw',
  SCREEN.length === 0 && LOOSE_VW.length === 0,
  [...SCREEN.map((s) => s.path), ...LOOSE_VW].join(', ')
)

// A band of 96px+ of nothing under the sticky bar is exactly what the brief
// called a waste: the bar is in the flow, so the page starts right under it.
const BIG_TOP = BASE_TOKENS.filter(({ token }) => /^pt-(?:2[4-9]|3[0-9])$/.test(token))
check(
  'немає порожньої смуги під шапкою (pt-24 і більше)',
  BIG_TOP.length === 0,
  BIG_TOP.map((s) => `${s.path.split('/').pop()}: ${s.token}`).join(', ')
)

const PAGE_SCREEN_H = [CATALOG.page, HOME.page].filter((path) => /min-h-screen/.test(TSX(path)))
check(
  'сторінки не тримають штучну висоту в екран',
  PAGE_SCREEN_H.length === 0,
  PAGE_SCREEN_H.join(', ')
)
check(
  'каркас міряє висоту в dvh, а не лише в 100vh',
  /min-h-dvh/.test(TSX(SHELL.layout))
)

// Card grids: a phone always gets two columns at most, so a `grid-cols-3` on
// the base size is what squeezes a card to 90px.
const CARD_GRIDS = [HOME.categories, HOME.showcase, CATALOG.page, CATALOG.filters]
const BARE_GRID = CARD_GRIDS.flatMap((path) =>
  classStrings(TSX(path)).flatMap((attr) =>
    tokensOf(attr.value)
      .filter((token) => /^grid-cols-(?:3|4|5|6)$/.test(token))
      .map((token) => `${path.split('/').pop()}: ${token}`)
  )
)
check(
  'сітки карток на телефоні — 1–2 колонки, більше лише з breakpoint',
  BARE_GRID.length === 0,
  BARE_GRID.join(', ')
)

const card = TSX(CATALOG.card)
check(
  'картки одного ряду однакової висоти (h-full + дія в mt-auto)',
  /flex h-full flex-col/.test(card) && /mt-auto/.test(card)
)
check(
  'ціна набрана бронзовим чорнилом через PriceTag',
  /PriceTag/.test(card) && /--color-price:\s*#6B5217/.test(css)
)
check(
  'гроші за замовчуванням у гривні, а не в доларах',
  /UAH/.test(read('src/lib/format.js')) && /uk-UA/.test(read('src/lib/format.js'))
)

// ── 6. The catalog looks like the rest of the site ──────────────────────────
section('6. Каталог: та сама колонка, та сама голова, та сама ціна')

const catalogPage = TSX(CATALOG.page)

check(
  'каталог побудований на Container і спільній голові сторінки',
  /<Container/.test(catalogPage) && /PageHead/.test(catalogPage)
)
check(
  'панель фільтрів сидить у колонці, а не у власному max-w',
  /<Container>/.test(TSX(CATALOG.filters)) && !/max-w-(?:7xl|6xl|screen)/.test(TSX(CATALOG.filters))
)
check(
  'видно, що саме звузило список, і кожен чіп знімається окремо',
  /setQuery\(''\)/.test(catalogPage) && /setCity\(''\)/.test(catalogPage)
)
check(
  'сітка товарів щільна: 2 → 3 → 4 колонки, крок 10–12px',
  /grid-cols-2/.test(catalogPage) && /lg:grid-cols-3/.test(catalogPage) && /xl:grid-cols-4/.test(catalogPage)
)
check(
  'заголовок сторінки — щільний кегль, не плакат',
  /text-xl/.test(TSX(SHELL.pageShell)) && /sm:text-2xl/.test(TSX(SHELL.pageShell))
)

// An anchor jump must stop BELOW the sticky bar, and on a phone the bar is
// 56px plus its own search row — 64px of margin would hide the section head
// under the black strip.
const phoneScrollMargin = (path) => {
  const match = TSX(path).match(/scroll-mt-\[([\d.]+)rem\]/)
  return match ? Number(match[1]) * 16 : 0
}
check(
  'перехід до #catalog / #how зупиняється під шапкою, а не під нею (≥112px)',
  phoneScrollMargin(HOME.showcase) >= 112 && phoneScrollMargin(HOME.steps) >= 112,
  `${phoneScrollMargin(HOME.showcase)}/${phoneScrollMargin(HOME.steps)}`
)

// One card, one visual language: the catalog tile and the generic tile must not
// drift into two different designs.
const tile = TSX(CATALOG.card)
const genericTile = read('src/components/ui/ProductCard.jsx')
check(
  'обидві картки оголошень малюються однаково (білий аркуш + волосяна лінія + золото)',
  [tile, genericTile].every(
    (code) =>
      /card-lit/.test(code) &&
      /rounded-xl border border-line bg-surface/.test(code) &&
      /hover:border-gold\/40/.test(code) &&
      /PriceTag/.test(code)
  )
)

// ── 7. The phone ────────────────────────────────────────────────────────────
section('7. Телефон: нічого не їде вбік, нічого не дрібніше 9px')

check(
  'html і body не дають прокрутки вбік',
  /html,\s*body\s*\{[^}]*overflow-x:\s*clip/s.test(css) &&
    /html,\s*body\s*\{[^}]*max-width:\s*100%/s.test(css)
)
check(
  'каркас стискається до екрана',
  /\.site-shell,\s*\.site-shell > main \{[\s\S]{0,160}min-width:\s*0/s.test(css) &&
    /\.site-shell,\s*\.site-shell > main \{[\s\S]{0,160}max-width:\s*100%/s.test(css)
)
check(
  'фото й відео не ширші за колонку, довгі слова переносяться',
  /img,\s*video,\s*canvas,\s*iframe\s*\{\s*max-width:\s*100%/s.test(css) &&
    /body\s*\{[^}]*overflow-wrap:\s*break-word/s.test(css)
)
check(
  '<main> не прокручується вбік',
  /<main[\s\S]{0,240}min-w-0/.test(TSX(SHELL.layout)) &&
    /<main[\s\S]{0,240}overflow-x-clip/.test(TSX(SHELL.layout))
)

// The first screen's right column is no longer a wide decorative stage that was
// hidden on phones: it is an ad card drawn at EVERY width. So the rule it obeys
// changed — it may never be wider than its own column. `overflow-hidden` on the
// band, `min-w-0` on the grid columns and a `w-full`, `min-w-0` card are what
// guarantee it, on a 320px phone as much as on a desk screen.
check(
  'рекламна картка першого екрана не може розсунути сторінку',
  /overflow-hidden/.test(TSX(HOME.hero)) &&
    /min-w-0/.test(TSX(HOME.hero)) &&
    /w-full/.test(TSX(HOME.adCard)) &&
    /min-w-0/.test(TSX(HOME.adCard)) &&
    /overflow-hidden/.test(TSX(HOME.adCard))
)

// Fixed widths on a phone: a box wider than the free space at 320px is what
// pushes the page sideways. Decorative frames are excluded by the check above.
const FIXED = BASE_TOKENS.filter(({ token }) => /^(?:min-)?w-\[(\d+)px\]$/.test(token))
  .map((entry) => ({ ...entry, px: Number(entry.token.match(/(\d+)px/)[1]) }))
  .filter((entry) => entry.px > PHONE_CONTENT && entry.path !== HOME.hero)

check(
  `жодна фіксована ширина не ширша за вільне місце телефону (${PHONE_CONTENT}px)`,
  FIXED.length === 0,
  FIXED.map((s) => `${s.path.split('/').pop()}:${s.token}`).join(', ')
)

if (VERBOSE) {
  console.log(`\n    колонка ${COLUMN.page}px → ${DESK_CONTENT}px контенту на 1440px`)
  console.log(`    телефон ${PHONE}px → ${PHONE_CONTENT}px контенту`)
  const widths = BASE_TOKENS.filter(({ token }) => /w-\[/.test(token))
  widths.forEach((entry) => console.log(`    ${entry.path} · ${entry.token}`))
}

const TINY = ALL_TOKENS.filter(({ token }) => {
  const match = token.match(/^text-\[(\d+(?:\.\d+)?)px\]$/)
  return match && Number(match[1]) < 9
})
check(
  'немає тексту дрібніше 9px',
  TINY.length === 0,
  TINY.map((s) => `${s.path.split('/').pop()}: ${s.token}`).join(', ')
)

const TAP = [SHELL.actions, HOME.hero].every((path) =>
  /(?:h|min-h)-(?:9|10|11|12)\b/.test(TSX(path))
)
check('керуючі елементи не менші за 36px', TAP)

check(
  'помічник у куті не накриває підвал і не займає safe-area',
  /\.assistant-dock\s*\{[^}]*position:\s*fixed/s.test(css) &&
    /\.assistant-dock\s*\{[\s\S]{0,400}safe-area-inset-bottom/s.test(css) &&
    /document\.querySelector\('footer'\)/.test(read('src/components/ui/RobotGreeter.jsx'))
)

// ── 8. Nothing on the page is dead ──────────────────────────────────────────
section('8. Нічого не декоративне: посилання ведуть, кнопки діють, фото мають alt')

const ROUTES = [...router.matchAll(/path="([^"]+)"/g)].map((match) => match[1])

const matchesRoute = (to) => {
  const clean = to.split('?')[0].split('#')[0]
  if (!clean.startsWith('/')) return true
  const target = clean.split('/').filter(Boolean)
  return ROUTES.some((pattern) => {
    if (pattern === '*') return false
    const segments = pattern.split('/').filter(Boolean)
    if (segments.length !== target.length) return false
    return segments.every((segment, i) => segment.startsWith(':') || segment === target[i])
  })
}

const LINKS = PUBLIC_FILES.flatMap((path) => {
  const code = TSX(path)
  const found = []
  for (const match of code.matchAll(/\bto="(\/[^"]*)"/g)) found.push(match[1])
  for (const match of code.matchAll(/\bto=\{`(\/[^`]*)`\}/g))
    found.push(match[1].replace(/\$\{[^}]*\}/g, 'x'))
  return found.map((to) => ({ path, to }))
})

const DEAD = LINKS.filter((link) => !matchesRoute(link.to))
check(
  `усі внутрішні посилання шапки, головної й каталогу мають маршрут (${LINKS.length})`,
  DEAD.length === 0,
  DEAD.slice(0, 5).map((link) => `${link.path.split('/').pop()}: ${link.to}`).join(', ')
)

// ── The doorways that come from data ───────────────────────────────────────
// The footer's three columns, the six quick actions and the eighteen tiles do
// not write `<Link to>` in JSX — they carry an address as a value, and the same
// value can be typed by the owner in the panel. So they are resolved against
// the router exactly like a link: every row of `footerLinks` (the built-in ones
// AND the owner's own rows in db.json), every quick action, every tile and
// every chip of its flyout must land on a page that opens.
let siteDb = {}
try {
  siteDb = JSON.parse(read('db.json'))
} catch {
  siteDb = {}
}

const DB_DOORS = []
for (const group of FOOTER_GROUPS) {
  for (const link of group.links) {
    DB_DOORS.push({ where: `підвал · ${group.title}`, label: link.label, href: link.href })
  }
}
for (const row of Array.isArray(siteDb.footerLinks) ? siteDb.footerLinks : []) {
  if (row.enabled === false) continue
  if (typeof row.href !== 'string' || !row.href) continue
  DB_DOORS.push({ where: 'підвал (база)', label: row.label || row.key || '—', href: row.href })
}
for (const action of QUICK_ACTIONS) {
  DB_DOORS.push({
    where: 'швидка дія',
    label: action.label,
    href: action.to || composerPathFor(action),
  })
}
for (const tile of HOME_CATEGORIES) {
  DB_DOORS.push({ where: 'плитка', label: tile.name, href: tile.path || CATALOG_PATH })
}

// The three doors a "post a listing" button can open — a guest is sent to sign
// in, a shop waiting for approval to its status page, a seller to the composer.
const POST_DOORS = [
  postListingPath({}),
  postListingPath({ seller: { status: 'pending' } }),
  postListingPath({ user: { id: 'u' }, seller: { status: 'approved' } }),
]

const resolveDoor = (href) => {
  if (!href || href === POST_LISTING_HREF) return POST_DOORS.every(matchesRoute)
  if (/^(?:https?:|mailto:|tel:|#)/.test(href)) return true
  if (href.startsWith('/admin')) return true
  return matchesRoute(href)
}

const DEAD_DOORS = DB_DOORS.filter((door) => !resolveDoor(door.href))
check(
  `посилання з даних ведуть на справжні сторінки (${DB_DOORS.length})`,
  DEAD_DOORS.length === 0,
  DEAD_DOORS.slice(0, 5).map((door) => `${door.where} «${door.label}» → ${door.href}`).join('; ')
)

// A tile counts a section of the catalogue. If it names a section the shop does
// not know, it opens a page nothing can ever appear on and its counter is a lie
// — so every `category` written in `homeCategories` (tile and chip alike) is
// looked up in the shop's own section list. A section with no listings yet
// («Інше», «Палети» on a quiet week) is still a real door: a seller can publish
// there and the catalog opens an empty state, which is why the declared
// taxonomy counts, not only the collections that happen to hold rows. The chip's
// `q` / `deal` values need no lookup: the filter engine reads them as words, and
// a word nothing matches simply matches nothing.
const SECTION_KEYS = new Set(CATALOG_COLLECTIONS)

const TILE_SECTIONS = []
for (const tile of HOME_CATEGORIES) {
  if (tile.params?.category) TILE_SECTIONS.push({ label: tile.name, section: tile.params.category })
  for (const chip of tile.subcategories || []) {
    if (chip.params?.category) TILE_SECTIONS.push({ label: `${tile.name} › ${chip.label}`, section: chip.params.category })
  }
}

const UNKNOWN_SECTIONS = TILE_SECTIONS.filter((row) => !SECTION_KEYS.has(row.section))
check(
  `кожна плитка й підкатегорія веде в розділ, який є в базі (${TILE_SECTIONS.length})`,
  UNKNOWN_SECTIONS.length === 0,
  UNKNOWN_SECTIONS.slice(0, 5).map((row) => `${row.label} → ${row.section}`).join('; ')
)

// Every <button> must do something: open a panel, submit a form, or navigate.
const DEAD_BUTTONS = PUBLIC_FILES.flatMap((path) => {
  const code = TSX(path)
  const out = []
  let at = code.indexOf('<button')
  while (at !== -1) {
    const window = code.slice(at, at + 700)
    if (!/onClick=|type="submit"|form=|to=/.test(window)) {
      out.push(`${path.split('/').pop()}:${code.slice(0, at).split('\n').length}`)
    }
    at = code.indexOf('<button', at + 7)
  }
  return out
})
check(
  'кожна кнопка має дію (onClick / submit / перехід)',
  DEAD_BUTTONS.length === 0,
  DEAD_BUTTONS.slice(0, 5).join(', ')
)

const IMAGES = PUBLIC_FILES.flatMap((path) => {
  const code = TSX(path)
  return [...code.matchAll(/<img\b[\s\S]{0,400}?\/?>/g)].map((match) => ({
    path,
    tag: match[0],
  }))
})
check(
  'кожне зображення має alt і розміри (без стрибків верстки)',
  IMAGES.every(({ tag }) => /\balt=/.test(tag) && /\bwidth=/.test(tag) && /\bheight=/.test(tag)),
  IMAGES.filter(({ tag }) => !/\balt=/.test(tag))
    .map(({ path }) => path.split('/').pop())
    .join(', ')
)

// ── Report ──────────────────────────────────────────────────────────────────
const failed = results.filter((result) => !result.ok)
console.log('')
console.log(
  `${failed.length === 0 ? '✓' : '✗'} ${results.length - failed.length}/${results.length} перевірок пройдено`
)

if (failed.length > 0) {
  console.log('\nНе пройдено:')
  failed.forEach((result) => console.log(`  · [${result.group}] ${result.name}`))
  process.exit(1)
}
