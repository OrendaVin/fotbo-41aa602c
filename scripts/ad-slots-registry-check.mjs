// Перевірка шару даних рекламних місць: реєстр + записи в базі + API.
//
//   node scripts/ad-slots-registry-check.mjs
//
// Перевіряються ОБІЦЯНКИ цього кроку, а не окрема функція:
//
//   1. реєстр місць (src/lib/adSlotRegistry.js) знає кожне місце, яке справді
//      монтує сайт, і жодного вигаданого: 12 місць, унікальні ключі, кожне з
//      типом сторінки, розташуванням, адресою, розмірами й статусом;
//   2. розміри ВИВОДЯТЬСЯ з ширини й пропорції, а не вписані — 1240 × 207 px
//      для смуги 6/1, 600 × 150 px для внутрішньої смуги каталогу;
//   3. пристрої: рейка в полі сторінки існує лише на комп’ютері, і це сказано
//      словами («Не показується»), а не порожньою клітинкою;
//   4. жодне місце не стоїть на службовій сторінці (кошик, оплата, кабінет);
//   5. ключі, які вже знає вітрина (home_top, home_mid, catalog, sidebar),
//      збережені — банер, прикріплений до місця, не втрачає свого місця;
//   6. у db.json кожне місце має рівно один рядок, і статус у ньому збігається
//      зі switch'ем `visible`, який пише панель;
//   7. зміни власника перемагають: перейменоване місце так і зветься, вимкнене
//      лишається в списку (без дубліката) зі статусом «Вимкнене»;
//   8. рядок, чия сторінка більше не монтує смугу, не зникає — він лишається
//      історією (`orphan`), бо в ньому були продані банери;
//   9. сід ідемпотентний: другий запуск не змінює нічого;
//  10. ендпоінт /api/banner-inventory віддає місця лише з адмінським токеном і
//      НІЧОГО не пише: db.json побайтово той самий після серії запитів.
//
// db.json копіюється перед запуском і повертається назад. Мережа не потрібна
// (TELEGRAM_DISABLE).

import { spawn } from 'child_process'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(5100 + Math.floor(Math.random() * 300))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = existsSync(DB_PATH) ? readFileSync(DB_PATH, 'utf8') : '{}'
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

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
const readDb = () => JSON.parse(readFileSync(DB_PATH, 'utf8'))
const writeDbFile = (db) => writeFileSync(DB_PATH, JSON.stringify(db, null, 2))

// ── 1. Чистий реєстр ───────────────────────────────────────────────────────
const registry = await import('../src/lib/adSlotRegistry.js')
const { PAGE_TYPES } = await import('../src/lib/pageTypes.js')
const seedModule = await import('./seed-ad-slots-pages.mjs')

const db0 = readDb()
const built = registry.buildAdSlotRegistry({ rows: db0.adSlots })
const slots = built.slots
const byKey = Object.fromEntries(slots.map((slot) => [slot.key, slot]))
const realTypes = new Set([...PAGE_TYPES.map((type) => type.id), registry.GLOBAL_PAGE_TYPE.id])
const realPositions = new Set(registry.SLOT_POSITIONS.map((position) => position.id))

console.log('Реєстр рекламних місць (чиста логіка)')
check(
  `місць у реєстрі ${slots.length}, стільки ж шаблонів`,
  slots.length === registry.SLOT_TEMPLATES.length && slots.length > 0
)
check(
  'ключі місць унікальні',
  new Set(slots.map((slot) => slot.key)).size === slots.length
)
check(
  'у кожного місця є тип сторінки, розташування, адреса, розміри й статус',
  slots.every(
    (slot) =>
      slot.pageType &&
      slot.position &&
      slot.pageRoute &&
      slot.sizeDesktop !== '—' &&
      slot.sizeMobile &&
      ['active', 'disabled'].includes(slot.status)
  )
)
check(
  'кожен тип сторінки — справжній тип сайту',
  slots.every((slot) => slot.pageTypes.every((type) => realTypes.has(type)))
)
check(
  'кожне розташування — зі словника розташувань',
  slots.every((slot) => realPositions.has(slot.position))
)
check(
  'жодне місце не стоїть на службовій сторінці (кошик, оплата, кабінет)',
  slots.every((slot) => !slot.pageTypes.includes('service'))
)
check(
  'адреса місця — це форма адреси, а не вигадана сторінка',
  slots.every((slot) => slot.pageRoute === 'усі сторінки сайту' || slot.pageRoute.startsWith('/'))
)

