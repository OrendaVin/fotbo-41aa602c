// Deep probe: the edges the shipped checks do not walk.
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

  // ── 1. A 100 % campaign: the term costs 0 ₴. Can the buyer ever get it live?
  const promo = await ctx.request('/api/admin/ad-promotions', {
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
  console.log('promo', promo.status, promo.json?.promotion?.status)

  const offer = (await ctx.request('/api/product-banner/offer')).json
  const term = (offer.offer?.terms || []).find((row) => row.days === 3)
  console.log('offer term', term && { base: term.basePrice, final: term.finalPrice, sale: offer.offer.onSale })

  const order = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: body({ requestId: 'probe-free' }),
  })
  console.log('free order', order.status, {
    n: order.json?.order?.orderNumber,
    total: order.json?.order?.totalPrice,
    status: order.json?.order?.status,
  })
  const number = order.json?.order?.orderNumber
  const key = order.json?.accessToken

  // What does the payment page offer on a 0 ₴ order?
  const paid = await ctx.request(`/api/product-banner/orders/${number}/claim`, {
    method: 'POST',
    headers: { 'X-Order-Key': key },
    body: { note: 'Безкоштовно за акцією' },
  })
  console.log('claim on free order', paid.status, paid.text.slice(0, 180))

  const dbAfterFree = ctx.readDb()
  const freeRow = (dbAfterFree.bannerOrders || []).find((row) => row.orderNumber === number)
  console.log('stored free order', freeRow && { status: freeRow.status, total: freeRow.totalPrice, pay: freeRow.paymentStatus })
  console.log('banners for it', (dbAfterFree.productBanners || []).filter((b) => b.orderNumber === number).length)

  // Is a 0 ₴ payment even in the payments queue?
  const queue = (await ctx.request('/api/admin/ads-payments', { token })).json
  console.log('queue rows', (queue.payments || []).length)

  // ── 2. Two admin confirms racing on the same payment.
  const second = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: body({ phone: '+380631114466', email: 'probe2@example.com', termDays: 5, requestId: 'probe-race' }),
  })
  const raceNumber = second.json?.order?.orderNumber
  const raceKey = second.json?.accessToken
  const raceRow = (ctx.readDb().bannerOrders || []).find((row) => row.orderNumber === raceNumber)
  console.log('race order', raceNumber, raceRow?.totalPrice)

  const q2 = (await ctx.request('/api/admin/ads-payments', { token })).json
  const racePayment = (q2.payments || []).find((row) => row.orderNumber === raceNumber)
  console.log('race payment', racePayment?.id, racePayment?.amount)

  if (racePayment) {
    const [a, b] = await Promise.all([
      ctx.request(`/api/admin/ads-payments/${encodeURIComponent(racePayment.id)}/confirm`, { method: 'POST', token, body: {} }),
      ctx.request(`/api/admin/banner-orders/${raceRow.id}/confirm`, { method: 'POST', token, body: {} }),
    ])
    console.log('parallel confirm', a.status, b.status, a.text.slice(0, 120), '|', b.text.slice(0, 120))
    const db = ctx.readDb()
    console.log(
      'banners after race',
      (db.productBanners || []).filter((row) => row.orderNumber === raceNumber).length,
      'snapshots',
      (db.adOrderPriceSnapshots || []).filter((row) => row.orderNumber === raceNumber || row.orderId === raceRow.id).length,
    )
  }

  // ── 3. Paused placement whose term runs out.
  const pausedDb = ctx.writeDb((db) => {
    const rows = db.productBanners || []
    for (const row of rows) {
      if (row.orderNumber === raceNumber) {
        row.enabled = false
        row.disabledReason = 'pause'
        row.pausedAt = new Date().toISOString()
        row.endsAt = new Date(Date.now() - 60_000).toISOString()
      }
    }
    return db
  })
  console.log('paused + expired row', pausedDb.productBanners.find((r) => r.orderNumber === raceNumber)?.endsAt)
  const live = (await ctx.request('/api/product-banner')).json
  console.log('public banner while paused+expired', live.banner ? 'shown' : 'null')
  const afterSweep = ctx.readDb()
  const swept = (afterSweep.bannerOrders || []).find((row) => row.orderNumber === raceNumber)
  console.log('order after sweep', { status: swept?.status, placement: swept?.placementStatus })
  const resume = await ctx.request(`/api/admin/ad-orders/${raceRow.id}/action`, {
    method: 'POST',
    token,
    body: { action: 'resume' },
  })
  console.log('resume after term ended', resume.status, resume.text.slice(0, 160))
})
