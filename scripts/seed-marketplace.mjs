// Seeds the marketplace layer: shops, their products, buyer reviews and two
// chat threads (one of them containing a message the filter had to mask).
//
// Run once:  node scripts/seed-marketplace.mjs
// It is idempotent — running it again does not duplicate anything.

import { readFileSync, writeFileSync, renameSync } from 'fs'
import { randomUUID, scryptSync, randomBytes } from 'crypto'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DB_PATH = join(__dirname, '..', 'db.json')

const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const now = new Date()
const iso = (daysAgo = 0, hoursAgo = 0) =>
  new Date(now.getTime() - daysAgo * 86400000 - hoursAgo * 3600000).toISOString()

const hashPassword = (password, salt) => scryptSync(String(password), salt, 64).toString('hex')

// --- helpers ---------------------------------------------------------------

function ensureUser({ name, email, login, password }) {
  const existing = (db.users || []).find((u) => u.email === email)
  if (existing) return existing
  const salt = randomBytes(16).toString('hex')
  const user = {
    id: randomUUID(),
    name,
    login,
    email,
    phone: '',
    passwordSalt: salt,
    passwordHash: hashPassword(password, salt),
    rating: 0,
    blocked: false,
    role: 'user',
    createdAt: iso(120),
    lastLoginAt: iso(3),
  }
  db.users = [...(db.users || []), user]
  return user
}

function ensureSeller(data) {
  const existing = (db.sellers || []).find((s) => s.slug === data.slug)
  if (existing) return existing
  const seller = {
    id: randomUUID(),
    status: 'approved',
    rejectionReason: '',
    rating: 0,
    reviewsCount: 0,
    productsCount: 0,
    createdAt: iso(90),
    ...data,
  }
  db.sellers = [...(db.sellers || []), seller]
  return seller
}

// --- shops -----------------------------------------------------------------

const olena = ensureUser({ name: 'Олена Ковальчук', email: 'olena.kovalchuk@ukr.net', login: 'olena_k', password: 'olena2026' })
const ihor = ensureUser({ name: 'Ігор Мельник', email: 'ihor.melnyk@gmail.com', login: 'ihor_m', password: 'ihor2026' })
const maria = ensureUser({ name: 'Марія Гнатюк', email: 'maria.hnatiuk@i.ua', login: 'maria_h', password: 'maria2026' })
const petro = ensureUser({ name: 'Петро Лисенко', email: 'petro.lysenko@gmail.com', login: 'petro_l', password: 'petro2026' })

const tekhnosvit = ensureSeller({
  userId: olena.id,
  name: 'ТехноСвіт',
  slug: 'tekhnosvit',
  phone: '+380 67 214 55 08',
  city: 'Київ',
  description:
    'Оптова та роздрібна електроніка з перевірених складів Європи. Працюємо з 2019 року: навушники, смарт-годинники, колонки та аксесуари. Кожну партію перевіряємо перед відправкою, відправляємо Новою Поштою по всій Україні.',
  avatarUrl: '/uploads/photo_2026-10-12_13-11-46-4eb3d784.jpg',
})

const digitalbox = ensureSeller({
  userId: ihor.id,
  name: 'Digital Box UA',
  slug: 'digital-box-ua',
  phone: '+380 63 887 41 20',
  city: 'Львів',
  description:
    'Спеціалізуємось на мікс-боксах Amazon із товарами категорій A/B. Даємо відеозвіт по кожній партії та тримаємо гарантію 14 днів на обмін.',
  avatarUrl: '/uploads/photo_2026-10-12_13-12-14-f5946bca.jpg',
})

const gadget = ensureSeller({
  userId: maria.id,
  name: 'Gadget Market',
  slug: 'gadget-market',
  phone: '+380 50 331 76 44',
  city: 'Одеса',
  description:
    'Дрібний опт гаджетів для маркетплейсів: розумні годинники, TWS-навушники, портативні колонки. Мінімальне замовлення — 5 одиниць.',
  avatarUrl: '/uploads/photo_2026-10-12_13-13-35-ff1ab61a.jpg',
})

const svit = ensureSeller({
  userId: petro.id,
  name: 'Світ Електроніки',
  slug: 'svit-elektroniky',
  phone: '+380 96 402 18 73',
  city: 'Дніпро',
  description:
    'Новий магазин на платформі. Плануємо продавати побутову електроніку та аксесуари з Німеччини.',
  avatarUrl: '',
  status: 'pending',
  createdAt: iso(2),
})

// The account follows the shop: every seller account gets the seller role, and
// the shop's own `status` decides what they can do (a pending shop can sign in
// and see its moderation state, but cannot publish products).
for (const seller of [tekhnosvit, digitalbox, gadget, svit]) {
  const index = db.users.findIndex((u) => String(u.id) === String(seller.userId))
  if (index !== -1) {
    db.users[index] = { ...db.users[index], role: 'seller', sellerId: seller.id }
  }
}

