// Перевірка «Тов-баннера» проти справжнього сервера.
//
//   node scripts/product-banner-http-check.mjs
//
// Проходить весь шлях банера так, як його пройде власник і як його побачить
// відвідувач:
//
//   1. порожнє місце відповідає чесно — banner: null, обидва розміри відомі;
//   2. адмін-адреси не відкриваються без токена, а колекція в db.json закрита
//      для читання без нього;
//   3. форма не пропускає банер без зображення, без посилання та з кінцем
//      раніше за початок;
//   4. створений банер одразу з'являється на сторінці оголошення — з двома
//      зображеннями й правильним посиланням;
//   5. у місці показується РІВНО ОДИН банер, навіть коли чинних два;
//   6. вимкнений банер зникає, увімкнений повертається;
//   7. банер із минулим строком і банер із майбутнім початком не показуються;
//   8. видалений банер зникає з сайту й з панелі;
//   9. кожна зміна лишає рядок у auditLog.
//
// db.json копіюється перед запуском і повертається назад після нього, тому
// жоден тестовий банер не залишається в базі. Сервер стартує з вимкненим
// Telegram: тест не надсилає повідомлень.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, renameSync } from 'fs'

const PORT = process.env.CHECK_PORT || 4159
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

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
  } catch {
    /* already gone */
  }
}

