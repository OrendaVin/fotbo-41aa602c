// ЕТАП 3 — НАСКРІЗНА ПЕРЕВІРКА «Додати оголошення» → просування.
//
//   node tmp/task3-e2e-check.mjs
//
// Що саме перевіряється і навіщо саме так:
//
//   A. БЕЗКОШТОВНА ПУБЛІКАЦІЯ на СПРАВЖНЬОМУ сервері. Хук після закриття вікна
//      робить рівно один POST → на сервері з'являється рівно одне оголошення,
//      без платних послуг, без заявки на оплату й без VIP/ТОП.
//
//   B. ЦІНА У ВІКНІ = ЦІНА, ЯКУ СПИШЕ СЕРВЕР. Вікно рахує ціни з прайсу
//      власника (lib/tierPricing); той самий рядок і термін, названий у
//      /me/payments/service/prepare, мусить дати ту саму суму. Перевіряю кожен
//      термін у продажу — і VIP, і ТОП.
//
//   C. VIP/ТОП: ОДНЕ ОГОЛОШЕННЯ, ОДНА ЗАЯВКА, АКТИВАЦІЯ ЛИШЕ ПІСЛЯ
//      ПІДТВЕРДЖЕННЯ. Підготовка оплати нічого не створює й нічого не вмикає;
//      заявка створюється одна; до підтвердження власником оголошення
//      лишається звичайним; після підтвердження ряд увімкнений рівно на
//      куплений термін; друге підтвердження не додає нічого.
//
//   D. РОЗКЛАДКА Й ТЕЛЕФОН. Розмітка форми й вікна перевіряється на те, що
//      ламає горизонтальну прокрутку: фіксовані ширини, `min-w-[…]`,
//      `whitespace-nowrap` у рядках із довгими назвами, ширина колонки.
//
// db.json копіюється перед запуском і повертається після нього: тестових
// оголошень, заявок і платежів у реальній базі не лишається. Telegram
// вимкнений (TELEGRAM_DISABLE=1) — жодне повідомлення нікуди не йде.

import { spawn } from 'child_process'
import { mkdtempSync, readFileSync, writeFileSync, renameSync, readdirSync, unlinkSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join, resolve } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.E2E_PORT || String(4700 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')
const uploadsDir = 'public/uploads'
const uploadsBefore = new Set(existsSync(uploadsDir) ? readdirSync(uploadsDir) : [])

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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch (error) {
    /* already gone */
  }
}

