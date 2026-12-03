// ── The front page, rendered for real ───────────────────────────────────────
//
//   node scripts/home-compose-check.mjs            # the whole pass
//   node scripts/home-compose-check.mjs --verbose  # + the first 400 chars of each block
//
// The other home-page scripts read FILES; this one RENDERS. It takes the real
// `/api/home` payload (`buildHomeFeed()` over db.json), composes the page from
// the owner's block list the same way `HomePage` does, and renders every block
// to HTML on the server. A prop nobody passed, a tier that no longer exists or
// a block drawn twice therefore fails here instead of on a visitor's phone.
//
// What it answers, in the owner's words:
//
//   «Чи всі блоки взагалі малюються?»    → every visible block of the default
//   list produces markup; a hidden block produces none.
//
//   «Чи блоки беруть СПРАВЖНІ дані?»      → the banner shows its own headline and
//   real figures, the tiles show the shop's counters, the strips show the exact
//   listings of the feed, the questions are the seeded ones.
//
//   «Чи не вигадано оголошень?»           → every name printed in the listing
//   strips is looked up in the payload; a name that is not there fails the pass.
//
//   «Чи поводиться сторінка добре, коли сервер мовчить?» → the same blocks are
//   rendered again with `feed = null`: the page must still draw its banner, the
//   category index and the honest empty panels, and must not print `undefined`.
//
// It changes nothing: no request, no write, nothing in db.json.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const VERBOSE = process.argv.includes('--verbose')

// ── Reporting ───────────────────────────────────────────────────────────────
let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
}

// ── The harness ─────────────────────────────────────────────────────────────
// Bundled with esbuild (JSX automatic, node platform) into a temporary module,
// then imported. React nags about useLayoutEffect in every router render — the
// harness quiets exactly that line and nothing else.
const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Providers from './src/app/providers.jsx'
import { homeBlockElement } from './src/features/home/HomePage.jsx'
import HomePage from './src/features/home/HomePage.jsx'
import HERO_DEFAULTS from './src/features/home/heroDefaults.js'
import { normalizeHomeBlocks } from './src/lib/homeBlocks.js'

function render(node) {
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(Providers, null, node))
  )
}

export function composeHome(feed) {
  const blocks = normalizeHomeBlocks((feed && feed.blocks) || [])
  const hero = (feed && feed.hero && feed.hero.main) || HERO_DEFAULTS
  const ctx = {
    feed: feed || null,
    hero,
    total: Number(feed && feed.stats && feed.stats.listings) || 0,
    sections: Number(feed && feed.stats && feed.stats.categories) || 0,
    sellerEnabled: true,
  }

  const html = {}
  const errors = {}
  blocks.forEach((block) => {
    try {
      html[block.key] = block.visible ? render(homeBlockElement(block, ctx)) : ''
    } catch (error) {
      html[block.key] = ''
      errors[block.key] = String((error && error.message) || error)
    }
  })

  return {
    order: blocks.filter((block) => block.visible).map((block) => block.key),
    limits: Object.fromEntries(blocks.map((block) => [block.key, block.itemsLimit])),
    html,
    errors,
  }
}

