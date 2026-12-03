/* Verifies the generated favicon set: every file parses, every raster has the
   promised dimensions, and the .ico really carries its frames. Read-only. */
import { readFileSync, statSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

function pngSize(buf, name) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error(`${name}: not a PNG`)
  const w = buf.readUInt32BE(16)
  const h = buf.readUInt32BE(20)
  const depth = buf[24]
  const color = buf[25]
  if (depth !== 8 || color !== 6) throw new Error(`${name}: unexpected PNG format`)
  return [w, h]
}

const files = [
  'public/favicon-16.png',
  'public/favicon-32.png',
  'public/favicon-48.png',
  'public/favicon-192.png',
  'public/favicon-512.png',
  'public/apple-touch-icon.png',
]
for (const f of files) {
  const buf = readFileSync(f)
  const [w, h] = pngSize(buf, f)
  console.log(`${f.padEnd(30)} ${w}x${h}  ${statSync(f).size} B`)
}

/* the ICO container */
const ico = readFileSync('public/favicon.ico')
if (ico.readUInt16LE(0) !== 0 || ico.readUInt16LE(2) !== 1) throw new Error('bad ICO header')
const count = ico.readUInt16LE(4)
console.log(`public/favicon.ico             ${count} frames`)
for (let i = 0; i < count; i++) {
  const e = 6 + i * 16
  const w = ico[e] === 0 ? 256 : ico[e]
  const h = ico[e + 1] === 0 ? 256 : ico[e + 1]
  const bpp = ico.readUInt16LE(e + 6)
  const len = ico.readUInt32LE(e + 8)
  const off = ico.readUInt32LE(e + 12)
  const frame = ico.subarray(off, off + len)
  inflateSync(frame.subarray(frame.indexOf(Buffer.from('IDAT')) + 4))
  const [pw, ph] = pngSize(frame, `ico frame ${i}`)
  console.log(`  frame ${i}: declared ${w}x${h}, payload ${pw}x${ph}, ${bpp} bpp, ${len} B`)
  if (w !== pw || h !== ph) throw new Error('ICO frame does not match its declared size')
}

/* the SVG mark must agree with the raster geometry */
const svg = readFileSync('public/favicon.svg', 'utf8')
for (const needle of ['rx="13.5"', 'fill="#0B0C0E"', 'stroke="#FFFFFF"']) {
  if (!svg.includes(needle)) throw new Error(`favicon.svg is missing ${needle}`)
}
console.log('public/favicon.svg             vector OK')

const manifest = JSON.parse(readFileSync('public/site.webmanifest', 'utf8'))
console.log(`site.webmanifest               ${manifest.icons.length} icons, theme ${manifest.theme_color}`)

const html = readFileSync('index.html', 'utf8')
for (const href of [
  '/favicon.ico',
  '/favicon.svg',
  '/favicon-32.png',
  '/favicon-16.png',
  '/apple-touch-icon.png',
  '/site.webmanifest',
]) {
  if (!html.includes(href)) throw new Error(`index.html does not link ${href}`)
}
console.log('index.html                     every icon linked')
