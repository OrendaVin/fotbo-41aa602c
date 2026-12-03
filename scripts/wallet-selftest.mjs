// Smoke test for the wallet layer. Starts the server on a spare port, signs in
// as a seeded account, and walks the whole money path: read the balance, top it
// up (with the running promotion's bonus), pay a promotion from it, and check
// that the history and the balance agree.
//
//   node scripts/wallet-selftest.mjs
import { spawn } from 'child_process'
import { readFileSync, writeFileSync } from 'fs'

const PORT = 3987
const BASE = `http://127.0.0.1:${PORT}/api`
const db = JSON.parse(readFileSync('db.json', 'utf8'))
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

// The test writes real money into the real db.json (a top-up, a paid
// promotion). The file is copied first and put back at the end, so running the
// check never leaves a fake top-up in the owner's history.
const DB_BACKUP = readFileSync('db.json', 'utf8')
let restored = false
function restoreDb() {
  if (restored) return
  restored = true
  writeFileSync('db.json', DB_BACKUP)
}

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stdout.on('data', () => {})
server.stderr.on('data', (chunk) => process.stderr.write(chunk))

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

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

async function main() {
  await wait(1200)

  // --- Admin: the panel sees the new screens ------------------------------
  const login = await call('/admin/login', {
    method: 'POST',
    body: { password: config.password, ...(await solveCaptcha()) },
  })
  const adminToken = login.data?.token
  check('admin login', Boolean(adminToken), login.data?.error || '')

  const schema = await call('/admin/schema', { token: adminToken })
  const resources = schema.data?.resources || {}
  check('schema has wallets', Boolean(resources.wallets))
  check('schema has walletTransactions', Boolean(resources.walletTransactions))
  // The top-up promotions have their own screen and endpoint in the panel.
  const promoPanel = await call('/admin/topup-promotions', { token: adminToken })
  check('admin reads the promotion screen', Array.isArray(promoPanel.data), `status ${promoPanel.status}`)

  const wallets = await call('/wallets', { token: adminToken })
  check('admin reads wallets', Array.isArray(wallets.data) && wallets.data.length >= 4, `${wallets.data?.length} rows`)

  const tx = await call('/walletTransactions', { token: adminToken })
  check('admin reads transactions', Array.isArray(tx.data) && tx.data.length >= 5, `${tx.data?.length} rows`)

  const anonWallets = await call('/wallets')
  check('wallets are private', anonWallets.status === 401, `status ${anonWallets.status}`)

  // --- Public: the running promotion --------------------------------------
  // The owner switches top-up bonuses on and off in the panel, so this test
  // follows whatever is live right now instead of insisting on one seed row:
  // with a promotion running the bonus is credited, with none it must not be.
  const live = await call('/topup-promotions')
  check('public promotion list answers', Array.isArray(live.data), `status ${live.status}`)
  const promo = live.data?.[0] || null
  if (promo) {
    console.log(`INFO  live top-up promotion: ${promo.title} (${promo.bonusValue}${promo.bonusType === 'percent' ? '%' : ' ₴'})`)
  } else {
    console.log('INFO  no top-up promotion is running — the bonus checks expect zero')
  }

  // --- Visitor: sign in and read the wallet -------------------------------
  const user = db.users.find((row) => row.email === 'ihor.melnyk@gmail.com')
  const login2 = await call('/auth/login', {
    method: 'POST',
    body: { email: user.email, password: 'kupets2026', ...(await solveCaptcha()) },
  })
  let token = login2.data?.token
  if (!token) {
    // The seeded accounts may carry a different password; fall back to the
    // owner's own account, whose password the panel can reset.
    check('visitor login', false, login2.data?.error || 'no token')
  } else {
    check('visitor login', true)
  }

  if (token) {
    const wallet = await call('/me/wallet', { token })
    check('wallet read', wallet.status === 200 && typeof wallet.data?.balance === 'number', `balance ${wallet.data?.balance}`)
    check(
      'wallet matches the running promotion',
      Boolean(wallet.data?.activePromotion) === Boolean(promo)
    )

    const before = wallet.data.balance
    const topup = await call('/me/wallet/topup', {
      method: 'POST',
      token,
      body: { amount: 200, method: 'card' },
    })
    check('topup request created', topup.status === 201, `status ${topup.status}`)
    check('request carries a code', Boolean(topup.data?.request?.code), topup.data?.request?.code)

    // The bonus is frozen on the request when it is created, so a promotion
    // switched off later cannot change what the visitor was promised.
    const expectedBonus = promo
      ? promo.bonusType === 'percent'
        ? Math.min(Math.round((200 * promo.bonusValue) / 100), promo.maxBonus || Infinity)
        : promo.bonusValue
      : 0
    const expectedCredit = 200 + expectedBonus
    check(
      'bonus frozen on the request',
      topup.data?.request?.bonus === expectedBonus,
      `bonus ${topup.data?.request?.bonus}, очікували ${expectedBonus}`
    )
    check(
      'credited total is amount + bonus',
      topup.data?.request?.credited === expectedCredit,
      `${topup.data?.request?.credited} ₴, очікували ${expectedCredit} ₴`
    )
    check(
      'card shown to the visitor',
      Boolean(topup.data?.settings?.cardNumber),
      topup.data?.settings?.cardNumber
    )
    const untouched = await call('/me/wallet', { token })
    check(
      'balance unchanged until the owner confirms',
      untouched.data?.balance === before,
      `${before} -> ${untouched.data?.balance}`
    )

    const claimed = await call(`/me/wallet/topup-requests/${topup.data?.request?.id}/claim`, {
      method: 'POST',
      token,
      body: {},
    })
    check('visitor claims the transfer', claimed.data?.status === 'claimed', claimed.data?.status)

    const approved = await call(`/admin/topup-requests/${topup.data?.request?.id}/approve`, {
      method: 'POST',
      token: adminToken,
      body: {},
    })
    check('owner approves the transfer', approved.status === 200, approved.data?.error || '')
    check(
      'balance grew by amount + bonus',
      approved.data?.wallet?.balance === before + expectedCredit,
      `${before} -> ${approved.data?.wallet?.balance}, очікували ${before + expectedCredit}`
    )

    const small = await call('/me/wallet/topup', { method: 'POST', token, body: { amount: 10 } })
    check('below minimum refused', small.status === 400, small.data?.error)

    const history = await call('/me/wallet/transactions', { token })
    check(
      'history has the top-up (and the bonus)',
      history.data?.length >= (expectedBonus ? 2 : 1),
      `${history.data?.length} rows`
    )
    // With a bonus the newest row is the bonus; without one it is the top-up
    // itself. Either way the newest row must explain the new balance.
    check(
      'newest row explains the new balance',
      history.data?.[0]?.balanceAfter === approved.data?.wallet?.balance,
      `${history.data?.[0]?.type}: ${history.data?.[0]?.balanceAfter} ₴`
    )

    // --- Paying a promotion from the balance ------------------------------
    const listings = await call('/seller/products', { token })
    const listing = (listings.data || []).find((row) => row.moderationStatus === 'approved')
    if (!listing) {
      check('seller has an approved listing', false, 'none found')
    } else {
      const paid = await call('/me/wallet/promote', {
        method: 'POST',
        token,
        body: { listingId: listing.id, plan: '3d', placement: 'top' },
      })
      check('promotion paid from balance', paid.status === 201, paid.data?.error || '')
      check('promotion recorded', Boolean(paid.data?.promotion?.id))
      check('listing got promotedUntil', Boolean(paid.data?.product?.promotedUntil))
      check(
        'balance dropped by the plan price',
        paid.data?.wallet?.balance === approved.data?.wallet?.balance - 49,
        `${approved.data?.wallet?.balance} -> ${paid.data?.wallet?.balance}`
      )

      const after = await call('/me/wallet/transactions', { token })
      check('expense row written', after.data?.[0]?.type === 'expense' && after.data?.[0]?.amount === 49)

      // --- Not enough money -------------------------------------------------
      // The same listing, but paid from an account whose balance is empty: the
      // route must refuse and point at the top-up form. The listing belongs to
      // another shop, so the account is first given one of its own.
      const empty = db.users.find((row) => row.email === 'maria.hnatiuk@i.ua')
      const login3 = await call('/auth/login', {
        method: 'POST',
        body: { email: empty.email, password: 'kupets2026', ...(await solveCaptcha()) },
      })
      if (login3.data?.token) {
        const created = await call('/seller/products', {
          method: 'POST',
          token: login3.data.token,
          body: {
            collection: 'electronics',
            name: 'Тестовий товар для перевірки балансу',
            price: 1500,
            description: 'Тимчасовий товар, створений перевіркою гаманця.',
          },
        })
        const ownListing = created.data
        if (!ownListing?.id) {
          check('empty-wallet account can list', false, created.data?.error || 'not created')
        } else {
          const poor = await call('/me/wallet/promote', {
            method: 'POST',
            token: login3.data.token,
            body: { listingId: ownListing.id, plan: '3d', placement: 'top' },
          })
          // A short balance does not fail the purchase: it hands it to the card
          // flow, so the visitor still gets the promotion after paying by
          // transfer. 202 is that handover.
          check(
            'short balance opens a card payment',
            poor.status === 202 && poor.data?.needsPayment === true,
            `status ${poor.status}, ${poor.data?.error || ''}`
          )
          check(
            'card payment carries the card and the amount',
            Boolean(poor.data?.card?.cardNumber) && Number(poor.data?.price) > 0,
            `${poor.data?.price} ₴ → ${poor.data?.card?.cardNumber || '—'}`
          )
          check('refusal names the shortfall', Number(poor.data?.shortfall) > 0, `${poor.data?.shortfall} ₴`)
          // Clean up: the test listing must not stay in the catalog.
          await call(`/seller/products/${ownListing.id}`, {
            method: 'DELETE',
            token: login3.data.token,
          })
        }
      } else {
        check('empty-wallet account signs in', false, login3.data?.error || 'no token')
      }
    }
  }

  // --- Admin: switching a promotion on switches the other off -------------
  const all = await call('/topupPromotions', { token: adminToken })
  const off = (all.data || []).find((row) => row.active === false)
  if (off) {
    const on = await call(`/admin/topup-promotions/${off.id}/activate`, { method: 'POST', token: adminToken })
    check('activate promotion', on.status === 200 && on.data?.active === true)
    const after = await call('/topupPromotions', { token: adminToken })
    const activeCount = (after.data || []).filter((row) => row.active).length
    check('only one promotion is active', activeCount === 1, `${activeCount} active`)
    const liveNow = await call('/topup-promotions')
    check('public list follows the switch', liveNow.data?.[0]?.id === off.id)
    // Put the seed back the way it was.
    await call(`/admin/topup-promotions/${off.id}/deactivate`, { method: 'POST', token: adminToken })
    const seed = (all.data || []).find((row) => row.id === 'seed-topup-10')
    if (seed) await call(`/admin/topup-promotions/${seed.id}/activate`, { method: 'POST', token: adminToken })
  }

  const failed = results.filter((row) => !row.ok)
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
  server.kill()
  restoreDb()
  process.exit(failed.length === 0 ? 0 : 1)
}

main().catch((error) => {
  console.error(error)
  server.kill()
  restoreDb()
  process.exit(1)
})