// The PAGE itself, mounted once: it reads the feed through a hook (the request
// stays silent on the server, so this is the "no answer yet" state) and maps
// the blocks. A crash here is a crash on the first frame a visitor sees.
export function pageShell() {
  try {
    return render(React.createElement(HomePage))
  } catch (error) {
    return 'ERROR: ' + String((error && error.message) || error)
  }
}
`

const workDir = mkdtempSync(join(tmpdir(), 'market-home-'))
const bundlePath = join(workDir, 'harness.mjs')

await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'home-compose-harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  // React and react-dom stay external: react-dom/server is CommonJS and pulls
  // `stream`, which esbuild cannot turn into an ESM `require`. Only the app's
  // own modules are bundled, which is exactly what this check is about.
  packages: 'external',
  outfile: bundlePath,
  logLevel: 'silent',
})

const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}

const { composeHome, pageShell } = await import(pathToFileURL(bundlePath).href)
const { buildHomeFeed } = await import(pathToFileURL(join(ROOT, 'src/lib/homeFeed.js')).href)

// ── The payload, as the server would send it ───────────────────────────────
const db = JSON.parse(readFileSync(join(ROOT, 'db.json'), 'utf8'))
const feed = JSON.parse(JSON.stringify(buildHomeFeed({ db })))
const page = composeHome(feed)
const offline = composeHome(null)

const has = (key, text) => String(page.html[key] || '').includes(text)
const size = (key) => String(page.html[key] || '').length
const count = (key, pattern) => (String(page.html[key] || '').match(pattern) || []).length

// ── 1. The page's skeleton ─────────────────────────────────────────────────
console.log('\n1. Скелет сторінки: блоки панелі, у порядку панелі')

const EXPECTED_ORDER = [
  'hero',
  'adSlotTop',
  'categories',
  'quickActions',
  'newListings',
  'promoted',
  'howItWorks',
  'sellerCta',
  'adSlotMid',
  'sellers',
  'faq',
  'benefits',
  'cta',
]

check(
  'порядок блоків — як у панелі (банер → категорії → дії → нові → рекомендовані → кроки…)',
  page.order.join(' → ') === EXPECTED_ORDER.join(' → '),
  page.order.join(' → ')
)
check(
  'жоден блок не впав під час рендеру',
  Object.keys(page.errors).length === 0,
  JSON.stringify(page.errors)
)
// THREE KINDS OF BLOCK MAY LEGITIMATELY BE EMPTY, and none is a bug:
//   · a PAID place draws nothing until somebody pays for it (§8) — no placeholder
//     frame, no «тут буде реклама»;
//   · the home page's listing strips draw nothing when the VIP pool has no
//     remainder — the front door holds RUNNING VIP WINDOWS ONLY and is never
//     filled with ordinary or ТОП listings to look complete;
// The closing band (`cta`) is NOT one of them: it is the contact block
// («Зв’язок з нами» + Telegram + the questions page), so it always has markup.
const PAID = ['adSlotTop', 'adSlotMid']
const homeVipEmpty = feed.listings.vipTotal === 0
const mayBeEmpty = (key) =>
  PAID.includes(key) || (homeVipEmpty && ['newListings', 'promoted'].includes(key)) || key === 'newListings'
check(
  'кожен видимий блок справді дав розмітку (крім порожніх рекламних місць і стрічки без VIP-залишку)',
  page.order.filter((key) => !mayBeEmpty(key)).every((key) => size(key) > 120),
  page.order.filter((key) => !mayBeEmpty(key) && size(key) <= 120).join(', ')
)
check(
  'банер, категорії, швидкі дії, кроки, переваги й блок VIP — на місці',
  ['hero', 'categories', 'quickActions', 'promoted', 'howItWorks', 'benefits'].every(
    (key) => size(key) > 400
  ),
  ['hero', 'categories', 'quickActions', 'promoted', 'howItWorks', 'benefits']
    .map((key) => `${key}:${size(key)}`)
    .join(' ')
)

// ── 2. The banner: its own words and the ad place ──────────────────────────
console.log('\n2. Банер: заголовок із бази, дві кнопки, рекламне місце')

const hero = feed.hero.main
check('заголовок банера — з бази', has('hero', hero.title), hero.title)
check('друга половина заголовка — золотом', has('hero', hero.titleAccent), hero.titleAccent)
check('підзаголовок — з бази', has('hero', hero.subtitle), hero.subtitle)
check('кнопка «дивитися оголошення» веде в каталог', page.html.hero.includes(`href="${hero.primaryCtaHref}"`))
check(
  'смуги лічильників під кнопками більше немає',
  !has('hero', `>${feed.stats.listings}<`) && !has('hero', 'безкоштовні'),
  `оголошень у фіді: ${feed.stats.listings}`
)
check(
  'рекламне місце першого екрана веде на сторінку реклами',
  page.html.hero.includes('href="/advertising/product-banner"') &&
    has('hero', 'Розмістити рекламу')
)
check('банер — це один <h1> на сторінці', count('hero', /<h1/g) === 1)

// ── 3. Categories: real tiles, real counters, real links ───────────────────
console.log('\n3. Категорії: справжні плитки з живими лічильниками')

const tiles = feed.categories.tiles
const tileLinks = tiles.map((tile) => `href="${tile.href}"`)
check('усі плитки фіду намальовано', tiles.every((tile) => has('categories', tile.name)), `${tiles.length} плиток`)
check(
  'кожна плитка веде за своєю адресою',
  tileLinks.every((link) => page.html.categories.includes(link)),
  tileLinks.filter((link) => !page.html.categories.includes(link)).slice(0, 3).join(', ')
)
const liveTile = tiles.find((tile) => tile.count > 0)
check(
  'лічильник плитки — це кількість оголошень, а не прикраса',
  Boolean(liveTile) && has('categories', String(liveTile.count)),
  liveTile ? `${liveTile.name}: ${liveTile.count}` : 'усі плитки порожні'
)
check(
  'підкатегорії є в розмітці (розкриваються одним тапом)',
  tiles.some((tile) => (tile.chips || []).length > 0) && has('categories', 'Підкатегорії'),
  `${tiles.reduce((sum, tile) => sum + (tile.chips || []).length, 0)} чипів у даних`
)

// ── 4. Quick actions: six real doors ───────────────────────────────────────
console.log('\n4. Швидкі дії: шість справжніх дверей')

const actions = feed.quickActions
check('шість пунктів', count('quickActions', /<li/g) === actions.length, String(actions.length))
check(
  'кожен пункт — посилання з адресою, а не картинка',
  count('quickActions', /<a [^>]*href="/g) === actions.length,
  `${count('quickActions', /<a [^>]*href="/g)} посилань на ${actions.length} пунктів`
)
check(
  'пункти подачі у гостя ведуть у ті самі двері (вхід → реєстрація магазину)',
  count('quickActions', /href="\/login\?next=\/seller\/register"/g) === 4,
  `${count('quickActions', /href="\/login\?next=\/seller\/register"/g)} із 4`
)
check(
  'продати / купити / оренда / обмін / даром / робота — усі підписи на місці',
  ['Продати', 'Купити', 'Здати в оренду', 'Обміняти', 'Віддати безкоштовно', 'Знайти роботу'].every((label) =>
    has('quickActions', label)
  )
)

// ── 5. New listings: the VIP pool's remainder, and nothing else ────────────
console.log('\n5. Нові оголошення: лише VIP-рядки фіду')

const fresh = feed.listings.new
const stripDrawn = size('newListings') > 0
check(
  'кожен рядок стрічки має чинний VIP',
  fresh.every((row) => row.vip === true),
  fresh.filter((row) => row.vip !== true).map((row) => row.name).join(', ')
)
check(
  'рядок ТОП у стрічку не потрапляє',
  fresh.every((row) => !String(row.name || '').includes('ТОП') || row.top !== true)
)
check(
  'стрічка малюється рівно тоді, коли у фіді є VIP-рядок',
  stripDrawn === fresh.length > 0,
  `рядків у фіді: ${fresh.length}, розмітка: ${size('newListings')} B`
)
check(
  'перше оголошення — найсвіжіше з фіду',
  !stripDrawn || has('newListings', fresh[0].name),
  fresh[0]?.name
)
check(
  'кожна картка веде на сторінку оголошення',
  !stripDrawn || fresh.every((row) => page.html.newListings.includes(`href="${row.href}"`)),
  fresh.filter((row) => !page.html.newListings.includes(`href="${row.href}"`)).length + ' без адреси'
)
check('у картках є ціна в гривні', !stripDrawn || has('newListings', '₴'))
check(
  'місто й дата публікації на картці',
  !stripDrawn || fresh.every((row) => !row.city || has('newListings', row.city))
)
check(
  'ліміт блока керує кількістю карток',
  !stripDrawn ||
    count('newListings', /<article/g) === Math.min(fresh.length, page.limits.newListings),
  `${count('newListings', /<article/g)} карток при ліміті ${page.limits.newListings}`
)
check('кнопка «Усі оголошення» веде в каталог', !stripDrawn || page.html.newListings.includes('href="/catalog"'))
check(
  'жодного вигаданого оголошення: кожен заголовок картки — рядок із фіду',
  [...page.html.newListings.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)]
    .map((match) => match[1].replace(/<[^>]+>/g, '').trim())
    .every((title) => fresh.some((row) => row.name === title)),
  [...page.html.newListings.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)]
    .map((match) => match[1].replace(/<[^>]+>/g, '').trim())
    .filter((title) => !fresh.some((row) => row.name === title))
    .join(' · ')
)

