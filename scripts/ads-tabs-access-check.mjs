// РЕКЛАМА › «Ціни» та «Знижки» — ПРИЙМАЛЬНА ПЕРЕВІРКА ДОСТУПУ.
//
//   node scripts/ads-tabs-access-check.mjs
//
// Що саме перевіряється (і чому саме це):
//
//   1. БЕЗ ТОКЕНА НЕ МОЖНА. Адмін-адреси цін і акцій відповідають 401 — і на
//      читання, і на запис. Тобто перевірку безпеки не «вимкнули», щоб вкладки
//      відкрилися.
//   2. З ТОКЕНОМ — ВІДКРИВАЄТЬСЯ. Прайс шести послуг і список акцій читаються,
//      ціна строку зберігається й читається назад, акція створюється,
//      редагується, вимикається й вмикається.
//   3. ДАНІ НЕ ВТРАЧЕНІ. Після зміни ціни решта п'ять послуг і решта строків
//      лишаються там, де були; після акції прайс не переписується.
//   4. КЛІЄНТ НАДСИЛАЄ ТЕ, ЩО МУСИТЬ. Сервіси src/services/*Api.js перевіряються
//      з підставленим fetch: адмін-читання несе `Authorization: Bearer …`, а
//      запис — ще й `Content-Type: application/json` з JSON-тілом. Саме цього
//      бракувало, і саме через це обидві вкладки відповідали «Unauthorized».
//   5. ВІТРИНА НЕ ЗАКРИТА. Публічні адреси прайсу й акцій (їх читає покупець)
//      відповідають без токена — доступ до панелі не зробив ціни таємницею.
//
// db.json копіюється перед запуском і повертається назад після нього, тому
// тестових цін і акцій у базі не лишається. Мережа не потрібна
// (TELEGRAM_DISABLE=1), файли нікуди не завантажуються.

import { spawn } from 'child_process'
import { existsSync, readFileSync, writeFileSync, rmSync } from 'fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(4900 + Math.floor(Math.random() * 400))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = existsSync(DB_PATH) ? readFileSync(DB_PATH, 'utf8') : '{}'
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return true
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  return false
}

// ---------------------------------------------------------------------------
// 1. Клієнт: що саме надсилають сервіси панелі (підставлений fetch)
// ---------------------------------------------------------------------------

console.log('\nКлієнт: адмін-читання та записи несуть токен і JSON-тіло')

const entry = join(ROOT, 'tmp', '.ads-client-entry.mjs')
const bundlePath = join(ROOT, 'tmp', '.ads-client-bundle.mjs')
writeFileSync(
  entry,
  [
    `export { setToken, getToken } from ${JSON.stringify(join(ROOT, 'src/services/api.js'))}`,
    `export * as pricing from ${JSON.stringify(join(ROOT, 'src/services/promotionPricingApi.js'))}`,
    `export * as promos from ${JSON.stringify(join(ROOT, 'src/services/adPromotionsApi.js'))}`,
  ].join('\n'),
)

await build({
  entryPoints: [entry],
  outfile: bundlePath,
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
})

const client = await import(`${pathToFileURL(bundlePath).href}?t=${Date.now()}`)

/** Every fetch the services make, recorded — nothing reaches the network. */
const calls = []
const realFetch = globalThis.fetch
const answerWith = (payload) => {
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options })
    return {
      ok: true,
      status: 200,
      json: async () => payload,
      text: async () => JSON.stringify(payload),
    }
  }
}

const lastCall = () => calls[calls.length - 1] || { options: {} }
const authOf = (call) => (call?.options?.headers || {}).Authorization || ''
const contentTypeOf = (call) => (call?.options?.headers || {})['Content-Type'] || ''

client.setToken('check-token-123')

answerWith({ services: [], tariffs: [] })
await client.pricing.getAdminPromotionPricing()
check(
  'getAdminPromotionPricing() надсилає Bearer-токен',
  authOf(lastCall()) === 'Bearer check-token-123',
  JSON.stringify(lastCall().options.headers || {}),
)

answerWith({ services: [], tariffs: [] })
await client.pricing.getPromotionPriceHistory()
check(
  'історія цін надсилає Bearer-токен',
  authOf(lastCall()) === 'Bearer check-token-123',
)