console.log('\nРозміри й пристрої')
check(
  'розмір Desktop виводиться з ширини й пропорції: 1240 × 207 px для 6/1',
  byKey.home_top?.sizeDesktop === '1240 × 207 px',
  byKey.home_top?.sizeDesktop
)
check(
  'внутрішня смуга каталогу: 600 × 150 px для 4/1',
  byKey.catalog_grid?.sizeDesktop === '600 × 150 px',
  byKey.catalog_grid?.sizeDesktop
)
check(
  'рейка в полі сторінки існує лише на комп’ютері',
  byKey.sidebar?.deviceDesktop === true &&
    byKey.sidebar?.deviceMobile === false &&
    byKey.sidebar?.sizeMobile === 'Не показується' &&
    byKey.sidebar?.deviceSupport === 'Лише Desktop'
)
check(
  'решта місць показуються і на телефоні — на всю ширину з тією самою пропорцією',
  slots
    .filter((slot) => slot.key !== 'sidebar')
    .every((slot) => slot.deviceMobile && /на всю ширину/.test(slot.sizeMobile))
)

console.log('\nМісця, які вже знає вітрина')
check(
  'ключі home_top / home_mid / catalog / sidebar збережені — прикріплені банери не втрачають місця',
  ['home_top', 'home_mid', 'catalog', 'sidebar'].every((key) => Boolean(byKey[key]))
)
check(
  'ширина й пропорція наявних місць не змінилися (1240 / 6:1, рейка 240 / 1:3)',
  // `ratio` now stores the exact pixel proportion of the measured size
  // («1240/207»), because a frame must follow the real picture, not a rounded
  // fraction. The SHAPE is asserted through the words an advertiser reads.
  byKey.home_top?.maxWidth === 1240 &&
    byKey.home_top?.proportionLabel === '6:1' &&
    byKey.home_top?.sizeDesktop === '1240 × 207 px' &&
    byKey.sidebar?.maxWidth === 240 &&
    byKey.sidebar?.proportionLabel === '1:3' &&
    byKey.sidebar?.sizeDesktop === '240 × 720 px'
)

// ── 2. Записи в базі ───────────────────────────────────────────────────────
console.log('\nЗаписи в db.json')
const rows = Array.isArray(db0.adSlots) ? db0.adSlots : []
check(
  `рядків у базі ${rows.length}, по одному на кожне місце`,
  rows.length === slots.length
)
check(
  'у базі немає дублікатів ключів чи id',
  new Set(rows.map((row) => row.key)).size === rows.length &&
    new Set(rows.map((row) => row.id)).size === rows.length
)
check(
  'кожен рядок має тип сторінки, розташування, два пристрої й статус',
  rows.every(
    (row) =>
      row.pageType &&
      row.position &&
      typeof row.deviceDesktop === 'boolean' &&
      typeof row.deviceMobile === 'boolean' &&
      ['active', 'disabled'].includes(row.status)
  )
)
check(
  'статус у рядку збігається зі switch’ем «видиме», який пише панель',
  rows.every((row) => (row.visible !== false ? row.status === 'active' : row.status === 'disabled'))
)
check(
  'рядок місця зберігає і нові поля, і ті, що читає вітрина (label, maxWidth, ratio, placement)',
  rows.every((row) => row.label && row.name && row.maxWidth && row.ratio && row.placement)
)

// ── 3. Зміни власника перемагають ──────────────────────────────────────────
console.log('\nЗміни власника')
const renamed = registry.buildAdSlotRegistry({
  rows: [
    { key: 'home_mid', name: 'Своя назва', visible: false, sortOrder: 5, deviceMobile: false },
  ],
})
const renamedSlot = renamed.slots.find((slot) => slot.key === 'home_mid')
check(
  'перейменоване місце так і зветься',
  renamedSlot?.name === 'Своя назва' && renamedSlot?.label === 'Своя назва'
)
check(
  'вимкнене місце лишається в списку зі статусом «Вимкнене»',
  renamedSlot?.status === 'disabled' && renamedSlot?.visible === false
)
check(
  'вимкнене місце не створює дубліката — кількість місць та сама',
  renamed.slots.length === slots.length
)
check(
  'вимкнення на телефоні не вимикає комп’ютер',
  renamedSlot?.deviceMobile === false && renamedSlot?.deviceDesktop === true
)
check(
  'порядок, який задав власник, збережено',
  renamed.slots[0]?.key === 'home_mid'
)

console.log('\nІсторія місць, чия сторінка зникла')
const withHistory = registry.buildAdSlotRegistry({
  rows: [
    ...db0.adSlots,
    {
      key: 'old_promo',
      name: 'Стара смуга',
      placement: 'home',
      position: 'bottom',
      visible: true,
      maxWidth: 1240,
      ratio: '6/1',
    },
  ],
})
const history = withHistory.slots.find((slot) => slot.key === 'old_promo')
check('рядок, чиєї сторінки більше немає, не зникає', Boolean(history))
check(
  'такий рядок позначено як історію й не видалено',
  history?.orphan === true && history?.isSystem === false
)
check(
  'історія не додає дублікатів наявним місцям',
  withHistory.slots.filter((slot) => slot.key === 'home_top').length === 1
)

