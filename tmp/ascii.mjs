/* Debug helper: decodes one of the generated PNGs and prints it as ASCII,
   so the mark can be judged in the terminal. */
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

const file = process.argv[2] || 'public/favicon-32.png'
const buf = readFileSync(file)
let off = 8
let w = 0
let h = 0
const idat = []
while (off < buf.length) {
  const len = buf.readUInt32BE(off)
  const type = buf.toString('ascii', off + 4, off + 8)
  const data = buf.subarray(off + 8, off + 8 + len)
  if (type === 'IHDR') {
    w = data.readUInt32BE(0)
    h = data.readUInt32BE(4)
  }
  if (type === 'IDAT') idat.push(data)
  off += 12 + len
}
const raw = inflateSync(Buffer.concat(idat))
const stride = w * 4 + 1
const px = (x, y) => {
  const i = y * stride + 1 + x * 4
  return [raw[i], raw[i + 1], raw[i + 2], raw[i + 3]]
}
console.log(`${file} ${w}x${h}`)
let white = 0
let dark = 0
let clear = 0
for (let y = 0; y < h; y++) {
  let line = ''
  for (let x = 0; x < w; x++) {
    const [r, g, b, a] = px(x, y)
    if (a < 40) {
      line += ' '
      clear++
    } else if (r > 150) {
      line += '#'
      white++
    } else {
      line += '.'
      dark++
    }
  }
  console.log(line)
}
console.log(`white ${white} dark ${dark} clear ${clear} of ${w * h}`)
console.log('sample centre', px(w >> 1, h >> 1))
