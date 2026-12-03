// Self-check for src/lib/myAds.js — the derivation of «Моя реклама» from rows
// the site already has. Read-only: it builds its scenarios in memory.
import { readFileSync } from 'fs'
import {
  countMyAds,
  deriveMyAds,
  filterMyAds,
  MY_AD_FILTERS,
  myAdLifecycle,
} from '../src/lib/myAds.js'

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const COLLECTIONS = ['boxes', 'pallets', 'electronics', 'clothing', 'shoes', 'furniture', 'cars', 'realestate', 'services', 'kids', 'other']

let failures = 0
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
  if (!ok) failures += 1
}

// ── 1. The seed account ─────────────────────────────────────────────────────
const seedUser = '0e5da029-8b8c-473f-b47d-570a6c330e1c'
const seed = deriveMyAds(db, seedUser, { collections: COLLECTIONS })
console.log('\nSeed account:', seed.orders.length, 'orders', seed.counts)
for (const order of seed.orders) {
  console.log(
    `   ${order.orderNumber.padEnd(14)} ${order.serviceShort.padEnd(11)} ` +
      `${order.paymentLabel.padEnd(15)} ${order.placementLabel.padEnd(15)} ` +
      `${order.totalAmountLabel.padStart(9)}  ${order.listingName || '—'}`,
  )
}
check('seed account has orders', seed.orders.length > 0)
check('every order has a number', seed.orders.every((order) => order.orderNumber))
check('every order has a bucket', seed.orders.every((order) => order.lifecycle))
check('order ids are unique', new Set(seed.orders.map((o) => o.id)).size === seed.orders.length)
check('a guest id gets an empty feed', deriveMyAds(db, '', { collections: COLLECTIONS }).orders.length === 0)
check('another account does not see these', deriveMyAds(db, 'nobody', { collections: COLLECTIONS }).orders.length === 0)
check(
  'package slots are not charged twice (0 ₴, «включено в пакет»)',
  seed.orders.filter((o) => o.includedInPlan).every((o) => o.totalAmount === 0 && o.planLabel),
)

// ── 2. Derived states follow the clock, not a stored flag ───────────────────
const now = Date.parse('2026-11-28T12:00:00.000Z')
const windowOrder = (startsAt, endsAt) =>
  myAdLifecycle({ paymentStatus: 'paid', placementStatus: /* derived below */ 'active', startsAt, endsAt })
check('a paid order in its window is active', windowOrder('2026-11-01T00:00:00Z', '2026-12-01T00:00:00Z') === 'active')
check(
  'an unpaid order never becomes active',
  myAdLifecycle({ paymentStatus: 'unpaid', placementStatus: 'none' }) === 'pending',
)
check(
  'a refused payment is cancelled',
  myAdLifecycle({ paymentStatus: 'rejected', placementStatus: 'none' }) === 'cancelled',
)
check(
  'a paid order whose window closed is completed',
  myAdLifecycle({ paymentStatus: 'paid', placementStatus: 'expired' }) === 'completed',
)
check(
  'a paid but not yet started order counts as active work',
  myAdLifecycle({ paymentStatus: 'paid', placementStatus: 'scheduled' }) === 'active',
)

// ── 3. A scenario db: one of every source, plus every duplicate trap ────────
const USER = 'user-1'
const DAY = 24 * 60 * 60 * 1000
const iso = (offsetDays) => new Date(now + offsetDays * DAY).toISOString()

