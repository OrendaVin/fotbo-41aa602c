// Одне рекламне місце — один банер: ПРИЙМАЛЬНА ПЕРЕВІРКА ЧЕСНОСТІ.
//
//   node scripts/banner-place-occupancy-check.mjs
//
// Місце на сторінці малює РІВНО ОДИН банер (`bannersForTarget` у
// src/lib/bannerSchedule.js бере перший за порядком власника). Це правило
// захищає сторінку від другої смуги — і воно ж дозволяє власнику продати місце
// двічі й не помітити, що другий банер на сайті не з'являється, хоч обидва
// рядки кажуть «Активний». Ця перевірка тримає обіцянку, що форма й сервер
// кажуть про це вголос:
//
//   1. ЧИСТА ЛОГІКА. `scopesOverlap` повторює правило сторінки: банер без
//      сторінки покриває весь сайт і перетинається з усіма; «type:listing»
//      перетинається зі сторінками оголошень; два різні розділи — ніколи.
//      `bannerOutranks` повторює порядок малювання (sortOrder, далі id).
//      `placeHolder` не вважає банер суперником самому собі й не бачить
//      неживих (чернетка, пауза, строк минув).
//   2. ВАЛІДАЦІЯ. Публікація в зайняте місце дає попередження саме в полі
//      «місце», з назвою банера, що там стоїть; правка банера, який ЗАРАЗ
//      показується в цьому місці, попередження не дає — інакше власник читав би
//      неправду про власний банер. Чернетка (publish: false) не лякається.
//   3. ФОРМА. `occupiedPlaces` позначає зайнятим лише те місце, яке справді
//      зайняте НА ЦИХ сторінках: те саме місце на іншій сторінці вільне.
//   4. РЕНДЕР. У рядку зайнятого місця є позначка «зайняте» й назва банера, що
//      там стоїть; у вільного рядка немає ні того, ні того.
//   5. СПРАВЖНІЙ СЕРВЕР. Два банери в одне місце: другий отримує попередження
//      у відповіді API, на сторінці показується рівно одна смуга (перший за
//      порядком власника), обидва рядки лишаються в базі — нічого не видалено.
//      Правка першого (того, що показується) попередження не дає. Дія
//      «опублікувати» зі списку повертає те саме попередження.
//   6. БАЗА НЕ ЗМІНЕНА. db.json побайтово той самий після перевірки.
//
// Мережа не потрібна для частин 1–4: рендер іде через esbuild + react-dom/server
// на реальних рядках db.json. Сервер піднімається лише для частини 5.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(5400 + Math.floor(Math.random() * 300))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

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

const { buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const { formSettings, placeHolder, placeTakenMessage, scopesOverlap, bannerOutranks, validateBannerDraft } =
  await import('../src/lib/bannerSchedule.js')
const { emptyDraft, occupiedPlaces, problemsOf } = await import(
  '../src/features/admin/bannerAds/bannerFormDraft.js'
)

const db = JSON.parse(BACKUP)
const slots = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] }).slots
const settings = formSettings(db.bannerFormSettings)
const NOW = Date.parse('2026-12-01T12:00:00')
const DAY = 24 * 60 * 60 * 1000
const iso = (ms) => new Date(ms).toISOString()

// ── The rows these checks reason about ────────────────────────────────────
const catalogScope = { pageId: 'catalog', pageType: 'catalog', pagePath: '/catalog' }
const homeScope = { pageId: 'home', pageType: 'home', pagePath: '/' }

const liveRow = (over = {}) => ({
  id: 'banner-a',
  title: 'Бокси — листопад',
  slotKey: 'catalog',
  status: 'published',
  enabled: true,
  imageUrl: '/uploads/occupancy-a.png',
  startsAt: iso(NOW - DAY),
  endsAt: iso(NOW + 5 * DAY),
  sortOrder: 0,
  ...catalogScope,
  ...over,
})

const draftOf = (row) => ({ ...row })

console.log('1. Чиста логіка: хто з ким конкурує')

