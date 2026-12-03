// ── РЕКЛАМА › Оплати та квитанції: the owner's desk for the money ───────────
//
// One screen answers four questions about EVERY advertising payment of the site,
// whoever bought it and whichever way:
//
//   «що надійшло і що ще ні?»   GET  /api/admin/ads-payments      — the queue;
//   «що з цим платежем?»        GET  /api/admin/ads-payments/:id  — one payment,
//                               its receipt and its history;
//   «ось квитанція»             GET  /api/admin/ads-payments/:id/receipt;
//   «гроші прийшли / не прийшли» POST …/:id/confirm · …/:id/reject.
//
// IT ADDS NO PAYMENT ENGINE. A payment row is DERIVED (src/lib/adsPayments.js)
// from the two instruments the site already has — the card-transfer queue
// `paymentRequests` and the Тов-баннер order `bannerOrders` — and the decision
// is performed by the function that owns that purchase:
//
//   Тов-баннер        `performAdOrderAction()` — the same call the orders queue
//                     makes, which writes the banner, the journal row, the audit
//                     line, the buyer's notice and the Telegram message.
//   card transfer     `confirmCardPayment()` / `rejectCardPayment()` — the same
//                     two functions behind the panel's «Оплати карткою» screen:
//                     a promotion is switched on, a package or a placement is
//                     credited, an order is confirmed. No second money path.
//
// Therefore: an unpaid order cannot be switched on from here (the confirmation
// IS the payment decision, and both engines refuse a second one), no order and
// no payment can be created twice (there is no collection to create them in),
// and the amount is always the one stored with the purchase — never a number the
// interface typed.
//
// WHAT THIS MODULE DOES WRITE: one append-only journal of its own decisions,
// `adsPaymentEvents` (who, when, from → to, why). It is the history the section
// prints beside the timeline the purchase itself keeps — nothing is rewritten,
// nothing is deleted, and an order that predates the journal still shows its own
// story.
//
// Mounted ABOVE the generic `/api/:collection` guard in server.js: without that
// order `/api/admin/ads-payments` would be read as a row of a collection called
// «admin».

