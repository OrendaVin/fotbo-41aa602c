// The catalog sections, in one place.
//
// Every listing on the site lives in its own db.json collection, and each
// collection has THREE names that used to be spelled out separately in every
// file: the collection itself (`electronics`), the URL segment of its product
// page (`/electronics`, `/box` for boxes, `/pallet` for pallets), and the short
// `kind` a cart line or a favourite carries (`electronics`, `box`, `pallet`).
//
// Writing that list three times in five files is how a section goes missing:
// «Електроніка» was loaded by nobody, so four approved listings were invisible
// on the home page and in the catalog. This module is now the only place the
// list is written down — the storefront, the product page, the favourites and
// the cart all read it from here.

export const CATALOG_SECTIONS = [
  { collection: 'boxes', basePath: '/box', kind: 'box', label: 'Бокси' },
  { collection: 'pallets', basePath: '/pallet', kind: 'pallet', label: 'Палети' },
  { collection: 'electronics', basePath: '/electronics', kind: 'electronics', label: 'Електроніка' },
  { collection: 'clothing', basePath: '/clothing', kind: 'clothing', label: 'Одяг' },
  { collection: 'shoes', basePath: '/shoes', kind: 'shoes', label: 'Взуття' },
  { collection: 'furniture', basePath: '/furniture', kind: 'furniture', label: 'Меблі' },
  { collection: 'cars', basePath: '/cars', kind: 'cars', label: 'Автомобілі' },
  { collection: 'realestate', basePath: '/realestate', kind: 'realestate', label: 'Нерухомість' },
  { collection: 'services', basePath: '/services', kind: 'services', label: 'Послуги' },
  { collection: 'kids', basePath: '/kids', kind: 'kids', label: 'Дитяче' },
  { collection: 'other', basePath: '/other', kind: 'other', label: 'Інше' },
]

/** Every collection name the storefront reads, in display order. */
export const CATALOG_COLLECTIONS = CATALOG_SECTIONS.map((section) => section.collection)

/** A section by its db.json collection name. */
export const sectionByCollection = (collection) =>
  CATALOG_SECTIONS.find((section) => section.collection === collection) || null

/** A section by the first URL segment of its product page (`/electronics`). */
export const sectionByBasePath = (basePath) =>
  CATALOG_SECTIONS.find((section) => section.basePath === basePath) || null

/** A section by the short `kind` a cart line or a favourite stores. */
export const sectionByKind = (kind) =>
  CATALOG_SECTIONS.find((section) => section.kind === kind) || null

/** `/electronics` — where a listing of this kind opens. Boxes keep `/box`. */
export const basePathOfKind = (kind) => sectionByKind(kind)?.basePath || '/box'

/** «Електроніка» — the human name of a cart line's kind. */
export const labelOfKind = (kind) => sectionByKind(kind)?.label || 'Товар'
