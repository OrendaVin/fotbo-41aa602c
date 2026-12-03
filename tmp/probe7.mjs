// Probe: what a 0 ₴ order looks like to the buyer and to the queue.
import { withAuditServer } from '../scripts/ads-audit-harness.mjs'

const iso = (ms) => new Date(Date.now() + ms).toISOString()
const body = (o = {}) => ({
  customerName: 'ТОВ «Нуль»',
  phone: '+380631119900',
  email: 'zero@example.com',
  desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  mobileImageUrl: '/uploads/1794154711606-6f2388e3.jpg',
  targetUrl: 'https://example.com/zero',
  termDays: 3,
  ...o,
})

await withAuditServer(async (ctx) => {
  const token = await ctx.adminToken()
  await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Безкоштовно',
      discountType: 'percent',
      discountValue: 100,
      planIds: ['tv_banner-3'],
      startsAt: iso(-3600_000),
      endsAt: iso(48 * 3600_000),
    },
  })

  const order = (await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: body({ requestId: 'zero-1' }),
  })).json
  console.log('order', order.order.orderNumber, order.order.totalPriceLabel, order.order.status, 'payment', order.payment?.method || order.payment)

  const claim = await ctx.request(`/api/product-banner/orders/${order.order.orderNumber}/claim`, {
    method: 'POST',
    headers: { 'x-order-token': order.accessToken },
    body: { method: 'card', note: '' },
  })
  console.log('claim', claim.status, claim.text.slice(0, 160))

  const queue = (await ctx.request('/api/admin/ads-payments', { token })).json
  console.log('queue', queue.payments.map((p) => ({ n: p.orderNumber, amount: p.amount, status: p.status, method: p.methodLabel })))
})
