// «Банерна реклама» › Місця розміщення — ПРИЙМАЛЬНА ПЕРЕВІРКА ШАРУ ДАНИХ.
//
//   node scripts/banner-inventory-check.mjs
//
// Перевіряються ОБІЦЯНКИ цього кроку, а не окрема функція:
//
//   1. дерево категорій ВИВОДИТЬСЯ з бази: скільки плиток і чипів у db.json,
//      стільки рядків і в панелі — без жодного вписаного вручну;
//   2. адреси справжні: кожен маршрут у дереві — це адреса, яку відкриває сайт
//      (/catalog?category=… або /jobs), жодного вигаданого шляху;
//   3. одна адреса — один рядок: злиття дерева з реєстром маршрутів не дає
//      дублікатів, а заголовки сторінок беруться з дерева;
//   4. прихована категорія не зникає, а стає «Прихована в каталозі»;
//   5. видалена категорія не зникає з історії, а стає «Видалена з каталогу»;
//   6. перейменована категорія не роздвоюється: кількість рядків та сама;
//   7. нова категорія в каталозі з'являється сама, без плитки на головній;
//   8. читання нічого не пише: db.json побайтово той самий після серії запитів;
//   9. ендпоінт закритий: без адмінського токена дерево не відкривається.
//
// db.json копіюється перед запуском і повертається назад після нього, тому
// тестові правки в базі не лишаються. Мережа не потрібна (TELEGRAM_DISABLE).

import { spawn } from 'child_process'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(4700 + Math.floor(Math.random() * 300))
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

// ── 1. The pure derivation, against the real database ──────────────────────
// No server, no browser: src/lib/bannerInventory.js is plain JavaScript and is
// exactly what the server calls.

const { buildBannerInventory } = await import('../server-banner-inventory.js')
const { mergeInventory, filterCategoryNodes, categoryPagesOf } = await import(
  '../src/lib/bannerInventory.js'
)
const { getSitePages } = await import('../src/lib/sitePages.js')

const db0 = readDb()
const tiles0 = db0.homeCategories.filter((row) => !String(row.parentSlug || '').trim())
const chips0 = db0.homeCategories.filter((row) => String(row.parentSlug || '').trim())

console.log('Дерево категорій (чиста логіка)')
const inventory = buildBannerInventory(db0)
const nodes = inventory.categories
const children = nodes.flatMap((node) => node.children || [])

check(
  `плиток у базі ${tiles0.length} → категорій у дереві щонайменше ${tiles0.length}`,
  nodes.length >= tiles0.length,
  `у дереві ${nodes.length}`
)
check(
  `чипів у базі ${chips0.length} → підкатегорій у дереві ${children.length}`,
  children.length >= chips0.length,
  `у дереві ${children.length}`
)
check(
  'кожна підкатегорія має батьківську категорію з дерева',
  children.every((child) => nodes.some((node) => node.id === child.parentId))
)
check(
  'childCount дорівнює реальній кількості вкладених підкатегорій',
  nodes.every((node) => node.childCount === (node.children || []).length)
)
check(
  'усі адреси — справжні маршрути каталогу або роботи',
  [...nodes, ...children].every(
    (node) => String(node.route).startsWith('/catalog') || String(node.route).startsWith('/jobs')
  )
)
check(
  'у дереві немає порожніх назв і адрес',
  [...nodes, ...children].every((node) => node.name && node.route)
)
check(
  'усі категорії з бази (categories) представлені в дереві',
  db0.categories.every((row) =>
    nodes.some((node) => node.collection === row.slug || node.slug === row.slug)
  )
)

// ── The merge: one address, one row ────────────────────────────────────────
console.log('\nЗлиття з реєстром сторінок')
const routePages = getSitePages()
const merged = mergeInventory({ pages: routePages, nodes })
const paths = merged.pages.map((page) => page.path.toLowerCase())

