// ── WHAT KIND OF PAGE IS THIS? — the vocabulary of the inventory ────────────
//
// Advertising needs one question answered before anything can be sold: what IS
// this address? A category is not a listing, a checkout is not a shop, and a
// banner on an invoice is in the way of the one thing that page is for.
//
// THIS MODULE HAS NO REACT AND NO APP IMPORT, on purpose. Three very different
// readers share one vocabulary:
//
//   the browser (src/lib/sitePages.js, the admin panel)  — re-exported there, so
//                                                          every existing import
//                                                          keeps working;
//   the server (server-banner-inventory.js, node)        — the category tree it
//                                                          derives is typed with
//                                                          exactly these ids;
//   the pure inventory logic (src/lib/bannerInventory.js) — shared by both.
//
// One list, three readers, no second copy that can drift.
//
// TWO VOCABULARIES LIVE HERE
//
//   PAGE_TYPES      what a page IS ('category', 'listing', 'service' …) and
//                   whether that kind of page may carry advertising at all;
//   AD_AVAILABILITY how a place stands TODAY (open / hidden / removed / closed).
//                   A type is a rule; an availability is a fact about one page,
//                   and it is a fact because a row in db.json says so.

// ── The types, in the order the panel lists them ───────────────────────────
// `ad: false` types never sell advertising: a banner on a checkout, an invoice
// or somebody's account is in the way of the one thing that page is for.
//
// `routePattern` is the SHAPE of an address of that kind, used where a real
// address cannot be named: an advertiser's contract, or the admin table's
// «Сторінка сайту» cell. It is a shape, never a page — the real pages come from
// the Router's own registry (src/lib/sitePages.js). A listing lives on a
// per-section address, so its shape is built from the sections themselves and
// this field is left empty there (src/lib/adSlotRegistry.js fills it).
export const PAGE_TYPES = [
  { id: 'home', label: 'Головна', hint: 'Перший екран сайту', ad: true, routePattern: '/' },
  {
    id: 'catalog',
    label: 'Каталог',
    hint: 'Усі товари одним списком',
    ad: true,
    routePattern: '/catalog',
  },
  {
    id: 'category',
    label: 'Категорії',
    hint: 'Один розділ каталогу',
    ad: true,
    routePattern: '/catalog?category=…',
  },
  {
    id: 'subcategory',
    label: 'Підкатегорії',
    hint: 'Звужений список усередині розділу',
    ad: true,
    routePattern: '/catalog?category=…&q=…',
  },
  {
    id: 'search',
    label: 'Пошук',
    hint: 'Результати пошуку за словом',
    ad: true,
    routePattern: '/catalog?q=…',
  },
  {
    id: 'listing',
    label: 'Оголошення',
    hint: 'Сторінка одного товару',
    ad: true,
    routePattern: '',
  },
  {
    id: 'seller',
    label: 'Продавці',
    hint: 'Довідник магазинів',
    ad: true,
    routePattern: '/sellers',
  },
  {
    id: 'shop',
    label: 'Магазини',
    hint: 'Публічна сторінка продавця',
    ad: true,
    routePattern: '/seller/:slug',
  },
  {
    id: 'content',
    label: 'Інформаційні',
    hint: 'Статті, питання, тарифи',
    ad: true,
    routePattern: '/info/:slug · /faq · /articles',
  },
  {
    id: 'jobs',
    label: 'Робота',
    hint: 'Вакансії та сторінка вакансії',
    ad: true,
    routePattern: '/jobs · /jobs/:slug',
  },
  {
    id: 'service',
    label: 'Службові',
    hint: 'Кошик, оплата, кабінет — реклами немає',
    ad: false,
    routePattern: '/cart · /checkout · /account',
  },
]

export const TYPE_BY_ID = Object.fromEntries(PAGE_TYPES.map((type) => [type.id, type]))
export const TYPE_RANK = Object.fromEntries(PAGE_TYPES.map((type, index) => [type.id, index]))

/**
 * The kinds of page advertising may stand on. `service` pages (cart, checkout,
 * cabinet) are left out on purpose — see `ad: false` above.
 */
export const AD_PAGE_TYPES = PAGE_TYPES.filter((type) => type.ad !== false)

