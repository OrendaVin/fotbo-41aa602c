// Extract the two card-payment decisions of server.js into named functions, so
// the panel's old screen and the new «Оплати та квитанції» section perform the
// very same confirmation instead of two copies of it.
import { readFileSync, writeFileSync } from 'fs'

const PATH = 'server.js'
let source = readFileSync(PATH, 'utf8')

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback

function sliceRoute(marker) {
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`marker not found: ${marker}`)
  let depth = 0
  let index = start + marker.indexOf('{')
  let end = -1
  for (; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1
    else if (source[index] === '}') {
      depth -= 1
      if (depth === 0) {
        end = index + 1
        break
      }
    }
  }
  if (end === -1) throw new Error(`route end not found: ${marker}`)
  // Include the trailing `)` that closes app.post(
  const tail = source.indexOf(')', end)
  return { start, end: tail + 1, text: source.slice(start, tail + 1) }
}

// ---------------------------------------------------------------------------
// 1. Confirm
// ---------------------------------------------------------------------------

const CONFIRM_MARK = "app.post('/api/admin/payment-requests/:id/confirm', (req, res) => {"
const confirmRoute = sliceRoute(CONFIRM_MARK)
let confirmText = confirmRoute.text

const CONFIRM_HEAD_OLD = `app.post('/api/admin/payment-requests/:id/confirm', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const rows = db[PAYMENT_REQUESTS] || []
  const index = rows.findIndex((row) => String(row.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Платіж не знайдено' })

  const request = rows[index]
  if (!isOpenPayment(request)) {
    return res.status(400).json({ error: 'Цей платіж уже опрацьовано' })
  }

  const now = new Date()`

if (!confirmText.includes(CONFIRM_HEAD_OLD)) throw new Error('confirm head mismatch')

const CONFIRM_HEAD_NEW = `function confirmCardPayment(db, request, { note = '' } = {}) {
  const rows = db[PAYMENT_REQUESTS] || []
  const index = rows.findIndex((row) => String(row.id) === String(request.id))
  if (index === -1) return { error: 'Платіж не знайдено' }
  if (!isOpenPayment(request)) return { error: 'Цей платіж уже опрацьовано' }

  const now = new Date()`

confirmText = confirmText.replace(CONFIRM_HEAD_OLD, CONFIRM_HEAD_NEW)

const CONFIRM_TAIL_OLD = `  const next = {
    ...request,
    status: 'confirmed',
    decidedAt: now.toISOString(),
    decidedBy: 'admin',
    note: String(req.body?.note || ''),
  }
  rows[index] = next
  db[PAYMENT_REQUESTS] = rows
  writeDb(db)
  res.json({ request: next, ...result })
})`

if (!confirmText.includes(CONFIRM_TAIL_OLD)) throw new Error('confirm tail mismatch')

const CONFIRM_TAIL_NEW = `  const next = {
    ...request,
    status: 'confirmed',
    decidedAt: now.toISOString(),
    decidedBy: 'admin',
    note: String(note || ''),
  }
  rows[index] = next
  db[PAYMENT_REQUESTS] = rows
  return { request: next, ...result }
}`

confirmText = confirmText.replace(CONFIRM_TAIL_OLD, CONFIRM_TAIL_NEW)

/** Every refusal inside the body becomes a value, not an HTTP answer. */
const dehttp = (text) =>
  text.replace(/return res\.status\(\d+\)\.json\((\{ error: (?:[^(){}]|\([^()]*\))*\})\)/g, 'return $1')

confirmText = dehttp(confirmText)
if (confirmText.includes('res.')) {
  throw new Error(`confirm still answers HTTP:\n${confirmText.match(/.*res\..*/g)}`)
}

// ---------------------------------------------------------------------------
// 2. Reject
// ---------------------------------------------------------------------------

const REJECT_MARK = "app.post('/api/admin/payment-requests/:id/reject', (req, res) => {"
const rejectRoute = sliceRoute(REJECT_MARK)
let rejectText = rejectRoute.text

