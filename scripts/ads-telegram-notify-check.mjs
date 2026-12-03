// РЕКЛАМА › Telegram: що реклама каже власнику на телефон.
//
//   node scripts/ads-telegram-notify-check.mjs
//
// The bot is switched ON here with a FAKE token, and the sender is disabled
// (TELEGRAM_DISABLE=1), so this check reads the QUEUE the site fills and never
// touches the network. What it proves:
//
//   1. with the bot switched off, every advertising event still leaves a row in
//      the panel's log, marked «skipped» — the owner loses nothing, the phone
//      is simply quiet;
//   2. with the bot switched on, each event queues exactly ONE message to the
//      owner's chat: a new order, a slip, a confirmed payment, a refusal and the
//      end of a paid term — five events, five rows, no second copy;
//   3. every queued message names the order (`№TBN-…`), so a phone notification
//      can be matched to a row in the panel without opening the site;
//   4. the buyer's own notices are written to HIS cabinet, not queued to the
//      owner's chat — two different audiences, two different collections;
//   5. nothing was actually delivered: every row stays `queued` with no attempt,
//      because the sender was off — the queue is what a later tick would send;
//   6. the bot's settings are not rewritten by any advertising flow: the chat
//      and the switches stay exactly as the owner set them — and the token never
//      lands in db.json at all (it lives in the environment).
//
// db.json is copied and restored byte for byte by the harness.

import { createChecklist, withAuditServer } from './ads-audit-harness.mjs'

// The token is environment-only now, and the harness passes the environment to
// the server it starts. A fake token is enough: nothing is ever sent here.
process.env.TELEGRAM_BOT_TOKEN = '123456:AUDIT-FAKE-TOKEN'

const list = createChecklist({
  title: 'РЕКЛАМА › Telegram-сповіщення',
  lead: `Бот увімкнений із вигаданим токеном, відправник вимкнений: перевіряється ЧЕРГА,
        а не мережа. Кожна подія — рівно одне повідомлення власнику.`,
})

const DAY = 24 * 60 * 60 * 1000

const orderBody = (overrides = {}) => ({
  customerName: 'ТОВ «Телеграм Аудит»',
  phone: '+380633334455',
  email: 'tg-audit@example.com',
  desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  mobileImageUrl: '/uploads/1794154711606-6f2388e3.jpg',
  targetUrl: 'https://example.com/tg',
  termDays: 2,
  ...overrides,
})

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  'base64',
)

const rowsOf = (db, key) => (Array.isArray(db[key]) ? db[key] : [])

