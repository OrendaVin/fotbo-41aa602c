// Seed script: the moderation queue, the blocklist and one live promotion.
//
// The automatic screening only produces something to look at once a seller has
// submitted a suspicious listing — so this script creates two of them, exactly
// as the server would have saved them (status `pending_review`, the reasons the
// check found, a score). They stay invisible in the catalog until the owner
// approves them in the panel, which is the whole point.
//
// It also adds a few blocklist rows and one active promotion, so every new
// screen has real content on the first visit.
//
// Run once: node scripts/seed-moderation.mjs
// Re-running is safe: rows are matched by id and skipped when they exist.
import { readFileSync, writeFileSync } from 'fs'

const DB_PATH = new URL('../db.json', import.meta.url)
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))

const now = Date.now()
const iso = (ms) => new Date(ms).toISOString()
const DAY = 24 * 60 * 60 * 1000

// Collections the new screens read. Created empty so the admin panel shows an
// empty table instead of an error before anything is added.
for (const key of ['blocks', 'promotions', 'moderationLog']) {
  if (!Array.isArray(db[key])) db[key] = []
}

const sellerByName = (name) => (db.sellers || []).find((seller) => seller.name === name) || null
const userOfSeller = (seller) =>
  seller ? (db.users || []).find((user) => String(user.id) === String(seller.userId)) || null : null

// --- Two listings the automatic check sent to the owner ---------------------

const PENDING = [
  {
    id: 'seed-pending-iphone-13-pro',
    collection: 'electronics',
    sellerName: 'Digital Box UA',
    name: 'IPHONE 13 PRO 256 ГБ ТЕРМІНОВО',
    slug: 'iphone-13-pro-256-termіnovo',
    price: 12900,
    country: 'США',
    city: 'Львів',
    description:
      'Телефон у гарному стані, все працює. Терміново, пишіть або телефонуйте +380 67 555 12 34, домовимось швидко.',
    reasons: [
      'Заголовок написаний великими літерами',
      'В описі є номер телефону — контакти мають бути лише в чаті',
    ],
    score: 4,
    image: '/uploads/1794154690737-e4860fd7.jpg',
    avgColor: '#7a7d72',
    submittedHoursAgo: 5,
  },
  {
    id: 'seed-pending-box-usa',
    collection: 'boxes',
    sellerName: 'ТехноСвіт',
    name: 'Бокс електроніки зі США',
    slug: 'boks-elektroniky-zi-ssha',
    price: 8900,
    country: 'США',
    city: 'Київ',
    description: 'Гарантований прибуток з кожного боксу. Деталі в описі.',
    reasons: [
      'Опис закороткий — додайте стан товару та комплектацію',
      'Згадка «гарантований прибуток» — схоже на рекламу сторонніх послуг',
    ],
    score: 4,
    image: '/uploads/photo_2026-10-12_13-12-14-f5946bca.jpg',
    avgColor: '#83897a',
    submittedHoursAgo: 26,
  },
]

for (const item of PENDING) {
  const rows = db[item.collection] || []
  if (rows.some((row) => row.id === item.id)) continue

  const seller = sellerByName(item.sellerName)
  const submittedAt = iso(now - item.submittedHoursAgo * 60 * 60 * 1000)

  rows.push({
    id: item.id,
    sellerId: seller?.id || '',
    name: item.name,
    slug: item.slug,
    description: item.description,
    price: item.price,
    country: item.country,
    city: item.city,
    condition: 'used',
    quantity: 1,
    delivery: 'Нова пошта, 1–3 дні',
    bargaining: true,
    specs: [],
    images: [item.image],
    imageWidth: 768,
    imageHeight: 1024,
    avgColor: item.avgColor,
    video: [],
    inStock: true,
    featured: false,
    moderationStatus: 'pending_review',
    moderationReasons: item.reasons,
    moderationScore: item.score,
    submittedAt,
    rejectionReason: '',
    createdAt: submittedAt,
  })
  db[item.collection] = rows

  db.moderationLog = [
    {
      id: `seed-log-${item.id}`,
      listingId: item.id,
      listingName: item.name,
      collection: item.collection,
      action: 'auto_pending',
      reasons: item.reasons,
      score: item.score,
      actor: 'auto',
      createdAt: submittedAt,
    },
    ...(db.moderationLog || []),
  ]
  console.log(`+ на перевірку: ${item.name}`)
}

