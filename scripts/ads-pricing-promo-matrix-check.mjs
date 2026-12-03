// РЕКЛАМА › Ціни та акції — the matrix of promises, checked one by one.
//
//   node scripts/ads-pricing-promo-matrix-check.mjs
//
// The panel promises the owner six independent price lists and six independent
// campaigns. Independence is not visible in a screenshot, so it is measured
// here, against a live server and a copy of db.json:
//
//   1. the price list has exactly the six services, and the Тов-баннер is sold
//      in exactly seven lengths (1, 2, 3, 4, 5, 15, 30) — each with its OWN price;
//   2. changing one length of one service moves that length and nothing else:
//      the other six lengths of the Тов-баннер and all four lengths of VIP keep
//      the price they had;
//   3. a length switched off in the panel disappears from the buyer's offer and
//      cannot be ordered at it; a service switched off closes its checkout;
//   4. a campaign is scoped: 20 % on «Тов-баннер, 3 дні» discounts THAT length
//      and leaves 1, 2, 4, 5, 15 and 30 at full price, VIP untouched;
//   5. a campaign for one service never touches another — checked in both
//      directions (Тов-баннер → VIP and VIP → Тов-баннер);
//   6. two overlapping campaigns give ONE discount, the bigger one: the price is
//      `base − max(a, b)`, never `base − a − b`;
//   7. a fixed discount larger than the price makes it free, never negative;
//   8. the window is the clock: a campaign that has not started yet discounts
//      nothing, an ended one discounts nothing, paused discounts nothing — and
//      the base price comes back by itself, with nothing to switch off;
//   9. resume / extend / end move the campaign and the price follows at once;
//  10. a campaign cannot be pointed at another service's lengths (the panel
//      refuses it instead of storing a rule nobody can honour).
//
// db.json is copied and put back byte for byte (see ads-audit-harness.mjs);
// nothing is sent anywhere (TELEGRAM_DISABLE=1).

import { createChecklist, withAuditServer } from './ads-audit-harness.mjs'

const list = createChecklist({
  title: 'РЕКЛАМА › Ціни та акції — матриця',
  lead: `Шість послуг, сім строків Тов-баннера, шість незалежних акцій.
        Кожна обіцянка нижче перевіряється на живому сервері й копії бази.`,
})

const SERVICE_CODES = ['vip', 'top', 'bump', 'highlight', 'site_banner', 'tv_banner']
const TV_TERMS = [1, 2, 3, 4, 5, 15, 30]

const pricesOf = (payload, code) =>
  (payload.tariffs || [])
    .filter((row) => row.serviceCode === code)
    .sort((a, b) => a.days - b.days)
    .map((row) => ({ days: row.days, price: row.price, active: row.active !== false }))

const offerTerms = (offer) => (offer?.terms || []).map((term) => ({ days: term.days, final: term.finalPrice, base: term.basePrice }))

const iso = (offsetMs) => new Date(Date.now() + offsetMs).toISOString()

