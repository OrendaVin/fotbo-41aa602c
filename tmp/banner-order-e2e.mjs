/* Купівля «Тов-баннера» так, як її робить форма: справжній сервер, справжній
 * виклик сервісів (src/services/bannerOrdersApi.js).
 *
 *   node tmp/banner-order-e2e.mjs
 *
 * Перевіряє ланцюг, який починається з кнопки «Оформити замовлення»:
 *   1. прайс (GET /api/product-banner/offer) віддає строки з цінами;
 *   2. зображення завантажується на сайт і повертає /uploads/…;
 *   3. замовлення створюється з тим самим набором полів, що їх надсилає форма;
 *   4. у відповіді є номер замовлення й ключ доступу;
 *   5. гість знаходить замовлення номером і телефоном (або поштою);
 *   6. сума в замовленні — з прайса, а не з браузера;
 *   7. неоплачене замовлення не створює банера;
 *   8. скасоване замовлення не лишається в базі як «висяче» — його видно як
 *      скасоване.
 *
 * db.json копіюється перед запуском і повертається назад, тому тестові рядки й
 * файли не лишаються в проєкті.
 */
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, unlinkSync } from 'fs'
import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.E2E_PORT || 4187
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')
const db = JSON.parse(backup)

const PHOTO = 'public/uploads/1794154690737-e4860fd7.jpg'
const MOBILE_PHOTO = 'public/uploads/1794154711606-6f2388e3.jpg'

let failures = 0
const check = (name, ok, extra = '') => {
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
  if (!ok) failures += 1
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
      if ((await fetch(`${BASE}/api/product-banner/offer`)).ok) return true
    } catch {
      /* not up yet */
    }
    await sleep(300)
  }
  return false
}

const createdFiles = []

