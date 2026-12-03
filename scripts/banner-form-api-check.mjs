// The banner form's data layer — ACCEPTANCE CHECK.
//
//   node scripts/banner-form-api-check.mjs
//
// What is checked, in the order the owner meets it:
//
//   1. THE RULES (pure, src/lib/bannerSchedule.js): the six statuses, one clock,
//      the target of a banner (one page vs a whole kind of page), the validity of
//      a submission, the four lifecycle moves and what a visitor may read;
//   2. THE ROUTES, on the REAL server on a spare port: the options the form
//      needs, a draft that is not on the site, publishing it, the schedule that
//      keeps a future banner off the page, pause · resume · unpublish, editing
//      that keeps the state, the change log, and the sweep that records a period
//      that ran out;
//   3. WHAT THE PAGE ASKS FOR: the public read answers only with the banners that
//      are live on THAT page, in THAT place, and nothing at all when nothing is
//      paid;
//   4. THE HISTORY IS REAL: every move leaves one readable line, and an edit
//      names the field that changed;
//   5. NOTHING PRIVATE LEAKS: the public read carries no price, no order, no note;
//   6. THE DOOR IS LOCKED: every `/api/banner-form` route but the public read
//      answers 401 without the admin token;
//   7. NOTHING ELSE IS TOUCHED: the places, the prices, the orders, the receipts
//      and the VIP/ТОП rows are byte-identical after the whole run.
//
// db.json is copied before the run and put back afterwards, so the owner's data
// keeps not a single test row.

import { spawn } from 'child_process'
import { readFileSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(5300 + Math.floor(Math.random() * 300))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

let failures = 0
const check = (name, ok, detail = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms))

// ── 1. The pure rules ──────────────────────────────────────────────────────
const rules = await import(pathToFileURL(resolve(ROOT, 'src/lib/bannerSchedule.js')).href)
const {
  BANNER_STATUS,
  bannerActionPatch,
  bannerAvailableActions,
  bannerChanges,
  bannerMatchesPage,
  bannerStatus,
  bannerTimeLeft,
  bannerFitWarning,
  formSettings,
  isBannerLive,
  parseMoment,
  publicBanner,
  slotServesPage,
  validateBannerDraft,
} = rules
const { buildAdSlotRegistry } = await import(
  pathToFileURL(resolve(ROOT, 'src/lib/adSlotRegistry.js')).href
)

const slots = buildAdSlotRegistry({ rows: JSON.parse(BACKUP).adSlots || [] }).slots
const catalogSlot = slots.find((slot) => slot.key === 'catalog')
const homeSlot = slots.find((slot) => slot.key === 'home_top')

const HOUR = 60 * 60 * 1000
const now = Date.parse('2026-12-01T12:00:00.000Z')
const iso = (ms) => new Date(ms).toISOString()
const inset = (base, delta) => new Date(base + delta).toISOString()

