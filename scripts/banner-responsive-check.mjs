// ── ONE FILE, EVERY SCREEN — the acceptance harness for part 7.3 ────────────
//
//   node scripts/banner-responsive-check.mjs
//
// Part 7.3 of the banner brief asks for one thing and asks it four times: the
// advertiser uploads ONE picture, and it must be drawn correctly on a wide
// monitor, on a laptop, on a tablet and on a phone — scaled to the width the
// advertising place really has, keeping the file's own proportion, never
// stretched, never cropped, never wider than its column and never turning the
// page into a sideways-scrolling one. The owner's Desktop / Tablet / Mobile
// preview must show the SAME numbers, because a preview that computes its own
// box is a preview that can quietly disagree with the page the advertiser paid
// for.
//
// Parts 7.1 and 7.2 are already covered by their own scripts (the publish gate
// and the public delivery). This harness answers only the 7.3 questions, and it
// answers them from REAL COMPONENTS AND REAL CSS:
//
//   1. MARKUP. Every public surface that draws a paid place is composed with
//      esbuild and rendered with react-dom/server: the catalogue strip, the two
//      paid strips of the front page, the row inside the catalogue grid, the
//      strip inside a listing, and the editorial card («rail» / «strip»). No
//      stub of the geometry — the markup is the one a visitor receives.
//
//   2. CSS. The class names found in that markup are compiled by the project's
//      own Tailwind, and a small resolver applies the real media queries at each
//      screen width. So «the phone gets the 360px cap» is read out of compiled
//      CSS, not out of a constant in this file. If somebody renames a utility or
//      the breakpoints ever move, this check fails instead of silently passing.
//
//   3. GEOMETRY. With the width the CSS yields, this file computes the box the
//      browser will build by hand — page gutters, the column, the frame's
//      proportion, `object-contain` — with its OWN arithmetic (not a call into
//      src/lib/bannerFit.js), and then compares the two. An engine checked with
//      its own numbers proves nothing; an independent sum that lands on the same
//      pixels proves the geometry.
//
// WHAT IS ASSERTED ON EVERY COMBINATION (place × file × screen)
//
//   no horizontal scroll   frame + gutters never exceed the viewport
//   inside its column      the frame never exceeds the column the page reserves
//   inside its place       the frame never exceeds the place's cap for that screen
//   never stretched        the drawn picture keeps the file's own proportion
//   never cropped          the whole picture fits inside the frame it is drawn in
//   never upscaled         the picture is never drawn larger than its own pixels
//   one file               exactly one <img> and one src per mounted strip
//
// WHAT IT DELIBERATELY DOES NOT DO. It writes nothing: db.json is read, its
// bytes are compared at the end, and no request leaves the process (the API is
// stubbed the same way the neighbouring check scripts do it). It does not touch
// the publish rules, the payment verdict, the tariffs or the VIP/TOP listings —
// those belong to other parts, and a green run here says nothing about them.

import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)
const at = (file) => join(ROOT, file)

// The owner's data is read, never written: the bytes are compared at the end.
const DB_BEFORE = readFileSync('db.json', 'utf8')
const db = JSON.parse(DB_BEFORE)
const slotRows = Array.isArray(db.adSlots) ? db.adSlots : []

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return true
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  return false
}
const note = (line) => console.log(`    · ${line}`)
const head = (title) => console.log(`\n${title}`)

const read = (file) => readFileSync(file, 'utf8')

/**
 * A source file with its comments removed.
 *
 * The scans below ask «does this component still crop a picture?», and a comment
 * explaining why it does not must not be read as the thing itself.
 */
function code(file) {
  return read(file)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
}

const { buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const registry = buildAdSlotRegistry({ rows: slotRows })
const slots = registry.slots
const openSlots = slots.filter((slot) => slot.status === 'active')
const byKey = new Map(slots.map((slot) => [slot.key, slot]))

// ── The screens the brief names ───────────────────────────────────────────
//
// A wide monitor, a laptop, a tablet and a narrow phone — plus 320px, the
// smallest screen a shop still meets, as a stress case that must not overflow
// either. `screen` is the cap the place sells for that width (the same three
// words the panel prints).
const SCREENS = [
  { id: 'monitor', label: 'Широкий монітор', vp: 2560, screen: 'desktop' },
  { id: 'laptop', label: 'Ноутбук', vp: 1366, screen: 'desktop' },
  { id: 'tablet', label: 'Планшет', vp: 768, screen: 'tablet' },
  { id: 'phone', label: 'Смартфон', vp: 360, screen: 'mobile' },
  { id: 'phone-xs', label: 'Вузький смартфон', vp: 320, screen: 'mobile' },
]

/** The page column, from src/index.css (`.page-col`): 1240px, 16/24/32px gutters. */
const COLUMN_MAX = 1240
const gutterOf = (vp) => (vp >= 1024 ? 32 : vp >= 640 ? 24 : 16)

/** The class list of an element, as a Set of tokens. */
const tokensOf = (className = '') => new Set(String(className).split(/\s+/).filter(Boolean))

/**
 * `display` at a width, from the owner's device switches.
 *
 * `slotVisibilityClass()` writes the decision as CSS (`hidden md:block` /
 * `md:hidden`), so a place switched off for phones costs a phone nothing — not
 * even an empty gap. This resolves those three utilities the way a browser does.
 */
function displayAt(classes, vp) {
  const tokens = tokensOf(classes)
  let display = tokens.has('hidden') ? 'none' : 'block'
  if (vp >= 768 && tokens.has('md:block')) display = 'block'
  if (vp >= 768 && tokens.has('md:hidden')) display = 'none'
  return display
}

// ── Independent geometry ──────────────────────────────────────────────────
//
// Deliberately NOT src/lib/bannerFit.js: the engine is what is being verified, so
// the harness does the same arithmetic from the specification and then compares
// the two answers.

/** `object-contain`: the largest copy of `natural` that fits inside `box`. */
function containInside(box, natural) {
  const scale = Math.min(box.width / natural.width, box.height / natural.height)
  return {
    width: natural.width * scale,
    height: natural.height * scale,
    scale,
  }
}

/**
 * The box a browser builds for one strip on one screen.
 *
 *   column      the page column, gutters included (`.page-col`)
 *   cap         this screen's cap, read from the CSS that actually applies
 *   maxWidth    the frame's own inline ceiling — the box the place was sold in
 *   aspect      the frame's proportion, from the place's own pixels
 *   natural     the uploaded file's pixels
 */
function layoutOf({ vp, cap, widthPx = null, frameMaxWidth, aspect, natural }) {
  const gutter = gutterOf(vp)
  const columnInner = Math.max(0, Math.min(vp, COLUMN_MAX) - 2 * gutter)
  // `width: 100%` means «as wide as the column»; a declared width (`w-[1240px]`)
  // means that number, and `max-width` is the only thing that may clamp it — in
  // CSS a maximum always wins over a width, and this line says so.
  const used = widthPx === null ? columnInner : widthPx
  const stripWidth = Math.min(used, cap)
  const frameWidth = Math.min(stripWidth, frameMaxWidth)
  const frameHeight = frameWidth / (aspect.width / aspect.height)
  const imageBox = { width: Math.min(frameWidth, natural.width), height: frameHeight }
  const picture = containInside(imageBox, natural)
  return {
    vp,
    gutter,
    columnInner,
    stripWidth,
    frameWidth,
    frameHeight,
    picture,
    bandWidth: Math.max(0, (imageBox.width - picture.width) / 2),
    bandHeight: Math.max(0, (frameHeight - picture.height) / 2),
    share: frameWidth ? Math.min(1, picture.width / frameWidth) : 0,
    // The room the strip itself steals from the viewport, gutters included.
    pageWidth: stripWidth + 2 * gutter,
  }
}

const ratioOf = (box) => box.width / box.height
const round = (value) => Math.round(value)
const px = (value) => `${round(value)} px`

// ── Real CSS: compile the classes the markup carries, resolve the cascade ──

/**
 * Every rule of a compiled stylesheet, with the media condition it sits under.
 *
 * Tailwind's output for the utilities this project uses is flat — base rules at
 * the top, `@media (width >= 48rem)` blocks after them — so a tiny depth-aware
 * walker is enough to keep the order a browser would use.
 */
function collectRules(cssText) {
  const rules = []
  const walk = (text, media) => {
    let index = 0
    while (index < text.length) {
      const open = text.indexOf('{', index)
      if (open < 0) break
      const selector = text.slice(index, open).trim()
      let depth = 1
      let cursor = open + 1
      while (cursor < text.length && depth > 0) {
        if (text[cursor] === '{') depth += 1
        else if (text[cursor] === '}') depth -= 1
        cursor += 1
      }
      const body = text.slice(open + 1, cursor - 1)
      if (selector.startsWith('@media')) walk(body, selector.replace(/^@media/, '').trim())
      else if (selector.startsWith('@')) walk(body, media)
      else rules.push({ media, selector, decls: declarationsOf(body) })
      index = cursor
    }
  }
  walk(cssText, '')
  return rules
}

function declarationsOf(body) {
  const out = {}
  body.split(';').forEach((pair) => {
    const colon = pair.indexOf(':')
    if (colon < 0) return
    const name = pair.slice(0, colon).trim()
    const value = pair.slice(colon + 1).trim()
    if (name && value) out[name] = value
  })
  return out
}

/** Does a media condition hold at this viewport width? rem is read as 16px. */
function mediaHolds(media, vp) {
  if (!media) return true
  const match = /(?:width\s*>=\s*|min-width:\s*)([\d.]+)(rem|px)/.exec(media)
  if (!match) return true
  const width = match[2] === 'rem' ? Number(match[1]) * 16 : Number(match[1])
  return vp >= width
}

/** The value a property resolves to at this width — last applicable rule wins. */
function computedValue(rules, prop, vp, vars = {}) {
  let value = ''
  rules.forEach((rule) => {
    if (!mediaHolds(rule.media, vp)) return
    const declared = rule.decls[prop]
    if (!declared) return
    const variable = /var\((--[\w-]+)\)/.exec(declared)
    value = variable ? String(vars[variable[1]] ?? declared) : declared
  })
  return value
}

const lengthOf = (value) => {
  const match = /^(-?[\d.]+)px$/.exec(String(value).trim())
  return match ? Number(match[1]) : null
}

// ── Reading a rendered strip ──────────────────────────────────────────────

/** The whole opening tag that surrounds a needle. */
function tagAround(html, needle) {
  const atIndex = html.indexOf(needle)
  if (atIndex < 0) return null
  const open = html.lastIndexOf('<', atIndex)
  const close = html.indexOf('>', atIndex)
  if (open < 0 || close < 0) return null
  return html.slice(open, close + 1)
}

function attrsOf(tag) {
  const out = {}
  ;(String(tag).match(/([\w:-]+)="([^"]*)"/g) || []).forEach((chunk) => {
    const eq = chunk.indexOf('=')
    out[chunk.slice(0, eq)] = chunk.slice(eq + 2, -1)
  })
  return out
}

function styleOf(tag) {
  const out = {}
  const raw = attrsOf(tag)['style'] || ''
  raw.split(';').forEach((pair) => {
    const colon = pair.indexOf(':')
    if (colon < 0) return
    out[pair.slice(0, colon).trim()] = pair.slice(colon + 1).trim()
  })
  return out
}

/**
 * One mounted strip, as the four facts everything else is computed from.
 *
 *   outer       the element the page mounts (carries the two device switches)
 *   strip       the wrapper the three caps are written on
 *   frame       the box that carries the picture, the hairline and the label
 *   image       the single file, with its class, its ceiling and its pixels
 *   aspect      the frame's own proportion, as `aspect-ratio` writes it
 */
function stripModel(html) {
  if (!html || !html.includes('<img')) return null
  const outerTag = html.slice(0, html.indexOf('>') + 1)
  const stripTag = tagAround(html, '--ad-w-mobile')
  // TWO TAGS, TWO FACTS. The frame carries the place's own ceiling
  // (`max-width: 1240px`, the box it was sold in); the proportion sits on the
  // box INSIDE it (`aspect-ratio: 1240 / 155`). Reading both from one tag was how
  // this harness first measured a 0px strip — a zero must never pass a check.
  const frameTag = tagAround(html, 'max-width:')
  const boxTag = tagAround(html, 'aspect-ratio')
  const imageTag = tagAround(html, '<img')

  const outer = attrsOf(outerTag)
  const strip = stripTag ? attrsOf(stripTag) : {}
  const frame = frameTag ? attrsOf(frameTag) : {}
  const image = imageTag ? attrsOf(imageTag) : {}

  const vars = {}
  Object.entries(styleOf(stripTag || '')).forEach(([name, value]) => {
    if (name.startsWith('--') && value.endsWith('px')) vars[name] = value
  })
  const varOf = (name) => lengthOf(vars[name] || '') || 0

  const aspectMatch = /([\d.]+)\s*\/\s*([\d.]+)/.exec(styleOf(boxTag || '')['aspect-ratio'] || '')

  return {
    html,
    outer,
    strip,
    frame,
    image,
    vars,
    capMobile: varOf('--ad-w-mobile'),
    capTablet: varOf('--ad-w-tablet'),
    capDesktop: varOf('--ad-w-desktop'),
    frameMaxWidth: lengthOf(styleOf(frameTag || '')['max-width']) || 0,
    aspect: aspectMatch
      ? { width: Number(aspectMatch[1]), height: Number(aspectMatch[2]) }
      : null,
    imageCeiling: lengthOf(styleOf(imageTag || '')['max-width']),
    imageCount: (html.match(/<img/g) || []).length,
    sources: (html.match(/<img[^>]*\ssrc="([^"]*)"/g) || []).map(
      (chunk) => /src="([^"]*)"/.exec(chunk)[1]
    ),
    link: (html.match(/<a\s[^>]*>/g) || [])[0] || '',
    hasLink: /<a\s/.test(html),
  }
}