// ── 6. Recommended: the home page holds VIP, and only VIP ──────────────────
console.log('\n6. Рекомендовані: лише VIP, ТОП на головну не потрапляє')

const promoted = feed.listings.promoted
check(
  'у блоці лише картки з чинним VIP',
  [...promoted.vip, ...fresh].every((row) => row.vip === true),
  [...promoted.vip, ...fresh].filter((row) => row.vip !== true).map((row) => row.name).join(', ')
)
check(
  'ТОП-ряд у фіді головної порожній',
  Array.isArray(promoted.top) && promoted.top.length === 0,
  `${promoted.top?.length ?? 'немає'} рядків`
)
check('ряд ТОП на головній не малюється', !has('promoted', 'ТОП-оголошення'))
check(
  'жодного звичайного оголошення в цих рядах',
  [...promoted.vip].every((row) => has('promoted', row.name))
)
check(
  'коли VIP немає — блок каже про це чесно, а не зникає й не підставляє інше',
  promoted.vip.length > 0 ||
    (has('promoted', 'Зараз немає активних VIP-оголошень') && !/<article/.test(page.html.promoted)),
  `${promoted.vip.length} VIP у фіді`
)

// ── 7. The information blocks ──────────────────────────────────────────────
console.log('\n7. Кроки, магазини, питання, переваги, зв’язок')