await withAuditServer(async (ctx) => {
  const token = await ctx.adminToken()

  // -------------------------------------------------------------------------
  list.section('Ціни: шість послуг і сім строків Тов-баннера')
  // -------------------------------------------------------------------------
  const pricing = (await ctx.request('/api/admin/promotion-pricing', { token })).json
  const codes = (pricing.services || []).map((row) => row.code)

  list.check('у прайсі рівно шість рекламних послуг', codes.length === 6, codes.join(', '))
  list.check(
    'це саме VIP, ТОП, підняття, виділення, банери й Тов-баннер',
    SERVICE_CODES.every((code) => codes.includes(code)),
    codes.join(', '),
  )

  const tvBefore = pricesOf(pricing, 'tv_banner')
  const vipBefore = pricesOf(pricing, 'vip')
  list.check(
    'Тов-баннер продається рівно на 1, 2, 3, 4, 5, 15 і 30 днів',
    tvBefore.map((row) => row.days).join(',') === TV_TERMS.join(','),
    tvBefore.map((row) => row.days).join(','),
  )
  list.check(
    'у кожного строку Тов-баннера своя ціна',
    tvBefore.length === 7 && new Set(tvBefore.map((row) => row.price)).size === 7,
    tvBefore.map((row) => `${row.days}=${row.price}`).join(' · '),
  )
  list.check('VIP має власні строки й ціни', vipBefore.length >= 3, vipBefore.map((row) => `${row.days}=${row.price}`).join(' · '))

  // -------------------------------------------------------------------------
  list.section('Незалежність прайсів: одна ціна — один рядок')
  // -------------------------------------------------------------------------
  const bumpTo = tvBefore[2].price + 123
  const patched = await ctx.request('/api/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: {
      enabled: true,
      tariffs: tvBefore.map((row) => ({
        ...row,
        price: row.days === tvBefore[2].days ? bumpTo : row.price,
      })),
    },
  })
  list.check('нова ціна одного строку зберігається', patched.status === 200, patched.text.slice(0, 160))

  const afterPatch = patched.json || {}
  const tvAfter = pricesOf(afterPatch, 'tv_banner')
  const changed = tvAfter.filter((row, index) => row.price !== tvBefore[index].price)
  list.check(
    'змінився рівно один строк Тов-баннера',
    changed.length === 1 && changed[0].days === tvBefore[2].days && changed[0].price === bumpTo,
    tvAfter.map((row) => `${row.days}=${row.price}`).join(' · '),
  )
  list.check(
    'інші п’ять послуг не змінили жодної ціни',
    SERVICE_CODES.filter((code) => code !== 'tv_banner').every(
      (code) => JSON.stringify(pricesOf(afterPatch, code)) === JSON.stringify(pricesOf(pricing, code)),
    ),
    SERVICE_CODES.filter((code) => code !== 'tv_banner').join(', '),
  )

  const offerAfterPatch = (await ctx.request('/api/product-banner/offer')).json
  const patchedTerm = offerTerms(offerAfterPatch.offer).find((row) => row.days === tvBefore[2].days)
  list.check(
    'покупець бачить нову ціну одразу',
    patchedTerm?.base === bumpTo,
    `очікували ${bumpTo}, отримали ${patchedTerm?.base}`,
  )

  // -------------------------------------------------------------------------
  list.section('Вимкнений строк і вимкнена послуга')
  // -------------------------------------------------------------------------
  const sceneBefore = ctx.rowCount('bannerOrders')
  const disabled = await ctx.request('/api/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: {
      enabled: true,
      tariffs: tvAfter.map((row) => ({ ...row, active: row.days !== 2 })),
    },
  })
  list.check('строк «2 дні» можна вимкнути', disabled.status === 200, disabled.text.slice(0, 160))

  const offerDisabled = (await ctx.request('/api/product-banner/offer')).json
  list.check(
    'вимкнений строк зникає з пропозиції покупцю',
    !offerTerms(offerDisabled.offer).some((row) => row.days === 2),
    offerTerms(offerDisabled.offer).map((row) => row.days).join(','),
  )

  const buyDisabled = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: {
      customerName: 'Перевірка Строку',
      phone: '+380631112233',
      email: 'matrix@example.com',
      desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
      targetUrl: 'https://example.com',
      termDays: 2,
      requestId: 'matrix-disabled-2',
    },
  })
  list.check(
    'за вимкненим строком замовити неможливо',
    buyDisabled.status === 400 && /не продається/i.test(buyDisabled.json?.error || ''),
    `${buyDisabled.status} ${buyDisabled.json?.error || ''}`,
  )

  const serviceOff = await ctx.request('/api/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: { enabled: false, tariffs: tvAfter.map((row) => ({ ...row, active: true })) },
  })
  list.check('послугу Тов-баннер можна вимкнути', serviceOff.status === 200 && serviceOff.json?.service?.enabled === false)

  const offerOff = (await ctx.request('/api/product-banner/offer')).json
  list.check('вимкнена послуга не продається', offerOff.offer?.onSale === false)

  const buyOff = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: {
      customerName: 'Перевірка Послуги',
      phone: '+380631112244',
      email: 'matrix2@example.com',
      desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
      targetUrl: 'https://example.com',
      termDays: 3,
      requestId: 'matrix-service-off',
    },
  })
  list.check(
    'із вимкненою послугою оформлення закрите',
    buyOff.status === 400 && /не продається/i.test(buyOff.json?.error || ''),
    `${buyOff.status} ${buyOff.json?.error || ''}`,
  )
  list.check(
    'жодне з відмовлених оформлень не створило замовлення',
    ctx.rowCount('bannerOrders') === sceneBefore,
    `${ctx.rowCount('bannerOrders')} рядків`,
  )

  // Back on sale, with the bumped price, for the campaign checks below.
  await ctx.request('/api/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: { enabled: true, tariffs: tvAfter.map((row) => ({ ...row, active: true })) },
  })
  const priceList = (await ctx.request('/api/admin/promotion-pricing', { token })).json
  const tvLive = pricesOf(priceList, 'tv_banner')
  const vipPrices = pricesOf(priceList, 'vip')
  const termPrice = (days) => tvLive.find((row) => row.days === days).price

  // -------------------------------------------------------------------------
  list.section('Акція: свій строк, своя послуга')
  // -------------------------------------------------------------------------
  const promo = await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Аудит: 20 % на 3 дні',
      discountType: 'percent',
      discountValue: 20,
      planIds: ['tv_banner-3'],
      startsAt: iso(-3600_000),
      endsAt: iso(24 * 3600_000),
    },
  })
  const promoId = promo.json?.promotion?.id
  list.check('акцію створено', promo.status === 201 && Boolean(promoId), promo.text.slice(0, 160))

  const offerPromo = (await ctx.request('/api/product-banner/offer')).json
  const terms = offerTerms(offerPromo.offer)
  const discounted = terms.filter((row) => row.final < row.base)
  list.check(
    'знижка діє рівно на обраний строк',
    discounted.length === 1 && discounted[0].days === 3,
    terms.map((row) => `${row.days}:${row.final}`).join(' · '),
  )
  // The discount is rounded to whole hryvnias and SUBTRACTED from the base price,
  // so the buyer's number is `base − round(base × 20 %)` — one rule, checked here
  // against the arithmetic rather than against a hardcoded figure.
  const twentyPercentOff = termPrice(3) - Math.round((termPrice(3) * 20) / 100)
  list.check(
    'ціна цього строку — рівно −20 %',
    discounted[0]?.final === twentyPercentOff,
    `очікували ${twentyPercentOff}, отримали ${discounted[0]?.final}`,
  )

  const vipQuote = (await ctx.request('/api/ad-promotions/quote?service=vip&days=7')).json
  list.check(
    'акція Тов-баннера не чіпає VIP',
    vipQuote.basePrice === vipQuote.finalPrice && !vipQuote.promotionId,
    `${vipQuote.basePrice} → ${vipQuote.finalPrice}`,
  )

  // The other direction: a VIP campaign must not touch the Тов-баннер.
  const vipPromo = await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'vip',
      title: 'Аудит: 50 % на VIP 7 днів',
      discountType: 'percent',
      discountValue: 50,
      planIds: ['vip-7'],
      startsAt: iso(-3600_000),
      endsAt: iso(24 * 3600_000),
    },
  })
  const vipOfferAfter = (await ctx.request('/api/product-banner/offer')).json
  list.check(
    'акція VIP не змінює жодного строку Тов-баннера',
    JSON.stringify(offerTerms(vipOfferAfter.offer)) === JSON.stringify(terms),
    offerTerms(vipOfferAfter.offer).map((row) => `${row.days}:${row.final}`).join(' · '),
  )
  const vipQuoteAfter = (await ctx.request('/api/ad-promotions/quote?service=vip&days=7')).json
  const vipSeven = vipPrices.find((row) => row.days === 7).price
  list.check(
    'акція VIP діє на своєму строку',
    vipQuoteAfter.finalPrice === vipSeven - Math.round((vipSeven * 50) / 100),
    `${vipQuoteAfter.basePrice} → ${vipQuoteAfter.finalPrice}`,
  )

  // -------------------------------------------------------------------------
  list.section('Одна знижка, а не дві')
  // -------------------------------------------------------------------------
  const second = await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Аудит: 30 % на 3 дні',
      discountType: 'percent',
      discountValue: 30,
      planIds: ['tv_banner-3'],
      startsAt: iso(-3600_000),
      endsAt: iso(12 * 3600_000),
    },
  })
  list.check('другу акцію на той самий строк створено', second.status === 201)
  const secondId = second.json?.promotion?.id

  const both = (await ctx.request('/api/product-banner/offer')).json
  const withBoth = offerTerms(both.offer).find((row) => row.days === 3)
  const expectedBest = termPrice(3) - Math.round(termPrice(3) * 0.3)
  list.check(
    'дві акції на один строк дають ОДНУ знижку — більшу',
    withBoth.final === expectedBest,
    `очікували ${expectedBest}, отримали ${withBoth.final}`,
  )
  list.check(
    'ціна не стала сумою двох знижок',
    withBoth.final !== termPrice(3) - Math.round(termPrice(3) * 0.2) - Math.round(termPrice(3) * 0.3),
    `${termPrice(3)} − 50 % = ${withBoth.final}`,
  )

  const fixed = await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Аудит: −100 000 ₴ на 1 день',
      discountType: 'fixed',
      discountValue: 100000,
      planIds: ['tv_banner-1'],
      startsAt: iso(-3600_000),
      endsAt: iso(3600_000),
    },
  })
  const free = offerTerms((await ctx.request('/api/product-banner/offer')).json.offer).find((row) => row.days === 1)
  list.check(
    'знижка більша за ціну робить строк безкоштовним, а не від’ємним',
    fixed.status === 201 && free.final === 0,
    `ціна ${free?.final}`,
  )

  // -------------------------------------------------------------------------
  list.section('Вікно акції: час вирішує, а не позначка')
  // -------------------------------------------------------------------------
  const scheduled = await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Аудит: завтрашня акція',
      discountType: 'percent',
      discountValue: 90,
      planIds: ['tv_banner-30'],
      startsAt: iso(24 * 3600_000),
      endsAt: iso(48 * 3600_000),
    },
  })
  const beforeStart = offerTerms((await ctx.request('/api/product-banner/offer')).json.offer).find((row) => row.days === 30)
  list.check(
    'акція, що ще не почалася, не дає знижки',
    scheduled.status === 201 && beforeStart.final === beforeStart.base,
    `${beforeStart?.base} → ${beforeStart?.final}`,
  )

  // Pausing ONE campaign must take only ITS discount away. A second campaign on
  // the same length is still running here, so the price has to fall back to the
  // best REMAINING deal, not to the full price and not to both deals at once.
  const pausedId = promoId
  const paused = await ctx.request(`/api/admin/ad-promotions/${pausedId}/pause`, { method: 'POST', token, body: {} })
  const pausedQuote = (await ctx.request('/api/ad-promotions/quote?service=tv_banner&days=3')).json
  const bestRemaining =
    pausedQuote.basePrice - Math.round((pausedQuote.basePrice * 30) / 100)
  list.check(
    'призупинена акція перестає діяти, а друга — ні',
    paused.status === 200 &&
      pausedQuote.promotionId !== pausedId &&
      pausedQuote.finalPrice === bestRemaining,
    `акція в замовленні: ${pausedQuote.promotionId === secondId ? 'друга' : pausedQuote.promotionId || '—'}, ` +
      `ціна ${pausedQuote.basePrice} → ${pausedQuote.finalPrice}, очікували ${bestRemaining}`,
  )

  const resumed = await ctx.request(`/api/admin/ad-promotions/${pausedId}/resume`, { method: 'POST', token, body: {} })
  const resumedQuote = (await ctx.request('/api/ad-promotions/quote?service=tv_banner&days=3')).json
  list.check(
    'відновлена акція знову дає свою знижку',
    resumed.status === 200 && resumedQuote.discountAmount > 0,
    `${resumedQuote.basePrice} → ${resumedQuote.finalPrice}`,
  )

  const beforeExtend = (await ctx.request('/api/admin/ad-promotions', { token })).json.promotions?.find((row) => row.id === pausedId)
  const extended = await ctx.request(`/api/admin/ad-promotions/${pausedId}/extend`, {
    method: 'POST',
    token,
    body: { days: 2 },
  })
  list.check(
    'продовження переносить дату завершення вперед',
    extended.status === 200 &&
      new Date(extended.json?.promotion?.endsAt).getTime() > new Date(beforeExtend?.endsAt).getTime(),
    `${beforeExtend?.endsAt} → ${extended.json?.promotion?.endsAt}`,
  )

  const ended = await ctx.request(`/api/admin/ad-promotions/${pausedId}/end`, { method: 'POST', token, body: {} })
  const endedQuote = (await ctx.request('/api/ad-promotions/quote?service=tv_banner&days=3')).json
  list.check(
    'достроково завершена акція більше не діє',
    ended.status === 200 && endedQuote.promotionId !== pausedId,
    `акція в замовленні: ${endedQuote.promotionId || '—'}`,
  )

  // A campaign whose window ran out while it was stored as active: no cron, the
  // clock alone has to bring the base price back.
  const expired = await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Аудит: акція, що вже минула',
      discountType: 'percent',
      discountValue: 60,
      planIds: ['tv_banner-15'],
      startsAt: iso(-3600_000),
      endsAt: iso(1800_000),
    },
  })
  const expiredId = expired.json?.promotion?.id
  ctx.writeDb((db) => {
    db.adPromotions = (db.adPromotions || []).map((row) =>
      row.id === expiredId ? { ...row, endsAt: iso(-60_000), status: 'active' } : row,
    )
    return db
  })
  const afterWindow = offerTerms((await ctx.request('/api/product-banner/offer')).json.offer).find((row) => row.days === 15)
  list.check(
    'акція, чий час минув, не діє — ціна повернулась сама',
    afterWindow.final === afterWindow.base,
    `${afterWindow?.base} → ${afterWindow?.final}`,
  )

  // -------------------------------------------------------------------------
  list.section('Акцію не можна спрямувати на чужий строк')
  // -------------------------------------------------------------------------
  const foreign = await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Аудит: чужий строк',
      discountType: 'percent',
      discountValue: 10,
      planIds: ['vip-7'],
      startsAt: iso(-3600_000),
      endsAt: iso(3600_000),
    },
  })
  list.check(
    'чужий строк у акції відхилено з поясненням',
    foreign.status === 400 && /строк/i.test(foreign.json?.error || ''),
    `${foreign.status} ${foreign.json?.error || ''}`,
  )

  const badWindow = await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Аудит: кінець раніше за початок',
      discountType: 'percent',
      discountValue: 10,
      planIds: [],
      startsAt: iso(3600_000),
      endsAt: iso(-3600_000),
    },
  })
  list.check(
    'акція, що закінчується раніше, ніж починається, відхилена',
    badWindow.status === 400,
    `${badWindow.status} ${badWindow.json?.error || ''}`,
  )
})

list.finish()