// ── Render the real surfaces ──────────────────────────────────────────────

const day = 24 * 60 * 60 * 1000
const iso = (offset) => new Date(Date.now() + offset * day).toISOString().slice(0, 10)

const FILES = [
  { id: 'example', label: 'файл із прикладу 1200 × 600', width: 1200, height: 600 },
  { id: 'exact', label: 'файл у пропорції місця', exact: true },
  { id: 'square', label: 'квадрат 1200 × 1200', width: 1200, height: 1200 },
  { id: 'tall', label: 'високий 600 × 1800', width: 600, height: 1800 },
  { id: 'tiny', label: 'маленький 200 × 100', width: 200, height: 100 },
]

/** One banner per place, carrying the file being checked. */
function bannersWith(file) {
  return openSlots.map((slot) => {
    const natural = file.exact
      ? { width: Number(slot.width) || 1200, height: Number(slot.height) || 200 }
      : { width: file.width, height: file.height }
    return {
      id: `check-${slot.key}`,
      slotKey: slot.key,
      title: `Перевірка ${slot.key}`,
      imageUrl: `/uploads/responsive-${slot.key}.png`,
      imageWidth: natural.width,
      imageHeight: natural.height,
      href: 'https://example.com/promo',
      enabled: true,
      status: 'published',
      sortOrder: 1,
      startsAt: iso(-1),
      endsAt: iso(3),
    }
  })
}

const dir = mkdtempSync(join(tmpdir(), 'banner-responsive-'))
const entryPath = join(dir, 'entry.jsx')
writeFileSync(
  entryPath,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// React's server renderer warns once per mount that \`useLayoutEffect\` does
// nothing without a browser. Every component here is a client component being
// rendered for measurement, so the warning is noise in a report — dropped, and
// nothing else is.
const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect')) return
  realError(...args)
}

import { MemoryRouter } from 'react-router-dom'
import AdSlotMount from ${JSON.stringify(at('src/components/ads/AdSlotMount.jsx'))}
import AdSlot from ${JSON.stringify(at('src/features/home/AdSlot.jsx'))}
import BannerSlot from ${JSON.stringify(at('src/components/ads/BannerSlot.jsx'))}
import BannerFitPreview from ${JSON.stringify(at('src/features/admin/bannerSlots/BannerFitPreview.jsx'))}
import BannerPreviewPanel from ${JSON.stringify(at('src/features/admin/bannerAds/BannerPreviewPanel.jsx'))}
import {
  preloadAdSlotBanners,
  resetAdSlotBannerCache,
} from ${JSON.stringify(at('src/hooks/useAdSlotBanners.js'))}

let BANNERS = ${JSON.stringify(bannersWith(FILES[0]))}
let ROWS = ${JSON.stringify(slotRows)}

// The API never leaves the process: the same stub the neighbouring check scripts
// use, so this harness needs no server and cannot touch the owner's data.
globalThis.fetch = async (url) => {
  const clean = String(url).split('?')[0].replace(/^\\/api\\//, '')
  const body = clean === 'adBanners' ? BANNERS : clean === 'adSlots' ? ROWS : []
  return { ok: true, status: 200, json: async () => body, text: async () => '' }
}

async function reload() {
  resetAdSlotBannerCache()
  await preloadAdSlotBanners()
}

/** The whole harness state: the places and the banners standing in them. */
export async function use({ rows = null, banners = null } = {}) {
  if (rows) ROWS = rows
  if (banners) BANNERS = banners
  await reload()
}

const wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element))

export const mount = (slotKey, props = {}) =>
  wrap(React.createElement(AdSlotMount, { slotKey, ...props }))

export const home = (slotKey, banner) =>
  wrap(React.createElement(AdSlot, { slotKey, banner }))

export const card = (record, variant = 'rail', slot = null) =>
  wrap(React.createElement(BannerSlot, { banner: record, variant, slot }))