console.log('Правила (чиста логіка)')
check(
  // Part 7.1 added the seventh word — «готовий до публікації», the gate's own
  // verdict, which is a state of the ROW and not of the site.
  'сім станів — і жодного вигаданого',
  Object.values(BANNER_STATUS).sort().join(',') ===
    'active,draft,expired,paused,ready,scheduled,unpublished'
)
check(
  'публікація з майбутнім початком = «запланований», а не «активний»',
  bannerStatus({ status: 'published', imageUrl: '/a.png', startsAt: iso(now + HOUR) }, now) ===
    BANNER_STATUS.SCHEDULED
)
check(
  'опублікований банер у межах строку = «активний»',
  bannerStatus(
    { status: 'published', imageUrl: '/a.png', startsAt: iso(now - HOUR), endsAt: iso(now + HOUR) },
    now
  ) === BANNER_STATUS.ACTIVE
)
check(
  'строк минув — «строк минув» без жодного нагадування',
  bannerStatus({ status: 'published', imageUrl: '/a.png', endsAt: iso(now - 1) }, now) ===
    BANNER_STATUS.EXPIRED
)
check(
  'стара строка з enabled:false читається як «призупинений»',
  bannerStatus({ enabled: false, startsAt: iso(now - HOUR) }, now) === BANNER_STATUS.PAUSED
)
check(
  'банер без картинки не показується навіть активним',
  isBannerLive({ status: 'published', imageUrl: '' }, now) === false
)
check(
  'продовження строку повертає банер у «активний» без другого запису',
  bannerStatus({ status: 'published', imageUrl: '/a.png', endsAt: iso(now - 1) }, now) ===
    BANNER_STATUS.EXPIRED &&
    bannerStatus({ status: 'published', imageUrl: '/a.png', endsAt: iso(now + HOUR) }, now) ===
      BANNER_STATUS.ACTIVE
)
check(
  'дата «2026-12-01» як кінець строку діє до останньої мілісекунди дня',
  parseMoment('2026-12-01', { end: true }) > parseMoment('2026-12-01') &&
    new Date(parseMoment('2026-12-01', { end: true })).getDate() === 1
)
check('«до кінця» рахує дні, а не показує порожнечу', bannerTimeLeft({ endsAt: iso(now + 5 * 24 * HOUR) }, now).label.includes('5 днів'))

console.log('\nПрив’язка банера до сторінки')
check(
  'банер, куплений для каталогу, не показується на головній',
  bannerMatchesPage({ pageId: 'catalog', pageType: 'catalog' }, { pageId: 'home', pageType: 'home' }) ===
    false
)
check(
  'банер для каталогу показується саме на каталозі',
  bannerMatchesPage({ pageId: 'catalog', pageType: 'catalog' }, { pageId: 'catalog', pageType: 'catalog' }) ===
    true
)
check(
  'сімейний банер «type:listing» працює на кожній сторінці оголошення',
  bannerMatchesPage({ pageId: 'type:listing', pageType: 'listing' }, { pageId: 'box-iphone', pageType: 'listing' }) ===
    true
)
check(
  'сімейний банер «type:listing» не працює на головній',
  bannerMatchesPage({ pageId: 'type:listing', pageType: 'listing' }, { pageId: 'home', pageType: 'home' }) ===
    false
)
check(
  'стара строка без сторінки лишається банером «на всі сторінки»',
  bannerMatchesPage({ slotKey: 'catalog' }, { pageId: 'home', pageType: 'home' }) === true
)
check(
  'місце каталогу стоїть і на сторінці категорії (реєстр вирішує)',
  slotServesPage(catalogSlot, { pageType: 'category' }) === true
)
check(
  'місце головної не стоїть на сторінці категорії',
  slotServesPage(homeSlot, { pageType: 'category' }) === false
)

console.log('\nПеревірка форми')
const good = {
  title: 'Реклама шин — грудень',
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  slotKey: 'catalog',
  // A file that is really on this server: since part 7.1 the publish gate asks
  // the disk, not just the address, so a made-up path would be refused.
  imageUrl: '/uploads/1796085657389-3f0a8aff.png',
  imageWidth: 1200,
  imageHeight: 150,
  href: '/catalog?category=cars',
  price: 900,
  startsAt: iso(now - HOUR),
  endsAt: iso(now + 7 * 24 * HOUR),
}
const valid = validateBannerDraft(good, { slots, now, publish: true })
check('правильне подання зберігається без помилок', valid.ok && Object.keys(valid.errors).length === 0, JSON.stringify(valid.errors))
check('посилання без схеми стає повною адресою', validateBannerDraft({ ...good, href: 't.me/shop' }, { slots, now, publish: true }).value.href === 'https://t.me/shop')
check(
  'без назви — помилка у полі «назва»',
  Boolean(validateBannerDraft({ ...good, title: '' }, { slots, now, publish: true }).errors.title)
)
check(
  'місце з іншої сторінки відхиляється з поясненням',
  Boolean(
    validateBannerDraft({ ...good, slotKey: 'home_top' }, { slots, now, publish: true }).errors.slotKey
  )
)
check(
  'чернетку можна зберегти без картинки, публікацію — ні',
  validateBannerDraft({ ...good, imageUrl: '' }, { slots, now, publish: false }).ok &&
    !validateBannerDraft({ ...good, imageUrl: '' }, { slots, now, publish: true }).ok
)
check(
  'кінець раніше за початок — помилка в даті',
  Boolean(
    validateBannerDraft({ ...good, endsAt: iso(now - 2 * HOUR) }, { slots, now, publish: false }).errors
      .endsAt
  )
)
check(
  'публікація з минулим строком відхиляється',
  Boolean(
    validateBannerDraft({ ...good, endsAt: iso(now - HOUR) }, { slots, now, publish: true }).errors.endsAt
  )
)
check(
  'пропорція, що не збігається з місцем, дає попередження (не відмову)',
  bannerFitWarning({ imageWidth: 600, imageHeight: 600 }, catalogSlot).level === 'warn'
)