async function waitForServer(attempts = 80) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/product-banner`)
      if (response.ok) return true
    } catch {
      /* not up yet */
    }
    await sleep(300)
  }
  return false
}

const jsonRequest = async (path, { method = 'GET', token, body } = {}) => {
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

const captchaId = async () => (await (await fetch(`${BASE}/api/captcha`)).json()).id

const adminLogin = async () => {
  const response = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      password: config.password,
      captchaId: await captchaId(),
      captchaAnswer: '1',
    }),
  })
  const body = await response.json().catch(() => null)
  return { status: response.status, token: body?.token || '' }
}

const iso = (offsetMs) => new Date(Date.now() + offsetMs).toISOString()
const DAY = 24 * 60 * 60 * 1000

const DESKTOP_IMAGE = '/uploads/1794154690737-e4860fd7.jpg'
const MOBILE_IMAGE = '/uploads/1794154711606-6f2388e3.jpg'

/** A banner that is live right now, with its own name and link. */
const liveBanner = (name, linkUrl = 'https://example.com/promo', extra = {}) => ({
  name,
  imageDesktopUrl: DESKTOP_IMAGE,
  imageMobileUrl: MOBILE_IMAGE,
  linkUrl,
  enabled: true,
  startsAt: iso(-60 * 60 * 1000),
  endsAt: iso(7 * DAY),
  tariffDays: 7,
  ...extra,
})

async function main() {
  const ready = await waitForServer()
  check('сервер відповідає на /api/product-banner', ready)
  if (!ready) {
    console.log(serverErrors.slice(0, 1500))
    return
  }

  // 1. Порожнє місце
  const empty = await jsonRequest('/product-banner')
  check('порожнє місце: 200 і banner: null', empty.status === 200 && empty.body?.banner === null, JSON.stringify(empty.body)?.slice(0, 200))
  check(
    'порожнє місце: обидва розміри відомі (1200×200 і 600×300)',
    empty.body?.sizes?.desktop?.width === 1200 &&
      empty.body?.sizes?.desktop?.height === 200 &&
      empty.body?.sizes?.mobile?.width === 600 &&
      empty.body?.sizes?.mobile?.height === 300,
  )

  // 2. Захист
  const noTokenList = await jsonRequest('/admin/product-banners')
  check('панель без токена: 401', noTokenList.status === 401, `got ${noTokenList.status}`)
  const noTokenCreate = await jsonRequest('/admin/product-banners', {
    method: 'POST',
    body: liveBanner('Без токена'),
  })
  check('створення без токена: 401', noTokenCreate.status === 401, `got ${noTokenCreate.status}`)

  const login = await adminLogin()
  check('вхід у панель: токен отримано', Boolean(login.token), `status ${login.status}`)
  const token = login.token

  const genericRead = await jsonRequest('/productBanners')
  check('колекція productBanners закрита без токена: 401', genericRead.status === 401, `got ${genericRead.status}`)

  // 3. Перевірка форми
  const noImage = await jsonRequest('/admin/product-banners', {
    method: 'POST',
    token,
    body: { ...liveBanner('Без картинки'), imageDesktopUrl: '' },
  })
  check('банер без зображення для ПК відхилено: 400', noImage.status === 400, `got ${noImage.status}`)

  const noLink = await jsonRequest('/admin/product-banners', {
    method: 'POST',
    token,
    body: { ...liveBanner('Без посилання'), linkUrl: '' },
  })
  check('банер без посилання відхилено: 400', noLink.status === 400, `got ${noLink.status}`)

  const badTerm = await jsonRequest('/admin/product-banners', {
    method: 'POST',
    token,
    body: { ...liveBanner('Кінець раніше за початок'), startsAt: iso(2 * DAY), endsAt: iso(DAY) },
  })
  check('кінець раніше за початок відхилено: 400', badTerm.status === 400, `got ${badTerm.status}`)

  // 4. Створення
  const created = await jsonRequest('/admin/product-banners', {
    method: 'POST',
    token,
    body: liveBanner('Тестовий весняний банер', '/catalog'),
  })
  check('банер створено: 201', created.status === 201, `got ${created.status} ${JSON.stringify(created.body)?.slice(0, 200)}`)
  const firstId = created.body?.banners?.find((row) => row.name === 'Тестовий весняний банер')?.id || ''
  check('у панелі банер має статус «Показується»', created.body?.counts?.active === 1, JSON.stringify(created.body?.counts))

  const shown = await jsonRequest('/product-banner')
  check('банер з’явився на сторінці оголошення', shown.body?.banner?.id === firstId, JSON.stringify(shown.body?.banner))
  check(
    'на сторінці два зображення — для ПК і для телефона',
    shown.body?.banner?.imageDesktopUrl === DESKTOP_IMAGE && shown.body?.banner?.imageMobileUrl === MOBILE_IMAGE,
  )
  check('посилання передано як є', shown.body?.banner?.linkUrl === '/catalog', String(shown.body?.banner?.linkUrl))

  // 5. Рівно один банер у місці
  const second = await jsonRequest('/admin/product-banners', {
    method: 'POST',
    token,
    body: liveBanner('Другий чинний банер', 'https://example.org/second', {
      startsAt: iso(-10 * 60 * 1000),
    }),
  })
  check('другий банер створено: 201', second.status === 201, `got ${second.status}`)
  const twoLive = await jsonRequest('/product-banner')
  check('у місці показується рівно один банер', Boolean(twoLive.body?.banner?.id), JSON.stringify(twoLive.body?.banner))
  check(
    'показується той, що почався пізніше',
    twoLive.body?.banner?.name === 'Другий чинний банер',
    String(twoLive.body?.banner?.name),
  )
  const secondId = second.body?.banners?.find((row) => row.name === 'Другий чинний банер')?.id || ''

  // 6. Вимкнення та повернення
  const disabled = await jsonRequest(`/admin/product-banners/${secondId}`, {
    method: 'PATCH',
    token,
    body: { enabled: false },
  })
  check('вимкнений банер: статус «Вимкнено»', disabled.body?.banners?.find((row) => row.id === secondId)?.status === 'disabled')
  const afterDisable = await jsonRequest('/product-banner')
  check(
    'вимкнений банер зник, а чинний лишився',
    afterDisable.body?.banner?.id === firstId,
    String(afterDisable.body?.banner?.id),
  )

  const enabledAgain = await jsonRequest(`/admin/product-banners/${secondId}`, {
    method: 'PATCH',
    token,
    body: { enabled: true },
  })
  check('увімкнений банер повертається', enabledAgain.body?.banners?.find((row) => row.id === secondId)?.status === 'active')

  // 7. Строк дії вирішує показ
  const expired = await jsonRequest(`/admin/product-banners/${firstId}`, {
    method: 'PATCH',
    token,
    body: { startsAt: iso(-3 * DAY), endsAt: iso(-1 * DAY) },
  })
  check('прострочений банер: статус «Термін минув»', expired.body?.banners?.find((row) => row.id === firstId)?.status === 'expired')

  const scheduled = await jsonRequest(`/admin/product-banners/${secondId}`, {
    method: 'PATCH',
    token,
    body: { startsAt: iso(2 * DAY), endsAt: iso(5 * DAY) },
  })
  check('запланований банер: статус «Заплановано»', scheduled.body?.banners?.find((row) => row.id === secondId)?.status === 'scheduled')

  const nothingLive = await jsonRequest('/product-banner')
  check('коли чинних немає — місце порожнє (banner: null)', nothingLive.body?.banner === null, JSON.stringify(nothingLive.body?.banner))

  // 8. Видалення
  const deleted = await jsonRequest(`/admin/product-banners/${firstId}`, { method: 'DELETE', token })
  check('видалення банера без оплат: 200', deleted.status === 200, `got ${deleted.status}`)
  check(
    'видалений банер зник із панелі',
    !(deleted.body?.banners || []).some((row) => row.id === firstId),
  )
  const afterDelete = await jsonRequest('/product-banner')
  check('видалений банер не показується', afterDelete.body?.banner === null)

  await jsonRequest(`/admin/product-banners/${secondId}`, { method: 'DELETE', token })

  // 9. Журнал
  const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  const audit = (Array.isArray(db.auditLog) ? db.auditLog : []).filter((row) =>
    String(row.action).startsWith('product_banner_'),
  )
  const actions = new Set(audit.map((row) => row.action))
  check('журнал: створення записано', actions.has('product_banner_created'))
  check('журнал: вимкнення записано', actions.has('product_banner_disabled'))
  check('журнал: зміни записано', actions.has('product_banner_updated'))
  check('журнал: видалення записано', actions.has('product_banner_deleted'))
}

main()
  .catch((error) => {
    failures += 1
    console.log(`  ✗ перевірка впала: ${error.message}`)
    if (serverErrors) console.log(serverErrors.slice(0, 1500))
  })
  .finally(() => {
    stop()
    writeFileSync(`${DB_PATH}.tmp`, backup)
    renameSync(`${DB_PATH}.tmp`, DB_PATH)
    console.log(failures === 0 ? '\nУсі перевірки пройдено' : `\nПровалено перевірок: ${failures}`)
    process.exit(failures === 0 ? 0 : 1)
  })
