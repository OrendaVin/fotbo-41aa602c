// Adds the editable site texts of the «Чому купувати в нас» block to db.json,
// so the owner can rewrite every promise in the admin panel
// (admin → «Тексти сайту» → «Переваги»).
// Idempotent: a key that already exists is left untouched, so the owner's edits
// are never overwritten by a re-run.
import { readFileSync, writeFileSync } from 'fs'

const db = JSON.parse(readFileSync('db.json', 'utf8'))
db.siteTexts = Array.isArray(db.siteTexts) ? db.siteTexts : []

const SECTION = 'Переваги'

const TEXTS = [
  ['benefits.badge', 'Блок переваг: бейдж над заголовком', 'Чому купувати в нас'],
  ['benefits.title', 'Блок переваг: заголовок', 'Шість причин замовити саме тут'],
  [
    'benefits.subtitle',
    'Блок переваг: підзаголовок',
    'Ми працюємо з перевіреними складами й тримаємо умови простими: перевірений товар, швидка доставка, зрозумілі ціни та людина на зв’язку.',
  ],
  ['benefits.anchorLabel', 'Блок переваг: позначка на головних перевагах', 'Вигідно'],
  ['benefits.ctaCatalog', 'Блок переваг: кнопка до каталогу', 'Перейти до каталогу'],
  ['benefits.ctaTelegram', 'Блок переваг: кнопка в Telegram', 'Запитати в Telegram'],

  ['benefits.checked.title', 'Перевага 1: заголовок', 'Перевіряємо кожну одиницю'],
  [
    'benefits.checked.text',
    'Перевага 1: опис',
    'Звіряємо комплектацію та тестуємо техніку перед відправкою — ви отримуєте робочі товари, а не сюрприз.',
  ],

  ['benefits.delivery.title', 'Перевага 2: заголовок', 'Доставка по Україні за 2–5 днів'],
  [
    'benefits.delivery.text',
    'Перевага 2: опис',
    'Відправляємо Новою Поштою на відділення, поштомат або кур’єром — щойно замовлення підтверджено.',
  ],

  ['benefits.freeDelivery.title', 'Перевага 3: заголовок', 'Від 2 палет — доставка безкоштовна'],
  [
    'benefits.freeDelivery.text',
    'Перевага 3: опис',
    'Замовляєте дві палети й більше — перевезення беремо на себе. У кошику це видно одразу.',
  ],

  ['benefits.wholesale.title', 'Перевага 4: заголовок', 'Від 10 одиниць — оптова ціна'],
  [
    'benefits.wholesale.text',
    'Перевага 4: опис',
    'Берете десять одиниць і більше — перерахуємо ціну під опт і запропонуємо умови для магазину.',
  ],

  ['benefits.returns.title', 'Перевага 5: заголовок', 'Повернення протягом 14 днів'],
  [
    'benefits.returns.text',
    'Перевага 5: опис',
    'Якщо щось не підійшло — обміняємо або повернемо кошти протягом двох тижнів після отримання.',
  ],

  ['benefits.help.title', 'Перевага 6: заголовок', 'Допоможемо з вибором'],
  [
    'benefits.help.text',
    'Перевага 6: опис',
    'Напишіть у Telegram — підберемо бокс чи палету під ваш бюджет і порахуємо доставку у ваше місто.',
  ],
]

const existing = new Set(db.siteTexts.map((row) => row.key))
let nextId = Math.max(0, ...db.siteTexts.map((row) => Number(row.id) || 0)) + 1
let added = 0

for (const [key, label, value] of TEXTS) {
  if (existing.has(key)) continue
  db.siteTexts.push({ id: String(nextId++), key, label, value, section: SECTION })
  added += 1
}

writeFileSync('db.json', JSON.stringify(db, null, 2) + '\n')
console.log(`benefits texts: added ${added}, total siteTexts ${db.siteTexts.length}`)
