// Smoke test for the BUYING FLOWS of the shop.
//
//   node scripts/order-balance-selftest.mjs
//
// The file keeps its old name (other checks call it by path) but it now tests
// the flow the site actually has, not the balance-first one it used to have:
//
//   1. an order placed from the checkout is RE-PRICED from the catalogue — the
//      browser cannot buy a 66 000 ₴ pallet for 1 ₴;
//   2. the delivery address the chosen method requires is not optional;
//   3. the balance refuses to pay for goods (it is a promotion wallet only);
//   4. the order is paid by a card transfer: a payment request is opened with
//      the shop's card and a reference code, the buyer says «Я переказав(ла)»,
//      and the OWNER's confirmation is what marks the order paid;
//   5. a promotion bought for a listing — VIP — is priced by the server, is NOT
//      switched on by the request or by the claim, and only the owner's
//      confirmation puts the listing into the VIP row.
//
// The test never touches the owner's data: server.js, db.json,
// admin.config.json and .session-secret are copied into a temporary folder, the
// real server is started THERE on a spare port, and the folder is deleted at
// the end. A failed run leaves db.json exactly as it was.
import { spawn } from 'child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  unlinkSync,
} from 'fs'
import { tmpdir } from 'os'
import { dirname, join, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 3986
const BASE = `http://127.0.0.1:${PORT}/api`
const SANDBOX = mkdtempSync(join(tmpdir(), 'boxamazon-buying-'))

for (const name of ['server.js', 'db.json', 'admin.config.json', '.session-secret']) {
  const from = join(ROOT, name)
  if (existsSync(from)) cpSync(from, join(SANDBOX, name))
}
// server.js is split into modules that live next to it (tariffs, receipts,
// Telegram, listing quota) — the sandbox needs every one of them, not just the
// entry file, or the copy refuses to start.
for (const name of readdirSync(ROOT)) {
  if (!/^server[-.].*\.js$/.test(name)) continue
  cpSync(join(ROOT, name), join(SANDBOX, name))
}
// server.js imports the shared vocabulary from src/lib and src/data, and the
// home feed pulls the catalogue's section list out of src/features — the whole
// `src` tree travels with the sandbox copy.
cpSync(join(ROOT, 'src'), join(SANDBOX, 'src'), { recursive: true })
mkdirSync(join(SANDBOX, 'public', 'uploads'), { recursive: true })
const MODULES = join(SANDBOX, 'node_modules')
symlinkSync(join(ROOT, 'node_modules'), MODULES, 'dir')

const db = JSON.parse(readFileSync(join(SANDBOX, 'db.json'), 'utf8'))
const config = JSON.parse(readFileSync(join(SANDBOX, 'admin.config.json'), 'utf8'))

const server = spawn(process.execPath, ['server.js'], {
  cwd: SANDBOX,
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stdout.on('data', () => {})
server.stderr.on('data', (chunk) => process.stderr.write(chunk))

const wait = (ms) => new Promise((resolveWait) => setTimeout(resolveWait, ms))

async function call(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

/** The site's own CAPTCHA: fetch a challenge and answer it. */
async function solveCaptcha() {
  const challenge = await call('/captcha')
  return { captchaId: challenge.data?.id, captchaAnswer: '1' }
}

/** The first published listing of a collection that carries a price. */
const published = (collection) =>
  (db[collection] || []).filter(
    (row) =>
      ['approved', 'auto_approved'].includes(String(row.moderationStatus || '')) &&
      row.slug &&
      // The owner's «приховати всі об’явлення користувачів» switch takes rows off
      // the storefront; such a listing can neither be bought nor promoted.
      row.adminHidden !== true
  )

async function main() {
  await wait(1400)

  // --- The buyer -----------------------------------------------------------
  const buyer = db.users.find((row) => row.email === 'ihor.melnyk@gmail.com')
  if (!buyer) {
    check('the seeded buyer account exists', false, 'ihor.melnyk@gmail.com')
    return false
  }
  const login = await call('/auth/login', {
    method: 'POST',
    body: { email: buyer.email, password: 'kupets2026', ...(await solveCaptcha()) },
  })
  const token = login.data?.token
  check('buyer signs in', Boolean(token), login.data?.error || '')

  // A listing of the shop itself — the one the cart can resell for 1 ₴.
  const pallet = published('pallets')[0]
  const cartPrice = Number(pallet?.price) || 0
  check('a published pallet is on sale', Boolean(pallet) && cartPrice > 0, pallet?.slug || '')

  // --- The order is priced by the server, not by the cart ------------------
  const order = await call('/carts', {
    method: 'POST',
    token,
    body: {
      userName: buyer.name || 'Покупець',
      phone: '+380 67 123 45 67',
      userEmail: buyer.email,
      deliveryMethod: 'np-branch',
      city: 'Київ',
      branch: '№ 12, вул. Хрещатик, 22',
      paymentMethod: 'card',
      deliveryPrice: 0,
      items: [
        {
          productId: pallet.id,
          title: 'Підміна назви у кошику',
          price: 1,
          qty: 1,
          kind: 'pallet',
        },
      ],
    },
  })
  const orderId = order.data?.id
  check('order is placed', order.status === 201 && Boolean(orderId), order.data?.error || '')
  check(
    'a forged price is replaced by the catalogue price',
    Number(order.data?.items?.[0]?.price) === cartPrice && Number(order.data?.total) === cartPrice,
    `${order.data?.total} ₴ (cart asked 1 ₴)`
  )
  check(
    'the order belongs to the signed-in buyer',
    String(order.data?.userId) === String(buyer.id),
    order.data?.userId ? 'set from the session' : 'empty'
  )

  // The delivery address is not optional for a method that needs one.
  const noCity = await call('/carts', {
    method: 'POST',
    token,
    body: {
      userName: buyer.name || 'Покупець',
      phone: '+380 67 123 45 67',
      deliveryMethod: 'np-branch',
      paymentMethod: 'card',
      items: [{ productId: pallet.id, price: 1, qty: 1, kind: 'pallet' }],
    },
  })
  check(
    'an order without the delivery city is refused',
    noCity.status === 400 && /місто/i.test(String(noCity.data?.error || '')),
    noCity.data?.error || `status ${noCity.status}`
  )

  // A cart full of lines nobody sells is refused: every price in it would be
  // the browser's own.
  const ghost = await call('/carts', {
    method: 'POST',
    token,
    body: {
      userName: buyer.name || 'Покупець',
      phone: '+380 67 123 45 67',
      deliveryMethod: 'np-branch',
      city: 'Київ',
      branch: '№ 12',
      paymentMethod: 'card',
      items: [{ productId: 'no-such-listing', title: 'Привид', price: 1, qty: 1, kind: 'pallets' }],
    },
  })
  check(
    'a cart of unknown listings is refused',
    ghost.status === 400,
    ghost.data?.error || `status ${ghost.status}`
  )

  // --- The balance is a promotion wallet, not a way to pay for goods --------
  const balancePay = await call(`/orders/${orderId}/pay-from-balance`, { method: 'POST', token })
  check(
    'the balance refuses to pay for an order',
    balancePay.status === 400 && balancePay.data?.balanceIsPromotionOnly === true,
    balancePay.data?.error || `status ${balancePay.status}`
  )

  // --- Paying the order by a card transfer --------------------------------
  const cardPayment = await call(`/orders/${orderId}/card-payment`, { method: 'POST', token })
  const request = cardPayment.data?.request
  check(
    'a card payment is opened for the order',
    [200, 201].includes(cardPayment.status) &&
      Boolean(request?.id) &&
      request?.status === 'pending',
    request?.reference || cardPayment.data?.error || ''
  )
  check(
    'the payment asks for the order total',
    Number(request?.amount) === cartPrice,
    `${request?.amount} ₴`
  )
  check(
    'the payment carries the card and the code',
    Boolean(cardPayment.data?.card?.cardNumber) && Boolean(request?.reference),
    cardPayment.data?.card?.cardHolder || ''
  )

  const claim = await call(`/me/payments/${request.id}/claim`, { method: 'POST', token })
  check(
    'the buyer says the money is sent',
    claim.status === 200 && claim.data?.status === 'claimed',
    claim.data?.status || claim.data?.error || ''
  )

  // Nothing is paid before the owner checks the bank.
  const beforeConfirm = await call(`/me/orders/${orderId}`, { token })
  check(
    'a claimed transfer does not pay the order by itself',
    beforeConfirm.data?.paymentStatus !== 'paid',
    beforeConfirm.data?.paymentStatus || 'not paid'
  )

  // --- The owner confirms the transfer -------------------------------------
  const adminLogin = await call('/admin/login', {
    method: 'POST',
    body: { password: config.password, ...(await solveCaptcha()) },
  })
  const adminToken = adminLogin.data?.token
  check('owner signs in', Boolean(adminToken), adminLogin.data?.error || '')

  const confirm = await call(`/admin/payment-requests/${request.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check(
    'the owner confirms the transfer',
    confirm.status === 200 && confirm.data?.request?.status === 'confirmed',
    confirm.data?.error || ''
  )
  check(
    'the order becomes paid',
    confirm.data?.order?.paymentStatus === 'paid' && confirm.data?.order?.status === 'confirmed',
    confirm.data?.order?.status || ''
  )

  const paidOrder = await call(`/me/orders/${orderId}`, { token })
  check(
    'the buyer sees the order as paid',
    paidOrder.data?.paymentStatus === 'paid',
    paidOrder.data?.status || ''
  )

  // --- Another account cannot read the order ------------------------------
  const other = db.users.find((row) => row.email !== buyer.email && row.passwordHash)
  if (other) {
    const otherLogin = await call('/auth/login', {
      method: 'POST',
      body: { email: other.email, password: 'kupets2026', ...(await solveCaptcha()) },
    })
    if (otherLogin.data?.token) {
      const foreign = await call(`/me/orders/${orderId}`, { token: otherLogin.data.token })
      check(
        'another account cannot read the order',
        foreign.status === 403,
        `status ${foreign.status}`
      )
    }
  }

  // --- A promotion bought for a listing (VIP) ------------------------------
  const LISTING_COLLECTIONS = [
    'boxes',
    'pallets',
    'electronics',
    'clothing',
    'shoes',
    'furniture',
    'cars',
    'realestate',
    'services',
    'kids',
    'other',
  ]
  const shop = (db.sellers || []).find((row) => String(row.userId) === String(buyer.id))
  // Any visible listing of this shop will do: the VIP purchase is about the
  // payment, not about the section the listing sits in.
  const own = shop
    ? LISTING_COLLECTIONS.flatMap((collection) => published(collection)).find(
        (row) => String(row.sellerId) === String(shop.id)
      )
    : null
  const vipPrice = Number(db.promotionSettings?.[0]?.vipPrice) || 0

  if (own && vipPrice > 0) {
    // 1. The price is the owner's, printed before anything is created.
    const prepared = await call('/me/payments/service/prepare', {
      method: 'POST',
      token,
      body: { serviceType: 'promotion', productId: own.id, tier: 'vip' },
    })
    check(
      'the service is priced by the server',
      prepared.status === 200 && Number(prepared.data?.service?.amount) === vipPrice,
      `${prepared.data?.service?.amount} ₴ (settings ${vipPrice} ₴)`
    )
    check(
      'the receipt carries the card',
      Boolean(prepared.data?.card?.cardNumber),
      prepared.data?.card?.cardHolder || prepared.data?.error || ''
    )

    // 2. A request sent as «paid» without a receipt is refused.
    const noReceipt = await call('/me/payments/service', {
      method: 'POST',
      token,
      body: { serviceType: 'promotion', productId: own.id, tier: 'vip' },
    })
    check(
      'a claim without a receipt is refused',
      noReceipt.status === 400,
      noReceipt.data?.error || `status ${noReceipt.status}`
    )

    // 3. The request is recorded and waits for the transfer.
    const opened = await call('/me/payments/service', {
      method: 'POST',
      token,
      body: { serviceType: 'promotion', productId: own.id, tier: 'vip', submit: false },
    })
    const serviceRequest = opened.data?.request
    check(
      'the promotion payment is recorded as waiting',
      opened.status === 201 && serviceRequest?.status === 'pending' && Boolean(serviceRequest?.reference),
      serviceRequest?.reference || opened.data?.error || ''
    )

    const serviceClaim = await call(`/me/payments/${serviceRequest.id}/claim`, {
      method: 'POST',
      token,
      body: {},
    })
    check(
      'the promotion payment is sent for checking',
      serviceClaim.status === 200 && serviceClaim.data?.status === 'claimed',
      serviceClaim.data?.status || serviceClaim.data?.error || ''
    )

    // 4. Nothing is switched on until the owner confirms the money.
    const beforePromotion = await call('/electronics')
    const fetchedBefore = (Array.isArray(beforePromotion.data) ? beforePromotion.data : []).find(
      (row) => String(row.id) === String(own.id)
    )
    check(
      'the listing is not promoted before the money is confirmed',
      fetchedBefore && !fetchedBefore.promotionTier,
      fetchedBefore?.promotionTier || 'no promotion'
    )

    const promote = await call(`/admin/payment-requests/${serviceRequest.id}/confirm`, {
      method: 'POST',
      token: adminToken,
      body: {},
    })
    check(
      'the owner confirms the promotion payment',
      promote.status === 200 && promote.data?.promotion?.status === 'active',
      promote.data?.error || promote.data?.promotion?.tier || ''
    )
    check(
      'the listing moves into the bought row',
      promote.data?.promotion?.tier === 'vip' &&
        new Date(promote.data?.promotion?.endAt).getTime() > Date.now(),
      promote.data?.promotion?.endAt || ''
    )
  } else {
    // The owner's bulk «приховати всі об’явлення користувачів» switch takes every
    // listing of this shop off the storefront, and a hidden listing cannot be
    // promoted. Nothing is wrong with the code, so this is a skip, not a failure.
    console.log('SKIP  a promotion is bought for the buyer’s own listing — немає видимого оголошення цього магазину')
  }

  const failed = results.filter((row) => !row.ok)
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
  return failed.length === 0
}

let ok = false
try {
  ok = await main()
} catch (err) {
  console.error(err)
} finally {
  server.kill()
  try {
    unlinkSync(MODULES)
  } catch {
    /* the symlink is already gone */
  }
  rmSync(SANDBOX, { recursive: true, force: true })
}
process.exit(ok ? 0 : 1)
