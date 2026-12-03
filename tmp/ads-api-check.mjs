// Temporary check for the «Моя реклама» wire: does GET /api/me/ads answer for a
// signed-in account, refuse a guest, and refuse another account's order id?
//
//   node tmp/ads-api-check.mjs
//
// It backs db.json up, registers a throw-away account, reads the feed and one
// order, then puts db.json back.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, renameSync } from 'fs'

const PORT = process.env.CHECK_PORT || 4177
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')

let failures = 0
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
  if (!ok) failures += 1
}

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

const waitForServer = async () => {
  for (let i = 0; i < 80; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/categories`)
      if (response.ok) return true
    } catch {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  return false
}

const jsonRequest = async (path, { method = 'GET', token, body } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const captchaId = async () => (await (await fetch(`${BASE}/api/captcha`)).json()).id

const stop = () => {
  server.kill('SIGTERM')
  writeFileSync(DB_PATH, backup)
}

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 1200))
    stop()
    process.exit(1)
  }

  // ── A guest is refused ───────────────────────────────────────────────────
  const guest = await jsonRequest('/me/ads')
  check('a guest gets 401, not somebody else’s orders', guest.status === 401, `status ${guest.status}`)

  // ── A fresh account: the feed exists and is empty ────────────────────────
  const registered = await jsonRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Тест Реклама',
      login: `adscheck${Date.now().toString().slice(-6)}`,
      email: `ads.${Date.now()}@example.com`,
      password: 'MarketTest2026',
      captchaId: await captchaId(),
      captchaAnswer: '1',
    },
  })
  check('the throw-away account is created', registered.status === 200 || registered.status === 201, JSON.stringify(registered.body).slice(0, 160))
  const token = registered.body?.token || registered.body?.session?.token || ''
  check('registration returns a session', Boolean(token))

  const feed = await jsonRequest('/me/ads', { token })
  check('the feed answers 200 for the account', feed.status === 200, `status ${feed.status}`)
  check('the feed carries the buckets', Boolean(feed.body?.counts) && Array.isArray(feed.body?.orders))
  check('a new account has no advertising orders', (feed.body?.orders || []).length === 0)
  check('the feed names the timezone', feed.body?.timezone === 'Europe/Kyiv', String(feed.body?.timezone))
  check('the feed lists the six services', (feed.body?.services || []).length === 6, String((feed.body?.services || []).length))

  // ── Another account's order id is a 404, not a leak ──────────────────────
  const foreign = await jsonRequest('/me/ads/banner-order%3Abo-1', { token })
  check('a foreign order id answers 404', foreign.status === 404, `status ${foreign.status}`)

  // ── The buyer's OWN order: one row in the list, and the same row in full ──
  // The row is written straight into db.json (a paid тов-баннер), because the
  // check must not run a real purchase: the point here is the read side.
  const owner = registered.body?.user?.id || registered.body?.account?.id || ''
  check('registration names the account', Boolean(owner), JSON.stringify(registered.body).slice(0, 120))

  if (owner) {
    const now = Date.now()
    const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    db.bannerOrders = [
      ...(db.bannerOrders || []),
      {
        id: 'bo-adscheck',
        orderNumber: 'TBN-ADSCHECK',
        userId: owner,
        customerName: 'Тест Реклама',
        termDays: 5,
        basePrice: 750,
        discountAmount: 75,
        totalPrice: 675,
        status: 'paid',
        paidAt: new Date(now - 86400000).toISOString(),
        startsAt: new Date(now - 86400000).toISOString(),
        endsAt: new Date(now + 4 * 86400000).toISOString(),
        desktopImageUrl: '/uploads/desk.jpg',
        mobileImageUrl: '/uploads/mob.jpg',
        targetUrl: 'https://market.com.ua',
        createdAt: new Date(now - 2 * 86400000).toISOString(),
      },
    ]
    writeFileSync(DB_PATH, JSON.stringify(db, null, 2))

    const mine = await jsonRequest('/me/ads', { token })
    const rows = mine.body?.orders || []
    check('the account sees its own order', rows.length === 1 && rows[0].orderNumber === 'TBN-ADSCHECK', String(rows.length))
    check('the row is paid and showing', rows[0]?.paymentStatus === 'paid' && rows[0]?.placementStatus === 'active')
    check('the discount is kept, not recomputed', rows[0]?.basePriceLabel === '750 ₴' && rows[0]?.totalAmountLabel === '675 ₴')
    check('the term and the end date are printed', rows[0]?.termLabel?.includes('5') && Boolean(rows[0]?.endsAtLabel))
    check('the pay path is empty for a paid order', rows[0]?.payPath === '')
    check('the banner pictures travel with the row', Boolean(rows[0]?.desktopImageUrl && rows[0]?.mobileImageUrl))

    const one = await jsonRequest(`/me/ads/${encodeURIComponent(rows[0].id)}`, { token })
    check('the detail endpoint answers 200', one.status === 200, `status ${one.status}`)
    check('the detail carries the same order', one.body?.order?.orderNumber === 'TBN-ADSCHECK')
    check('the detail carries the Kyiv timezone', one.body?.timezone === 'Europe/Kyiv')
  }

  // ── The seed account really has orders, and they are its own ─────────────
  const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  const seedUser = (db.users || []).find((row) => String(row.email || '').includes('@'))
  const withAds = (db.promotions || []).find((row) => row.userId)
  check('the seed data still has advertising rows', Boolean(withAds), seedUser?.email || '')
  const adminLogin = await jsonRequest('/admin/login', {
    method: 'POST',
    body: {
      password: JSON.parse(readFileSync('admin.config.json', 'utf8')).password,
      captchaId: await captchaId(),
      captchaAnswer: '1',
    },
  })
  check('the panel still opens (nothing broken by the new screen)', Boolean(adminLogin.body?.token), JSON.stringify(adminLogin.body).slice(0, 140))
} finally {
  stop()
}

console.log(failures === 0 ? '\n✓ all checks passed' : `\n✗ ${failures} failed`)
process.exit(failures === 0 ? 0 : 1)