const scenario = {
  // Тов-баннер: one running, one waiting for money, one finished.
  bannerOrders: [
    {
      id: 'bo-1',
      orderNumber: 'TBN-100001',
      userId: USER,
      customerName: 'ФОП Коваль',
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
      customerName: 'ТОВ Ромашка',
      termDays: 1,
      basePrice: 200,
      discountAmount: 0,
      totalPrice: 200,
      status: 'pending_payment',
      createdAt: iso(0),
    },
    {
      id: 'bo-3',
      orderNumber: 'TBN-100003',
      userId: USER,
      customerName: 'ФОП Минулий',
      termDays: 2,
      basePrice: 400,
      discountAmount: 0,
      totalPrice: 400,
      status: 'paid',
      paidAt: iso(-10),
      startsAt: iso(-10),
      endsAt: iso(-8),
      createdAt: iso(-11),
    },
  ],
  // VIP bought from the balance (no request), and ТОП confirmed by card (with a
  // request that must NOT become a second row).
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
      status: 'expired',
      paymentRequestId: 'req-2',
      startAt: iso(-30),
      endAt: iso(-16),
      createdAt: iso(-30),
    },
    // came from a package slot — the allocation below must be skipped
    {
      id: 'pr-3',
      userId: USER,
      listingId: 'lst-3',
      listingName: 'Диван',
      tier: 'top',
      days: 7,
      price: 0,
      source: 'subscription',
      allocationId: 'al-1',
      paymentStatus: 'paid',
      status: 'active',
      startAt: iso(-1),
      endAt: iso(6),
      createdAt: iso(-1),
    },
    // came from the older dialog — the purchase below must be dropped
    {
      id: 'pr-4',
      userId: USER,
      listingId: 'lst-4',
      listingName: 'Кросівки',
      placement: 'category',
      days: 7,
      price: 59,
      paymentStatus: 'paid',
      status: 'active',
      startAt: iso(-2),
      endAt: iso(5),
      createdAt: iso(-2),
    },
  ],
  paymentRequests: [
    // confirmed request behind pr-2 — one order, not two
    { id: 'req-2', userId: USER, kind: 'promotion', status: 'confirmed', amount: 149, reference: 'BA-AAAAAA', createdAt: iso(-30) },
    // an unpaid VIP: an order on its own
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
      // a slip path can only be a file on the site — anything else is dropped
      receiptUrl: 'javascript:alert(1)',
    },
    // a receipt sent, waiting for the owner
    {
      id: 'req-4',
      userId: USER,
      kind: 'promotion',
      status: 'claimed',
      amount: 79,
      reference: 'BA-CCCCCC',
      tier: 'top',
      days: 3,
      refId: 'lst-6',
      productTitle: 'Палета Amazon',
      createdAt: iso(-1),
      receiptUrl: '/uploads/receipt-1.jpg',
    },
    // a banner invoice for the campaign below
    {
      id: 'req-5',
      userId: USER,
      kind: 'banner',
      status: 'confirmed',
      amount: 900,
      reference: 'BA-DDDDDD',
      refId: 'camp-1',
      serviceLabel: 'Головний банер',
      durationDays: 7,
      createdAt: iso(-20),
    },
    // somebody else's order — must never appear
    { id: 'req-x', userId: 'user-2', kind: 'promotion', status: 'pending', amount: 149, reference: 'BA-ZZZZZZ', createdAt: iso(-1) },
  ],
  bannerRequests: [
    {
      id: 'camp-1',
      userId: USER,
      bannerType: 'Головний банер',
      campaignTitle: 'Розпродаж складу',
      durationDays: 7,
      price: 900,
      imageUrl: '/uploads/banner.jpg',
      linkUrl: '/catalog',
      status: 'pending',
      createdAt: iso(-20),
    },
  ],
  promotionAllocations: [
    { id: 'al-1', userId: USER, kind: 'top', listingId: 'lst-3', listingName: 'Диван', status: 'spent', orderId: 'to-1', startsAt: iso(-1), expiresAt: iso(6), createdAt: iso(-1) },
    { id: 'al-2', userId: USER, kind: 'vip', listingId: 'lst-7', listingName: 'Телевізор', status: 'spent', orderId: 'to-1', startsAt: iso(-4), expiresAt: iso(3), createdAt: iso(-4) },
    { id: 'al-3', userId: USER, kind: 'vip', listingId: 'lst-8', listingName: 'Непотріб', status: 'available', createdAt: iso(-4) },
  ],
  tariffOrders: [
    { id: 'to-1', userId: USER, number: 'MKT-100001', planName: 'BUSINESS', status: 'paid', createdAt: iso(-4) },
  ],
  tariffPurchases: [
    // the purchase that produced pr-4 — must be dropped
    {
      id: 'tp-1',
      userId: USER,
      kind: 'service',
      serviceId: 'category',
      placement: 'category',
      listingId: 'lst-4',
      listingName: 'Кросівки',
      amount: 59,
      days: 7,
      status: 'paid',
      paidAt: iso(-2),
      createdAt: iso(-2),
      reference: 'TARIF-AAAA11',
    },
    // still waiting for its transfer — an order on its own
    {
      id: 'tp-2',
      userId: USER,
      kind: 'service',
      serviceId: 'vip',
      placement: 'vip',
      listingId: 'lst-9',
      listingName: 'Монітор',
      amount: 149,
      days: 7,
      status: 'pending',
      paymentRequestId: 'req-6',
      createdAt: iso(0),
      reference: 'TARIF-BBBB22',
    },
  ],
  electronics: [
    { id: 'lst-1', name: 'iPhone 15 Pro', images: ['/uploads/iphone.jpg'] },
    { id: 'lst-2', name: 'Ноутбук ASUS', images: ['/uploads/asus.jpg'] },
    { id: 'lst-3', name: 'Диван', images: ['/uploads/sofa.jpg'] },
    { id: 'lst-4', name: 'Кросівки', images: ['/uploads/shoes.jpg'] },
  ],
}
scenario.paymentRequests.push({
  id: 'req-6',
  userId: USER,
  kind: 'tariff',
  status: 'pending',
  amount: 149,
  reference: 'BA-EEEEEE',
  refId: 'tp-2',
  createdAt: iso(0),
})

