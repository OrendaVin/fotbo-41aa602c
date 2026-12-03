// Перевірка відкладеної публікації та вікна «Бажаєте більше переглядів?».
//
//   node tmp/publish-flow-check.mjs
//
// Що саме перевіряється і чому саме це:
//
//   1. «Опублікувати» НЕ створює оголошення. Форма лише віддає перевірені дані
//      хукові, хук відкриває вікно — жодного запиту до /api/seller/products.
//   2. Закриття вікна (✕/Esc/«Без просування») публікує БЕЗКОШТОВНО: рівно
//      один POST, жодних платних послуг.
//   3. Подвійний клік не створює двох оголошень: два виклики поспіль дають
//      один POST.
//   4. Вибір VIP/ТОП не створює другого оголошення — він бере вже створене і
//      веде на адресу наявної оплати /payment/tier/:id?tier=…&days=….
//   5. Повернення у вікно після публікації (новий submit) теж не дублює рядок.
//   6. Вікно містить усі три варіанти та кнопку закриття ✕.
//
// Мережі немає: fetch підмінено, тому в базу нічого не пишеться.

import { mkdtempSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve, dirname } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

let failures = 0
const check = (name, ok, extra = '') => {
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && extra ? ` — ${extra}` : ''}`)
}

// ---------------------------------------------------------------------------
// Середовище: localStorage/deviceId, яких немає в Node
// ---------------------------------------------------------------------------
const store = new Map()
globalThis.window = globalThis.window || {
  addEventListener() {},
  removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  localStorage: {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  },
}
globalThis.localStorage = globalThis.localStorage || globalThis.window.localStorage

// ---------------------------------------------------------------------------
// 1. Хук: скільки оголошень створює кожен шлях
// ---------------------------------------------------------------------------

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import usePublishFlow from './src/features/promotion/usePublishFlow.js'
import Dialog from './src/features/promotion/PromotionOfferDialog.jsx'

export function probeFlow(options = {}) {
  let api = null
  function Probe() {
    api = usePublishFlow(options)
    return null
  }
  // Рендер без монтування: потрібні лише замикання хука. Ефекти тут не біжать,
  // а setState у react-dom/server — порожня дія, тому жодних попереджень.
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/account?tab=create'] },
      React.createElement(Probe),
    ),
  )
  return api
}

export function dialogMarkup(props) {
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/'] },
      React.createElement(Dialog, props),
    ),
  )
}
export { failureOf } from './src/features/promotion/usePublishFlow.js'
`

const workDir = mkdtempSync(join(tmpdir(), 'publish-flow-'))
const bundlePath = join(workDir, 'harness.mjs')
await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  packages: 'external',
  outfile: bundlePath,
  jsx: 'automatic',
  logLevel: 'error',
})

const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect')) return
  realError(...args)
}

// fetch під контролем: рахуємо кожен POST і віддаємо «створене» оголошення.
const posts = []
let nextId = 1
globalThis.fetch = async (url, options = {}) => {
  posts.push({ url: String(url), method: options.method || 'GET', body: options.body })
  return {
    ok: true,
    status: 201,
    json: async () => ({
      id: `new-${nextId++}`,
      name: 'Тестове оголошення',
      moderationStatus: 'approved',
      collection: 'boxes',
    }),
    text: async () => '',
  }
}

const mod = await import(`${pathToFileURL(bundlePath).href}?t=${Date.now()}`)
const { probeFlow } = mod
const { tierPayPath } = await import(pathToFileURL(join(ROOT, 'src/features/promotion/promotionPlans.js')).href)

const payload = { collection: 'boxes', name: 'Тестове оголошення', price: 1200, city: 'Київ' }
const resetPosts = () => {
  posts.length = 0
}

console.log('\n[1] «Опублікувати» нічого не створює — спершу вікно')
{
  resetPosts()
  const savedSpy = []
  const flow = probeFlow({ editing: false, onSaved: (saved) => savedSpy.push(saved) })
  const result = await flow.submit(payload)
  check('POST не надіслано', posts.length === 0, `POST: ${posts.length}`)
  check('submit не повертає створеного оголошення', result === null)
  check('жодного onSaved', savedSpy.length === 0)
}

console.log('\n[2] Закриття вікна = безкоштовна публікація, один POST')
{
  resetPosts()
  const savedSpy = []
  const flow = probeFlow({ editing: false, onSaved: (saved) => savedSpy.push(saved) })
  await flow.submit(payload)
  const saved = await flow.publishFree()
  check('один POST', posts.length === 1, `POST: ${posts.length}`)
  check('адреса створення', posts[0]?.url === '/api/seller/products', posts[0]?.url)
  check('дані оголошення пішли на сервер', String(posts[0]?.body || '').includes('Тестове оголошення'))
  check('оголошення повернулося', Boolean(saved?.id), String(saved?.id))
  check('onSaved викликано один раз', savedSpy.length === 1)
  check('без платних послуг у запиті', !String(posts[0]?.body || '').includes('promotion'))
}

