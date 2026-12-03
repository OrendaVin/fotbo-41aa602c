// ── THE SETTINGS OF «БАНЕРНА РЕКЛАМА» — one honest read of the whole section ─
//
// The section has five tabs, and before an owner changes anything he needs the
// same four answers every time: may I take money at all, what file may I upload,
// where do banners stand, and what is waiting for me. Those answers already live
// in four different modules — the requisites row, the form's limits, the place
// registry and the banner/order collections. This module puts them in ONE answer
// so no screen has to assemble a second, slightly different truth:
//
//   GET /api/admin/banner-ad-settings        admin   the section's settings + station
//
// IT IS A READ. Nothing is written here: not a requisite, not a limit, not a
// place, not a banner, not an order. The money itself is written by
// server-banner-payment-settings.js, which owns `bannerPaymentSettings` and its
// journal; the banners by server-banner-form.js; the places by
// server-ad-slots-registry.js. This file only reports what those wrote — which is
// exactly why it can never become a second system of record.
//
// WHAT IT DELIBERATELY DOES NOT DO. It does not create the requisites row when it
// is missing (`readBannerPaymentRow` is a read, not a seed), so opening a status
// screen cannot be the thing that copies a card number into a log. It also does
// not print the card: the panel already has a tab for the full number, and a
// summary is a place where a full number has no business being.
//
// VIP/ТОП, the tariff invoice's `paymentSettings`, the top-up's `topupSettings`,
// the catalog and the price list are not read or touched: banner advertising is
// its own money and this module says nothing about the others.

import {
  BANNER_PAYMENT_CURRENCY,
  BANNER_PAYMENT_HISTORY_COLLECTION,
  BANNER_PAYMENT_SETTINGS_COLLECTION,
  BANNER_PAYMENT_SETTINGS_ID,
  BANNER_SERVICE_NAME,
  bannerPaymentChangeSummary,
  bannerPaymentStatus,
  maskCardNumber,
  normalizeBannerPaymentSettings,
} from './src/lib/bannerPaymentSettings.js'
import {
  BANNER_COLLECTION,
  BANNER_HISTORY_COLLECTION,
  BANNER_STATUS,
  BANNER_STATUS_LIST,
  FORM_SETTINGS_COLLECTION,
  allowedTypesLabel,
  bannerStatus,
  bannerStatusLabel,
  formSettings,
} from './src/lib/bannerSchedule.js'
import {
  BANNER_ORDER_COLLECTION,
  BANNER_ORDER_STATUS_LABELS,
  bannerOrderPaymentState,
  bannerOrderStatus,
} from './src/lib/bannerOrder.js'
import { buildAdSlotRegistry } from './src/lib/adSlotRegistry.js'
import { summarizeSlotSizes } from './src/lib/bannerSize.js'
import { isValidUaPhone } from './src/lib/format.js'

/** The collections this module REPORTS on. It writes none of them. */
export const BANNER_AD_SETTINGS_SOURCES = {
  payments: BANNER_PAYMENT_SETTINGS_COLLECTION,
  paymentHistory: BANNER_PAYMENT_HISTORY_COLLECTION,
  uploads: FORM_SETTINGS_COLLECTION,
  banners: BANNER_COLLECTION,
  bannerHistory: BANNER_HISTORY_COLLECTION,
  orders: BANNER_ORDER_COLLECTION,
}

/** The most recent journal lines the section's head shows. */
export const BANNER_AD_RECENT_CHANGES = 5

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const listOf = (db, key) => (Array.isArray(db?.[key]) ? db[key] : [])
const text = (value) => (value == null ? '' : String(value).trim())
const countBy = (rows, keyOf) =>
  rows.reduce((acc, row) => {
    const key = text(keyOf(row)) || 'unknown'
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})

/**
 * Everything the section's head needs, from ONE read of the database.
 *
 * Pure: it never writes, never seeds and never judges a value it was not given.
 * `now` is passed in, so the same database read twice in one request cannot
 * disagree with itself about what is live.
 */