import { randomUUID } from 'crypto'
import { existsSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

import { findBannerOrder, performAdOrderAction } from './server-product-banner-orders.js'
// The phone of the owner: a confirmed VIP / ТОП / підняття / банер becomes ONE
// message in the notification journal, with the dedupe key of that order.
import { syncPaidAdNotifications } from './server-ad-notifications.js'
import {
  AD_PAYMENT_SOURCE,
  ADS_PAYMENT_EVENT_COLLECTION,
  adPaymentHistory,
  adPaymentIsOpen,
  adsPaymentsPayload,
  deriveAdPayments,
  findAdPayment,
  parsePaymentId,
} from './src/lib/adsPayments.js'
import { allowedReceiptType, safeReceiptPath } from './server-receipts.js'

const __dirname = dirname(fileURLToPath(import.meta.url))

/** A bank slip is not a picture on the site: it lives outside `public/`. */
const RECEIPTS_DIR = join(__dirname, 'storage', 'receipts')

/** An uploaded banner picture, on the other hand, IS public — it is shown. */
const UPLOADS_DIR = join(__dirname, 'public', 'uploads')

const EVENT_LIMIT = 20000

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback
const rowsOf = (db, key) => (Array.isArray(db?.[key]) ? db[key] : [])
const nowIso = () => new Date().toISOString()

/** The journal of THIS section — append-only, one row per decision. */
function appendPaymentEvent(db, fields = {}) {
  const row = {
    id: randomUUID(),
    paymentId: str(fields.paymentId),
    source: str(fields.source),
    recordId: str(fields.recordId),
    orderId: str(fields.orderId),
    orderNumber: str(fields.orderNumber),
    serviceKey: str(fields.serviceKey),
    action: str(fields.action),
    fromStatus: str(fields.fromStatus),
    toStatus: str(fields.toStatus),
    actor: str(fields.actor, 'admin'),
    reason: str(fields.reason).slice(0, 500),
    at: str(fields.at, nowIso()),
  }
  db[ADS_PAYMENT_EVENT_COLLECTION] = [...rowsOf(db, ADS_PAYMENT_EVENT_COLLECTION), row].slice(
    -EVENT_LIMIT,
  )
  return row
}

/**
 * The routes.
 *
 * `deps` is the set of helpers server.js already owns: reading and writing
 * db.json, the admin guard, the rate limiter and the two card-payment decisions.
 * Nothing is re-implemented here.
 */
export function registerAdsPaymentRoutes(app, deps = {}) {
  const readDb = () => (typeof deps.readDb === 'function' ? deps.readDb() : {})
  const writeDb = (db) => {
    if (typeof deps.writeDb === 'function') deps.writeDb(db)
  }
  const limit = (name, count, windowMs) =>
    typeof deps.limiter === 'function'
      ? deps.limiter({ name, limit: count, windowMs })
      : (_req, _res, next) => next()

  const readLimit = limit('ads-payments-read', 300, 5 * 60 * 1000)
  const actionLimit = limit('ads-payments-action', 90, 5 * 60 * 1000)

  /** The owner's door. A visitor's session is not one — it is the admin token. */
  const isOwner = (req, res) => {
    if (typeof deps.isAuthed === 'function' && deps.isAuthed(req)) return true
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }

  const queryOf = (req) => ({
    q: req.query?.q || req.query?.search || '',
    service: req.query?.service || '',
    status: req.query?.status || '',
    from: req.query?.from || '',
    to: req.query?.to || '',
  })

  // -------------------------------------------------------------------------
  // The queue
  // -------------------------------------------------------------------------
  app.get('/api/admin/ads-payments', readLimit, (req, res) => {
    if (!isOwner(req, res)) return
    res.set('Cache-Control', 'no-store')
    res.json(adsPaymentsPayload(readDb(), queryOf(req)))
  })

  // -------------------------------------------------------------------------
  // The slip — before `/:id`, so «receipt» is never read as a payment id
  // -------------------------------------------------------------------------
  app.get('/api/admin/ads-payments/:id/receipt', readLimit, (req, res) => {
    if (!isOwner(req, res)) return

    const db = readDb()
    const payment = findAdPayment(deriveAdPayments(db), req.params.id)
    if (!payment) return res.status(404).json({ error: 'Платіж не знайдено' })
    if (!payment.receipt) return res.status(404).json({ error: 'Квитанції ще немає' })

    // Two homes, one answer: an order's slip sits in `storage/receipts` and is
    // never public; a card payment's slip is an uploaded file the site already
    // keeps in `public/uploads`. Both are read through the same guarded door.
    const stored = payment.receipt.fileName
      ? safeReceiptPath(RECEIPTS_DIR, payment.receipt.fileName)
      : payment.receipt.url
        ? safeReceiptPath(UPLOADS_DIR, String(payment.receipt.url).split('/').pop())
        : null

    if (!stored || !existsSync(stored)) {
      return res.status(404).json({ error: 'Файл квитанції не знайдено' })
    }

    res.set('Cache-Control', 'private, no-store')
    res.set(
      'Content-Type',
      allowedReceiptType(payment.receipt.mimeType) || 'application/octet-stream',
    )
    res.set(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(payment.receipt.name || 'receipt')}"`,
    )
    res.sendFile(stored)
  })

  // -------------------------------------------------------------------------
  // One payment — with its slip and the whole history of its states
  // -------------------------------------------------------------------------
  app.get('/api/admin/ads-payments/:id', readLimit, (req, res) => {
    if (!isOwner(req, res)) return

    const db = readDb()
    const payment = findAdPayment(deriveAdPayments(db), req.params.id)
    if (!payment) return res.status(404).json({ error: 'Платіж не знайдено' })

    res.set('Cache-Control', 'no-store')
    res.json({
      now: nowIso(),
      payment,
      history: adPaymentHistory(db, payment),
    })
  })

  // -------------------------------------------------------------------------
  // The two decisions
  //
  // ONE implementation each, reached through the function that owns the purchase
  // — and then the answer is recomposed from a fresh read, so the screen is
  // redrawn from what the database really holds instead of what we think we did.
  // -------------------------------------------------------------------------
  const decide = (decision) => (req, res) => {
    if (!isOwner(req, res)) return

    const wanted = str(req.params.id)
    const parsed = parsePaymentId(wanted)
    if (!parsed) return res.status(404).json({ error: 'Платіж не знайдено' })

    const db = readDb()
    const payment = findAdPayment(deriveAdPayments(db), wanted)
    if (!payment) return res.status(404).json({ error: 'Платіж не знайдено' })

    const reason = str(req.body?.reason || req.body?.note).slice(0, 500)

    // A refusal without a reason is worthless to the buyer: he would see «ні» and
    // no way to fix it. So the reason is required BEFORE anything is written.
    if (decision === 'rejected' && !reason) {
      return res.status(400).json({ error: 'Вкажіть причину відхилення — покупець має знати, чому ні' })
    }
    if (!adPaymentIsOpen(payment)) {
      return res.status(400).json({ error: 'Цей платіж уже опрацьовано' })
    }

    const fromStatus = payment.status
    let moved = null

    if (parsed.source === AD_PAYMENT_SOURCE.bannerOrder) {
      const order = findBannerOrder(db, parsed.recordId)
      if (!order) return res.status(404).json({ error: 'Замовлення не знайдено' })

      moved = performAdOrderAction(
        db,
        order,
        decision === 'confirmed' ? 'confirm_payment' : 'reject',
        reason,
      )
    } else {
      const decideCard = decision === 'confirmed' ? deps.confirmCardPayment : deps.rejectCardPayment
      if (typeof decideCard !== 'function') {
        return res.status(500).json({ error: 'Оплату карткою не налаштовано' })
      }
      const request = rowsOf(db, 'paymentRequests').find(
        (row) => String(row.id) === parsed.recordId,
      )
      if (!request) return res.status(404).json({ error: 'Платіж не знайдено' })

      moved = decideCard(db, request, { note: reason })
    }

    if (!moved || moved.error) {
      return res.status(400).json({ error: moved?.error || 'Дію не виконано' })
    }

    appendPaymentEvent(db, {
      paymentId: payment.id,
      source: parsed.source,
      recordId: parsed.recordId,
      orderId: payment.source === AD_PAYMENT_SOURCE.bannerOrder ? payment.recordId : '',
      orderNumber: payment.orderNumber,
      serviceKey: payment.serviceKey,
      action: decision,
      fromStatus,
      toStatus: decision,
      actor: 'admin',
      reason,
      at: nowIso(),
    })

    // One write, at the end: a step that refuses leaves nothing half-applied.
    writeDb(db)

    // The money has just been confirmed. The advertising notifications are told
    // at once instead of waiting for the next scan tick: `syncPaidAdNotifications`
    // is idempotent, so a payment decided twice (refused above) or a repeat of
    // this call cannot produce a second message — the journal's dedupe key is
    // the order's own id.
    try {
      syncPaidAdNotifications({ readDb, writeDb })
    } catch (err) {
      console.error('[ads-payments] advertising notice failed:', err?.message || err)
    }

    const fresh = readDb()
    const decided = findAdPayment(deriveAdPayments(fresh), wanted)
    res.json({
      ...adsPaymentsPayload(fresh, req.body?.filters || queryOf(req)),
      decided: decided
        ? { payment: decided, history: adPaymentHistory(fresh, decided) }
        : null,
      decidedStatus: decision,
    })
  }

  app.post('/api/admin/ads-payments/:id/confirm', actionLimit, decide('confirmed'))
  app.post('/api/admin/ads-payments/:id/reject', actionLimit, decide('rejected'))
}

export default registerAdsPaymentRoutes
