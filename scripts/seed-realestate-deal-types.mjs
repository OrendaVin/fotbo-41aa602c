// Adds the third real-estate sub-section — «Купівля» — to db.json.
//
// The section already had a sale and a rental; a buyer's wanted ad makes the
// three sub-sections of «Нерухомість» (продаж, оренда, купівля) all real, so the
// filter never shows an empty tab. Idempotent: running it twice adds nothing.
import { readFileSync, writeFileSync } from 'fs'

const DB_PATH = new URL('../db.json', import.meta.url)
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
db.realestate = Array.isArray(db.realestate) ? db.realestate : []

const ID = 'seed-realestate-kupivlya-2k-kyiv'

if (db.realestate.some((row) => row.id === ID)) {
  console.log('Купівля listing already present — nothing to do')
  process.exit(0)
}

const listing = {
  id: ID,
  name: 'Куплю 2-кімнатну квартиру, 60–75 м², Київ',
  slug: 'kupivlya-2k-kvartira-kyiv',
  price: 5800000,
  country: 'Україна',
  city: 'Київ',
  condition: 'used',
  quantity: 1,
  delivery: 'Огляд за домовленістю, розрахунок через нотаріуса',
  bargaining: true,
  description:
    'Шукаю двокімнатну квартиру в Києві площею 60–75 м² у цегляному або монолітному будинку не старшому за 2005 рік. Бажано Печерськ, Голосіїв або Поділ: поруч метро, школа та парк. Потрібні готові документи й один власник. Розглядаю квартири з ремонтом — бюджет до 5,8 млн ₴, оплата одразу, без кредиту.',
  specs: [
    'Бюджет: до 5 800 000 ₴',
    'Площа: 60–75 м²',
    'Район: Печерськ, Голосіїв, Поділ',
    'Розрахунок: одразу, через нотаріуса',
  ],
  images: [
    'https://images.pexels.com/photos/33537442/pexels-photo-33537442.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
  ],
  imageWidth: 940,
  imageHeight: 650,
  avgColor: '#8A7F72',
  inStock: true,
  featured: false,
  sellerId: '',
  moderationStatus: 'approved',
  createdAt: new Date().toISOString(),
  attr_dealType: 'Купівля',
  attr_propertyType: 'Квартира',
  attr_rooms: '2',
  attr_area: '68',
  attr_floor: '—',
  attr_floorsTotal: '9',
  attr_repair: 'Євроремонт',
}

db.realestate.push(listing)
writeFileSync(DB_PATH, JSON.stringify(db, null, 2))
console.log('Added «Купівля» listing:', listing.name)
