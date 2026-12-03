/* Generates the MARKET favicon set from code — no design tool, no external
   dependency. The mark is drawn analytically (rounded square + letter M merged
   with a shopping cart) and rasterised here with 4×4 supersampling, then
   written as PNG (hand-built, zlib deflate) and as an ICO container that
   bundles the PNG frames.

   Run with: node scripts/make-favicon.mjs                                */

import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

/* ── geometry, in a 64 × 64 design grid ────────────────────────────────── */
const G = 64
const INK = [11, 12, 14] // --color-dark #0B0C0E — the square
const PAPER = [255, 255, 255] // the mark

/* The mark: the letter M IS the shopping cart. Its two stems are the basket
   sides, the short stroke leaving the top-left stem is the handle, and the two
   wheels sit under the basket. Nothing is stacked — one shape, three parts. */
/* The mark: the letter M IS the shopping cart — its two stems are the basket
   sides and the two wheels sit at their feet. One shape, nothing stacked, so
   it survives at 16 px. */
const M_PATH = [
  [16.5, 39.5],
  [16.5, 14.5],
  [32, 29],
  [47.5, 14.5],
  [47.5, 39.5],
]
const M_HALF = 4.1

const WHEELS = [
  { x: 20.5, y: 49.5, r: 3.7 },
  { x: 43.5, y: 49.5, r: 3.7 },
]

const ROUND = { x0: 2, y0: 2, x1: 62, y1: 62, r: 13.5 } // the black square

/* ── point tests ───────────────────────────────────────────────────────── */
function inRoundRect(px, py, { x0, y0, x1, y1, r }) {
  const cx = Math.min(Math.max(px, x0 + r), x1 - r)
  const cy = Math.min(Math.max(py, y0 + r), y1 - r)
  const dx = px - cx
  const dy = py - cy
  return dx * dx + dy * dy <= r * r
}

function inSegment(px, py, { x1, y1, x2, y2, half }) {
  const vx = x2 - x1
  const vy = y2 - y1
  const len = vx * vx + vy * vy || 1
  let t = ((px - x1) * vx + (py - y1) * vy) / len
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const dx = px - (x1 + t * vx)
  const dy = py - (y1 + t * vy)
  return dx * dx + dy * dy <= half * half
}

function inCircle(px, py, { x, y, r }) {
  const dx = px - x
  const dy = py - y
  return dx * dx + dy * dy <= r * r
}

/* Which parts belong to the small sizes? A 16 px tab icon keeps only the
   letter, the rail and the wheels: the handle would fuse into a blob. */
function inMark(px, py, small) {
  for (let i = 0; i < M_PATH.length - 1; i++) {
    const [x1, y1] = M_PATH[i]
    const [x2, y2] = M_PATH[i + 1]
    if (inSegment(px, py, { x1, y1, x2, y2, half: M_HALF })) return true
  }
  for (const [x, y] of M_PATH) if (inCircle(px, py, { x, y, r: M_HALF })) return true

  for (const w of WHEELS) if (inCircle(px, py, w)) return true
  return false
}

/* ── rasteriser ────────────────────────────────────────────────────────── */
function render(size, { bleed = false, small = size <= 24 } = {}) {
  const SS = 4
  const out = Buffer.alloc(size * size * 4)
  const scale = bleed ? 1 : 1 // the grid already holds the margin
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = ((x + (sx + 0.5) / SS) / size) * G * scale
          const py = ((y + (sy + 0.5) / SS) / size) * G * scale
          const onSquare = bleed || inRoundRect(px, py, ROUND)
          if (!onSquare) continue
          a += 1
          const ink = inMark(px, py, small)
          const c = ink ? PAPER : INK
          r += c[0]
          g += c[1]
          b += c[2]
        }
      }
      const n = SS * SS
      const i = (y * size + x) * 4
      const alpha = a / n
      if (alpha === 0) continue
      out[i] = Math.round(r / a)
      out[i + 1] = Math.round(g / a)
      out[i + 2] = Math.round(b / a)
      out[i + 3] = Math.round(alpha * 255)
    }
  }
  return out
}

/* ── PNG encoder ───────────────────────────────────────────────────────── */
const CRC_TABLE = (() => {
  const t = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()

function crc32(buf) {
  let c = -1
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function encodePNG(size, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0 // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/* ── ICO container (PNG frames; understood by every current browser) ───── */
function encodeICO(frames) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(frames.length, 4)
  const entries = []
  let offset = 6 + 16 * frames.length
  for (const f of frames) {
    const e = Buffer.alloc(16)
    e[0] = f.size >= 256 ? 0 : f.size
    e[1] = f.size >= 256 ? 0 : f.size
    e[2] = 0
    e[3] = 0
    e.writeUInt16LE(1, 4)
    e.writeUInt16LE(32, 6)
    e.writeUInt32LE(f.png.length, 8)
    e.writeUInt32LE(offset, 12)
    offset += f.png.length
    entries.push(e)
  }
  return Buffer.concat([header, ...entries, ...frames.map((f) => f.png)])
}

/* ── write the set ─────────────────────────────────────────────────────── */
mkdirSync('public', { recursive: true })

const sizes = [
  { file: 'public/favicon-16.png', size: 16, opts: { small: true } },
  { file: 'public/favicon-32.png', size: 32, opts: { small: true } },
  { file: 'public/favicon-48.png', size: 48, opts: { small: false } },
  { file: 'public/favicon-192.png', size: 192, opts: { small: false } },
  { file: 'public/favicon-512.png', size: 512, opts: { small: false } },
  /* iOS paints the home-screen icon without transparency: a full-bleed square */
  { file: 'public/apple-touch-icon.png', size: 180, opts: { bleed: true, small: false } },
]

for (const s of sizes) {
  writeFileSync(s.file, encodePNG(s.size, render(s.size, s.opts)))
}

writeFileSync(
  'public/favicon.ico',
  encodeICO([
    { size: 16, png: encodePNG(16, render(16, { small: true })) },
    { size: 32, png: encodePNG(32, render(32, { small: true })) },
    { size: 48, png: encodePNG(48, render(48, { small: false })) },
  ]),
)

/* a contact sheet so the mark can be judged at real tab size */
const sheet = 600
const sheetBuf = Buffer.alloc(sheet * sheet * 4)
const tiles = [
  { size: 16, x: 40, y: 40 },
  { size: 32, x: 100, y: 40 },
  { size: 48, x: 180, y: 40 },
  { size: 180, x: 270, y: 40 },
]
for (let i = 0; i < sheet * sheet; i++) {
  sheetBuf[i * 4] = 245
  sheetBuf[i * 4 + 1] = 245
  sheetBuf[i * 4 + 2] = 245
  sheetBuf[i * 4 + 3] = 255
}
for (const t of tiles) {
  const px = render(t.size, { small: t.size <= 24 })
  for (let y = 0; y < t.size; y++) {
    for (let x = 0; x < t.size; x++) {
      const si = (y * t.size + x) * 4
      if (px[si + 3] === 0) continue
      const di = ((t.y + y) * sheet + (t.x + x)) * 4
      sheetBuf[di] = px[si]
      sheetBuf[di + 1] = px[si + 1]
      sheetBuf[di + 2] = px[si + 2]
      sheetBuf[di + 3] = 255
    }
  }
}
writeFileSync('tmp/favicon-sheet.png', encodePNG(sheet, sheetBuf))

console.log('favicon set written')