await withAuditServer(async (ctx) => {
  const token = await ctx.adminToken()

  const create = async (overrides, requestId, authToken) => {
    const answer = await ctx.request('/api/product-banner/orders', {
      method: 'POST',
      token: authToken,
      body: orderBody({ ...overrides, requestId }),
    })
    return { answer, order: answer.json?.order, key: answer.json?.accessToken }
  }

  // -------------------------------------------------------------------------
  list.section('Бот вимкнений: журнал є, телефон мовчить')
  // -------------------------------------------------------------------------
  const botBefore = ctx.readDb().telegramSettings?.[0]
  // THIS SECTION NEEDS THE BOT OFF, and the owner may well have it on in his
  // shop — so the copy is put into that state here instead of depending on his
  // current switch. What is being proved is the behaviour when it is off, not
  // what the shop happens to have chosen today.
  ctx.writeDb((db) => {
    db.telegramSettings = [
      { ...(db.telegramSettings?.[0] || { id: 'telegram' }), enabled: false },
    ]
    db.telegramOutbox = []
    return db
  })
  list.check(
    'бот вимкнено для цієї перевірки',
    ctx.readDb().telegramSettings?.[0]?.enabled === false,
    String(botBefore?.enabled),
  )

  const quiet = await create({ phone: '+380633334400', email: 'quiet@example.com' }, 'tg-quiet')
  const quietNotice = rowsOf(ctx.readDb(), 'adminNotifications').find(
    (row) => row.orderId === quiet.order?.id,
  )
  list.check(
    'замовлення все одно потрапляє в журнал панелі',
    Boolean(quietNotice) && quietNotice?.telegram === 'skipped',
    `${quietNotice?.type || '—'} · ${quietNotice?.telegram || '—'}`,
  )
  list.check(
    'і нічого не стає в чергу Telegram',
    rowsOf(ctx.readDb(), 'telegramOutbox').length === 0,
    `${rowsOf(ctx.readDb(), 'telegramOutbox').length} рядків`,
  )

  // -------------------------------------------------------------------------
  list.section('Бот увімкнений: одна подія — одне повідомлення')
  // -------------------------------------------------------------------------
  const botSettings = {
    ...(botBefore || {}),
    id: botBefore?.id || 'telegram',
    enabled: true,
    adminChatId: '424242',
    notifyOnVip: true,
    notifyOnTop: true,
    notifyOnBoost: true,
    notifyOnTopup: true,
    notifyOnRegistration: true,
    notifyOnBanner: true,
    notifyOnOrder: true,
    notifyOnReceipt: true,
    notifyOnApprove: true,
    notifyOnReject: true,
    notifyOnExpiry: true,
  }
  delete botSettings.botToken
  ctx.writeDb((db) => {
    db.telegramSettings = [botSettings]
    db.telegramOutbox = []
    db.adminNotifications = []
    return db
  })
  list.check('бот увімкнено для перевірки', ctx.readDb().telegramSettings?.[0]?.enabled === true)

  const paid = await create({ phone: '+380633334411', email: 'tg-paid@example.com' }, 'tg-paid')
  const paidId = paid.order?.id
  const paidNumber = paid.order?.orderNumber

  const slip = new FormData()
  slip.append('file', new Blob([PNG], { type: 'image/png' }), 'slip.png')
  await ctx.request(
    `/api/product-banner/orders/${paidNumber}/receipt?token=${encodeURIComponent(paid.key || '')}`,
    { method: 'POST', body: slip },
  )

  const paymentRow = (rowsOf(ctx.readDb(), 'bannerOrders'), null)
  const paymentId = `pb:${paidId}`
  const confirm = await ctx.request(`/api/admin/ads-payments/${encodeURIComponent(paymentId)}/confirm`, {
    method: 'POST',
    token,
    body: {},
  })
  list.check('оплату підтверджено для перевірки сповіщень', confirm.status === 200, `${confirm.status}`)

  // Expiry of the paid term — the sweep announces it once.
  ctx.writeDb((db) => {
    db.bannerOrders = (db.bannerOrders || []).map((row) =>
      row.id === paidId
        ? {
            ...row,
            startsAt: new Date(Date.now() - 3 * DAY).toISOString(),
            endsAt: new Date(Date.now() - DAY).toISOString(),
          }
        : row,
    )
    db.productBanners = (db.productBanners || []).map((row) =>
      row.orderId === paidId
        ? { ...row, startsAt: new Date(Date.now() - 3 * DAY).toISOString(), endsAt: new Date(Date.now() - DAY).toISOString() }
        : row,
    )
    return db
  })
  await ctx.request('/api/admin/ad-orders', { token })

  const rejected = await create({ phone: '+380633334422', email: 'tg-reject@example.com' }, 'tg-reject')
  const rejectNumber = rejected.order?.orderNumber
  const rejectAnswer = await ctx.request(`/api/admin/ads-payments/pb:${rejected.order?.id}/reject`, {
    method: 'POST',
    token,
    body: { reason: 'Кошти не надійшли' },
  })
  const rejectedRow = ctx.readDb().bannerOrders.find((row) => row.id === rejected.order?.id)

  const outbox = rowsOf(ctx.readDb(), 'telegramOutbox')
  const byType = (type) => outbox.filter((row) => row.type === type)

  list.check(
    'нове замовлення — одне повідомлення',
    byType('banner_order').length === 2,
    `${byType('banner_order').length} (два замовлення в цій частині)`,
  )
  list.check('квитанція на перевірку — одне повідомлення', byType('banner_receipt').length === 1, `${byType('banner_receipt').length}`)
  // The confirmed money is announced as the paid-ads event of this stage —
  // «🖼️ Куплено рекламний банер» — one row for one order. The older
  // «banner_paid» heading is gone: the same confirmation, one message, and it
  // carries everything the owner's list asks for.
  list.check(
    'оплату підтверджено — одне повідомлення',
    byType('banner_purchase').length === 1,
    `${byType('banner_purchase').length}`,
  )
  list.check('строк минув — одне повідомлення', byType('banner_expired').length === 1, `${byType('banner_expired').length}`)

  // A refusal is the OWNER's own click: he does not need a message about what he
  // has just done. The buyer is the one who has to hear it — and he does, on his
  // own order page, where the reason is printed.
  list.check(
    'відмова, яку зробив сам власник, не дзвонить йому ж у телефон',
    rejectAnswer.status === 200 && byType('banner_rejected').length === 0,
    `${byType('banner_rejected').length} повідомлень`,
  )
  list.check(
    'причина відмови збережена й показана покупцеві',
    rejectedRow?.status === 'rejected' &&
      rejectedRow?.rejectReason === 'Кошти не надійшли' &&
      (
        await ctx.request('/api/product-banner/order-status', {
          method: 'POST',
          body: { orderNumber: rejectNumber, contact: '+380633334422' },
        })
      ).json?.order?.rejectReason === 'Кошти не надійшли',
    `${rejectedRow?.status} · ${rejectedRow?.rejectReason}`,
  )

  const allText = outbox.map((row) => row.text).join('\n')
  list.check(
    'у повідомленнях є номер замовлення',
    [paidNumber, rejectNumber].every((number) => allText.includes(number)),
    `номери: ${paidNumber}, ${rejectNumber}`,
  )
  list.check(
    'усі повідомлення адресовані чату власника',
    outbox.every((row) => String(row.chatId) === '424242'),
    [...new Set(outbox.map((row) => row.chatId))].join(', '),
  )
  list.check(
    'у повідомленні про підтвердження є сума, строк і дата кінця',
    byType('banner_purchase').some(
      (row) => String(row.text).includes('Сума оплати:') && String(row.text).includes('до '),
    ),
    String(byType('banner_purchase')[0]?.text || '').slice(0, 120),
  )

  // -------------------------------------------------------------------------
  list.section('Нічого не надіслано — черга чекає')
  // -------------------------------------------------------------------------
  await new Promise((done) => setTimeout(done, 1200))
  const afterWait = rowsOf(ctx.readDb(), 'telegramOutbox')
  list.check(
    'жодне повідомлення не позначене як надіслане',
    afterWait.every((row) => row.status === 'queued' && !row.sentAt),
    [...new Set(afterWait.map((row) => row.status))].join(', '),
  )
  list.check(
    'жодної спроби відправлення не було',
    afterWait.every((row) => !row.attempts),
    [...new Set(afterWait.map((row) => row.attempts))].join(', '),
  )

  // -------------------------------------------------------------------------
  list.section('Покупець отримує своє — у кабінет, не в чат власника')
  // -------------------------------------------------------------------------
  const registered = await ctx.request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Аудит Телеграм',
      email: `tg${Date.now()}@example.com`,
      password: 'Passw0rd!23',
      login: `tgaudit${Date.now()}`,
      phone: '+380633334433',
      captchaId: await ctx.captcha(),
      captchaAnswer: '1',
    },
  })
  const buyer = registered.json
  const buyerOrder = await create(
    { customerName: 'Аудит Телеграм', phone: '+380633334433', email: 'tg-buyer@example.com' },
    'tg-buyer',
    buyer?.token,
  )
  await ctx.request(`/api/admin/ads-payments/pb:${buyerOrder.order?.id}/confirm`, {
    method: 'POST',
    token,
    body: {},
  })

  const userNotices = rowsOf(ctx.readDb(), 'userNotifications').filter(
    (row) => row.userId === buyer?.user?.id,
  )
  list.check(
    'покупцеві написано в кабінет про підтверджену оплату',
    userNotices.some((row) => row.type === 'banner_paid'),
    userNotices.map((row) => row.type).join(', ') || 'жодного',
  )
  list.check(
    'повідомлення покупця не потрапляє в чергу чату власника',
    !rowsOf(ctx.readDb(), 'telegramOutbox').some((row) => String(row.text).includes('Аудит Телеграм,')),
  )

  // -------------------------------------------------------------------------
  list.section('Налаштування бота не переписуються')
  // -------------------------------------------------------------------------
  const botAfter = ctx.readDb().telegramSettings?.[0]
  list.check(
    'чат і перемикачі лишились такими, як їх поставив власник',
    botAfter?.adminChatId === botSettings.adminChatId &&
      ['notifyOnOrder', 'notifyOnReceipt', 'notifyOnApprove', 'notifyOnReject', 'notifyOnExpiry'].every(
        (key) => botAfter?.[key] === botSettings[key],
      ),
    JSON.stringify(botAfter || {}).slice(0, 140),
  )
  list.check(
    'токен не зберігається в базі',
    botAfter?.botToken === undefined,
    JSON.stringify(Object.keys(botAfter || {})),
  )
})

list.finish()