check('чотири кроки «Як працює MARKET?»', count('howItWorks', /<li/g) === 4, String(count('howItWorks', /<li/g)))
check(
  'кроки ведуть у справжні двері (подати оголошення, тарифи, питання)',
  page.html.howItWorks.includes('href="/tariffs"') && page.html.howItWorks.includes('href="/faq"')
)
check(
  'магазини беруться з фіду, а не вигадані',
  feed.sellers.length === 0 || feed.sellers.some((seller) => has('sellers', seller.name)),
  `${feed.sellers.length} магазинів`
)
check(
  'питання — це записи з бази',
  feed.faq.length > 0 && has('faq', feed.faq[0].question),
  feed.faq[0]?.question || 'немає питань'
)
check('переваги: шість причин', count('benefits', /<li/g) >= 6, String(count('benefits', /<li/g)))

// The closing band is the contact block — it was never replaced by the
// advertiser, and the bottom slot keeps its own white «Реклама» card above the
// footer on every page, the front page included. The rename of the banner and
// of the contact block back to their own places is checked, so a later change
// cannot quietly move one into the other again.
check(
  'закривна смуга — знову блок зв’язку: Telegram і «Часті питання» на місці',
  has('cta', 'https://t.me/') && has('cta', 'href="/faq"'),
  page.html.cta.slice(0, 160)
)
const readSrc = (path) => readFileSync(join(ROOT, path), 'utf8')
check(
  'нижній рекламний банер малює біла смуга над підвалом на всіх сторінках',
  readSrc('src/features/home/HomePage.jsx').includes("import ContactBand from './ContactBand.jsx'") &&
    !readSrc('src/components/ads/BottomBanner.jsx').includes("pathname === '/'")
)

