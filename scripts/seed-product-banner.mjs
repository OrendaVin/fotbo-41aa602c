// Готує сховище «Тов-баннер» — РЕКЛАМА › Тов-баннер.
//
//   node scripts/seed-product-banner.mjs
//
// ОДНА КОЛЕКЦІЯ, ЖОДНОГО ВИГАДАНОГО БАНЕРА. Скрипт лише створює `productBanners`
// як порожній список. Демонстраційного банера він не додає: оголошення, вигадане
// міграцією, показувалося б на сторінках реальних оголошень і виглядало б як
// кампанія, яку ніхто не купував. Перший банер створює власник у панелі, а до
// того часу рекламне місце просто не з'являється на сторінці.
//
// ІДЕМПОТЕНТНИЙ: другий запуск повідомляє «без змін» і нічого не пише. Наявні
// рядки не змінюються — ні їхні зображення, ні посилання, ні строк показу.
//
// Запускати можна скільки завгодно разів.

import { readFileSync, writeFileSync, renameSync } from 'fs'

import {
  PRODUCT_BANNER_COLLECTION,
  isProductBannerLive,
  normalizeProductBanner,
  productBannerStatus,
  productBannerSummary,
} from '../src/lib/productBanner.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))

const changes = []

if (!Array.isArray(db[PRODUCT_BANNER_COLLECTION])) {
  db[PRODUCT_BANNER_COLLECTION] = []
  changes.push(`створено порожню колекцію ${PRODUCT_BANNER_COLLECTION}`)
}

const rows = (Array.isArray(db[PRODUCT_BANNER_COLLECTION]) ? db[PRODUCT_BANNER_COLLECTION] : [])
  .map(normalizeProductBanner)
  .filter((banner) => banner.id)

if (changes.length) {
  const temp = `${DB_PATH}.tmp`
  writeFileSync(temp, JSON.stringify(db, null, 2))
  renameSync(temp, DB_PATH)
}

// ---------------------------------------------------------------------------
// Звіт
// ---------------------------------------------------------------------------

const now = Date.now()
const counts = { active: 0, scheduled: 0, disabled: 0, expired: 0 }
rows.forEach((banner) => {
  counts[productBannerStatus(banner, now)] += 1
})

const live = rows.find((banner) => isProductBannerLive(banner, now)) || null

console.log('Тов-баннер — рекламне місце на сторінці оголошення')
console.log(
  `  банерів у базі: ${rows.length} (показується ${counts.active}, заплановано ${counts.scheduled}, вимкнено ${counts.disabled}, термін минув ${counts.expired})`,
)
if (live) {
  const summary = productBannerSummary(live, now)
  console.log(`  зараз у місці: «${summary.name}» — до ${summary.endsAtLabel} (лишилось ${summary.daysLeft} дн.)`)
} else {
  console.log('  зараз у місці: нічого — рекламний блок на сторінці не показується')
}
console.log(changes.length ? `Змінено: ${changes.join('; ')}` : 'Без змін — усе вже на місці')
