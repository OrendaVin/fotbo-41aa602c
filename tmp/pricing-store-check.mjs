// Checks the price-list store in isolation: its own express app, its own copy
// of db.json. Nothing here touches the real database.
//
//   node tmp/pricing-store-check.mjs

import express from 'express'
import { readFileSync, writeFileSync, copyFileSync } from 'fs'

import { registerPromotionPricingRoutes } from '../server-promo-pricing.js'
import { priceOf, pricingServicesOf, tariffsFor } from '../src/lib/promotionPricing.js'

const TMP_DB = 'tmp/pricing-check-db.json'
const TOKEN = 'test-token'

// A database WITHOUT the price list, so the lazy seeding is exercised first.
const source = JSON.parse(readFileSync('db.json', 'utf8'))
delete source.promotionPricing
delete source.promotionTariffs
delete source.promotionPriceHistory
writeFileSync(TMP_DB, JSON.stringify(source, null, 2))

const readDb = () => JSON.parse(readFileSync(TMP_DB, 'utf8'))
const writeDb = (db) => writeFileSync(TMP_DB, JSON.stringify(db, null, 2))

const app = express()
app.use(express.json())
registerPromotionPricingRoutes(app, {
  readDb,
  writeDb,
  isAuthed: (req) => String(req.headers.authorization || '') === `Bearer ${TOKEN}`,
})

const server = app.listen(3987)
const base = 'http://127.0.0.1:3987/api'

