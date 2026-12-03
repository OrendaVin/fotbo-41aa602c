// Renders the first screen to static markup and prints it, so the ad card can be
// read exactly as a visitor's browser receives it. Throw-away harness.
import { mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join, resolve } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const workDir = mkdtempSync(join(tmpdir(), 'hero-ad-'))
const entry = join(workDir, 'entry.jsx')
const out = join(workDir, 'bundle.mjs')

writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Providers from '${ROOT}/src/app/providers.jsx'
import HeroPanel from '${ROOT}/src/features/home/HeroPanel.jsx'
import HERO_DEFAULTS from '${ROOT}/src/features/home/heroDefaults.js'

export function heroHtml(hero) {
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(Providers, null,
      React.createElement(HeroPanel, { hero })))
  )
}
export const DEFAULTS = HERO_DEFAULTS
`
)

await build({
  entryPoints: [entry],
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  packages: 'external',
  outfile: out,
  logLevel: 'silent',
})

const { heroHtml, DEFAULTS } = await import(pathToFileURL(out).href)
const db = JSON.parse(readFileSync(join(ROOT, 'db.json'), 'utf8'))
const hero = db.homeHero?.[0] || DEFAULTS
const html = heroHtml(hero)

// Pretty enough to read: one tag per line.
console.log(
  html
    .replace(/></g, '>\n<')
    .split('\n')
    .filter((line) => line.trim())
    .join('\n')
)