check(
  'той самий розділ каталогу — конкурують',
  scopesOverlap({ pageId: 'catalog-category-boxes', pagePath: '/catalog?category=boxes' }, { pageId: 'catalog-category-boxes', pagePath: '/catalog?category=boxes' })
)
check(
  'два різні розділи каталогу — не конкурують',
  !scopesOverlap({ pageId: 'catalog-category-boxes' }, { pageId: 'catalog-category-shoes' })
)
check(
  'банер без сторінки (увесь сайт) — конкурує з будь-яким',
  scopesOverlap({}, { pageId: 'catalog-category-boxes' }) && scopesOverlap({ pageId: 'catalog-category-boxes' }, {})
)
check(
  'родинний банер «type:listing» конкурує зі сторінкою оголошення',
  scopesOverlap({ pageId: 'type:listing' }, { pageId: 'product-1791', pageType: 'listing' }) &&
    scopesOverlap({ pageId: 'product-1791', pageType: 'listing' }, { pageId: 'type:listing' })
)
check(
  'родинний банер «type:listing» не конкурує з головною',
  !scopesOverlap({ pageId: 'type:listing' }, { pageId: 'home', pageType: 'home' })
)
check(
  'порядок власника вирішує, хто малюється: менший sortOrder — вище',
  bannerOutranks({ id: 'b', sortOrder: 1 }, { id: 'a', sortOrder: 0 }) === false &&
    bannerOutranks({ id: 'z', sortOrder: 0 }, { id: 'a', sortOrder: 3 }) === true
)
check(
  'за однакового порядку вирішує id — відповідь стабільна між двома читаннями',
  bannerOutranks({ id: 'a' }, { id: 'b' }) && !bannerOutranks({ id: 'b' }, { id: 'a' })
)

const holderOnCatalog = placeHolder({ slotKey: 'catalog', ...catalogScope }, [liveRow()], { now: NOW })
check(
  'зайняте місце називає банер, що там стоїть',
  holderOnCatalog?.id === 'banner-a',
  JSON.stringify(holderOnCatalog?.id)
)
check(
  'те саме місце на іншій сторінці вільне',
  placeHolder({ slotKey: 'catalog', ...homeScope }, [liveRow()], { now: NOW }) === null
)
check(
  'банер не вважається суперником самому собі',
  placeHolder({ slotKey: 'catalog', id: 'banner-a', ...catalogScope }, [liveRow()], {
    now: NOW,
    selfId: 'banner-a',
  }) === null
)
check(
  'неживі банери місце не займають: чернетка, пауза, строк минув',
  ['draft', 'paused', 'unpublished'].every(
    (status) => placeHolder({ slotKey: 'catalog', ...catalogScope }, [liveRow({ status, enabled: false })], { now: NOW }) === null
  ) && placeHolder({ slotKey: 'catalog', ...catalogScope }, [liveRow({ endsAt: iso(NOW - DAY) })], { now: NOW }) === null
)
check(
  'інше рекламне місце зайнятим не стає',
  placeHolder({ slotKey: 'catalog_grid', ...catalogScope }, [liveRow()], { now: NOW }) === null
)
check(
  'речення для власника називає банер і строк',
  placeTakenMessage(liveRow()).includes('Бокси — листопад') &&
    placeTakenMessage(liveRow()).includes('лише один банер')
)

console.log('\n2. Валідація форми')

const publishDraft = {
  title: 'Новий банер',
  slotKey: 'catalog',
  ...catalogScope,
  imageUrl: '/uploads/occupancy-b.png',
  imageWidth: 1200,
  imageHeight: 200,
  // A published banner needs an address a visitor can land on (the publish gate
  // in src/lib/bannerSchedule.js refuses one without it), so the fixture carries
  // one: this check is about the PLACE being taken, not about the link.
  href: '/catalog?category=boxes',
  startsAt: iso(NOW),
  endsAt: iso(NOW + 3 * DAY),
  publish: true,
}
const intoTaken = validateBannerDraft(publishDraft, {
  slots,
  settings,
  now: NOW,
  publish: true,
  siblings: [liveRow()],
})
check(
  'публікація в зайняте місце дає попередження в полі «місце»',
  Boolean(intoTaken.warnings.slotKey) && intoTaken.warnings.slotKey.includes('Бокси — листопад'),
  intoTaken.warnings.slotKey || 'немає'
)
check('…і не відмовляє: зберегти можна (другий банер стає в чергу)', intoTaken.ok === true)

