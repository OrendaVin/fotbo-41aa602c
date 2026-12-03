// Repair + finish the refactor of server-product-banner-orders.js.
//
// A previous offset bug replaced a whole region of the file. This script puts
// that region back verbatim (the routes it held) and then, with correct
// indices, lifts `runAction` to module scope where it now lives as
// `performAdOrderAction`.
import { readFileSync, writeFileSync } from 'fs'

const PATH = 'server-product-banner-orders.js'
let source = readFileSync(PATH, 'utf8')

// ---------------------------------------------------------------------------
// 1. The damaged region — from the cut string to the surviving comment tail
// ---------------------------------------------------------------------------

const DAMAGED_START = "            'Банер активується після  // One move, one implementation"
const DAMAGED_END = '  // that refuses leaves nothing half-applied.'

const startAt = source.indexOf(DAMAGED_START)
if (startAt === -1) throw new Error('damaged region start not found')
const endAt = source.indexOf(DAMAGED_END, startAt)
if (endAt === -1) throw new Error('damaged region end not found')

const RESTORED = `            'Банер активується після підтвердження оплати.',
          ].join('\\n'),
          orderId: attached.order.id,
          receiptId: attached.receipt.id,
        })
        appendAdOrderEvent(db, {
          orderId: attached.order.id,
          orderNumber: attached.order.orderNumber,
          at: attached.receipt.uploadedAt || nowIso(),
          actor: attached.order.userId ? 'buyer' : 'guest',
          action: 'receipt',
          note: attached.receipt.originalName,
        })
        deps.writeDb(db)

        res.json({
          ...buyerPayload(db, deps, attached.order),
          receipt: {
            id: attached.receipt.id,
            originalName: attached.receipt.originalName,
            size: attached.receipt.size,
            uploadedAt: attached.receipt.uploadedAt,
          },
        })
      })
    },
  )

  /** The slip itself — the buyer's own, or the owner's. Nobody else's. */
  app.get('/api/product-banner/orders/:number/receipt', readLimit, (req, res) => {
    const db = deps.readDb()
    const order = orderOf(req, res)
    if (!order) return
    if (!canOpenOrder(req, deps, order, orderKeyOf(req))) {
      return res.status(403).json({ error: ACCESS_ERROR })
    }

    const receipt = rowsOf(db, RECEIPTS).find((row) => String(row.id) === order.receiptId)
    if (!receipt?.fileName) return res.status(404).json({ error: 'Квитанції ще немає' })

    const path = safeReceiptPath(RECEIPTS_DIR, receipt.fileName)
    if (!path || !existsSync(path)) return res.status(404).json({ error: 'Файл квитанції не знайдено' })

    res.set('Cache-Control', 'private, no-store')
    res.set('Content-Type', allowedReceiptType(receipt.mimeType) || 'application/octet-stream')
    res.set(
      'Content-Disposition',
      \`inline; filename="\${encodeURIComponent(receipt.originalName || 'receipt')}"\`,
    )
    res.sendFile(path)
  })

  /** «Передумав» — a buyer closes an order nobody paid for. */
  app.post('/api/product-banner/orders/:number/cancel', writeLimit, (req, res) => {
    const db = deps.readDb()
    const order = orderOf(req, res)
    if (!order) return
    if (!canOpenOrder(req, deps, order, orderKeyOf(req))) {
      return res.status(403).json({ error: ACCESS_ERROR })
    }

    const cancelled = cancelBannerOrder(db, order, { by: 'buyer', reason: req.body?.reason || '' })
    if (cancelled.error) return res.status(400).json({ error: cancelled.error })

    saveOrder(db, cancelled.order)
    appendAudit(db, {
      actorId: cancelled.order.userId || 'guest',
      actorRole: cancelled.order.userId ? 'user' : 'guest',
      action: 'banner_order_cancelled',
      entityId: cancelled.order.id,
      details: bannerOrderAuditLine(cancelled.order),
    })
    appendAdOrderEvent(db, {
      orderId: cancelled.order.id,
      orderNumber: cancelled.order.orderNumber,
      at: nowIso(),
      actor: cancelled.order.userId ? 'buyer' : 'guest',
      action: 'cancelled',
      note: String(req.body?.reason || '').slice(0, 500),
    })
    deps.writeDb(db)

    res.json(buyerPayload(db, deps, cancelled.order))
  })

  /**
   * The two pictures of the banner, uploaded BEFORE the order exists so the form
   * can show a preview. Public on purpose (a guest has no account), capped, and
   * checked by the file's first bytes: an .exe renamed to .jpg is refused here,
   * not on the listing page.
   */
  app.post('/api/product-banner/upload', uploadLimit, (req, res) => {
    imageUpload.single('file')(req, res, (error) => {
      if (error) {
        const message = String(error.message || 'Не вдалося завантажити файл')
        return res.status(400).json({ error: message })
      }
      if (!req.file) return res.status(400).json({ error: 'Файл не отримано' })

      const detected = sniffImageType(headOf(req.file.path))
      if (!detected || !BANNER_ORDER_IMAGE_TYPES.includes(detected)) {
        dropFile(req.file)
        return res
          .status(400)
          .json({ error: 'Формат не підтримується. Завантажте JPG, PNG, WEBP або GIF' })
      }

      res.json({
        url: \`/uploads/\${req.file.filename}\`,
        filename: req.file.filename,
        mimeType: detected,
        size: req.file.size,
      })
    })
  })

  // -------------------------------------------------------------------------
  // ACCOUNT — my own orders
  // -------------------------------------------------------------------------
  app.get('/api/me/banner-orders', readLimit, (req, res) => {
    const user = typeof deps.currentUser === 'function' ? deps.currentUser(req) : null
    if (!user) return res.status(401).json({ error: 'Потрібно увійти в акаунт' })

    const db = deps.readDb()
    if (sweepBannerOrders(db, Date.now(), deps).changed) deps.writeDb(db)

    const orders = loadBannerOrders(db)
      .filter((order) => order.userId && String(order.userId) === String(user.id))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .map((order) => publicBannerOrder(order))

    res.set('Cache-Control', 'no-store')
    res.json({ now: nowIso(), timezone: BANNER_ORDER_TIMEZONE, orders })
  })

  // -------------------------------------------------------------------------
  // ADMIN — РЕКЛАМА › Замовлення реклами
  //
  // ONE DOOR FOR EVERY MOVE. Each action is performed by the function that owns
  // that state — confirmation writes the banner, rejection closes the slip,
  // pause flips the place's own switch — and then this door adds the three
  // things the panel needs from every move: a JOURNAL row (append-only: who,
  // when, from → to, why), an audit row, and, where the buyer must know, a
  // notice in his cabinet. The database is written`

