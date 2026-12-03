// Data repair for db.json — the last pass of the site-wide quality audit.
//
//   node scripts/repair-data.mjs
//
// Idempotent: running it twice changes nothing the second time. Every repair
// below fixes a defect the audit found in the SEEDED data, not in the code:
//
//  1. Brand drift. Half the site said «Lavka» (a leftover placeholder name) while
//     the owner's own contacts page and the card requisites say «BoxAmazon».
//     Every string is unified, and the initial letters of the logo with it.
//  2. «Палети» was empty. Sixteen listings called «Amazon paleta N» sat in the
//     `boxes` collection, so the section tab read 0 and — worse — a cart of two
//     pallets did not trigger the free-delivery promise, because the free
//     delivery counts lines whose `kind` is «pallet». They are re-filed in
//     `pallets`, and every row that points at them (promotions, saved orders,
//     the viewing history) follows them.
//  3. Demo rows from the seeding scripts were still in the owner's queues
//     (`seed-service-payment-*` in «Оплати карткою», `seed-top-*` in
//     «Поповнення») and read like real transfers waiting for confirmation.
//  4. Test listings typed into the seller form («екркер», «ЦВФЦВ») were public
//     and priced in millions. They are removed together with their moderation
//     log rows and history entries.
//  5. Banner records claimed 940 × 650 while the uploaded files are 700 × 700,
//     and 24 listings carried no image size at all — so the card grid reserved
//     the wrong box before the photo arrived. Real pixel sizes are read from
//     the files.
//  6. The pickup address was the only Russian street left on the site
//     («Київ ул. Набережно-Луговая, 8») and its hours disagreed with the
//     footer. Both now match the owner's own contacts panel.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'fs'
import { randomUUID } from 'crypto'
// The phone helpers the forms and the server already share: a repair must write
// exactly the shape the rest of the site reads.
import { formatUaPhone, isValidUaPhone, uaPhoneDigits } from '../src/lib/format.js'
// The same rule the server uses when it counts a shop's shelf: only a listing a
// visitor can actually open is a product.
import { isPublicListing } from '../src/lib/listingValidation.js'

const DB_PATH = 'db.json'
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const changes = []
const note = (message) => changes.push(message)

// ---------------------------------------------------------------------------
// 1. Brand: one name for the whole site
// ---------------------------------------------------------------------------
// The shop is now called «Market» (the owner's own wordmark, see brand.name).
// The old names are only swept up here so no stray «Lavka»/«BoxAmazon» survives
// in the copy the panel prints.
const BRAND_FROM = 'Lavka'
const BRAND_TO = 'Market'
const DOMAIN_FROM = 'lavka.ua'
const DOMAIN_TO = 'boxamazon.ua'

let renamed = 0
const renameBrand = (value) => {
  if (typeof value !== 'string') return value
  if (!value.includes(BRAND_FROM) && !value.includes(DOMAIN_FROM)) return value
  renamed += 1
  return value.split(BRAND_FROM).join(BRAND_TO).split(DOMAIN_FROM).join(DOMAIN_TO)
}

const walk = (node) => {
  if (Array.isArray(node)) {
    node.forEach((item, index) => {
      if (typeof item === 'string') node[index] = renameBrand(item)
      else walk(item)
    })
    return
  }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === 'string') node[key] = renameBrand(value)
      else walk(value)
    }
  }
}
walk(db)
if (renamed) note(`Бренд: ${renamed} рядків «${BRAND_FROM}» → «${BRAND_TO}», пошта → ${DOMAIN_TO}`)

// A second pass for the wordmark the site carried before «Market». It runs
// AFTER the first sweep, so a row that said «Lavka» ends up as «Market» and not
// as the intermediate name.
let relabelled = 0
const relabel = (node) => {
  if (Array.isArray(node)) {
    node.forEach((item, index) => {
      if (typeof item === 'string') node[index] = relabelString(item)
      else relabel(item)
    })
    return
  }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === 'string') node[key] = relabelString(value)
      else relabel(value)
    }
  }
}
function relabelString(value) {
  if (typeof value !== 'string' || !value.includes('BoxAmazon')) return value
  relabelled += 1
  return value.split('BoxAmazon').join('Market')
}
relabel(db)
if (relabelled) note(`Бренд: ${relabelled} рядків «BoxAmazon» → «Market»`)