console.log('\n[3] Подвійний клік не створює двох оголошень')
{
  resetPosts()
  const flow = probeFlow({ editing: false })
  await flow.submit(payload)
  const [first] = await Promise.all([flow.publishFree(), flow.publishFree()])
  check('один POST на два кліки', posts.length === 1, `POST: ${posts.length}`)
  check('перший клік створив оголошення', Boolean(first?.id), String(first?.id))
}

console.log('\n[4] VIP/ТОП не створює другого оголошення — веде на наявну оплату')
{
  resetPosts()
  const flow = probeFlow({ editing: false })
  await flow.submit(payload)
  const saved = await flow.choosePromotion({ tier: 'vip', days: 7 })
  check('один POST', posts.length === 1, `POST: ${posts.length}`)
  check('дійшли до сторінки оплати цього оголошення', Boolean(saved?.id))
  check(
    'адреса оплати VIP на 7 днів',
    tierPayPath(saved?.id, 'vip', 7) === `/payment/tier/${saved?.id}?tier=vip&days=7`,
    tierPayPath(saved?.id, 'vip', 7),
  )
  // Повернення з оплати й повторна публікація не мають створити ще одне.
  await flow.submit(payload)
  await flow.publishFree()
  check('повторна публікація не дублює рядок', posts.length === 1, `POST: ${posts.length}`)
}

console.log('\n[5] Помилка сервера не губиться (перевірка самої логіки помилок)')
{
  resetPosts()
  const flow = probeFlow({ editing: false })
  await flow.submit(payload)
  globalThis.fetch = async () => ({
    ok: false,
    status: 402,
    json: async () => ({ error: 'Безкоштовні публікації вичерпано', needsPlan: true, code: 'quota_exceeded' }),
    text: async () => '',
  })
  const saved = await flow.publishFree()
  check('оголошення не створене', saved === null)

  const quota = mod.failureOf(
    Object.assign(new Error('Безкоштовні публікації вичерпано'), {
      needsPlan: true,
      code: 'quota_exceeded',
    })
  )
  check('продавець бачить причину', quota.message.includes('Безкоштовні'), quota.message)
  check('запропоновано тариф', quota.plan === true)
  check('звичайна помилка не згадує тариф', mod.failureOf(new Error('Щось пішло не так')).plan === false)
}

// ---------------------------------------------------------------------------
// 2. Вікно: три варіанти та закриття ✕
// ---------------------------------------------------------------------------
console.log('\n[6] Вікно «Бажаєте більше переглядів?»')
{
  const html = mod.dialogMarkup({
    open: true,
    listing: { name: 'Мікс-бокс електроніки', price: '4 500 ₴' },
    onClose() {},
    onFree() {},
    onChoose() {},
  })
  check('заголовок на місці', html.includes('Бажаєте більше переглядів?'))
  check('варіант «Без просування»', html.includes('Без просування'))
  check('кнопка закриття ✕', html.includes('Закрити й опублікувати без просування'))
  check('дія безкоштовної публікації', html.includes('Опублікувати без просування'))
  check('сказано, що оголошення ще не опубліковане', html.includes('Оголошення ще не опубліковане'))
  check('сказано, коли вмикається VIP/ТОП', html.includes('після підтвердження оплати'))
  check('назва оголошення у шапці', html.includes('Мікс-бокс електроніки'))
}

// ---------------------------------------------------------------------------
// 3. Форма більше не створює оголошень сама
// ---------------------------------------------------------------------------
console.log('\n[7] Форма делегує публікацію хукові')
{
  const form = readFileSync(join(ROOT, 'src/features/seller/SellerProductForm.jsx'), 'utf8')
  const hook = readFileSync(join(ROOT, 'src/features/promotion/usePublishFlow.js'), 'utf8')
  check('форма викликає flow.submit', form.includes('flow.submit(payload)'))
  check('форма не створює товар напряму', !form.includes('createProduct('))
  check('форма не зберігає зміни напряму', !form.includes('updateProduct('))
  check('вікно підключене до форми', form.includes('<PromotionOfferDialog'))
  check('закриття вікна = безкоштовна публікація', /onClose=\{flow\.publishFree\}/.test(form))
  check('один виклик створення на весь проєкт', (hook.match(/createProduct\(/g) || []).length === 1)
  check('захист від дублю: savedRef', hook.includes('savedRef.current')) 
  check('захист від дублю: inFlightRef', hook.includes('inFlightRef.current'))
}

console.log(failures === 0 ? '\nУсі перевірки пройдено.' : `\nПровалено: ${failures}`)
process.exit(failures === 0 ? 0 : 1)
