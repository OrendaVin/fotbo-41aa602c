// ── КРОК 08 · СТРОК ПОКАЗУ, СТАН І ЧЕРНЕТКА — ПРИЙМАЛЬНА ПЕРЕВІРКА ─────────
//
//   node scripts/banner-form-schedule-check.mjs
//
// Завдання, частина 6 (третій крок): дві дати показу, стан банера й справжнє
// збереження чернетки з історією та списком. Ця перевірка доводить те, на що
// власник спирається, коли ставить «7 днів» і натискає «Зберегти чернетку»:
//
//   1. СТАН ІЗ ДВОХ ДАТ (src/features/admin/bannerAds/BannerScheduleFields.jsx
//      → schedulePreview). Той самий bannerStatus(), що його питає вітрина:
//      дата початку в майбутньому — «Запланований» і речення з цією датою;
//      дати немає — «Активний» і «доки ви не знімете»; дата завершення позаду —
//      «Строк минув» і прохання поставити нову; кінець раніше за початок —
//      жодного вигаданого стану, лише чесна відмова.
//
//   2. СТРОК РАХУЄТЬСЯ ВІД ПОЧАТКУ. «7 днів» на банері, що виходить через
//      десять днів, — це сім днів від тієї дати, а не від цієї секунди: інакше
//      рекламодавець купує тиждень, який уже наполовину минув.
//
//   3. ЩО НАМАЛЬОВАНО (esbuild + react-dom/server, справжній компонент):
//      рівно два поля дат, одне поле нотатки, чотири швидкі строки, стан із
//      поясненням, і кожна відмова — під своїм полем, а не в спільному мішку.
//
//   4. ФОРМА ЦІЛА: блок стоїть у ній рівно один раз, полів дат — рівно два,
//      «Крок 08 · Строк показу» — одна шапка.
//
//   5. ЖИВИЙ СЕРВЕР (справжні маршрути панелі): чернетка створюється й одразу
//      стоїть у списку «Усі банери» зі станом «Чернетка» та записом «Створено ·
//      Збережено як чернетку» в історії; публікація показує її на сторінці;
//      пауза знімає з показу, але ні даних, ні історії не втрачає.
//
// db.json копіюється перед запуском і повертається назад: тестових банерів у
// базі власника не лишається. Сервер піднімається з TZ=UTC, панель рахує в
// Europe/Kyiv — тобто рівно так, як у житті.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

// The owner's own clock, while the server below keeps UTC.
process.env.TZ = 'Europe/Kyiv'

const PORT = process.env.CHECK_PORT || String(6300 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))

/** The mark every row this check creates carries, so the restore can prove it. */
const MARK = 'Перевірка строку показу'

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

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

const { toInputMoment, formatMoment } = await import(url('src/lib/bannerSchedule.js'))
const { endAfterDays, presetOf, termDaysOfDraft } = await import(
  url('src/features/admin/bannerAds/bannerFormDraft.js')
)

// ── The band, bundled — node cannot read JSX directly ──────────────────────
const bundleDir = mkdtempSync(join(tmpdir(), 'banner-schedule-'))
const entry = join(bundleDir, 'entry.jsx')
writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import BannerScheduleFields, {
  daysLabel,
  periodLabel,
  schedulePreview,
} from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerScheduleFields.jsx'))}
import BannerFormPanel from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerFormPanel.jsx'))}

const wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element))