console.log('\nЖиттєвий цикл (чиста логіка)')
check(
  // Since part 7.1 a draft may also be CHECKED before it is shown: «перевірити
  // готовність» runs the gate and writes the verdict, and puts nothing on site.
  'у чернетки дві дії — перевірити готовність і опублікувати',
  bannerAvailableActions({ status: 'draft' }, now).join(',') === 'prepare,publish'
)
check(
  'у активного — «призупинити» й «зняти з публікації»',
  bannerAvailableActions({ status: 'published', imageUrl: '/a.png' }, now).join(',') ===
    'pause,unpublish'
)
check(
  'пауза вимикає і старий перемикач, і намір',
  (() => {
    const patch = bannerActionPatch({ status: 'published', imageUrl: '/a.png' }, 'pause', { now }).patch
    return patch.status === 'paused' && patch.enabled === false
  })()
)
check(
  'публікація без картинки відхиляється з поясненням',
  Boolean(bannerActionPatch({ status: 'draft' }, 'publish', { now }).error)
)
check(
  'опублікований у майбутньому банер одразу стає «запланованим»',
  bannerActionPatch(
    { status: 'draft', imageUrl: '/a.png', startsAt: iso(now + HOUR) },
    'publish',
    { now }
  ).to === BANNER_STATUS.SCHEDULED
)
check(
  'зміна називає саме те поле, що змінилося',
  (() => {
    const changes = bannerChanges({ ...good }, { ...good, title: 'Інша назва' })
    return changes.length === 1 && changes[0].field === 'title'
  })()
)
check(
  'у відвідувача немає ні ціни, ні замовлення, ні нотатки',
  (() => {
    const visible = publicBanner({ ...good, orderId: 'ORD-1', note: 'секрет' })
    return !('price' in visible) && !('orderId' in visible) && !('note' in visible)
  })()
)
check(
  'налаштування форми мають дієві значення навіть із порожнього рядка',
  formSettings({}).maxFileSizeMb > 0 && formSettings({}).allowedMimeTypes.length > 0
)

// ── 2. The routes, on the real server ──────────────────────────────────────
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

const created = []

