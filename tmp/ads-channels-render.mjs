import { build } from 'esbuild'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = resolve('.')
const OUT = mkdtempSync(join(tmpdir(), 'ads-ch-'))
const from = (p) => join(ROOT, p).replace(/\\/g, '/')
writeFileSync(join(OUT, 'harness.jsx'), `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import AdsStatsPanel from '${from('src/features/admin/AdsStatsPanel.jsx')}'
export const render = (data) =>
  renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(AdsStatsPanel, { initialData: data })))
`)
writeFileSync(join(OUT, 'entry.js'), "export * from './harness.jsx'\n")
await build({
  entryPoints: [join(OUT, 'entry.js')], outfile: join(OUT, 'bundle.mjs'),
  bundle: true, format: 'esm', platform: 'node', jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  logLevel: 'silent', absWorkingDir: ROOT, nodePaths: [resolve('node_modules')],
})
const { render } = await import(pathToFileURL(join(OUT, 'bundle.mjs')).href)
const { adStatsPayload } = await import(pathToFileURL(resolve('src/lib/adStats.js')).href)
const db = JSON.parse(readFileSync('db.json', 'utf8'))

for (const period of ['30d', 'today', 'all']) {
  const html = render(adStatsPayload(db, { period }))
  const block = /Що рекламується на сайті[\s\S]{0,1400}?<\/section>/.exec(html)
  const text = (block ? block[0] : '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  console.log(`[${period}]`, html.includes('Що рекламується на сайті') ? 'block ✓' : 'block ✗')
  console.log('   ', text.slice(0, 320))
}

const html = render(adStatsPayload(db, { period: '30d' }))
const i = html.indexOf('Що рекламується на сайті')
const slice = html.slice(i, i + 3000).replace(/<[^>]+>/g, '|').replace(/\|+/g, ' | ')
console.log('\n--- block text ---\n' + slice.slice(0, 700))