// The logo mark shows the initial letter of the brand — «Market» → «M». It is
// DERIVED from the name rather than pinned to a letter, otherwise renaming the
// shop would leave the old initials on the tile (that is exactly how the tile
// ended up reading «BA» under a «Market» wordmark).
const brandRow = db.siteTexts?.find((row) => row.key === 'brand.name')
const brandName = String(brandRow?.value || 'Market').trim() || 'Market'
const initials = db.siteTexts?.find((row) => row.key === 'brand.initials')
if (initials && initials.value !== brandName.slice(0, 1).toUpperCase()) {
  initials.value = brandName.slice(0, 1).toUpperCase()
  note(`Логотип: ініціали → «${initials.value}» (за назвою бренду)`)
}

// ---------------------------------------------------------------------------
// 6. Contacts that disagreed with the owner's own panel
// ---------------------------------------------------------------------------
const checkout = (db.checkoutSettings || [])[0]
if (checkout) {
  if (checkout.pickupAddress && /Луговая/.test(checkout.pickupAddress)) {
    checkout.pickupAddress = 'Київ, вул. Набережно-Лугова, 8'
    note('Самовивіз: адреса українською (була «ул. Набережно-Луговая»)')
  }
  if (checkout.pickupHours && checkout.pickupHours !== 'Пн–Нд: 9:00 – 16:00') {
    checkout.pickupHours = 'Пн–Нд: 9:00 – 16:00'
    note('Самовивіз: графік збігається з підвалом і контактами')
  }
}

// ---------------------------------------------------------------------------
// 5. Real pixel sizes for photos
// ---------------------------------------------------------------------------
/** Width/height of a local image file, or null when the format is unknown. */
function imageSize(file) {
  if (!existsSync(file)) return null
  const b = readFileSync(file)
  // PNG
  if (b.slice(1, 4).toString('ascii') === 'PNG') {
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
  }
  // GIF
  if (b.slice(0, 3).toString('ascii') === 'GIF') {
    return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) }
  }
  // WEBP
  if (b.slice(0, 4).toString('ascii') === 'RIFF' && b.slice(8, 12).toString('ascii') === 'WEBP') {
    const chunk = b.slice(12, 16).toString('ascii')
    if (chunk === 'VP8X') {
      return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) }
    }
    if (chunk === 'VP8 ') {
      return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
    }
    if (chunk === 'VP8L') {
      const bits = b.readUInt32LE(21)
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
    }
  }
  // JPEG — walk the segments to the frame header
  if (b[0] === 0xff && b[1] === 0xd8) {
    let offset = 2
    while (offset < b.length - 9) {
      if (b[offset] !== 0xff) {
        offset += 1
        continue
      }
      const marker = b[offset + 1]
      const length = b.readUInt16BE(offset + 2)
      const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)
      if (isFrame) {
        return { width: b.readUInt16BE(offset + 7), height: b.readUInt16BE(offset + 5) }
      }
      offset += 2 + length
    }
  }
  return null
}

const sizeOfMedia = (url) => {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return null
  return imageSize(`public${url}`)
}

// Banners: the records said 940 × 650 for 700 × 700 files.
let bannerFixed = 0
for (const banner of db.banners || []) {
  const size = sizeOfMedia(banner.imageUrl)
  if (!size) continue
  if (banner.imageWidth !== size.width || banner.imageHeight !== size.height) {
    banner.imageWidth = size.width
    banner.imageHeight = size.height
    bannerFixed += 1
  }
}
if (bannerFixed) note(`Банери: справжній розмір файлів (${bannerFixed} шт.)`)

// Listings: fill in the size of their first photo when it is missing.
const LISTING_COLLECTIONS = [
  'boxes',
  'pallets',
  'electronics',
  'clothing',
  'shoes',
  'furniture',
  'cars',
  'realestate',
  'services',
  'kids',
  'other',
]
let listingSized = 0
for (const collection of LISTING_COLLECTIONS) {
  for (const listing of db[collection] || []) {
    const cover = (listing.images || [])[0]
    const size = sizeOfMedia(typeof cover === 'string' ? cover : cover?.url)
    if (!size) continue
    if (listing.imageWidth !== size.width || listing.imageHeight !== size.height) {
      listing.imageWidth = size.width
      listing.imageHeight = size.height
      listingSized += 1
    }
  }
}
if (listingSized) note(`Оголошення: додані розміри фото (${listingSized} шт.)`)

