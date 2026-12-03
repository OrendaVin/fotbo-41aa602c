// Ціни для вікна просування — з реального прайсу власника (db.json), без сервера.
import { readFileSync } from 'fs'
import { loadPromotionPricing } from '../server-promo-pricing.js'

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const { state } = loadPromotionPricing(db)
const settings = { ...(db.promotionSettings?.[0] || {}) }

const { tierOffers } = await import('../src/lib/tierPricing.js')
const rows = tierOffers(settings, { services: state.services, tariffs: state.tariffs }, null)

for (const row of rows) {
  console.log(`${row.id.toUpperCase()} · ${row.enabled ? 'у продажу' : 'вимкнено'} · ${row.where}`)
  console.log('  терміни:', row.tariffs.map((t) => `${t.durationLabel} — ${t.priceLabel}`).join(' | ') || '—')
}
const buyable = rows.filter((r) => r.onSale)
console.log('\nВікно покаже варіантів:', buyable.length, '+ «Без просування»')
