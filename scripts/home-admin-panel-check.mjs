// Temporary check for the home-page control screens (task 7).
// Starts its own server on a spare port, exercises every write the three panels
// make, verifies the result on the public API, and undoes each write.
import { spawn } from 'child_process'
import { readFileSync } from 'fs'

const PORT = process.env.CHECK_PORT || 4189
const BASE = `http://127.0.0.1:${PORT}`
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const PASSWORD = config.password

let failures = 0
const check = (name, ok, detail = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let stderr = ''
server.stderr.on('data', (c) => {
  stderr += c.toString()
})
const stop = () => {
  try {
    server.kill('SIGTERM')
  } catch {}
}

async function waitUp() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`${BASE}/api/home`)
      if (r.ok) return true
    } catch {}
    await sleep(300)
  }
  return false
}

let token = ''
const api = async (path, { method = 'GET', body, auth = true } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  return { status: response.status, body: json, text }
}

const iso = (offsetDays) => {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

const run = async () => {
  const up = await waitUp()
  if (!up) {
    console.log('server did not start')
    console.log(stderr.slice(0, 2000))
    stop()
    process.exit(1)
  }

  console.log('\nДвері панелі')
  const anon = await fetch(`${BASE}/api/home/admin/config`)
  check('без токена /api/home/admin/config → 401', anon.status === 401, `отримали ${anon.status}`)
  const anonBlocks = await fetch(`${BASE}/api/home/admin/blocks`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' })
  check('без токена запис блоків → 401', anonBlocks.status === 401, `отримали ${anonBlocks.status}`)

  // The door asks «Я не робот» first — the answer is always 1 (see issueCaptcha
  // in server.js), the same way the panel's own CaptchaField answers it.
  const captcha = await api('/captcha', { auth: false })
  const login = await api('/admin/login', {
    method: 'POST',
    body: { password: PASSWORD, captchaId: captcha.body?.id, captchaAnswer: '1' },
    auth: false,
  })
  token = login.body?.token || ''
  check('вхід адміністратора працює', Boolean(token))

  console.log('\nКонфігурація головної (те, що читають три екрани)')
  const conf = await api('/home/admin/config')
  check('config віддає блоки', (conf.body?.blocks || []).length === 13, String(conf.body?.blocks?.length))
  check('config віддає рекламні місця', (conf.body?.slots || []).length >= 2, String(conf.body?.slots?.length))
  check('config віддає шість швидких дій', (conf.body?.quickActions || []).length === 6)
  check('config віддає плитки з прихованими', (conf.body?.categories?.tiles || []).length > 0)
  check('config віддає рядки категорій', (conf.body?.categories?.rows || []).length > 0)

  console.log('\nБлоки: розмір, заголовок, видимість, швидкі дії')
  const saved = await api('/home/admin/blocks', {
    method: 'PUT',
    body: { blocks: [{ key: 'newListings', itemsLimit: 5, titleOverride: 'Тестовий заголовок', visible: true }] },
  })
  check('блок збережено', saved.status === 200 && saved.body?.saved === 1, JSON.stringify(saved.body)?.slice(0, 160))

  const feed1 = await api('/home')
  const feedBlock = (feed1.body?.blocks || []).find((b) => b.key === 'newListings')
  check('розмір блоку діє на сторінці', Number(feedBlock?.itemsLimit) === 5, JSON.stringify(feedBlock))
  check('заголовок блоку діє на сторінці', feedBlock?.title === 'Тестовий заголовок', JSON.stringify(feedBlock?.title))

  const patchActions = await api('/home/admin/blocks/quickActions', {
    method: 'PATCH',
    body: { actions: ['sell', 'job'] },
  })
  check('швидкі дії збережено', patchActions.status === 200, JSON.stringify(patchActions.body)?.slice(0, 160))
  const feed2 = await api('/home')
  check(
    'на головній лише дві вибрані дії',
    (feed2.body?.quickActions || []).length === 2,
    JSON.stringify((feed2.body?.quickActions || []).map((a) => a.slug))
  )

  const unknown = await api('/home/admin/blocks', { method: 'PUT', body: { blocks: [{ key: 'nope' }] } })
  check('невідомий блок відхилено', unknown.status === 400, String(unknown.status))

  // Undo
  await api('/home/admin/blocks', {
    method: 'PUT',
    body: {
      blocks: [
        { key: 'newListings', itemsLimit: 8, titleOverride: '', visible: true },
        { key: 'quickActions', actions: 'sell,buy,rent,exchange,give,job' },
      ],
    },
  })
  const feedBack = await api('/home')
  check(
    'після відкату блоки як були',
    Number((feedBack.body?.blocks || []).find((b) => b.key === 'newListings')?.itemsLimit) === 8 &&
      (feedBack.body?.quickActions || []).length === 6
  )

  console.log('\nРекламні банери: створення, показ, строк, вимкнення')
  const created = await api('/home/admin/banners', {
    method: 'POST',
    body: {
      slotKey: 'home_top',
      title: 'Перевірка панелі',
      imageUrl: '/uploads/1794154690737-e4860fd7.jpg',
      href: '/catalog',
      startsAt: iso(-1),
      endsAt: iso(3),
    },
  })
  const bannerId = created.body?.banner?.id
  check('банер створено', created.status === 201 && Boolean(bannerId), JSON.stringify(created.body)?.slice(0, 200))

  const ads = await api('/home/ads?slot=home_top')
  check('банер показується на головній', ads.body?.banner?.id === bannerId, JSON.stringify(ads.body?.banner))

  const list = await api('/home/admin/banners')
  check('панель бачить його як чинний', (list.body?.banners || []).find((b) => b.id === bannerId)?.state === 'active')

  const noImage = await api('/home/admin/banners', {
    method: 'POST',
    body: { slotKey: 'home_top', title: 'без фото', imageUrl: '' },
  })
  check('банер без фото відхилено', noImage.status === 400, String(noImage.status))

  const badSlot = await api('/home/admin/banners', {
    method: 'POST',
    body: { slotKey: 'nope', title: 'x', imageUrl: '/uploads/1794154690737-e4860fd7.jpg' },
  })
  check('невідоме місце відхилено', badSlot.status === 400, String(badSlot.status))

  const badDates = await api('/home/admin/banners', {
    method: 'POST',
    body: {
      slotKey: 'home_top',
      title: 'x',
      imageUrl: '/uploads/1794154690737-e4860fd7.jpg',
      startsAt: iso(3),
      endsAt: iso(1),
    },
  })
  check('кінець раніше за початок відхилено', badDates.status === 400, String(badDates.status))

  const expired = await api(`/home/admin/banners/${bannerId}`, {
    method: 'PATCH',
    // A whole window in the past: the panel edits one date at a time, so the
    // server refuses an end that lands before the start (checked just above) and
    // an honest expiry moves both.
    body: { startsAt: iso(-10), endsAt: iso(-2) },
  })
  check('строк змінено', expired.status === 200)
  const ads2 = await api('/home/ads?slot=home_top')
  check('банер зі строком, що минув, зник із сайту', !ads2.body?.banner, JSON.stringify(ads2.body?.banner))
  const list2 = await api('/home/admin/banners')
  check('панель каже «строк минув»', (list2.body?.banners || []).find((b) => b.id === bannerId)?.state === 'expired')

  const disabled = await api(`/home/admin/banners/${bannerId}`, {
    method: 'PATCH',
    body: { endsAt: iso(3), enabled: false },
  })
  check('банер вимкнено', disabled.status === 200)
  const ads3 = await api('/home/ads?slot=home_top')
  check('вимкнений банер не показується', !ads3.body?.banner)

  const enableOnly = await api(`/home/admin/banners/${bannerId}`, {
    method: 'PATCH',
    body: { enabled: true },
  })
  check('перемикач «Увімкнути» без інших полів працює', enableOnly.status === 200 && enableOnly.body?.banner?.enabled === true, JSON.stringify(enableOnly.body)?.slice(0, 160))
  const ads4 = await api('/home/ads?slot=home_top')
  check('увімкнений банер у свої дати знову на сайті', Boolean(ads4.body?.banner))

  const removed = await api(`/home/admin/banners/${bannerId}`, { method: 'DELETE' })
  check('банер видалено', removed.status === 200)
  const after = await api('/home/admin/banners')
  check('після видалення його немає', !(after.body?.banners || []).some((b) => b.id === bannerId))

  console.log('\nКатегорії: створення, перейменування, приховування, порядок, видалення')
  const cat = await api('/home/admin/categories', {
    method: 'POST',
    body: { name: 'Тест-категорія', query: 'category=cars' },
  })
  const tile = cat.body?.row
  check('категорію створено', cat.status === 201 && Boolean(tile?.id), JSON.stringify(cat.body)?.slice(0, 200))

  const patched = await api(`/home/admin/categories/${encodeURIComponent(tile.id)}`, {
    method: 'PATCH',
    body: { name: 'Тест-категорія 2', visible: false },
  })
  check('категорію перейменовано й приховано', patched.body?.row?.name === 'Тест-категорія 2' && patched.body?.row?.visible === false, JSON.stringify(patched.body?.row))

  const publicTiles = await api('/home/categories')
  check(
    'прихована категорія не потрапляє на сайт',
    !(publicTiles.body?.tiles || []).some((t) => t.slug === tile.slug)
  )
  const adminTiles = await api('/home/admin/categories')
  check(
    'панель бачить приховану категорію',
    (adminTiles.body?.tiles || []).some((t) => t.slug === tile.slug && t.visible === false)
  )

  const badQuery = await api('/home/admin/categories', {
    method: 'POST',
    body: { name: 'Погана', query: 'https://example.com' },
  })
  check('адреса поза каталогом відхилена', badQuery.status === 400, String(badQuery.status))

  const reorder = await api('/home/admin/categories/reorder', {
    method: 'POST',
    body: { order: ['boxes', 'pallets', 'cars'], parentSlug: '' },
  })
  check('порядок плиток збережено', reorder.status === 200 && reorder.body?.moved === 3, JSON.stringify(reorder.body)?.slice(0, 160))

  const chips = await api('/home/admin/categories', {
    method: 'POST',
    body: { name: 'Тестова підкатегорія', query: 'category=cars&q=седан', parentSlug: 'cars' },
  })
  check('підкатегорію додано', chips.status === 201 && chips.body?.row?.parentSlug === 'cars', JSON.stringify(chips.body?.row))
  if (chips.status === 201) {
    await api(`/home/admin/categories/${encodeURIComponent(chips.body.row.id)}`, { method: 'DELETE' })
  }

  const orphan = await api('/home/admin/categories', {
    method: 'POST',
    body: { name: 'Без батька', parentSlug: 'nope' },
  })
  check('підкатегорія без батьківської плитки відхилена', orphan.status === 400, String(orphan.status))

  await api(`/home/admin/categories/${encodeURIComponent(tile.id)}`, { method: 'DELETE' })
  const finals = await api('/home/admin/categories')
  check('створену категорію прибрано', !(finals.body?.tiles || []).some((t) => t.slug === tile.slug))

  // Restore the tile order the seed wrote.
  await api('/home/admin/categories/reorder', {
    method: 'POST',
    body: {
      order: [
        'boxes', 'pallets', 'cars', 'realestate', 'jobs', 'electronics', 'phones', 'computers',
        'kids', 'apparel', 'homeGarden', 'building', 'tires', 'services', 'animals', 'sport',
        'accessories', 'other',
      ],
      parentSlug: '',
    },
  })

  console.log('\nЖурнал дій адміністратора')
  const audit = await api('/auditLog')
  const rows = Array.isArray(audit.body) ? audit.body : []
  const actions = rows.map((row) => String(row.action || ''))
  check('журнал пише зміни блоків', actions.includes('home.blocks.save') || actions.includes('home.blocks.update'), actions.slice(0, 6).join(', '))
  check('журнал пише зміни банерів', actions.includes('home.banner.create'), actions.slice(0, 6).join(', '))
  check('журнал пише зміни категорій', actions.includes('home.category.create'), actions.slice(0, 6).join(', '))

  console.log(`\n${failures === 0 ? 'Усі перевірки пройдено.' : `Збоїв: ${failures}`}`)
  stop()
  process.exit(failures === 0 ? 0 : 1)
}

run().catch((error) => {
  console.error(error)
  stop()
  process.exit(1)
})
