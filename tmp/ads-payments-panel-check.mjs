// Renders the new «РЕКЛАМА › Оплати та квитанції» surfaces with
// react-dom/server and prints what actually comes out of them: the KPI strip,
// the table rows, a phone card and the payment card with its history. A
// component that throws — a renamed export, a missing import, a chip tone that
// no longer exists — fails here instead of on the owner's screen.
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const entry = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import AdsPaymentsPanel from '${process.cwd()}/src/features/admin/AdsPaymentsPanel.jsx'
import AdPaymentDetailDialog from '${process.cwd()}/src/features/admin/AdPaymentDetailDialog.jsx'
import AdPaymentHistoryList from '${process.cwd()}/src/features/admin/AdPaymentHistoryList.jsx'
import { adsPaymentsPayload, adPaymentHistory } from '${process.cwd()}/src/lib/adsPayments.js'

const now = Date.now()
const day = 24 * 60 * 60 * 1000
const iso = (offset) => new Date(now + offset).toISOString()

const db = {
  orderReceipts: [
    { id: 'r1', originalName: 'kvytanciya-24-11.jpg', fileName: 'seed-receipt-MKT-review.png', mimeType: 'image/jpeg', size: 120000, uploadedAt: iso(-day), status: 'pending' },
  ],
  bannerOrders: [
    {
      id: 'bo1',
      orderNumber: 'TBN-100042',
      customerName: 'Олена Ковальчук',
      phone: '+380 67 123 45 67',
      email: 'olena@example.com',
      userId: 'u1',
      serviceType: 'product_banner',
      termDays: 7,
      basePrice: 700,
      discountAmount: 100,
      totalPrice: 600,
      paymentState: 'paid',
      status: 'active',
      createdAt: iso(-day * 2),
      paidAt: iso(-day),
      startsAt: iso(-day),
      endsAt: iso(day * 6),
      receiptId: 'r1',
      targetUrl: 'https://example.com/sale',
      desktopImageUrl: '/uploads/pc.jpg',
      mobileImageUrl: '/uploads/mobile.jpg',
      history: [
        { at: iso(-day), label: 'Оплату підтверджено', type: 'paid', by: 'admin' },
      ],
    },
    {
      id: 'bo2',
      orderNumber: 'TBN-100043',
      customerName: 'Максим Ткаченко',
      phone: '+380 50 222 33 44',
      email: '',
      userId: '',
      termDays: 3,
      basePrice: 450,
      discountAmount: 0,
      totalPrice: 450,
      paymentState: 'review',
      status: 'pending',
      createdAt: iso(-day),
      claim: { at: iso(-day / 2) },
      receiptId: 'r1',
      targetUrl: 'https://example.com/other',
    },
  ],
  paymentRequests: [
    {
      id: 'pr1',
      kind: 'promotion',
      tier: 'vip',
      status: 'claimed',
      amount: 150,
      basePrice: 150,
      discountAmount: 0,
      userName: 'Ігор Лисенко',
      userEmail: 'igor@example.com',
      userId: 'u2',
      createdAt: iso(-day),
      claimedAt: iso(-day / 2),
      title: 'iPhone 15 Pro Max',
      durationDays: 7,
    },
    {
      id: 'pr2',
      kind: 'promotion',
      tier: 'top',
      status: 'rejected',
      amount: 99,
      basePrice: 99,
      discountAmount: 20,
      customerName: 'Гість без імені',
      phone: '+380 93 777 88 99',
      createdAt: iso(-day * 5),
      decidedAt: iso(-day * 4),
      note: 'На картку надійшло 79 ₴ замість 99 ₴',
      durationDays: 3,
    },
    {
      id: 'pr3',
      kind: 'banner',
      status: 'pending',
      amount: 1200,
      basePrice: 1200,
      createdAt: iso(-day * 3),
      userId: 'u3',
      userName: 'Марія Гнатюк',
    },
  ],
}

const payload = adsPaymentsPayload(db, {})
const first = payload.payments[0]
const detail = { payment: first, history: adPaymentHistory(db, first) }
const claimed = payload.payments.find((row) => row.status === 'claimed')
const claimedDetail = claimed ? { payment: claimed, history: adPaymentHistory(db, claimed) } : null

const wrap = (node) => React.createElement(MemoryRouter, null, node)

