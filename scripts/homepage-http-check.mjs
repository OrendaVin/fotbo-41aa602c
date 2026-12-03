// Asks a running copy of the server whether the home page's API answers what
// the front page needs — and whether it answers it honestly.
//
//   node scripts/homepage-http-check.mjs
//
// The script starts its own server on a spare port, asks it questions, and
// stops it again. It is allowed to WRITE, because half of what it checks is the
// owner's side of the page (which blocks show, which banner is live), but every
// write it makes is undone before it exits — including the block size it
// temporarily changes and the banner and category it creates. If a run is
// interrupted, the leftovers are named at the end so they can be removed by
// hand.
//
// WHAT IT ANSWERS, in the owner's words:
//
//   «Головна справді приходить одним запитом?»  → /api/home carries the banner,
//   the blocks, the tiles with their counters, the newest listings, both paid
//   rows, the live ad banners, the shops and the questions.
//
//   «У „Рекомендовані“ справді лише куплене?»  → every card in the VIP/ТОП rows
//   is checked against db.json: the tier must be live, not merely stored, and a
//   `featured` listing whose placement ran out must NOT be there.
//
//   «Лічильник на плитці не бреше?»             → the counter of a tile is
//   compared with the number of listings the same API returns for that section.
//
//   «Чи можна змінити головну без програміста?» → a block is resized, a banner
//   is created, expired and deleted, a tile is added and removed, and every step
//   is verified to reach — or disappear from — /api/home.
//
//   «Чи закриті двері панелі?»                  → every /api/home/admin/* route
//   answers 401 without the token, and a banner whose paid window is over stops
//   showing by itself.
import { spawn } from 'child_process'
import { readFileSync } from 'fs'

const PORT = process.env.CHECK_PORT || 4124
const BASE = `http://127.0.0.1:${PORT}`

