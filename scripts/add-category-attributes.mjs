// One-off patch: teach the admin panel the section-specific listing fields.
//
// The seller form asks a car for its make and year, a dress for its size, a flat
// for its rooms — see src/data/categoryFields.js. Those values are stored flat on
// the product as `attr_<key>`, so the owner must be able to edit the very same
// keys in the admin panel. This script writes them into admin.config.json once,
// next to the fields each catalog section already has.
//
// Run once: node scripts/add-category-attributes.mjs
import { readFileSync, writeFileSync } from 'fs'
import { CATEGORY_FIELDS, CONDITION_OPTIONS, attrKey } from '../src/data/categoryFields.js'

const CONFIG_PATH = new URL('../admin.config.json', import.meta.url)
const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'))

// The four fields every listing carries, whatever the section.
const SHARED_FIELDS = [
  {
    name: 'condition',
    label: 'Стан товару',
    type: 'select',
    group: 'Основне',
    options: CONDITION_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
  },
  { name: 'quantity', label: 'Кількість, шт.', type: 'number', group: 'Основне' },
  {
    name: 'delivery',
    label: 'Доставка',
    type: 'text',
    group: 'Основне',
    hint: 'Наприклад: «Нова пошта, 2–5 днів» або «Самовивіз».',
  },
  {
    name: 'bargaining',
    label: 'Торг',
    type: 'boolean',
    group: 'Основне',
    onLabel: 'Можливий торг',
    offLabel: 'Фіксована ціна',
  },
]

function adminField(field) {
  const base = { name: attrKey(field.key), label: field.label, group: 'Характеристики' }
  if (field.type === 'select') {
    return {
      ...base,
      type: 'select',
      options: field.options.map((value) => ({ value, label: value })),
    }
  }
  if (field.type === 'number') return { ...base, type: 'number' }
  return { ...base, type: 'text' }
}

let touched = 0

for (const [collection, fields] of Object.entries(CATEGORY_FIELDS)) {
  const resource = config.resources?.[collection]
  if (!resource) continue

  const list = Array.isArray(resource.fields) ? [...resource.fields] : []
  const existing = new Set(list.map((field) => field.name))

  const additions = [
    ...SHARED_FIELDS.filter((field) => !existing.has(field.name)),
    ...fields.map(adminField).filter((field) => !existing.has(field.name)),
  ]
  if (!additions.length) continue

  // Insert before the photos block, so the form reads: основне → характеристики
  // → фото → показ на сайті.
  const imagesIndex = list.findIndex((field) => field.name === 'images')
  const insertAt = imagesIndex === -1 ? list.length : imagesIndex
  list.splice(insertAt, 0, ...additions)

  resource.fields = list
  touched += 1
  console.log(`${collection}: +${additions.length} полів`)
}

writeFileSync(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`)
console.log(`Готово — оновлено розділів: ${touched}`)