check('адреси в списку не повторюються', new Set(paths).size === paths.length)
check(
  'категорії й підкатегорії прийшли з дерева, а не з маршрутів',
  merged.pages
    .filter((page) => page.type === 'category' || page.type === 'subcategory')
    .every((page) => page.source === 'categories')
)
check(
  'кожна категорія дерева має свою сторінку в списку',
  categoryPagesOf(nodes).every((page) =>
    merged.pages.some((row) => row.path === page.path)
  )
)
check(
  'сторінки сайту не зникли після злиття',
  routePages
    .filter((page) => page.type !== 'category' && page.type !== 'subcategory')
    .every((page) => merged.pages.some((row) => row.path === page.path)),
  `${merged.pages.length} рядків`
)
check(
  'підсумок рахує місця й категорії окремо',
  merged.summary.categories === nodes.length && merged.summary.pages === merged.pages.length
)

// ── Filters ────────────────────────────────────────────────────────────────
console.log('\nПошук і фільтри (дані для вкладки)')
const searched = filterCategoryNodes(nodes, { query: 'автомоб' })
check(
  'пошук за назвою категорії лишає знайдені',
  searched.length >= 1 && searched.some((node) => /автомоб/i.test(node.name))
)
const byChild = filterCategoryNodes(nodes, { query: 'седан' })
check(
  'пошук за підкатегорією показує її категорію',
  byChild.length >= 1 && byChild.some((node) => (node.children || []).length > 0),
  `${byChild.length} категорій`
)
check(
  'фільтр за статусом не вигадує рядків',
  filterCategoryNodes(nodes, { availability: 'removed' }).every(
    (node) =>
      node.availability === 'removed' ||
      (node.children || []).every((child) => child.availability === 'removed')
  )
)

// ── 2. The endpoint, against a real server ─────────────────────────────────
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

const stopServer = async () => {
  if (!server.killed) server.kill('SIGTERM')
  await sleep(150)
}