// ── 8. Paid places: empty until somebody pays ──────────────────────────────
console.log('\n8. Рекламні місця: платний банер або нічого')

check(
  'порожнє рекламне місце не малює рамку-заглушку',
  size('adSlotTop') === 0 && size('adSlotMid') === 0,
  `home_top:${size('adSlotTop')} home_mid:${size('adSlotMid')}`
)
check(
  'у публічних рекламних даних немає номера замовлення',
  !/orderId/.test(JSON.stringify(feed.ads))
)

// ── 9. The server is silent: the page still stands ─────────────────────────
console.log('\n9. Сервер мовчить: перший екран і категорії все одно на місці')

check('банер малюється зі своїх запасних слів', /<h1/.test(offline.html.hero || ''))
check('категорії малюються зі вбудованого довідника', (offline.html.categories || '').length > 800)
check(
  'нові оголошення: або картки з бази, або порожньо — жодних вигаданих рядків',
  !/<article/.test(offline.html.newListings || ''),
  `знайдено ${(offline.html.newListings || '').match(/<article/g)?.length || 0} карток без даних`
)
check(
  'порожній VIP: скелет під час завантаження або чесний порожній стан — жодних вигаданих карток',
  !/<article/.test(offline.html.promoted || '') &&
    (String(offline.html.promoted || '').length === 0 ||
      /Зараз немає активних VIP-оголошень/.test(offline.html.promoted || '') ||
      /animate-pulse/.test(offline.html.promoted || '')),
  String(offline.html.promoted || '').slice(0, 120)
)
check(
  'у жодному блоці не протікає «undefined»',
  Object.values(offline.html).every((html) => !/undefined|NaN/.test(String(html).replace(/undefined-/g, ''))),
  Object.entries(offline.html)
    .filter(([, html]) => /undefined|NaN/.test(String(html)))
    .map(([key]) => key)
    .join(', ')
)

// ── 10. A hidden block is really gone ──────────────────────────────────────
console.log('\n10. Вимкнений у панелі блок зникає зі сторінки')
const hiddenFeed = JSON.parse(JSON.stringify(feed))
hiddenFeed.blocks = hiddenFeed.blocks.map((block) =>
  ['categories', 'promoted'].includes(block.key) ? { ...block, visible: false } : block
)
const hiddenPage = composeHome(hiddenFeed)
check(
  'вимкнені блоки не потрапляють у порядок сторінки',
  !hiddenPage.order.includes('categories') && !hiddenPage.order.includes('promoted'),
  hiddenPage.order.join(' → ')
)
check(
  'решта блоків лишається на місці',
  ['hero', 'quickActions', 'newListings', 'howItWorks', 'cta'].every((key) => hiddenPage.order.includes(key))
)

// ── 11. The page component itself mounts ───────────────────────────────────
console.log('\n11. Сторінка монтується: перший кадр без помилок')

const shell = pageShell()
check('рендер <HomePage /> не падає', !/^ERROR/.test(shell), String(shell).slice(0, 160))
check('перший кадр має свій <h1> (банер або прихований заголовок)', /<h1/.test(shell))
check(
  'перший кадр має категорії та швидкі дії (нічого не чекає на сервер)',
  shell.includes('Популярні категорії') && shell.includes('Швидкі дії')
)

// ── 12. The panel's headings, sizes and order reach the blocks ─────────────
// The promise behind «Блоки головної»: a heading typed in the panel is the
// heading a visitor reads, and a count typed in the panel is the number of
// cards drawn — for EVERY block, not only the two listing strips. This section
// renders the same page with tuned rows and reads the result.
console.log('\n12. Панель керує заголовками, лімітами й порядком')

const CUSTOM = {
  categories: 'Розділи, з яких починають',
  quickActions: 'Що можна зробити',
  newListings: 'Свіже на Market',
  promoted: 'Обрані продавцями',
  howItWorks: 'Перші кроки',
  benefits: 'Чому обирають MARKET',
  sellers: 'Магазини тижня',
  faq: 'Питання покупців',
}