try {
  if (!(await waitForServer())) throw new Error('сервер не піднявся')

  // Сервіси кличуть «/api/…» — у Node відносна адреса без origin, тож підставляємо базу.
  const realFetch = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url
    return realFetch(url.startsWith('/api') ? `${BASE}${url}` : url, init)
  }

  const dir = mkdtempSync(join(tmpdir(), 'banner-order-e2e-'))
  const bundlePath = join(dir, 'api.mjs')
  await build({
    stdin: {
      contents: `export * from './src/services/bannerOrdersApi.js'`,
      resolveDir: ROOT,
      loader: 'js',
      sourcefile: 'banner-api-harness.js',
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

  // ── 1. Прайс ────────────────────────────────────────────────────────────
  const offerPayload = await api.fetchBannerOffer()
  const terms = offerPayload?.offer?.terms || []
  check('прайс віддає строки', terms.length >= 5, `${terms.length} строків`)
  const wanted = [1, 2, 3, 4, 5, 15, 30]
  check('строки 1, 2, 3, 4, 5, 15, 30 продаються', wanted.every((d) => terms.some((t) => t.days === d)))
  const five = terms.find((t) => t.days === 5)
  check('у строку є ціна', Number(five?.finalPrice) > 0, `${five?.finalPrice} ₴`)

  // ── 2. Зображення ───────────────────────────────────────────────────────
  const desktop = await api.uploadBannerImage(
    new File([readFileSync(PHOTO)], 'banner-desktop.jpg', { type: 'image/jpeg' }),
  )
  check('зображення для ПК завантажено', /^\/uploads\//.test(desktop?.url || ''), desktop?.url)
  createdFiles.push(desktop?.url)

  const mobile = await api.uploadBannerImage(
    new File([readFileSync(MOBILE_PHOTO)], 'banner-mobile.jpg', { type: 'image/jpeg' }),
  )
  check('зображення для телефона завантажено', /^\/uploads\//.test(mobile?.url || ''), mobile?.url)
  createdFiles.push(mobile?.url)

  // ── 3. Замовлення гостем ────────────────────────────────────────────────
  const phone = '+380 (67) 123-45-67'
  const email = 'banner-guest@example.com'
  const created = await api.createBannerOrder({
    customerName: 'ТОВ «Палети Плюс»',
    phone,
    email,
    desktopImageUrl: desktop.url,
    mobileImageUrl: mobile.url,
    targetUrl: 'https://example.com/promo',
    termDays: 5,
    requestId: `e2e-${Date.now()}`,
  })

  const order = created?.order || null
  check('замовлення створено', Boolean(order?.orderNumber), order?.orderNumber)
  check('номер у форматі TBN-…', /^TBN-\d+$/.test(order?.orderNumber || ''))
  check('ключ доступу гостя видано', Boolean(created?.accessToken))
  check('обидва зображення в замовленні', order?.desktopImageUrl === desktop.url && order?.mobileImageUrl === mobile.url)
  check('посилання збережено', order?.targetUrl === 'https://example.com/promo')
  check('строк — 5 днів', Number(order?.termDays) === 5)
  check(
    'сума — з прайса',
    Number(order?.totalPrice) === Number(five.finalPrice),
    `${order?.totalPrice} ₽ vs ${five.finalPrice}`.replace('₽', '₴'),
  )
  check('замовлення не оплачене', order?.status === 'pending_payment', order?.status)
  check('банер ще не створено', !order?.bannerId)

  // ── 4. Гість знаходить замовлення ───────────────────────────────────────
  const byPhone = await api.lookupBannerOrder({ orderNumber: order.orderNumber, contact: phone })
  check('пошук номером і телефоном', byPhone?.order?.orderNumber === order.orderNumber)
  check('пошук видає новий ключ', Boolean(byPhone?.accessToken))
  const byEmail = await api.lookupBannerOrder({
    orderNumber: `№${order.orderNumber}`,
    contact: email.toUpperCase(),
  })
  check('пошук номером і поштою (у будь-якому регістрі)', byEmail?.order?.orderNumber === order.orderNumber)
  let wrong = false
  try {
    await api.lookupBannerOrder({ orderNumber: order.orderNumber, contact: '+380 (50) 000-00-00' })
  } catch (err) {
    wrong = err?.status === 404
  }
  check('чужий контакт замовлення не відкриває', wrong)

  // ── 5. Друге таке саме замовлення не створюється ────────────────────────
  const twice = await api.createBannerOrder({
    customerName: 'ТОВ «Палети Плюс»',
    phone,
    email,
    desktopImageUrl: desktop.url,
    mobileImageUrl: mobile.url,
    targetUrl: 'https://example.com/promo',
    termDays: 5,
    requestId: `e2e-dup-${Date.now()}`,
  })
  check('повторна заявка не створила друге замовлення', twice?.order?.orderNumber === order.orderNumber)

  // ── 6. Скасування ───────────────────────────────────────────────────────
  const cancelled = await api.cancelBannerOrder(order.orderNumber, { token: created.accessToken })
  check('неоплачене замовлення скасовується покупцем', cancelled?.order?.status === 'cancelled', cancelled?.order?.status)

  // ── 7. Нічого не показано на сайті ──────────────────────────────────────
  const live = await (await realFetch(`${BASE}/api/product-banner`)).json()
  check('скасоване (неоплачене) замовлення нічого не показує', !live?.banner, JSON.stringify(live?.banner))

  // ── 8. У базі — рівно одне замовлення ───────────────────────────────────
  const after = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  const mine = (after.bannerOrders || []).filter((row) => row.orderNumber === order.orderNumber)
  check('у базі одне замовлення', mine.length === 1, `${mine.length}`)
  check('банерів для нього немає', (after.productBanners || []).length === 0)
  check('у замовленні збережено знімок ціни', Boolean(mine[0]?.priceSnapshot))
} catch (err) {
  failures += 1
  console.log(`❌ ${err?.message || err}`)
} finally {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
  writeFileSync(DB_PATH, backup)
  // Завантажені тестові зображення прибираємо з public/uploads.
  createdFiles.forEach((url) => {
    try {
      if (url) unlinkSync(join('public', url.replace(/^\//, '')))
    } catch {
      /* файла вже немає */
    }
  })
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