// --- products --------------------------------------------------------------

// The three catalog items that already existed belong to ТехноСвіт.
db.boxes = (db.boxes || []).map((box) =>
  box.sellerId
    ? box
    : { ...box, sellerId: tekhnosvit.id, moderationStatus: 'approved', moderatedAt: iso(30) }
)

function ensureProduct(collection, data) {
  const rows = db[collection] || []
  if (rows.some((row) => row.slug === data.slug)) return
  db[collection] = [
    ...rows,
    {
      id: randomUUID(),
      featured: false,
      inStock: true,
      specs: [],
      images: [],
      video: [],
      moderationStatus: 'approved',
      rejectionReason: '',
      createdAt: iso(20),
      ...data,
    },
  ]
}

ensureProduct('boxes', {
  sellerId: digitalbox.id,
  name: 'Мікс-бокс Amazon A/B — 12 одиниць',
  slug: 'miks-boks-amazon-12',
  description:
    'Невеликий мікс-бокс із 12 одиниць електроніки категорій A/B: навушники, кабелі, тримачі, дрібні гаджети. Усе перевірено, до 2 % товару може мати косметичні сліди. Ідеально для старту на маркетплейсі.',
  price: 8450,
  country: 'Німеччина',
  specs: ['Кількість: 12 одиниць', 'Вага: ~7 кг', 'Стан: A/B', 'Гарантія: 14 днів'],
  images: ['/uploads/photo_2026-10-12_13-11-46-4eb3d784.jpg'],
  imageWidth: 768,
  imageHeight: 1024,
  avgColor: '#7b7e76',
})

ensureProduct('boxes', {
  sellerId: gadget.id,
  name: 'Бокс смарт-годинників — 20 одиниць',
  slug: 'boks-smart-hodynnykiv-20',
  description:
    'Двадцять розумних годинників різних моделей у заводському пакуванні. Підходять для перепродажу на маркетплейсах та в роздрібних магазинах. Комплектація — зарядний кабель і інструкція.',
  price: 15900,
  country: 'Чехія',
  specs: ['Кількість: 20 одиниць', 'Вага: ~9 кг', 'Стан: A', 'Гарантія: 14 днів'],
  images: ['/uploads/photo_2026-10-12_13-13-35-ff1ab61a.jpg'],
  imageWidth: 768,
  imageHeight: 1024,
  avgColor: '#77756a',
})

// One product waiting for the owner's approval — the moderation queue is never empty.
ensureProduct('boxes', {
  sellerId: svit.id,
  name: 'Бокс аксесуарів для дому — 30 одиниць',
  slug: 'boks-aksesuariv-dlia-domu-30',
  description:
    'Тридцять одиниць дрібних аксесуарів для дому: подовжувачі, тримачі, органайзери для кабелів. Товар новий, у заводському пакуванні.',
  price: 6200,
  country: 'Німеччина',
  specs: ['Кількість: 30 одиниць', 'Вага: ~11 кг'],
  images: ['/uploads/photo_2026-10-12_21-22-43-863f7643.jpg'],
  imageWidth: 768,
  imageHeight: 1024,
  avgColor: '#86887c',
  moderationStatus: 'pending',
  createdAt: iso(1),
})

// --- reviews ---------------------------------------------------------------

const REVIEWS = [
  {
    sellerId: tekhnosvit.id,
    buyerId: maria.id,
    buyerName: 'Марія Гнатюк',
    rating: 5,
    text: 'Замовляла палету, прийшла швидше, ніж обіцяли. Усе перевірене, неробочого товару не було. Дякую за відеозвіт перед відправкою!',
    createdAt: iso(12),
  },
  {
    sellerId: tekhnosvit.id,
    buyerId: ihor.id,
    buyerName: 'Ігор Мельник',
    rating: 5,
    text: 'Співпрацюємо вже пів року. Ціни адекватні, пакування надійне, на питання відповідають у чаті швидко.',
    createdAt: iso(8),
  },
  {
    sellerId: tekhnosvit.id,
    buyerId: petro.id,
    buyerName: 'Петро Лисенко',
    rating: 4,
    text: 'Товар відповідає опису. Одна позиція з пошкодженим пакуванням, але продавець одразу запропонував знижку на наступне замовлення.',
    createdAt: iso(4),
  },
  {
    sellerId: digitalbox.id,
    buyerId: olena.id,
    buyerName: 'Олена Ковальчук',
    rating: 5,
    text: 'Брала мікс-бокс на 12 одиниць — усе робоче, половину вже продала. Відправка Новою Поштою того ж дня.',
    createdAt: iso(6),
  },
  {
    sellerId: digitalbox.id,
    buyerId: maria.id,
    buyerName: 'Марія Гнатюк',
    rating: 4,
    text: 'Хороший продавець, але хотілося б більше фото в картці товару. Загалом задоволена.',
    createdAt: iso(3),
  },
  {
    sellerId: gadget.id,
    buyerId: ihor.id,
    buyerName: 'Ігор Мельник',
    rating: 5,
    text: 'Годинники прийшли всі в заводському пакуванні, комплектація повна. Замовлю ще.',
    createdAt: iso(2),
  },
]

