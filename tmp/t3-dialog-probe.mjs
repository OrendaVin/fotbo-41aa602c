// Render the real history dialog + timeline to make sure the new band composes.
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = process.cwd()
const dir = mkdtempSync(join(tmpdir(), 't3-dialog-'))
const entry = join(dir, 'entry.jsx')
writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Dialog, { BannerTimeline } from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerHistoryDialog.jsx'))}

export const dialog = (props) => renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Dialog, props)))
export const timeline = (steps) => renderToStaticMarkup(React.createElement(BannerTimeline, { steps }))
`
)
const outfile = resolve(ROOT, 'tmp/.t3-dialog-bundle.mjs')
await build({
  entryPoints: [entry],
  bundle: true,
  outfile,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  jsx: 'automatic',
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': '"production"' },
})

const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect does nothing on the server')) return
  realError(...args)
}
const ui = await import(`${pathToFileURL(outfile).href}?t=${Date.now()}`)
const html = ui.dialog({
  banner: {
    id: 'check-dialog-1',
    title: 'Реклама боксів — грудень',
    slotKey: 'catalog',
    slotName: 'Каталог — над товарами',
    pageId: 'category-boxes',
    pagePath: '/catalog?category=boxes',
    startsAt: new Date(Date.now() - 86400_000).toISOString(),
    endsAt: new Date(Date.now() + 5 * 86400_000).toISOString(),
    lifecycle: { next: { action: 'complete', at: new Date(Date.now() + 5 * 86400_000).toISOString() } },
  },
  onClose: () => {},
})
console.log('dialog renders:', html.length > 500)
console.log('has title:', html.includes('Реклама боксів — грудень'))
console.log('timeline hidden while loading:', !html.includes('Хронологія банера'))
console.log('no timeline attribute while loading:', !html.includes('data-timeline'))
console.error = realError
