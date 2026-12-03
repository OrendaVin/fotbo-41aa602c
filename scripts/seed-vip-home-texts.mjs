// ── Тексти блоку VIP і пояснення ТОП у каталозі ─────────────────────────────
//
// Сідер лише ДОДАЄ рядки siteTexts, яких ще немає: ключ, що вже існує, не
// перезаписується, тому правки власника в панелі «Тексти сайту» завжди сильніші
// за сідер, а повторний запуск нічого не дублює.
//
// Заодно виправляються підказки двох блоків головної сторінки в панелі
// («Блоки головної»): головна тепер показує ЛИШЕ VIP-оголошення з чинним
// оплаченим строком, тож підказка «Ряд VIP і ТОП» була б неправдою для власника.
//
//   node scripts/seed-vip-home-texts.mjs
import { readFileSync, writeFileSync } from 'fs'

const db = JSON.parse(readFileSync('db.json', 'utf8'))
db.siteTexts = Array.isArray(db.siteTexts) ? db.siteTexts : []

const nextId = (rows) => {
  const max = rows.reduce((top, row) => {
    const value = Number(row?.id)
    return Number.isFinite(value) && value > top ? value : top
  }, 0)
  return max + 1
}

let nextTextId = nextId(db.siteTexts)

const TEXTS = [
  // Головна → «Рекомендовані оголошення» (блок VIP)
  ['home.promoted.kicker', 'Головна, VIP-блок: рубрика', 'VIP на головній', 'Головна'],
  [
    'home.promoted.title',
    'Головна, VIP-блок: заголовок',
    'Рекомендовані оголошення',
    'Головна',
  ],
  [
    'home.promoted.subtitle',
    'Головна, VIP-блок: підзаголовок',
    'VIP-розміщення — платне підняття на головну. Тільки оголошення з чинним купленим VIP.',
    'Головна',
  ],
  ['home.promoted.all', 'Головна, VIP-блок: посилання на каталог', 'Усі оголошення', 'Головна'],
  [
    'home.promoted.empty.title',
    'Головна, VIP-блок: заголовок порожнього стану',
    'Зараз немає активних VIP-оголошень',
    'Головна',
  ],
  [
    'home.promoted.empty.text',
    'Головна, VIP-блок: текст порожнього стану',
    'VIP — це платне розміщення на головній. Щойно продавець оплатить підняття, його оголошення з’явиться тут. Звичайними чи ТОП-оголошеннями цей блок не заповнюється.',
    'Головна',
  ],
  [
    'home.promoted.empty.cta',
    'Головна, VIP-блок: кнопка порожнього стану',
    'Подати оголошення',
    'Головна',
  ],
  // Головна → «Нові оголошення» (та сама VIP-видача)
  ['home.newListings.kicker', 'Головна, нові: рубрика', 'Щойно на Market', 'Головна'],
  ['home.newListings.title', 'Головна, нові: заголовок', 'Нові оголошення', 'Головна'],
  [
    'home.newListings.subtitle',
    'Головна, нові: підзаголовок',
    'Свіжі VIP-оголошення — з фото, ціною, містом і датою публікації',
    'Головна',
  ],
  ['home.newListings.all', 'Головна, нові: посилання на каталог', 'Усі оголошення', 'Головна'],
  // Каталог → пояснення платного підняття над видачею
  ['catalog.topLegend.chip', 'Каталог: позначка ТОП', 'ТОП', 'Каталог'],
  [
    'catalog.topLegend',
    'Каталог: пояснення ТОП над видачею',
    'ТОП: {count} — оплачене підняття, ці оголошення стоять першими у видачі.',
    'Каталог',
  ],
  [
    'catalog.topLegend.vip',
    'Каталог: пояснення, де показується VIP',
    'VIP-розміщення показується в блоці на головній і не піднімає оголошення в каталозі.',
    'Каталог',
  ],
]

const existing = new Set(db.siteTexts.map((row) => String(row?.key || '')))
let added = 0

for (const [key, label, value, section] of TEXTS) {
  if (existing.has(key)) continue
  db.siteTexts.push({ id: String(nextTextId++), key, label, value, section })
  existing.add(key)
  added += 1
}

// ── Підказки блоків головної в панелі ──────────────────────────────────────
const HINTS = {
  promoted: 'Блок VIP на головній. Сюди потрапляє лише оголошення з чинним купленим VIP — ТОП стоїть першим у каталозі.',
  newListings:
    'VIP-оголошення, які продавці підняли на головну. Звичайні та ТОП-оголошення на головній не показуються.',
}

let touched = 0
for (const block of Array.isArray(db.homepageBlocks) ? db.homepageBlocks : []) {
  const hint = HINTS[block?.key]
  if (!hint || block.hint === hint) continue
  block.hint = hint
  touched += 1
}

writeFileSync('db.json', `${JSON.stringify(db, null, 2)}\n`)
console.log(`siteTexts: додано ${added} нових ключів, усього ${db.siteTexts.length}`)
console.log(`homepageBlocks: оновлено ${touched} підказок`)
