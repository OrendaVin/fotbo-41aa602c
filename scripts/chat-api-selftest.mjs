// Self-test for the buyer ↔ seller chat data layer (task 1 of the messaging
// repair). It exercises the REAL server on a spare port with real accounts,
// real shops and real listings — and then puts db.json back exactly as it found
// it, so the owner's data never keeps a single test row behind.
//
//   node scripts/chat-api-selftest.mjs
//
// What it proves, in the order the customer meets it:
//   1. a thread is identified by seller + buyer + LISTING, so two ads of one shop
//      are two conversations and opening the same ad twice creates nothing new;
//   2. the seller of a thread is resolved from the LISTING on the server — a
//      browser cannot point a thread at a shop it made up;
//   3. a listing the site published itself (no shop) is answered by the
//      marketplace, flagged platform: true;
//   4. only the two sides of a thread (and the owner) can read it;
//   5. messages are filtered, stored, counted as unread for the other side and
//      stamped as read when that side opens the thread;
//   6. the price of the listing travels with the thread, so the list can say
//      WHICH ad a conversation is about.

import { readFileSync, writeFileSync, copyFileSync, existsSync, unlinkSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DB = join(ROOT, 'db.json')
const BACKUP = join(ROOT, 'tmp', 'chat-selftest-db.json')
const PORT = 3997
const BASE = `http://127.0.0.1:${PORT}`

process.env.PORT = String(PORT)

let failures = 0
const step = (name, ok, extra = '') => {
  if (!ok) failures += 1
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${!ok && extra ? ` — ${extra}` : ''}`)
}
const section = (title) => console.log(`\n${title}`)

// --- the pure identity module ------------------------------------------------
section('[1] Ідентичність діалогу (src/lib/chatIdentity.js)')
const identity = await import(pathToFileURL(join(ROOT, 'src/lib/chatIdentity.js')).href)
const {
  findThread,
  listingIdOf,
  messagePreview,
  canRevealPhone,
  buildThread,
  sellerDisplayName,
} = identity

{
  const legacy = { id: 'a', sellerId: 's1', buyerId: 'b1', productId: 'l1', createdAt: '2024-01-01' }
  step('стара нитка (productId) читається як listingId', listingIdOf(legacy) === 'l1')
  step(
    'та сама пара + те саме оголошення = та сама нитка',
    findThread([legacy], { sellerId: 's1', buyerId: 'b1', listingId: 'l1' }) === legacy
  )
  step(
    'те саме оголошення + інший покупець = інша нитка',
    findThread([legacy], { sellerId: 's1', buyerId: 'b2', listingId: 'l1' }) === null
  )
  step(
    'інше оголошення того ж магазину = інша нитка',
    findThread([legacy], { sellerId: 's1', buyerId: 'b1', listingId: 'l2' }) === null
  )
  step(
    'нитка про магазин загалом знаходиться знову',
    findThread([{ ...legacy, id: 'g1', productId: '', listingId: '' }], { sellerId: 's1', buyerId: 'b1' })?.id === 'g1'
  )
  step(
    'сторінка магазину не підхоплює нитку про конкретне оголошення',
    findThread([legacy], { sellerId: 's1', buyerId: 'b1' }) === null
  )
  const twin = { ...legacy, id: 'a2', createdAt: '2025-01-01' }
  step(
    'з двох однакових ниток обидві сторони бачать ту саму (найстаршу)',
    findThread([twin, legacy], { sellerId: 's1', buyerId: 'b1', listingId: 'l1' }).id === 'a'
  )

  const built = buildThread({
    id: 'c1',
    sellerId: 's1',
    buyerId: 'b1',
    buyerName: 'Покупець',
    listing: { id: 'l9', name: 'Amazon paleta 2', price: 61480, images: ['/uploads/a.jpg'] },
    now: '2025-02-02T00:00:00.000Z',
  })
  step('нова нитка несе і listingId, і старий productId', built.listingId === 'l9' && built.productId === 'l9')
  step('нова нитка зберігає назву, фото й ціну оголошення', built.listingTitle === 'Amazon paleta 2' && built.listingImageUrl === '/uploads/a.jpg' && built.listingPrice === 61480)
  step('нова нитка стартує без непрочитаних', built.buyerUnread === 0 && built.sellerUnread === 0)
  step('прев’ю фото-повідомлення', messagePreview({ media: [{ type: 'image' }] }) === '📷 Фото')
  step('прев’ю відео-повідомлення', messagePreview({ media: [{ type: 'video' }] }) === '🎬 Відео')
  step('прев’ю тексту', messagePreview({ text: '  Добрий день  ' }) === 'Добрий день')

  step('телефон показуємо, коли продавець дозволив', canRevealPhone({ listing: { attr_contactPhone: '+380501112233' }, seller: {} }) === true)
  step('прихований телефон не показуємо', canRevealPhone({ listing: { attr_contactPhone: '+380501112233', attr_showPhone: 'false' }, seller: {} }) === false)
  step('без номера показувати нічого', canRevealPhone({ listing: {}, seller: {} }) === false)
  step('номер магазину — запасний варіант', canRevealPhone({ listing: {}, seller: { phone: '+380671112233' } }) === true)
  step('нитка про оголошення сайту підписана брендом', sellerDisplayName({ platform: true }, { name: 'Артем' }) === identity.PLATFORM_CHAT_NAME)
}

// --- the live server ---------------------------------------------------------
section('[2] Живий сервер: два акаунти, два оголошення')

// Every row the test creates is rolled back by restoring this copy.
copyFileSync(DB, BACKUP)
const originalDb = readFileSync(DB, 'utf8')

const call = async (path, { method = 'GET', body, token } = {}) => {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await res.json().catch(() => null)
  return { status: res.status, data }
}

const solve = (question) => {
  const text = String(question || '')
  if (!/\d/.test(text)) return '1'
  const [a, op, b] = text.split(' ')
  return String(op === '×' ? Number(a) * Number(b) : Number(a) + Number(b))
}
const captcha = async () => {
  const { data } = await call('/captcha')
  return { captchaId: data.id, captchaAnswer: solve(data.question) }
}

const stamp = Date.now()
const register = async (label) => {
  const cap = await captcha()
  const { status, data } = await call('/auth/register', {
    method: 'POST',
    body: {
      name: label,
      email: `chat-selftest-${stamp}-${label.length}@example.com`,
      password: 'Chat-Selftest-2026!',
      ...cap,
    },
  })
  if (status !== 201) throw new Error(`register ${label}: ${status} ${JSON.stringify(data)}`)
  return { token: data.token, user: data.user }
}

const adminPassword = JSON.parse(readFileSync(join(ROOT, 'admin.config.json'), 'utf8')).password

let server = null
try {
  await import(pathToFileURL(join(ROOT, 'server.js')).href)
  // The listener is started by server.js itself; wait until it answers.
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const probe = await fetch(`${BASE}/api/auth/settings`)
      if (probe.ok) break
    } catch {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }

  const admin = await call('/admin/login', {
    method: 'POST',
    body: { password: adminPassword, ...(await captcha()) },
  })
  step('вхід власника в панель', admin.status === 200 && Boolean(admin.data?.token), `${admin.status}`)
  const adminToken = admin.data?.token

  const sellerAccount = await register('Тестовий Продавець Маркет')
  const buyerAccount = await register('Тестовий Покупець Маркет')
  const strangerAccount = await register('Сторонній Тест Маркет')
  step('три акаунти створено', Boolean(sellerAccount.token && buyerAccount.token && strangerAccount.token))

  const shop = await call('/seller/register', {
    method: 'POST',
    token: sellerAccount.token,
    body: { name: `Чат-тест ${stamp}`, phone: '+380 50 111 22 33', city: 'Київ', ...(await captcha()) },
  })
  step('заявка магазину', shop.status === 201, `${shop.status}`)
  const shopId = shop.data?.seller?.id

  const approved = await call(`/admin/sellers/${shopId}/status`, {
    method: 'POST',
    token: adminToken,
    body: { status: 'approved' },
  })
  step('власник підтвердив магазин', approved.status === 200 && approved.data?.status === 'approved')

  const makeListing = async (name) => {
    const res = await call('/seller/products', {
      method: 'POST',
      token: sellerAccount.token,
      body: {
        collection: 'electronics',
        name,
        price: 1500,
        description: 'Тестове оголошення для перевірки чату. Стан новий, повний комплект.',
        city: 'Київ',
      },
    })
    return res
  }

  const firstListing = await makeListing(`Тест чату A ${stamp}`)
  const secondListing = await makeListing(`Тест чату B ${stamp}`)
  step('продавець створив два оголошення', firstListing.status === 201 && secondListing.status === 201, `${firstListing.status}/${secondListing.status}`)
  const listingA = firstListing.data?.id
  const listingB = secondListing.data?.id
  const sellerUserName = sellerAccount.user?.name

  // --- opening a thread ------------------------------------------------------
  section('[3] Відкриття діалогу покупцем')
  const openA = await call('/chat/conversations', {
    method: 'POST',
    token: buyerAccount.token,
    body: { listingId: listingA },
  })
  step('нитка про оголошення створена', openA.status === 201, `${openA.status} ${JSON.stringify(openA.data)}`)
  step('продавця взято з оголошення', openA.data?.sellerId === shopId)
  step('нитка прив’язана до оголошення', openA.data?.listingId === listingA && openA.data?.productId === listingA)
  step('нитка зберігає назву оголошення', String(openA.data?.listingTitle || '').includes('Тест чату A'))
  step('нитка не є «платформною»', openA.data?.platform === false)
  step('у відповіді є саме оголошення', openA.data?.listing?.id === listingA && Number(openA.data?.listing?.price) === 1500)

  const againA = await call('/chat/conversations', {
    method: 'POST',
    token: buyerAccount.token,
    body: { listingId: listingA },
  })
  step('повторне відкриття тієї ж нитки не створює другу', againA.data?.id === openA.data?.id)

  const openB = await call('/chat/conversations', {
    method: 'POST',
    token: buyerAccount.token,
    body: { listingId: listingB },
  })
  step('друге оголошення того ж магазину — ОКРЕМИЙ діалог', openB.status === 201 && openB.data?.id !== openA.data?.id)
  step('друга нитка прив’язана до другого оголошення', openB.data?.listingId === listingB)

  // A browser that lies about the seller must not get away with it.
  const otherShop = await call('/sellers').catch(() => null)
  const foreignShopId = (otherShop?.data || []).find((s) => String(s.id) !== String(shopId))?.id
  const spoof = await call('/chat/conversations', {
    method: 'POST',
    token: buyerAccount.token,
    body: { sellerId: foreignShopId, listingId: listingB },
  })
  step('підміна продавця не працює: продавець = власник оголошення', spoof.data?.sellerId === shopId, `${spoof.data?.sellerId}`)

  const missing = await call('/chat/conversations', {
    method: 'POST',
    token: buyerAccount.token,
    body: { listingId: 'no-such-listing-id' },
  })
  step('неіснуюче оголошення — 404', missing.status === 404)

  const selfChat = await call('/chat/conversations', {
    method: 'POST',
    token: sellerAccount.token,
    body: { listingId: listingA },
  })
  step('продавець не може писати сам собі', selfChat.status === 400)

  const shopThread = await call('/chat/conversations', {
    method: 'POST',
    token: buyerAccount.token,
    body: { sellerId: shopId },
  })
  step(
    'нитка про магазин — окрема, не про конкретне оголошення',
    shopThread.status === 201 && shopThread.data?.id !== openA.data?.id && shopThread.data?.listingId === '',
    `${shopThread.status}`
  )
  const shopThreadAgain = await call('/chat/conversations', {
    method: 'POST',
    token: buyerAccount.token,
    body: { sellerId: shopId },
  })
  step('повторне відкриття нитки про магазин не створює другу', shopThreadAgain.data?.id === shopThread.data?.id)

  const guest = await call('/chat/conversations', { method: 'POST', body: { listingId: listingA } })
  step('гість без акаунта — 401', guest.status === 401)

  // --- a listing the site published itself -----------------------------------
  section('[4] Оголошення без магазину (публікує сам сайт)')
  const siteListingId = JSON.parse(originalDb).boxes?.find((row) => !row.sellerId)?.id
  if (siteListingId) {
    const siteThread = await call('/chat/conversations', {
      method: 'POST',
      token: buyerAccount.token,
      body: { listingId: siteListingId },
    })
    step('нитка про оголошення сайту відкривається', siteThread.status === 201, `${siteThread.status} ${JSON.stringify(siteThread.data)}`)
    step('її позначено як платформну', siteThread.data?.platform === true)
    step('у неї є реальний продавець-акаунт', Boolean(siteThread.data?.sellerId))
  }

  // --- messages --------------------------------------------------------------
  section('[5] Повідомлення, фільтр, непрочитані')
  const threadId = openA.data?.id
  const sent = await call(`/chat/conversations/${threadId}/messages`, {
    method: 'POST',
    token: buyerAccount.token,
    body: { text: 'Добрий день! Чи є товар у наявності? Мій номер +380 67 123 45 67' },
  })
  step('покупець написав', sent.status === 201, `${sent.status}`)
  step('номер телефону вирізано з повідомлення', !/\+?\d(?:[\s\-()]?\d){8,}/.test(sent.data?.message?.text || ''), sent.data?.message?.text)
  step('повідомлення позначене як вичищене', sent.data?.message?.blocked === true)
  step('у повідомленні є listingId', sent.data?.message?.listingId === listingA)
  step('у продавця з’явився непрочитаний', Number(sent.data?.conversation?.sellerUnread) === 1)

  const sellerList = await call('/chat/conversations', { token: sellerAccount.token })
  const sellerRow = (sellerList.data || []).find((row) => String(row.id) === String(threadId))
  step('продавець бачить нитку у своєму списку', Boolean(sellerRow))
  step('продавець бачить ім’я покупця', sellerRow?.buyerName === buyerAccount.user?.name, sellerRow?.buyerName)
  step('продавець бачить, про яке оголошення мова', sellerRow?.listing?.id === listingA && String(sellerRow?.listing?.title || '').includes('Тест чату A'))
  step('роль у списку — продавець', sellerRow?.viewerRole === 'seller')
  step('непрочитаний рахується для продавця', Number(sellerRow?.unread) === 1)

  const buyerList = await call('/chat/conversations', { token: buyerAccount.token })
  const buyerRow = (buyerList.data || []).find((row) => String(row.id) === String(threadId))
  step('покупець бачить продавця за назвою магазину', buyerRow?.sellerName === shop.data?.seller?.name, buyerRow?.sellerName)
  step('у покупця дві нитки про оголошення + одна про сам магазин', (buyerList.data || []).filter((r) => String(r.sellerId) === String(shopId)).length === 3)
  step('покупець не бачить нитку як продавець', buyerRow?.viewerRole === 'buyer')

  // --- access ----------------------------------------------------------------
  section('[6] Доступ до чужого діалогу')
  const threadRead = await call(`/chat/conversations/${threadId}/messages`, { token: buyerAccount.token })
  step('покупець читає свою нитку', threadRead.status === 200)
  step('у відповіді є оголошення', threadRead.data?.listing?.id === listingA)
  step('повідомлення збережене', (threadRead.data?.messages || []).length === 1)
  step('у відповіді є співрозмовник', threadRead.data?.counterpart?.role === 'seller')

  const strangerRead = await call(`/chat/conversations/${threadId}/messages`, { token: strangerAccount.token })
  step('сторонній користувач не читає чужий діалог', strangerRead.status === 403, `${strangerRead.status}`)

  const strangerWrite = await call(`/chat/conversations/${threadId}/messages`, {
    method: 'POST',
    token: strangerAccount.token,
    body: { text: 'Чуже повідомлення' },
  })
  step('сторонній не пише в чужий діалог', strangerWrite.status === 403)

  const strangerList = await call('/chat/conversations', { token: strangerAccount.token })
  step('сторонній не бачить чужих ниток у списку', (strangerList.data || []).length === 0)

  const guestRead = await call(`/chat/conversations/${threadId}/messages`)
  step('без входу діалог не читається', guestRead.status === 403 || guestRead.status === 401, `${guestRead.status}`)

  const adminRead = await call(`/chat/conversations/${threadId}/messages`, { token: adminToken })
  step('власник сайту читає будь-який діалог', adminRead.status === 200)

  // --- the seller answers ----------------------------------------------------
  section('[7] Відповідь продавця і позначка «прочитано»')
  const reply = await call(`/chat/conversations/${threadId}/messages`, {
    method: 'POST',
    token: sellerAccount.token,
    body: { text: 'Добрий день! Так, є в наявності. Напишіть, будь ласка, деталі тут.' },
  })
  step('продавець відповів', reply.status === 201)
  step('у покупця з’явився непрочитаний', Number(reply.data?.conversation?.buyerUnread) === 1)
  step('підпис продавця — назва магазину', reply.data?.message?.senderName === shop.data?.seller?.name, reply.data?.message?.senderName)

  const read = await call(`/chat/conversations/${threadId}/read`, {
    method: 'POST',
    token: buyerAccount.token,
    body: {},
  })
  step('покупець відкрив нитку — непрочитаних немає', Number(read.data?.buyerUnread) === 0)

  const afterRead = await call(`/chat/conversations/${threadId}/messages`, { token: buyerAccount.token })
  const sellerMessage = (afterRead.data?.messages || []).find((m) => m.senderRole === 'seller')
  step('відповідь продавця позначена прочитаною', Boolean(sellerMessage?.readAt))
  step('реакція на повідомлення працює', (await call(`/chat/conversations/${threadId}/messages/${sellerMessage?.id}/react`, {
    method: 'POST',
    token: buyerAccount.token,
    body: { emoji: '👍' },
  })).status === 200)

  // --- history ---------------------------------------------------------------
  const history = await call(`/chat/conversations/${threadId}/messages`, { token: sellerAccount.token })
  step('історія збережена для обох сторін', (history.data?.messages || []).length === 2)
  step('продавець бачить, хто покупець', history.data?.counterpart?.role === 'buyer')

  // --- the owner's audit view ------------------------------------------------
  const adminChats = await call('/admin/chats', { token: adminToken })
  const adminRow = (adminChats.data || []).find((row) => String(row.id) === String(threadId))
  step('у панелі власника нитка має оголошення', adminRow?.listing?.id === listingA)
  step('у панелі власника видно обидві сторони', Boolean(adminRow?.buyerName) && Boolean(adminRow?.sellerName))
} catch (error) {
  failures += 1
  console.log(`\n  ✗ ПЕРЕВІРКА ВПАЛА: ${error?.stack || error?.message || error}`)
} finally {
  // Put db.json back byte for byte: no test account, shop, listing, message or
  // reaction can survive this run.
  writeFileSync(DB, originalDb)
  const restored = readFileSync(DB, 'utf8') === originalDb
  console.log(`\n${restored ? '  ✓' : '  ✗'} db.json відновлено до стану до перевірки`)
  if (!restored) failures += 1
  if (existsSync(BACKUP)) unlinkSync(BACKUP)
  console.log(`\n${failures === 0 ? 'УСЕ ПРОЙДЕНО' : `ПРОВАЛЕНО: ${failures}`}`)
  process.exit(failures === 0 ? 0 : 1)
}

void server
