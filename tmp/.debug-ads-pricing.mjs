import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import AdsSectionPage from './src/features/admin/AdsSectionPage.jsx'
export const screenAt = (path) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: [path] },
      React.createElement(Routes, null,
        React.createElement(Route, { path: '/admin/ads/:tab', element: React.createElement(AdsSectionPage) }),
        React.createElement(Route, { path: '/admin/ads', element: React.createElement(AdsSectionPage) })))
  )
`
const dir = mkdtempSync(join(tmpdir(), 'dbg-'))
const out = join(dir, 'h.mjs')
await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'h.jsx' },
  bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', target: 'node18',
  packages: 'external', outfile: out, logLevel: 'silent',
})
const mod = await import(pathToFileURL(out).href)
const clean = (m) => String(m).replace(/class="[^"]*"/g, '').replace(/aria-current="page"/g, '')
const a = clean(mod.screenAt('/admin/ads/pricing'))
const b = clean(mod.screenAt('/admin/ads/prices'))
let i = 0
while (i < Math.min(a.length, b.length) && a[i] === b[i]) i += 1
console.log('equal:', a === b, 'lens', a.length, b.length, 'first diff at', i)
console.log('A:', JSON.stringify(a.slice(Math.max(0, i - 80), i + 120)))
console.log('B:', JSON.stringify(b.slice(Math.max(0, i - 80), i + 120)))
