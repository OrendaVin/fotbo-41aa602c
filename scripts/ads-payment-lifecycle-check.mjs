// РЕКЛАМА › життя одного платежу: від квитанції до вимкненого банера.
//
//   node scripts/ads-payment-lifecycle-check.mjs
//
// The money path has one rule that matters more than the rest — an unpaid order
// shows nothing — so it is walked step by step here, on a live server, against a
// copy of db.json:
//
//   1. the buyer's «Я оплатив(ла)» and the slip do NOT switch the banner on:
//      after them the place is still empty and no banner row exists;
//   2. the slip is a file outside `public/`, it is read back through the owner's
//      door only, and a wrong format is refused instead of stored;
//   3. the owner's confirmation is what activates: exactly ONE banner, starting
//      now and ending exactly N days later, for the amount the order says;
//   4. the same confirmation from «Оплати та квитанції» and from «Замовлення
//      реклами» is one move, not two: a second attempt is refused, no second
//      banner and no second price snapshot appear;
//   5. a rejection needs a written reason, leaves no banner and stores the why;
//   6. an unpaid order cannot be paused, resumed or switched off — the panel has
//      no way to fake a placement;
//   7. a paid placement can be paused and switched off: the public door answers
//      `null` in both cases and the bought term does not move;
//   8. when the paid term runs out the place hides itself, the order reads
//      «термін минув», the journal gets the line ONCE, and the announcement is
//      not repeated on the next read;
//   9. an expired order cannot be brought back by a button — the term is spent.
//
// db.json is copied and restored byte for byte; uploaded slips are deleted.
// Nothing is sent to Telegram (TELEGRAM_DISABLE=1).

import { createChecklist, withAuditServer } from './ads-audit-harness.mjs'

const list = createChecklist({
  title: 'РЕКЛАМА › платіж і розміщення — повний цикл',
  lead: `Оплата, активація рівно на куплений строк, пауза, вимкнення й автоматичне завершення.
        Кожен крок перевіряється і з боку власника, і з боку покупця.`,
})

const DAY = 24 * 60 * 60 * 1000
const MINUTE = 60 * 1000

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  'base64',
)

const orderBody = (overrides = {}) => ({
  customerName: 'ТОВ «Платіж Аудит»',
  phone: '+380632223344',
  email: 'payment-audit@example.com',
  desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  mobileImageUrl: '/uploads/1794154711606-6f2388e3.jpg',
  targetUrl: 'https://example.com/pay',
  termDays: 4,
  ...overrides,
})

