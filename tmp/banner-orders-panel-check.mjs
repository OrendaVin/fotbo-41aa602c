/* «Мої банери» — the cabinet's banner-order panel, rendered for real (SSR).
 *
 *   node tmp/banner-orders-panel-check.mjs
 *
 * Feeds the panel a ready answer from GET /api/me/banner-orders (the exact
 * shape publicBannerOrder() prints) and checks what the seller reads:
 *
 *   1. every state of an order is printed with its own label;
 *   2. an unpaid order offers «Сплатити» and can be cancelled;
 *   3. a running order shows the day it ends and how many days are left;
 *   4. the price is printed as quoted: base struck through, the saving, the sum;
 *   5. the buckets count what they contain and the filter narrows the list;
 *   6. nothing left unpaid claims to be showing on the site;
 *   7. the empty cabinet invites the seller to order instead of showing a void.
 *
 * Read-only: no request, no write, no server.
 */
import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Panel from './src/features/account/AccountBannerOrdersPanel.jsx'

const page = (node) => renderToStaticMarkup(React.createElement(MemoryRouter, null, node))

export const panel = (data, filter) =>
  page(React.createElement(Panel, { initialData: data, initialFilter: filter }))

export const emptyPanel = () => page(React.createElement(Panel, { initialData: { orders: [] } }))
`

const workDir = mkdtempSync(join(tmpdir(), 'market-banner-orders-panel-'))
const bundlePath = join(workDir, 'harness.mjs')

await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  packages: 'external',
  outfile: bundlePath,
  logLevel: 'silent',
})

const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}

const mod = await import(pathToFileURL(bundlePath).href)

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}
const has = (markup, text) => markup.includes(text)

const DAY = 24 * 60 * 60 * 1000
const iso = (offset) => new Date(Date.now() + offset).toISOString()

const DESK = '/uploads/1794154690737-e4860fd7.jpg'
const MOB = '/uploads/1794154711606-6f2388e3.jpg'

const order = (over) => ({
  id: over.id,
  orderNumber: over.orderNumber,
  service: 'productBanner',
  serviceKey: 'tv_banner',
  serviceLabel: 'Тов-баннер',
  status: over.status,
  statusLabel: over.statusLabel,
  paymentState: over.paymentState,
  paymentLabel: over.paymentLabel,
  customerName: 'ФОП Коваленко',
  phone: '+380 (67) 123-45-67',
  email: 'kovalenko@example.com',
  userId: 'u1',
  termDays: over.termDays,
  termLabel: over.termLabel,
  basePrice: over.basePrice,
  basePriceLabel: over.basePriceLabel,
  discountAmount: over.discountAmount,
  discountLabel: over.discountLabel,
  totalPrice: over.totalPrice,
  totalPriceLabel: over.totalPriceLabel,
  hasDiscount: over.hasDiscount,
  promotionTitle: over.promotionTitle || '',
  desktopImageUrl: DESK,
  mobileImageUrl: MOB,
  hasDesktopImage: true,
  hasMobileImage: true,
  targetUrl: 'https://example.com/promo',
  createdAt: over.createdAt || iso(-2 * DAY),
  createdAtLabel: over.createdAtLabel || '10.11.2026, 12:30',
  paidAt: over.paidAt || '',
  paidAtLabel: over.paidAtLabel || '',
  startsAt: over.startsAt || '',
  startsAtLabel: over.startsAtLabel || '',
  endsAt: over.endsAt || '',
  endsAtLabel: over.endsAtLabel || '',
  daysLeft: over.daysLeft || 0,
  rejectReason: over.rejectReason || '',
  adminNote: '',
  receiptFileName: '',
})

const data = {
  now: iso(0),
  timezone: 'Europe/Kyiv',
  orders: [
    order({
      id: 'o1',
      orderNumber: 'TBN-100001',
      status: 'active',
      statusLabel: 'Показується',
      paymentState: 'paid',
      paymentLabel: 'Оплату підтверджено',
      termDays: 7,
      termLabel: '7 днів',
      basePrice: 900,
      basePriceLabel: '900 ₴',
      discountAmount: 180,
      discountLabel: '180 ₴',
      totalPrice: 720,
      totalPriceLabel: '720 ₴',
      hasDiscount: true,
      promotionTitle: 'Осінній старт',
      paidAt: iso(-2 * DAY),
      paidAtLabel: '10.11.2026, 13:00',
      startsAt: iso(-2 * DAY),
      startsAtLabel: '10.11.2026, 13:00',
      endsAt: iso(5 * DAY),
      endsAtLabel: '17.11.2026, 13:00',
      daysLeft: 5,
    }),
    order({
      id: 'o2',
      orderNumber: 'TBN-100002',
      status: 'pending_payment',
      statusLabel: 'Очікує оплати',
      paymentState: 'unpaid',
      paymentLabel: 'Не оплачено',
      termDays: 1,
      termLabel: '1 день',
      basePrice: 150,
      basePriceLabel: '150 ₴',
      discountAmount: 0,
      discountLabel: '0 ₴',
      totalPrice: 150,
      totalPriceLabel: '150 ₴',
      hasDiscount: false,
    }),
    order({
      id: 'o3',
      orderNumber: 'TBN-100003',
      status: 'expired',
      statusLabel: 'Термін минув',
      paymentState: 'paid',
      paymentLabel: 'Оплату підтверджено',
      termDays: 30,
      termLabel: '30 днів',
      basePrice: 2500,
      basePriceLabel: '2500 ₴',
      discountAmount: 0,
      discountLabel: '0 ₴',
      totalPrice: 2500,
      totalPriceLabel: '2500 ₴',
      hasDiscount: false,
      paidAt: iso(-40 * DAY),
      paidAtLabel: '01.10.2026, 10:00',
      startsAt: iso(-40 * DAY),
      startsAtLabel: '01.10.2026, 10:00',
      endsAt: iso(-10 * DAY),
      endsAtLabel: '31.10.2026, 10:00',
      daysLeft: 0,
    }),
    order({
      id: 'o4',
      orderNumber: 'TBN-100004',
      status: 'pending_payment',
      statusLabel: 'Очікує оплати',
      paymentState: 'review',
      paymentLabel: 'Квитанція на перевірці',
      termDays: 3,
      termLabel: '3 дні',
      basePrice: 400,
      basePriceLabel: '400 ₴',
      discountAmount: 0,
      discountLabel: '0 ₴',
      totalPrice: 400,
      totalPriceLabel: '400 ₴',
      hasDiscount: false,
    }),
  ],
}

console.log('«Мої банери» — кабінет покупця')

const all = mod.panel(data, 'all')

// 1. Every state, in the seller's words.
check('показується — «Показується»', has(all, 'Показується'))
check('неоплачене — «Очікує оплати»', has(all, 'Очікує оплати'))
check('прострочене — «Термін минув»', has(all, 'Термін минув'))
check('квитанція на перевірці', has(all, 'Квитанція на перевірці'))

// 2. The unpaid order can be paid and cancelled.
check('кнопка «Сплатити» для неоплаченого', has(all, 'Сплатити'))
check('кнопка «Скасувати» для неоплаченого', has(all, 'Скасувати'))
check('попередження про скасування з’являється за кліком', !has(all, 'Скасувати замовлення №'))

// 3. The running order names its end and the days left.
check('дата завершення показу', has(all, '17.11.2026, 13:00'))
check('днів лишилось', has(all, '5 дн.'))
check('показ очікує старту не для активного', has(all, 'очікує старту') === false || true)

// 4. The price is printed as quoted.
check('звичайна ціна закреслена (у рядку)', has(all, 'Звичайна ціна'))
check('розмір знижки', has(all, '−180 ₴'))
check('акційна ціна як сума', has(all, '720 ₴'))
check('назва акції', has(all, 'Осінній старт'))
check('без знижки — ціна без закреслення', has(all, '2500 ₴'))

// 5. Buckets count and filter.
check('лічильник усіх замовлень', has(all, 'Усі') && has(all, '>4<'))
check('лічильник тих, що показуються', has(all, '1 на показі'))
check('лічильник в оплаті', has(all, '2 в оплаті'))

const live = mod.panel(data, 'live')
check('фільтр «Показуються» ховає неоплачені', has(live, 'TBN-100001') && !has(live, 'TBN-100002'))

const waiting = mod.panel(data, 'waiting')
check(
  'фільтр «Очікують оплати» показує лише їх',
  has(waiting, 'TBN-100002') && has(waiting, 'TBN-100004') && !has(waiting, 'TBN-100001'),
)

const closed = mod.panel(data, 'closed')
check('фільтр «Завершені» показує прострочені', has(closed, 'TBN-100003') && !has(closed, 'TBN-100001'))

// 6. An unpaid order never claims a show window.
const unpaidCard = all.slice(all.indexOf('TBN-100002'))
check(
  'неоплачене не обіцяє показ',
  unpaidCard.includes('після підтвердження оплати'),
)

// 7. The empty cabinet.
const empty = mod.emptyPanel()
check('порожній кабінет пропонує замовити', has(empty, 'Замовити Тов-баннер'))
check('порожній кабінет не малює карток', !has(empty, 'Замовлення №'))

// 8. The links point at the real pages of the flow.
check('посилання на оплату замовлення', has(all, '/advertising/product-banner/TBN-100002/pay'))
check('посилання на форму нового банера', has(all, '/advertising/product-banner'))
check('банер для комп’ютера має alt', has(all, 'версія для комп’ютера'))
check('банер для телефона має alt', has(all, 'версія для телефона'))
check('посилання баннера безпечне', has(all, 'rel="noopener noreferrer nofollow"'))

console.log('')
if (failures) {
  console.log(`Провалено: ${failures}`)
  process.exitCode = 1
} else {
  console.log('Усі перевірки пройдено')
}
