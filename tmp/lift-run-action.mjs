// One-off refactor: lift `runAction` out of registerBannerOrderRoutes so that
// the new payments screen (server-ads-payments.js) can perform the very same
// move — same journal, same audit, same Telegram notice — instead of copying it.
import { readFileSync, writeFileSync } from 'fs'

const PATH = 'server-product-banner-orders.js'
const source = readFileSync(PATH, 'utf8')

const START = "  const runAction = (db, order, action, note = '') => {"
const END_MARK = '  /** The queue, composed from a fresh read whenever it is asked for. */'

const startIndex = source.indexOf(START)
if (startIndex === -1) throw new Error('start marker not found')
const endIndex = source.indexOf(END_MARK)
if (endIndex === -1) throw new Error('end marker not found')
if (endIndex < startIndex) throw new Error('markers out of order')

const block = source.slice(startIndex, endIndex)

// The block ends with the closing brace of the arrow function followed by a
// blank line; locate that brace from the end.
const trimmed = block.replace(/\s+$/, '')
if (!trimmed.endsWith('}')) throw new Error('block does not end with a closing brace')
const body = trimmed.slice(0, -1).trimEnd()

// Dedent by two spaces (the block sat inside the register function).
const dedented = body
  .split('\n')
  .map((line) => (line.startsWith('  ') ? line.slice(2) : line))
  .join('\n')

const declaration = "const runAction = (db, order, action, note = '') => {"
if (!dedented.startsWith(declaration)) {
  throw new Error(`unexpected block head: ${dedented.slice(0, 120)}`)
}

const exported = [
  '/**',
  ' * Perform one move on ONE advertising order — the single implementation.',
  ' *',
  ' * Every door that may confirm money, refuse it, pause, resume, disable or',
  ' * cancel a placement goes through this function: the queue in',
  ' * РЕКЛАМА › Замовлення реклами and the payments screen in',
  ' * РЕКЛАМА › Оплати та квитанції. It writes the order, its journal row, an',
  ' * audit line and the notice the buyer receives — once, in that order — so the',
  ' * two screens can never produce two different versions of the same step.',
  ' *',
  ' * Returns `{ error }` when the move is refused (nothing is written) or',
  ' * `{ order, banner, from, to }` when it was applied.',
  ' */',
  `export ${dedented.replace(declaration, "function performAdOrderAction(db, order, action, note = '') {")}`,
  '}',
].join('\n')

// 1. The function goes to module scope, right before registerBannerOrderRoutes.
const registerMarker = 'export function registerBannerOrderRoutes(app, deps) {'
const registerIndex = source.indexOf(registerMarker)
if (registerIndex === -1) throw new Error('registerBannerOrderRoutes not found')

let next = source.slice(0, registerIndex) + exported + '\n\n' + source.slice(registerIndex)

// 2. The closure now simply points at it — no behaviour change for the queue.
const closureNote = [
  '  // One move, one implementation: the exported `performAdOrderAction` above.',
  '  // The queue here and the payments screen both call it, so a confirmed',
  '  // transfer is journalled, audited and announced exactly once.',
  '  const runAction = performAdOrderAction',
].join('\n')

next =
  next.slice(0, startIndex) +
  closureNote +
  '\n\n' +
  next.slice(startIndex + trimmed.length).replace(/^\s*\n/, '\n')

writeFileSync(PATH, next)
console.log('done', PATH, 'bytes', next.length)