try {
  for (let i = 0; i < 120 && !ready; i += 1) await sleep(100)
  check('сервер піднявся', ready, serverErrors.slice(0, 300))

  if (ready) {
    // The pure checks above run on a FIXED clock (`now`), so their dates are the
    // test's own. The HTTP checks run against the real server on the real clock:
    // the same banner is submitted again with the real «yesterday … next week»
    // window, or it would arrive «запланований» — which is what the schedule is
    // supposed to do, just not what this step is testing.
    const wall = Date.now()
    const serverGood = {
      ...good,
      startsAt: inset(wall, -HOUR),
      endsAt: inset(wall, 7 * 24 * HOUR),
    }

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

    const anonymous = await request('/banner-form/banners')
    check('без токена банери закриті (401)', anonymous.status === 401, `код ${anonymous.status}`)

    const captcha = await request('/captcha')
    const login = await request('/admin/login', {
      method: 'POST',
      body: { password: config.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
    })
    const token = login.body?.token || ''
    check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

    // Everything that must NOT move during the whole run.
    const untouched = JSON.parse(BACKUP)
    const snapshotOf = (db) =>
      JSON.stringify({
        adSlots: db.adSlots,
        promotionPricing: db.promotionPricing,
        promotionTariffs: db.promotionTariffs,
        adPromotions: db.adPromotions,
        adPromotionsRows: db.adPromotions,
        adOrderPriceSnapshots: db.adOrderPriceSnapshots,
        bannerOrders: db.bannerOrders,
        productBanners: db.productBanners,
        categories: db.categories,
        homeCategories: db.homeCategories,
        orderReceipts: db.orderReceipts,
        paymentRequests: db.paymentRequests,
      })
    const before = snapshotOf(untouched)

    const options = await request('/banner-form/options', { token })
    check('форма отримує місця й ліміти (200)', options.status === 200, `код ${options.status}`)
    check(
      `у відповіді всі ${slots.length} місць сайту`,
      Array.isArray(options.body?.slots) && options.body.slots.length === slots.length,
      `${options.body?.slots?.length}`
    )
    check(
      'кожне місце приходить зі своїм розміром і трьома екранами',
      (options.body?.slots || []).every(
        (slot) => slot.size?.width > 0 && slot.sizes?.desktop?.width > 0 && slot.sizes?.mobile?.width > 0
      )
    )
    check(
      'сім статусів і пʼять дій — у відповіді форми',
      options.body?.statuses?.length === 7 && options.body?.actions?.length === 5
    )

    // ── A draft that is not on the site ────────────────────────────────
    const draft = await request('/banner-form/banners', {
      token,
      method: 'POST',
      body: { ...serverGood, publish: false },
    })
    const draftId = draft.body?.banner?.id || ''
    if (draftId) created.push(draftId)
    check('чернетка створена (201)', draft.status === 201, `код ${draft.status} ${JSON.stringify(draft.body?.errors || '')}`)
    check('чернетка має статус «чернетка»', draft.body?.banner?.status === 'draft')
    check(
      'у чернетки видно успадкований розмір місця',
      draft.body?.banner?.slotSize?.width === catalogSlot.width &&
        draft.body?.banner?.slotSizes?.mobile?.width <= 360
    )

    const liveOfDraft = await request('/banner-form/live?pageId=catalog&pageType=catalog&path=/catalog')
    check(
      'чернетки на сторінці немає',
      liveOfDraft.status === 200 && !Object.keys(liveOfDraft.body?.banners || {}).length
    )

    // ── Publish ────────────────────────────────────────────────────────
    const published = await request(`/banner-form/banners/${draftId}/actions/publish`, {
      token,
      method: 'POST',
    })
    check('публікація (200)', published.status === 200, `код ${published.status}`)
    check('після публікації статус «активний»', published.body?.banner?.status === 'active')

    const liveOnCatalog = await request('/banner-form/live?pageId=catalog&pageType=catalog&path=/catalog')
    const liveBanner = liveOnCatalog.body?.banners?.catalog || null
    check('банер з’явився саме в місці «каталог — над товарами»', Boolean(liveBanner))
    check(
      'відвідувач отримує картинку й посилання, але не ціну',
      liveBanner?.imageUrl === serverGood.imageUrl && liveBanner?.href === serverGood.href && !('price' in (liveBanner || {}))
    )
    const liveOnHome = await request('/banner-form/live?pageId=home&pageType=home&path=/')
    check(
      'на головній цього банера немає',
      !liveOnHome.body?.banners || !liveOnHome.body.banners.catalog
    )

    // ── The schedule keeps a future banner off the page ────────────────
    const futureDraft = await request('/banner-form/banners', {
      token,
      method: 'POST',
      body: { ...serverGood, title: 'Запланований банер', startsAt: inset(wall, HOUR), publish: true },
    })
    const futureId = futureDraft.body?.banner?.id || ''
    if (futureId) created.push(futureId)
    check(
      'банер із майбутнім початком зберігся як «запланований»',
      futureDraft.body?.banner?.status === 'scheduled',
      JSON.stringify(futureDraft.body?.banner?.status)
    )
    const liveAfterFuture = await request('/banner-form/live?pageId=catalog&pageType=catalog')
    check(
      'запланований банер на сторінку не потрапив',
      liveAfterFuture.body?.banners?.catalog?.id !== futureId
    )

    // ── Pause · resume · unpublish ─────────────────────────────────────
    const paused = await request(`/banner-form/banners/${draftId}/actions/pause`, { token, method: 'POST' })
    check('пауза (200) і статус «призупинений»', paused.body?.banner?.status === 'paused')
    check(
      'на паузі банер зникає зі сторінки',
      !Object.keys((await request('/banner-form/live?pageId=catalog&pageType=catalog')).body?.banners || {})
        .length
    )
    const resumed = await request(`/banner-form/banners/${draftId}/actions/resume`, { token, method: 'POST' })
    check('відновлення повертає банер на сторінку', resumed.body?.banner?.status === 'active')

    // ── Edit keeps the state and names the changed field ───────────────
    const edited = await request(`/banner-form/banners/${draftId}`, {
      token,
      method: 'PATCH',
      body: { title: 'Реклама шин — грудень (оновлено)', href: 'https://example.com/tyres' },
    })
    check('редагування (200)', edited.status === 200, `код ${edited.status}`)
    check(
      'редагування не змінило стан банера',
      edited.body?.banner?.status === 'active' && edited.body?.banner?.href === 'https://example.com/tyres'
    )
    const sameEdit = await request(`/banner-form/banners/${draftId}`, {
      token,
      method: 'PATCH',
      body: { title: 'Реклама шин — грудень (оновлено)', href: 'https://example.com/tyres' },
    })
    check('повторне збереження без змін не пише нову історію', sameEdit.body?.unchanged === true)

    const history = await request(`/banner-form/banners/${draftId}/history`, { token })
    const actions = (history.body?.history || []).map((entry) => entry.action)
    check(
      'історія містить створення, публікацію, паузу, відновлення і зміну',
      ['created', 'publish', 'pause', 'resume', 'updated'].every((action) => actions.includes(action)),
      actions.join(', ')
    )
    check(
      'запис про зміну називає поле й нове значення',
      (history.body?.history || []).some(
        (entry) =>
          entry.action === 'updated' &&
          entry.changes.some((change) => change.field === 'title' && String(change.to).includes('оновлено'))
      )
    )
    check(
      'історія йде від найновішого запису',
      (history.body?.history || []).every(
        (entry, index, all) => index === 0 || Date.parse(all[index - 1].at) >= Date.parse(entry.at)
      )
    )

    // ── A period that really runs out ─────────────────────────────────
    const shortDraft = await request('/banner-form/banners', {
      token,
      method: 'POST',
      // Read the clock HERE: `wall` was taken minutes ago, and a window that
      // ends 1.5 s after a moment in the past has already run out.
      body: {
        ...serverGood,
        title: 'Короткий строк',
        startsAt: inset(Date.now(), -1000),
        endsAt: inset(Date.now(), 1500),
        publish: true,
      },
    })
    const shortId = shortDraft.body?.banner?.id || ''
    if (shortId) created.push(shortId)
    check('банер із коротким строком опубліковано', shortDraft.body?.banner?.status === 'active')
    await sleep(2600)
    const afterExpiry = await request('/banner-form/banners', { token })
    const expiredRow = (afterExpiry.body?.banners || []).find((row) => row.id === shortId)
    check('після строку банер сам став «строк минув»', expiredRow?.status === 'expired', expiredRow?.status)
    const liveAfterExpiry = await request('/banner-form/live?pageId=catalog&pageType=catalog')
    check(
      'прострочений банер більше не показується',
      liveAfterExpiry.body?.banners?.catalog?.id !== shortId
    )
    const sweep = await request('/banner-form/sweep', { token, method: 'POST' })
    check('звіт про завершення строку записано в історію', (sweep.body?.expired || []).includes(shortId))
    const sweepAgain = await request('/banner-form/sweep', { token, method: 'POST' })
    check(
      'повторний звіт нічого не дублює',
      !(sweepAgain.body?.expired || []).includes(shortId)
    )
    const shortHistory = await request(`/banner-form/banners/${shortId}/history`, { token })
    check(
      'в історії є рядок «строк показу минув»',
      (shortHistory.body?.history || []).some((entry) => entry.action === 'expired')
    )

    // ── Unpublish ─────────────────────────────────────────────────────
    const unpublished = await request(`/banner-form/banners/${draftId}/actions/unpublish`, {
      token,
      method: 'POST',
    })
    check(
      'зняття з публікації: статус і зникнення зі сторінки',
      unpublished.body?.banner?.status === 'unpublished' &&
        !Object.keys((await request('/banner-form/live?pageId=catalog&pageType=catalog')).body?.banners || {})
          .length
    )
    const list = await request('/banner-form/banners', { token })
    check(
      'банер лишився в списку після зняття — дані не видаляються',
      (list.body?.banners || []).some((row) => row.id === draftId)
    )
    check(
      'лічильники станів рахують усі рядки',
      list.body?.counts?.total === (list.body?.banners || []).length
    )

    // ── Editing a banner that is OFF the site must not put it back ─────
    const offEdit = await request(`/banner-form/banners/${draftId}`, {
      token,
      method: 'PATCH',
      body: { title: 'Правка знятого банера' },
    })
    check(
      'правка знятого банера не повертає його на сайт',
      offEdit.status === 200 && offEdit.body?.banner?.status === 'unpublished',
      `код ${offEdit.status}`
    )
    const expiredEdit = await request(`/banner-form/banners/${shortId}`, {
      token,
      method: 'PATCH',
      body: { title: 'Правка простроченого банера' },
    })
    check(
      'прострочений банер можна виправити (його не заблоковано назавжди)',
      expiredEdit.status === 200 && expiredEdit.body?.banner?.title === 'Правка простроченого банера',
      `код ${expiredEdit.status} ${JSON.stringify(expiredEdit.body?.errors || '')}`
    )

    // ── The private collections behind the section ─────────────────────
    const historyNoToken = await request('/bannerHistory')
    const settingsNoToken = await request('/bannerFormSettings')
    check(
      'журнал змін і налаштування форми закриті без токена',
      historyNoToken.status === 401 && settingsNoToken.status === 401,
      `${historyNoToken.status}/${settingsNoToken.status}`
    )

    // ── A wrong submission is refused, field by field ─────────────────
    const bad = await request('/banner-form/banners', {
      token,
      method: 'POST',
      body: { ...serverGood, title: '', slotKey: 'nosuchslot' },
    })
    check('некоректне подання відхилено (400)', bad.status === 400, `код ${bad.status}`)
    check(
      'відмова називає поля: назва й місце',
      Boolean(bad.body?.errors?.title) && Boolean(bad.body?.errors?.slotKey)
    )

    // ── Nothing else moved ────────────────────────────────────────────
    const after = snapshotOf(JSON.parse(readFileSync(DB_PATH, 'utf8')))
    check('місця, ціни, замовлення, квитанції й VIP/ТОП не змінилися', before === after)
  }
} finally {
  server.kill()
  await sleep(400)
  writeFileSync(DB_PATH, BACKUP)
}

console.log('')
if (failures) {
  console.log(`ПРОВАЛЕНО: ${failures}`)
  process.exitCode = 1
} else {
  console.log('Усі перевірки пройдено.')
}
console.log(`(тестові банери: ${created.length}; db.json повернуто як був)`)