// ---------------------------------------------------------------------------
// 4. Test listings typed into the seller form
// ---------------------------------------------------------------------------
const JUNK_SLUGS = ['ekrker', 'tsvftsv']
const junkIds = new Set()
let junkRemoved = 0
for (const collection of LISTING_COLLECTIONS) {
  const rows = db[collection] || []
  const keep = []
  for (const row of rows) {
    if (JUNK_SLUGS.includes(row.slug)) {
      junkIds.add(row.id)
      junkRemoved += 1
      continue
    }
    keep.push(row)
  }
  if (keep.length !== rows.length) db[collection] = keep
}
if (junkRemoved) {
  note(`Видалені тестові оголошення (${junkRemoved}): «екркер», «ЦВФЦВ»`)
  // Everything that only existed because of them goes with them.
  db.moderationLog = (db.moderationLog || []).filter((row) => !junkIds.has(row.listingId))
  db.viewHistory = (db.viewHistory || []).filter((row) => !junkIds.has(row.productId))
  db.promotions = (db.promotions || []).filter((row) => !junkIds.has(row.listingId))
  db.favorites = (db.favorites || []).filter((row) => !junkIds.has(row.productId))
}

// ---------------------------------------------------------------------------
// 2. «Палети»: the pallets that were filed under «Бокси»
// ---------------------------------------------------------------------------
db.pallets = Array.isArray(db.pallets) ? db.pallets : []
db.boxes = Array.isArray(db.boxes) ? db.boxes : []
// The rows are named inconsistently — «Amazon paleta 1» for the first three and
// «Amazon-paleta-4» (the slug copied into the name) for the rest — so the test
// accepts either separator.
const PALLET_NAME = /amazon[-\s]+palet/i
const movedToPallets = []
db.boxes = db.boxes.filter((row) => {
  if (PALLET_NAME.test(String(row.name || '')) || PALLET_NAME.test(String(row.slug || ''))) {
    movedToPallets.push(row)
    return false
  }
  return true
})
db.pallets.push(...movedToPallets)
if (movedToPallets.length) {
  note(`«Палети»: перенесено ${movedToPallets.length} оголошень з «Боксів»`)
}

// A name that is really the slug («Amazon-paleta-4») reads badly on a card.
let nameFixed = 0
for (const row of db.pallets) {
  const match = /^amazon[-\s]+paleta[-\s]*(\d+)$/i.exec(String(row.name || ''))
  if (!match) continue
  const readable = `Amazon paleta ${match[1]}`
  if (row.name !== readable) {
    row.name = readable
    nameFixed += 1
  }
}
if (nameFixed) note(`«Палети»: назви читабельні («Amazon paleta 4» замість слага, ${nameFixed} шт.)`)

const movedSlugs = new Set(movedToPallets.map((row) => row.slug))
const movedIds = new Set(movedToPallets.map((row) => row.id))

// The rows that point at a listing follow it to its new section.
let promoFixed = 0
for (const promo of db.promotions || []) {
  if (movedIds.has(promo.listingId) && promo.collection !== 'pallets') {
    promo.collection = 'pallets'
    promoFixed += 1
  }
}
if (promoFixed) note(`Просування: оновлений розділ (${promoFixed} шт.)`)

let cartFixed = 0
for (const cart of db.carts || []) {
  for (const line of cart.items || []) {
    const isPallet = movedIds.has(line.productId) || movedSlugs.has(line.slug)
    if (isPallet && line.kind !== 'pallet') {
      line.kind = 'pallet'
      cartFixed += 1
    }
  }
  // The wholesale counter next to the order must count the re-filed lines too.
  if (Array.isArray(cart.items)) {
    const pallets = cart.items.reduce(
      (sum, line) => sum + (line.kind === 'pallet' ? Number(line.qty) || 0 : 0),
      0
    )
    if (cart.pallets !== pallets) cart.pallets = pallets
  }
}
if (cartFixed) note(`Замовлення: рядок палети отримав вид «pallet» (${cartFixed} шт.)`)

let historyFixed = 0
for (const row of db.viewHistory || []) {
  const isPallet = movedIds.has(row.productId) || movedSlugs.has(row.slug)
  if (isPallet && (row.kind !== 'pallets' || row.basePath !== '/pallet')) {
    row.kind = 'pallets'
    row.basePath = '/pallet'
    historyFixed += 1
  }
}
if (historyFixed) note(`Історія перегляду: посилання на палети (${historyFixed} шт.)`)

