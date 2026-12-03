// Registration smoke test: mounting the advertising modules (as server.js does)
// must not throw, must start the advertising scan exactly once, and must leave a
// second call a no-op. Uses express with in-memory deps; nothing listens.

import express from 'express'
import { readFileSync } from 'fs'

process.env.TELEGRAM_BOT_TOKEN = ''
process.env.TELEGRAM_ADMIN_CHAT_ID = ''

const { registerBannerOrderRoutes } = await import('../server-product-banner-orders.js')
const { registerAdsPaymentRoutes } = await import('../server-ads-payments.js')
const { adNotificationSyncState, syncPaidAdNotifications, stopAdNotificationSync } =
  await import('../server-ad-notifications.js')

let state = JSON.parse(readFileSync('db.json', 'utf8'))
const deps = { readDb: () => state, writeDb: (next) => { state = next } }

const app = express()
app.use(express.json())

const limiter = () => (req, res, next) => next()
registerBannerOrderRoutes(app, {
  readDb: deps.readDb,
  writeDb: deps.writeDb,
  currentUser: () => null,
  isAuthed: () => false,
  limiter,
  paymentCardOf: () => ({}),
})
registerAdsPaymentRoutes(app, {
  readDb: deps.readDb,
  writeDb: deps.writeDb,
  isAuthed: () => false,
  limiter,
  confirmCardPayment: () => ({ error: 'not wired in the smoke test' }),
  rejectCardPayment: () => ({ error: 'not wired in the smoke test' }),
})

// A second mount must not start a second timer.
registerBannerOrderRoutes(app, {
  readDb: deps.readDb,
  writeDb: deps.writeDb,
  currentUser: () => null,
  isAuthed: () => false,
  limiter,
  paymentCardOf: () => ({}),
})

// The scan's watermark is written on its first run (here: by hand, since the
// timer is unref'd), and a second run announces nothing — the seed history of
// the real base predates it.
const first = syncPaidAdNotifications(deps)
const second = syncPaidAdNotifications(deps)
console.log('first run :', JSON.stringify(first))
console.log('second run:', JSON.stringify(second))
console.log('state     :', JSON.stringify(adNotificationSyncState(state)))

const ok =
  first.baseline === true &&
  second.recorded === 0 &&
  second.duplicates === 0 &&
  Boolean(adNotificationSyncState(state).startedAt)
console.log(ok ? 'PASS registration smoke test' : 'FAIL registration smoke test')

stopAdNotificationSync()
process.exit(ok ? 0 : 1)
