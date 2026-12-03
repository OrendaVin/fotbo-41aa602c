/* Маршрути «Тов-баннера» — перевірка на СПРАВЖНЬОМУ дереві маршрутів.
 *
 *   node tmp/advertising-routes-render.mjs
 *
 * Рендерить цілу програму (src/app/App.jsx → Providers → router.jsx) на кожній
 * з нових адрес і дивиться, яка сторінка справді відкрилася. BrowserRouter у
 * Node не має історії браузера, тому його підміняє MemoryRouter із заданою
 * адресою — сама таблиця маршрутів у router.jsx лишається незмінною, і саме
 * вона перевіряється.
 *
 * Що доводиться:
 *   1. /advertising/product-banner відкриває форму замовлення;
 *   2. /advertising/product-banner/<номер>/pay відкриває сторінку оплати й
 *      читає номер замовлення з адреси;
 *   3. /advertising/order-status відкриває пошук замовлення;
 *   4. жодна з трьох адрес не віддає 404;
 *   5. усі три стоять усередині Layout (шапка й підвал на місці).
 *
 * Нічого не пише: тільки рендер у рядок.
 */

import { build } from 'esbuild'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const REACT_ROUTER = 'react-router-dom-real'

// BrowserRouter → MemoryRouter: та сама бібліотека, лише інша історія.
const SHIM = `
const real = require(${JSON.stringify(REACT_ROUTER)})
module.exports = Object.assign({}, real, {
  BrowserRouter: function BrowserRouter({ children }) {
    return real.MemoryRouter({ initialEntries: [globalThis.__ROUTE__ || '/'], children })
  },
})
`

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import App from './src/app/App.jsx'

export const renderAt = (path) => {
  globalThis.__ROUTE__ = path
  return renderToStaticMarkup(React.createElement(App))
}
`

const dir = mkdtempSync(join(tmpdir(), 'advertising-routes-'))
const bundlePath = join(dir, 'harness.cjs')

await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'harness.jsx' },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  packages: 'external',
  outfile: bundlePath,
  logLevel: 'silent',
  plugins: [
    {
      name: 'memory-browser-router',
      setup(b) {
        b.onResolve({ filter: /^react-router-dom-real$/ }, () => ({ path: 'react-router-dom', external: true }))
        b.onResolve({ filter: /^react-router-dom$/ }, () => ({ path: 'router-shim', namespace: 'shim' }))
        b.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: SHIM, loader: 'js' }))
      },
    },
  ],
})

// React prints «useLayoutEffect does nothing on the server» once per render —
// the pages legitimately use it through their hooks.
const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}

const { renderAt } = await import(pathToFileURL(bundlePath).href)

const results = []
const check = (name, ok, extra = '') => {
  results.push(ok)
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}
const has = (markup, text) => markup.includes(text)

const LAYOUT = [
  ['шапка сайту', 'Перейти до вмісту'],
  ['підвал сайту', '<footer'],
  ['сторінка 404', 'page not found'],
]

const render = (path) => {
  try {
    return renderAt(path)
  } catch (err) {
    return `__ERROR__ ${String(err?.message || err)}`
  }
}

// ── 1. Форма замовлення ────────────────────────────────────────────────────
const form = render('/advertising/product-banner')
check('форма: сторінка відкривається', !form.startsWith('__ERROR__'), form.startsWith('__ERROR__') ? form : '')
check('форма: це «Тов-баннер на сторінках оголошень»', has(form, 'Тов-баннер на сторінках оголошень'))
check('форма: не 404', !has(form, 'Сторінку не знайдено'))
check('форма: у Layout', has(form, 'Перейти до вмісту') && has(form, '<footer'))

// ── 2. Оплата замовлення ───────────────────────────────────────────────────
// Перший кадр цієї сторінки — скелетон: замовлення вона читає вже в браузері,
// а серверний рендер ефектів не виконує. Тому тут перевіряється, ЩО відкрилася
// сама сторінка оплати (скелетон замість 404), а збіг імені параметра в адресі
// й у сторінці — за вихідним текстом обох файлів.
const pay = render('/advertising/product-banner/TBN-100001/pay')
check('оплата: сторінка відкривається', !pay.startsWith('__ERROR__'), pay.startsWith('__ERROR__') ? pay : '')
check('оплата: це сторінка оплати (скeлетон замовлення)', has(pay, 'animate-pulse'))
check('оплата: не 404', !has(pay, 'Сторінку не знайдено'))
check('оплата: у Layout', has(pay, 'Перейти до вмісту') && has(pay, '<footer'))

const routerSource = readFileSync(join(ROOT, 'src/app/router.jsx'), 'utf8')
const paySource = readFileSync(join(ROOT, 'src/features/advertising/ProductBannerPayPage.jsx'), 'utf8')
check(
  'оплата: номер замовлення читається з адреси (:orderNumber → useParams)',
  routerSource.includes('path="/advertising/product-banner/:orderNumber/pay"') &&
    /const\s*\{\s*orderNumber\s*=\s*''\s*\}\s*=\s*useParams\(\)/.test(paySource)
)

// ── 3. Пошук замовлення без акаунта ────────────────────────────────────────
const status = render('/advertising/order-status')
check('пошук: сторінка відкривається', !status.startsWith('__ERROR__'), status.startsWith('__ERROR__') ? status : '')
check('пошук: це «Стан замовлення банера»', has(status, 'Стан замовлення банера'))
check('пошук: не 404', !has(status, 'Сторінку не знайдено'))
check('пошук: у Layout', has(status, 'Перейти до вмісту') && has(status, '<footer'))

// ── 4. Приватні вкладки кабінету не задіті ─────────────────────────────────
const cabinet = render('/account?tab=bannerOrders')
check('кабінет: вкладка «Тов-баннер» існує', !has(cabinet, 'Сторінку не знайдено'))

const failed = results.filter((ok) => !ok).length
console.log(failed ? `\n${failed} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failed ? 1 : 0)
