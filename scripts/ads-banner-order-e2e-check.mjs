// РЕКЛАМА › Тов-баннер: оформлення гостем і покупцем з акаунта.
//
//   node scripts/ads-banner-order-e2e-check.mjs
//
// The place is sold to two kinds of buyer, and both paths are walked here on a
// live server against a copy of db.json:
//
//   1. A GUEST orders without any account: name/company, phone, e-mail, two
//      pictures, a link and a length. The answer carries an order number and an
//      access key — the panel's own sign-in is never involved;
//   2. the stored order keeps EVERY field the form sent, and the price it was
//      quoted: base price, the campaign, the discount, the total;
//   3. an unpaid order shows NOTHING on the site — no banner record is written
//      and the public door answers `banner: null`;
//   4. the buyer's own lookups work — number + phone, number + e-mail — and a
//      wrong contact gets the same refusal as an unknown number, so the form
//      cannot be used to fish for other people's orders;
//   5. a double submission (same requestId, or the same buyer, length and
//      picture within ten minutes) is ONE order, not two;
//   6. a registered buyer's order lands on his own account: it is in the cabinet
//      (`/api/me/banner-orders` and «Моя реклама»), and another account gets
//      «не знайдено» — the same answer as for a number that does not exist;
//   7. changing the price list afterwards does not rewrite an order that already
//      exists: the buyer was quoted one amount and the order still says it;
//   8. the order is priced by the server, never by the browser: a length that is
//      not on sale is refused, and the total always equals base − discount.
//
// db.json is copied and restored byte for byte by the harness (a failed run
// leaves no test order behind); nothing is sent to Telegram.

import { createChecklist, withAuditServer } from './ads-audit-harness.mjs'

const list = createChecklist({
  title: 'РЕКЛАМА › Тов-баннер — замовлення гостем і з акаунта',
  lead: `Два покупці, одна послуга. Перевіряється те, що бачить і отримує кожен із них,
        і те, що при цьому потрапляє в базу.`,
})

const iso = (offsetMs) => new Date(Date.now() + offsetMs).toISOString()

const orderBody = (overrides = {}) => ({
  customerName: 'ТОВ «Аудит Плюс»',
  phone: '+380631112233',
  email: 'guest-audit@example.com',
  desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  mobileImageUrl: '/uploads/1794154711606-6f2388e3.jpg',
  targetUrl: 'https://example.com/audit',
  termDays: 3,
  ...overrides,
})