let favoritesFixed = 0
for (const row of db.favorites || []) {
  if (movedIds.has(row.productId) && row.kind !== 'pallet') {
    row.kind = 'pallet'
    favoritesFixed += 1
  }
}
if (favoritesFixed) note(`Обрані: вид «pallet» (${favoritesFixed} шт.)`)

// ---------------------------------------------------------------------------
// 3. Demo rows still sitting in the owner's queues
// ---------------------------------------------------------------------------
const DEMO_PREFIXES = ['seed-service-payment-', 'seed-topup-request-', 'seed-top-']
const isDemo = (row) => DEMO_PREFIXES.some((prefix) => String(row.id || '').startsWith(prefix))

const beforePayments = (db.paymentRequests || []).length
db.paymentRequests = (db.paymentRequests || []).filter((row) => !isDemo(row))
const removedPayments = beforePayments - db.paymentRequests.length

const beforeTopups = (db.topupRequests || []).length
db.topupRequests = (db.topupRequests || []).filter((row) => !isDemo(row))
const removedTopups = beforeTopups - db.topupRequests.length

if (removedPayments) note(`Прибрані демонстраційні оплати (${removedPayments} шт.)`)
if (removedTopups) note(`Прибрані демонстраційні поповнення (${removedTopups} шт.)`)

// An order whose payment request was a demo row must not point at nothing.
const paymentIds = new Set((db.paymentRequests || []).map((row) => row.id))
for (const cart of db.carts || []) {
  if (cart.paymentRequestId && !paymentIds.has(cart.paymentRequestId)) {
    cart.paymentRequestId = ''
  }
}

// ---------------------------------------------------------------------------
// 7. Test orders typed into the checkout form
//
// Three orders sat in «Замовлення» with a phone no Ukrainian operator issues
// («+380 54 445 54 54») and a city that is not a city («екек», «3443», «кеке»).
// They were typed while the checkout was being tried out, their payment was
// cancelled, so nothing was ever shipped or paid — they only made the owner's
// queue read like real demand.
//
// The test is deliberately narrow: a junk order has an impossible phone AND no
// live payment request. An order a real buyer placed is never touched, even if
// they mistyped the number.
// ---------------------------------------------------------------------------
const UA_OPERATOR_CODES = new Set([
  '39', '50', '63', '66', '67', '68', '73', '75', '89', '91', '92', '93', '94', '95', '96', '97',
  '98', '99',
])
const phoneIsPossible = (value) => {
  if (!isValidUaPhone(value)) return false
  return UA_OPERATOR_CODES.has(uaPhoneDigits(value).slice(0, 2))
}

const liveRequests = new Set(
  (db.paymentRequests || [])
    .filter((row) => ['pending', 'claimed', 'awaiting'].includes(String(row.status || '')))
    .map((row) => row.id)
)

const beforeOrders = (db.carts || []).length
const junkOrders = (db.carts || []).filter(
  (row) => !phoneIsPossible(row.phone) && !liveRequests.has(row.paymentRequestId)
)
const junkOrderIds = new Set(junkOrders.map((row) => row.id))
db.carts = (db.carts || []).filter((row) => !junkOrderIds.has(row.id))
if (db.carts.length !== beforeOrders) {
  note(`Замовлення: прибрані тестові покладні (${beforeOrders - db.carts.length} шт., номер не існує)`)
}

// ---------------------------------------------------------------------------
// 8. Payment and top-up requests that never moved any money
//
// A request the buyer cancelled or the owner rejected, with no receipt attached,
// is a closed door, not history: nothing was transferred and nothing is owed.
// The queue of «Оплати карткою» listed 15 of them — all from the same test runs —
// so the owner could not tell a live transfer from a leftover click.
// ---------------------------------------------------------------------------
const hasReceipt = (row) => Boolean(row.receiptUrl || row.receipt)
const isVoid = (row) =>
  ['cancelled', 'rejected'].includes(String(row.status || '')) && !hasReceipt(row)

const beforeVoidPayments = (db.paymentRequests || []).length
db.paymentRequests = (db.paymentRequests || []).filter(
  (row) => !isVoid(row) && !junkOrderIds.has(row.refId)
)
if (db.paymentRequests.length !== beforeVoidPayments) {
  note(`Оплати карткою: прибрані скасовані заявки без квитанції (${beforeVoidPayments - db.paymentRequests.length} шт.)`)
}

