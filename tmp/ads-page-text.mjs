import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const ROOT = resolve('.')
const OUT = mkdtempSync(join(tmpdir(), 'ads-page-'))
const from = (p) => join(ROOT, p).replace(/\\/g, '/')
writeFileSync(join(OUT, 'harness.jsx'), `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import AdsSectionPage from '${from('src/features/admin/AdsSectionPage.jsx')}'
export const page = (path) => renderToStaticMarkup(
  React.createElement(MemoryRouter, { initialEntries: [path] },
    React.createElement(Routes, null,
      React.createElement(Route, { path: '/admin/ads', element: React.createElement(AdsSectionPage) }),
      React.createElement(Route, { path: '/admin/ads/:tab', element: React.createElement(AdsSectionPage) }))))
`)
writeFileSync(join(OUT, 'entry.js'), "export * from './harness.jsx'\n")
await build({ entryPoints: [join(OUT, 'entry.js')], outfile: join(OUT, 'bundle.mjs'), bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', external: ['react','react-dom','react-dom/server','react-router-dom'], logLevel: 'silent', absWorkingDir: ROOT, nodePaths: [resolve('node_modules')] })
const { page } = await import(pathToFileURL(join(OUT, 'bundle.mjs')).href)
for (const p of ['/admin/ads', '/admin/ads/payments']) {
  const html = page(p)
  const i = html.indexOf('<nav'); const head = html.slice(0, html.indexOf('</header>') + 9)
  console.log('\n=====', p)
  console.log(head.replace(/<[^>]+>/g, '|').replace(/\|+/g, ' · ').trim())
  const nav = html.match(/<nav aria-label="Вкладки реклами"[\s\S]*?<\/nav>/)
  console.log('TABS:', (nav ? nav[0] : '').replace(/<[^>]+>/g, '|').replace(/\|+/g, ' · ').trim())
  const seg = html.match(/<nav aria-label="Розділи вкладки"[\s\S]*?<\/nav>/)
  console.log('SEGMENTS:', seg ? seg[0].replace(/<[^>]+>/g, '|').replace(/\|+/g, ' · ').trim() : '—')
}
