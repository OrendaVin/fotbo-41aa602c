/* РЕКЛАМА › Замовлення реклами — черга керування, відрендерена по-справжньому.
 *
 *   node tmp/adorder-manage-panel-check.mjs
 *
 * Тільки читання: жодного запиту, жодного запису. Компоненти збираються
 * esbuild-ом і рендеряться в розмітку, а перевіряється те, що власник справді
 * читає: лічильники, пошук, фільтри (послуга, оплата, розміщення, дата),
 * щільна таблиця на компʼютері, картки на телефоні, картка замовлення з обома
 * макетами, квитанцією, журналом і діями, які дозволяє сервер.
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
import AdsOrdersPanel from './src/features/admin/AdsOrdersPanel.jsx'
import AdOrderDetailDialog from './src/features/admin/AdOrderDetailDialog.jsx'
import AdsSectionPage from './src/features/admin/AdsSectionPage.jsx'

const page = (node) => renderToStaticMarkup(React.createElement(MemoryRouter, null, node))

export const panelMarkup = (store) => page(React.createElement(AdsOrdersPanel, { initialStore: store }))

export const dialogMarkup = (detail, extra = {}) =>
  page(
    React.createElement(AdOrderDetailDialog, {
      orderId: detail?.order?.id || 'o1',
      row: detail?.order || null,
      initialDetail: detail,
      onClose: () => {},
      onChanged: () => {},
      ...extra,
    }),
  )

export const sectionMarkup = () =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/admin/ads/orders'] },
      React.createElement(
        'div',
        null,
        React.createElement(AdsSectionPage),
      ),
    ),
  )
`

const workDir = mkdtempSync(join(tmpdir(), 'market-adorder-queue-'))
const bundlePath = join(workDir, 'harness.mjs')

await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'adorder-harness.jsx' },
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
const has = (markup, text) =>
  String(markup).replace(/[\u00a0\u202f]/g, ' ').includes(String(text).replace(/[\u00a0\u202f]/g, ' '))

const DESK = '/uploads/1794154690737-e4860fd7.jpg'
const MOB = '/uploads/1794154711606-6f2388e3.jpg'

const waiting = {
  id: 'o1',
  orderNumber: 'TBN-100001',
  serviceKey: 'tv_banner',
  serviceLabel: 'Тов-баннер',
  customerName: 'Ірина Коваль',
  phone: '+380 50 111 22 33',
  email: 'iryna@example.com',
  isGuest: true,
  userId: '',
  termDays: 7,
  termLabel: '7 днів',
  basePriceLabel: '900 ₴',
  discountLabel: '90 ₴',
  discountAmount: 90,
  totalPriceLabel: '810 ₴',
  hasDiscount: true,
  promotionTitle: 'Осінній тиждень',
  paymentStatus: 'review',
  paymentLabel: 'Квитанція на перевірці',
  paymentTone: 'gold',
  placementStatus: 'none',
  placementLabel: 'Ще не розміщено',
  placementTone: 'neutral',
  createdAtLabel: '24.11.2026, 12:20',
  startsAtLabel: '',
  endsAtLabel: '',
  daysLeft: 0,
  hasReceipt: true,
  receiptFileName: 'receipt-nov.png',
  receiptUploadedAtLabel: '24.11.2026, 13:05',
  claimAtLabel: '24.11.2026, 13:05',
  desktopImageUrl: DESK,
  mobileImageUrl: MOB,
  targetUrl: 'https://example.com/promo',
  rejectReason: '',
  adminNote: '',
}

const showing = {
  ...waiting,
  id: 'o2',
  orderNumber: 'TBN-100002',
  customerName: 'ТОВ «Палет-Груп»',
  phone: '+380 67 555 66 77',
  email: 'pallet@example.com',
  isGuest: false,
  userId: '7',
  hasDiscount: false,
  discountLabel: '0 ₴',
  totalPriceLabel: '900 ₴',
  promotionTitle: '',
  paymentStatus: 'paid',
  paymentLabel: 'Оплачено',
  paymentTone: 'buy',
  placementStatus: 'active',
  placementLabel: 'Показується',
  placementTone: 'buy',
  startsAtLabel: '24.11.2026, 13:05',
  endsAtLabel: '01.12.2026, 13:05',
  daysLeft: 7,
}

const store = {
  orders: [waiting, showing],
  counts: {
    total: 2,
    needsDecision: 1,
    payment: { unpaid: 0, review: 1, paid: 1, rejected: 0, cancelled: 0 },
    placement: { none: 1, scheduled: 0, active: 1, paused: 0, disabled: 0, expired: 0, cancelled: 0 },
    revenue: 1800,
    services: [{ key: 'tv_banner', label: 'Тов-баннер', count: 2, revenue: 1800 }],
  },
  total: 2,
  filtered: 2,
  page: 1,
  pages: 1,
  perPage: 25,
  sorts: [
    { id: 'newest', label: 'Спершу нові' },
    { id: 'oldest', label: 'Спершу давні' },
    { id: 'amount', label: 'За сумою' },
  ],
}

// ── 1. Голова черги: лічильники, які одночасно є фільтрами ─────────────────
const panel = mod.panelMarkup(store)
check('назва блоку', has(panel, 'Черга замовлень'))
check('пояснення, що без оплати нічого не показується', has(panel, 'Без підтвердження оплати на сайті нічого не'))
check('лічильник рішень', has(panel, 'Чекають рішення'))
check('лічильник неоплачених', has(panel, 'Очікують оплати'))
check('лічильник показів', has(panel, 'Показуються'))
check('гроші за весь час', has(panel, 'Оплачено всього') && has(panel, '1 800 ₴'))
check('лічильники — кнопки-фільтри', has(panel, 'aria-pressed'))
check('посилання на прайс і на сам банер', has(panel, 'Ціни та тарифи') && has(panel, 'Тов-баннер'))

// ── 2. Пошук і фільтри ─────────────────────────────────────────────────────
check('пошук за номером, імʼям і телефоном', has(panel, 'Номер, ім’я, телефон або пошта'))
check('фільтр за послугою', has(panel, 'Послуга') && has(panel, 'Усі послуги'))
check('фільтр за оплатою', has(panel, 'Оплата') && has(panel, 'Квитанція на перевірці'))
check('фільтр за розміщенням', has(panel, 'Розміщення') && has(panel, 'Термін минув'))
check('фільтр за датою', has(panel, 'Оформлено від') && has(panel, 'Оформлено до'))
check('сортування', has(panel, 'Сортування') && has(panel, 'Спершу нові') && has(panel, 'За сумою'))
check('скільки рядків показано', has(panel, '2 із 2'))

// ── 3. Черга: таблиця на компʼютері й картки на телефоні ───────────────────
check('таблиця на компʼютері', has(panel, 'hidden lg:block') && has(panel, 'Замовник'))
check('колонки таблиці', has(panel, 'Оплата') && has(panel, 'Розміщення') && has(panel, 'Показ'))
check('картки на телефоні', has(panel, 'lg:hidden') && has(panel, 'Деталі'))
check('номер замовлення', has(panel, 'TBN-100001'))
check('покупець', has(panel, 'Ірина Коваль') && has(panel, 'ТОВ «Палет-Груп»'))
check('контакти', has(panel, '+380 50 111 22 33') && has(panel, 'iryna@example.com'))
check('гість і акаунт розрізняються', has(panel, 'Гість') && has(panel, 'Акаунт'))
check('ціна за прайсом перекреслена', has(panel, '<s') && has(panel, '900 ₴'))
check('знижка й сума до сплати', has(panel, '−90 ₴') && has(panel, '810 ₴'))
check('дві пігулки станів', has(panel, 'Квитанція на перевірці') && has(panel, 'Показується'))
check('квитанція позначена', has(panel, 'Квитанція'))
check('дати показу й залишок днів', has(panel, '01.12.2026, 13:05') && has(panel, '7 днів'))
check('пояснення про нередаговані суми', has(panel, 'Суми не редагуються'))
check('сторінки не показуються, коли вона одна', !has(panel, 'Сторінка 1 з 1'))

// ── 4. Порожній стан ───────────────────────────────────────────────────────
const empty = mod.panelMarkup({ orders: [], counts: { total: 0, revenue: 0 }, total: 0, filtered: 0, page: 1, pages: 1 })
check('порожній стан', has(empty, 'Замовлень поки немає'))
check('порожній стан пояснює, хто сюди потрапляє', has(empty, 'гості й зареєстровані покупці разом'))
check('порожній стан має одну дію', has(empty, 'Оновити чергу'))

// ── 5. Картка замовлення ───────────────────────────────────────────────────
const detail = {
  order: waiting,
  events: [
    { id: 'e2', actionLabel: 'Покупець прикріпив квитанцію', actorLabel: 'покупець', atLabel: '24.11.2026, 13:05', fromLabel: '', toLabel: '', note: 'receipt-nov.png' },
    { id: 'e1', actionLabel: 'Замовлення створено', actorLabel: 'покупець', atLabel: '24.11.2026, 12:20', fromLabel: '', toLabel: '', note: '' },
  ],
  actions: [
    { id: 'confirm_payment', label: 'Підтвердити оплату', tone: 'buy', needsNote: false, hint: 'Показ почнеться з цієї хвилини.' },
    { id: 'reject', label: 'Відхилити оплату', tone: 'danger', needsNote: true, noteLabel: 'Причина відхилення', hint: 'Нічого не активується.' },
  ],
  receipt: { originalName: 'receipt-nov.png', mimeType: 'image/png', isImage: true, uploadedAtLabel: '24.11.2026, 13:05' },
}

const card = mod.dialogMarkup(detail)
check('номер у шапці', has(card, 'TBN-100001'))
check('покупець у шапці', has(card, 'Ірина Коваль'))
check('обидва стани', has(card, 'Квитанція на перевірці') && has(card, 'Ще не розміщено'))
check('обидва макети банера', has(card, DESK) && has(card, MOB))
check('розміри місця', has(card, '1200 × 200 px') && has(card, '600 × 300 px'))
check('посилання банера', has(card, 'https://example.com/promo'))
check('факти замовлення', has(card, 'Телефон') && has(card, 'Пошта') && has(card, 'Строк'))
check('гроші: прайс, знижка, до сплати', has(card, 'Ціна за прайсом') && has(card, '810 ₴') && has(card, 'Осінній тиждень'))
check('квитанцію можна перевірити', has(card, 'Перевірити квитанцію') && has(card, 'receipt-nov.png'))
check('журнал показано', has(card, 'Що з ним було') && has(card, 'Замовлення створено'))
check('у журналі видно автора й час', has(card, 'покупець') && has(card, '24.11.2026, 12:20'))
check('дії сервера показані', has(card, 'Підтвердити оплату') && has(card, 'Відхилити оплату'))
check('немає дій, яких сервер не дозволяє', !has(card, 'Призупинити показ'))
check('попередження, що суму не редагують', has(card, 'Суму не редагують'))
check('сказано, що показу ще немає', has(card, 'доки ви не підтвердите оплату'))

// ── 6. Активне замовлення: інші дії ────────────────────────────────────────
const activeCard = mod.dialogMarkup({
  order: { ...showing, hasReceipt: false, receiptFileName: '', receiptUploadedAtLabel: '', claimAtLabel: '' },
  events: [{ id: 'e3', actionLabel: 'Оплату підтверджено, показ активовано', actorLabel: 'ви', atLabel: '24.11.2026, 13:05', fromLabel: 'Квитанція на перевірці', toLabel: 'Показується', note: '' }],
  actions: [
    { id: 'pause', label: 'Призупинити показ', tone: 'warn', needsNote: false, hint: 'Банер зникне зі сторінок оголошень.' },
    { id: 'disable', label: 'Вимкнути розміщення', tone: 'neutral', needsNote: false, noteLabel: 'Причина вимкнення', hint: 'Розміщення знімається до кінця строку.' },
  ],
  receipt: null,
})
check('активне замовлення: показ до дати', has(activeCard, '01.12.2026, 13:05'))
check('активне замовлення: дії призупинення й вимкнення', has(activeCard, 'Призупинити показ') && has(activeCard, 'Вимкнути розміщення'))
check('активне замовлення: підтвердження більше не пропонується', !has(activeCard, 'Підтвердити оплату'))
check('активне замовлення: журнал показує перехід', has(activeCard, 'Квитанція на перевірці → Показується'))
check('без квитанції — чесне пояснення', has(activeCard, 'Гроші могли надійти без неї'))

// ── 7. Замовлення без дозволених дій ───────────────────────────────────────
const expiredCard = mod.dialogMarkup({
  order: { ...showing, placementStatus: 'expired', placementLabel: 'Термін минув', placementTone: 'neutral' },
  events: [],
  actions: [],
  receipt: null,
})
check('прострочене: дій немає, пояснення є', !has(expiredCard, 'Підтвердити оплату') && has(expiredCard, 'Новий показ — це нове замовлення'))
check('порожній журнал названий', has(expiredCard, 'журнал почнеться з першої дії'))

// ── 8. Екран доступний із золотого розділу ─────────────────────────────────
const section = mod.sectionMarkup()
check('підрозділ відкривається своєю адресою', has(section, 'Замовлення реклами'))
check('підрозділ не «у розробці»', !has(section, 'Розділ у розробці'))

console.log(failures ? `\n${failures} перевірок не пройшло` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
