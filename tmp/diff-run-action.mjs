import { readFileSync } from 'fs'
const source = readFileSync('server-product-banner-orders.js', 'utf8')

const INNER = "  const runAction = (db, order, action, note = '') => {"
const innerAt = source.indexOf(INNER)
let depth = 0
let index = innerAt + INNER.length - 1
let end = -1
for (; index < source.length; index += 1) {
  if (source[index] === '{') depth += 1
  else if (source[index] === '}') { depth -= 1; if (depth === 0) { end = index + 1; break } }
}
const body = source.slice(innerAt, end)
const dedented = body.split('\n').map((l) => (l.startsWith('  ') ? l.slice(2) : l)).join('\n')
  .replace("const runAction = (db, order, action, note = '') => {", "function performAdOrderAction(db, order, action, note = '') {")

const exportedAt = source.indexOf("export function performAdOrderAction(db, order, action, note = '') {")
let d2 = 0, i2 = exportedAt + "export function performAdOrderAction(db, order, action, note = '') {".length - 1, e2 = -1
for (; i2 < source.length; i2 += 1) {
  if (source[i2] === '{') d2 += 1
  else if (source[i2] === '}') { d2 -= 1; if (d2 === 0) { e2 = i2 + 1; break } }
}
const exportedBody = source.slice(exportedAt, e2 + 1).slice('export '.length)

console.log('lengths', exportedBody.length, dedented.length)
for (let i = 0; i < Math.max(exportedBody.length, dedented.length); i += 1) {
  if (exportedBody[i] !== dedented[i]) {
    console.log('first diff at', i)
    console.log('exported:', JSON.stringify(exportedBody.slice(Math.max(0, i - 200), i + 200)))
    console.log('closure :', JSON.stringify(dedented.slice(Math.max(0, i - 200), i + 200)))
    break
  }
}