source = source.slice(0, startAt) + RESTORED + source.slice(endAt + DAMAGED_END.length)
// `RESTORED` ends with the surviving sentence "The database is written" and the
// removed tail began with " once at the end…" — put that back.
source = source.replace(
  /The database is written\n  \/\/ that refuses leaves nothing half-applied\./,
  `The database is written once at the end, so a step
  // that refuses leaves nothing half-applied.`,
)

// ---------------------------------------------------------------------------
// 2. Lift the closure's `runAction` to module scope — with fresh indices
// ---------------------------------------------------------------------------

const INNER = "  const runAction = (db, order, action, note = '') => {"
const innerAt = source.indexOf(INNER)
if (innerAt === -1) throw new Error('inner runAction not found')

// Brace-match to the end of the arrow function body.
let depth = 0
let index = innerAt + INNER.length - 1
let end = -1
for (; index < source.length; index += 1) {
  const char = source[index]
  if (char === '{') depth += 1
  else if (char === '}') {
    depth -= 1
    if (depth === 0) {
      end = index + 1
      break
    }
  }
}
if (end === -1) throw new Error('inner runAction end not found')

const body = source.slice(innerAt, end)

const DELEGATION = `  // One move, one implementation: the exported \`performAdOrderAction\` above.
  // The queue here and the payments screen both call it, so a confirmed
  // transfer is journalled, audited and announced exactly once.
  const runAction = performAdOrderAction`

// The exported twin must exist at module scope and must be exactly this body.
const dedented = body
  .split('\n')
  .map((line) => (line.startsWith('  ') ? line.slice(2) : line))
  .join('\n')
  .replace(
    "const runAction = (db, order, action, note = '') => {",
    "function performAdOrderAction(db, order, action, note = '') {",
  )

const exportedAt = source.indexOf("export function performAdOrderAction(db, order, action, note = '') {")
if (exportedAt === -1) throw new Error('exported performAdOrderAction not found')
let depth2 = 0
let index2 = exportedAt + "export function performAdOrderAction(db, order, action, note = '') {".length - 1
let end2 = -1
for (; index2 < source.length; index2 += 1) {
  const char = source[index2]
  if (char === '{') depth2 += 1
  else if (char === '}') {
    depth2 -= 1
    if (depth2 === 0) {
      end2 = index2 + 1
      break
    }
  }
}
if (end2 === -1) throw new Error('exported performAdOrderAction end not found')

const exportedBody = source.slice(exportedAt, end2 + 1)
const head = "export function performAdOrderAction(db, order, action, note = '') {"
if (exportedBody.slice(0, head.length) !== head) throw new Error('exported head mismatch')
const exportedInner = dedented

// Bodies must agree line for line — otherwise the lift was wrong.
if (exportedBody.slice('export '.length).trimEnd() !== exportedInner.trimEnd()) {
  throw new Error('exported body does not match the closure body')
}

// Finally: replace the closure body with the delegation.
source = source.slice(0, innerAt) + DELEGATION + source.slice(end)

writeFileSync(PATH, source)
console.log('repaired', PATH, 'bytes', source.length)