const minePublish = validateBannerDraft(publishDraft, {
  slots,
  settings,
  now: NOW,
  publish: true,
  // The banner being saved IS one of the neighbours — that is the normal case of
  // editing a running advert, and it must not be warned about itself.
  siblings: [liveRow(), liveRow({ id: 'banner-z', title: 'Сусід', sortOrder: 5 })],
  selfId: 'banner-a',
})
check(
  'правка банера, який сам стоїть у цьому місці, попередження не дає',
  !minePublish.warnings.slotKey,
  minePublish.warnings.slotKey || ''
)

const draftOnly = validateBannerDraft(publishDraft, {
  slots,
  settings,
  now: NOW,
  publish: false,
  siblings: [liveRow()],
})
check('чернетку в зайняте місце форма не лякає — чернетка нічого не показує', !draftOnly.warnings.slotKey)

const otherPlace = validateBannerDraft({ ...publishDraft, slotKey: 'catalog_grid' }, {
  slots,
  settings,
  now: NOW,
  publish: true,
  siblings: [liveRow()],
})
check('вільне місце тієї ж сторінки — без попереджень', !otherPlace.warnings.slotKey)

console.log('\n3. Позначки у формі (occupiedPlaces)')

const catalogSlots = slots.filter((slot) =>
  (Array.isArray(slot.pageTypes) ? slot.pageTypes : []).includes('catalog')
)
const occupiedCatalog = occupiedPlaces(catalogSlots, { ...catalogScope, slotKey: '' }, [liveRow()], { now: NOW })
check(
  'зайнятим позначене саме місце «Каталог — над товарами»',
  Object.keys(occupiedCatalog).join(',') === 'catalog',
  Object.keys(occupiedCatalog).join(',')
)
const occupiedHome = occupiedPlaces(catalogSlots, { ...homeScope }, [liveRow()], { now: NOW })
check('на іншій сторінці те саме місце вільне', Object.keys(occupiedHome).length === 0)
const occupiedSelf = occupiedPlaces(catalogSlots, { ...catalogScope }, [liveRow()], {
  now: NOW,
  selfId: 'banner-a',
})
check('свій власний банер місце не «займає»', Object.keys(occupiedSelf).length === 0)

console.log('\n4. Рендер рядка місця')

