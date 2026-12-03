// ── ПРАВИЛА ПУБЛІЧНОГО ПОКАЗУ БАНЕРІВ — ПРИЙМАЛЬНА ПЕРЕВІРКА ────────────────
//
//   node scripts/public-banners-resolution-check.mjs
//
// Завдання №2, частина 7.2, крок 1. Маршрут `GET /api/public/banners` (перевіряє
// scripts/public-banners-http-check.mjs) віддає те, що вирішив
// `resolvePublicBanners()` із src/lib/bannerVisibility.js. Тут перевіряються самі
// ПРАВИЛА — без мережі, без React, без запису в базу: тільки db.json (читання) і
// справжній реєстр рекламних місць.
//
//   1. СТАН І СТРОК. Показується лише опублікований банер, у якого вже почався і
//      ще не скінчився строк. Чернетка, «готовий до публікації», пауза, знятий,
//      архів, запланований і прострочений — ні.
//   2. СТОРІНКА Й МІСЦЕ. Банер приходить рівно на ту сторінку, для якої його
//      купили, і рівно в те місце. Місце, якого немає на сторінці, банер не
//      отримує; вимкнене місце не малює нічого.
//   3. ОПЛАТА. Неоплачений, «на перевірці», відхилений і банер із посиланням на
//      неіснуюче замовлення не показуються; оплачене замовлення показує банер.
//      Фінансова перевірка не обходиться.
//   4. ОДНЕ МІСЦЕ — ОДИН БАНЕР. Два одночасні не накладаються: перемагає порядок
//      власника (`sortOrder`), другий лишається в черзі й отримує причину.
//   5. СТОРІНКА, ЯКА ПРИЙШЛА ЛИШЕ АДРЕСОЮ. Сторінку розпізнають за адресою, яку
//      зберіг сам банер (без власного словника типів на сервері), і вужча адреса
//      (з `q=`) належить тій самій сторінці, а «голий» каталог — ні.
//   6. ВІДПОВІДЬ ЧИСТА. У публічній частині банера немає ціни, замовлення й
//      нотатки власника; розмір беруть у самого місця.

import { readFileSync } from 'node:fs'
import {
  resolvePublicBanners,
  pageAddressWithin,
  bannerPaymentVerdict,
  PUBLIC_BANNER_REFUSALS,
} from '../src/lib/bannerVisibility.js'

const db0 = JSON.parse(readFileSync('db.json', 'utf8'))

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

const DAY = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(ms).toISOString()
const NOW = Date.parse('2026-12-01T10:00:00.000Z')

const CATALOG = { pageId: 'catalog-category-boxes', pageType: 'category', path: '/catalog?category=boxes' }
const HOME = { pageId: 'home', pageType: 'home', path: '/' }

const base = {
  title: 'Бокси — тижневий показ',
  pageId: CATALOG.pageId,
  pageType: CATALOG.pageType,
  pagePath: CATALOG.path,
  slotKey: 'catalog',
  imageUrl: '/uploads/1796085657389-3f0a8aff.png',
  imageWidth: 1200,
  imageHeight: 150,
  href: '/catalog?category=boxes',
  price: 900,
  startsAt: iso(NOW - DAY),
  endsAt: iso(NOW + 5 * DAY),
  status: 'published',
  enabled: true,
  sortOrder: 10,
}

const answer = (rows, target = CATALOG, extra = {}) =>
  resolvePublicBanners({ ...db0, ...extra, adBanners: rows }, target, { now: NOW })

const reasonOf = (result, id = '') => {
  const entry = id
    ? result.refused.find((item) => item.bannerId === id)
    : result.refused[0]
  return entry?.reason || ''
}

// ── 1. Стан і строк ────────────────────────────────────────────────────────

console.log('\n1. Стан банера й строк показу')

const live = answer([{ ...base, id: 'live' }])
check('опублікований у своєму вікні показується', live.banners.catalog?.id === 'live')
check('це саме те місце, у яке його купили', live.banners.catalog?.slotKey === 'catalog')

const states = [
  ['чернетка', { status: 'draft', enabled: false }, 'draft'],
  ['готовий до публікації', { status: 'ready', enabled: false }, 'ready'],
  ['пауза', { status: 'paused', enabled: false }, 'paused'],
  ['знятий', { status: 'unpublished', enabled: false }, 'unpublished'],
  ['в архіві', { archivedAt: iso(NOW - DAY), enabled: false }, 'archived'],
  ['строк ще не почався', { startsAt: iso(NOW + DAY) }, 'scheduled'],
  ['строк минув', { endsAt: iso(NOW - DAY) }, 'expired'],
  ['без зображення', { imageUrl: '' }, 'no-image'],
]

states.forEach(([label, patch, reason]) => {
  const result = answer([{ ...base, id: 'x', ...patch }])
  check(`«${label}» не показується`, !result.banners.catalog)
  check(`  причина названа: ${reason}`, reasonOf(result) === reason, reasonOf(result))
  check('  і вона пояснена словами', Boolean(PUBLIC_BANNER_REFUSALS[reason]))
})

// ── 2. Сторінка й місце ────────────────────────────────────────────────────

console.log('\n2. Сторінка й рекламне місце')

const otherPage = answer([{ ...base, id: 'live' }], HOME)
check('на іншій сторінці банера немає', !otherPage.banners.catalog)
check('причина — інша сторінка', reasonOf(otherPage) === 'other-page', reasonOf(otherPage))