export const out = {
  payload,
  panel: renderToStaticMarkup(wrap(React.createElement(AdsPaymentsPanel, { initialData: payload }))),
  panelEmpty: renderToStaticMarkup(
    wrap(
      React.createElement(AdsPaymentsPanel, {
        initialData: { payments: [], totals: { total: 0, byStatus: {}, confirmedAmountLabel: '0 ₴' }, facets: { services: [], statuses: [] } },
      }),
    ),
  ),
  detail: renderToStaticMarkup(
    wrap(React.createElement(AdPaymentDetailDialog, { paymentId: first.id, row: first, initialDetail: detail, onClose: () => {}, onChanged: () => {} })),
  ),
  claimed: claimedDetail
    ? renderToStaticMarkup(
        wrap(React.createElement(AdPaymentDetailDialog, { paymentId: claimed.id, row: claimed, initialDetail: claimedDetail, onClose: () => {}, onChanged: () => {} })),
      )
    : '',
  history: renderToStaticMarkup(React.createElement(AdPaymentHistoryList, { events: detail.history })),
}
`

const dir = mkdtempSync(join(tmpdir(), 'ads-payments-panel-'))
const entryFile = join(dir, 'entry.jsx')
writeFileSync(entryFile, entry)

const outFile = join(dir, 'bundle.mjs')
await build({
  entryPoints: [entryFile],
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  outfile: outFile,
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  logLevel: 'silent',
})

const { out } = await import(pathToFileURL(outFile).href)

const checks = []
const check = (name, ok, extra = '') => checks.push({ name, ok, extra })

check('рядки платежів склалися', out.payload.payments.length === 5, `отримано ${out.payload.payments.length}`)
check('у списку є підтверджений платіж', out.payload.payments.some((p) => p.status === 'confirmed'))
check('у списку є платіж на перевірці', out.payload.payments.some((p) => p.status === 'claimed'))
check('у списку є відхилений платіж', out.payload.payments.some((p) => p.status === 'rejected'))

check('смуга показує «На перевірці»', out.panel.includes('На перевірці'))
check('смуга показує «Отримано всього»', out.panel.includes('Отримано всього'))
check('таблиця показує номер замовлення', out.panel.includes('TBN-100042'))
check('таблиця показує картковий платіж', out.panel.includes('iPhone 15 Pro Max') || out.panel.includes('VIP'))
check('пошук на місці', out.panel.includes('Номер замовлення, ім’я або телефон'))
check('фільтр послуг на місці', out.panel.includes('Усі послуги'))
check('фільтр статусів на місці', out.panel.includes('Будь-який'))
check('є кнопка «Деталі»', out.panel.includes('Деталі'))
check('є кнопка «Квитанція»', out.panel.includes('Квитанція'))
check('гостьовий платіж позначено', out.panel.includes('Гість'))
check('акаунт позначено', out.panel.includes('Акаунт'))

check('порожній стан пояснює, що робити', out.panelEmpty.includes('Платежів за рекламу ще немає'))
check('порожній стан не малює таблицю', !out.panelEmpty.includes('<table'))

check('картка платежу показує історію', out.detail.includes('Історія змін статусу'))
check('картка платежу показує факт «Сплачено»', out.detail.includes('Сплачено'))
check('картка платежу показує квитанцію', out.detail.includes('Відкрити квитанцію'))
check('підтверджений платіж не пропонує рішень', !out.detail.includes('Підтвердити оплату'))
check('підтверджений платіж каже, що вирішено', out.detail.includes('Оплату вже підтверджено'))
check('відкритий платіж пропонує підтвердити', out.claimed.includes('Підтвердити оплату'))
check('відкритий платіж пропонує відхилити', out.claimed.includes('Відхилити'))
check('журнал малює події', out.history.includes('Історія') || out.history.includes('Оплату'))

const failed = checks.filter((row) => !row.ok)
for (const row of checks) {
  console.log(`${row.ok ? '✓' : '✗'} ${row.name}${row.extra ? ` — ${row.extra}` : ''}`)
}
console.log('')
console.log(failed.length ? `ПРОВАЛЕНО: ${failed.length}` : 'УСІ ПЕРЕВІРКИ ПРОЙДЕНО')
process.exit(failed.length ? 1 : 0)