// --- Blocklist -------------------------------------------------------------

const BLOCKS = [
  {
    id: 'seed-block-email-spam',
    type: 'email',
    value: 'spam.buyer@mailinator.com',
    normalizedValue: 'spam.buyer@mailinator.com',
    reason: 'Розсилав рекламу в чатах покупцям',
    note: 'Одноразова пошта, акаунт видалено',
    active: true,
  },
  {
    id: 'seed-block-phone-fraud',
    type: 'phone',
    value: '+380 67 482 19 36',
    normalizedValue: '+380674821936',
    reason: 'Шахрайство: просив передоплату поза сайтом',
    note: 'Скарги від двох покупців',
    active: true,
  },
  {
    id: 'seed-block-ip-example',
    type: 'ip',
    value: '203.0.113.45',
    normalizedValue: '203.0.113.45',
    reason: 'Масове створення акаунтів',
    note: 'Вимкнено — залишено для прикладу',
    active: false,
  },
]

for (const block of BLOCKS) {
  if ((db.blocks || []).some((row) => row.id === block.id)) continue
  db.blocks = [
    ...(db.blocks || []),
    { ...block, userId: '', createdAt: iso(now - 3 * DAY), createdBy: 'admin' },
  ]
  console.log(`+ блокування: ${block.type} ${block.value}`)
}

// --- One live promotion and one that has already ended ---------------------

const PROMOTIONS = [
  {
    id: 'seed-promo-box-2',
    listingName: 'Amazon paleta 2',
    collection: 'boxes',
    plan: '7d',
    days: 7,
    placement: 'top',
    price: 99,
    startedDaysAgo: 2,
    status: 'active',
  },
  {
    id: 'seed-promo-samsung',
    listingName: 'Смартфон Samsung Galaxy S23, 256 ГБ',
    collection: 'electronics',
    plan: '3d',
    days: 3,
    placement: 'category',
    price: 49,
    startedDaysAgo: 9,
    status: 'expired',
  },
]

for (const promo of PROMOTIONS) {
  if ((db.promotions || []).some((row) => row.id === promo.id)) continue

  const rows = db[promo.collection] || []
  const listing = rows.find((row) => row.name === promo.listingName)
  if (!listing) continue

  const seller = (db.sellers || []).find((s) => String(s.id) === String(listing.sellerId)) || null
  const startAt = now - promo.startedDaysAgo * DAY
  const endAt = startAt + promo.days * DAY

  db.promotions = [
    ...(db.promotions || []),
    {
      id: promo.id,
      listingId: listing.id,
      listingName: listing.name,
      collection: promo.collection,
      userId: seller?.userId || '',
      sellerId: seller?.id || '',
      plan: promo.plan,
      days: promo.days,
      placement: promo.placement,
      price: promo.price,
      status: promo.status,
      startAt: iso(startAt),
      endAt: iso(endAt),
      createdAt: iso(startAt),
    },
  ]

  // The listing carries the end date the catalog reads for the ТОП badge.
  if (promo.status === 'active') {
    const index = rows.findIndex((row) => row.id === listing.id)
    rows[index] = {
      ...listing,
      promotedUntil: iso(endAt),
      promotionPlan: promo.plan,
      promotionPlacement: promo.placement,
      promotedAt: iso(startAt),
    }
    db[promo.collection] = rows
  }
  console.log(`+ просування: ${listing.name} (${promo.status})`)
}

writeFileSync(DB_PATH, `${JSON.stringify(db, null, 2)}\n`)
console.log('Готово — черга перевірки, блок-лист і просування наповнені.')