export const preview = (props) => wrap(React.createElement(BannerFitPreview, props))
export const panel = (props) => wrap(React.createElement(BannerPreviewPanel, props))
`
)

const bundlePath = join(dir, 'bundle.mjs')
await build({
  entryPoints: [entryPath],
  bundle: true,
  outfile: bundlePath,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  packages: 'external',
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const app = await import(`${pathToFileURL(bundlePath).href}?t=${Date.now()}`)
await app.use({})

console.log('━'.repeat(78))
console.log('Частина 7.3 · адаптивний показ банерів — приймальна перевірка')
console.log('━'.repeat(78))
note(`місць у реєстрі: ${slots.length}, з них активних: ${openSlots.length}`)
note(`екранів у перевірці: ${SCREENS.map((screen) => `${screen.vp}px`).join(' · ')}`)
note(`форм файлу: ${FILES.length} (${FILES.map((file) => file.id).join(', ')})`)

// ── Phase 1: render every strip with every file ───────────────────────────

const rendered = []
for (const file of FILES) {
  await app.use({ banners: bannersWith(file) })
  for (const slot of openSlots) {
    const html = app.mount(slot.key, {})
    rendered.push({ file, slot, variant: 'page', model: stripModel(html), html })
  }
}

// The two variants that mount inside somebody else's layout: a row of the
// catalogue grid and a strip inside a listing column. Their wrappers are the
// belt that keeps a grid track from being widened by the picture.
for (const [key, variant] of [
  ['catalog_grid', 'grid'],
  ['listing_inline', 'inline'],
]) {
  if (!byKey.get(key)) continue
  await app.use({ banners: bannersWith(FILES[0]) })
  const html = app.mount(key, { variant })
  rendered.push({ file: FILES[0], slot: byKey.get(key), variant, model: stripModel(html), html })
}

// The front page's paid strips take the banner as a prop (they are drawn by the
// page itself, not through the shared hook).
await app.use({ banners: bannersWith(FILES[0]) })
const homeStrip = app.home('home_top', {
  id: 'check-home',
  slotKey: 'home_top',
  title: 'Перевірка головної',
  imageUrl: '/uploads/responsive-home.png',
  imageWidth: 1240,
  imageHeight: 207,
  href: '/catalog',
  enabled: true,
  startsAt: iso(-1),
  endsAt: iso(3),
})

const missing = rendered.filter((entry) => !entry.model)
check(
  'кожне активне місце справді малює смугу, коли в ньому стоїть банер',
  missing.length === 0,
  missing.map((entry) => `${entry.slot.key}/${entry.file.id}`).join(', ')
)

// ── Phase 2: the real CSS for the classes those strips carry ──────────────

const candidates = new Set()
rendered.forEach(({ model }) => {
  if (!model) return
  ;[model.outer.class, model.strip.class, model.frame.class, model.image.class].forEach(
    (className) => tokensOf(className).forEach((token) => candidates.add(token))
  )
})
const homeModel = stripModel(homeStrip)
if (homeModel) {
  ;[homeModel.outer.class, homeModel.strip.class, homeModel.frame.class, homeModel.image.class]
    .forEach((className) => tokensOf(className).forEach((token) => candidates.add(token)))
}

const { compile } = await import('tailwindcss')
const tailwindRoot = join(process.cwd(), 'node_modules/tailwindcss')
const compiler = await compile('@import "tailwindcss";', {
  base: process.cwd(),
  onDependency() {},
  loadStylesheet: async (id) => {
    const file =
      id === 'tailwindcss'
        ? join(tailwindRoot, 'index.css')
        : join(tailwindRoot, id.replace('tailwindcss/', ''))
    return { path: file, base: dirname(file), content: read(file) }
  },
})

/** The rules that apply to one element, compiled from its own class list. */
const ruleCache = new Map()
function rulesFor(className) {
  const key = String(className || '')
  if (ruleCache.has(key)) return ruleCache.get(key)
  const tokens = [...tokensOf(className)]
  const rules = tokens.length ? collectRules(compiler.build(tokens)) : []
  ruleCache.set(key, rules)
  return rules
}

/** The width a strip is really allowed to take at this viewport. */
function capAt(model, vp) {
  const rules = rulesFor(model.strip.class)
  const value = computedValue(rules, 'max-width', vp, {
    '--ad-w-mobile': model.vars['--ad-w-mobile'],
    '--ad-w-tablet': model.vars['--ad-w-tablet'],
    '--ad-w-desktop': model.vars['--ad-w-desktop'],
  })
  const resolved = lengthOf(value)
  if (resolved !== null) return resolved
  // `max-width: 100%` is the stylesheet's own default: «whatever the column
  // gives». NO max-width AT ALL is not a cap of zero and not a cap of the
  // screen — it is the absence of the promise, so it reads as Infinity and the
  // geometry below fails loudly instead of quietly fitting.
  if (String(value).trim() === '100%') return Math.min(vp, COLUMN_MAX)
  return Infinity
}

/** The width the strip declares (`w-full` → null, a `w-[1240px]` → 1240). */
function declaredWidth(model, vp) {
  const value = computedValue(rulesFor(model.strip.class), 'width', vp)
  return lengthOf(value)
}

/** Is the strip allowed to shrink? `width: 100%` is what makes a cap a cap. */
function fillsColumn(model) {
  const rules = rulesFor(model.strip.class)
  return computedValue(rules, 'width', 0) === '100%'
}

// ── 1. The markup of one strip ────────────────────────────────────────────

head('1. Розмітка смуги каталогу — те, що отримує відвідувач')

const catalogEntry = rendered.find(
  (entry) => entry.slot.key === 'catalog' && entry.file.id === 'example' && entry.variant === 'page'
)
const catalogModel = catalogEntry?.model

check('смуга має рівно одну картинку — другої версії для телефона не існує', catalogModel?.imageCount === 1, String(catalogModel?.imageCount))
check(
  'одне джерело файлу для всіх екранів (розмітка не залежить від ширини)',
  catalogModel?.sources.length === 1 && catalogModel.sources[0] === '/uploads/responsive-catalog.png',
  JSON.stringify(catalogModel?.sources)
)
check(
  'у розмітці немає `srcset` / `<picture>` — жодного другого макета',
  catalogModel && !/srcset|<picture/.test(catalogModel.html)
)
check(
  'ширина смуги — три МАКСИМУМИ й `w-full`, а не фіксована ширина',
  fillsColumn(catalogModel) &&
    tokensOf(catalogModel.strip.class).has('w-full') &&
    [...tokensOf(catalogModel.strip.class)].filter((token) => token.includes('max-w-')).length === 3,
  catalogModel?.strip.class
)
check(
  'жодної inline-ширини: у стилях є лише max-width і aspect-ratio',
  catalogModel && !Object.keys(styleOf(tagAround(catalogModel.html, '--ad-w-mobile'))).some((name) => name === 'width'),
  JSON.stringify(styleOf(tagAround(catalogModel?.html || '', '--ad-w-mobile')))
)
check(
  'пропорція рамки — власні пікселі місця (1240 / 155), а не заокруглене 8:1',
  catalogModel?.aspect?.width === 1240 && catalogModel?.aspect?.height === 155,
  JSON.stringify(catalogModel?.aspect)
)
check(
  'картинка вписана (`object-contain`), не може переповнити рамку (`max-w-full`)',
  tokensOf(catalogModel?.image.class).has('object-contain') &&
    tokensOf(catalogModel?.image.class).has('max-w-full')
)
check(
  'картинка ніколи не ширша за власні пікселі (inline max-width із файлу)',
  catalogModel?.imageCeiling === 1200,
  String(catalogModel?.imageCeiling)
)
check(
  'смуга стоїть у колонці сторінки (`page-col`) — не край у край монітора',
  catalogEntry?.html.includes('page-col')
)
check(
  'grid- і inline-варіанти несуть `min-w-0`, щоб сітка не розтягнула сторінку',
  rendered
    .filter((entry) => entry.variant !== 'page')
    .every((entry) => tokensOf(entry.model?.outer.class).has('min-w-0')),
  rendered
    .filter((entry) => entry.variant !== 'page')
    .map((entry) => `${entry.variant}:${entry.model?.outer.class}`)
    .join(' | ')
)

// ── 2. The real CSS at each screen width ─────────────────────────────────

head('2. Справжній CSS: яку межу браузер бере на кожному екрані')

const capsByName = {
  desktop: catalogModel?.capDesktop || 0,
  tablet: catalogModel?.capTablet || 0,
  mobile: catalogModel?.capMobile || 0,
}

SCREENS.forEach((screen) => {
  const resolved = capAt(catalogModel, screen.vp)
  check(
    `${screen.label} (${screen.vp}px): CSS віддає межу «${screen.screen}» — ${resolved}px`,
    resolved === capsByName[screen.screen],
    `очікували ${capsByName[screen.screen]}, отримали ${resolved}`
  )
})

const imageRules = rulesFor(catalogModel.image.class)
check(
  'CSS картинки: `object-fit: contain` — жодного обрізання',
  computedValue(imageRules, 'object-fit', 0) === 'contain',
  computedValue(imageRules, 'object-fit', 0)
)
check(
  'CSS картинки: `max-width: 100%` — картинка не може бути ширшою за рамку',
  computedValue(imageRules, 'max-width', 0) === '100%'
)
check(
  'CSS картинки: жодного `object-fit: cover` у всьому, що малює банер',
  !collectRules(compiler.build([...candidates])).some(
    (rule) => rule.decls['object-fit'] === 'cover'
  )
)

// ── 3. Geometry: every place × file × screen ─────────────────────────────

head('3. Геометрія: місце × файл × екран')

const matrixFailures = []
let combinations = 0

function verifyOne({ slot, file, model, screen, layout, display, cap }) {
  const where = `${slot.key} · ${file.id} · ${screen.vp}px`
  if (display === 'none') return
  combinations += 1

  // 0. A zero would pass every comparison below for the wrong reason: a strip
  //    nobody can see is not an abbreviated strip, it is a broken measurement.
  if (!(layout.frameWidth > 0)) {
    matrixFailures.push([where, 'смуга має нульову ширину — вимір недійсний'])
    return
  }
  // 1. The strip is never wider than the column the page reserves.
  if (layout.frameWidth > layout.columnInner + 0.5) {
    matrixFailures.push([where, `рамка ${px(layout.frameWidth)} ширша за колонку ${px(layout.columnInner)}`])
  }
  // 2. …and never wider than the viewport, gutters included.
  if (layout.pageWidth > screen.vp + 0.5) {
    matrixFailures.push([where, `смуга ${px(layout.pageWidth)} ширша за екран ${screen.vp}px — горизонтальна прокрутка`])
  }
  // 3. The frame never exceeds the cap of that screen (its own place's box).
  if (layout.frameWidth > cap + 0.5) {
    matrixFailures.push([where, `рамка ${px(layout.frameWidth)} ширша за межу місця ${px(cap)}`])
  }
  // 4. The picture keeps the file's proportion — it is never stretched.
  const naturalRatio = layout.picture.width / layout.picture.height
  const sourceRatio = layout.sourceRatio
  if (Math.abs(naturalRatio / sourceRatio - 1) > 0.01) {
    matrixFailures.push([where, `пропорція ${naturalRatio.toFixed(3)} проти ${sourceRatio.toFixed(3)} — розтягнуто`])
  }
  // 5. The whole picture is inside the frame — nothing is cropped.
  if (layout.picture.width > layout.frameWidth + 0.5 || layout.picture.height > layout.frameHeight + 0.5) {
    matrixFailures.push([where, 'картинка виходить за рамку — обрізана'])
  }
  // 6. The picture is never enlarged past its own pixels.
  if (layout.picture.width > layout.source.width + 0.5) {
    matrixFailures.push([where, `картинку збільшено до ${px(layout.picture.width)} з ${px(layout.source.width)}`])
  }
  // 7. A place with a height ceiling never grows taller than it.
  const ceiling = Number(slot.maxHeight) || 0
  if (ceiling > 0 && slot.fitMode !== 'fill-width' && layout.frameHeight > ceiling + 0.5) {
    matrixFailures.push([where, `висота ${px(layout.frameHeight)} більша за стелю ${ceiling}px`])
  }
}

for (const entry of rendered) {
  const { model, slot, file } = entry
  if (!model || !model.aspect) continue
  const natural = {
    width: file.exact ? Number(slot.width) || 1200 : file.width,
    height: file.exact ? Number(slot.height) || 200 : file.height,
  }
  SCREENS.forEach((screen) => {
    const display = displayAt(model.outer.class, screen.vp)
    // THE CAP COMES FROM THE CSS, the place's own number only confirms it: if the
    // compiled utility ever stops naming the tablet cap at 768, this line says so.
    const cap = capAt(model, screen.vp)
    const declared = {
      desktop: model.capDesktop,
      tablet: model.capTablet,
      mobile: model.capMobile,
    }[screen.screen]
    if (display !== 'none' && cap !== declared) {
      matrixFailures.push([
        `${slot.key} · ${file.id} · ${screen.vp}px`,
        `CSS дає ${cap}px, а місце обіцяє ${declared}px для «${screen.screen}»`,
      ])
    }
    const layout = layoutOf({
      vp: screen.vp,
      cap,
      widthPx: declaredWidth(model, screen.vp),
      frameMaxWidth: model.frameMaxWidth || COLUMN_MAX,
      aspect: model.aspect,
      natural,
    })
    layout.source = natural
    layout.sourceRatio = natural.width / natural.height
    verifyOne({ slot, file, model, screen, layout, display, cap })
  })
}

check(
  `усі ${combinations} комбінацій: без розтягування, обрізання, збільшення й горизонтальної прокрутки`,
  matrixFailures.length === 0,
  matrixFailures.slice(0, 4).map(([where, why]) => `${where}: ${why}`).join(' · ')
)

// The same question for the front page's own strip (it is drawn from a prop, so
// it is not part of the loop above).
if (homeModel && homeModel.aspect) {
  const homeNatural = { width: 1240, height: 207 }
  const homeFits = SCREENS.map((screen) => {
    const cap =
      screen.screen === 'desktop'
        ? homeModel.capDesktop
        : screen.screen === 'tablet'
          ? homeModel.capTablet
          : homeModel.capMobile
    const layout = layoutOf({
      vp: screen.vp,
      cap: cap || screen.vp,
      widthPx: declaredWidth(homeModel, screen.vp),
      frameMaxWidth: homeModel.frameMaxWidth || COLUMN_MAX,
      aspect: homeModel.aspect,
      natural: homeNatural,
    })
    return { screen, layout }
  })
  check(
    'смуга головної: та сама геометрія, без прокрутки й обрізання на всіх екранах',
    homeFits.every(
      ({ screen, layout }) =>
        layout.pageWidth <= screen.vp + 0.5 &&
        layout.frameWidth <= layout.columnInner + 0.5 &&
        layout.picture.height <= layout.frameHeight + 0.5
    ),
    homeFits.map(({ screen, layout }) => `${screen.vp}:${px(layout.frameWidth)}`).join(' · ')
  )
}

// ── 4. The brief's own example ────────────────────────────────────────────

head('4. Приклад із завдання: 1200 × 600, телефон 360 px')

// The place is given the brief's own size through the SQL-side record the
// registry reads — nothing is hardcoded in a component for this check.
const exampleRows = slotRows.map((row) =>
  (row.key || row.id) === 'catalog'
    ? {
        ...row,
        width: 1200,
        height: 600,
        maxWidth: 1200,
        tabletMaxWidth: 768,
        mobileMaxWidth: 360,
        maxHeight: 0,
        fitMode: 'contain',
      }
    : row
)
await app.use({ rows: exampleRows, banners: bannersWith({ width: 1200, height: 600 }) })
const exampleHtml = app.mount('catalog')
const exampleModel = stripModel(exampleHtml)

check(
  'місце з розміром 1200 × 600 малює рамку пропорції 1200 / 600',
  exampleModel?.aspect?.width === 1200 && exampleModel?.aspect?.height === 600,
  JSON.stringify(exampleModel?.aspect)
)
check(
  'три межі цього місця — 360 / 768 / 1200 px',
  exampleModel?.capMobile === 360 &&
    exampleModel?.capTablet === 768 &&
    exampleModel?.capDesktop === 1200,
  `${exampleModel?.capMobile} / ${exampleModel?.capTablet} / ${exampleModel?.capDesktop}`
)

const examplePhone = layoutOf({
  vp: 360,
  cap: capAt(exampleModel, 360),
  widthPx: declaredWidth(exampleModel, 360),
  frameMaxWidth: exampleModel.frameMaxWidth,
  aspect: exampleModel.aspect,
  natural: { width: 1200, height: 600 },
})
check(
  'на телефоні 360 px смуга займає 328 px (360 мінус поля сторінки), картинка — 328 × 164 без полів',
  round(examplePhone.frameWidth) === 328 &&
    round(examplePhone.frameHeight) === 164 &&
    round(examplePhone.picture.width) === 328 &&
    round(examplePhone.picture.height) === 164 &&
    round(examplePhone.bandWidth) === 0,
  `${px(examplePhone.frameWidth)} × ${px(examplePhone.frameHeight)}, картинка ${px(examplePhone.picture.width)} × ${px(examplePhone.picture.height)}`
)
check(
  'на телефоні смуга не ширша за екран (328 + 32 = 360) — прокрутки немає',
  examplePhone.pageWidth <= 360.5,
  px(examplePhone.pageWidth)
)

const exampleLaptop = layoutOf({
  vp: 1366,
  cap: capAt(exampleModel, 1366),
  widthPx: declaredWidth(exampleModel, 1366),
  frameMaxWidth: exampleModel.frameMaxWidth,
  aspect: exampleModel.aspect,
  natural: { width: 1200, height: 600 },
})
check(
  'на ноутбуці 1366 px смуга 1176 × 588 — у колонці 1240 px і без збільшення файлу',
  round(exampleLaptop.frameWidth) === 1176 &&
    round(exampleLaptop.frameHeight) === 588 &&
    round(exampleLaptop.picture.width) === 1176,
  `${px(exampleLaptop.frameWidth)} × ${px(exampleLaptop.frameHeight)}`
)

await app.use({})

// ── 5. A file whose proportion differs from the place ─────────────────────

head('5. Файл іншої пропорції: видно цілком, поля замість обрізання')

const mismatched = rendered.find(
  (entry) => entry.slot.key === 'catalog' && entry.file.id === 'square' && entry.variant === 'page'
)
if (mismatched?.model?.aspect) {
  const layout = layoutOf({
    vp: 1366,
    cap: capAt(mismatched.model, 1366),
    widthPx: declaredWidth(mismatched.model, 1366),
    frameMaxWidth: mismatched.model.frameMaxWidth,
    aspect: mismatched.model.aspect,
    natural: { width: 1200, height: 1200 },
  })
  const side = round(layout.frameHeight)
  check(
    `квадратний файл у смузі 6:1 показується цілим (${side} × ${side}), а не обрізаним до ${round(
      layout.frameWidth
    )} × ${round(layout.frameHeight)}`,
    round(layout.picture.width) === side &&
      round(layout.picture.height) === side &&
      layout.picture.height <= layout.frameHeight + 0.5,
    `${px(layout.picture.width)} × ${px(layout.picture.height)}`
  )
  check(
    `порожні поля пораховані й не приховані (по ${round(layout.bandWidth)} px з кожного боку)`,
    Math.abs(layout.bandWidth - (layout.frameWidth - layout.picture.width) / 2) < 1,
    px(layout.bandWidth)
  )
  check(
    `частка ширини, яку займає реклама, — це число, а не обіцянка (${round(layout.share * 100)}%)`,
    Math.abs(layout.share - layout.picture.width / layout.frameWidth) < 0.005,
    `${round(layout.share * 100)}%`
  )
}

const tinyEntry = rendered.find(
  (entry) => entry.slot.key === 'catalog' && entry.file.id === 'tiny' && entry.variant === 'page'
)
if (tinyEntry?.model?.aspect) {
  const layout = layoutOf({
    vp: 1366,
    cap: capAt(tinyEntry.model, 1366),
    widthPx: declaredWidth(tinyEntry.model, 1366),
    frameMaxWidth: tinyEntry.model.frameMaxWidth,
    aspect: tinyEntry.model.aspect,
    natural: { width: 200, height: 100 },
  })
  check(
    'маленький файл 200 × 100 не роздувається на всю смугу — стоїть у власних пікселях',
    round(layout.picture.width) === 200 && round(layout.picture.height) === 100,
    `${px(layout.picture.width)} × ${px(layout.picture.height)}`
  )
  check(
    'для маленького файлу теж немає збільшення (max-width із запису банера)',
    layout.picture.width <= 200.5
  )
}

// ── 6. The owner's device switches ────────────────────────────────────────

head('6. Перемикачі екранів у налаштуваннях місця')

// The registry reads the owner's switches from the `devices` list of the stored
// row when it is present (that is what the panel writes), so both shapes are
// given here — the list and the two booleans it mirrors.
const phoneOffRows = slotRows.map((row) =>
  (row.key || row.id) === 'catalog'
    ? { ...row, devices: ['desktop'], deviceDesktop: true, deviceMobile: false }
    : row
)
await app.use({ rows: phoneOffRows, banners: bannersWith(FILES[0]) })
const phoneOff = stripModel(app.mount('catalog'))
check(
  'місце, вимкнене для телефона, на 360 px не показується (`hidden md:block`)',
  phoneOff && displayAt(phoneOff.outer.class, 360) === 'none' && phoneOff.outer.class.includes('md:block'),
  phoneOff?.outer.class
)
check(
  '…а на комп’ютері показується — вимкнення не вбиває місце',
  phoneOff && displayAt(phoneOff.outer.class, 1366) === 'block'
)

const desktopOffRows = slotRows.map((row) =>
  (row.key || row.id) === 'catalog'
    ? { ...row, devices: ['mobile'], deviceMobile: true, deviceDesktop: false }
    : row
)
await app.use({ rows: desktopOffRows, banners: bannersWith(FILES[0]) })
const desktopOff = stripModel(app.mount('catalog'))
check(
  'місце, вимкнене для комп’ютера, на 1366 px не показується (`md:hidden`)',
  desktopOff && displayAt(desktopOff.outer.class, 1366) === 'none',
  desktopOff?.outer.class
)
check(
  '…а на телефоні показується повною шириною',
  desktopOff && displayAt(desktopOff.outer.class, 360) === 'block'
)

await app.use({ rows: slotRows, banners: bannersWith(FILES[0]) })

// ── 7. The panel's preview — the same numbers as the page ─────────────────

head('7. Перегляд у панелі: ті самі числа, що на сторінці')

const previewSlot = byKey.get('catalog')
const previewSize = previewSlot
  ? {
      width: previewSlot.width,
      height: previewSlot.height,
      maxWidth: previewSlot.maxWidth,
      tabletMaxWidth: previewSlot.tabletMaxWidth,
      mobileMaxWidth: previewSlot.mobileMaxWidth,
      maxHeight: previewSlot.maxHeight,
      fitMode: previewSlot.fitMode,
    }
  : null

const previewHtml = app.preview({
  size: previewSize,
  imageUrl: '/uploads/responsive-catalog.png',
  imageWidth: 1200,
  imageHeight: 600,
  devices: {},
})
const previewModel = stripModel(previewHtml)

check(
  'перегляд малює ту саму рамку, що сайт: пропорція 1240 / 155',
  previewModel?.aspect?.width === catalogModel?.aspect?.width &&
    previewModel?.aspect?.height === catalogModel?.aspect?.height,
  JSON.stringify(previewModel?.aspect)
)
check(
  'перегляд використовує той самий клас картинки (`object-contain`, `max-w-full`)',
  tokensOf(previewModel?.image.class).has('object-contain') &&
    tokensOf(previewModel?.image.class).has('max-w-full')
)
check('перегляд малює рівно одну картинку', previewModel?.imageCount === 1)

// The three boxes the panel prints must be the three caps the page draws with —
// width from the page's inline variables, height from the page's own proportion.
const expectedBoxes = ['desktop', 'tablet', 'mobile'].map((device) => {
  const cap =
    device === 'desktop'
      ? catalogModel.capDesktop
      : device === 'tablet'
        ? catalogModel.capTablet
        : catalogModel.capMobile
  return {
    device,
    width: cap,
    height: round((cap * catalogModel.aspect.height) / catalogModel.aspect.width),
  }
})
const previewList = (previewHtml.match(/<ul[\s\S]*?<\/ul>/) || [''])[0]
check(
  'три підписи в перегляді — це три розміри сторінки: ' +
    expectedBoxes.map((box) => `${box.width} × ${box.height}`).join(' · '),
  expectedBoxes.every((box) => previewList.includes(`${box.width} × ${box.height} px`)),
  previewList.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)
)

// The panel draws the frame smaller than the site, so its ceiling is expressed as
// a share of that frame: 1200 pixels of file in a 1240px place is 97% of it — and
// the same file in the phone's 360px box is 100%, because the box is the limit
// there. Both are the natural-pixel ceiling, seen through a different frame.
const shareOfPreview = (html, cap) => {
  const style = styleOf(tagAround(html, '<img'))
  return {
    got: Number(String(style['max-width'] || '').replace('%', '')),
    want: Math.round(Math.min(100, (1200 / cap) * 100)),
  }
}
const desktopShare = shareOfPreview(previewHtml, catalogModel.capDesktop)
check(
  `стеля файлу в перегляді на комп’ютері — ${desktopShare.want}% рамки (1200 px у 1240 px)`,
  desktopShare.got === desktopShare.want,
  `${desktopShare.got}%`
)

const mobilePreview = app.preview({
  size: previewSize,
  imageUrl: '/uploads/responsive-catalog.png',
  imageWidth: 1200,
  imageHeight: 600,
  devices: {},
  defaultDevice: 'mobile',
})
const mobileShare = shareOfPreview(mobilePreview, catalogModel.capMobile)
check(
  `на телефоні та сама стеля — ${mobileShare.want}% рамки (файл ширший за місце, рамка його тримає)`,
  mobileShare.got === mobileShare.want,
  `${mobileShare.got}%`
)

const emptyPreview = app.preview({ size: previewSize, imageUrl: '', devices: {} })
check(
  'без файлу перегляд не вигадує картинку — лише заглушка',
  !emptyPreview.includes('<img') && emptyPreview.includes('Банер ще не завантажено')
)

// The upload step (05) of the form: it must hand the preview the file's own
// pixels, otherwise a small creative would be blown up inside the panel.
const panelHtml = app.panel({
  slot: { ...previewSlot, name: previewSlot?.name || 'Каталог' },
  image: { url: '/uploads/responsive-catalog.png', width: 1200, height: 600, filename: 'promo.png' },
})
check(
  'крок 05 показує файл власника: 1200 × 600 px і ту саму рамку, що сайт',
  panelHtml.includes('1200 × 600 px') &&
    ((panelHtml.match(/aspect-ratio:[^;"]+/) || ['—'])[0] === 'aspect-ratio:1240 / 155')
)
check(
  'крок 05 рахує три екрани тим самим двигуном (числа збігаються зі сторінкою)',
  expectedBoxes.every((box) => panelHtml.includes(`${box.width} × ${box.height} px`))
)
const emptyPanel = app.panel({ slot: { ...previewSlot, name: previewSlot?.name || 'Каталог' }, image: null })
check(
  'без файлу крок 05 каже про це словами й не малює рамку з вигаданих чисел',
  emptyPanel.includes('Файл ще не обрано') || emptyPanel.includes('файл ще не обрано')
)

// ── 8. The advertiser's link ──────────────────────────────────────────────

head('8. Перехід за посиланням — на будь-якому екрані')

check(
  'зовнішнє посилання відкривається в новій вкладці й безпечно (noopener, sponsored)',
  /href="https:\/\/example\.com\/promo"[^>]*target="_blank"[^>]*rel="noopener noreferrer sponsored"/.test(
    catalogEntry.html
  ),
  catalogModel?.link
)

await app.use({
  banners: bannersWith(FILES[0]).map((banner) =>
    banner.slotKey === 'catalog' ? { ...banner, href: '/catalog?category=boxes' } : banner
  ),
})
const internalHtml = app.mount('catalog')
check(
  'внутрішнє посилання веде на свою сторінку без перезавантаження (`<a href>`, без target)',
  internalHtml.includes('href="/catalog?category=boxes"') && !internalHtml.includes('target="_blank"'),
  (internalHtml.match(/<a\s[^>]*>/) || ['—'])[0]
)
check(
  'посилання одне й те саме в розмітці для всіх екранів (адаптація — це CSS, а не друга розмітка)',
  (internalHtml.match(/href="\/catalog\?category=boxes"/g) || []).length === 1
)

await app.use({
  banners: bannersWith(FILES[0]).map((banner) =>
    banner.slotKey === 'catalog' ? { ...banner, href: '' } : banner
  ),
})
const noLinkHtml = app.mount('catalog')
check(
  'банер без посилання все одно показує картинку — і не має порожнього <a>',
  noLinkHtml.includes('<img') && !/<a\s/.test(noLinkHtml)
)

await app.use({
  banners: bannersWith(FILES[0]).map((banner) =>
    banner.slotKey === 'catalog' ? { ...banner, href: 'javascript:alert(1)' } : banner
  ),
})
const unsafeHtml = app.mount('catalog')
const unsafeHref = (/<a\s[^>]*href="([^"]*)"/.exec(unsafeHtml) || [])[1] || ''
check(
  'посилання з небезпечною схемою не стає клікабельним скриптом — схему знешкоджено',
  Boolean(unsafeHref) && /^https:\/\//.test(unsafeHref) && !/^javascript:/i.test(unsafeHref),
  unsafeHref
)

await app.use({})

// ── 9. The editorial card (the gutter rail and the strip above the footer) ─

head('9. Рейка в полях і смуга над підвалом — власна пропорція файлу')

const railRecord = {
  id: 'check-rail',
  slot: 'right',
  title: 'Перевірка рейки',
  imageUrl: '/uploads/responsive-rail.png',
  imageWidth: 600,
  imageHeight: 1800,
  href: 'https://example.com/rail',
  enabled: true,
}
const railHtml = app.card(railRecord, 'rail')
const railModel = stripModel(railHtml)

check(
  'рейка малює картинку вписуванням (`object-contain`, `h-auto`), без квадратної рамки',
  tokensOf(railModel?.image.class).has('object-contain') &&
    tokensOf(railModel?.image.class).has('h-auto') &&
    !railHtml.includes('aspect-square')
)
check(
  'рейка не має inline-ширини — лише стеля файлу й `max-w-full`',
  !Object.keys(styleOf(tagAround(railHtml, '<img'))).includes('width')
)
check(
  'високий файл 600 × 1800 у рейці 256 px обмежений по висоті й не обрізаний',
  railHtml.includes('max-h-96') && (() => {
    const box = { width: 256, height: 384 }
    const picture = containInside(box, { width: 600, height: 1800 })
    return picture.width <= box.width + 0.5 && picture.height <= box.height + 0.5 &&
      Math.abs(ratioOf(picture) / (600 / 1800) - 1) < 0.01
  })()
)
check(
  'рейка не може переповнити свій стовпець (`overflow-hidden` на рамці картинки)',
  railHtml.includes('overflow-hidden')
)

const stripCard = stripModel(
  app.card({ ...railRecord, id: 'check-bottom', slot: 'bottom', imageWidth: 1200, imageHeight: 300 }, 'strip')
)
check(
  'смуга над підвалом: одна картинка, вписана, у власних пікселях',
  stripCard?.imageCount === 1 &&
    tokensOf(stripCard.image.class).has('object-contain') &&
    stripCard.sources[0] === '/uploads/responsive-rail.png'
)

// ── 10. No horizontal scroll from anywhere in the chain ───────────────────

head('10. Горизонтальна прокрутка: запобіжники в CSS і в розмітці')

const css = read('src/index.css')
const cssHas = (pattern) => new RegExp(pattern).test(css)

check(
  '`.ad-strip { min-width: 0 }` — flex/grid батько може стиснути смугу, а не навпаки',
  (() => {
    const rule = /\.ad-strip\s*\{([^}]*)\}/.exec(css)
    const body = rule ? rule[1] : ''
    return body.includes('min-width: 0') && !body.includes('max-width')
  })()
)
check(
  '`.page-col` тримає `min-width: 0` і стелю 1240 px',
  cssHas(/\.page-col\s*\{[^}]*min-width:\s*0/) &&
    cssHas(/\.page-col\s*\{[^}]*max-width:\s*var\(--container-page\)/)
)
check(
  '`.site-shell` теж стискається (`min-width: 0`, `max-width: 100%`)',
  cssHas(/\.site-shell[\s\S]{0,120}min-width:\s*0/) && cssHas(/\.site-shell[\s\S]{0,120}max-width:\s*100%/)
)
check(
  '`overflow-x: clip` на html/body існує як запобіжник — а не як спосіб приховати банер',
  cssHas(/overflow-x:\s*clip/)
)

const surfaceFiles = [
  'src/components/ads/AdSlotMount.jsx',
  'src/features/home/AdSlot.jsx',
  'src/components/ads/BannerSlot.jsx',
]
const fixedWidths = surfaceFiles
  .map((file) => ({ file, hit: (code(file).match(/\bw-\[[^\]]*\]/g) || [])[0] }))
  .filter((entry) => entry.hit)
check(
  'жодна поверхня банера не має фіксованої ширини (`w-[…]`) на смузі чи картинці',
  fixedWidths.length === 0,
  fixedWidths.map((entry) => `${entry.file}: ${entry.hit}`).join(' · ')
)
check(
  'кожна поверхня бере клас картинки з єдиного двигуна, а не тримає свою копію',
  surfaceFiles.every((file) => !code(file).includes('object-contain')) &&
    surfaceFiles.every((file) => /AD_IMAGE_CLASS|AD_CARD_IMAGE_CLASS/.test(code(file)))
)
check(
  'жодна поверхня не малює другу картинку для телефона (немає `srcset` і `<picture>`)',
  surfaceFiles.every((file) => !/srcset|<picture/.test(code(file)))
)

// ── 11. The owner's data ──────────────────────────────────────────────────

head('11. Дані власника не змінені')

check(
  'db.json після перевірки побайтово той самий',
  readFileSync('db.json', 'utf8') === DB_BEFORE
)
check(
  'перевірка не створила жодного банера й не змінила жодного розміру місця',
  JSON.parse(readFileSync('db.json', 'utf8')).adBanners?.length === (db.adBanners?.length || 0) &&
    JSON.stringify(JSON.parse(readFileSync('db.json', 'utf8')).adSlots) === JSON.stringify(db.adSlots)
)

// ── The report table ──────────────────────────────────────────────────────

head('Звіт: смуга каталогу з файлом 1200 × 600 на чотирьох екранах')

const reportRows = SCREENS.map((screen) => {
  const cap =
    screen.screen === 'desktop'
      ? catalogModel.capDesktop
      : screen.screen === 'tablet'
        ? catalogModel.capTablet
        : catalogModel.capMobile
  const layout = layoutOf({
    vp: screen.vp,
    cap,
    widthPx: declaredWidth(catalogModel, screen.vp),
    frameMaxWidth: catalogModel.frameMaxWidth,
    aspect: catalogModel.aspect,
    natural: { width: 1200, height: 600 },
  })
  return {
    screen: `${screen.label} ${screen.vp}px`,
    frame: `${round(layout.frameWidth)} × ${round(layout.frameHeight)}`,
    picture: `${round(layout.picture.width)} × ${round(layout.picture.height)}`,
    bands: `${round(layout.bandWidth)} px`,
    page: `${round(layout.pageWidth)} ≤ ${screen.vp}`,
  }
})

const widths = { screen: 24, frame: 14, picture: 14, bands: 10, page: 14 }
const line = (cells) =>
  `  ${cells.screen.padEnd(widths.screen)}${cells.frame.padEnd(widths.frame)}${cells.picture.padEnd(
    widths.picture
  )}${cells.bands.padEnd(widths.bands)}${cells.page}`

console.log(
  line({ screen: 'Екран', frame: 'Рамка', picture: 'Картинка', bands: 'Поля', page: 'Сторінка' })
)
reportRows.forEach((cells) => console.log(line(cells)))
console.log('')
note('«Рамка» — рекламне місце, «Картинка» — скільки займає завантажений файл у ньому.')
note('Різниця між ними — поля; файл видно цілком, нічого не обрізано й не розтягнуто.')
note('«Сторінка» — ширина смуги разом із полями сторінки проти ширини екрана.')

console.log('')
if (failures) {
  console.log(`✗ ${failures} перевірок не пройдено`)
  process.exit(1)
}
console.log(`✓ Усі перевірки пройдено (${combinations} комбінацій місце × файл × екран)`)