export function bannerAdSettingsOf(db = {}, { now = Date.now() } = {}) {
  const database = isPlainObject(db) ? db : {}

  // ── The money: what the buyer would be shown right now ────────────────────
  const paymentRows = listOf(database, BANNER_PAYMENT_SETTINGS_COLLECTION)
  const paymentRow =
    paymentRows.find((row) => text(row?.id) === BANNER_PAYMENT_SETTINGS_ID) || paymentRows[0] || null
  const payments = normalizeBannerPaymentSettings(paymentRow)
  const paymentStatus = bannerPaymentStatus(payments)
  const paymentHistory = listOf(database, BANNER_PAYMENT_HISTORY_COLLECTION)

  // ── The form: which files may be uploaded ────────────────────────────────
  const uploads = formSettings(listOf(database, FORM_SETTINGS_COLLECTION)[0] || {})

  // ── The places: where a banner can stand ─────────────────────────────────
  const registry = buildAdSlotRegistry({ rows: listOf(database, 'adSlots') })

  // ── The banners: what the owner decided and what the clock says ──────────
  const bannerRows = listOf(database, BANNER_COLLECTION)
  const bannerStatuses = bannerRows.map((row) => bannerStatus(row, now))
  const bannerCounts = {}
  BANNER_STATUS_LIST.forEach((entry) => {
    bannerCounts[entry.id] = bannerStatuses.filter((status) => status === entry.id).length
  })

  // ── The orders: what is waiting for money, and can we reach the buyer ────
  const orderRows = listOf(database, BANNER_ORDER_COLLECTION)
  const orderStatuses = orderRows.map((row) => bannerOrderStatus(row, now))
  const paymentStates = orderRows.map((row) => bannerOrderPaymentState(row))
  const contactable = orderRows.filter(
    (row) => text(row?.customerName) && (isValidUaPhone(row?.phone) || text(row?.email).includes('@'))
  ).length
  const withReceipt = orderRows.filter((row) => Boolean(text(row?.receipt?.url) || text(row?.receiptUrl)))
    .length

  return {
    service: { name: BANNER_SERVICE_NAME, currency: BANNER_PAYMENT_CURRENCY },

    payments: {
      enabled: paymentStatus.open,
      status: paymentStatus,
      // Never the number itself: «•••• 1005» is enough to see WHICH card is set.
      cardMask: maskCardNumber(payments.cardNumber),
      recipientName: payments.recipientName,
      bankName: payments.bankName,
      hasCard: Boolean(text(payments.cardNumber)),
      updatedAt: payments.updatedAt,
      updatedBy: payments.updatedBy,
      historyTotal: paymentHistory.length,
      recent: paymentHistory
        .slice()
        .sort((a, b) => String(b?.changedAt || '').localeCompare(String(a?.changedAt || '')))
        .slice(0, BANNER_AD_RECENT_CHANGES)
        .map((entry) => ({
          id: text(entry?.id),
          // The journal stores both the login and the name: the name is what a
          // person reads, the login still answers «хто» after a rename.
          actorName: text(entry?.adminName) || 'Адміністратор',
          actorLogin: text(entry?.adminLogin) || 'admin',
          at: text(entry?.changedAt),
          // The sentence the journal itself writes — not a second wording of it.
          label: bannerPaymentChangeSummary(entry),
          fields: (Array.isArray(entry?.labels) ? entry.labels : []).map(text),
        })),
    },

    uploads: {
      allowedMimeTypes: uploads.allowedMimeTypes,
      allowedTypesLabel: allowedTypesLabel(uploads),
      maxFileSizeMb: uploads.maxFileSizeMb,
      minImageWidth: uploads.minImageWidth,
      historyLimit: uploads.historyLimit,
    },

    places: {
      ...registry.summary,
      sizes: summarizeSlotSizes(registry.slots),
    },

    banners: {
      total: bannerRows.length,
      live: bannerCounts[BANNER_STATUS.ACTIVE] || 0,
      byStatus: BANNER_STATUS_LIST.map((entry) => ({
        id: entry.id,
        label: bannerStatusLabel(entry.id, uploads),
        count: bannerCounts[entry.id] || 0,
      })),
      historyTotal: listOf(database, BANNER_HISTORY_COLLECTION).length,
    },

    orders: {
      total: orderRows.length,
      byStatus: Object.keys(BANNER_ORDER_STATUS_LABELS).map((id) => ({
        id,
        label: BANNER_ORDER_STATUS_LABELS[id],
        count: orderStatuses.filter((status) => status === id).length,
      })),
      awaitingPayment: paymentStates.filter((state) => state === 'unpaid').length,
      awaitingReview: paymentStates.filter((state) => state === 'review').length,
      paid: paymentStates.filter((state) => state === 'paid').length,
      receipts: withReceipt,
      // How many buyers left a name AND a way to reach them — the number task 8's
      // contact block exists to make true.
      contactable,
      contactsMissing: orderRows.length - contactable,
      byPaymentState: countBy(orderRows, (row) => bannerOrderPaymentState(row)),
    },

    sources: BANNER_AD_SETTINGS_SOURCES,
    now: new Date(now).toISOString(),
    generatedAt: new Date().toISOString(),
  }
}

/**
 * Mount the read. Registered ABOVE the generic `/api/:collection` guard in
 * server.js, or `/api/admin/…` would never be reached by this route at all.
 */
export function registerBannerAdSettingsRoutes(app, dependencies = {}) {
  const deps = dependencies || {}
  if (typeof deps.readDb !== 'function') {
    throw new Error('registerBannerAdSettingsRoutes: readDb is required')
  }

  const readLimit =
    typeof deps.limiter === 'function'
      ? deps.limiter({ name: 'banner-ad-settings', limit: 180, windowMs: 5 * 60 * 1000 })
      : (_req, _res, next) => next()

  app.get('/api/admin/banner-ad-settings', readLimit, (req, res) => {
    if (typeof deps.isAuthed === 'function' && !deps.isAuthed(req)) {
      return res.status(401).json({ error: 'Сесія панелі завершилася — увійдіть у панель ще раз.' })
    }
    try {
      res.set('Cache-Control', 'no-store')
      res.json(bannerAdSettingsOf(deps.readDb()))
    } catch (error) {
      console.error('[banner-ad-settings] не вдалося зібрати налаштування розділу', error)
      res.status(500).json({ error: 'Не вдалося прочитати налаштування банерної реклами.' })
    }
  })
}