answerWith({ services: [], tariffs: [] })
await client.pricing.savePromotionService('tv_banner', {
  enabled: true,
  tariffs: [{ days: 3, price: 175, active: true }],
})
const priceWrite = lastCall()
check(
  'savePromotionService() — PATCH на адресу послуги',
  priceWrite.url.endsWith('/api/admin/promotion-pricing/tv_banner') &&
    priceWrite.options.method === 'PATCH',
  `${priceWrite.options.method} ${priceWrite.url}`,
)
check('savePromotionService() несе Bearer-токен', authOf(priceWrite) === 'Bearer check-token-123')
check(
  'savePromotionService() несе JSON-тіло й Content-Type',
  contentTypeOf(priceWrite) === 'application/json' &&
    (() => {
      try {
        const body = JSON.parse(priceWrite.options.body)
        return body.tariffs?.[0]?.price === 175
      } catch {
        return false
      }
    })(),
  String(priceWrite.options.body),
)

answerWith({ promotions: [], services: [] })
await client.promos.getAdminAdPromotions()
check(
  'getAdminAdPromotions() надсилає Bearer-токен',
  authOf(lastCall()) === 'Bearer check-token-123',
)

answerWith({ promotions: [], services: [] })
await client.promos.createAdPromotion({ title: 'Перевірка доступу', serviceKey: 'tv_banner' })
const createCall = lastCall()
check(
  'createAdPromotion() — POST з токеном і JSON-тілом',
  createCall.options.method === 'POST' &&
    authOf(createCall) === 'Bearer check-token-123' &&
    contentTypeOf(createCall) === 'application/json' &&
    (() => {
      try {
        return JSON.parse(createCall.options.body).title === 'Перевірка доступу'
      } catch {
        return false
      }
    })(),
  String(createCall.options.body).slice(0, 120),
)

answerWith({ promotions: [], services: [] })
await client.promos.pauseAdPromotion('check-id')
check(
  'pauseAdPromotion() — POST з токеном',
  lastCall().options.method === 'POST' && authOf(lastCall()) === 'Bearer check-token-123',
)

answerWith({ promotions: [], services: [] })
await client.promos.deleteAdPromotion('check-id')
check(
  'deleteAdPromotion() — DELETE з токеном',
  lastCall().options.method === 'DELETE' && authOf(lastCall()) === 'Bearer check-token-123',
)

client.setToken(null)
answerWith({ services: [], tariffs: [] })
await client.pricing.getAdminPromotionPricing()
check(
  'без сесії клієнт не вигадує токен (сервер відповість 401)',
  authOf(lastCall()) === '',
)

// The stub answered the client checks above; from here the real network is back,
// because the server below must answer for itself.
globalThis.fetch = realFetch

// ---------------------------------------------------------------------------
// 2. Сервер: справжній сервер на копії бази
// ---------------------------------------------------------------------------

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let ready = false
let serverErrors = ''
server.stdout.on('data', (chunk) => {
  if (chunk.toString().includes(`server on ${PORT}`)) ready = true
})
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
}

async function waitForServer(attempts = 80) {
  for (let i = 0; i < attempts; i += 1) {
    if (ready) {
      try {
        const response = await fetch(`${BASE}/api/promotion-pricing`)
        const type = response.headers.get('content-type') || ''
        if (response.ok && type.includes('application/json')) return true
      } catch {
        /* listening, not answering yet */
      }
    }
    if (server.exitCode !== null) return false
    await sleep(300)
  }
  return false
}

const api = async (path, { method = 'GET', token, body } = {}) => {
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

const login = async () => {
  const challenge = await (await fetch(`${BASE}/api/captcha`)).json()
  const response = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      password: config.password,
      captchaId: challenge.id,
      captchaAnswer: '1',
    }),
  })
  const body = await response.json().catch(() => null)
  return body?.token || ''
}

const money = (value) => Math.round(Number(value) || 0)

const DAY = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(ms).toISOString()

let createdPromotionId = ''

