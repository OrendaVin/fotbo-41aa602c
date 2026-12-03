// Probe 2: real pages WITH a live banner in every place, printed with anchors.
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const { AD_SLOT_KEYS } = await import('../src/lib/adSlotRegistry.js')

const banners = AD_SLOT_KEYS.map((key, index) => ({
  id: `probe-${key}`,
  slotKey: key,
  title: `Рекламодавець ${index + 1}`,
  imageUrl: `/uploads/probe-${key}.png`,
  href: `https://example.com/${key}`,
  enabled: true,
}))

const dir = mkdtempSync(join(tmpdir(), 'pages-probe2-'))
const entry = join(dir, 'entry.jsx')

writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import Providers from ${JSON.stringify(join(ROOT, 'src/app/providers.jsx'))}
import HomePage from ${JSON.stringify(join(ROOT, 'src/features/home/HomePage.jsx'))}
import CatalogPage from ${JSON.stringify(join(ROOT, 'src/features/catalog/CatalogPage.jsx'))}
import ProductDetailPage from ${JSON.stringify(join(ROOT, 'src/features/product/ProductDetailPage.jsx'))}
import SellersPage from ${JSON.stringify(join(ROOT, 'src/features/sellers/SellersPage.jsx'))}
import SellerProfilePage from ${JSON.stringify(join(ROOT, 'src/features/sellers/SellerProfilePage.jsx'))}
import JobsPage from ${JSON.stringify(join(ROOT, 'src/features/jobs/JobsPage.jsx'))}
import ArticlesPage from ${JSON.stringify(join(ROOT, 'src/features/articles/ArticlesPage.jsx'))}

const DB = ${JSON.stringify(db)}
const BANNERS = ${JSON.stringify(banners)}
const HOME_BANNERS = Object.fromEntries(BANNERS.map((row) => [row.slotKey, row]))

globalThis.fetch = async (url) => {
  const raw = String(url)
  const clean = raw.split('?')[0].replace(/^\\/api\\//, '')
  let body = []
  if (clean === 'adBanners') body = BANNERS
  else if (clean === 'adSlots') body = DB.adSlots || []
  else if (clean === 'home') body = { banners: HOME_BANNERS, listings: {}, categories: {}, shops: [] }
  else if (clean === 'home/ads') body = { banner: BANNERS[0], banners: HOME_BANNERS }
  else body = DB[clean] ?? []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

const draw = (element, path) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [path] },
      React.createElement(Providers, null, element)
    )
  )

const slug = (DB.boxes && DB.boxes[0] && DB.boxes[0].slug) || 'test'
const shop = (DB.sellers && DB.sellers[0] && (DB.sellers[0].slug || DB.sellers[0].id)) || 'test'

export const out = {
  home: draw(React.createElement(HomePage), '/'),
  catalog: draw(React.createElement(CatalogPage), '/catalog'),
  listing: draw(
    React.createElement(Routes, null, React.createElement(Route, { path: '/box/:slug', element: React.createElement(ProductDetailPage) })),
    '/box/' + slug
  ),
  sellers: draw(React.createElement(SellersPage), '/sellers'),
  shop: draw(
    React.createElement(Routes, null, React.createElement(Route, { path: '/seller/:slug', element: React.createElement(SellerProfilePage) })),
    '/seller/' + shop
  ),
  jobs: draw(React.createElement(JobsPage), '/jobs'),
  articles: draw(React.createElement(ArticlesPage), '/articles'),
}
`
)

const bundlePath = join(dir, 'bundle.mjs')
await build({
  entryPoints: [entry],
  bundle: true,
  outfile: bundlePath,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  logLevel: 'silent',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
})

const { out } = await import(pathToFileURL(bundlePath).href)

for (const [key, html] of Object.entries(out)) {
  const marks = [...html.matchAll(/aria-label="Реклама"/g)].map((m) => m.index)
  const imgs = [...html.matchAll(/probe-[a-z_]+\.png/g)].map((m) => `${m[0]}@${m.index}`)
  console.log(`\n### ${key} — length ${html.length}, sections ${(html.match(/<section/g) || []).length}`)
  console.log('  aria-labels at', marks.join(', ') || 'none')
  console.log('  images', imgs.join(' ') || 'none')
  console.log('  sample:', html.slice(Math.max(0, (marks[0] ?? 0) - 120), (marks[0] ?? 0) + 420))
}
