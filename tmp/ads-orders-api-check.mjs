/* РЕКЛАМА › Замовлення реклами — the screen's OWN data layer, against the real
 * server.
 *
 *   node tmp/ads-orders-api-check.mjs
 *
 * tmp/ads-orders-panel-check.mjs proves the screen renders every state. This one
 * walks the seam between it and the API: exactly the calls AdsOrdersPanel makes
 * through src/services/bannerOrdersApi.js.
 *
 *   1. the owner signs in;
 *   2. a GUEST orders the strip (no account anywhere) — the order appears in the
 *      panel's queue with the number, the contacts, the prices and the pictures;
 *   3. nothing stands on the site before the money is confirmed;
 *   4. the receipt is attached, the order reads «Квитанція на перевірці»;
 *   5. CONFIRM creates the banner for the bought term and the listing page picks
 *      it up — the one action that makes the advertisement real;
 *   6. a REJECTED order activates nothing and the site keeps the single banner;
 *   7. a CANCELLED order activates nothing either;
 *   8. the queue answers with the counters the four tiles print.
 *
 * db.json is copied first and put back afterwards, and the uploaded receipt file
 * is removed, so no test order or file survives.
 */

import { spawn } from 'child_process'
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.API_CHECK_PORT || 4177
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const RECEIPTS_DIR = 'storage/receipts'
const receiptsBefore = existsSync(RECEIPTS_DIR) ? readdirSync(RECEIPTS_DIR) : []

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
server.stderr.on('data', () => {})

async function waitForServer() {
  for (let i = 0; i < 80; i += 1) {
    try {
      if ((await fetch(`${BASE}/api/product-banner`)).ok) return true
    } catch {
      /* not up yet */
    }
    await sleep(300)
  }
  return false
}

const cleanUp = () => {
  writeFileSync(DB_PATH, backup)
  const now = existsSync(RECEIPTS_DIR) ? readdirSync(RECEIPTS_DIR) : []
  now.filter((name) => !receiptsBefore.includes(name)).forEach((name) => {
    try {
      unlinkSync(join(RECEIPTS_DIR, name))
    } catch {
      /* already gone */
    }
  })
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}