const feed = deriveMyAds(scenario, USER, { now, collections: COLLECTIONS })
console.log('\nScenario feed:', feed.orders.length, 'orders')
for (const order of feed.orders) {
  console.log(
    `   ${order.orderNumber.padEnd(14)} ${order.serviceShort.padEnd(11)} ` +
      `${order.paymentLabel.padEnd(15)} ${order.placementLabel.padEnd(15)} ` +
      `${order.totalAmountLabel.padStart(9)}  ${order.lifecycle.padEnd(10)} ${order.listingName || order.orderNumber}`,
  )
}
console.log('   counts:', feed.counts, 'spent:', feed.spent)

const byId = (id) => feed.orders.find((order) => order.id === id)
check('order ids are unique', new Set(feed.orders.map((o) => o.id)).size === feed.orders.length)
check('the running тов-баннер is active', byId('banner-order:bo-1')?.lifecycle === 'active')
check('the unpaid тов-баннер waits for money', byId('banner-order:bo-2')?.paymentStatus === 'unpaid')
check('the finished тов-баннер is completed', byId('banner-order:bo-3')?.lifecycle === 'completed')
check(
  'the confirmed request behind a promotion is NOT a second row',
  !feed.orders.some((o) => o.id === 'payment-request:req-2'),
)
check(
  'the package slot already spoken for by a promotion is NOT a second row',
  !feed.orders.some((o) => o.id === 'plan-allocation:al-1'),
)
check(
  'the package slot without a promotion row IS an order',
  Boolean(byId('plan-allocation:al-2')) && byId('plan-allocation:al-2').includedInPlan,
)
check(
  'an untouched slot is not an order',
  !feed.orders.some((o) => o.id === 'plan-allocation:al-3'),
)
check(
  'the paid legacy purchase behind pr-4 is NOT a second row',
  !feed.orders.some((o) => o.id === 'service-purchase:tp-1'),
)
check(
  'the legacy purchase still waiting for money IS an order',
  byId('service-purchase:tp-2')?.paymentStatus === 'unpaid',
)
check(
  'another account’s request never appears',
  !feed.orders.some((o) => o.id === 'payment-request:req-x'),
)
check(
  'the banner campaign and its invoice are ONE order',
  feed.orders.filter((o) => o.serviceType === 'site_banner').length === 1,
)
check(
  'a card-paid promotion is paid (not «очікує оплати»)',
  byId('promotion:pr-2')?.paymentStatus === 'paid',
)
check(
  'the placement picture comes from the listing',
  byId('promotion:pr-1')?.listingImage === '/uploads/iphone.jpg',
)
check(
  'an unpaid order carries the pay path',
  byId('payment-request:req-3')?.payPath === '/account/payments',
)
check(
  'a paid order carries no pay path (no second invoice)',
  byId('promotion:pr-1')?.payPath === '',
)
check(
  'the discount is printed as a saving',
  byId('promotion:pr-1')?.discountLabel === '−30 ₴',
)
check(
  'a target link without a scheme becomes a safe absolute one',
  byId('banner-order:bo-1')?.targetUrl === 'market.com.ua' ||
    byId('banner-order:bo-1')?.targetUrl === 'https://market.com.ua',
)
check('the feed is newest first', feed.orders.every((o, i) => i === 0 || (o.createdAt <= feed.orders[i - 1].createdAt)))
check('counts add up', feed.counts.all === feed.orders.length)
check(
  'buckets add up',
  MY_AD_FILTERS.slice(1).reduce((sum, f) => sum + feed.counts[f.id], 0) === feed.counts.all,
)
check(
  'filtering returns only the bucket',
  filterMyAds(feed.orders, 'pending').every((o) => o.lifecycle === 'pending'),
)
check(
  'a slip the buyer attached is linked',
  byId('payment-request:req-4')?.receiptUrl === '/uploads/receipt-1.jpg',
)
check(
  'a slip path that is not a file on the site is dropped',
  byId('payment-request:req-3')?.receiptUrl === '' &&
    byId('payment-request:req-3')?.hasReceipt === false,
)

// ── 4. The empty case: no advertising at all ────────────────────────────────
const emptyFeed = deriveMyAds({ ...scenario, bannerOrders: [], promotions: [], paymentRequests: [], bannerRequests: [], promotionAllocations: [], tariffPurchases: [] }, USER, { now, collections: COLLECTIONS })
check('an account with no adverts gets an empty list', emptyFeed.orders.length === 0 && emptyFeed.counts.all === 0 && emptyFeed.spent === 0)

console.log(failures ? `\n✗ ${failures} check(s) failed` : '\n✓ all checks passed')
process.exit(failures ? 1 : 0)
