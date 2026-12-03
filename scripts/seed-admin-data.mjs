// One-off seed script for the admin data foundation. Run once, then delete.
import { readFileSync, writeFileSync } from 'fs'
import { randomUUID, scryptSync, randomBytes } from 'crypto'

const db = JSON.parse(readFileSync('db.json', 'utf8'))

// 1. `products` was an unused duplicate of boxes/pallets — nothing on the site
//    reads it, and an admin resource that changes nothing would be a lie.
delete db.products

// 2. Banners: the seeded rows pointed at a gambling site and a movie page, and
//    one "image" was a URL to a website, not a picture. Replace with real,
//    working banners that lead into the catalog.
db.banners = [
  {
    id: '1',
    slot: 'left',
    title: 'Бокси зі США — від 2 499 грн',
    imageUrl:
      'https://images.pexels.com/photos/11717815/pexels-photo-11717815.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
    imageWidth: 940,
    imageHeight: 650,
    avgColor: '#e8e6e1',
    linkUrl: '/catalog?category=boxes',
    enabled: true,
    order: 1,
    createdAt: '2026-11-16T09:00:00.000Z',
  },
  {
    id: '2',
    slot: 'right',
    title: 'Палети електроніки — опт для бізнесу',
    imageUrl:
      'https://images.pexels.com/photos/9767551/pexels-photo-9767551.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
    imageWidth: 940,
    imageHeight: 650,
    avgColor: '#d9d5cf',
    linkUrl: '/catalog?category=pallets',
    enabled: true,
    order: 2,
    createdAt: '2026-11-16T09:05:00.000Z',
  },
  {
    id: '3',
    slot: 'bottom',
    title: 'Нова партія вже на складі — оберіть свій бокс',
    imageUrl:
      'https://images.pexels.com/photos/14541063/pexels-photo-14541063.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
    imageWidth: 940,
    imageHeight: 650,
    avgColor: '#eceae6',
    linkUrl: '/catalog',
    enabled: true,
    order: 3,
    createdAt: '2026-11-16T09:10:00.000Z',
  },
]

// 3. Demo buyers, so the «Покупці» list is not a single row. Passwords are
//    hashed exactly like the registration route does it.
const hash = (password, salt) => scryptSync(String(password), salt, 64).toString('hex')
const makeSalt = () => randomBytes(16).toString('hex')

const demoUsers = [
  {
    id: randomUUID(),
    name: 'Олена Ковальчук',
    login: 'olena_k',
    email: 'olena.kovalchuk@ukr.net',
    phone: '+380671234567',
    rating: 5,
    blocked: false,
    role: 'user',
    createdAt: '2026-10-28T10:12:00.000Z',
    lastLoginAt: '2026-11-14T18:40:00.000Z',
  },
  {
    id: randomUUID(),
    name: 'Ігор Мельник',
    login: 'ihor_m',
    email: 'ihor.melnyk@gmail.com',
    phone: '+380931112233',
    rating: 4,
    blocked: false,
    role: 'user',
    createdAt: '2026-11-02T08:25:00.000Z',
    lastLoginAt: '2026-11-15T09:05:00.000Z',
  },
  {
    id: randomUUID(),
    name: 'Марія Гнатюк',
    login: 'maria_h',
    email: 'maria.hnatiuk@i.ua',
    phone: '+380503334455',
    rating: 0,
    blocked: false,
    role: 'user',
    createdAt: '2026-11-12T16:48:00.000Z',
    lastLoginAt: '2026-11-12T16:48:00.000Z',
  },
]

const existingEmails = new Set((db.users || []).map((u) => String(u.email).toLowerCase()))
for (const user of demoUsers) {
  if (existingEmails.has(user.email.toLowerCase())) continue
  const salt = makeSalt()
  db.users = [
    ...(db.users || []),
    { ...user, passwordSalt: salt, passwordHash: hash('kupets2026', salt) },
  ]
}

// 4. Orders: give the list a realistic spread of statuses and buyers instead of
//    three identical "new" rows for one person.
const byLogin = Object.fromEntries((db.users || []).map((u) => [u.login, u]))
const order = (id, login, items, status, createdAt, comment) => {
  const user = byLogin[login] || {}
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0)
  return {
    id,
    userId: user.id || '',
    userName: user.name || '',
    userLogin: user.login || '',
    userEmail: user.email || '',
    phone: user.phone || '',
    comment: comment || '',
    items,
    itemsSummary: items
      .map((item) => `${item.title} — ${item.qty} × ${item.price.toLocaleString('uk-UA')} ₴`)
      .join('\n'),
    total,
    status,
    createdAt,
    updatedAt: createdAt,
  }
}

const seeded = (db.carts || []).filter((row) => !String(row.id).startsWith('seed-'))
db.carts = [
  ...seeded.map((row, index) => ({
    ...row,
    status: ['new', 'confirmed', 'done'][index] || row.status || 'new',
  })),
  order(
    'seed-order-1',
    'olena_k',
    [
      {
        productId: '1',
        title: 'Бокс електроніки зі США',
        price: 2499,
        qty: 1,
        image: '/uploads/photo_2026-10-12_13-12-14-f5946bca.jpg',
        kind: 'box',
        slug: 'box-electronics-usa',
      },
    ],
    'shipped',
    '2026-11-13T11:20:00.000Z',
    'Львів, відділення №12'
  ),
  order(
    'seed-order-2',
    'ihor_m',
    [
      {
        productId: '1',
        title: 'Палета електроніки з Європи',
        price: 18900,
        qty: 1,
        image: '/uploads/photo_2026-10-12_13-11-46-4eb3d784.jpg',
        kind: 'pallet',
        slug: 'pallet-electronics-europe',
      },
    ],
    'new',
    '2026-11-15T07:45:00.000Z',
    'Потрібна доставка на склад у Дніпрі'
  ),
]

// 5. Categories: keep the two the catalog understands, with a readable order.
db.categories = (db.categories || []).map((cat, index) => ({
  ...cat,
  order: index + 1,
}))

writeFileSync('db.json', JSON.stringify(db, null, 2))
console.log('seeded:', Object.keys(db).map((k) => `${k}:${Array.isArray(db[k]) ? db[k].length : '—'}`).join(' '))