await withAuditServer(async (ctx) => {
  const token = await ctx.adminToken()

  // THE OWNER'S RUNNING CAMPAIGNS ARE PARKED IN THE COPY. He may have a deal on
  // this very length (he does — «Безкоштовно» on 3 days), and a −100 % deal would
  // swallow the −20 % this run creates: the frozen price could then not be told
  // apart from a zero-price order, and the «unpaid shows nothing» promise below
  // would be tested against a campaign-covered order instead. Pausing them here
  // touches only the copy — the harness puts db.json back byte for byte.
  ctx.writeDb((db) => {
    db.adPromotions = (db.adPromotions || []).map((row) => ({
      ...row,
      status: row.status === 'ended' ? 'ended' : 'paused',
      endedEarly: false,
      endedAt: '',
    }))
    return db
  })

  // A campaign on the length the guest is about to buy, so the frozen price can
  // be checked against a real discount rather than a made-up one.
  const pricing = (await ctx.request('/api/admin/promotion-pricing', { token })).json
  const tvPrices = (pricing.tariffs || [])
    .filter((row) => row.serviceCode === 'tv_banner')
    .sort((a, b) => a.days - b.days)
  const threeDay = tvPrices.find((row) => row.days === 3)

  const promo = await ctx.request('/api/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Аудит: −20 % на 3 дні',
      discountType: 'percent',
      discountValue: 20,
      planIds: ['tv_banner-3'],
      startsAt: iso(-3600_000),
      endsAt: iso(48 * 3600_000),
    },
  })
  list.check('акція на обраний строк створена', promo.status === 201, promo.text.slice(0, 160))

  const offer = (await ctx.request('/api/product-banner/offer')).json
  const offerTerm = (offer.offer?.terms || []).find((term) => term.days === 3)
  list.check(
    'покупець бачить звичайну ціну, акційну, економію та дату кінця акції',
    Boolean(offerTerm) &&
      offerTerm.basePrice === threeDay.price &&
      offerTerm.finalPrice < offerTerm.basePrice &&
      offerTerm.discountAmount === offerTerm.basePrice - offerTerm.finalPrice &&
      Boolean(offerTerm.endsLabel),
    `base ${offerTerm?.basePrice}, final ${offerTerm?.finalPrice}, ends «${offerTerm?.endsLabel}»`,
  )

  // -------------------------------------------------------------------------
  list.section('Гість без реєстрації')
  // -------------------------------------------------------------------------
  const ordersBefore = ctx.rowCount('bannerOrders')
  const guest = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: orderBody({ requestId: 'audit-guest-1' }),
  })
  const guestOrder = guest.json?.order
  list.check('гість оформлює замовлення без входу й реєстрації', guest.status === 201, `${guest.status} ${guest.text.slice(0, 160)}`)
  list.check(
    'замовлення отримало власний номер',
    /^[A-Z]{2,4}-\d{4,}$/.test(String(guestOrder?.orderNumber || '')),
    String(guestOrder?.orderNumber),
  )
  list.check('гість отримав ключ доступу до свого замовлення', Boolean(guest.json?.accessToken))

  const stored = ctx.readDb().bannerOrders.find((row) => row.id === guestOrder?.id)
  const digits = (value) => String(value || '').replace(/\D/g, '')
  list.check(
    'у замовленні збережено ім’я, телефон і пошту замовника',
    stored?.customerName === orderBody().customerName &&
      digits(stored?.phone) === digits(orderBody().phone) &&
      stored?.email === orderBody().email,
    `${stored?.customerName} · ${stored?.phone} · ${stored?.email}`,
  )
  list.check(
    'у замовленні збережено обидва макети й посилання переходу',
    stored?.desktopImageUrl === orderBody().desktopImageUrl &&
      stored?.mobileImageUrl === orderBody().mobileImageUrl &&
      stored?.targetUrl === orderBody().targetUrl,
    `${stored?.desktopImageUrl} | ${stored?.mobileImageUrl} | ${stored?.targetUrl}`,
  )
  list.check('строк розміщення — той, що обрав покупець', stored?.termDays === 3, String(stored?.termDays))
  list.check(
    'сума = звичайна ціна − знижка, і все це збережено',
    stored?.basePrice === threeDay.price &&
      stored?.totalPrice === threeDay.price - Math.round((threeDay.price * 20) / 100) &&
      stored?.discountAmount === stored.basePrice - stored.totalPrice,
    `${stored?.basePrice} − ${stored?.discountAmount} = ${stored?.totalPrice}`,
  )
  list.check(
    'у замовленні зафіксовано назву акції, за якою продано',
    stored?.promotionId === promo.json?.promotion?.id && stored?.promotionTitle === 'Аудит: −20 % на 3 дні',
    `${stored?.promotionTitle || '—'}`,
  )
  list.check(
    'знімок ціни збережено окремо від прайсу',
    Boolean(stored?.priceSnapshot) &&
      stored.priceSnapshot.finalPrice === stored.totalPrice &&
      stored.priceSnapshot.promotionId === stored.promotionId,
    JSON.stringify(stored?.priceSnapshot || {}).slice(0, 120),
  )

  // -------------------------------------------------------------------------
  list.section('Неоплачене замовлення нічого не показує')
  // -------------------------------------------------------------------------
  const publicBanner = (await ctx.request('/api/product-banner')).json
  list.check('на сайті немає банера до підтвердження оплати', publicBanner?.banner === null, JSON.stringify(publicBanner?.banner))
  list.check(
    'жодного рядка банера не створено',
    ctx.rowCount('productBanners') === 0,
    `${ctx.rowCount('productBanners')} рядків`,
  )

  // -------------------------------------------------------------------------
  list.section('Гість перевіряє стан за номером і контактом')
  // -------------------------------------------------------------------------
  const byPhone = await ctx.request('/api/product-banner/order-status', {
    method: 'POST',
    body: { orderNumber: guestOrder.orderNumber, contact: '+380631112233' },
  })
  list.check(
    'номер + телефон відкривають замовлення',
    byPhone.status === 200 && byPhone.json?.order?.orderNumber === guestOrder.orderNumber,
    `${byPhone.status}`,
  )

  const byEmail = await ctx.request('/api/product-banner/order-status', {
    method: 'POST',
    body: { orderNumber: guestOrder.orderNumber, contact: orderBody().email.toUpperCase() },
  })
  list.check('номер + пошта теж відкривають замовлення (регістр не важливий)', byEmail.status === 200, `${byEmail.status}`)

  const wrongContact = await ctx.request('/api/product-banner/order-status', {
    method: 'POST',
    body: { orderNumber: guestOrder.orderNumber, contact: '+380630000000' },
  })
  const unknownNumber = await ctx.request('/api/product-banner/order-status', {
    method: 'POST',
    body: { orderNumber: 'TBN-999999', contact: '+380631112233' },
  })
  list.check(
    'чужий контакт і неіснуючий номер дають одну й ту саму відмову',
    wrongContact.status === 404 &&
      unknownNumber.status === 404 &&
      wrongContact.json?.error === unknownNumber.json?.error,
    `${wrongContact.status}/${unknownNumber.status}`,
  )

  // -------------------------------------------------------------------------
  list.section('Повторна відправка не створює друге замовлення')
  // -------------------------------------------------------------------------
  const repeat = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: orderBody({ requestId: 'audit-guest-1' }),
  })
  list.check(
    'той самий requestId — те саме замовлення',
    repeat.status === 200 &&
      repeat.json?.reused === true &&
      repeat.json?.order?.orderNumber === guestOrder.orderNumber,
    `${repeat.status} ${repeat.json?.order?.orderNumber}`,
  )

  const nearDuplicate = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: orderBody({ requestId: '' }),
  })
  list.check(
    'те саме замовлення без requestId протягом 10 хвилин теж не дублюється',
    nearDuplicate.json?.order?.orderNumber === guestOrder.orderNumber,
    `${nearDuplicate.status} ${nearDuplicate.json?.order?.orderNumber}`,
  )
  list.check(
    'у базі досі одне замовлення',
    ctx.rowCount('bannerOrders') === ordersBefore + 1,
    `${ctx.rowCount('bannerOrders')} рядків`,
  )

  // -------------------------------------------------------------------------
  list.section('Покупець із акаунтом')
  // -------------------------------------------------------------------------
  const register = async (name, phone, slug) => {
    const answer = await ctx.request('/api/auth/register', {
      method: 'POST',
      body: {
        name,
        email: `${slug}${Date.now()}@example.com`,
        password: 'Passw0rd!23',
        login: `${slug}${Date.now()}`,
        phone,
        captchaId: await ctx.captcha(),
        captchaAnswer: '1',
      },
    })
    return answer.json
  }

  const buyer = await register('Аудит Покупець', '+380671112233', 'auditbuyer')
  const stranger = await register('Аудит Інший', '+380671114455', 'auditother')
  list.check(
    'два покупці зареєстровані для перевірки',
    Boolean(buyer?.token) && Boolean(stranger?.token),
    `${buyer?.error || ''} ${stranger?.error || ''}`.trim(),
  )

  const userOrder = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    token: buyer.token,
    body: orderBody({
      customerName: 'Аудит Покупець',
      phone: '+380671112233',
      email: 'buyer-audit@example.com',
      termDays: 5,
      requestId: 'audit-user-1',
    }),
  })
  const userOrderRow = userOrder.json?.order
  list.check('покупець з акаунта оформлює замовлення', userOrder.status === 201, `${userOrder.status}`)
  list.check(
    'замовлення прив’язане до акаунта покупця',
    Boolean(userOrderRow?.userId) && userOrderRow.userId === buyer.user?.id,
    `${userOrderRow?.userId} vs ${buyer.user?.id}`,
  )
  list.check(
    'номер другого замовлення інший',
    userOrderRow?.orderNumber && userOrderRow.orderNumber !== guestOrder.orderNumber,
    `${guestOrder.orderNumber} / ${userOrderRow?.orderNumber}`,
  )

  const cabinet = await ctx.request('/api/me/banner-orders', { token: buyer.token })
  list.check(
    'замовлення видно в кабінеті покупця',
    cabinet.status === 200 &&
      (cabinet.json?.orders || []).some((row) => row.orderNumber === userOrderRow.orderNumber),
    `${cabinet.status} · ${(cabinet.json?.orders || []).length} замовлень`,
  )
  list.check(
    'гість не бачить кабінетних замовлень',
    (await ctx.request('/api/me/banner-orders')).status === 401,
  )

  const myAds = await ctx.request('/api/me/ads', { token: buyer.token })
  const myAdRow = (myAds.json?.orders || []).find((row) => row.orderNumber === userOrderRow.orderNumber)
  list.check(
    '«Моя реклама» показує це замовлення зі строком, сумою й датою кінця',
    Boolean(myAdRow) &&
      myAdRow.termDays === 5 &&
      myAdRow.totalAmount === userOrderRow.totalPrice &&
      myAdRow.paymentStatus === 'unpaid',
    myAdRow ? `${myAdRow.serviceLabel} · ${myAdRow.termDays} дн · ${myAdRow.totalAmount} ₴ · ${myAdRow.paymentStatus}` : 'рядка немає',
  )
  list.check(
    '«Моя реклама» не показує чужих замовлень',
    !(myAds.json?.orders || []).some((row) => row.orderNumber === guestOrder.orderNumber),
  )

  const foreign = await ctx.request(`/api/me/ads/${userOrderRow.id}`, { token: stranger.token })
  list.check(
    'чуже замовлення з акаунта не відкривається — «не знайдено»',
    foreign.status === 404,
    `${foreign.status} ${foreign.json?.error || ''}`,
  )
  list.check(
    '«Моя реклама» без входу закрита',
    (await ctx.request('/api/me/ads')).status === 401,
  )

  // -------------------------------------------------------------------------
  list.section('Прайс змінився — замовлення ні')
  // -------------------------------------------------------------------------
  const patched = await ctx.request('/api/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: {
      enabled: true,
      tariffs: tvPrices.map((row) => ({ ...row, price: row.price + 500 })),
    },
  })
  list.check('ціну Тов-баннера змінено після замовлення', patched.status === 200)

  const reRead = await ctx.request(
    `/api/product-banner/orders/${guestOrder.orderNumber}?token=${encodeURIComponent(guest.json.accessToken)}`,
  )
  list.check(
    'уже оформлене замовлення зберегло свою суму',
    reRead.json?.order?.totalPrice === stored.totalPrice,
    `${reRead.json?.order?.totalPrice} замість ${stored.totalPrice}`,
  )

  const freshOffer = (await ctx.request('/api/product-banner/offer')).json
  const freshTerm = (freshOffer.offer?.terms || []).find((term) => term.days === 3)
  list.check(
    'а нове замовлення рахується за новим прайсом',
    freshTerm?.basePrice === threeDay.price + 500,
    `${freshTerm?.basePrice} замість ${threeDay.price + 500}`,
  )

  // -------------------------------------------------------------------------
  list.section('Ціну вирішує сервер, а не форма')
  // -------------------------------------------------------------------------
  const notSold = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: orderBody({ phone: '+380631119999', email: 'n@example.com', termDays: 9, requestId: 'audit-9' }),
  })
  list.check(
    'строк, якого немає в прайсі, відхилено',
    notSold.status === 400 && /не продається/i.test(notSold.json?.error || ''),
    `${notSold.status} ${notSold.json?.error || ''}`,
  )

  const fakePrice = await ctx.request('/api/product-banner/orders', {
    method: 'POST',
    body: orderBody({
      phone: '+380631118888',
      email: 'price@example.com',
      requestId: 'audit-price',
      totalPrice: 1,
      basePrice: 1,
      discountAmount: 0,
    }),
  })
  const fakeRow = ctx.readDb().bannerOrders.find((row) => row.id === fakePrice.json?.order?.id)
  list.check(
    'сума з форми ігнорується — ціну ставить сервер',
    fakePrice.status === 201 && fakeRow?.basePrice === threeDay.price + 500,
    `база ${fakeRow?.basePrice}, сума ${fakeRow?.totalPrice}`,
  )
})

list.finish()
