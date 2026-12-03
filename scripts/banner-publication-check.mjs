// ПРИЙМАЛЬНА ПЕРЕВІРКА РОЗПИСУ ПУБЛІКАЦІЇ БАНЕРІВ.
//
//   node scripts/banner-publication-check.mjs
//
// Попередні перевірки довели, що форма зберігає банер
// (banner-form-ui-check.mjs) і що весь сценарій проходить від чернетки до
// показу (banner-publish-flow-check.mjs). Ця перевіряє ІНШЕ, і саме те, за що
// власник платить: чи стоїть банер на сторінці рівно у свій строк, у своєму
// місці, і чи знімається він сам, коли строк минув. Обіцянки цього кроку:
//
//   1. ОДИН ГОДИННИК. Стан банера рахується з двох дат і одного `now`, а не
//      зберігається: до початку — «Запланований», у мить початку — «Активний»,
//      в останню мілісекунду строку — ще «Активний», на мілісекунду пізніше —
//      «Строк минув». Рішення власника (чернетка · пауза · знятий) перемагає
//      годинник.
//   2. ОДНЕ МІСЦЕ — ОДИН БАНЕР. Два банери в одному місці не дають сторінці
//      двох смуг: малюється перший за порядком, і це та сама функція, яку
//      викликає сторінка.
//   3. СВОЯ СТОРІНКА. Банер, куплений для каталогу, не з'являється на головній
//      і навпаки; банер «на всі сторінки» бачить кожна; банер, куплений на
//      цілий тип сторінок, бачить кожна сторінка цього типу — включно з новою.
//   4. БЕЗ КАРТИНКИ НЕ МАЛЮЄТЬСЯ нічого: битий значок між рядами товарів
//      гірший за порожнє місце.
//   5. ВИМКНЕНЕ МІСЦЕ. Перемикач місця в панелі закриває смугу, навіть якщо
//      банер активний.
//   6. САЙТ І СЕРВЕР. На справжньому сервері: запланований банер з'являється
//      САМ, у мить початку, без жодної дії власника; у мить завершення зникає
//      сам; пауза знімає його з показу, «Відновити» повертає; «Зняти з
//      публікації» не показує його більше ніколи; «Призупинити» строку, що
//      минув, відхиляється з поясненням.
//   7. ІСТОРІЯ. Кінець строку записується в історію банера один раз — «Строк
//      показу минув», — і другий прохід не додає другого рядка.
//   8. НІЧОГО ІНШОГО НЕ ЗРУШИЛО: місця, ціни, акції, замовлення, квитанції,
//      реквізити оплати й VIP/ТОП побайтово ті самі.
//
// db.json копіюється перед запуском і повертається назад: тестових банерів у
// базі власника не лишається.

