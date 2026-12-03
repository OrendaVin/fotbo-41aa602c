// One-off patch: give every catalog section a dedicated «Відео» field.
//
// A seller may attach a clip to a listing as well as photos — see
// src/features/seller/SellerProductForm.jsx, which saves it into the product's
// `video` array. The owner must be able to see and replace that clip in the
// admin panel, so this script writes a `video` field into every catalog
// resource of admin.config.json, right after the photos.
//
// «Бокси» and «Палети» already had it; the rest of the sections get it here.
//
// Run once: node scripts/add-product-video-field.mjs
import { readFileSync, writeFileSync } from 'fs'

const CONFIG_PATH = new URL('../admin.config.json', import.meta.url)
const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'))

// Every resource that holds a listing a buyer can open.
const CATALOG_COLLECTIONS = [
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

const VIDEO_FIELD = {
  name: 'video',
  label: 'Відео товару',
  type: 'files',
  accept: 'video/*',
  hint: 'Короткий ролик про товар — MP4, MOV або WEBM. Покупець побачить його у галереї на сторінці товару, а картка в каталозі отримає позначку «Відео».',
}

let touched = 0

for (const collection of CATALOG_COLLECTIONS) {
  const resource = config.resources?.[collection]
  if (!resource || !Array.isArray(resource.fields)) continue

  // «Бокси» and «Палети» already had the field — give it the same wording as
  // the sections added below, so the panel reads the same everywhere.
  const existing = resource.fields.find((field) => field.name === 'video')
  if (existing) {
    existing.label = VIDEO_FIELD.label
    existing.hint = VIDEO_FIELD.hint
    continue
  }

  const index = resource.fields.findIndex((field) => field.name === 'images')
  if (index === -1) continue

  // The photos field already accepts video files; say so in its label so the
  // owner is not surprised when a clip shows up in the gallery.
  const images = resource.fields[index]
  if (images.label === 'Фото') images.label = 'Фото та відео'

  resource.fields.splice(index + 1, 0, { ...VIDEO_FIELD })
  touched += 1
}

writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n')
console.log(`admin.config.json: «Відео товару» додано до ${touched} розділів каталогу`)