const call = async (path, { method = 'GET', body, auth = false } = {}) => {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(auth ? { Authorization: `Bearer ${TOKEN}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok, extra })
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}

try {
  // 1 — lazy seed on the first public read
  const publicFirst = await call('/promotion-pricing')
  check('публічний читач отримує ціни без токена', publicFirst.status === 200)
  check('шість послуг', publicFirst.data?.services?.length === 6, String(publicFirst.data?.services?.length))
  check('двадцять сім тарифів', publicFirst.data?.tariffs?.length === 27, String(publicFirst.data?.tariffs?.length))
  const tv = (publicFirst.data?.tariffs || []).filter((row) => row.serviceCode === 'tv_banner')
  check(
    'тов-баннер має 1, 2, 3, 4, 5, 15 і 30 днів',
    JSON.stringify(tv.map((row) => row.days)) === JSON.stringify([1, 2, 3, 4, 5, 15, 30]),
    tv.map((row) => `${row.days}:${row.price}`).join(' '),
  )

  const seeded = readDb()
  check('сід записав обидві колекції', seeded.promotionPricing?.length === 6 && seeded.promotionTariffs?.length === 27)
  check('журнал цін створено порожнім', Array.isArray(seeded.promotionPriceHistory) && seeded.promotionPriceHistory.length === 0)

  // 2 — writes are guarded
  const unauth = await call('/admin/promotion-pricing', {
    method: 'PUT',
    body: { services: [], tariffs: [] },
  })
  check('запис без токена відхилено', unauth.status === 401, String(unauth.status))
  const unauthRead = await call('/admin/promotion-pricing')
  check('адмінське читання без токена відхилено', unauthRead.status === 401, String(unauthRead.status))

  // 3 — one service, saved on its own
  const beforeOthers = JSON.stringify(
    (await call('/promotion-pricing')).data?.tariffs.filter((row) => row.serviceCode !== 'vip'),
  )
  const patchVip = await call('/admin/promotion-pricing/vip', {
    method: 'PATCH',
    auth: true,
    body: { tariffs: [{ days: 3, price: 79 }, { days: 7, price: 199 }, { days: 14, price: 249 }, { days: 30, price: 449 }] },
  })
  check('VIP збережено окремо', patchVip.status === 200, String(patchVip.status))
  check(
    'нова ціна VIP 7 днів = 199 ₴',
    patchVip.data?.tariffs.find((row) => row.id === 'vip-7')?.price === 199,
  )
  const afterOthers = JSON.stringify(
    patchVip.data?.tariffs.filter((row) => row.serviceCode !== 'vip'),
  )
  check('інші послуги не змінились', beforeOthers === afterOthers)

  // 4 — the journal
  const adminRead = await call('/admin/promotion-pricing', { auth: true })
  check(
    'журнал зафіксував зміну ціни',
    adminRead.data?.history?.some((row) => row.serviceCode === 'vip' && row.days === 7 && row.oldPrice === 149 && row.newPrice === 199),
  )
  const audit = readDb().auditLog || []
  check(
    'запис у журналі дій адміністратора',
    audit.some((row) => row.action === 'advertising_prices_saved' && row.entityId === 'vip'),
    audit[audit.length - 1]?.details,
  )

  // 5 — saving the same numbers writes no second history line
  const again = await call('/admin/promotion-pricing/vip', {
    method: 'PATCH',
    auth: true,
    body: { tariffs: [{ days: 3, price: 79 }, { days: 7, price: 199 }, { days: 14, price: 249 }, { days: 30, price: 449 }] },
  })
  const historyAfterSame = readDb().promotionPriceHistory.length
  check('повторне збереження без змін не пише журнал', historyAfterSame === 1, String(historyAfterSame))
  check('стан повернувся тим самим', again.status === 200)

  // 6 — the fixed set of the «тов-баннер» is enforced
  const badTv = await call('/admin/promotion-pricing/tv_banner', {
    method: 'PATCH',
    auth: true,
    body: { tariffs: [{ days: 7, price: 700 }] },
  })
  check('тов-баннер відхиляє строк 7 днів', badTv.status === 400, badTv.data?.error)
  check(
    'після відмови сім строків на місці',
    (readDb().promotionTariffs || []).filter((row) => row.serviceCode === 'tv_banner').length === 7,
  )

  // 7 — a duplicate length is refused, never stored twice
  const dup = await call('/admin/promotion-pricing/top', {
    method: 'PATCH',
    auth: true,
    body: { tariffs: [{ days: 7, price: 79 }, { days: 7, price: 89 }] },
  })
  check('дубль строку відхилено', dup.status === 400, dup.data?.error)

  // 8 — a price outside the range is refused
  const negative = await call('/admin/promotion-pricing/top', {
    method: 'PATCH',
    auth: true,
    body: { tariffs: [{ days: 7, price: -5 }] },
  })
  check('від’ємна ціна відхилена', negative.status === 400, negative.data?.error)

  // 9 — switching a service off hides it from the buyer, not from the panel
  const off = await call('/admin/promotion-pricing/bump', {
    method: 'PATCH',
    auth: true,
    body: { enabled: false },
  })
  check('підняття вимкнено', off.data?.services.find((row) => row.code === 'bump')?.enabled === false)
  check('вимкнена послуга не має ціни для покупця', priceOf(off.data, 'bump', 7) === null)
  check('увімкнена сусідня послуга жива', priceOf(off.data, 'top', 7) === 79, String(priceOf(off.data, 'top', 7)))
  await call('/admin/promotion-pricing/bump', {
    method: 'PATCH',
    auth: true,
    body: {
      enabled: true,
      tariffs: [
        { days: 1, price: 25 },
        { days: 3, price: 49 },
        { days: 7, price: 99 },
        { days: 14, price: 169 },
        { days: 30, price: 299 },
      ],
    },
  })

  // 10 — removing a length removes it from sale, adding one adds it
  const addTen = await call('/admin/promotion-pricing/highlight', {
    method: 'PATCH',
    auth: true,
    body: {
      tariffs: [
        { days: 3, price: 39 },
        { days: 7, price: 59 },
        { days: 10, price: 79 },
        { days: 30, price: 179 },
      ],
    },
  })
  check(
    'новий строк 10 днів додано',
    addTen.data?.tariffs.some((row) => row.serviceCode === 'highlight' && row.days === 10 && row.price === 79),
  )
  check(
    'прибраний строк 14 днів зник',
    !addTen.data?.tariffs.some((row) => row.serviceCode === 'highlight' && row.days === 14),
  )

  // 11 — the whole list in one PUT, and the response has no duplicate keys
  const state = await call('/promotion-pricing')
  const put = await call('/admin/promotion-pricing', {
    method: 'PUT',
    auth: true,
    body: {
      services: state.data.services.map((row) => ({ code: row.code, enabled: true })),
      tariffs: state.data.tariffs.map((row) => ({
        serviceCode: row.serviceCode,
        days: row.days,
        price: row.serviceCode === 'vip' && row.days === 7 ? 209 : row.price,
        active: row.active,
      })),
    },
  })
  check('повне збереження прийнято', put.status === 200, String(put.status))
  const ids = put.data?.tariffs.map((row) => row.id) || []
  check('жодного дубля в переліку', new Set(ids).size === ids.length, `${ids.length} рядків`)

  // 12 — the store is what the screens read
  const finalState = await call('/promotion-pricing')
  const services = pricingServicesOf(finalState.data)
  check('шість послуг із цінами', services.length === 6 && services.every((row) => row.onSale))
  check('VIP 7 днів = 209 ₴', priceOf(finalState.data, 'vip', 7) === 209, String(priceOf(finalState.data, 'vip', 7)))
  check('ТОП 7 днів = 79 ₴', priceOf(finalState.data, 'top', 7) === 79, String(priceOf(finalState.data, 'top', 7)))
  check(
    'VIP має чотири строки, тов-баннер сім',
    tariffsFor(finalState.data, 'vip').length === 4 && tariffsFor(finalState.data, 'tv_banner').length === 7,
  )

  // 13 — nothing else in the database was touched
  const after = readDb()
  const touched = ['promotionPricing', 'promotionTariffs', 'promotionPriceHistory', 'auditLog']
  const untouched = Object.keys(source).filter(
    (key) => !touched.includes(key) && JSON.stringify(source[key]) !== JSON.stringify(after[key]),
  )
  check('інші колекції не змінені', untouched.length === 0, untouched.join(', '))
} finally {
  server.close()
}

const failed = results.filter((row) => !row.ok)
console.log(`\n${results.length - failed.length}/${results.length} перевірок пройдено`)
if (failed.length) {
  console.log('ПРОВАЛЕНО:', failed.map((row) => row.name).join(' · '))
  process.exitCode = 1
}
