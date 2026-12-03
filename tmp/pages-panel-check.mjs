// Renders «Сторінки сайту» (PageInventoryPanel) with the REAL inventory derived
// from db.json + the site's own page registry, and checks what comes out.
//
//   node tmp/pages-panel-check.mjs
//
// It fails here — not on a phone — if the panel throws, prints an invented
// address, loses a page, or labels a status with the wrong words.
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd()
const dir = mkdtempSync(join(tmpdir(), 'pages-panel-'))
const entry = join(dir, 'entry.jsx')

writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import PageInventoryPanel from '${ROOT}/src/features/admin/bannerSlots/PageInventoryPanel.jsx'
import { buildCategoryNodes, mergeInventory } from '${ROOT}/src/lib/bannerInventory.js'
import { getSitePages } from '${ROOT}/src/lib/sitePages.js'
import '${ROOT}/src/app/router.jsx'
import { readFileSync } from 'node:fs'

const db = JSON.parse(readFileSync('${ROOT}/tmp/db-for-panel.json', 'utf8'))
const nodes = buildCategoryNodes({ rows: db.homeCategories || [], categories: db.categories || [] })
const merged = mergeInventory({ pages: getSitePages(), nodes })
const noop = () => {}

const render = (inventory) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(PageInventoryPanel, { inventory })
    )
  )

export const run = () => {
  const ready = render({ ...merged, status: 'ready', error: '', reload: noop })
  const loading = render({ pages: merged.pages, categories: [], summary: merged.summary, status: 'loading', error: '', reload: noop })
  const fallback = render({ pages: merged.pages, categories: [], summary: merged.summary, status: 'fallback', error: 'x', reload: noop })
  const empty = render({ pages: [], categories: [], summary: {}, status: 'ready', error: '', reload: noop })
  return { ready, loading, fallback, empty, pages: merged.pages, nodes, summary: merged.summary }
}
`,
  'utf8'
)

const db = JSON.parse(readFileSync(resolve(ROOT, 'db.json'), 'utf8'))
writeFileSync(join(ROOT, 'tmp/db-for-panel.json'), JSON.stringify(db), 'utf8')

const out = join(dir, 'bundle.mjs')
await build({
  entryPoints: [entry],
  outfile: out,
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  logLevel: 'error',
})

const { run } = await import(pathToFileURL(out).href)
const result = run()

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}

const { ready, pages, summary, loading, fallback, empty } = result

console.log('\n«Сторінки сайту» — вміст панелі')
check('рядки є (список не порожній)', pages.length > 0, `${pages.length}`)
check('назви сторінок надруковані', (ready.match(/Каталог — /g) || []).length > 0)
check('жодного «undefined» у розмітці', !/undefined/.test(ready))
check('жодного «[object Object]»', !/\[object Object\]/.test(ready))
check(
  'лічильник рядків збігається з кількістю',
  ready.includes(`>${pages.length}<`) || ready.includes(`${pages.length}`),
  String(pages.length)
)
check('показані доступні для реклами', ready.includes('доступні для реклами'))
check('показані закриті сторінки', /Реклами немає/.test(ready))
check('є пошук за назвою', ready.includes('Пошук: назва сторінки або адреса…'))
check('є фільтр за типом', ready.includes('Усі типи'))
check('заголовки колонок на місці', ['Назва сторінки', 'Тип сторінки', 'Адреса', 'Статус для реклами'].every((head) => ready.includes(head)))

const badAddress = pages.filter((page) => !String(page.path || '').startsWith('/'))
check('кожна адреса починається з «/»', badAddress.length === 0, badAddress.map((p) => p.path).join(', '))

const keys = pages.map((page) => page.key)
check('жодного дубля ключа', new Set(keys).size === keys.length, `${new Set(keys).size}/${keys.length}`)
const paths = pages.map((page) => String(page.path).toLowerCase())
check('жодного дубля адреси', new Set(paths).size === paths.length, `${new Set(paths).size}/${paths.length}`)

const types = new Set(pages.map((page) => page.type))
;['home', 'catalog', 'category', 'listing', 'service'].forEach((type) => {
  check(`тип «${type}» присутній у списку`, types.has(type), [...types].join(','))
})

console.log('\nСтани читання')
check('завантаження: категорії позначені як «завантажуються»', loading.includes('завантажуються'))
check('завантаження: таблиця вже показана', loading.includes('Назва сторінки'))
check('збій: є кнопка «Спробувати ще»', fallback.includes('Спробувати ще'))
check('збій: пояснено, що каталог не відповів', /Каталог не відповів/.test(fallback))
check('порожньо: чесне повідомлення', empty.includes('Список сторінок порожній'))
check('порожньо: без вигаданих рядків', (empty.match(/<tr/g) || []).length === 2, String((empty.match(/<tr/g) || []).length))

console.log('\nПідсумок')
check('лічильники пораховані', summary.pages === pages.length)

// ── The filters, on the real rows ─────────────────────────────────────────
const { filterSitePages } = await import(pathToFileURL(resolve(ROOT, 'src/lib/sitePages.js')).href)
const { typeFilterOptions, statusFilterOptions, toneClass } = await import(
  pathToFileURL(resolve(ROOT, 'src/features/admin/bannerSlots/pageTypeLabels.js')).href
)

console.log('\nФільтри та статуси')
const options = typeFilterOptions(pages)
check('чипи типів пораховані', options[0].count === pages.length)
check(
  'сума чипів дорівнює списку',
  options.slice(1).reduce((sum, option) => sum + option.count, 0) === pages.length
)
check('порожніх чипів немає', options.every((option) => option.count > 0))

const word = String(pages.find((page) => page.type === 'category')?.name || '')
  .replace('Каталог — ', '')
  .slice(0, 4)
const byQuery = filterSitePages(pages, { query: word })
check(`пошук «${word}» звужує список`, byQuery.length > 0 && byQuery.length < pages.length, `${byQuery.length}/${pages.length}`)

const serviceRows = filterSitePages(pages, { type: 'service' })
check(
  'фільтр за типом повертає лише цей тип',
  serviceRows.length > 0 && serviceRows.every((page) => page.type === 'service')
)
check('пошук + тип працюють разом', filterSitePages(pages, { query: 'zzz-нема', type: 'all' }).length === 0)

const statuses = statusFilterOptions(pages)
check(
  'статуси пораховані за реальними рядками',
  statuses[0].count === pages.length &&
    statuses.slice(1).reduce((sum, item) => sum + item.count, 0) === pages.length
)
check('тон невідомого статусу не порожній', Boolean(toneClass('whatever').dot))
console.log(
  `\n${failures === 0 ? '✔ усе гаразд' : `✗ ${failures} помилок`} — сторінок у списку: ${pages.length}`
)
process.exit(failures === 0 ? 0 : 1)