if (!(db.sellerReviews || []).length) {
  db.sellerReviews = REVIEWS.map((review) => ({
    id: randomUUID(),
    orderId: '',
    updatedAt: review.createdAt,
    ...review,
  }))
}

// --- chat ------------------------------------------------------------------

if (!(db.conversations || []).length) {
  const threadOne = {
    id: randomUUID(),
    sellerId: tekhnosvit.id,
    buyerId: maria.id,
    buyerName: 'Марія Гнатюк',
    productId: db.boxes[0]?.id || '',
    lastMessageText: 'Дякую! Тоді чекаю на відправку завтра.',
    lastMessageAt: iso(0, 3),
    buyerUnread: 0,
    sellerUnread: 1,
    createdAt: iso(1),
  }

  const threadTwo = {
    id: randomUUID(),
    sellerId: digitalbox.id,
    buyerId: olena.id,
    buyerName: 'Олена Ковальчук',
    productId: '',
    lastMessageText: 'Підкажіть, будь ласка, чи є ще бокс на 12 одиниць?',
    lastMessageAt: iso(0, 9),
    buyerUnread: 0,
    sellerUnread: 0,
    createdAt: iso(0, 10),
  }

  db.conversations = [threadOne, threadTwo]

  db.messages = [
    {
      id: randomUUID(),
      conversationId: threadOne.id,
      senderId: maria.id,
      senderRole: 'buyer',
      senderName: 'Марія Гнатюк',
      text: 'Добрий день! Цікавить Amazon paleta 1. Чи можна подивитися відео вмісту перед оплатою?',
      blocked: false,
      blockedReason: '',
      createdAt: iso(1),
    },
    {
      id: randomUUID(),
      conversationId: threadOne.id,
      senderId: olena.id,
      senderRole: 'seller',
      senderName: 'Олена Ковальчук',
      text: 'Вітаю! Так, звісно. Скину відеоогляд у чат сьогодні до вечора, щоб ви бачили, що саме всередині.',
      blocked: false,
      blockedReason: '',
      createdAt: iso(0, 8),
    },
    {
      id: randomUUID(),
      conversationId: threadOne.id,
      senderId: maria.id,
      senderRole: 'buyer',
      senderName: 'Марія Гнатюк',
      text: 'Напишіть мені, будь ласка, у ••• — там швидше домовимось.',
      blocked: true,
      blockedReason:
        'Прибрано: назва месенджера. Домовляйтеся тут, у чаті — так ваше замовлення захищене.',
      createdAt: iso(0, 5),
    },
    {
      id: randomUUID(),
      conversationId: threadOne.id,
      senderId: olena.id,
      senderRole: 'seller',
      senderName: 'Олена Ковальчук',
      text: 'Домовляймося тут, у чаті — так і ваше замовлення, і гарантія захищені. Відео вже надіслала на пошту, вказану в замовленні.',
      blocked: false,
      blockedReason: '',
      createdAt: iso(0, 4),
    },
    {
      id: randomUUID(),
      conversationId: threadOne.id,
      senderId: maria.id,
      senderRole: 'buyer',
      senderName: 'Марія Гнатюк',
      text: 'Дякую! Тоді чекаю на відправку завтра.',
      blocked: false,
      blockedReason: '',
      createdAt: iso(0, 3),
    },
    {
      id: randomUUID(),
      conversationId: threadTwo.id,
      senderId: olena.id,
      senderRole: 'buyer',
      senderName: 'Олена Ковальчук',
      text: 'Підкажіть, будь ласка, чи є ще бокс на 12 одиниць?',
      blocked: false,
      blockedReason: '',
      createdAt: iso(0, 9),
    },
  ]
}

// --- derived counters ------------------------------------------------------

for (const seller of db.sellers || []) {
  const reviews = (db.sellerReviews || []).filter((r) => String(r.sellerId) === String(seller.id))
  const sum = reviews.reduce((total, r) => total + (Number(r.rating) || 0), 0)
  const productsCount = ['boxes', 'pallets'].reduce(
    (total, collection) =>
      total +
      (db[collection] || []).filter(
        (p) => String(p.sellerId) === String(seller.id) && p.moderationStatus === 'approved'
      ).length,
    0
  )
  seller.rating = reviews.length ? Math.round((sum / reviews.length) * 10) / 10 : 0
  seller.reviewsCount = reviews.length
  seller.productsCount = productsCount
}

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)

console.log(
  `marketplace seeded: ${db.sellers.length} sellers, ${db.sellerReviews.length} reviews, ` +
    `${db.conversations.length} conversations, ${db.messages.length} messages`
)
