// Перевіряє, що маршрути «Тов-баннера» зареєстровані й файли сторінок існують.
import { build } from 'esbuild'
import { readFileSync } from 'fs'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const results = []
const check = (name, ok, extra = '') => {
  results.push(ok)
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}

// 1. The router module bundles: every import resolves, no syntax error.
const dir = mkdtempSync(join(tmpdir(), 'router-check-'))
try {
  await build({
    entryPoints: ['src/app/router.jsx'],
    bundle: true,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    target: 'node18',
    packages: 'external',
    outfile: join(dir, 'router.mjs'),
    logLevel: 'silent',
  })
  check('router.jsx збирається (усі імпорти на місці)', true)
} catch (err) {
  check('router.jsx збирається (усі імпорти на місці)', false, String(err?.message || err))
}

const source = readFileSync('src/app/router.jsx', 'utf8')
const expect = [
  ['/advertising/product-banner/:orderNumber/pay', 'ProductBannerPayPage'],
  ['/advertising/product-banner', 'ProductBannerOrderPage'],
  ['/advertising/order-status', 'BannerOrderStatusPage'],
]
for (const [path, page] of expect) {
  const route = new RegExp(`path="${path.replace(/[/:]/g, (m) => (m === '/' ? '\\/' : ':'))}"[\\s\\S]{0,120}?<${page}`, 'm')
  check(`маршрут ${path} → ${page}`, route.test(source))
}

// 2. No double chrome: the pages must not import Layout themselves.
for (const file of ['src/features/advertising/ProductBannerOrderPage.jsx', 'src/features/advertising/ProductBannerPayPage.jsx', 'src/features/advertising/BannerOrderStatusPage.jsx']) {
  const text = readFileSync(file, 'utf8')
  check(`${file.split('/').pop()} не рендерить <Layout>`, !/from '.*layout\/Layout\.jsx'/.test(text))
  check(`${file.split('/').pop()} не замкнений на акаунти (гість купує)`, !/AccountsGate/.test(text))
}

// 3. Every link the flow prints points at a registered path.
const flowFiles = [
  'src/features/advertising/useBannerQuote.js',
  'src/features/advertising/BannerOrderForm.jsx',
  'src/features/advertising/ProductBannerPayPage.jsx',
  'src/features/advertising/BannerOrderStatusPage.jsx',
  'src/features/advertising/ProductBannerOrderPage.jsx',
  'src/features/account/AccountBannerOrdersPanel.jsx',
]
const paths = new Set()
for (const file of flowFiles) {
  const text = readFileSync(file, 'utf8')
  for (const m of text.matchAll(/['"`](\/[a-z0-9\-/?=&]*)/gi)) {
    const clean = m[1].split('?')[0].replace(/\/$/, '')
    if (clean) paths.add(clean)
  }
}
const known = new Set([
  '/advertising/product-banner',
  '/advertising/order-status',
  '/account',
  '/account/payments',
  '/account/history',
  '/payment',
  '/catalog',
  '/tariffs',
  '/',
])
const unknown = [...paths].filter((p) => !known.has(p) && !/^\/advertising\/product-banner\//.test(p))
check('посилання шляху покупця ведуть на відомі адреси', unknown.length === 0, unknown.join(', '))

const failed = results.filter((ok) => !ok).length
console.log(failed ? `\n${failed} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failed ? 1 : 0)