try {
  if (!(await waitForServer())) throw new Error('сервер не піднявся')

  // The browser calls «/api/…»; a relative URL has no origin in Node, so this
  // stub gives it one and fills the captcha the panel's own login screen fills.
  const realFetch = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url
    if (url === '/api/admin/login') {
      const { password } = JSON.parse(init?.body || '{}')
      const captcha = await (await realFetch(`${BASE}/api/captcha`)).json()
      return realFetch(`${BASE}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, captchaId: captcha.id, captchaAnswer: '1' }),
      })
    }
    return realFetch(url.startsWith('/api') ? `${BASE}${url}` : url, init)
  }

  const dir = mkdtempSync(join(tmpdir(), 'market-ads-orders-api-'))
  const bundlePath = join(dir, 'services.mjs')
  await build({
    stdin: {
      contents: `
        export { login } from './src/services/api.js'
        export * from './src/services/bannerOrdersApi.js'
      `,
      resolveDir: ROOT,
      loader: 'js',
      sourcefile: 'services-harness.js',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node18',
    packages: 'external',
    outfile: bundlePath,
    logLevel: 'silent',
  })
  const api = await import(pathToFileURL(bundlePath).href)

  // ── 1. The owner's session ───────────────────────────────────────────────
  try {
    await api.login(config.password)
    check('вхід у панель', true)
  } catch (err) {
    check('вхід у панель', false, String(err?.message || err))
    throw err
  }

  // What the price list sells right now — the form needs a real term.
  const offer = await api.fetchBannerOffer()
  const terms = offer?.offer?.terms || []
  check('прайс віддає строки', terms.length > 0, `строків: ${terms.length}`)
  const termDays = terms[0]?.days || 1

  // ── 2. A guest orders, and the panel sees it ─────────────────────────────
  const guest = await api.createBannerOrder({
    customerName: 'Тест Гість',
    phone: '+380501112233',
    email: 'guest-check@example.com',
    desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
    mobileImageUrl: '/uploads/1794154711606-6f2388e3.jpg',
    targetUrl: 'https://example.com/ads-orders-check',
    termDays,
    requestId: `check-${Date.now()}`,
  })
  const first = guest?.order || {}
  check('гість оформив замовлення без акаунта', Boolean(first.orderNumber), first.orderNumber)
  check('номер у форматі TBN', /^TBN-\d+/.test(String(first.orderNumber)))
  check('у замовленні є контакти покупця', first.customerName === 'Тест Гість' && first.email === 'guest-check@example.com')
  check('сума порахована сервером', Number(first.totalPrice) > 0, String(first.totalPrice))
  check('зображення й посилання збережені', Boolean(first.desktopImageUrl) && Boolean(first.targetUrl))

  const queue = await api.fetchAdminBannerOrders()
  const inQueue = (queue?.orders || []).find((order) => order.id === first.id)
  check('замовлення в черзі панелі', Boolean(inQueue))
  check('у черзі є все, що друкує екран', Boolean(
    inQueue &&
      inQueue.statusLabel &&
      inQueue.paymentLabel &&
      inQueue.termLabel &&
      inQueue.totalPriceLabel &&
      inQueue.createdAtLabel &&
      typeof inQueue.hasDownload === 'undefined',
  ))
  check('покупець без акаунта позначений як гість', inQueue && !inQueue.userId)
  check('лічильники черги прийшли', typeof queue?.counts?.total === 'number')

  // ── 3. Nothing on the site before the money ──────────────────────────────
  const liveBefore = await (await realFetch(`${BASE}/api/product-banner`)).json()
  const beforeIsOurs = liveBefore?.banner?.linkUrl === 'https://example.com/ads-orders-check'
  check('неоплачене замовлення не показується на сайті', !beforeIsOurs)
  const aloneBefore = await api.fetchAdminBannerOrder(first.id)
  check('у замовлення ще немає банера', !aloneBefore?.banner)

  // ── 4. The receipt arrives ───────────────────────────────────────────────
  const receiptBytes = readFileSync(join(RECEIPTS_DIR, 'seed-receipt-MKT-review.png'))
  const receiptFile = new File([receiptBytes], 'check-receipt.png', { type: 'image/png' })
  const withReceipt = await api.uploadBannerReceipt(first.orderNumber, receiptFile, {
    token: guest.accessToken,
  })
  check('квитанцію прикріплено', Boolean(withReceipt?.order?.hasReceipt))
  check('оплата стала «на перевірці»', withReceipt?.order?.paymentState === 'review')

  const waiting = await api.fetchAdminBannerOrders()
  const reviewing = (waiting?.orders || []).find((order) => order.id === first.id)
  check('екран бачить квитанцію на перевірці', reviewing?.paymentState === 'review' && reviewing?.hasReceipt)

  // ── 5. The owner confirms the money ──────────────────────────────────────
  const confirmed = await api.confirmBannerOrderPayment(first.id, 'перевірено за випискою')
  check('підтвердження відповіло замовленням', confirmed?.order?.id === first.id)
  check('замовлення стало «Показується»', confirmed?.order?.status === 'active', confirmed?.order?.status)
  check('банер створено з купленим строком', Boolean(confirmed?.banner?.endsAt), confirmed?.banner?.endsAt)
  check('у відповіді є вся черга', Array.isArray(confirmed?.orders))

  const liveAfter = await (await realFetch(`${BASE}/api/product-banner`)).json()
  check(
    'банер з’явився на сторінці оголошення',
    liveAfter?.banner?.linkUrl === 'https://example.com/ads-orders-check',
    String(liveAfter?.banner?.linkUrl || ''),
  )
  const term = await api.fetchAdminBannerOrder(first.id)
  check('картка замовлення показує живий банер', Boolean(term?.banner))
  check('лишилось днів показу', Number(term?.banner?.daysLeft) > 0, String(term?.banner?.daysLeft))

  // ── 6. A rejected order activates nothing ────────────────────────────────
  const second = await api.createBannerOrder({
    customerName: 'Тест Відхилений',
    phone: '+380671112233',
    email: 'rejected-check@example.com',
    desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
    mobileImageUrl: '',
    targetUrl: 'https://example.com/rejected-check',
    termDays,
    requestId: `check-rejected-${Date.now()}`,
  })
  const rejected = await api.rejectBannerOrderPayment(second.order.id, 'Грошей не надійшло')
  check('відхилення змінило замовлення', rejected?.order?.status === 'rejected', rejected?.order?.status)
  check('причина відхилення збережена', String(rejected?.order?.rejectReason).includes('Грошей'))
  const liveAfterReject = await (await realFetch(`${BASE}/api/product-banner`)).json()
  check(
    'відхилене замовлення не стало банером',
    liveAfterReject?.banner?.linkUrl === 'https://example.com/ads-orders-check',
  )
  const rejectedCard = await api.fetchAdminBannerOrder(second.order.id)
  check('у відхиленого замовлення банера немає', !rejectedCard?.banner)

  // ── 7. A cancelled order activates nothing ───────────────────────────────
  const third = await api.createBannerOrder({
    customerName: 'Тест Скасований',
    phone: '+380931112233',
    email: 'cancelled-check@example.com',
    desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
    mobileImageUrl: '',
    targetUrl: 'https://example.com/cancelled-check',
    termDays,
    requestId: `check-cancelled-${Date.now()}`,
  })
  const cancelled = await api.cancelBannerOrderAsAdmin(third.order.id, 'Покупець передумав')
  check('скасування змінило замовлення', cancelled?.counts?.cancelled >= 1, JSON.stringify(cancelled?.counts))
  const liveAfterCancel = await (await realFetch(`${BASE}/api/product-banner`)).json()
  check(
    'скасоване замовлення не стало банером',
    liveAfterCancel?.banner?.linkUrl === 'https://example.com/ads-orders-check',
  )

  // ── 8. The counters the tiles print ──────────────────────────────────────
  const final = await api.fetchAdminBannerOrders()
  const ours = (final?.orders || []).filter((order) => /check/.test(String(order.email)))
  check('усі три замовлення в одній черзі', ours.length === 3, `знайдено ${ours.length}`)
  check('одне з них показується', final?.counts?.active >= 1)
  check('одне відхилене', final?.counts?.rejected >= 1)
  check('одне скасоване', final?.counts?.cancelled >= 1)
  check('оплачена сума порахована', Number(final?.paidTotal) > 0)
  check('жодного дубля замовлень', new Set(ours.map((order) => order.id)).size === ours.length)
} catch (err) {
  failures += 1
  console.log(`  ✗ перевірка зірвалася — ${String(err?.message || err)}`)
} finally {
  cleanUp()
}

console.log(failures ? `\n${failures} перевірок не пройшло` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
