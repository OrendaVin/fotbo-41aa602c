// Temporary check for the «Моя реклама» account subsection: does the panel
// render every state of an advertising order without blowing up, and does it
// print what the feed says (number, prices, discount, dates, pay CTA)?
//
//   node tmp/ads-panel-render-check.mjs
//
// It bundles the panel with esbuild and renders it with react-dom/server — no
// browser, no server, no db.json write.
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { build } from 'esbuild'
import { deriveMyAds } from '../src/lib/myAds.js'

const USER = 'user-1'
const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-11-28T12:00:00.000Z')
const iso = (offset) => new Date(NOW + offset * DAY).toISOString()

const db = {
  bannerOrders: [
    {
      id: 'bo-1',
      orderNumber: 'TBN-100001',
      userId: USER,
      termDays: 5,
      basePrice: 750,
      discountAmount: 75,
      totalPrice: 675,
      status: 'paid',
      paidAt: iso(-1),
      startsAt: iso(-1),
      endsAt: iso(4),
      desktopImageUrl: '/uploads/desk.jpg',
      mobileImageUrl: '/uploads/mob.jpg',
      targetUrl: 'market.com.ua',
      createdAt: iso(-2),
    },
    {
      id: 'bo-2',
      orderNumber: 'TBN-100002',
      userId: USER,
      termDays: 1,
      basePrice: 200,
      totalPrice: 200,
      status: 'pending_payment',
      createdAt: iso(0),
    },
  ],
  promotions: [
    {
      id: 'pr-1',
      userId: USER,
      listingId: 'lst-1',
      listingName: 'iPhone 15 Pro',
      tier: 'vip',
      days: 7,
      price: 119,
      basePrice: 149,
      discountAmount: 30,
      paymentStatus: 'paid',
      status: 'active',
      startAt: iso(-2),
      endAt: iso(5),
      createdAt: iso(-2),
    },
    {
      id: 'pr-2',
      userId: USER,
      listingId: 'lst-2',
      listingName: 'Ноутбук ASUS',
      tier: 'top',
      days: 14,
      price: 149,
      paymentStatus: 'paid',
      status: 'active',
      startAt: iso(-30),
      endAt: iso(-16),
      createdAt: iso(-30),
    },
  ],
  paymentRequests: [
    {
      id: 'req-3',
      userId: USER,
      kind: 'promotion',
      status: 'pending',
      amount: 149,
      reference: 'BA-BBBBBB',
      tier: 'vip',
      days: 7,
      refId: 'lst-5',
      productTitle: 'Samsung S23',
      priceSnapshot: { basePrice: 149, discountAmount: 0, finalPrice: 149 },
      createdAt: iso(-1),
    },
  ],
  promotionAllocations: [
    {
      id: 'al-2',
      userId: USER,
      kind: 'vip',
      listingId: 'lst-7',
      listingName: 'Телевізор',
      status: 'spent',
      orderId: 'to-1',
      startsAt: iso(-4),
      expiresAt: iso(3),
      createdAt: iso(-4),
    },
  ],
  tariffOrders: [
    { id: 'to-1', userId: USER, number: 'MKT-100001', planName: 'BUSINESS', status: 'paid', createdAt: iso(-4) },
  ],
  electronics: [
    { id: 'lst-1', name: 'iPhone 15 Pro', images: ['/uploads/iphone.jpg'] },
    { id: 'lst-2', name: 'Ноутбук ASUS', images: ['/uploads/asus.jpg'] },
  ],
}

const COLLECTIONS = ['electronics']
const feed = deriveMyAds(db, USER, { now: NOW, collections: COLLECTIONS })

const entry = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import AccountAdsPanel from './src/features/account/AccountAdsPanel.jsx'
import MyAdOrderDetail from './src/features/account/MyAdOrderDetail.jsx'

const FEED = ${JSON.stringify(feed)}
const EMPTY = { ...FEED, orders: [], counts: { all: 0, active: 0, pending: 0, completed: 0, cancelled: 0 }, spent: 0 }

export const renderPanel = ({ data = FEED, filter = 'all', order = '' } = {}) => {
  const path = order ? \`/account?tab=ads&order=\${encodeURIComponent(order)}\` : '/account?tab=ads'
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: [path] }, React.createElement(AccountAdsPanel, { initialData: data, initialFilter: filter }))
  )
}

export const renderDetail = (index = 0) => renderToStaticMarkup(
  React.createElement(MemoryRouter, null, React.createElement(MyAdOrderDetail, { order: FEED.orders[index], onClose: () => {} }))
)

export const feedOrders = FEED.orders
export const emptyFeed = EMPTY
`

const dir = mkdtempSync(join(tmpdir(), 'ads-panel-'))
const outfile = join(dir, 'bundle.mjs')
await build({
  stdin: { contents: entry, resolveDir: process.cwd(), loader: 'jsx', sourcefile: 'entry.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  logLevel: 'silent',
})

const mod = await import(pathToFileURL(outfile).href)

let failures = 0
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
  if (!ok) failures += 1
}

const all = mod.renderPanel()
console.log('\nFeed:', mod.feedOrders.map((o) => `${o.orderNumber}/${o.lifecycle}`).join(', '))

check('panel renders', all.length > 1000)
check('every order number is printed', mod.feedOrders.every((o) => all.includes(o.orderNumber)))
check('the service names are printed', mod.feedOrders.every((o) => all.includes(o.serviceTitle)))
check('the struck base price is printed for a discounted order', all.includes('line-through'))
check('both states of an order are printed', all.includes('Очікує оплати') && all.includes('Показується'))
check('an unpaid order carries the pay button', all.includes('Сплатити'))
check('the sum of what was paid is printed', all.includes('Сплачено за рекламу'))
check('the filters carry their counters', all.includes('Очікують оплати'))

const active = mod.renderPanel({ filter: 'active' })
check('the active bucket drops the unpaid order', !active.includes('Очікує оплати'))
check('the active bucket keeps the running banner', active.includes('TBN-100001'))

const pending = mod.renderPanel({ filter: 'pending' })
check('the pending bucket keeps only the unpaid orders', !pending.includes('TBN-100001'))
check('the pending bucket shows the card payment', pending.includes('BA-BBBB0') || pending.includes('BA-BBBBBB'))

const completed = mod.renderPanel({ filter: 'completed' })
check('the completed bucket has the expired ТОП', completed.includes('BA-') || completed.includes('TOP-'))
check('a bucket with nothing says so in words', mod.renderPanel({ filter: 'cancelled' }).includes('Скасованих замовлень немає'))

const empty = mod.renderPanel({ data: mod.emptyFeed })
check('an empty feed renders the empty sheet', empty.includes('Замовлень ще немає'))

const detailIds = mod.feedOrders.map((o) => o.id)
for (let index = 0; index < detailIds.length; index += 1) {
  const html = mod.renderDetail(index)
  check(`detail renders: ${mod.feedOrders[index].orderNumber}`, html.length > 500)
}
const bannerIndex = mod.feedOrders.findIndex((o) => o.orderNumber === 'TBN-100001')
const detailBanner = mod.renderDetail(bannerIndex)
check('the banner detail shows both layouts', detailBanner.includes('версія для телефона') || detailBanner.includes('Версія для телефона'))
check('the banner detail shows the target link', detailBanner.includes('market.com.ua'))
check('the detail prints the price breakdown', detailBanner.includes('Звичайна ціна') || detailBanner.includes('До сплати'))

console.log(failures === 0 ? '\n✓ all checks passed' : `\n✗ ${failures} failed`)
process.exit(failures === 0 ? 0 : 1)