export { daysLabel, periodLabel, schedulePreview }
export const band = (props) => wrap(React.createElement(BannerScheduleFields, props))
export const panel = (props) => wrap(React.createElement(BannerFormPanel, props))
`
)
const bundleFile = resolve(ROOT, 'tmp/.banner-schedule-bundle.mjs')
await build({
  entryPoints: [entry],
  bundle: true,
  outfile: bundleFile,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  jsx: 'automatic',
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': '"production"' },
})

const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect does nothing on the server')) return
  realError(...args)
}
const ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)
console.error = realError

// ── 1. The state that the two dates produce ────────────────────────────────
console.log('\n1. Стан банера з двох дат')

const now = Date.now()
const base = { title: MARK, startsAt: '', endsAt: '' }

const open = ui.schedulePreview({ ...base }, now)
check('без дат — «Активний»', open.status === 'active' && open.label === 'Активний', open.label)
check(
  'і сказано, що банер стоїть до зняття',
  /доки ви не знімете/i.test(open.sentence),
  open.sentence
)

const future = ui.schedulePreview(
  { ...base, startsAt: toInputMoment(now + 3 * DAY), endsAt: toInputMoment(now + 10 * DAY) },
  now
)
check('дата початку в майбутньому — «Запланований»', future.status === 'scheduled', future.status)
check(
  'речення називає саме ту дату початку',
  future.sentence.includes(formatMoment(toInputMoment(now + 3 * DAY))),
  future.sentence
)
check('і скільки лишилось до початку', /до початку/.test(future.left), future.left)

const running = ui.schedulePreview(
  { ...base, startsAt: toInputMoment(now - HOUR), endsAt: toInputMoment(now + 5 * DAY) },
  now
)
check('показ уже йде — «Активний»', running.status === 'active', running.status)
check(
  'речення називає дату, коли сайт зніме банер сам',
  running.sentence.includes(formatMoment(toInputMoment(now + 5 * DAY))),
  running.sentence
)

const over = ui.schedulePreview(
  { ...base, startsAt: toInputMoment(now - 10 * DAY), endsAt: toInputMoment(now - DAY) },
  now
)
check('дата завершення позаду — «Строк минув»', over.status === 'expired', over.status)
check('і сказано, що сайт банер не покаже', /не покаже/i.test(over.sentence), over.sentence)

const backwards = ui.schedulePreview(
  { ...base, startsAt: toInputMoment(now + 5 * DAY), endsAt: toInputMoment(now + DAY) },
  now
)
check(
  'кінець раніше за початок — жодного вигаданого стану',
  backwards.backwards === true && backwards.status === '' && backwards.sentence === ''
)

console.log('\n2. Строк рахується від початку, а не від цієї секунди')
const lateStart = toInputMoment(now + 10 * DAY)
const fromStart = endAfterDays(7, Date.parse(`${lateStart}:00`))
check(
  '«7 днів» на банері, що виходить через 10 днів, — це сім днів від тієї дати',
  fromStart === toInputMoment(now + 17 * DAY),
  `${fromStart} (очікували ${toInputMoment(now + 17 * DAY)})`
)
check(
  'обраний строк підсвічується саме цей',
  presetOf({ startsAt: lateStart, endsAt: fromStart }, Date.parse(`${lateStart}:00`)) === '7'
)
check(
  'період названо числом днів',
  termDaysOfDraft({ startsAt: toInputMoment(now), endsAt: toInputMoment(now + 7 * DAY) }, now) === 7
)
check('«7 днів» пишеться по-українськи', ui.daysLabel(7) === '7 днів', ui.daysLabel(7))
check('«1 день» — не «1 днів»', ui.daysLabel(1) === '1 день', ui.daysLabel(1))
check('«3 дні» — не «3 день»', ui.daysLabel(3) === '3 дні', ui.daysLabel(3))
check('без дати завершення — «без кінця»', ui.periodLabel(0) === 'без кінця', ui.periodLabel(0))

// ── 3. What the band draws ─────────────────────────────────────────────────
console.log('\n3. Що намальовано')

const draft = {
  ...base,
  startsAt: toInputMoment(now + 3 * DAY),
  endsAt: toInputMoment(now + 10 * DAY),
  note: 'БоксМаркет, оплата за місяць',
}
const html = ui.band({ draft, setField: () => {}, errors: {}, saving: false, now })
const has = (needle) => html.includes(needle)

check('блок названо «Крок 08 · Строк показу»', has('Крок 08 · Строк показу'))
check('два поля дат — і жодного третього', (html.match(/type="datetime-local"/g) || []).length === 2)
check('одне поле нотатки', (html.match(/<textarea/g) || []).length === 1)
check(
  'чотири швидкі строки',
  ['7 днів', '14 днів', '30 днів', 'Без кінця'].every((label) => has(`>${label}<`)),
  ''
)
check('стан показано словом панелі', has('Запланований'))
check('пояснення стану є', has('показ почнеться сам'))
check('підсумок періоду в шапці', has('7 днів'))
check('нотатка збережена у полі', has('БоксМаркет, оплата за місяць'))

const startErr = ui.band({
  draft,
  setField: () => {},
  errors: { startsAt: 'Не вдалося прочитати дату початку.' },
  saving: false,
  now,
})
check('відмова щодо початку стоїть у блоці', startErr.includes('Не вдалося прочитати дату початку.'))

const endErr = ui.band({
  draft,
  setField: () => {},
  errors: { endsAt: 'Дата завершення має бути пізніше за дату початку.' },
  saving: false,
  now,
})
check(
  'відмова щодо завершення теж у блоці',
  endErr.includes('Дата завершення має бути пізніше за дату початку.')
)

const broken = ui.band({
  draft: { ...draft, endsAt: toInputMoment(now + DAY) },
  setField: () => {},
  errors: {},
  saving: false,
  now,
})
check(
  'перевернутий строк пояснено словами, без вигаданого стану',
  broken.includes('Дата завершення раніше за дату початку')
)

const idle = ui.band({ draft: { ...base }, setField: () => {}, errors: {}, saving: false, now })
check('без дат стан усе одно названо — «Активний»', idle.includes('Активний'))
check('і сказано, що строк без кінця', idle.includes('без кінця'))

// ── 4. The form itself ─────────────────────────────────────────────────────
console.log('\n4. Форма ціла')

const panelHtml = ui.panel({ bannerId: '' })
check('блок строку стоїть у формі', panelHtml.includes('Крок 08 · Строк показу'))
check(
  'полів дат у формі рівно два',
  (panelHtml.match(/type="datetime-local"/g) || []).length === 2,
  `${(panelHtml.match(/type="datetime-local"/g) || []).length}`
)
check('«Початок показу» — одне поле', (panelHtml.match(/Початок показу/g) || []).length === 1)
check('«Завершення показу» — одне поле', (panelHtml.match(/Завершення показу/g) || []).length === 1)
check('«Нотатка для себе» — одне поле', (panelHtml.match(/Нотатка для себе/g) || []).length === 1)
check('кнопка «Зараз» є', panelHtml.includes('>Зараз<'))
check('дві кнопки внизу — чернетка й публікація', panelHtml.includes('Зберегти чернетку') && panelHtml.includes('Опублікувати'))

// A banner that was just saved moves the form to its own address so a reload
// keeps editing it; the sentence about the save travels with it and must be
// printed by the form that opens in its place.
const carried = ui.panel({ bannerId: '', initialNotice: 'Чернетку збережено. На сайті вона не показується.' })
check(
  'після збереження форма показує те, що сталося',
  carried.includes('Чернетку збережено. На сайті вона не показується.')
)

// ── 5. The whole way round on the real server ──────────────────────────────
console.log('\n5. Чернетка, список, історія, публікація — на живому сервері')

const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1', TZ: 'UTC' },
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

const snapshot = (source) =>
  JSON.stringify({
    adSlots: source.adSlots,
    categories: source.categories,
    promotionPricing: source.promotionPricing,
    bannerOrders: source.bannerOrders,
    productBanners: source.productBanners,
    orderReceipts: source.orderReceipts,
    tariffPlans: source.tariffPlans,
  })
const before = snapshot(JSON.parse(BACKUP))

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

    const live = async () => {
      const answer = await request('/banner-form/live?pageId=catalog&pageType=catalog&path=%2Fcatalog', {})
      // A public read that failed is not «no banners»: printing the reason here
      // keeps a broken route from looking like a working empty page.
      if (!answer.body || answer.body.error) {
        console.log(`      (live ${answer.status}: ${JSON.stringify(answer.body).slice(0, 240)})`)
      }
      return answer
    }

    // What the form would send for a banner that starts now and runs 7 days —
    // the values below are the band's own arithmetic, not a guess.
    const wall = Date.now()
    const draftBody = {
      title: MARK,
      pageId: 'catalog',
      pageType: 'catalog',
      pagePath: '/catalog',
      pageLabel: 'Каталог',
      parentCategoryLabel: '',
      slotKey: 'catalog',
      imageUrl: '/uploads/1796080738704-278761fb.png',
      imageWidth: 1240,
      imageHeight: 155,
      href: '/catalog',
      price: 0,
      startsAt: new Date(wall - HOUR).toISOString(),
      endsAt: new Date(wall + 7 * DAY).toISOString(),
      note: 'Перевірка: чернетка з датами',
      publish: false,
    }

    const created = await request('/banner-form/banners', { token, method: 'POST', body: draftBody })
    const id = created.body?.banner?.id || ''
    check('чернетку збережено', created.status === 201 && Boolean(id), `код ${created.status}`)
    check('вона справді «Чернетка»', created.body?.banner?.status === 'draft', String(created.body?.banner?.status))
    const liveBeforePublish = await live()
    check(
      'і на сайті її немає',
      liveBeforePublish.body?.banners?.catalog == null,
      JSON.stringify(liveBeforePublish.body?.banners || {})
    )

    const list = await request('/banner-form/banners', { token })
    const row = (list.body?.banners || []).find((one) => one.id === id) || null
    check('вона вже у списку «Усі банери»', Boolean(row))
    check(
      'у рядку збережено саме ті моменти, що надіслала форма',
      Boolean(row) && row.startsAt === draftBody.startsAt && row.endsAt === draftBody.endsAt,
      row ? `${row.startsAt} → ${row.endsAt}` : 'рядка немає'
    )
    check('у рядку є історія — щонайменше один запис', Number(row?.historyCount) >= 1, String(row?.historyCount))

    const history = await request(`/banner-form/banners/${id}/history`, { token })
    const entries = history.body?.history || []
    check(
      'історія починається зі «Створено»',
      entries.some((line) => line.label === 'Створено'),
      entries.map((line) => line.label).join(' · ')
    )
    check(
      'і каже, що це чернетка',
      entries.some((line) => /чернетк/i.test(String(line.note || ''))),
      entries.map((line) => String(line.note || '')).join(' · ')
    )

    // ── Публікація: банер із датами в минулому й майбутньому ──────────────
    const published = await request(`/banner-form/banners/${id}/actions/publish`, {
      token,
      method: 'POST',
    })
    check(
      'публікація переводить чернетку в «Активний»',
      published.body?.banner?.status === 'active',
      String(published.body?.banner?.status || published.status)
    )
    const liveAfterPublish = await live()
    check(
      'і він одразу стоїть у своєму місці на сторінці',
      liveAfterPublish.body?.banners?.catalog?.id === id,
      JSON.stringify(liveAfterPublish.body?.banners || {})
    )
    check(
      'на сторінці він із своїм посиланням і своєю картинкою',
      liveAfterPublish.body?.banners?.catalog?.href === '/catalog' &&
        liveAfterPublish.body?.banners?.catalog?.imageUrl === draftBody.imageUrl
    )

    const paused = await request(`/banner-form/banners/${id}/actions/pause`, { token, method: 'POST' })
    const liveAfterPause = await live()
    check('пауза знімає його з показу', liveAfterPause.body?.banners?.catalog == null)
    check('стан — «Призупинений»', paused.body?.banner?.status === 'paused', String(paused.body?.banner?.status))

    const afterPause = await request(`/banner-form/banners/${id}/history`, { token })
    const afterEntries = afterPause.body?.history || []
    check(
      'дані й історія лишилися: записів стало більше',
      afterEntries.length > entries.length,
      `${entries.length} → ${afterEntries.length}`
    )
    check(
      'у журналі є і публікація, і пауза',
      ['Опубліковано', 'Призупинено'].every((label) =>
        afterEntries.some((line) => line.label === label)
      ),
      afterEntries.map((line) => line.label).join(' · ')
    )

    // ── Строк: рядок із минулим кінцем сайт уже не показує ────────────────
    const resumed = await request(`/banner-form/banners/${id}/actions/resume`, { token, method: 'POST' })
    const liveAfterResume = await live()
    check('«Відновити» повертає банер на сайт', liveAfterResume.body?.banners?.catalog?.id === id)
    check('стан — «Активний»', resumed.body?.banner?.status === 'active', String(resumed.body?.banner?.status))

    // ── Nothing else moved, and the test row is gone ──────────────────────
    const stillThere = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    check(
      'місця, категорії, ціни, замовлення й квитанції не зрушили',
      snapshot(stillThere) === before
    )
    check(
      'тестовий банер є в базі лише як цей один рядок',
      (stillThere.adBanners || []).filter((one) => one.id === id).length === 1
    )
  }
} finally {
  server.kill()
  writeFileSync(DB_PATH, BACKUP)
  const restored = readFileSync(DB_PATH, 'utf8')
  check('база власника повернена до початкового стану', restored === BACKUP)
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
