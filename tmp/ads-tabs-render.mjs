import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = resolve('.')
const OUT = mkdtempSync(join(tmpdir(), 'ads-tabs-'))
const HARNESS = join(OUT, 'harness.jsx')
const from = (p) => join(ROOT, p).replace(/\\/g, '/')
writeFileSync(HARNESS, `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import AdsSectionPage from '${from('src/features/admin/AdsSectionPage.jsx')}'
import * as nav from '${from('src/features/admin/adsNav.js')}'

export const page = (path) => {
  try {
    const html = renderToStaticMarkup(
      React.createElement(MemoryRouter, { initialEntries: [path] },
        React.createElement(Routes, null,
          React.createElement(Route, { path: '/admin/ads', element: React.createElement(AdsSectionPage) }),
          React.createElement(Route, { path: '/admin/ads/:tab', element: React.createElement(AdsSectionPage) }),
        ),
      ),
    )
    return html
  } catch (err) { return 'THROW: ' + (err && err.message ? err.message : String(err)) }
}
export { nav }
`)
writeFileSync(join(OUT, 'entry.js'), "export * from './harness.jsx'\n")
await build({
  entryPoints: [join(OUT, 'entry.js')],
  outfile: join(OUT, 'bundle.mjs'),
  bundle: true, format: 'esm', platform: 'node', jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  logLevel: 'silent', absWorkingDir: ROOT, nodePaths: [resolve('node_modules')],
})
const ui = await import(pathToFileURL(join(OUT, 'bundle.mjs')).href)

const paths = ['/admin/ads', '/admin/ads/stats', '/admin/ads/prices', '/admin/ads/promotions', '/admin/ads/orders', '/admin/ads/payments', '/admin/ads/banner', '/admin/ads/overview', '/admin/ads/top-banner', '/admin/ads/pricing', '/admin/ads/vip']
for (const p of paths) {
  const html = ui.page(p)
  const tabs = ['Статистика', 'Ціни', 'Знижки', 'Замовлення та оплати'].filter((t) => html.includes(t))
  console.log(p.padEnd(26), html.startsWith('THROW') ? html : `ok ${html.length}b · tabs ${tabs.length}/4 · first h2 «${(html.match(/<h2[^>]*>([^<]*)/) || [])[1] || '—'}»`)
}
console.log('\npaths:', ['stats','prices','promotions','orders','payments','banner','top-banner','overview','pricing','promotion','banners','vip'].map((id) => `${id}→${ui.nav.adsPath(id)}`).join('  '))
console.log('titles:', ['/admin/ads','/admin/ads/prices','/admin/ads/payments','/admin/catalog'].map((p) => `${p}→${ui.nav.adsScreenTitle(p)}`).join('  '))