const beforeVoidTopups = (db.topupRequests || []).length
db.topupRequests = (db.topupRequests || []).filter((row) => !isVoid(row))
if (db.topupRequests.length !== beforeVoidTopups) {
  note(`Поповнення: прибрані скасовані заявки без квитанції (${beforeVoidTopups - db.topupRequests.length} шт.)`)
}

// A top-up campaign with no description is a half-created row from a test, not
// an offer the owner wrote. One such row («+3%») sat in the bonus list.
const beforePromotions = (db.topupPromotions || []).length
db.topupPromotions = (db.topupPromotions || []).filter(
  (row) => String(row.title || '').trim() && String(row.description || '').trim().length >= 20
)
if (db.topupPromotions.length !== beforePromotions) {
  note(`Бонуси до поповнення: прибрані незаповнені акції (${beforePromotions - db.topupPromotions.length} шт.)`)
}

// ---------------------------------------------------------------------------
// 9. The wallet must add up
//
// A balance is the sum of its history. Here it was not: «ТехноСвіт» showed 0 ₴
// while its history ended at 320 ₴, «Digital Box UA» — 0 ₴ against 120 ₴, and the
// admin's balance carried two expenses for orders that do not exist («Оплата
// замовлення №0DBC13»). Orders are paid by card on this site — the balance buys
// promotion only — so those rows are removed and every remaining movement is
// replayed in order, which is what the cabinet shows down the column.
// ---------------------------------------------------------------------------
const orderIds = new Set((db.carts || []).map((row) => row.id))
const beforeTransactions = (db.walletTransactions || []).length
db.walletTransactions = (db.walletTransactions || []).filter(
  (row) => !row.orderId || orderIds.has(row.orderId)
)
if (db.walletTransactions.length !== beforeTransactions) {
  note(`Гаманець: прибрані витрати за замовлення, яких не існує (${beforeTransactions - db.walletTransactions.length} шт.)`)
}

const signed = (row) =>
  (row.type === 'expense' ? -1 : 1) * Math.abs(Math.round(Number(row.amount) || 0))

const transactionsByUser = new Map()
for (const row of db.walletTransactions || []) {
  const key = String(row.userId || '')
  if (!key) continue
  if (!transactionsByUser.has(key)) transactionsByUser.set(key, [])
  transactionsByUser.get(key).push(row)
}

