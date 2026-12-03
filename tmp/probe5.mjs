// Deep probe 2: the free order (100 % campaign) and pause + term end.
import { withAuditServer } from '../scripts/ads-audit-harness.mjs'

const iso = (offsetMs) => new Date(Date.now() + offsetMs).toISOString()
const body = (overrides = {}) => ({
  customerName: 'ТОВ «Проба Плюс»',
  phone: '+380631114455',
  email: 'probe@example.com',
  desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  mobileImageUrl: '/uploads/1794154711606-6f2388e3.jpg',
  targetUrl: 'https://example.com/probe',
  termDays: 3,
  ...overrides,
})

await withAuditServer(async (ctx) => {
  const token = await ctx.adminToken()

  await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Проба: безкоштовно',
      discountType: 'percent',
      discountValue: 100,
      planIds: ['tv_banner-3'],
      startsAt: iso(-3600_000),
      endsAt: iso(48 * 3600_000),
    },
  })

  const order = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: body({ requestId: 'probe-free' }),
  })
  const number = order.json?.order.orderNumber
  const key = order.json?.accessToken
  console.log('free order', number, 'total', order.json?.order.totalPrice, 'payment', order.json?.payment)

  const claim = await ctx.request(`/api/product-banner/orders/${number}/claim`, {
    method: 'POST',
    headers: { 'x-order-token': key },
    body: { method: 'card', note: 'Безкоштовно' },
  })
  console.log('claim', claim.status, claim.text.slice(0, 200))

  const queue = (await ctx.request('/api/admin/ads-payments', { token })).json
  const row = (queue.payments || []).find((p) => p.orderNumber === number)
  console.log('queue row', row && { id: row.id, amount: row.amount, status: row.status, method: row.method })

  const apiConfirm = row
    ? await ctx.request(`/api/admin/ads-payments/${encodeURIComponent(row.id)}/confirm`, { method: 'POST', token, body: {} })
    : null
  console.log('admin confirm of 0 ₴', apiConfirm?.status, apiConfirm?.text.slice(0, 200))

  const db = ctx.readDb()
  const stored = (db.bannerOrders || []).find((o) => o.orderNumber === number)
  console.log('stored', { status: stored?.status, pay: stored?.paymentStatus, bannerId: stored?.bannerId })
  console.log('banner row', (db.productBanners || []).find((b) => b.id === stored?.bannerId)?.endsAt || null)

  // ── Pause, then the bought term runs out.
  await ctx.request(`/api/admin/ad-orders/${stored.id}/action`, {
    method: 'POST',
    token,
    body: { action: 'pause', note: 'проба' },
  })
  ctx.writeDb((db2) => {
    for (const b of db2.productBanners || []) if (b.id === stored.bannerId) b.endsAt = new Date(Date.now() - 60_000).toISOString()
    for (const o of db2.bannerOrders || []) if (o.id === stored.id) o.endsAt = new Date(Date.now() - 60_000).toISOString()
    return db2
  })
  const live = (await ctx.request('/api/product-banner')).json
  console.log('public after pause+expiry', live.banner ? 'shown' : 'null')
  const after = ctx.readDb()
  const sweptOrder = (after.bannerOrders || []).find((o) => o.id === stored.id)
  console.log('order after sweep', { status: sweptOrder?.status, end: sweptOrder?.endsAt })
  const resume = await ctx.request(`/api/admin/ad-orders/${stored.id}/action`, {
    method: 'POST',
    token,
    body: { action: 'resume' },
  })
  console.log('resume after expiry', resume.status, resume.text.slice(0, 160))

  const stats = (await ctx.request('/api/admin/ads-stats?period=all', { token })).json
  console.log('stats', stats.summary)
})