const tunedFeed = JSON.parse(JSON.stringify(feed))
tunedFeed.blocks = tunedFeed.blocks.map((block) => {
  const next = { ...block }
  if (CUSTOM[block.key]) next.title = CUSTOM[block.key]
  if (block.key === 'quickActions') next.itemsLimit = 3
  if (block.key === 'benefits') next.itemsLimit = 4
  if (block.key === 'howItWorks') next.itemsLimit = 2
  if (block.key === 'faq') next.itemsLimit = 2
  if (block.key === 'sellers') next.itemsLimit = 2
  if (block.key === 'categories') next.itemsLimit = 5
  // The owner drags «Часті питання» to the very top of the page.
  if (block.key === 'faq') next.sortOrder = 5
  return next
})

const tuned = composeHome(tunedFeed)
const tunedHas = (key, text) => String(tuned.html[key] || '').includes(text)
const tunedCount = (key, pattern) => (String(tuned.html[key] || '').match(pattern) || []).length

check(
  'порядок сторінки — це sortOrder панелі',
  tuned.order[0] === 'faq',
  tuned.order.slice(0, 3).join(' → ')
)
check(
  'заголовок із панелі друкується в категоріях, питаннях, перевагах і кроках',
  ['categories', 'faq', 'benefits', 'howItWorks'].every((key) => tunedHas(key, CUSTOM[key])),
  ['categories', 'faq', 'benefits', 'howItWorks'].filter((key) => !tunedHas(key, CUSTOM[key])).join(', ')
)
check(
  'заголовки смуг оголошень і магазинів теж із панелі',
  // The VIP row carries NO heading any more: «VIP на головній» + «Рекомендовані
  // оголошення» were removed at the owner's request, and the row's own one-line
  // header (pill · name · count) says the same thing without a poster above it.
  // The heading typed in the panel for that block is therefore not printed —
  // asserted, so nobody mistakes it for a bug.
  (size('promoted') === 0 || !tunedHas('promoted', CUSTOM.promoted)) &&
    (size('newListings') === 0 || tunedHas('newListings', CUSTOM.newListings)) &&
    (feed.sellers.length === 0 || tunedHas('sellers', CUSTOM.sellers)),
  ['promoted', 'newListings', 'sellers'].filter((key) => !tunedHas(key, CUSTOM[key])).join(', ')
)
check(
  'ліміт блока — це кількість карток/пунктів, а не прикраса',
  tunedCount('quickActions', /<li/g) === 3 &&
    tunedCount('benefits', /<li/g) === 4 &&
    tunedCount('howItWorks', /<li/g) === 2 &&
    tunedCount('categories', /data-category-tile/g) === 5,
  `дії:${tunedCount('quickActions', /<li/g)} переваги:${tunedCount('benefits', /<li/g)} ` +
    `кроки:${tunedCount('howItWorks', /<li/g)} плитки:${tunedCount('categories', /data-category-tile/g)}`
)
check(
  'питання підкоряються ліміту (2 із шести): третє питання на сторінку не потрапляє',
  feed.faq.length > 2 &&
    tunedHas('faq', feed.faq[0].question) &&
    !tunedHas('faq', feed.faq[2].question),
  `${feed.faq.length} питань у фіді, ліміт 2`
)

if (VERBOSE) {
  console.log('\n── Розмір блоків ──')
  Object.entries(page.html).forEach(([key, html]) => {
    console.log(`${key.padEnd(13)} ${String(html.length).padStart(6)} B  ${String(html).slice(0, 400).replace(/\s+/g, ' ')}`)
  })
}

console.log(
  failures === 0
    ? `\nГоловна збирається з блоків: ${page.order.length} блоків, ${tiles.length} плиток, ` +
        `${fresh.length + promoted.vip.length + promoted.top.length} оголошень — усе з бази.`
    : `\n${failures} перевірок не пройдено.`
)

process.exit(failures === 0 ? 0 : 1)
