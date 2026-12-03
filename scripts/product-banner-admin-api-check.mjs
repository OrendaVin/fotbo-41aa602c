/* The panel's OWN data layer, against the real server.
 *
 *   node tmp/product-banner-api-check.mjs
 *
 * scripts/product-banner-panel-check.mjs proves the screen renders; scripts/
 * product-banner-http-check.mjs proves the routes answer. This one walks the
 * seam between them — the exact calls ProductBannerPanel makes through
 * src/services/productBannerApi.js:
 *
 *   1. the owner signs in (the token is kept in memory, as in the browser);
 *   2. the panel reads its store — the banners and the price lengths;
 *   3. a banner is created with the payload the form really sends;
 *   4. it becomes the live banner of the listing page;
 *   5. the switch turns it off and back on without losing the paid term;
 *   6. the term is extended, then the banner is deleted and the place is empty.
 *
 * db.json is copied first and put back afterwards, so no test banner survives.
 */

import { spawn } from 'child_process'
import { readFileSync, writeFileSync } from 'fs'
import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.API_CHECK_PORT || 4163
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const DAY = 24 * 60 * 60 * 1000

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`✅ ${name}`)
    return
  }
  failures += 1
  console.log(`❌ ${name}${extra ? ` — ${extra}` : ''}`)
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

try {
  if (!(await waitForServer())) throw new Error('сервер не піднявся')

  // The browser calls «/api/…»; a relative URL has no origin in Node, so this
  // stub gives it one. It answers the panel's login with the captcha the panel's
  // own login screen fills in, and leaves every other call untouched.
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

  const dir = mkdtempSync(join(tmpdir(), 'market-product-banner-api-'))
  const bundlePath = join(dir, 'services.mjs')
  await build({
    stdin: {
      contents: `
        export { login } from './src/services/api.js'
        export * from './src/services/productBannerApi.js'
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
  let signedIn = true
  try {
    await api.login(config.password)
  } catch (err) {
    signedIn = false
    check('вхід у панель', false, String(err?.message || err).slice(0, 120))
  }
  if (signedIn) check('вхід у панель: токен видано', true)

  // ── 2. What the screen reads on open ─────────────────────────────────────
  const store0 = await api.getAdminProductBanners()
  check('панель отримує список банерів', Array.isArray(store0.banners))
  check('панель отримує строки й ціни', Array.isArray(store0.terms))
  check(
    'розміри місця відомі панелі',
    store0.sizes?.desktop?.width === 1200 && store0.sizes?.mobile?.height === 300,
  )
  check('панель отримує лічильники', typeof store0.counts?.active === 'number')

  // ── 3. Create, with the payload the form sends ───────────────────────────
  const created = await api.createProductBanner({
    name: 'Перевірка панелі',
    imageDesktopUrl: '/uploads/1794154690737-e4860fd7.jpg',
    imageMobileUrl: '/uploads/1794154711606-6f2388e3.jpg',
    linkUrl: 'https://example.com/panel',
    startsAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    endsAt: new Date(Date.now() + 7 * DAY).toISOString(),
    tariffDays: 7,
    pricePaid: 0,
    enabled: true,
  })
  check('банер створено через панель', created.banners.length === 1, String(created.banners.length))
  const banner = created.banners[0]
  check('статус «Показується»', banner?.status === 'active', banner?.status)
  check(
    'обидва зображення збережено',
    Boolean(banner?.imageDesktopUrl) && Boolean(banner?.imageMobileUrl),
  )
  check('посилання збережено', banner?.linkUrl === 'https://example.com/panel')
  check('банер позначено як чинний', created.liveBannerId === banner?.id)

  const live = await api.getLiveProductBanner()
  check('сторінка оголошення отримує цей банер', live.banner?.id === banner?.id)
  check(
    'сторінка отримує обидва розміри',
    live.sizes?.desktop?.width === 1200 && live.sizes?.mobile?.width === 600,
  )

  // ── 4. The switch: off, then on again ────────────────────────────────────
  const off = await api.setProductBannerEnabled(banner.id, false)
  check('вимкнений: статус «Вимкнено»', off.banners[0]?.status === 'disabled', off.banners[0]?.status)
  check('вимкнений: строк не втрачено', Boolean(off.banners[0]?.endsAt))
  check('вимкнений: на сторінці нічого', (await api.getLiveProductBanner()).banner === null)

  const on = await api.setProductBannerEnabled(banner.id, true)
  check('увімкнений: статус «Показується»', on.banners[0]?.status === 'active')
  check('увімкнений: на сторінці знову банер', (await api.getLiveProductBanner()).banner?.id === banner.id)

  // ── 5. Edit the term, then remove ────────────────────────────────────────
  const edited = await api.updateProductBanner(banner.id, {
    name: 'Перевірка панелі — змінено',
    endsAt: new Date(Date.now() + 15 * DAY).toISOString(),
    tariffDays: 15,
    enabled: true,
  })
  check('зміни збережено', edited.banners[0]?.name === 'Перевірка панелі — змінено')
  check('строк продовжено', edited.banners[0]?.tariffDays === 15, String(edited.banners[0]?.tariffDays))

  const afterDelete = await api.deleteProductBanner(banner.id)
  check('банер видалено', afterDelete.banners.length === 0)
  check('сторінка оголошення знову порожня', (await api.getLiveProductBanner()).banner === null)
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
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exitCode = failures ? 1 : 0