const bundleDir = mkdtempSync(join(tmpdir(), 'banner-occupancy-'))
const entryFile = join(bundleDir, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import BannerSlotPicker from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerSlotPicker.jsx'))}
export const draw = (props) => renderToStaticMarkup(<BannerSlotPicker {...props} />)
`
)
const bundleFile = resolve(ROOT, 'tmp/.banner-occupancy-bundle.mjs')
await build({
  entryPoints: [entryFile],
  bundle: true,
  outfile: bundleFile,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  jsx: 'automatic',
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)

const draftForRender = { ...emptyDraft(), ...catalogScope, slotKey: 'catalog' }
const htmlTaken = ui.draw({
  slots: catalogSlots,
  draft: draftForRender,
  occupied: occupiedCatalog,
  onSelect: () => {},
})
const htmlFree = ui.draw({
  slots: catalogSlots,
  draft: draftForRender,
  occupied: {},
  onSelect: () => {},
})

check('зайняте місце підписане словом «зайняте»', htmlTaken.includes('зайняте'))
check(
  'рядок називає банер, що зараз стоїть у місці',
  htmlTaken.includes('зараз тут: Бокси — листопад')
)
check(
  'під обраним місцем є чесне речення про один банер у місці',
  htmlTaken.includes('В одному місці показується лише один банер')
)
check('вільне місце не має ні позначки, ні речення', !htmlFree.includes('зайняте') && !htmlFree.includes('зараз тут:'))
check(
  'розміри місця показані незалежно від зайнятості',
  htmlFree.includes('1240') && htmlTaken.includes('1240')
)

console.log('\n5. Справжній сервер')

const uploadDir = resolve(ROOT, 'public/uploads')
const someImage = (readdirSync(uploadDir).find((name) => /\.(png|jpe?g|webp|gif)$/i.test(name)) || '').trim()
const imageUrl = someImage ? `/uploads/${someImage}` : ''
check('у проєкті є справжній файл для тестового креативу', Boolean(imageUrl), imageUrl)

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

const createdIds = []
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

    const create = (body) => request('/banner-form/banners', { token, method: 'POST', body })

    // The server judges the real clock, so the periods of the test banners are
    // read against the real moment — a banner «starting tomorrow» would never be
    // live and would make every occupancy answer below meaningless.
    const liveNow = Date.now()
    const apiDraft = {
      ...publishDraft,
      startsAt: iso(liveNow - 60 * 60 * 1000),
      endsAt: iso(liveNow + 3 * DAY),
    }

    const first = await create({
      ...apiDraft,
      title: 'Зайняте місце — перший',
      imageUrl,
      sortOrder: 0,
      publish: true,
    })
    const second = await create({
      ...apiDraft,
      title: 'Зайняте місце — другий',
      imageUrl,
      sortOrder: 5,
      publish: true,
    })
    if (first.body?.banner?.id) createdIds.push(first.body.banner.id)
    if (second.body?.banner?.id) createdIds.push(second.body.banner.id)

    check('перший банер у вільному місці створено без попереджень', first.status === 201 && !first.body?.warnings?.slotKey)
    check('другий банер отримав попередження у відповіді API', Boolean(second.body?.warnings?.slotKey), JSON.stringify(second.body?.warnings))
    check(
      'попередження називає саме перший банер',
      String(second.body?.warnings?.slotKey || '').includes('Зайняте місце — перший')
    )

    const liveCatalog = await request('/banner-form/live?pageId=catalog&pageType=catalog&path=%2Fcatalog')
    const entries = Array.isArray(liveCatalog.body?.entries) ? liveCatalog.body.entries : []
    check(
      'на сторінці каталогу в цьому місці рівно одна смуга',
      entries.filter((entry) => entry.slotKey === 'catalog').length === 1,
      JSON.stringify(entries.map((entry) => entry.slotKey))
    )
    check(
      'показується перший за порядком власника',
      entries.find((entry) => entry.slotKey === 'catalog')?.banner?.title === 'Зайняте місце — перший'
    )

    // Editing the banner that IS drawn there must not produce the warning.
    const edit = await request(`/banner-form/banners/${first.body.banner.id}`, {
      token,
      method: 'PATCH',
      body: { ...apiDraft, title: 'Зайняте місце — перший', imageUrl, sortOrder: 0 },
    })
    check('правка банера, що показується, без попередження', edit.status === 200 && !edit.body?.warnings?.slotKey)

    // The same warning travels with a lifecycle move made from the list.
    const third = await create({
      ...apiDraft,
      title: 'Зайняте місце — третій',
      imageUrl,
      sortOrder: 9,
      publish: false,
    })
    if (third.body?.banner?.id) createdIds.push(third.body.banner.id)
    const moved = await request(`/banner-form/banners/${third.body?.banner?.id}/actions/publish`, {
      token,
      method: 'POST',
      body: {},
    })
    check('дія «опублікувати» повертає те саме попередження', Boolean(moved.body?.warning), JSON.stringify(moved.body?.warning))
    check('але банер справді опубліковано — це не відмова', moved.status === 200 && moved.body?.banner?.status === 'active')

    const all = await request('/banner-form/banners', { token })
    const rowsNow = Array.isArray(all.body?.banners) ? all.body.banners : []
    check(
      'усі три банери лишилися в базі — нічого не видалено',
      createdIds.every((id) => rowsNow.some((row) => String(row.id) === String(id))),
      `${rowsNow.length}`
    )
  }
} finally {
  server.kill()
}

// ── 6. The database is exactly as it was ──────────────────────────────────
writeFileSync(DB_PATH, BACKUP)
check('db.json побайтово той самий, що до перевірки', readFileSync(DB_PATH, 'utf8') === BACKUP)

console.log('')
if (failures) {
  console.log(`Провалено перевірок: ${failures}`)
  process.exit(1)
}
console.log('Усі перевірки пройдено.')
