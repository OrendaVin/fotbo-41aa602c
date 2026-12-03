/* Task 3 — renders the new pieces for real (server-side), so the markup can be
   read instead of imagined: the VIP block with running VIP, the VIP block with
   nothing running (honest empty state), and the catalog's ТОП legend with and
   without a paid window.

   Read-only: no request, no write.  node tmp/task3-render.mjs               */

import { build } from 'esbuild'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Providers from './src/app/providers.jsx'
import PromotedRow, { PromotedTierRow } from './src/features/home/PromotedRow.jsx'
import TopLegend from './src/features/catalog/TopLegend.jsx'

const render = (node) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(Providers, null, node))
  )

export function vipRow(rows) {
  return render(React.createElement(PromotedTierRow, { tier: 'vip', items: rows }))
}
export function blockWithFeed(feed) {
  return render(React.createElement(PromotedRow, { feed }))
}
export function emptyBlock() {
  return render(React.createElement(PromotedRow, { vip: [] }))
}
export function legend(count) {
  return render(React.createElement(TopLegend, { count }))
}
`

const workDir = mkdtempSync(join(tmpdir(), 'market-task3-'))
const bundlePath = join(workDir, 'harness.mjs')

await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'task3-harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  packages: 'external',
  outfile: bundlePath,
  logLevel: 'silent',
})

const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}

const { vipRow, blockWithFeed, emptyBlock, legend } = await import(pathToFileURL(bundlePath).href)
const { buildHomeFeed } = await import(pathToFileURL(join(ROOT, 'src/lib/homeFeed.js')).href)

const db = JSON.parse(readFileSync(join(ROOT, 'db.json'), 'utf8'))
const feed = JSON.parse(JSON.stringify(buildHomeFeed({ db })))

const show = (name, html) => {
  const text = html
    .replace(/<svg[\s\S]*?<\/svg>/g, '▮')
    .replace(/class="[^"]*"/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  console.log(`\n── ${name} ──\n${text}`)
  if (/undefined|NaN/.test(html)) throw new Error(`${name}: у розмітці протікає undefined/NaN`)
  if (html.length === 0) console.log('(порожньо — блок нічого не малює)')
}

const vipCards = feed.listings.promoted.vip

console.log('VIP у фіді головної:', vipCards.length, '· ТОП у фіді головної:', feed.listings.promoted.top.length)

show('Блок «Рекомендовані» з фідом', blockWithFeed(feed))
show('Блок «Рекомендовані» без VIP', emptyBlock())
show('Смуга VIP однією карткою', vipCards.length ? vipRow(vipCards) : '')
show('Легенда ТОП у каталозі: 2 чинні вікна', legend(2))
show('Легенда ТОП у каталозі: жодного', legend(0))

if (/<article/.test(emptyBlock())) throw new Error('порожній блок намалював картки')
if (legend(0).length > 0) throw new Error('легенда ТОП малюється без жодного вікна')
if (!/VIP/.test(blockWithFeed(feed))) throw new Error('блок VIP не назвав себе')

console.log('\nРозмітка відповідає правилам роздачі.\n')
