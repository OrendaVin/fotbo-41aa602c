import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve, dirname } from 'path'
import { pathToFileURL, fileURLToPath } from 'url'
import { build } from 'esbuild'
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)
const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Providers from './src/app/providers.jsx'
import BuyerActions from './src/features/product/BuyerActions.jsx'
export const html = renderToStaticMarkup(
  React.createElement(MemoryRouter, { initialEntries: ['/electronics/samsung'] },
    React.createElement(Providers, null,
      React.createElement(BuyerActions, {
        seller: { id: 's1', name: 'ТехноСвіт', slug: 'tekhnosvit', phone: '+380 67 214 55 08', rating: 4.8 },
        listing: { id: 'l9', name: 'Samsung Galaxy S23' },
      }))),
)
`
const dir = mkdtempSync(join(tmpdir(), 'html-'))
const out = join(dir, 'h.mjs')
await build({ stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'h.jsx' }, bundle: true, format: 'esm', platform: 'node', packages: 'external', outfile: out, jsx: 'automatic', logLevel: 'error' })
globalThis.window = globalThis.window || { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }
console.error = () => {}
const { html } = await import(pathToFileURL(out).href)
console.log(html.replace(/></g, '>\n<'))
