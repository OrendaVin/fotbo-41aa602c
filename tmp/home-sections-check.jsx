// Renders task-6 sections on the server against the REAL feed payload, so a
// broken prop, a missing tier or an empty ad place is caught here instead of on
// the client's phone. Run through esbuild (see the command in the notes):
// nothing here ships — tmp/ is not part of the bundle.
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { SiteTextsProvider } from '../src/store/siteTexts.jsx'
import Providers from '../src/app/providers.jsx'
import NewListings from '../src/features/home/NewListings.jsx'
import PromotedRow from '../src/features/home/PromotedRow.jsx'
import AdSlot from '../src/features/home/AdSlot.jsx'
import CatalogShowcase from '../src/features/home/CatalogShowcase.jsx'
import { buildHomeFeed } from '../src/lib/homeFeed.js'
import { readFileSync } from 'fs'

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const feed = buildHomeFeed({ db })

// React nags about useLayoutEffect in every router render; the harness only
// wants real failures on screen.
const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}

const wrap = (node) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(Providers, null, node)
    )
  )
  // kept for the one component that does not touch a store
void SiteTextsProvider

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
}

// ── New listings: the fresh strip ───────────────────────────────────────────
console.log('\nНові оголошення')
const fresh = wrap(React.createElement(NewListings, { feed, limit: 4 }))
check('смуга малюється з фіду', fresh.includes('Нові оголошення'))
check('чотири картки', (fresh.match(/<article/g) || []).length === 4, `знайдено ${(fresh.match(/<article/g) || []).length}`)
check('перша картка — найсвіжіше оголошення', fresh.includes(feed.listings.new[0].name))
check('картка має посилання на свою сторінку', fresh.includes(`href="${feed.listings.new[0].href}"`))
check('картка має ціну', /₴/.test(fresh))
check('порожній фід дає чесну панель', wrap(React.createElement(NewListings, { feed: { listings: { new: [] } }, limit: 4 })).includes('Поки що тут порожньо'))

// ── Recommended: VIP + ТОП, only real promotions ───────────────────────────
console.log('\nРекомендовані оголошення')
const promoted = wrap(React.createElement(PromotedRow, { feed }))
check('заголовок блоку', promoted.includes('Рекомендовані оголошення'))
check('ряд VIP є', promoted.includes('VIP-оголошення'))
check('ряд ТОП є', promoted.includes('ТОП-оголошення'))
check(
  'усі картки — з чинним просуванням',
  feed.listings.promoted.vip.every((row) => promoted.includes(row.name)) &&
    feed.listings.promoted.top.every((row) => promoted.includes(row.name))
)
check('нічого не просунуто → блоку немає', wrap(
  React.createElement(PromotedRow, { promoted: { vip: [], top: [] } })
) === '')
const legacy = wrap(React.createElement(PromotedRow, { tier: 'vip', items: feed.listings.promoted.vip }))
check('одиночний ряд (каталог) досі працює', legacy.includes('VIP-оголошення') && !legacy.includes('Рекомендовані'))

// ── The catalog showcase keeps its three storeys ───────────────────────────
console.log('\nКаталог-вітрина (старі сторінки)')
const catalogItems = [...feed.listings.promoted.vip, ...feed.listings.promoted.top, ...feed.listings.new]
const showcase = wrap(
  React.createElement(CatalogShowcase, { items: catalogItems, filters: null, loading: false })
)
check('сторінка каталожної сітки малюється', showcase.includes('Усі товари та оголошення'))
check('VIP-ряд збережено', showcase.includes('VIP-оголошення'))
check(
  'жодна картка не стоїть у двох рядах одразу',
  (showcase.match(/<article/g) || []).length === catalogItems.length,
  `карток ${(showcase.match(/<article/g) || []).length}, оголошень ${catalogItems.length}`
)
const showcaseWithFeed = wrap(
  React.createElement(CatalogShowcase, {
    items: catalogItems,
    filters: null,
    loading: false,
    promoted: feed.listings.promoted,
    limit: 6,
  })
)
check(
  'з готовими рядами картки не дублюються',
  (showcaseWithFeed.match(/<article/g) || []).length === catalogItems.length,
  `карток ${(showcaseWithFeed.match(/<article/g) || []).length}`
)

// ── Paid banner place ──────────────────────────────────────────────────────
console.log('\nРекламне місце')
const day = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)
const liveBanner = {
  title: 'Реклама шин',
  imageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  href: '/catalog?category=cars',
  startsAt: iso(Date.now() - 2 * day),
  endsAt: iso(Date.now() + 5 * day),
  enabled: true,
}
const ad = wrap(React.createElement(AdSlot, { slotKey: 'home_top', banner: liveBanner }))
check('банер у строку показується', ad.includes('/uploads/1794154690737-e4860fd7.jpg'))
check('позначений як реклама', ad.includes('Реклама'))
check('веде на свою сторінку', ad.includes('href="/catalog?category=cars"'))
check(
  'строк минув — банер зникає',
  !wrap(React.createElement(AdSlot, { slotKey: 'home_top', banner: { ...liveBanner, endsAt: iso(Date.now() - day) } })).includes('Реклама')
)
check(
  'вимкнений — зникає',
  !wrap(React.createElement(AdSlot, { slotKey: 'home_top', banner: { ...liveBanner, enabled: false } })).includes('Реклама')
)
check(
  'без картинки — зникає',
  !wrap(React.createElement(AdSlot, { slotKey: 'home_top', banner: { ...liveBanner, imageUrl: '' } })).includes('Реклама')
)
check('порожнє місце не малює рамку', wrap(React.createElement(AdSlot, { slotKey: 'home_mid', banner: null })) === '')

console.log(`\n${failures === 0 ? 'Усі перевірки пройдено' : `${failures} збоїв`}`)
process.exit(failures === 0 ? 0 : 1)