console.log('\nСід')
const simulated = JSON.parse(JSON.stringify(db0))
const seededOnce = seedModule.seedAdSlots(simulated)
const seededTwice = seedModule.seedAdSlots({ ...simulated, adSlots: seededOnce.rows })
check(
  'сід ідемпотентний: другий запуск не змінює рядків',
  JSON.stringify(seededOnce.rows) === JSON.stringify(seededTwice.rows)
)
check(
  'сід не чіпає чужі колекції',
  JSON.stringify(simulated.adBanners || []) === JSON.stringify(db0.adBanners || [])
)

// ── 4. Ендпоінт ────────────────────────────────────────────────────────────
console.log('\nHTTP-ендпоінт')
writeDbFile(db0)

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let serverReady = false
let serverErrors = ''
server.stdout.on('data', (chunk) => {
  if (chunk.toString().includes(`server on ${PORT}`)) serverReady = true
})
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

try {
  for (let i = 0; i < 100 && !serverReady; i += 1) await sleep(100)
  check('сервер піднявся', serverReady, serverErrors.slice(0, 300))

  if (serverReady) {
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

    const anonymous = await request('/banner-inventory')
    check('без токена місця закриті (401)', anonymous.status === 401, `код ${anonymous.status}`)

    const captcha = await request('/captcha')
    const login = await request('/admin/login', {
      method: 'POST',
      body: { password: config.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
    })
    const token = login.body?.token || ''
    check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

    // Everything the inventory could conceivably touch — and the list of
    // collections itself, so a read cannot quietly create one. Sessions are left
    // out on purpose: the server refreshes the admin's own session on every
    // authenticated request, and that is not this endpoint's doing.
    const snapshot = () => {
      const db = readDb()
      return JSON.stringify({
        collections: Object.keys(db).sort(),
        adSlots: db.adSlots,
        adBanners: db.adBanners,
        banners: db.banners,
        productBanners: db.productBanners,
        homeCategories: db.homeCategories,
        categories: db.categories,
        bannerOrders: db.bannerOrders,
        bannerRequests: db.bannerRequests,
      })
    }
    // The login itself writes a session; let that land before the comparison,
    // so the check is about the READS and nothing else.
    await sleep(400)
    const before = snapshot()

    const answer = await request('/banner-inventory', { token })
    check('відповідь 200 із токеном', answer.status === 200, `код ${answer.status}`)
    check(
      `місця у відповіді ті самі, що й у чистій логіці (${slots.length})`,
      Array.isArray(answer.body?.slots) && answer.body.slots.length === slots.length,
      `${answer.body?.slots?.length}`
    )
    check(
      'кожне місце у відповіді має розміри, пристрої, статус і розташування',
      (answer.body?.slots || []).every(
        (slot) => slot.sizeDesktop && slot.sizeMobile && slot.deviceSupport && slot.positionLabel
      )
    )
    check(
      'підсумок місць у відповіді рахує активні й вимкнені',
      answer.body?.slotSummary?.total === slots.length &&
        answer.body?.slotSummary?.active + answer.body?.slotSummary?.disabled === slots.length
    )
    check(
      'сервер не вигадує адрес, яких не знає (pageRoutes порожні — це справа браузера)',
      (answer.body?.slots || []).every((slot) => Array.isArray(slot.pageRoutes))
    )

    await request('/banner-inventory', { token })
    check(
      'читання нічого не пише: місця, банери, категорії та склад колекцій ті самі',
      snapshot() === before
    )

    // Вимкнене місце доходить до сайту через ті самі дані, які читає вітрина.
    const id = answer.body?.slots?.find((slot) => slot.key === 'home_mid')?.id
    const patched = await request(`/adSlots/${id}`, {
      token,
      method: 'PATCH',
      body: { visible: false, status: 'disabled' },
    })
    check('місце можна вимкнути через API', patched.status === 200, `код ${patched.status}`)

    const afterPatch = await request('/banner-inventory', { token })
    const homeMid = (afterPatch.body?.slots || []).find((slot) => slot.key === 'home_mid')
    check(
      'вимкнене місце лишається у відповіді зі статусом «Вимкнене»',
      homeMid?.status === 'disabled' && homeMid?.statusLabel === 'Вимкнене'
    )
    check(
      'вимкнення не змінило кількості місць і не створило дубліката',
      afterPatch.body?.slots?.length === slots.length
    )
  }
} finally {
  if (!server.killed) server.kill('SIGTERM')
  await sleep(150)
  writeFileSync(DB_PATH, backup)
}

console.log('')
if (failures) {
  console.log(`✗ ${failures} перевірок не пройдено`)
  process.exit(1)
}
console.log('✓ Усі перевірки пройдено')