const REJECT_HEAD_OLD = `app.post('/api/admin/payment-requests/:id/reject', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const rows = db[PAYMENT_REQUESTS] || []
  const index = rows.findIndex((row) => String(row.id) === String(req.params.id))
  if (index === -1) return res.status(404).json({ error: 'Платіж не знайдено' })

  const request = rows[index]
  if (!isOpenPayment(request)) {
    return res.status(400).json({ error: 'Цей платіж уже опрацьовано' })
  }`

if (!rejectText.includes(REJECT_HEAD_OLD)) throw new Error('reject head mismatch')

rejectText = rejectText.replace(
  REJECT_HEAD_OLD,
  `function rejectCardPayment(db, request, { note = '' } = {}) {
  const rows = db[PAYMENT_REQUESTS] || []
  const index = rows.findIndex((row) => String(row.id) === String(request.id))
  if (index === -1) return { error: 'Платіж не знайдено' }
  if (!isOpenPayment(request)) return { error: 'Цей платіж уже опрацьовано' }`,
)

const REJECT_TAIL_OLD = `    decidedBy: 'admin',
    note: String(req.body?.note || '').slice(0, 500),
  }`

if (!rejectText.includes(REJECT_TAIL_OLD)) throw new Error('reject note mismatch')
rejectText = rejectText.replace(
  REJECT_TAIL_OLD,
  `    decidedBy: 'admin',
    note: String(note || '').slice(0, 500),
  }`,
)

const REJECT_END_OLD = `  writeDb(db)
  res.json(next)
})`

if (!rejectText.includes(REJECT_END_OLD)) throw new Error('reject end mismatch')
rejectText = rejectText.replace(REJECT_END_OLD, '  return next\n}')

if (/res\./.test(rejectText)) throw new Error(`reject still answers HTTP:\n${rejectText.match(/.*res\..*/g)}`)

// ---------------------------------------------------------------------------
// 3. The two routes, now thin doors onto those functions
// ---------------------------------------------------------------------------

const CONFIRM_ROUTE = `/**
 * The owner's confirmation — the ONLY place a card payment becomes money.
 *
 * A thin door: the decision itself lives in \`confirmCardPayment()\` above, which
 * the payments screen (РЕКЛАМА › Оплати та квитанції) calls as well. Two doors,
 * one implementation, one write.
 */
app.post('/api/admin/payment-requests/:id/confirm', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const request = (db[PAYMENT_REQUESTS] || []).find(
    (row) => String(row.id) === String(req.params.id),
  )
  if (!request) return res.status(404).json({ error: 'Платіж не знайдено' })

  const done = confirmCardPayment(db, request, { note: req.body?.note })
  if (done.error) return res.status(400).json({ error: done.error })

  writeDb(db)
  res.json(done)
})`

const REJECT_ROUTE = `/** The refusal — nothing is activated, the reason is kept. Same one implementation. */
app.post('/api/admin/payment-requests/:id/reject', (req, res) => {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' })
  const db = readDb()
  const request = (db[PAYMENT_REQUESTS] || []).find(
    (row) => String(row.id) === String(req.params.id),
  )
  if (!request) return res.status(404).json({ error: 'Платіж не знайдено' })

  const next = rejectCardPayment(db, request, { note: req.body?.note })
  if (next.error) return res.status(400).json({ error: next.error })

  writeDb(db)
  res.json(next)
})`

// Replace the routes FIRST (higher offsets), then insert the functions above them.
source =
  source.slice(0, rejectRoute.start) +
  REJECT_ROUTE +
  source.slice(rejectRoute.end)

const confirmStart2 = source.indexOf(CONFIRM_MARK)
if (confirmStart2 === -1) throw new Error('confirm route vanished')
const confirmRoute2 = {
  start: confirmStart2,
  end: (() => {
    let depth = 0
    let index = confirmStart2 + CONFIRM_MARK.indexOf('{')
    for (; index < source.length; index += 1) {
      if (source[index] === '{') depth += 1
      else if (source[index] === '}') {
        depth -= 1
        if (depth === 0) break
      }
    }
    return source.indexOf(')', index) + 1
  })(),
}

const FUNCTIONS = `${confirmText}

${rejectText}`

source =
  source.slice(0, confirmRoute2.start) +
  `${FUNCTIONS}

${CONFIRM_ROUTE}` +
  source.slice(confirmRoute2.end)

writeFileSync(PATH, source)
console.log('extracted', PATH, 'bytes', source.length)
