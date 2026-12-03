// Probe: after a rejection, can the buyer really attach a slip again?
import { withAuditServer } from '../scripts/ads-audit-harness.mjs'

const body = (o = {}) => ({
  customerName: 'ТОВ «Повтор»',
  phone: '+380631117788',
  email: 'again@example.com',
  desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  mobileImageUrl: '/uploads/1794154711606-6f2388e3.jpg',
  targetUrl: 'https://example.com/again',
  termDays: 5,
  ...o,
})

await withAuditServer(async (ctx) => {
  const token = await ctx.adminToken()
  const created = (await ctx.request('/api/product-banner/orders', { method: 'POST', body: body({ requestId: 'again-1' }) })).json
  const n = created.order.orderNumber
  const key = created.accessToken

  const claim = await ctx.request(`/api/product-banner/orders/${n}/claim`, {
    method: 'POST',
    headers: { 'x-order-token': key },
    body: { method: 'card' },
  })
  console.log('claim', claim.status, claim.json?.order?.status)

  const queue = (await ctx.request('/api/admin/ads-payments', { token })).json
  const row = queue.payments.find((p) => p.orderNumber === n)
  const reject = await ctx.request(`/api/admin/ads-payments/${encodeURIComponent(row.id)}/reject`, {
    method: 'POST',
    token,
    body: { reason: 'Не бачу надходження' },
  })
  console.log('reject', reject.status)

  const again = await ctx.request(`/api/product-banner/orders/${n}/claim`, {
    method: 'POST',
    headers: { 'x-order-token': key },
    body: { method: 'card', note: 'Переказав повторно' },
  })
  console.log('claim again', again.status, again.json?.order?.status || again.json?.error)

  const form = new FormData()
  form.append('receipt', new Blob([Buffer.from('89504e470d0a1a0a', 'hex')], { type: 'image/png' }), 'slip.png')
  const up = await ctx.request(`/api/product-banner/orders/${n}/receipt`, {
    method: 'POST',
    headers: { 'x-order-token': key },
    body: form,
  })
  console.log('receipt after reject', up.status, up.json?.order?.status || up.json?.error)
})
