// «Місця розміщення» › РЕКЛАМНІ МІСЦЯ — приймальна перевірка керування місцями.
//
//   node scripts/ad-slots-admin-check.mjs
//
// Перевіряються обіцянки цього кроку, а не окрема функція:
//
//   1. таблиця місць будується з канонічного реєстру й показує КОЖНЕ місце
//      сайту — сторінку, розташування, розмір на комп’ютері й телефоні, стан;
//   2. у кожного рядка є три дії з завдання: «Переглянути», «Редагувати»
//      і перемикач, що вмикає та вимикає місце;
//   3. вимкнене місце не зникає: воно лишається рядком зі своїм станом;
//   4. пошук і фільтри (сторінка + тип сторінки) справді звужують список;
//   5. картка «Переглянути» показує всі факти місця, а не заглушку;
//   6. три стани читання не брешуть: «читаємо», помилка з «Спробувати ще»,
//      готовий список;
//   7. зміна стану проходить через API (PATCH /api/adSlots), повертається в
//      інвентар і НЕ видаляє рядок — історія лишається;
//   8. інвентар закритий без токена адміністратора.
//
// db.json копіюється перед запуском і повертається назад після нього, тому
// тестові зміни в базі не лишаються.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(4800 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

let failures = 0
const check = (name, ok, detail = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ── 1. The pure rules, against the real database ────────────────────────────
const { buildAdSlotRegistry, slotPageTypeOptions } = await import('../src/lib/adSlotRegistry.js')
const { filterSlots } = await import('../src/lib/adSlotTable.js')

const db = JSON.parse(BACKUP)
const registry = buildAdSlotRegistry({ rows: db.adSlots || [] })
const slots = registry.slots

console.log('Реєстр місць (чиста логіка)')
check(`у базі ${(db.adSlots || []).length} рядків → у реєстрі ${slots.length} місць`, slots.length >= 12)
check(
  'кожне місце має назву, сторінку, розташування й розмір',
  slots.every((slot) => slot.name && slot.placement && slot.positionLabel && slot.sizeDesktop !== '—')
)
check(
  'кожне місце має принаймні один пристрій',
  slots.every((slot) => slot.deviceDesktop || slot.deviceMobile)
)
check(
  'місце в полі сторінки не показується на телефонах',
  slots.filter((slot) => slot.position === 'sidebar').every((slot) => slot.deviceMobile === false)
)

console.log('\nПошук і фільтри')
check(
  'фільтр за типом сторінки лишає тільки головну',
  filterSlots(slots, { pageType: 'home' }).every((slot) => slot.pageTypes.includes('home')) &&
    filterSlots(slots, { pageType: 'home' }).length > 0
)
check(
  'фільтр за сторінкою лишає тільки каталог',
  filterSlots(slots, { page: 'catalog' }).every((slot) => slot.placement === 'catalog')
)
check(
  'пошук за кодом місця знаходить саме його',
  filterSlots(slots, { query: 'home_top' }).length === 1 &&
    filterSlots(slots, { query: 'home_top' })[0].key === 'home_top'
)
check(
  'пошук за вигаданим словом не показує нічого',
  filterSlots(slots, { query: 'жодного-такого-місця-нема' }).length === 0
)
const typeOptions = slotPageTypeOptions(slots, { all: 'Усі типи сторінок' })
check(
  'у фільтрі типів є «усі» і жодного порожнього типу',
  typeOptions[0].id === 'all' && typeOptions.slice(1).every((option) => option.count > 0)
)

// ── 2. The screen, rendered ────────────────────────────────────────────────
const entry = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import SlotsPanel from './src/features/admin/bannerSlots/SlotsPanel.jsx'
import { SlotViewDialog } from './src/features/admin/bannerSlots/SlotEditorDialog.jsx'

export const renderPanel = (inventory) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(SlotsPanel, { inventory }))
  )

export const renderView = (slot) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, null,
      React.createElement(SlotViewDialog, { slot, open: true, onClose: () => {}, onEdit: () => {} })
    )
  )