async function waitForServer(attempts = 80) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/promotion-pricing`)
      if (response.ok) return true
    } catch (error) {
      /* not up yet */
    }
    await sleep(250)
  }
  return false
}

const json = async (path, { method = 'GET', token, body } = {}) => {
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

const captcha = async () => (await json('/captcha')).body?.id

const readDbFile = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))

let ctx = null

// ---------------------------------------------------------------------------
// Розрахунок цін вікна — той самий модуль, що читає саме вікно
// ---------------------------------------------------------------------------
async function loadPricingModel() {
  const workDir = mkdtempSync(join(tmpdir(), 'offer-prices-'))
  const entry = join(workDir, 'entry.mjs')
  const bundlePath = join(workDir, 'bundle.mjs')
  writeFileSync(
    entry,
    [
      `export { tierOffers } from ${JSON.stringify(join(ROOT, 'src/lib/tierPricing.js'))}`,
      `export { normalizePricingState } from ${JSON.stringify(
        join(ROOT, 'src/lib/promotionPricing.js')
      )}`,
    ].join('\n')
  )
  await build({
    entryPoints: [entry],
    outfile: bundlePath,
    bundle: true,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  })
  return import(`${pathToFileURL(bundlePath).href}?t=${Date.now()}`)
}

try {
  if (!(await waitForServer())) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 1200))
    stop()
    process.exit(1)
  }

  const adminPassword = JSON.parse(readFileSync('admin.config.json', 'utf8')).password
  const adminLogin = await json('/admin/login', {
    method: 'POST',
    body: { password: adminPassword, captchaId: await captcha(), captchaAnswer: '1' },
  })
  const adminToken = adminLogin.body?.token
  check('власник увійшов у панель', Boolean(adminToken), JSON.stringify(adminLogin.body).slice(0, 160))

  // --- продавець ---------------------------------------------------------
  const stamp = `${Date.now()}.${Math.random().toString(16).slice(2, 6)}`
  const registered = await json('/auth/register', {
    method: 'POST',
    body: {
      name: 'Тест Композер',
      email: `composer.${stamp}@example.com`,
      password: 'MarketTest2026',
      phone: '+380 (67) 200 30 40',
      captchaId: await captcha(),
      captchaAnswer: '1',
    },
  })
  const sellerToken = registered.body?.token
  check('акаунт продавця створено', registered.status === 201 && Boolean(sellerToken), JSON.stringify(registered.body).slice(0, 160))

  const shop = await json('/seller/register', {
    method: 'POST',
    token: sellerToken,
    body: {
      name: 'Композер Тест',
      phone: '+380 (67) 200 30 41',
      city: 'Київ',
      description: 'Тестовий магазин для наскрізної перевірки публікації.',
      captchaId: await captcha(),
      captchaAnswer: '1',
    },
  })
  const shopId = shop.body?.seller?.id
  check('магазин подано', shop.status === 201 && Boolean(shopId), JSON.stringify(shop.body).slice(0, 160))
  const approved = await json(`/admin/sellers/${shopId}/status`, {
    method: 'POST',
    token: adminToken,
    body: { status: 'approved' },
  })
  check('магазин підтверджено', approved.status === 200, JSON.stringify(approved.body).slice(0, 160))

  ctx = { sellerToken, adminToken, shopId }

  // =========================================================================
  console.log('\n[A] Безкоштовна публікація — рівно одне оголошення')
  // =========================================================================
  const draft = {
    collection: 'boxes',
    name: 'Мікс-бокс електроніки, 12 позицій',
    price: 4500,
    description:
      'Збірний бокс: смартфони, навушники та аксесуари. Перевірено, повний комплект, відправка Новою поштою того ж дня.',
    city: 'Київ',
    country: 'Україна',
    condition: 'new',
    quantity: 1,
    delivery: 'Нова пошта',
    bargaining: false,
    specs: [],
    images: [],
    video: [],
    inStock: true,
  }

  const paymentsBefore = (readDbFile().paymentRequests || []).length
  const published = await json('/seller/products', { method: 'POST', token: sellerToken, body: draft })
  const listing = published.body
  check('оголошення створено', published.status === 201 && Boolean(listing?.id), JSON.stringify(published.body).slice(0, 200))
  check('оголошення без платного ряду', String(listing?.promotionTier || 'none') === 'none', String(listing?.promotionTier))
  check('датa завершення просування порожня', !listing?.promotionExpiresAt)

  const mine = await json('/seller/products', { token: sellerToken })
  const sameName = (mine.body || []).filter((row) => row.name === draft.name)
  check('у кабінеті рівно одне таке оголошення', sameName.length === 1, `знайдено ${sameName.length}`)
  check(
    'жодної заявки на оплату від публікації',
    (readDbFile().paymentRequests || []).length === paymentsBefore,
    `було ${paymentsBefore}`
  )

  const productId = String(listing.id)
  const isPublic = ['approved', 'auto_approved'].includes(String(listing.moderationStatus))
  check('оголошення пройшло автоперевірку (його можна просувати)', isPublic, String(listing.moderationStatus))

  // =========================================================================
  console.log('\n[B] Ціна у вікні = ціна, яку спише сервер')
  // =========================================================================
  const model = await loadPricingModel()
  const settings = (await json('/promotion-settings')).body || {}
  const pricingRaw = (await json('/promotion-pricing')).body || {}
  const pricingState = model.normalizePricingState(
    { services: pricingRaw.services || [], tariffs: pricingRaw.tariffs || [] },
    { fillDefaults: false }
  )
  const offers = (await json('/ad-promotions')).body || null
  const rows = model.tierOffers(settings, pricingState, offers)
  const onSale = rows.filter((row) => row.onSale)
  check('VIP і ТОП продаються', onSale.length === 2, onSale.map((r) => r.id).join(', '))

  for (const row of onSale) {
    const terms = row.tariffs?.length ? row.tariffs : [{ days: row.days, price: row.price }]
    for (const term of terms) {
      const prepared = await json('/me/payments/service/prepare', {
        method: 'POST',
        token: sellerToken,
        body: { serviceType: 'promotion', productId, tier: row.id, days: term.days },
      })
      const amount = prepared.body?.service?.amount
      check(
        `${row.label} · ${term.days} днів — вікно ${term.price} ₴ = сервер ${amount} ₴`,
        prepared.status === 200 && Number(amount) === Number(term.price),
        JSON.stringify(prepared.body).slice(0, 200)
      )
    }
  }

  check(
    'підготовка оплати не створила заявки',
    (readDbFile().paymentRequests || []).length === paymentsBefore,
    `було ${paymentsBefore}`
  )
  const afterPrepare = (await json('/seller/products', { token: sellerToken })).body || []
  check(
    'підготовка оплати не ввімкнула ряд',
    String(afterPrepare.find((r) => String(r.id) === productId)?.promotionTier || 'none') === 'none'
  )

  // =========================================================================
  console.log('\n[C] VIP: одна заявка, активація лише після підтвердження')
  // =========================================================================
  const vipRow = onSale.find((row) => row.id === 'vip')
  const vipTerm = vipRow.tariffs?.length ? vipRow.tariffs[0] : { days: vipRow.days, price: vipRow.price }
  const vipDays = Number(vipTerm.days)

  const request = await json('/me/payments/service', {
    method: 'POST',
    token: sellerToken,
    body: { serviceType: 'promotion', productId, tier: 'vip', days: vipDays, submit: false },
  })
  const paymentRequest = request.body?.request
  check('заявку на оплату створено', Boolean(paymentRequest?.id), JSON.stringify(request.body).slice(0, 220))
  check('сума заявки = ціна терміну', Number(paymentRequest?.amount) === Number(vipTerm.price), `${paymentRequest?.amount} vs ${vipTerm.price}`)
  check('заявка чекає оплати', String(paymentRequest?.status) === 'pending', String(paymentRequest?.status))

  const beforeConfirm = (await json('/seller/products', { token: sellerToken })).body || []
  const rowBefore = beforeConfirm.find((r) => String(r.id) === productId)
  check(
    'до підтвердження ряд НЕ увімкнено',
    String(rowBefore?.promotionTier || 'none') === 'none',
    String(rowBefore?.promotionTier)
  )

  const confirmed = await json(`/admin/payment-requests/${paymentRequest.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('власник підтвердив оплату', confirmed.status === 200, JSON.stringify(confirmed.body).slice(0, 220))

  const dbNow = readDbFile()
  const afterConfirm = (await json('/seller/products', { token: sellerToken })).body || []
  const rowAfter = afterConfirm.find((r) => String(r.id) === productId)
  check('після підтвердження ряд увімкнено', String(rowAfter?.promotionTier) === 'vip', String(rowAfter?.promotionTier))

  const endsAt = new Date(rowAfter?.promotionExpiresAt || 0).getTime()
  const expected = Date.now() + vipDays * 24 * 60 * 60 * 1000
  check(
    `ряд діє рівно ${vipDays} днів`,
    Math.abs(endsAt - expected) < 6 * 60 * 60 * 1000,
    new Date(endsAt).toISOString()
  )

  const promotionRows = (dbNow.promotions || []).filter((row) => String(row.listingId) === productId)
  check('записано одне просування', promotionRows.length === 1, `знайдено ${promotionRows.length}`)
  check(
    'активовано на оплачений термін',
    Number(promotionRows[0]?.days) === vipDays,
    String(promotionRows[0]?.days)
  )
  check(
    'платіж один на це оголошення',
    (dbNow.paymentRequests || []).filter((row) => String(row.refId) === productId).length === 1
  )

  const again = await json(`/admin/payment-requests/${paymentRequest.id}/confirm`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  const dbAgain = readDbFile()
  check('друге підтвердження відхилено', again.status === 400, JSON.stringify(again.body).slice(0, 160))
  check(
    'другого просування не з’явилося',
    (dbAgain.promotions || []).filter((row) => String(row.listingId) === productId).length === 1
  )
  check(
    'другого оголошення не з’явилося',
    (await json('/seller/products', { token: sellerToken })).body.filter((r) => r.name === draft.name).length === 1
  )

  // =========================================================================
  console.log('\n[C2] Оголошення на модерації: VIP не веде в глухий чек')
  // =========================================================================
  // Друге оголошення, яке чекає модератора: сервер відмовляє в оплаті ряду
  // («Спочатку дочекайтесь публікації»), тому хук мусить не вести продавця на
  // сторінку оплати, а сказати, що VIP/ТОП доступні після схвалення.
  const pendingDraft = { ...draft, name: 'Бокс аксесуарів, що чекає перевірки' }
  const pending = await json('/seller/products', { method: 'POST', token: sellerToken, body: pendingDraft })
  const pendingId = String(pending.body?.id || '')
  check('друге оголошення створено', Boolean(pendingId), JSON.stringify(pending.body).slice(0, 160))
  const toReview = await json(`/admin/products/${pendingId}/status`, {
    method: 'POST',
    token: adminToken,
    body: { status: 'pending_review', collection: 'boxes' },
  })
  check('оголошення поставлено на перевірку', toReview.status === 200, JSON.stringify(toReview.body).slice(0, 160))

  const blocked = await json('/me/payments/service/prepare', {
    method: 'POST',
    token: sellerToken,
    body: { serviceType: 'promotion', productId: pendingId, tier: 'vip', days: vipDays },
  })
  check(
    'сервер не продає ряд для оголошення на модерації',
    blocked.status === 400 && /публікац/i.test(String(blocked.body?.error || '')),
    JSON.stringify(blocked.body).slice(0, 160)
  )
  const hookSource = readFileSync(join(ROOT, 'src/features/promotion/usePublishFlow.js'), 'utf8')
  check(
    'хук перевіряє публікацію перед переходом на оплату',
    hookSource.includes('isPublicListing(saved)') && hookSource.includes('setDeferredPromotion(true)')
  )
  check(
    'форма пояснює, коли VIP/ТОП стане доступним',
    readFileSync(join(ROOT, 'src/features/seller/SellerProductForm.jsx'), 'utf8').includes(
      'VIP чи ТОП можна купити після схвалення'
    )
  )
  check(
    'неоплачений ряд не ввімкнувся й тут',
    String(
      ((await json('/seller/products', { token: sellerToken })).body || []).find(
        (r) => String(r.id) === pendingId
      )?.promotionTier || 'none'
    ) === 'none'
  )

  // =========================================================================
  console.log('\n[D] Форма й вікно: телефон і комп’ютер')
  // =========================================================================
  const form = readFileSync(join(ROOT, 'src/features/seller/SellerProductForm.jsx'), 'utf8')
  const dialog = readFileSync(join(ROOT, 'src/features/promotion/PromotionOfferDialog.jsx'), 'utf8')
  const sheet = readFileSync(join(ROOT, 'src/features/seller/ListingFormField.jsx'), 'utf8')

  check('колонка форми обмежена max-w-narrow', form.includes('max-w-narrow'))
  check(
    'вікно на телефоні — нижня панель, на комп’ютері — центр',
    dialog.includes('items-end') && dialog.includes('sm:items-center')
  )
  check('вікно не ширше за екран', dialog.includes('w-full max-w-lg'))
  check('висота вікна обмежена й прокручується', dialog.includes('max-h-[92vh]') && dialog.includes('overflow-y-auto'))
  check('на телефоні вікно притиснуте до низу без полів', dialog.includes('p-0') && dialog.includes('sm:p-6'))
  check(
    'довгі назви обрізаються, а не тягнуть рядок',
    dialog.includes('line-clamp-1') && dialog.includes('min-w-0 truncate')
  )
  check(
    'сума в рядку не стискається',
    dialog.includes('shrink-0 text-right') || dialog.includes('shrink-0 text-right font-sans')
  )
  check(
    'жодних фіксованих ширин у формі',
    !/(?<!max-)w-\[\d/.test(form) && !/(?<!max-)w-\[\d/.test(sheet),
    'знайдено w-[…]'
  )
  check('жодного whitespace-nowrap у формі', !form.includes('whitespace-nowrap'))
  check('панель публікації липка лише з sm', form.includes('sm:sticky'))
  check('вікно закривається ✕ і Esc', dialog.includes('aria-label="Закрити й опублікувати без просування"') && dialog.includes("event.key === 'Escape'"))
  check('поки публікуємо — кнопки вікна заблоковані', dialog.includes('disabled={publishing}'))
  check(
    'сказано, що оголошення ще не опубліковане',
    dialog.includes('Оголошення ще не опубліковане')
  )
  check(
    'вікно тримає ту саму ширину й шапку, що й вікна тарифів',
    dialog.includes('max-w-lg') && dialog.includes('px-5 py-4 text-white sm:px-6')
  )
  check(
    'головна кнопка вікна — той самий розмір, що в інших вікнах',
    dialog.includes('rounded-lg bg-buy px-4 py-3 font-sans text-sm font-bold')
  )
} catch (error) {
  failures += 1
  console.log(`\n  ✗ перевірка обірвалася: ${error?.message || error}`)
  if (serverErrors) console.log(serverErrors.slice(0, 1200))
} finally {
  stop()
  // База повертається такою, якою була: жодного тестового оголошення, заявки
  // чи платежу в реальних даних не лишається.
  writeFileSync(`${DB_PATH}.e2e-backup`, backup)
  renameSync(`${DB_PATH}.e2e-backup`, DB_PATH)
  if (existsSync(uploadsDir)) {
    for (const file of readdirSync(uploadsDir)) {
      if (!uploadsBefore.has(file)) {
        try {
          unlinkSync(join(uploadsDir, file))
        } catch (error) {
          /* файл уже прибрано */
        }
      }
    }
  }
}

console.log(failures === 0 ? '\nУсі перевірки пройдено.' : `\nПровалено: ${failures}`)
process.exit(failures === 0 ? 0 : 1)
