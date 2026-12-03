// Renders the bank-transfer surfaces with react-dom/server and prints what
// actually comes out of them. A component that throws — a renamed export, a
// missing import, an undefined prop — fails here instead of on the buyer's
// screen.
//
//   node tmp/bank-transfer-render-check.mjs
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const entry = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import CardPaymentPanel from '${process.cwd()}/src/features/payment/CardPaymentPanel.jsx'
import ServiceCheckoutReceipt from '${process.cwd()}/src/features/payment/ServiceCheckoutReceipt.jsx'
import ServiceCheckoutPage from '${process.cwd()}/src/features/payment/ServiceCheckoutPage.jsx'
import Providers from '${process.cwd()}/src/app/providers.jsx'
import PaymentRequestsPanel from '${process.cwd()}/src/features/admin/PaymentRequestsPanel.jsx'

const wrap = (node) => React.createElement(MemoryRouter, null, node)

const baseRequest = {
  id: 'req-1',
  kind: 'promotion',
  tier: 'vip',
  status: 'pending',
  reference: 'BA-7KQ4M2',
  amount: 449,
  title: 'iPhone 15 Pro Max 256 GB',
  cardNumber: '4441 1111 2222 3333',
  cardHolder: 'MARKET COM UA',
  createdAt: new Date().toISOString(),
}

const service = {
  serviceType: 'promotion',
  tier: 'vip',
  productId: '4a2f1c',
  productTitle: 'iPhone 15 Pro Max 256 GB',
  serviceLabel: 'VIP-размещение',
  days: 30,
  durationDays: 30,
  amount: 449,
  basePrice: 449,
  discountAmount: 0,
  meta: { days: 30 },
}

const card = { cardNumber: '4441111122223333', cardHolder: 'MARKET COM UA', iban: '', enabled: true }

export const out = {
  panelNoReceipt: renderToStaticMarkup(
    wrap(React.createElement(CardPaymentPanel, {
      request: baseRequest,
      card,
      onClaim: () => {},
      onCancel: () => {},
    })),
  ),
  panelWithReceipt: renderToStaticMarkup(
    wrap(React.createElement(CardPaymentPanel, {
      request: { ...baseRequest, receiptUrl: '/uploads/1794154690737-e4860fd7.jpg' },
      card,
      onClaim: () => {},
      onCancel: () => {},
    })),
  ),
  panelPdf: renderToStaticMarkup(
    wrap(React.createElement(CardPaymentPanel, {
      request: { ...baseRequest, status: 'claimed', receiptUrl: '/uploads/receipt.pdf' },
      card,
      onClaim: () => {},
      onCancel: () => {},
    })),
  ),
  ready: renderToStaticMarkup(
    wrap(React.createElement(ServiceCheckoutReceipt, {
      service, card, brand: 'Market', request: null, paid: null, phase: 'ready',
      termDays: 30, balance: 0, onPay: () => {}, onUploadReceipt: () => {}, onPayFromBalance: () => {},
    })),
  ),
  created: renderToStaticMarkup(
    wrap(React.createElement(ServiceCheckoutReceipt, {
      service, card, brand: 'Market', request: baseRequest, phase: 'created', termDays: 30,
      balance: 0, receiptUrl: '', onClaim: () => {}, onCancel: () => {}, onUploadReceipt: () => {},
    })),
  ),
  createdWithReceipt: renderToStaticMarkup(
    wrap(React.createElement(ServiceCheckoutReceipt, {
      service, card, brand: 'Market', request: baseRequest, phase: 'created', termDays: 30,
      balance: 0, receiptUrl: '/uploads/1794154690737-e4860fd7.jpg',
      onClaim: () => {}, onCancel: () => {}, onUploadReceipt: () => {},
    })),
  ),
  claimed: renderToStaticMarkup(
    wrap(React.createElement(ServiceCheckoutReceipt, {
      service, card, brand: 'Market',
      request: { ...baseRequest, status: 'claimed', receiptUrl: '/uploads/1794154690737-e4860fd7.jpg' },
      phase: 'claimed', termDays: 30, balance: 0, receiptUrl: '/uploads/1794154690737-e4860fd7.jpg',
      onClaim: () => {}, onCancel: () => {}, onUploadReceipt: () => {},
    })),
  ),
  page: renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(Providers, null, React.createElement(ServiceCheckoutPage)),
    ),
  ),
  adminQueue: renderToStaticMarkup(wrap(React.createElement(PaymentRequestsPanel))),
}
`

const dir = mkdtempSync(join(tmpdir(), 'bank-transfer-render-'))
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

check('панель картки показує суму', out.panelNoReceipt.includes('449'))
check('панель картки показує код переказу', out.panelNoReceipt.includes('BA-7KQ4M2'))
check('панель картки пропонує прикріпити квитанцію', out.panelNoReceipt.includes('Прикріпити квитанцію'))
check('панель картки називає формати', out.panelNoReceipt.includes('JPG · PNG · PDF'))
check('панель картки має «Я переказав(ла)»', out.panelNoReceipt.includes('Я переказав(ла)'))
check(
  'прикріплена квитанція видна посиланням',
  out.panelWithReceipt.includes('прикріплено') &&
    out.panelWithReceipt.includes('/uploads/1794154690737-e4860fd7.jpg'),
)
check('без квитанції посилання не малюється', !out.panelNoReceipt.includes('прикріплено'))
check(
  'PDF-квитанція підписана як PDF',
  out.panelPdf.includes('PDF-квитанцію') && out.panelPdf.includes('/uploads/receipt.pdf'),
)
check('надісланий платіж каже про перевірку', out.panelPdf.includes('надіслано на перевірку'))

check('сторінка послуги: ціна й термін', out.ready.includes('449') && out.ready.includes('30 днів'))
check('сторінка послуги: реквізити', out.ready.includes('4441 1111 2222 3333') || out.ready.includes('4441111122223333'))
check('сторінка послуги: код заявки після створення', out.created.includes('BA-7KQ4M2'))
check('сторінка послуги: блок квитанції', out.created.includes('Прикріпити квитанцію'))
check(
  'сторінка послуги: додану квитанцію можна відкрити',
  out.createdWithReceipt.includes('Квитанцію додано · переглянути'),
)
check('сторінка послуги: «Я переказав(ла)»', out.created.includes('Я переказав(ла)'))
check(
  'надіслана квитанція видна у стані перевірки',
  out.claimed.includes('Надіслана квитанція · переглянути'),
)
check('сторінка послуги рендериться без падінь', out.page.includes('Оплата послуги') || out.page.length > 200)
check(
  'черга «Оплати карткою» рендериться',
  out.adminQueue.includes('Оплати карткою') && out.adminQueue.includes('Чекають рішення'),
)

const failed = checks.filter((row) => !row.ok)
for (const row of checks) {
  console.log(`  ${row.ok ? '✓' : '✗'} ${row.name}${row.ok || !row.extra ? '' : ` — ${row.extra}`}`)
}
console.log('')
console.log(failed.length ? `ПРОВАЛЕНО: ${failed.length}` : 'УСІ ПЕРЕВІРКИ ПРОЙДЕНО')
process.exit(failed.length ? 1 : 0)