`

const dir = mkdtempSync(join(tmpdir(), 'slots-admin-'))
const outfile = join(dir, 'bundle.mjs')
await build({
  stdin: { contents: entry, resolveDir: process.cwd(), loader: 'jsx', sourcefile: 'entry.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  logLevel: 'silent',
})
const mod = await import(pathToFileURL(outfile).href)

const ready = { status: 'ready', slots, error: '', reload: () => {} }
const html = mod.renderPanel(ready)

console.log('\nТаблиця місць')
check('панель рендериться', html.length > 4000)
check('усі місця сайту в таблиці', slots.every((slot) => html.includes(slot.name)))
check(
  'кожен рядок має «Переглянути» і «Редагувати»',
  html.split('Переглянути').length - 1 >= slots.length &&
    html.split('Редагувати').length - 1 >= slots.length
)
check('у кожного рядка є перемикач місця', html.split('role="switch"').length - 1 === slots.length)
check('таблиця має сім колонок завдання', [
  'Сторінка сайту',
  'Назва рекламного місця',
  'Розташування',
  'Розмір Desktop',
  'Розмір Mobile',
  'Статус',
  'Дія',
].every((title) => html.includes(title)))
check('показано розмір у пікселях', /\d+ × \d+ px/.test(html))
check('показано, що дістає телефон', html.includes('на всю ширину') || html.includes('Не показується'))
check('лічильник активних і вимкнених пораховано', html.includes('активні') && html.includes('вимкнені'))
check('розміри підписані як власні, з колонкою сторінки за стелю', html.includes('Розмір макета задаєте ви'))

const withDisabled = slots.map((slot, index) =>
  index === 0 ? { ...slot, status: 'disabled', visible: false, statusLabel: 'Вимкнене' } : slot
)
const closedHtml = mod.renderPanel({ ...ready, slots: withDisabled })
check('вимкнене місце лишається рядком', closedHtml.includes(withDisabled[0].name))
check('вимкнене місце підписане як «Вимкнене»', closedHtml.includes('Вимкнене'))

console.log('\nТри стани читання')
const loading = mod.renderPanel({ status: 'loading', slots: [], error: '', reload: () => {} })
check('поки читаємо — так і написано', loading.includes('Читаємо рекламні місця'))
const failed = mod.renderPanel({ status: 'fallback', slots: [], error: 'Немає зв’язку', reload: () => {} })
check('помилка читання названа, а не прихована', failed.includes('Не вдалося прочитати рекламні місця'))
check('помилка пропонує «Спробувати ще»', failed.includes('Спробувати ще'))
check('при помилці жодного вигаданого рядка', !failed.includes('Головна — під банером'))

console.log('\nКартка «Переглянути»')
const sample = slots.find((slot) => slot.key === 'home_top') || slots[0]
const viewHtml = mod.renderView(sample)
check('картка рендериться', viewHtml.length > 1000)
check('показує назву місця', viewHtml.includes(sample.name))
check('показує розташування', viewHtml.includes(sample.positionLabel))
check('показує розмір на комп’ютері', viewHtml.includes(sample.sizeDesktop))
check('показує стан', /Активне|Вимкнене/.test(viewHtml))
check('показує шаблон адреси', viewHtml.includes(sample.pageRoute || '—'))
check('має кнопку редагування', viewHtml.includes('Редагувати'))

// ── 3. The write path, through the real server ─────────────────────────────
console.log('\nЗміна місця через API')
const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production', TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
server.stderr.on('data', () => {})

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
  return { status: response.status, body: json }
}

try {
  for (let i = 0; i < 100; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/adSlots`)
      if (response.status) break
    } catch {
      /* not up yet */
    }
    await sleep(100)
  }

  const captcha = await api('/captcha', { auth: false })
  const login = await api('/admin/login', {
    method: 'POST',
    body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
    auth: false,
  })
  token = login.body?.token || ''
  check('вхід адміністратора працює', Boolean(token))

  const anonymous = await api('/banner-inventory', { auth: false })
  check('без токена інвентар закритий', anonymous.status === 401)

  const inventory = await api('/banner-inventory')
  const serverSlots = inventory.body?.slots || []
  check('інвентар віддає місця', serverSlots.length === slots.length, String(serverSlots.length))
  const target = serverSlots.find((slot) => slot.key === 'home_top')
  check('місце «Головна — під банером» у інвентарі', Boolean(target))
  check('воно активне перед зміною', target?.status === 'active')

  const before = JSON.parse(readFileSync(DB_PATH, 'utf8')).adSlots.find((row) => row.key === 'home_top')

  const off = await api('/adSlots/home_top', {
    method: 'PATCH',
    body: { status: 'disabled', visible: false },
  })
  check('вимкнення місця зберігається', off.status === 200, String(off.status))

  const afterOff = await api('/banner-inventory')
  const closed = (afterOff.body?.slots || []).find((slot) => slot.key === 'home_top')
  check('вимкнене місце віддається як вимкнене', closed?.status === 'disabled')
  check('вимкнене місце не зникло з інвентаря', (afterOff.body?.slots || []).length === slots.length)

  const stillThere = JSON.parse(readFileSync(DB_PATH, 'utf8')).adSlots.find((row) => row.key === 'home_top')
  check('рядок у базі не видалено', Boolean(stillThere))
  check('назва й опис місця збережені', stillThere?.name === before?.name && stillThere?.description === before?.description)

  const on = await api('/adSlots/home_top', { method: 'PATCH', body: { status: 'active', visible: true } })
  check('увімкнення місця зберігається', on.status === 200)
  const afterOn = await api('/banner-inventory')
  check(
    'місце знову активне',
    (afterOn.body?.slots || []).find((slot) => slot.key === 'home_top')?.status === 'active'
  )

  const renamed = await api('/adSlots/home_top', { method: 'PATCH', body: { name: before.name } })
  check('перейменування повертає збережене ім’я', renamed.status === 200)
} finally {
  server.kill()
  writeFileSync(DB_PATH, BACKUP)
}

console.log(failures === 0 ? '\nУсі перевірки пройдено.' : `\nПровалено перевірок: ${failures}`)
process.exit(failures === 0 ? 0 : 1)
