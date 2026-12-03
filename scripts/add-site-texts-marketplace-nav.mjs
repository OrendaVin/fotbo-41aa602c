// Adds the editable site texts for the marketplace navigation (sellers
// directory, chat, seller cabinet) to db.json (collection `siteTexts`).
//
// Idempotent: a key that already exists is skipped, so running it twice never
// duplicates a row. The same keys are mirrored in the DEFAULTS map of
// src/store/siteTexts.jsx so the first paint is correct before the fetch.
import { readFileSync, writeFileSync } from 'node:fs'

const DB_PATH = new URL('../db.json', import.meta.url)

const TEXTS = [
  // --- Шапка ---------------------------------------------------------------
  ['Шапка', 'nav.sellers', 'Меню: Продавці', 'Продавці'],
  ['Шапка', 'nav.messages', 'Меню: Повідомлення', 'Повідомлення'],
  ['Шапка', 'nav.sellerCabinet', 'Меню: Кабінет продавця', 'Кабінет продавця'],
  ['Шапка', 'nav.sellerJoin', 'Меню: Стати продавцем', 'Стати продавцем'],
  ['Шапка', 'nav.logout', 'Меню: Вийти', 'Вийти'],
  ['Шапка', 'header.accountMenu', 'Шапка: підпис меню акаунта', 'Мій акаунт'],
  // --- Підвал --------------------------------------------------------------
  ['Підвал', 'footer.sellers', 'Підвал: Продавці', 'Продавці'],
  ['Підвал', 'footer.sellerJoin', 'Підвал: Продавати на сайті', 'Продавати на BoxAmazon'],
]

const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const rows = Array.isArray(db.siteTexts) ? db.siteTexts : []
const existing = new Set(rows.map((row) => row.key))

let nextId = rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1
let added = 0

for (const [section, key, label, value] of TEXTS) {
  if (existing.has(key)) continue
  rows.push({ id: String(nextId++), key, label, value, section })
  existing.add(key)
  added += 1
}

db.siteTexts = rows
writeFileSync(DB_PATH, `${JSON.stringify(db, null, 2)}\n`)
console.log(`siteTexts: +${added} (total ${rows.length})`)
