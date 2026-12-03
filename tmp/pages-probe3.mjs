// Probe 3: real pages WITH preloaded slot banners.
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

const dir = mkdtempSync(join(tmpdir(), 'pages-probe3-'))
const entry = join(dir, 'entry.jsx')

writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import Providers from ${JSON.stringify(join(ROOT, 'src/app/providers.jsx'))}
import CatalogPage from ${JSON.stringify(join(ROOT, 'src/features/catalog/CatalogPage.jsx'))}
import SellersPage from ${JSON.stringify(join(ROOT, 'src/features/sellers/SellersPage.jsx'))}
import JobsPage from ${JSON.stringify(join(ROOT, 'src/features/jobs/JobsPage.jsx'))}
import ArticlesPage from ${JSON.stringify(join(ROOT, 'src/features/articles/ArticlesPage.jsx'))}
import AdSlot from ${JSON.stringify(join(ROOT, 'src/features/home/AdSlot.jsx'))}
import { preloadAdSlotBanners } from ${JSON.stringify(join(ROOT, 'src/hooks/useAdSlotBanners.js'))}

const DB = ${JSON.stringify(db)}
const BANNERS = ${JSON.stringify(banners)}

globalThis.fetch = async (url) => {
  const clean = String(url).split('?')[0].replace(/^\\/api\\//, '')
  let body = []
  if (clean === 'adBanners') body = BANNERS
  else if (clean === 'adSlots') body = DB.adSlots || []
  else body = DB[clean] ?? []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

await preloadAdSlotBanners()

const draw = (element, path) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: [path] }, React.createElement(Providers, null, element))
  )

export const out = {
  catalog: draw(React.createElement(CatalogPage), '/catalog'),
  sellers: draw(React.createElement(SellersPage), '/sellers'),
  jobs: draw(React.createElement(JobsPage), '/jobs'),
  articles: draw(React.createElement(ArticlesPage), '/articles'),
  homeTop: renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(AdSlot, { slotKey: 'home_top', banner: BANNERS[0] }))
  ),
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
  console.log(`\n### ${key} — length ${html.length}, aria ${marks.length}`)
  console.log('  images', imgs.join(' ') || 'none')
  console.log('  first strip:', html.slice((marks[0] ?? 0) - 80, (marks[0] ?? 0) + 900))
}