import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(6600 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const DB = JSON.parse(BACKUP)

/** The name every row this check creates carries, so the restore can prove it. */
const MARK = 'Перевірка розпису'
const IMAGE = '/uploads/1796080738704-278761fb.png'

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
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

const url = (file) => pathToFileURL(resolve(ROOT, file)).href
const read = (file) => readFileSync(resolve(ROOT, file), 'utf8')
const seconds = (value) => `${Number(value).toFixed(1)} с`
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

// ── 1. One clock ──────────────────────────────────────────────────────────
const {
  BANNER_STATUS,
  bannerActionPatch,
  bannerAvailableActions,
  bannerStatus,
  bannersForTarget,
  isBannerLive,
  parseMoment,
  scheduleLabel,
  toInputMoment,
} = await import(url('src/lib/bannerSchedule.js'))
const { buildAdSlotRegistry } = await import(url('src/lib/adSlotRegistry.js'))
const { slotIsOpen } = await import(url('src/lib/adSlotMount.js'))

const registry = buildAdSlotRegistry({ rows: Array.isArray(DB.adSlots) ? DB.adSlots : [] })
const slotOf = (key) => registry.slots.find((slot) => slot.key === key) || null

const DAY_START = new Date('2026-12-10T00:00:00').getTime()
const DAY_END = new Date('2026-12-10T23:59:59.999').getTime()

console.log('Один годинник (чиста логіка)')

check(
  'календарний день читається як його початок і як його остання мілісекунда',
  parseMoment('2026-12-10') === DAY_START && parseMoment('2026-12-10', { end: true }) === DAY_END
)
check(
  'форма й база розуміють дату однаково — хвилина повертається тією самою',
  parseMoment(toInputMoment(DAY_START + 9 * HOUR + 30 * 60000)) === DAY_START + 9 * HOUR + 30 * 60000,
  toInputMoment(DAY_START + 9 * HOUR + 30 * 60000)
)

const window = { startsAt: '2026-12-10T09:00:00', endsAt: '2026-12-11T09:00:00' }
const atStart = new Date('2026-12-10T09:00:00').getTime()
const atEnd = new Date('2026-12-11T09:00:00').getTime()

check(
  'до початку — «Запланований»',
  bannerStatus(window, atStart - 1) === BANNER_STATUS.SCHEDULED,
  bannerStatus(window, atStart - 1)
)
check('у мить початку — «Активний»: банер не спізнюється ні на секунду', bannerStatus(window, atStart) === BANNER_STATUS.ACTIVE)
check(
  'в останню мить строку — ще «Активний»',
  bannerStatus(window, atEnd) === BANNER_STATUS.ACTIVE,
  bannerStatus(window, atEnd)
)
check(
  'на мілісекунду пізніше — «Строк минув»',
  bannerStatus(window, atEnd + 1) === BANNER_STATUS.EXPIRED,
  bannerStatus(window, atEnd + 1)
)
check(
  'рішення власника перемагає годинник: чернетка, пауза й знятий — не показуються',
  [BANNER_STATUS.DRAFT, BANNER_STATUS.PAUSED, BANNER_STATUS.UNPUBLISHED].every(
    (expected, index) =>
      bannerStatus(
        { ...window, status: ['draft', 'paused', 'unpublished'][index], enabled: false },
        atStart + HOUR
      ) === expected
  )
)
check(
  'без дат банер показується безстроково — «Без обмеження строку»',
  bannerStatus({}, Date.now()) === BANNER_STATUS.ACTIVE && scheduleLabel({}) === 'Без обмеження строку'
)
check(
  'строк сказаний одним рядком, з датою початку й завершення',
  /^з .+ по .+$/i.test(scheduleLabel(window)),
  scheduleLabel(window)
)

// ── 2. One place, one banner ──────────────────────────────────────────────
console.log('\nЩо малює сторінка')

const shopSlot = slotOf('shop_top')
const row = (id, over = {}) => ({
  id,
  title: `${MARK} ${id}`,
  imageUrl: IMAGE,
  status: 'published',
  enabled: true,
  href: 'https://example.com/promo',
  ...over,
})

const catalogRows = [
  row('c1', { pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', slotKey: 'catalog', sortOrder: 1 }),
  row('c2', { pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', slotKey: 'catalog', sortOrder: 2 }),
  row('future', {
    pageId: 'catalog',
    pageType: 'catalog',
    pagePath: '/catalog',
    slotKey: 'catalog_bottom',
    startsAt: new Date(Date.now() + DAY).toISOString(),
  }),
  row('expired', {
    pageId: 'catalog',
    pageType: 'catalog',
    pagePath: '/catalog',
    slotKey: 'catalog_grid',
    endsAt: new Date(Date.now() - DAY).toISOString(),
  }),
  row('paused', {
    pageId: 'catalog',
    pageType: 'catalog',
    pagePath: '/catalog',
    slotKey: 'catalog_grid',
    status: 'paused',
    enabled: false,
  }),
  row('unpublished', {
    pageId: 'catalog',
    pageType: 'catalog',
    pagePath: '/catalog',
    slotKey: 'catalog_grid',
    status: 'unpublished',
    enabled: false,
  }),
  row('no-image', { pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog', slotKey: 'catalog_grid', imageUrl: '' }),
  row('home', { pageId: 'home', pageType: 'home', pagePath: '/', slotKey: 'home_top' }),
  row('everywhere', { slotKey: 'content_top' }),
  row('family', { pageId: 'type:category', pageType: 'category', slotKey: 'shop_bottom' }),
]

const catalogTarget = { pageId: 'catalog', pageType: 'catalog', path: '/catalog' }
const shownOnCatalog = bannersForTarget(catalogRows, catalogTarget, Date.now())

check(
  'у каталозі малюються лише місця самого каталогу',
  Object.keys(shownOnCatalog).sort().join(',') === 'catalog,content_top',
  Object.keys(shownOnCatalog).join(', ')
)
check(
  'два банери в одному місці не дають двох смуг — перемагає перший за порядком',
  shownOnCatalog.catalog?.id === 'c1',
  shownOnCatalog.catalog?.id
)
check(
  'запланований, прострочений, на паузі, знятий і без картинки не малюються',
  ['catalog_bottom', 'catalog_grid'].every((key) => !shownOnCatalog[key]),
  Object.keys(shownOnCatalog).join(', ')
)
check(
  'банер, куплений для головної, у каталозі не з’являється',
  Object.values(shownOnCatalog).every((banner) => banner.id !== 'home')
)
check('банер «на всі сторінки» бачить кожна сторінка', shownOnCatalog.content_top?.id === 'everywhere')

const categoryTarget = { pageId: 'catalog-category-new-one', pageType: 'category', path: '/catalog?category=new' }
const shownOnCategory = bannersForTarget(catalogRows, categoryTarget, Date.now())
check(
  'банер, куплений на цілий тип сторінок, бачить і НОВА сторінка цього типу',
  shownOnCategory.shop_bottom?.id === 'family',
  Object.keys(shownOnCategory).join(', ')
)
check(
  'і не бачить нічого, що куплено для конкретної сторінки іншого типу',
  Object.values(shownOnCategory).every((banner) => !['c1', 'home'].includes(banner.id))
)
check(
  'битий файл не стає смугою: isBannerLive(false) без картинки',
  isBannerLive({ status: 'published', enabled: true, imageUrl: '' }) === false
)

// ── 3. A switched-off place draws nothing ─────────────────────────────────
console.log('\nВимкнене місце закриває смугу')

const openSlot = slotOf('catalog')
check(
  'увімкнене місце відчинене, вимкнене й осиротіле — закриті',
  slotIsOpen(openSlot) === true &&
    slotIsOpen({ ...openSlot, status: 'disabled' }) === false &&
    slotIsOpen({ ...openSlot, orphan: true }) === false,
  JSON.stringify({ open: openSlot?.status, disabled: slotIsOpen({ ...openSlot, status: 'disabled' }) })
)
const mountSource = read('src/components/ads/AdSlotMount.jsx')
check(
  'сторінка питає про відчинене місце перед тим, як малювати смугу',
  /slotIsOpen\(slot\)/.test(mountSource) && mountSource.includes('return null')
)
const hookSource = read('src/hooks/useAdSlotBanners.js')
check(
  'відкрита вкладка сама перевіряє годинник — банер зникає, коли строк минув і без перезавантаження',
  /setInterval/.test(hookSource) && /TICK_MS/.test(hookSource)
)

// ── 4–7. The real server, the real clock ──────────────────────────────────
const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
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

const snapshotOf = (db) =>
  JSON.stringify({
    adSlots: db.adSlots,
    bannerPaymentSettings: db.bannerPaymentSettings,
    bannerPaymentSettingsHistory: db.bannerPaymentSettingsHistory,
    promotionPricing: db.promotionPricing,
    adPromotions: db.adPromotions,
    bannerOrders: db.bannerOrders,
    orderReceipts: db.orderReceipts,
    categories: db.categories,
    productBanners: db.productBanners,
  })
const untouchedBefore = snapshotOf(DB)

try {
  for (let i = 0; i < 160 && !ready; i += 1) await sleep(100)
  check('сервер піднявся', ready, serverErrors.slice(0, 300))

  if (ready) {
    const request = async (path, { token, method = 'GET', body } = {}) => {
      const response = await fetch(`${BASE}/api${path}`, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      return { status: response.status, body: await response.json().catch(() => null) }
    }

    const captcha = await request('/captcha')
    const login = await request('/admin/login', {
      method: 'POST',
      body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
    })
    const token = login.body?.token || ''
    check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

    const live = (query) => request(`/banner-form/live?${query}`)
    const catalogLive = () => live('pageId=catalog&pageType=catalog&path=%2Fcatalog')
    const homeLive = () => live('pageId=home&pageType=home&path=%2F')
    const sellersLive = () => live('pageId=sellers&pageType=seller&path=%2Fsellers')

    const create = (body) => request('/banner-form/banners', { token, method: 'POST', body })
    const act = (id, action) =>
      request(`/banner-form/banners/${id}/actions/${action}`, { token, method: 'POST' })

    const banner = (name, over = {}) => ({
      title: `${MARK} ${name}`,
      pageId: 'catalog',
      pageType: 'catalog',
      pagePath: '/catalog',
      slotKey: 'catalog',
      imageUrl: IMAGE,
      imageWidth: 1240,
      imageHeight: 155,
      avgColor: '#22262b',
      href: 'https://example.com/promo',
      price: 900,
      startsAt: new Date(Date.now() - HOUR).toISOString(),
      endsAt: new Date(Date.now() + 5 * DAY).toISOString(),
      publish: true,
      ...over,
    })

    // ── 4. Published now, live now ──────────────────────────────────────────
    console.log('\nСервер: банер, опублікований зараз')

    const strip = await create(banner('смуга каталогу'))
    const stripId = strip.body?.banner?.id || ''
    check(
      'банер зі строком «зараз» опубліковано як активний',
      strip.status === 201 && strip.body?.banner?.status === 'active',
      `код ${strip.status}, ${JSON.stringify(strip.body?.errors || strip.body?.error || '')}`
    )
    const catalogNow = await catalogLive()
    check(
      'він одразу в своєму місці на своїй сторінці',
      catalogNow.body?.banners?.catalog?.id === stripId,
      JSON.stringify(Object.keys(catalogNow.body?.banners || {}))
    )
    check('на головній його немає', (await homeLive()).body?.banners?.catalog == null)

    const sellersStrip = await create(
      banner('смуга магазинів', {
        pageId: 'sellers',
        pageType: 'seller',
        pagePath: '/sellers',
        slotKey: 'shop_top',
        title: `${MARK} смуга магазинів`,
      })
    )
    check(
      'банер для сторінки продавців не потрапляє в каталог',
      sellersStrip.status === 201 && (await catalogLive()).body?.banners?.shop_top == null,
      `код ${sellersStrip.status}`
    )
    check('він стоїть на своїй сторінці', (await sellersLive()).body?.banners?.shop_top?.id === sellersStrip.body?.banner?.id)

    // ── 5. The schedule starts the banner by itself ─────────────────────────
    console.log('\nСервер: запланований банер вмикається сам')

    const startIn = 3
    const planned = await create(
      banner('запланована смуга', {
        slotKey: 'catalog_bottom',
        startsAt: new Date(Date.now() + startIn * 1000).toISOString(),
        title: `${MARK} запланована смуга`,
      })
    )
    const plannedId = planned.body?.banner?.id || ''
    check(
      'банер із датою початку в майбутньому — «Запланований»',
      planned.body?.banner?.status === 'scheduled',
      String(planned.body?.banner?.status || planned.status)
    )
    check(
      'до початку сайт його не показує',
      (await catalogLive()).body?.banners?.catalog_bottom == null
    )

    const startedAt = Date.now()
    let appearedAfter = null
    for (let i = 0; i < 40 && appearedAfter == null; i += 1) {
      await sleep(250)
      const answer = await catalogLive()
      if (answer.body?.banners?.catalog_bottom?.id === plannedId) appearedAfter = Date.now() - startedAt
    }
    check(
      'у мить початку він з’являється САМ — без жодної дії власника',
      appearedAfter != null && appearedAfter <= startIn * 1000 + 2500,
      appearedAfter == null ? 'не з’явився' : `через ${seconds(appearedAfter / 1000)}`
    )
    check(
      'і стоїть саме у своєму місці, не зсуваючи сусідню смугу',
      (await catalogLive()).body?.banners?.catalog?.id === stripId
    )

    // ── 6. Pause · resume · unpublish ───────────────────────────────────────
    console.log('\nСервер: пауза, відновлення, зняття')

    const paused = await act(stripId, 'pause')
    check(
      '«Призупинити» знімає банер із сайту, не втрачаючи нічого',
      paused.status === 200 &&
        paused.body?.banner?.status === 'paused' &&
        (await catalogLive()).body?.banners?.catalog == null,
      `код ${paused.status}`
    )
    const resumed = await act(stripId, 'resume')
    check(
      '«Відновити» повертає його на місце',
      resumed.status === 200 && (await catalogLive()).body?.banners?.catalog?.id === stripId,
      `код ${resumed.status}`
    )

    const unpublished = await act(plannedId, 'unpublish')
    check(
      '«Зняти з публікації» прибирає банер із сайту',
      unpublished.status === 200 &&
        unpublished.body?.banner?.status === 'unpublished' &&
        (await catalogLive()).body?.banners?.catalog_bottom == null,
      `код ${unpublished.status}`
    )

    const afterUnpublish = await request('/banner-form/banners', { token })
    const unpublishedRow = (afterUnpublish.body?.banners || []).find((one) => one.id === plannedId) || null
    check(
      'знятий банер не пропонує «Відновити» — лише усвідомлене «Опублікувати»',
      (unpublishedRow?.actions || []).includes('publish') &&
        !(unpublishedRow?.actions || []).includes('resume'),
      (unpublishedRow?.actions || []).join(', ')
    )
    check(
      'і сам він не повертається навіть за розписом — сайт його не показує',
      (await catalogLive()).body?.banners?.catalog_bottom == null
    )

    const republished = await act(plannedId, 'publish')
    check(
      'а рішення власника повертає його — банер знову на місці',
      republished.status === 200 &&
        (await catalogLive()).body?.banners?.catalog_bottom?.id === plannedId,
      `код ${republished.status}`
    )

    // ── 7. The schedule takes the banner down by itself ─────────────────────
    console.log('\nСервер: строк закінчується — банер зникає сам')

    const shortLife = 3
    const shortRow = await create(
      banner('короткий строк', {
        slotKey: 'catalog_grid',
        startsAt: new Date(Date.now() - HOUR).toISOString(),
        endsAt: new Date(Date.now() + shortLife * 1000).toISOString(),
        title: `${MARK} короткий строк`,
      })
    )
    const shortId = shortRow.body?.banner?.id || ''
    check(
      'банер із коротким строком стоїть у своєму місці',
      Boolean(shortId) && (await catalogLive()).body?.banners?.catalog_grid?.id === shortId,
      JSON.stringify(shortRow.body?.errors || shortRow.body?.error || shortRow.status)
    )

    const endedAt = Date.now()
    let goneAfter = null
    for (let i = 0; i < 40 && goneAfter == null; i += 1) {
      await sleep(250)
      const answer = await catalogLive()
      if (answer.body?.banners?.catalog_grid == null) goneAfter = Date.now() - endedAt
    }
    check(
      'у мить завершення сайт знімає його САМ',
      goneAfter != null && goneAfter <= shortLife * 1000 + 2500,
      goneAfter == null ? 'лишився на місці' : `через ${seconds(goneAfter / 1000)}`
    )
    check(
      'сусідній банер із довгим строком лишився — строки не переплуталися',
      (await catalogLive()).body?.banners?.catalog?.id === stripId
    )

    const list = await request('/banner-form/banners', { token })
    const shortListed = (list.body?.banners || []).find((one) => one.id === shortId) || null
    check(
      'у списку панелі він уже «Строк минув» — без жодної дії власника',
      shortListed?.status === 'expired',
      String(shortListed?.status)
    )

    const sweepFirst = await request('/banner-form/sweep', { token, method: 'POST' })
    const sweepSecond = await request('/banner-form/sweep', { token, method: 'POST' })
    const history = await request(`/banner-form/banners/${shortId}/history`, { token })
    const expireLines = (history.body?.history || []).filter((line) => line.label === 'Строк показу минув')
    check(
      'кінець строку записано в історію банера',
      expireLines.length === 1,
      (history.body?.history || []).map((line) => line.label).join(' · ')
    )
    check(
      'другий прохід не додає другого рядка — історія не роздувається',
      sweepFirst.status === 200 && sweepSecond.body?.count === 0 && expireLines.length === 1,
      `другий прохід: ${sweepSecond.body?.count}`
    )

    const expiredPublish = await act(shortId, 'publish')
    check(
      'опублікувати банер із минулим строком не можна — панель просить нову дату',
      // The refusal carries the field that caused it: «Строк показу вже минув —
      // змініть дату завершення» under `endsAt`, and the bar above names the
      // field. Either sentence has to mention the period running out.
      expiredPublish.status === 400 &&
        /минув/i.test(
          `${expiredPublish.body?.error || ''} ${expiredPublish.body?.errors?.endsAt || ''}`
        ),
      `код ${expiredPublish.status}, ${expiredPublish.body?.error || ''}`
    )

    // ── 8. Nothing else moved ───────────────────────────────────────────────
    console.log('\nНічого іншого не зрушило')
    const stillThere = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    check(
      'місця, ціни, акції, замовлення, квитанції й реквізити оплати ті самі',
      snapshotOf(stillThere) === untouchedBefore
    )
    check(
      'нові банери — тільки ті, що створила перевірка',
      (stillThere.adBanners || []).filter((one) => String(one.title || '').includes(MARK)).length === 4,
      String((stillThere.adBanners || []).filter((one) => String(one.title || '').includes(MARK)).length)
    )
  }
} finally {
  server.kill()
  writeFileSync(DB_PATH, BACKUP)
  const restored = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  check(
    'база повернута назад — тестових банерів не лишилося',
    !(restored.adBanners || []).some((one) => String(one.title || '').includes(MARK))
  )
  check('db.json побайтово той самий, що до перевірки', readFileSync(DB_PATH, 'utf8') === BACKUP)
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