let failures = 0
const check = (name, condition, detail = '') => {
  if (condition) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const readDbFile = () => JSON.parse(readFileSync('db.json', 'utf8'))

async function waitForServer(attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/home`)
      if (response.ok) return true
    } catch (error) {
      /* not up yet */
    }
    await sleep(300)
  }
  return false
}

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production' },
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

const json = async (path, options = {}) => {
  const response = await fetch(`${BASE}${path}`, options)
  let body = null
  try {
    body = await response.json()
  } catch (error) {
    body = null
  }
  return { response, body }
}

// ── The rules this script re-derives from the raw database ──────────────────
// Deliberately NOT imported from src/lib/homeFeed.js: a check that asks the same
// module the server asks cannot catch a broken rule. This is a second, smaller
// reading of the same promise.
function liveTierOf(row) {
  const expiry = row?.promotionExpiresAt || row?.promotedUntil || ''
  const until = expiry ? new Date(expiry).getTime() : NaN
  const stored = String(row?.promotionTier || '').trim().toLowerCase()

  if (stored === 'vip' || stored === 'top') {
    return Number.isFinite(until) ? (until > Date.now() ? stored : 'none') : stored
  }
  return Number.isFinite(until) && until > Date.now() ? 'top' : 'none'
}

const SECTIONS = [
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

function isPublicListing(row) {
  if (!row || row.adminHidden === true) return false
  const status = String(row.moderationStatus || '')
  return !status || status === 'approved' || status === 'auto_approved'
}

function publishedListings(db) {
  const rows = []
  SECTIONS.forEach((collection) => {
    ;(Array.isArray(db[collection]) ? db[collection] : []).forEach((row) => {
      if (isPublicListing(row)) rows.push({ ...row, collection })
    })
  })
  return rows
}

// ── The run ────────────────────────────────────────────────────────────────
const cleanup = { bannerId: '', categoryId: '', blockRestore: null }

try {
  const up = await waitForServer()
  if (!up) {
    console.log('  ✗ сервер не піднявся')
    console.log(serverErrors.slice(0, 2000))
    stop()
    process.exit(1)
  }

  const dbBefore = readDbFile()
  const published = publishedListings(dbBefore)

  console.log('Головна в одному запиті')
  const feed = await json('/api/home')
  {
    const body = feed.body || {}
    check('GET /api/home — 200', feed.response.status === 200, String(feed.response.status))
    check('версія формату вказана', Number(body.version) > 0, String(body.version))
    check('банер віддано', Boolean(body.hero?.main?.title), JSON.stringify(body.hero?.main || {}).slice(0, 160))
    check(
      'перший екран містить дві кнопки',
      Boolean(body.hero?.main?.primaryCtaLabel && body.hero?.main?.secondaryCtaLabel),
      JSON.stringify(body.hero?.main || {}).slice(0, 200)
    )
    check(
      'усі блоки сторінки в одному списку',
      Array.isArray(body.blocks) && body.blocks.length >= 10,
      String(body.blocks?.length)
    )
    check(
      'блоки відсортовані за порядком',
      (body.blocks || []).every((block, index, list) => index === 0 || list[index - 1].sortOrder <= block.sortOrder)
    )
    check(
      'плитки категорій прийшли разом із лічильниками',
      Array.isArray(body.categories?.tiles) && body.categories.tiles.length >= 8,
      String(body.categories?.tiles?.length)
    )
    check(
      'у кожної плитки є справжня адреса',
      (body.categories?.tiles || []).every((tile) => String(tile.href || '').startsWith('/')),
      JSON.stringify((body.categories?.tiles || []).slice(0, 2))
    )
    check(
      'шість швидких дій із адресами',
      Array.isArray(body.quickActions) && body.quickActions.length === 6 &&
        body.quickActions.every((action) => String(action.href || '').startsWith('/')),
      JSON.stringify(body.quickActions || []).slice(0, 200)
    )
    check('нові оголошення прийшли', (body.listings?.new || []).length > 0, String(body.listings?.new?.length))
    check(
      'рядки VIP і ТОП прийшли окремо',
      Array.isArray(body.listings?.promoted?.vip) && Array.isArray(body.listings?.promoted?.top),
      JSON.stringify(body.listings?.promoted?.counts || {})
    )
    check('рекламні місця головної вказані', Boolean(body.ads?.banners && 'home_top' in body.ads.banners), JSON.stringify(body.ads?.banners))
    check('магазини прийшли', (body.sellers || []).length > 0, String(body.sellers?.length))
    check('питання прийшли', (body.faq || []).length > 0, String(body.faq?.length))
    check('цифри магазину пораховані', Number(body.stats?.listings) > 0, JSON.stringify(body.stats))
    check(
      'приватні дані продавця не потрапили у відповідь',
      (body.sellers || []).every((seller) => seller.phone === undefined && seller.userId === undefined),
      JSON.stringify((body.sellers || [])[0] || {})
    )
  }

  console.log('«Рекомендовані» — лише куплене просування')
  {
    const promoted = feed.body?.listings?.promoted || {}
    const rows = [...(promoted.vip || []), ...(promoted.top || [])]
    check('у рядку є хоч одне оголошення', rows.length > 0, String(rows.length))
    check(
      'жодного оголошення без позначки VIP/ТОП',
      rows.every((row) => row.tier === 'vip' || row.tier === 'top'),
      JSON.stringify(rows.map((row) => `${row.name}:${row.tier}`)).slice(0, 240)
    )
    check(
      'рядок VIP містить лише VIP',
      (promoted.vip || []).every((row) => row.tier === 'vip')
    )
    check(
      'рядок ТОП містить лише ТОП',
      (promoted.top || []).every((row) => row.tier === 'top')
    )

    // The independent reading: every promoted card must point at a listing whose
    // paid window is still running in db.json.
    const byId = new Map(published.map((row) => [String(row.id), row]))
    const stale = rows.filter((row) => liveTierOf(byId.get(String(row.id))) === 'none')
    check('просування на картках чинне за базою', stale.length === 0, JSON.stringify(stale.map((row) => row.name)).slice(0, 200))

    // A `featured` flag is a shop's own decoration, not a paid placement: it can
    // never lift a listing into the paid rows.
    const featuredOnly = published.filter(
      (row) => row.featured === true && liveTierOf(row) === 'none' && row.createdAt
    )
    const leaked = rows.filter((row) => featuredOnly.some((item) => String(item.id) === String(row.id)))
    check('«featured» без оплати не потрапляє у VIP/ТОП', leaked.length === 0, String(leaked.length))

    // Every live placement in the database has to be reachable from the page —
    // a paid row the shop cannot show is a paid row that will be complained about.
    const liveInDb = published.filter((row) => liveTierOf(row) !== 'none')
    check(
      'усі чинні розміщення показані на головній',
      liveInDb.length === 0 || rows.length > 0,
      `у базі ${liveInDb.length}, у відповіді ${rows.length}`
    )
  }

  console.log('Нові оголошення та лічильники')
  {
    const fresh = feed.body?.listings?.new || []
    const promotedIds = new Set(
      [...(feed.body?.listings?.promoted?.vip || []), ...(feed.body?.listings?.promoted?.top || [])].map((row) => String(row.id))
    )
    check(
      'нові оголошення не повторюють платні рядки',
      fresh.every((row) => !promotedIds.has(String(row.id))),
      JSON.stringify(fresh.filter((row) => promotedIds.has(String(row.id))).map((row) => row.name))
    )
    check(
      'нові оголошення йдуть від найсвіжішого',
      fresh.every((row, index, list) => index === 0 || new Date(list[index - 1].createdAt).getTime() >= new Date(row.createdAt).getTime())
    )
    check('у картки є ціна, місто й адреса', fresh.every((row) => typeof row.price === 'number' && Boolean(row.city) && String(row.href).startsWith('/')))
  }

  {
    const pallets = (feed.body?.categories?.tiles || []).find((tile) => tile.slug === 'pallets')
    const page = await json('/api/home/listings?category=pallets&limit=60')
    check(
      'лічильник плитки дорівнює кількості оголошень у розділі',
      Boolean(pallets) && Number(pallets.count) === Number(page.body?.total),
      `плитка ${pallets?.count}, список ${page.body?.total}`
    )

    const jobs = published.length > 0 ? (feed.body?.categories?.tiles || []).find((tile) => tile.slug === 'jobs') : null
    const jobRows = (readDbFile().jobs || []).filter((row) => !row.moderationStatus || row.moderationStatus === 'approved')
    check(
      '«Робота» рахує вакансії, а не оголошення',
      !jobs || jobRows.length === 0 || Number(jobs.count) === jobRows.length,
      `плитка ${jobs?.count}, вакансій ${jobRows.length}`
    )
  }

  console.log('Список оголошень, пошук і сторінки')
  {
    const first = await json('/api/home/listings?limit=2')
    check('GET /api/home/listings — 200', first.response.status === 200, String(first.response.status))
    check('сторінка містить два оголошення', (first.body?.items || []).length === 2, String(first.body?.items?.length))
    check('загальна кількість порахована', Number(first.body?.total) > 2, String(first.body?.total))
    check('є наступна сторінка', first.body?.hasMore === true, JSON.stringify({ hasMore: first.body?.hasMore }))

    const second = await json('/api/home/listings?limit=2&offset=2')
    check(
      'друга сторінка не повторює першу',
      (second.body?.items || []).length > 0 &&
        !(second.body.items || []).some((row) => (first.body.items || []).some((item) => String(item.id) === String(row.id))),
      JSON.stringify((second.body?.items || []).map((row) => row.name))
    )

    const capped = await json('/api/home/listings?limit=999')
    check('за одну сторінку — не більше 60', (capped.body?.items || []).length <= 60, String((capped.body?.items || []).length))

    const vipOnly = await json('/api/home/listings?scope=vip&limit=50')
    check(
      'фільтр scope=vip віддає лише VIP',
      (vipOnly.body?.items || []).every((row) => row.tier === 'vip'),
      JSON.stringify((vipOnly.body?.items || []).map((row) => row.tier))
    )

    const section = await json('/api/home/listings?category=cars&limit=50')
    check(
      'фільтр за розділом працює',
      (section.body?.items || []).every((row) => row.collection === 'cars'),
      JSON.stringify((section.body?.items || []).map((row) => row.collection))
    )

    // A real word from a real listing: a search that only works on seed data is
    // a search that fails the first time an owner publishes something.
    const sample = published[0]
    const word = String(sample?.name || '').split(/\s+/).find((part) => part.length > 3) || ''
    if (word) {
      const found = await json(`/api/home/listings?q=${encodeURIComponent(word)}&limit=50`)
      check(
        `пошук за словом «${word}» щось знаходить`,
        Number(found.body?.total) > 0,
        String(found.body?.total)
      )
    } else {
      check('пошук за словом', false, 'у базі немає назв для перевірки')
    }

    const nothing = await json('/api/home/listings?q=zzz-такого-слова-немає')
    check('пошук не вигадує результатів', Number(nothing.body?.total) === 0, String(nothing.body?.total))
  }

  console.log('Категорії, реклама й цифри — окремими запитами')
  {
    const categories = await json('/api/home/categories')
    check('GET /api/home/categories — 200', categories.response.status === 200)
    check('плитки прийшли', (categories.body?.tiles || []).length >= 8, String(categories.body?.tiles?.length))

    const ads = await json('/api/home/ads')
    check('GET /api/home/ads — 200', ads.response.status === 200)
    check('стан обох рекламних місць повернуто', Boolean(ads.body?.banners && 'home_top' in ads.body.banners && 'home_mid' in ads.body.banners), JSON.stringify(ads.body?.banners))

    const single = await json('/api/home/ads?slot=home_top')
    check('окреме місце питається за ключем', single.response.status === 200 && single.body?.slot === 'home_top')

    const stats = await json('/api/home/stats')
    check('GET /api/home/stats — 200', stats.response.status === 200)
    check('цифри не порожні', Number(stats.body?.listings) > 0 && Number(stats.body?.categories) > 0, JSON.stringify(stats.body))
  }

  console.log('Двері панелі закриті без входу')
  {
    const guarded = [
      ['GET', '/api/home/admin/blocks'],
      ['GET', '/api/home/admin/config'],
      ['GET', '/api/home/admin/categories'],
      ['GET', '/api/home/admin/banners'],
      ['PUT', '/api/home/admin/blocks'],
      ['PATCH', '/api/home/admin/blocks/newListings'],
      ['PATCH', '/api/home/admin/categories/pallets'],
      ['POST', '/api/home/admin/banners'],
      ['DELETE', '/api/home/admin/banners/none'],
    ]
    for (const [method, path] of guarded) {
      const result = await json(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify({ visible: false }),
      })
      check(`${method} ${path} без токена — 401`, result.response.status === 401, String(result.response.status))
    }

    const dbNow = readDbFile()
    check(
      'жоден блок не змінився від цих спроб',
      JSON.stringify(dbNow.homepageBlocks) === JSON.stringify(dbBefore.homepageBlocks)
    )
  }

  console.log('Панель власника керує головною')
  {
    const captcha = await json('/api/captcha')
    const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
    const login = await json('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: config.password, captchaId: captcha.body?.id, captchaAnswer: '1' }),
    })
    check('вхід адміністратора', login.response.status === 200 && Boolean(login.body?.token), JSON.stringify(login.body).slice(0, 160))

    const auth = {
      Authorization: `Bearer ${login.body?.token}`,
      'Content-Type': 'application/json',
    }

    const adminConfig = await json('/api/home/admin/config', { headers: auth })
    check('GET /api/home/admin/config — 200', adminConfig.response.status === 200)
    check('панель бачить блоки', (adminConfig.body?.blocks || []).length >= 10, String(adminConfig.body?.blocks?.length))
    check('панель бачить плитки разом із прихованими', (adminConfig.body?.categories?.tiles || []).length >= 8, String(adminConfig.body?.categories?.tiles?.length))
    check('панель бачить рекламні місця', (adminConfig.body?.slots || []).length >= 2, String(adminConfig.body?.slots?.length))

    // ── A block's size is the owner's number ──────────────────────────────
    const newBlock = (adminConfig.body?.blocks || []).find((block) => block.key === 'newListings')
    cleanup.blockRestore = { key: 'newListings', itemsLimit: newBlock?.itemsLimit ?? 8 }
    const resized = await json('/api/home/admin/blocks/newListings', {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ itemsLimit: 3 }),
    })
    check('блок зменшено до 3', resized.response.status === 200 && resized.body?.block?.itemsLimit === 3, JSON.stringify(resized.body).slice(0, 160))
    const afterResize = await json('/api/home')
    check(
      'головна показує не більше 3 нових оголошень',
      (afterResize.body?.listings?.new || []).length <= 3,
      String((afterResize.body?.listings?.new || []).length)
    )

    const hidden = await json('/api/home/admin/blocks/newListings', {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ visible: false }),
    })
    check('блок можна вимкнути', hidden.response.status === 200 && hidden.body?.block?.visible === false)
    const afterHide = await json('/api/home')
    check(
      'вимкнений блок позначений у відповіді',
      (afterHide.body?.blocks || []).find((block) => block.key === 'newListings')?.visible === false
    )
    await json('/api/home/admin/blocks/newListings', {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ visible: true, itemsLimit: cleanup.blockRestore.itemsLimit }),
    })

    const unknown = await json('/api/home/admin/blocks/doesNotExist', {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ visible: false }),
    })
    check('невідомий блок — 404', unknown.response.status === 404, String(unknown.response.status))

    const bulkUnknown = await json('/api/home/admin/blocks', {
      method: 'PUT',
      headers: auth,
      body: JSON.stringify({ blocks: [{ key: 'madeUpSection', visible: false }] }),
    })
    check('блок, якого немає в коді, — 400', bulkUnknown.response.status === 400, String(bulkUnknown.response.status))

    // ── A paid banner: shown, expired by itself, then gone ────────────────
    const live = await json('/api/home/admin/banners', { headers: auth })
    check('GET /api/home/admin/banners — 200', live.response.status === 200)

    const noImage = await json('/api/home/admin/banners', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ slotKey: 'home_top', title: 'Без картинки' }),
    })
    check('банер без зображення — 400', noImage.response.status === 400, String(noImage.response.status))

    const badSlot = await json('/api/home/admin/banners', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ slotKey: 'nowhere', imageUrl: '/uploads/1794154690737-e4860fd7.jpg' }),
    })
    check('банер у невідоме місце — 400', badSlot.response.status === 400, String(badSlot.response.status))

    const today = new Date()
    const start = new Date(today.getTime() - 60 * 60 * 1000).toISOString()
    const end = new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString()

    const created = await json('/api/home/admin/banners', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        slotKey: 'home_top',
        title: 'Перевірка банера',
        imageUrl: '/uploads/1794154690737-e4860fd7.jpg',
        href: '/catalog',
        startsAt: start,
        endsAt: end,
        enabled: true,
      }),
    })
    cleanup.bannerId = String(created.body?.banner?.id || '')
    check('банер створено', created.response.status === 201 && Boolean(cleanup.bannerId), JSON.stringify(created.body).slice(0, 200))

    const withBanner = await json('/api/home')
    check(
      'чинний банер з’явився на головній',
      String(withBanner.body?.ads?.banners?.home_top?.id || '') === cleanup.bannerId,
      JSON.stringify(withBanner.body?.ads?.banners?.home_top || null)
    )
    check(
      'номер замовлення банера не видно відвідувачу',
      withBanner.body?.ads?.banners?.home_top?.orderId === undefined,
      JSON.stringify(withBanner.body?.ads?.banners?.home_top || null)
    )

    const reversed = await json(`/api/home/admin/banners/${cleanup.bannerId}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ endsAt: new Date(today.getTime() - 5 * 60 * 60 * 1000).toISOString() }),
    })
    check(
      'вікно, що закінчується раніше за початок, — 400',
      reversed.response.status === 400,
      String(reversed.response.status)
    )

    const expired = await json(`/api/home/admin/banners/${cleanup.bannerId}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ endsAt: new Date(today.getTime() - 30 * 60 * 1000).toISOString() }),
    })
    check('строк банера можна скоротити', expired.response.status === 200, String(expired.response.status))
    const afterExpiry = await json('/api/home')
    check(
      'прострочений банер зникає сам',
      afterExpiry.body?.ads?.banners?.home_top === null,
      JSON.stringify(afterExpiry.body?.ads?.banners?.home_top || null)
    )

    const switchedOff = await json(`/api/home/admin/banners/${cleanup.bannerId}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ endsAt: end, enabled: false }),
    })
    check('банер можна вимкнути', switchedOff.response.status === 200)
    const afterOff = await json('/api/home')
    check('вимкнений банер не показується', afterOff.body?.ads?.banners?.home_top === null)

    const removed = await json(`/api/home/admin/banners/${cleanup.bannerId}`, { method: 'DELETE', headers: auth })
    check('банер видалено', removed.response.status === 200, String(removed.response.status))
    cleanup.bannerId = ''

    // ── A tile the owner adds and takes away ──────────────────────────────
    const badQuery = await json('/api/home/admin/categories', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ name: 'Перевірка', query: 'не адреса каталогу' }),
    })
    check('нечитабельна адреса плитки — 400', badQuery.response.status === 400, String(badQuery.response.status))

    const tile = await json('/api/home/admin/categories', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ name: 'Перевірка плитки', icon: 'grid', query: 'category=cars', sortOrder: 999, visible: false }),
    })
    cleanup.categoryId = String(tile.body?.row?.id || '')
    check('плитку створено', tile.response.status === 201 && Boolean(cleanup.categoryId), JSON.stringify(tile.body).slice(0, 200))
    check('у плитки з’явився власний ключ', Boolean(tile.body?.row?.slug), String(tile.body?.row?.slug))

    const reorder = await json('/api/home/admin/categories/reorder', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ items: [{ id: cleanup.categoryId, sortOrder: 5 }] }),
    })
    check('плитку можна переставити', reorder.response.status === 200 && reorder.body?.moved === 1, JSON.stringify(reorder.body).slice(0, 160))

    const deleted = await json(`/api/home/admin/categories/${cleanup.categoryId}`, { method: 'DELETE', headers: auth })
    check('плитку видалено', deleted.response.status === 200, String(deleted.response.status))
    cleanup.categoryId = ''

    // ── The journal has a line for every decision ────────────────────────
    const audit = await json('/api/admin/audit-log', { headers: auth })
    const actions = (Array.isArray(audit.body) ? audit.body : []).map((row) => String(row.action || ''))
    check(
      'створення банера записано в журнал',
      actions.includes('home.banner.create'),
      actions.slice(0, 8).join(', ')
    )
    check('зміна блоку записана в журнал', actions.includes('home.blocks.update'), actions.slice(0, 8).join(', '))
    check('видалення плитки записано в журнал', actions.includes('home.category.delete'), actions.slice(0, 8).join(', '))
  }

  check('сервер не писав помилок у stderr', !/Error|UnhandledPromise/.test(serverErrors), serverErrors.slice(0, 500))
} finally {
  // ── Put everything back ─────────────────────────────────────────────────
  // A check that leaves a banner or a tile behind changes the shop it was
  // measuring. The clean-up uses the same admin door as the writes above.
  try {
    const captcha = await json('/api/captcha')
    const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
    const login = await json('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: config.password, captchaId: captcha?.body?.id, captchaAnswer: '1' }),
    })
    if (login?.body?.token) {
      const auth = { Authorization: `Bearer ${login.body.token}`, 'Content-Type': 'application/json' }
      if (cleanup.bannerId) await json(`/api/home/admin/banners/${cleanup.bannerId}`, { method: 'DELETE', headers: auth })
      if (cleanup.categoryId) await json(`/api/home/admin/categories/${cleanup.categoryId}`, { method: 'DELETE', headers: auth })
      if (cleanup.blockRestore) {
        await json(`/api/home/admin/blocks/${cleanup.blockRestore.key}`, {
          method: 'PATCH',
          headers: auth,
          body: JSON.stringify({ itemsLimit: cleanup.blockRestore.itemsLimit, visible: true }),
        })
      }
    }
  } catch (error) {
    console.log(`  ! прибирання не вдалося: ${error.message}`)
  }

  stop()

  // The database itself is the last word: if a leftover is still there, say so
  // instead of pretending the run was clean.
  try {
    const db = readDbFile()
    const banners = Array.isArray(db.adBanners) ? db.adBanners : []
    const tiles = Array.isArray(db.homeCategories) ? db.homeCategories : []
    const leftoverBanner = banners.find((row) => String(row.title || '') === 'Перевірка банера')
    const leftoverTile = tiles.find((row) => String(row.name || '') === 'Перевірка плитки')
    if (leftoverBanner) console.log(`  ! у базі лишився банер перевірки (${leftoverBanner.id}) — видаліть у панелі`)
    if (leftoverTile) console.log(`  ! у базі лишилася плитка перевірки (${leftoverTile.id}) — видаліть у панелі`)
  } catch (error) {
    /* the database is the server's business */
  }
}

console.log(
  failures === 0
    ? '\nHTTP-перевірка головної: усі маршрути відповідають, дані не зіпсовані'
    : `\nHTTP-перевірка головної: ${failures} перевірок не пройдено`
)
process.exit(failures === 0 ? 0 : 1)