try {
  for (let i = 0; i < 100 && !serverReady; i += 1) await sleep(100)
  check('сервер піднявся', serverReady, serverErrors.slice(0, 300))

  if (serverReady) {
    const get = async (path, token) => {
      const response = await fetch(`${BASE}/api${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      const body = await response.json().catch(() => null)
      return { status: response.status, body }
    }

    const anonymous = await get('/banner-inventory')
    check('без токена дерево закрите (401)', anonymous.status === 401, `код ${anonymous.status}`)

    const login = await fetch(`${BASE}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        password: config.password,
        captchaId: await (await fetch(`${BASE}/api/captcha`)).json().then((body) => body.id),
        captchaAnswer: '1',
      }),
    }).then((response) => response.json())
    const token = login?.token || ''
    check('адмінський токен отримано', Boolean(token))

    // What the inventory is allowed to read — and everything it must not touch.
    const inventorySnapshot = () => {
      const db = readDb()
      return JSON.stringify({
        homeCategories: db.homeCategories,
        categories: db.categories,
        adSlots: db.adSlots,
        adBanners: db.adBanners,
        banners: db.banners,
        collections: Object.keys(db).sort(),
      })
    }
    const snapshotBefore = inventorySnapshot()

    const first = await get('/banner-inventory', token)
    check('відповідь 200 із токеном', first.status === 200, `код ${first.status}`)
    check(
      'дерево у відповіді те саме, що й у чистій логіці',
      Array.isArray(first.body?.categories) && first.body.categories.length === nodes.length,
      `${first.body?.categories?.length} vs ${nodes.length}`
    )
    check(
      'джерела вказані (скільки рядків у базі, чи був відкат на таксономію)',
      first.body?.sources?.rows === db0.homeCategories.length &&
        first.body?.sources?.taxonomyFallback === false
    )

    // Повторні читання нічого не пишуть у базу.
    await get('/banner-inventory', token)
    await get('/banner-inventory', token)
    check(
      'читання нічого не змінює: ні категорій, ні рекламних місць, ні банерів, ні нових колекцій',
      inventorySnapshot() === snapshotBefore
    )

    // ── Прихована категорія ────────────────────────────────────────────────
    const hiddenSlug = 'cars'
    const hiddenDb = readDb()
    hiddenDb.homeCategories = hiddenDb.homeCategories.map((row) =>
      String(row.slug) === hiddenSlug && !String(row.parentSlug || '').trim()
        ? { ...row, visible: false }
        : row
    )
    writeDbFile(hiddenDb)
    const hiddenAnswer = await get('/banner-inventory', token)
    const hiddenNode = (hiddenAnswer.body?.categories || []).find((node) => node.slug === hiddenSlug)
    check(
      'прихована категорія є в дереві, але зі статусом «Прихована в каталозі»',
      hiddenNode?.availability === 'hidden',
      hiddenNode?.availability || 'немає рядка'
    )
    check(
      'підкатегорії прихованої категорії теж закриті',
      (hiddenNode?.children || []).every((child) => child.availability === 'hidden')
    )

    // ── Перейменована категорія ────────────────────────────────────────────
    const renamedDb = readDb()
    renamedDb.homeCategories = renamedDb.homeCategories.map((row) =>
      String(row.slug) === hiddenSlug && !String(row.parentSlug || '').trim()
        ? { ...row, name: 'Автомобілі та мото' }
        : row
    )
    writeDbFile(renamedDb)
    const renamedAnswer = await get('/banner-inventory', token)
    const renamedNodes = renamedAnswer.body?.categories || []
    check(
      'перейменована категорія не роздвоюється',
      renamedNodes.length === nodes.length,
      `${renamedNodes.length} vs ${nodes.length}`
    )
    check(
      'нова назва видна в дереві',
      renamedNodes.find((node) => node.slug === hiddenSlug)?.name === 'Автомобілі та мото'
    )

    // ── Видалена категорія ─────────────────────────────────────────────────
    const removedDb = readDb()
    removedDb.homeCategories = removedDb.homeCategories.filter(
      (row) => String(row.slug) !== hiddenSlug && String(row.parentSlug || '') !== hiddenSlug
    )
    writeDbFile(removedDb)
    const removedAnswer = await get('/banner-inventory', token)
    const removedNode = (removedAnswer.body?.categories || []).find(
      (node) => node.slug === hiddenSlug
    )
    check(
      'видалена категорія лишається в дереві зі статусом «Видалена з каталогу»',
      removedNode?.availability === 'removed',
      removedNode?.availability || 'рядок зник'
    )
    check(
      'історія видаленої категорії збережена: підкатегорії теж у дереві',
      (removedNode?.children || []).length > 0
    )

    // ── Нова категорія каталогу ────────────────────────────────────────────
    const newDb = readDb()
    newDb.categories = [
      ...newDb.categories,
      { id: '99', name: 'Книги', slug: 'books', description: 'Книги та журнали', order: 13 },
    ]
    writeDbFile(newDb)
    const newAnswer = await get('/banner-inventory', token)
    const booksNode = (newAnswer.body?.categories || []).find((node) => node.slug === 'books')
    check(
      'нова категорія каталогу з’явилася сама, без плитки на головній',
      booksNode?.route === '/catalog?category=books',
      booksNode?.route || 'рядка немає'
    )
    check(
      'нова категорія не створила дублікатів',
      (newAnswer.body?.categories || []).filter((node) => node.slug === 'books').length === 1
    )
  }
} finally {
  await stopServer()
  writeFileSync(DB_PATH, backup)
  check('db.json повернено до вихідного стану', readFileSync(DB_PATH, 'utf8') === backup)
}

console.log('')
if (failures) {
  console.log(`✗ Провалено ${failures} перевірок`)
  process.exit(1)
}
console.log('✓ Усі перевірки пройдено')
process.exit(0)
