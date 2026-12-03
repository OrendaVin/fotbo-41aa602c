// Probe: is money filed under the day it ARRIVED or the day it was ordered?
import { withAuditServer } from '../scripts/ads-audit-harness.mjs'

const DAY = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(Date.now() + ms).toISOString()

await withAuditServer(async (ctx) => {
  const token = await ctx.adminToken()
  const base = (await ctx.request('/api/admin/ads-stats?period=today', { token })).json

  ctx.writeDb((db) => {
    db.bannerOrders = [
      ...(db.bannerOrders || []),
      {
        id: 'probe-late-paid',
        orderNumber: 'TBN-LATE-1',
        customerName: 'Пізно Оплачений',
        phone: '+380 67 000 00 01',
        email: 'late@example.com',
        termDays: 7,
        basePrice: 700,
        discountAmount: 0,
        totalPrice: 700,
        desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
        targetUrl: 'https://example.com/late',
        status: 'active',
        paymentMethod: 'card',
        createdAt: iso(-40 * DAY),
        paidAt: iso(-1 * 60 * 60 * 1000),
        startsAt: iso(-1 * 60 * 60 * 1000),
        endsAt: iso(6 * DAY),
        history: [],
      },
    ]
    return db
  })

  const today = (await ctx.request('/api/admin/ads-stats?period=today', { token })).json
  const week = (await ctx.request('/api/admin/ads-stats?period=7d', { token })).json
  const all = (await ctx.request('/api/admin/ads-stats?period=all', { token })).json
  console.log('base today revenue', base.summary.revenue)
  console.log('after: today', today.summary.revenue, 'week', week.summary.revenue, 'all', all.summary.revenue)
  console.log('today order days:', today.summary.orders, today.summary.paidOrders)
})