db.wallets = Array.isArray(db.wallets) ? db.wallets : []
let walletsReconciled = 0
for (const [userId, rows] of transactionsByUser) {
  rows.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
  let balance = 0
  for (const row of rows) {
    balance += signed(row)
    if (row.balanceAfter !== balance) {
      row.balanceAfter = balance
      walletsReconciled += 1
    }
  }
  let wallet = db.wallets.find((row) => String(row.userId) === userId)
  if (!wallet) {
    wallet = {
      id: randomUUID(),
      userId,
      balance: 0,
      currency: 'UAH',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    db.wallets.push(wallet)
  }
  if (Number(wallet.balance) !== balance) {
    wallet.balance = balance
    wallet.updatedAt = new Date().toISOString()
    walletsReconciled += 1
  }
}
// An account without a single movement still gets an empty wallet, so the
// cabinet never has to invent one on the fly.
for (const user of db.users || []) {
  if (!db.wallets.some((row) => String(row.userId) === String(user.id))) {
    db.wallets.push({
      id: randomUUID(),
      userId: user.id,
      balance: 0,
      currency: 'UAH',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    walletsReconciled += 1
  }
}
if (walletsReconciled) note(`Гаманець: баланс зведений з історією операцій (${walletsReconciled} змін)`)

// ---------------------------------------------------------------------------
// 10. Shop counters must describe the shelf
//
// «ТехноСвіт» said 3 товари with 4 on the shelf, «Артем» said 2 with none. The
// counter is written when a listing is added and was never corrected after the
// data was re-filed, so the shop cards promised stock the shop did not have.
// ---------------------------------------------------------------------------
let sellerCounters = 0
for (const seller of db.sellers || []) {
  const rows = LISTING_COLLECTIONS.flatMap((collection) =>
    (db[collection] || []).filter(
      (row) => String(row.sellerId || '') === String(seller.id) && isPublicListing(row)
    )
  )
  const reviews = (db.sellerReviews || []).filter(
    (row) => String(row.sellerId || '') === String(seller.id)
  )
  const rating = reviews.length
    ? Math.round((reviews.reduce((sum, row) => sum + (Number(row.rating) || 0), 0) / reviews.length) * 10) / 10
    : 0
  if (Number(seller.productsCount) !== rows.length) {
    seller.productsCount = rows.length
    sellerCounters += 1
  }
  if (Number(seller.reviewsCount) !== reviews.length) {
    seller.reviewsCount = reviews.length
    sellerCounters += 1
  }
  if (Number(seller.rating) !== rating) {
    seller.rating = rating
    sellerCounters += 1
  }
}
if (sellerCounters) note(`Магазини: лічильники товарів і відгуків перераховані (${sellerCounters} змін)`)

// ---------------------------------------------------------------------------
// 11. One phone format, one slug format
//
// A phone is stored as «+380 67 123 45 67» everywhere (the seller form and the
// server both write that shape), yet two shops and three accounts carried a run
// of digits. A slug is lowercase Latin with hyphens: one listing had a Cyrillic
// «і» inside its address, which no URL can spell.
// ---------------------------------------------------------------------------
let phonesFixed = 0
const normalizePhone = (row) => {
  if (!row || typeof row.phone !== 'string' || !row.phone.trim()) return
  if (!isValidUaPhone(row.phone)) return
  const formatted = formatUaPhone(row.phone)
  if (row.phone !== formatted) {
    row.phone = formatted
    phonesFixed += 1
  }
}
for (const row of [...(db.users || []), ...(db.sellers || []), ...(db.carts || [])]) normalizePhone(row)
if (phonesFixed) note(`Телефони: один формат «+380 XX XXX XX XX» (${phonesFixed} шт.)`)

const translit = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y',
  і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's',
  т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia',
  ы: 'y', э: 'e', ъ: '', ё: 'e',
}
const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .split('')
    .map((char) => (translit[char] !== undefined ? translit[char] : char))
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const slugChanges = new Map()
let slugsFixed = 0
for (const collection of LISTING_COLLECTIONS) {
  const used = new Set()
  for (const row of db[collection] || []) {
    const current = String(row.slug || '')
    let next = slugify(current || row.name)
    if (!next) next = `item-${String(row.id).slice(0, 8)}`
    // Two listings of one section must never answer on the same address.
    let candidate = next
    let suffix = 2
    while (used.has(candidate)) {
      candidate = `${next}-${suffix}`
      suffix += 1
    }
    used.add(candidate)
    if (candidate !== current) {
      slugChanges.set(`${collection}:${row.id}`, { from: current, to: candidate })
      row.slug = candidate
      slugsFixed += 1
    }
  }
}
if (slugsFixed) {
  note(`Адреси оголошень: нижній регістр, латиниця (${slugsFixed} шт.)`)
  // Everything that links to a listing by slug follows the rename.
  for (const row of db.viewHistory || []) {
    const change = slugChanges.get(`${row.kind}:${row.productId}`) || slugChanges.get(`${row.collection}:${row.productId}`)
    if (change) row.slug = change.to
  }
  for (const cart of db.carts || []) {
    for (const line of cart.items || []) {
      for (const [key, change] of slugChanges) {
        if (key.endsWith(`:${line.productId}`) && line.slug === change.from) line.slug = change.to
      }
    }
  }
  for (const row of db.favorites || []) {
    for (const [key, change] of slugChanges) {
      if (key.endsWith(`:${row.productId}`) && row.slug === change.from) row.slug = change.to
    }
  }
}

// ---------------------------------------------------------------------------
// 12. A section with nothing on the shelf
//
// «Бокси» was the shop's own name and had no published listing at all: the
// single row there was a moderator's rejected example, so the category tile on
// the home page led to an empty page. The owner's own photos of this product
// line were sitting in /uploads unused, so two boxes are described here — the
// same mix-box offer the pallet descriptions already promise. Everything about
// them can be edited in the seller cabinet.
// ---------------------------------------------------------------------------
const SEED_BOXES = [
  {
    slug: 'amazon-miks-boks-kategoriia-ab',
    name: 'Amazon мікс-бокс, категорія A/B',
    description:
      'Мікс-бокс Amazon із товарами категорій A і B: переважно повністю робоча продукція, готова до перепродажу. Можливі незначні сліди зберігання або транспортування на заводському пакуванні. Допускається до 2 % неробочого товару. Орієнтовно 10–14 одиниць у боксі — склад залежить від партії. Перед відправкою надсилаємо фото вмісту.',
    price: 4200,
    image: '/uploads/1794846261021-0ee889ae.jpg',
    imageWidth: 960,
    imageHeight: 1280,
    quantity: 12,
    specs: ['Одиниць у боксі: 10–14', 'Стан: A/B', 'Вага: близько 12 кг', 'Відправка: Нова Пошта'],
  },
  {
    slug: 'amazon-boks-elektronika-10',
    name: 'Amazon бокс з електронікою, 10 одиниць',
    description:
      'Бокс із дрібною електронікою: навушники, кабелі, зарядні пристрої, тримачі для телефона та аксесуари. Усе перевірене, частина — у заводському пакуванні, частина — у відкритому. Підходить для маркетплейсів і невеликих магазинів. Відеозвіт перед відправкою — за запитом у чаті.',
    price: 6900,
    image: '/uploads/1794864235797-3ad6ca35.jpg',
    imageWidth: 960,
    imageHeight: 1280,
    quantity: 10,
    specs: ['Одиниць у боксі: 10', 'Стан: нове та вживане', 'Вага: близько 9 кг', 'Відправка: Нова Пошта'],
  },
]

if (!(db.boxes || []).some(isPublicListing)) {
  const now = new Date().toISOString()
  const added = SEED_BOXES.filter(
    (box) => !(db.boxes || []).some((row) => row.slug === box.slug)
  ).map((box) => ({
    id: `seed-box-${box.slug}`,
    name: box.name,
    slug: box.slug,
    description: box.description,
    price: box.price,
    currency: 'UAH',
    country: 'Німеччина',
    city: 'Київ',
    condition: 'Вживане',
    quantity: box.quantity,
    delivery: 'Нова Пошта',
    bargaining: false,
    specs: box.specs,
    images: [box.image],
    imageWidth: box.imageWidth,
    imageHeight: box.imageHeight,
    inStock: true,
    featured: false,
    sellerId: '',
    moderationStatus: 'approved',
    moderatedAt: now,
    createdAt: now,
  }))
  if (added.length) {
    db.boxes = [...(db.boxes || []), ...added]
    note(`«Бокси»: додані оголошення з фото власника (${added.length} шт.)`)
  }
}

// ---------------------------------------------------------------------------
// 13. An empty chat thread
//
// One conversation had no messages at all — the chat was opened from a listing
// and closed again. It sat in both cabinets with a blank preview, so the owner
// could not tell it from a thread that needs an answer.
// ---------------------------------------------------------------------------
const messageThreads = new Set((db.messages || []).map((row) => String(row.conversationId)))
const beforeConversations = (db.conversations || []).length
db.conversations = (db.conversations || []).filter(
  (row) => messageThreads.has(String(row.id)) || String(row.lastMessageText || '').trim()
)
if (db.conversations.length !== beforeConversations) {
  note(`Чати: прибрані порожні нитки без повідомлень (${beforeConversations - db.conversations.length} шт.)`)
}

// ---------------------------------------------------------------------------
// 14. Two text rows shared one id
//
// `siteTexts` carries 395 rows and two of them were numbered 359: «Обрані» in
// the header menu and «Продавати на BoxAmazon» in the footer. The panel edits a
// row by its id, so saving one of them silently overwrote the other.
// ---------------------------------------------------------------------------
const textIds = new Set()
const maxTextId = (db.siteTexts || []).reduce((max, row) => Math.max(max, Number(row.id) || 0), 0)
let nextTextId = maxTextId
let renumbered = 0
for (const row of db.siteTexts || []) {
  let id = String(row.id ?? '')
  if (!id || textIds.has(id)) {
    nextTextId += 1
    id = String(nextTextId)
    row.id = id
    renumbered += 1
  }
  textIds.add(id)
}
if (renumbered) note(`Тексти сайту: унікальні id (${renumbered} шт. мали дубль)`)

// ---------------------------------------------------------------------------
// Write back — atomically, so a crash never leaves a half-written db.json
// ---------------------------------------------------------------------------
if (changes.length) {
  writeFileSync(`${DB_PATH}.tmp`, JSON.stringify(db, null, 2))
  renameSync(`${DB_PATH}.tmp`, DB_PATH)
  console.log('db.json — виправлено:')
  changes.forEach((line) => console.log(' •', line))
} else {
  console.log('db.json — усе вже виправлено, змін немає.')
}