const otherSlot = answer([{ ...base, id: 'live', slotKey: 'home_top' }])
check('місце, якого немає на цій сторінці, банер не отримує', !otherSlot.banners.home_top)
check('причина — місце не з цієї сторінки', reasonOf(otherSlot) === 'other-slot-page', reasonOf(otherSlot))

const unknownSlot = answer([{ ...base, id: 'live', slotKey: 'no_such_place' }])
check('вигаданого місця немає в реєстрі', reasonOf(unknownSlot) === 'unknown-slot', reasonOf(unknownSlot))

const closedSlot = resolvePublicBanners(
  {
    ...db0,
    adSlots: (db0.adSlots || []).map((row) => (row.key === 'catalog' ? { ...row, visible: false } : row)),
    adBanners: [{ ...base, id: 'live' }],
  },
  CATALOG,
  { now: NOW }
)
check('вимкнене місце не малює банер', !closedSlot.banners.catalog)
check(
  'і саме місце позначене закритим',
  closedSlot.slots.find((slot) => slot.slotKey === 'catalog')?.emptyReason === 'slot-closed'
)

// ── 3. Оплата ──────────────────────────────────────────────────────────────

console.log('\n3. Оплата: обхід неможливий')

const unpaid = answer([{ ...base, id: 'u', paymentStatus: 'unpaid' }])
check('неоплачений не показується', !unpaid.banners.catalog)
check('причина — оплата', reasonOf(unpaid) === 'payment', reasonOf(unpaid))

const review = answer([{ ...base, id: 'r', paymentStatus: 'review' }])
check('квитанція на перевірці не показується', !review.banners.catalog)

const rejected = answer([{ ...base, id: 'j', paymentStatus: 'rejected' }])
check('відхилена оплата не показується', !rejected.banners.catalog)

const ghost = answer([{ ...base, id: 'g', orderId: 'no-such-order' }])
check('посилання на неіснуюче замовлення не показується', !ghost.banners.catalog)
check(
  'стан оплати названий честно',
  bannerPaymentVerdict({ orderId: 'no-such-order' }, {}).state === 'unknown'
)

const waiting = answer([{ ...base, id: 'w', orderId: 'order-1' }], CATALOG, {
  bannerOrders: [{ id: 'order-1', status: 'pending_payment', termDays: 5 }],
})
check('замовлення без підтвердженої оплати не показує банер', !waiting.banners.catalog)

const paid = answer([{ ...base, id: 'p', orderId: 'order-2' }], CATALOG, {
  bannerOrders: [
    {
      id: 'order-2',
      orderNumber: 'TBN-990001',
      status: 'paid',
      paidAt: iso(NOW - DAY),
      startsAt: iso(NOW - DAY),
      endsAt: iso(NOW + 3 * DAY),
    },
  ],
})
check('оплачене замовлення показує банер', paid.banners.catalog?.id === 'p')
check('банер без жодного сліду оплати не вважається оплаченим',
  bannerPaymentVerdict({ id: 'x' }, {}).state === 'no-record' &&
    bannerPaymentVerdict({ id: 'x' }, {}).blocked === false)

// ── 4. Одне місце — один банер ─────────────────────────────────────────────

console.log('\n4. Одне місце — один банер (без накладання)')

const two = answer([
  { ...base, id: 'a', title: 'Перший', sortOrder: 5 },
  { ...base, id: 'b', title: 'Другий', sortOrder: 9 },
])
check('у місці рівно один банер', Object.keys(two.banners).length === 1)
check('перемагає порядок власника (менший sortOrder)', two.banners.catalog?.id === 'a', two.banners.catalog?.id)
check('другий лишається в черзі з причиною', two.refused.some((entry) => entry.reason === 'queued'))
check('лічильники це показують', two.counts.filled === 1 && two.counts.refused === 1)

// ── 5. Сторінка, названа лише адресою ──────────────────────────────────────

console.log('\n5. Сторінка, що прийшла лише адресою')

check(
  'вужча адреса належить сторінці банка',
  pageAddressWithin('/catalog?category=boxes', '/catalog?category=boxes&q=кросівки')
)
check('голий каталог — інша сторінка', !pageAddressWithin('/catalog', '/catalog?category=boxes'))
check('інший розділ — інша сторінка', !pageAddressWithin('/catalog?category=boxes', '/catalog?category=shoes'))

const byPath = answer([{ ...base, id: 'live' }], { path: '/catalog?category=boxes&q=кросівки' })
check('сторінку розпізнано за адресою банера', byPath.banners.catalog?.id === 'live')
const byPlainPath = answer([{ ...base, id: 'live' }], { path: '/catalog' })
check('на голому каталозі цього банера немає', !byPlainPath.banners.catalog)

// ── 6. Відповідь чиста ─────────────────────────────────────────────────────

console.log('\n6. Що саме отримує сторона візиту')

const shaped = answer([{ ...base, id: 'live', note: 'внутрішня нотатка', orderId: '' }])
const shown = shaped.banners.catalog
check('є картинка, посилання й підпис', Boolean(shown.imageUrl && shown.href && shown.alt))
check('розмір узятий у місця', shown.width === 1240 && shown.height === 155, `${shown?.width}×${shown?.height}`)
check('пікселі макета збережені окремо', shown.imageWidth === 1200 && shown.imageHeight === 150)
check('немає ціни, замовлення й нотатки', !('price' in shown) && !('note' in shown) && !('orderId' in shown))
check('місця сторінки перелічені з їхніми розмірами', shaped.slots.every((slot) => slot.size.width > 0))
check('лічильники зібрані', shaped.counts.slots === shaped.slots.length)

console.log(failures ? `\nПРОВАЛЕНО: ${failures}` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