try {
  const up = await waitForServer()
  if (!up) {
    check('сервер піднявся', false, serverErrors.slice(0, 400))
    throw new Error('server did not start')
  }

  // --- 2a. Без токена закрито -------------------------------------------
  console.log('\nБез токена: обидві вкладки закриті')
  const noTokenPrice = await api('/admin/promotion-pricing')
  check('GET /admin/promotion-pricing без токена → 401', noTokenPrice.status === 401, String(noTokenPrice.status))
  const noTokenPromos = await api('/admin/ad-promotions')
  check('GET /admin/ad-promotions без токена → 401', noTokenPromos.status === 401, String(noTokenPromos.status))
  const noTokenWrite = await api('/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    body: { tariffs: [{ days: 3, price: 1, active: true }] },
  })
  check('PATCH ціни без токена → 401', noTokenWrite.status === 401, String(noTokenWrite.status))
  const noTokenPromoCreate = await api('/admin/ad-promotions', {
    method: 'POST',
    body: { title: 'Без токена', serviceKey: 'tv_banner' },
  })
  check('POST акції без токена → 401', noTokenPromoCreate.status === 401, String(noTokenPromoCreate.status))

  // --- 2b. Вітрина лишається публічною ----------------------------------
  console.log('\nВітрина: покупець бачить ціни без токена')
  const publicPrice = await api('/promotion-pricing')
  check('GET /promotion-pricing без токена → 200', publicPrice.status === 200, String(publicPrice.status))
  const publicPromos = await api('/ad-promotions')
  check('GET /ad-promotions без токена → 200', publicPromos.status === 200, String(publicPromos.status))

  const token = await login()
  check('вхід у панель видає токен', Boolean(token))

  // --- 2c. Вкладка «Ціни» ------------------------------------------------
  console.log('\nВкладка «Ціни»: читається й зберігається')
  const pricing = await api('/admin/promotion-pricing', { token })
  check('GET /admin/promotion-pricing з токеном → 200', pricing.status === 200, String(pricing.status))
  const services = pricing.body?.services || []
  const tariffs = pricing.body?.tariffs || []
  check('прайс містить шість послуг', services.length >= 6, String(services.length))
  const tvTerms = tariffs
    .filter((row) => row.serviceCode === 'tv_banner')
    .map((row) => Number(row.days))
    .sort((a, b) => a - b)
  check(
    'Тов-баннер продається на 1, 2, 3, 4, 5, 15, 30 днів',
    JSON.stringify(tvTerms) === JSON.stringify([1, 2, 3, 4, 5, 15, 30]),
    JSON.stringify(tvTerms),
  )

  const otherServicesBefore = services
    .filter((row) => row.code !== 'tv_banner')
    .map((row) => `${row.code}:${row.enabled !== false}:${row.order ?? 0}`)
    .sort()
  const tvBefore = tariffs.filter((row) => row.serviceCode === 'tv_banner')
  const threeBefore = money(tvBefore.find((row) => Number(row.days) === 3)?.price)
  const newThreePrice = threeBefore + 11

  const savedPrice = await api('/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: {
      tariffs: tvBefore.map((row) => ({
        days: Number(row.days),
        price: Number(row.days) === 3 ? newThreePrice : money(row.price),
        active: row.active !== false,
      })),
    },
  })
  check('PATCH ціни Тов-баннера з токеном → 200', savedPrice.status === 200, String(savedPrice.status))

  const afterPrice = await api('/admin/promotion-pricing', { token })
  const afterTariffs = afterPrice.body?.tariffs || []
  const storedThree = money(
    afterTariffs.find((row) => row.serviceCode === 'tv_banner' && Number(row.days) === 3)?.price,
  )
  check('нова ціна 3 днів справді збереглася', storedThree === newThreePrice, `${threeBefore} → ${storedThree}`)
  const otherServicesAfter = (afterPrice.body?.services || [])
    .filter((row) => row.code !== 'tv_banner')
    .map((row) => `${row.code}:${row.enabled !== false}:${row.order ?? 0}`)
    .sort()
  check(
    'решта пʼять послуг не змінилися',
    JSON.stringify(otherServicesBefore) === JSON.stringify(otherServicesAfter),
  )
  const otherTermsAfter = afterTariffs.filter(
    (row) => row.serviceCode === 'tv_banner' && Number(row.days) !== 3,
  )
  check(
    'решта строків Тов-баннера не змінилися',
    otherTermsAfter.length === tvBefore.length - 1,
    `${otherTermsAfter.length}`,
  )

  const history = await api('/admin/promotion-pricing/history', { token })
  check(
    'історія цін доступна й містить зміну',
    history.status === 200 && (history.body?.history || []).length > 0,
    String((history.body?.history || []).length),
  )

  // --- 2d. Вкладка «Знижки» ---------------------------------------------
  console.log('\nВкладка «Знижки»: створення, зміна, вимкнення, увімкнення')
  const promos = await api('/admin/ad-promotions', { token })
  check('GET /admin/ad-promotions з токеном → 200', promos.status === 200, String(promos.status))
  check('відповідь містить список послуг', (promos.body?.services || []).length >= 6)

  const now = Date.now()

  // Which term to discount: one that no live campaign already covers, so the
  // arithmetic below is unambiguous (another campaign would win the comparison
  // and the number would not be the one this check created).
  const beforeCreate = await api('/ad-promotions')
  const freeTerm = (
    ((beforeCreate.body?.offers?.tv_banner?.tariffs) || []).find((row) => !row.hasDiscount) || {}
  )
  const freeDays = Number(freeTerm.days)
  const freeBase = money(freeTerm.basePrice)
  check('є вільний строк Тов-баннера для перевірки знижки', freeDays > 0 && freeBase > 0, `${freeDays} / ${freeBase}`)

  const created = await api('/admin/ad-promotions', {
    method: 'POST',
    token,
    body: {
      serviceKey: 'tv_banner',
      title: 'Перевірка доступу — Тов-баннер',
      discountType: 'percent',
      discountValue: 20,
      planIds: [`tv_banner-${freeDays}`],
      startsAt: iso(now - 60 * 1000),
      endsAt: iso(now + 10 * DAY),
      note: 'технічна перевірка вкладки «Знижки»',
    },
  })
  check('POST акції з токеном → 201', created.status === 201, String(created.status))
  createdPromotionId = created.body?.promotion?.id || ''
  check('акція отримала ідентифікатор', Boolean(createdPromotionId))
  check(
    'акція одразу в списку',
    (created.body?.promotions || []).some((row) => row.id === createdPromotionId),
  )

  const priceOfTerm = async (days) => {
    const answer = await api('/ad-promotions')
    const row = ((answer.body?.offers?.tv_banner?.tariffs) || []).find(
      (item) => Number(item.days) === Number(days),
    )
    return money(row?.finalPrice)
  }

  const discounted = await priceOfTerm(freeDays)
  check(
    'покупець бачить ціну зі знижкою',
    discounted === Math.round(freeBase * 0.8),
    `${freeBase} → ${discounted}`,
  )

  const edited = await api(`/admin/ad-promotions/${createdPromotionId}`, {
    method: 'PATCH',
    token,
    body: { discountValue: 10 },
  })
  check('PATCH акції з токеном → 200', edited.status === 200, String(edited.status))
  check(
    'нова знижка збереглася',
    money((edited.body?.promotions || []).find((row) => row.id === createdPromotionId)?.discountValue) === 10,
  )

  const paused = await api(`/admin/ad-promotions/${createdPromotionId}/pause`, {
    method: 'POST',
    token,
    body: {},
  })
  check('вимкнення акції з токеном → 200', paused.status === 200, String(paused.status))
  check(
    'вимкнена акція має статус «пауза»',
    (paused.body?.promotions || []).find((row) => row.id === createdPromotionId)?.status === 'paused',
  )
  const pausedPrice = await priceOfTerm(freeDays)
  check('на паузі покупець платить звичайну ціну', pausedPrice === freeBase, String(pausedPrice))

  const resumed = await api(`/admin/ad-promotions/${createdPromotionId}/resume`, {
    method: 'POST',
    token,
    body: {},
  })
  check('увімкнення акції з токеном → 200', resumed.status === 200, String(resumed.status))
  check(
    'після увімкнення акція знову діє',
    ['active', 'scheduled'].includes(
      (resumed.body?.promotions || []).find((row) => row.id === createdPromotionId)?.status,
    ),
  )

  // --- 2e. Прибирання ----------------------------------------------------
  console.log('\nПрибирання: тестова акція видалена, ціна повернута')
  // A running campaign is history the owner may be selling under, so the server
  // asks for «вимкніть, потім видаляйте» — the check obeys the same rule.
  await api(`/admin/ad-promotions/${createdPromotionId}/pause`, { method: 'POST', token, body: {} })
  const removed = await api(`/admin/ad-promotions/${createdPromotionId}`, { method: 'DELETE', token })
  check('DELETE вимкненої акції з токеном → 200', removed.status === 200, String(removed.status))
  check(
    'тестової акції більше немає',
    !(removed.body?.promotions || []).some((row) => row.id === createdPromotionId),
  )
  const restoredPrice = await api('/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    token,
    body: {
      tariffs: tvBefore.map((row) => ({
        days: Number(row.days),
        price: money(row.price),
        active: row.active !== false,
      })),
    },
  })
  check('ціну Тов-баннера повернуто', restoredPrice.status === 200)
} catch (err) {
  failures += 1
  console.log(`  ✗ перевірка перервалася — ${err?.message || err}`)
} finally {
  stop()
  // The database is exactly what it was before this check ran.
  writeFileSync(DB_PATH, backup)
  for (const file of [entry, bundlePath]) {
    try {
      rmSync(file, { force: true })
    } catch {
      /* nothing to clean */
    }
  }
}

console.log(
  failures === 0
    ? '\nВсі перевірки пройдено: обидві вкладки відкриваються з токеном і закриті без нього.\n'
    : `\nПровалено перевірок: ${failures}\n`,
)
process.exit(failures === 0 ? 0 : 1)
