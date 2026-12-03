// Probe: can the REAL page components be rendered server-side with stubs?
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const db = JSON.parse(readFileSync('db.json', 'utf8'))

const dir = mkdtempSync(join(tmpdir(), 'pages-probe-'))
const entry = join(dir, 'entry.jsx')

writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Providers from ${JSON.stringify(join(ROOT, 'src/app/providers.jsx'))}
import CatalogPage from ${JSON.stringify(join(ROOT, 'src/features/catalog/CatalogPage.jsx'))}
import SellersPage from ${JSON.stringify(join(ROOT, 'src/features/sellers/SellersPage.jsx'))}
import HomePage from ${JSON.stringify(join(ROOT, 'src/features/home/HomePage.jsx'))}

const DATA = ${JSON.stringify({ db })}

globalThis.fetch = async (url) => {
  const clean = String(url).split('?')[0].replace('/api/', '')
  const body = DATA.db[clean] ?? []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

const draw = (Page, path) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [path] },
      React.createElement(Providers, null, React.createElement(Page))
    )
  )

export const out = {
  catalog: draw(CatalogPage, '/catalog'),
  sellers: draw(SellersPage, '/sellers'),
  home: draw(HomePage, '/'),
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

try {
  const { out } = await import(pathToFileURL(bundlePath).href)
  for (const [key, html] of Object.entries(out)) {
    console.log(key, 'length', html.length, '| section count', (html.match(/<section/g) || []).length, '| Реклама', (html.match(/Реклама/g) || []).length)
  }
} catch (error) {
  console.log('FAILED:', error.message)
  console.log((error.stack || '').split('\n').slice(0, 12).join('\n'))
}