/** The shape of an address of this kind; empty when the kind has no single shape. */
export function pageTypeRoute(type) {
  return TYPE_BY_ID[String(type || '')]?.routePattern || ''
}

/** The two types the catalog tree produces: a category and its subcategories. */
export const CATEGORY_PAGE_TYPES = ['category', 'subcategory']

/** «Категорії» — the label of a type; an unknown type is printed as it is. */
export function pageTypeLabel(type) {
  return TYPE_BY_ID[String(type || '')]?.label || String(type || '—')
}

/** One line about what the type means — used as the chip's title in the panel. */
export function pageTypeHint(type) {
  return TYPE_BY_ID[String(type || '')]?.hint || ''
}

/** Is this record a catalog category or a subcategory of one? */
export function isCategoryType(type) {
  return CATEGORY_PAGE_TYPES.includes(String(type || ''))
}

/**
 * Where a page stands for advertising when nobody said otherwise. Only the
 * service pages are closed, and a page whose type is unknown is closed too — a
 * banner is never dropped on a page nobody has looked at yet.
 */
export function defaultAdStatus(type) {
  const entry = TYPE_BY_ID[String(type || '')]
  if (!entry) return false
  return entry.ad !== false
}

/** «Доступна для реклами» / «Реклами немає» — the status column's words. */
export function adStatusLabel(page) {
  return page?.adEnabled ? 'Доступна для реклами' : 'Реклами немає'
}

// ── How a place stands today ───────────────────────────────────────────────
//
// `open`    the address works and may carry a banner;
// `hidden`  the owner switched the tile off in the panel: the address still
//           opens, but the storefront does not link it — no banner is sold;
// `removed` the category the place belonged to was deleted (or its address
//           points at a section that does not exist). The place keeps its
//           record, because banners sold to it have a history;
// `closed`  a page that never sells advertising (cart, checkout, cabinet).
export const AD_AVAILABILITY = [
  { id: 'open', label: 'Доступна для реклами', short: 'Відкрита', tone: 'open' },
  { id: 'hidden', label: 'Прихована в каталозі', short: 'Прихована', tone: 'warn' },
  { id: 'removed', label: 'Видалена з каталогу', short: 'Видалена', tone: 'closed' },
  { id: 'closed', label: 'Реклами немає', short: 'Закрита', tone: 'closed' },
]

const AVAILABILITY_BY_ID = Object.fromEntries(AD_AVAILABILITY.map((item) => [item.id, item]))

/** The one sentence that explains a status, written once. */
export const AVAILABILITY_NOTE = {
  open: '',
  hidden:
    'Категорію приховано в каталозі: адреса відкривається, але на сайті її не видно — банер тут не продається.',
  removed:
    'Категорії більше немає в каталозі: банер на цій адресі не показується, а історія раніше розміщених банерів зберігається.',
  closed:
    'Службова сторінка — реклама тут не показується: банер заважав би покупцю.',
}

/** «Доступна для реклами» (or the short form for a chip). An unknown id is `closed`. */
export function availabilityLabel(id, { short = false } = {}) {
  const entry = AVAILABILITY_BY_ID[String(id || '')] || AVAILABILITY_BY_ID.closed
  return short ? entry.short : entry.label
}

/** `open` / `warn` / `closed` — which colour the status dot takes. */
export function availabilityTone(id) {
  return (AVAILABILITY_BY_ID[String(id || '')] || AVAILABILITY_BY_ID.closed).tone
}

/** A page record → its availability. `adEnabled` stays the truth for pages. */
export function pageAvailability(page) {
  if (page?.availability) return String(page.availability)
  return page?.adEnabled ? 'open' : 'closed'
}

/** The status filter's options, with the real rows counted. */
export function availabilityOptions(rows = [], { all = 'Усі статуси' } = {}) {
  const list = Array.isArray(rows) ? rows : []
  const counted = (id) => list.filter((row) => pageAvailability(row) === id).length
  return [
    { id: 'all', label: all, count: list.length, tone: 'open' },
    ...AD_AVAILABILITY.map((item) => ({ ...item, count: counted(item.id) })).filter(
      (item) => item.count > 0
    ),
  ]
}