await withAuditServer(async (ctx) => {
  const token = await ctx.adminToken()

  const createOrder = async (overrides, requestId) => {
    const answer = await ctx.request('/api/product-banner/orders', {
      method: 'POST',
      body: orderBody({ ...overrides, requestId }),
    })
    return { answer, order: answer.json?.order, key: answer.json?.accessToken }
  }

  const first = await createOrder({}, 'life-1')
  list.check('замовлення створено для перевірки оплати', first.answer.status === 201, first.answer.text.slice(0, 160))
  const number = first.order?.orderNumber
  const orderId = first.order?.id

  // -------------------------------------------------------------------------
  list.section('«Я оплатив» і квитанція не вмикають рекламу')
  // -------------------------------------------------------------------------
  const claim = await ctx.request(`/api/product-banner/orders/${number}/claim`, {
    method: 'POST',
    body: { token: first.key, method: 'card', note: 'Переказ з картки' },
  })
  list.check('покупець може позначити оплату', claim.status === 200, `${claim.status}`)

  const slip = new FormData()
  slip.append('file', new Blob([PNG], { type: 'image/png' }), 'slip.png')
  const uploaded = await ctx.request(
    `/api/product-banner/orders/${number}/receipt?token=${encodeURIComponent(first.key || '')}`,
    { method: 'POST', body: slip },
  )
  list.check('квитанцію прийнято', uploaded.status === 200 && uploaded.json?.receipt?.id, `${uploaded.status}`)

  list.check(
    'після цього на сайті досі немає банера',
    (await ctx.request('/api/product-banner')).json?.banner === null,
  )
  list.check(
    'рядка банера не створено',
    ctx.rowCount('productBanners') === 0,
    `${ctx.rowCount('productBanners')} рядків`,
  )

  const storedReceipt = ctx.readDb().orderReceipts.find((row) => row.orderNumber === number)
  list.check(
    'квитанція лежить поза публічною текою',
    Boolean(storedReceipt) && !String(storedReceipt.fileName || '').includes('/'),
    storedReceipt?.fileName || 'файлу немає',
  )

  const badSlip = new FormData()
  badSlip.append('file', new Blob([Buffer.from('not a receipt')], { type: 'text/plain' }), 'slip.txt')
  const refusedSlip = await ctx.request(
    `/api/product-banner/orders/${number}/receipt?token=${encodeURIComponent(first.key || '')}`,
    { method: 'POST', body: badSlip },
  )
  list.check(
    'файл не того формату відхилено з поясненням',
    refusedSlip.status === 400 && /формат/i.test(refusedSlip.json?.error || ''),
    `${refusedSlip.status} ${refusedSlip.json?.error || ''}`,
  )

  // -------------------------------------------------------------------------
  list.section('Черга оплат бачить платіж і його квитанцію')
  // -------------------------------------------------------------------------
  const queue = await ctx.request('/api/admin/ads-payments', { token })
  const paymentRow = (queue.json?.payments || []).find((row) => String(row.orderNumber) === String(number))
  list.check(
    'платіж є в черзі «Оплати та квитанції»',
    queue.status === 200 && Boolean(paymentRow),
    `${queue.status}`,
  )
  list.check(
    'у черзі видно суму замовлення й квитанцію',
    paymentRow?.amount === first.order?.totalPrice && Boolean(paymentRow?.receipt),
    `${paymentRow?.amount} ₴, квитанція: ${paymentRow?.receipt ? 'є' : 'немає'}`,
  )
  list.check(
    'без входу квитанція не відкривається',
    (await ctx.request(`/api/admin/ads-payments/${paymentRow?.id}/receipt`)).status === 401,
  )
  const receiptFile = await ctx.request(`/api/admin/ads-payments/${paymentRow?.id}/receipt`, { token })
  list.check(
    'власник відкриває квитанцію як зображення',
    receiptFile.status === 200 && String(receiptFile.headers['content-type'] || '').startsWith('image/'),
    `${receiptFile.status} ${receiptFile.headers['content-type']}`,
  )

  // -------------------------------------------------------------------------
  list.section('Підтвердження оплати — і тільки воно — вмикає банер')
  // -------------------------------------------------------------------------
  const confirmedAt = Date.now()
  const confirm = await ctx.request(`/api/admin/ads-payments/${paymentRow?.id}/confirm`, {
    method: 'POST',
    token,
    body: {},
  })
  list.check('оплату підтверджено з черги оплат', confirm.status === 200, confirm.text.slice(0, 160))

  const bannersAfter = ctx.readDb().productBanners
  const banner = bannersAfter[0]
  list.check('створено рівно один банер', bannersAfter.length === 1, `${bannersAfter.length} рядків`)
  list.check(
    'банер прив’язаний до замовлення й показує макети покупця',
    banner?.orderId === orderId &&
      banner?.imageDesktopUrl === orderBody().desktopImageUrl &&
      banner?.imageMobileUrl === orderBody().mobileImageUrl &&
      banner?.linkUrl === orderBody().targetUrl,
    `${banner?.imageDesktopUrl} | ${banner?.linkUrl}`,
  )
  const startedAt = new Date(banner?.startsAt).getTime()
  const endsAt = new Date(banner?.endsAt).getTime()
  list.check(
    'показ починається підтвердженням платежу',
    Math.abs(startedAt - confirmedAt) < 2 * MINUTE,
    `${banner?.startsAt} проти ${new Date(confirmedAt).toISOString()}`,
  )
  list.check(
    'показ триває рівно куплений строк',
    Math.abs(endsAt - startedAt - 4 * DAY) < 2 * MINUTE,
    `${((endsAt - startedAt) / DAY).toFixed(3)} діб`,
  )
  list.check(
    'у банері збережено фактично оплачену суму',
    banner?.pricePaid === first.order?.totalPrice,
    `${banner?.pricePaid} проти ${first.order?.totalPrice}`,
  )

  const publicBanner = (await ctx.request('/api/product-banner')).json?.banner
  list.check(
    'банер з’явився на сторінках оголошень',
    publicBanner?.id === banner?.id && Boolean(publicBanner?.endsAt),
    publicBanner ? `до ${publicBanner.endsAt}` : 'банера немає',
  )

  const orderAfter = ctx.readDb().bannerOrders.find((row) => row.id === orderId)
  list.check(
    'замовлення стало оплаченим і активним',
    Boolean(orderAfter?.paidAt) && orderAfter?.status === 'active',
    `${orderAfter?.status}, paidAt ${orderAfter?.paidAt || '—'}`,
  )
  list.check(
    'квитанцію схвалено разом з оплатою',
    ctx.readDb().orderReceipts.find((row) => row.orderNumber === number)?.status === 'approved',
  )

  // -------------------------------------------------------------------------
  list.section('Одна оплата — одна активація')
  // -------------------------------------------------------------------------
  const second = await ctx.request(`/api/admin/ads-payments/${paymentRow?.id}/confirm`, {
    method: 'POST',
    token,
    body: {},
  })
  list.check(
    'повторне підтвердження відхилено',
    second.status === 400,
    `${second.status} ${second.json?.error || ''}`,
  )
  const again = await ctx.request(`/api/admin/ad-orders/${orderId}/action`, {
    method: 'POST',
    token,
    body: { action: 'confirm_payment' },
  })
  list.check(
    'і з черги замовлень теж — «вже підтверджено»',
    again.status === 400,
    `${again.status} ${again.json?.error || ''}`,
  )
  list.check('другого банера не з’явилось', ctx.rowCount('productBanners') === 1)
  list.check(
    'знімок ціни один, а не два',
    ctx.readDb().adOrderPriceSnapshots.filter((row) => row.orderId === orderId).length === 1,
    `${ctx.readDb().adOrderPriceSnapshots.filter((row) => row.orderId === orderId).length} знімків`,
  )

  // -------------------------------------------------------------------------
  list.section('Пауза, вимкнення й повернення показу')
  // -------------------------------------------------------------------------
  const paused = await ctx.request(`/api/admin/ad-orders/${orderId}/action`, {
    method: 'POST',
    token,
    body: { action: 'pause', note: 'Перевірка паузи' },
  })
  list.check('показ можна призупинити', paused.status === 200, `${paused.status} ${paused.json?.error || ''}`)
  list.check('на паузі сайт нічого не показує', (await ctx.request('/api/product-banner')).json?.banner === null)

  const pausedOrder = ctx.readDb().bannerOrders.find((row) => row.id === orderId)
  list.check(
    'пауза не змінює куплений строк',
    pausedOrder?.endsAt === orderAfter?.endsAt,
    `${pausedOrder?.endsAt}`,
  )

  const resumed = await ctx.request(`/api/admin/ad-orders/${orderId}/action`, {
    method: 'POST',
    token,
    body: { action: 'resume' },
  })
  list.check(
    'показ можна повернути',
    resumed.status === 200 && (await ctx.request('/api/product-banner')).json?.banner?.id === banner?.id,
    `${resumed.status}`,
  )

  const disabled = await ctx.request(`/api/admin/ad-orders/${orderId}/action`, {
    method: 'POST',
    token,
    body: { action: 'disable', note: 'Перевірка вимкнення' },
  })
  list.check(
    'розміщення можна вимкнути остаточно',
    disabled.status === 200 && (await ctx.request('/api/product-banner')).json?.banner === null,
    `${disabled.status}`,
  )
  await ctx.request(`/api/admin/ad-orders/${orderId}/action`, { method: 'POST', token, body: { action: 'resume' } })

  // -------------------------------------------------------------------------
  list.section('Неоплачене замовлення не можна ввімкнути руками')
  // -------------------------------------------------------------------------
  const unpaid = await createOrder({ phone: '+380632225566', email: 'unpaid@example.com' }, 'life-2')
  const unpaidId = unpaid.order?.id
  const unpaidActions = {}
  for (const action of ['pause', 'resume', 'disable']) {
    const answer = await ctx.request(`/api/admin/ad-orders/${unpaidId}/action`, {
      method: 'POST',
      token,
      body: { action },
    })
    unpaidActions[action] = `${answer.status} ${answer.json?.error || ''}`.trim()
  }
  list.check(
    'пауза, відновлення й вимкнення неоплаченого замовлення відхилені',
    Object.values(unpaidActions).every((line) => line.startsWith('400')),
    JSON.stringify(unpaidActions),
  )
  list.check(
    'банерів усе ще один — неоплачене нічого не додало',
    ctx.rowCount('productBanners') === 1,
    `${ctx.rowCount('productBanners')} рядків`,
  )

  // -------------------------------------------------------------------------
  list.section('Відмова в оплаті')
  // -------------------------------------------------------------------------
  const unpaidQueue = (await ctx.request('/api/admin/ads-payments', { token })).json
  const unpaidRow = (unpaidQueue?.payments || []).find((row) => String(row.orderNumber) === String(unpaid.order?.orderNumber))
  const noReason = await ctx.request(`/api/admin/ads-payments/${unpaidRow?.id}/reject`, {
    method: 'POST',
    token,
    body: {},
  })
  list.check(
    'відхилити без причини неможливо',
    noReason.status === 400 && /причину/i.test(noReason.json?.error || ''),
    `${noReason.status} ${noReason.json?.error || ''}`,
  )

  const rejected = await ctx.request(`/api/admin/ads-payments/${unpaidRow?.id}/reject`, {
    method: 'POST',
    token,
    body: { reason: 'Оплати не надійшло' },
  })
  list.check('відмова з причиною зберігається', rejected.status === 200, `${rejected.status}`)
  const rejectedOrder = ctx.readDb().bannerOrders.find((row) => row.id === unpaidId)
  list.check(
    'відмовлене замовлення закрите з причиною',
    rejectedOrder?.status === 'rejected' && rejectedOrder?.rejectReason === 'Оплати не надійшло',
    `${rejectedOrder?.status} · ${rejectedOrder?.rejectReason}`,
  )
  list.check(
    'після відмови банерів усе ще один',
    ctx.rowCount('productBanners') === 1,
    `${ctx.rowCount('productBanners')} рядків`,
  )

  // -------------------------------------------------------------------------
  list.section('Строк минув — показ зникає сам')
  // -------------------------------------------------------------------------
  const past = Date.now() - DAY
  ctx.writeDb((db) => {
    db.bannerOrders = (db.bannerOrders || []).map((row) =>
      row.id === orderId
        ? { ...row, status: 'active', startsAt: new Date(past - 4 * DAY).toISOString(), endsAt: new Date(past).toISOString() }
        : row,
    )
    db.productBanners = (db.productBanners || []).map((row) =>
      row.orderId === orderId
        ? { ...row, startsAt: new Date(past - 4 * DAY).toISOString(), endsAt: new Date(past).toISOString(), enabled: true }
        : row,
    )
    return db
  })

  list.check(
    'із простроченим строком сайт не показує нічого',
    (await ctx.request('/api/product-banner')).json?.banner === null,
  )

  const expiredEvents = () =>
    ctx.readDb().adOrderEvents.filter((row) => row.orderId === orderId && row.action === 'expired').length

  await ctx.request('/api/admin/ad-orders', { token })
  const firstSweep = expiredEvents()
  const statusAfterSweep = ctx.readDb().bannerOrders.find((row) => row.id === orderId)?.status
  await ctx.request('/api/admin/ad-orders', { token })
  const secondSweep = expiredEvents()

  list.check('замовлення перейшло в «термін минув»', statusAfterSweep === 'expired', String(statusAfterSweep))
  list.check('у журналі рівно один рядок про завершення', firstSweep === 1 && secondSweep === 1, `${firstSweep} / ${secondSweep}`)
  list.check(
    'про завершення повідомлено один раз',
    ctx.readDb().bannerOrders.find((row) => row.id === orderId)?.expiresNotifiedAt !== '',
  )

  const revive = await ctx.request(`/api/admin/ad-orders/${orderId}/action`, {
    method: 'POST',
    token,
    body: { action: 'resume' },
  })
  list.check(
    'прострочене розміщення не можна повернути кнопкою',
    revive.status === 400 && /минув/i.test(revive.json?.error || ''),
    `${revive.status} ${revive.json?.error || ''}`,
  )

  // -------------------------------------------------------------------------
  list.section('Історія замовлення')
  // -------------------------------------------------------------------------
  const story = ctx.readDb().adOrderEvents.filter((row) => row.orderId === orderId).map((row) => row.action)
  list.check(
    'у журналі замовлення є створення, квитанція, оплата, пауза, відновлення й завершення',
    ['created', 'receipt', 'paid', 'paused', 'resumed', 'expired'].every((action) => story.includes(action)),
    story.join(' → '),
  )
  list.check(
    'журнал не переписується — кожен рядок має власний id',
    new Set(ctx.readDb().adOrderEvents.map((row) => row.id)).size === ctx.readDb().adOrderEvents.length,
  )
})

list.finish()
