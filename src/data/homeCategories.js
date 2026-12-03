// ── The home page category grid: 18 tiles, every one a real door ───────────
//
// The brief for the front page names sixteen categories a buyer must be able
// to start from (авто, нерухомість, робота, електроніка, телефони, комп’ютери,
// дитячий світ, одяг і взуття, дім і сад, будівництво, шини, послуги, тварини,
// спорт, аксесуари, інше). This shop already has two sections of its own —
// «Бокси» and «Палети» — and they hold most of the goods, so they lead the
// grid: a front page that hides the shop’s main product behind a catalog tab
// is a front page nobody shops from.
//
// ONE RULE: nothing here is decoration. Every tile and every chip resolves to
// a URL the catalog can actually honour. The catalog’s filter engine
// (`src/features/catalog/useCatalogFilters.js`) reads exactly these query keys:
//
//   category → the db.json collection (boxes, cars, electronics …)
//   q        → a word every word of which must be found in the listing text
//   deal     → the deal type; only «Нерухомість» carries that sub-filter
//
// A tile therefore never needs its own route: it is `/catalog?category=…`, and
// the sub-filter is a word a seller themselves typed — the subcategory list is
// the same taxonomy the seller’s form offers (src/data/categoryFields.js), so
// a chip fills up as soon as listings are published under it.
//
// SHAPE
//   slug        stable handle (also the React key)
//   name        the label a buyer reads
//   hint        the line shown instead of a count when nothing is published yet
//   icon        glyph key, drawn in PopularCategories.jsx
//   sections    the collections this tile counts (one, sometimes two)
//   params      the query the tile opens; `category` is the primary section
//   path        '/catalog' by default; «Робота» is its own page
//   match       lowercase stems a listing must contain to belong to a SLICE of
//               a section (Телефони is a slice of electronics). Empty = the
//               whole section, which is the honest default.
//   subcategories  the chips under the tile: `q` (a search word), `deal` (a
//               deal type) or `params` (another section entirely)
//   note        explanation for a tile whose subcategories live on another page
//
// This list is the TAXONOMY — how the catalogue filter engine behaves, and the
// fallback wording. What the owner can edit (order, visibility, names, which
// slice a tile opens) is stored as rows in db.json `homeCategories` and merged
// over this list by `src/lib/homeCategoryTree.js`. Nothing here is a UI
// decision, so it stays in code; everything an owner may want to change does
// not.

export const CATALOG_PATH = '/catalog'

/** `/catalog?category=cars&q=седан` — one place that builds a catalog address. */
export function catalogHref(params = {}) {
  const search = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value == null || value === '' || value === 'all') return
    search.set(key, String(value))
  })

  const queryString = search.toString()
  return queryString ? `${CATALOG_PATH}?${queryString}` : CATALOG_PATH
}

export const HOME_CATEGORIES = [
  {
    slug: 'boxes',
    name: 'Бокси',
    hint: 'Збірні набори',
    icon: 'boxes',
    sections: ['boxes'],
    params: { category: 'boxes' },
    match: [],
    subcategories: [
      { slug: 'boxes-electronics', label: 'Мікс електроніки', q: 'електронік' },
      { slug: 'boxes-gadgets', label: 'Аудіо та гаджети', q: 'гаджет' },
      { slug: 'boxes-appliances', label: 'Побутова техніка', q: 'побутов' },
      { slug: 'boxes-accessories', label: 'Аксесуари', q: 'аксесуар' },
      { slug: 'boxes-home', label: 'Для дому', q: 'дім' },
    ],
  },
  {
    slug: 'pallets',
    name: 'Палети',
    hint: 'Опт для бізнесу',
    icon: 'pallets',
    sections: ['pallets'],
    params: { category: 'pallets' },
    match: [],
    subcategories: [
      { slug: 'pallets-electronics', label: 'Мікс електроніки', q: 'електронік' },
      { slug: 'pallets-appliances', label: 'Побутова техніка', q: 'побутов' },
      { slug: 'pallets-tools', label: 'Інструменти', q: 'інструмент' },
      { slug: 'pallets-resale', label: 'Для перепродажу', q: 'перепродаж' },
    ],
  },
  {
    slug: 'cars',
    name: 'Автомобілі',
    hint: 'Авто й запчастини',
    icon: 'car',
    sections: ['cars'],
    params: { category: 'cars' },
    match: [],
    subcategories: [
      { slug: 'cars-suv', label: 'Позашляховики', q: 'позашляховик' },
      { slug: 'cars-sedan', label: 'Седани', q: 'седан' },
      { slug: 'cars-moto', label: 'Мото', q: 'мото' },
      { slug: 'cars-parts', label: 'Запчастини', q: 'запчастин' },
      { slug: 'cars-wheels', label: 'Диски', q: 'диски' },
    ],
  },
  {
    slug: 'realestate',
    name: 'Нерухомість',
    hint: 'Продаж та оренда',
    icon: 'home',
    sections: ['realestate'],
    params: { category: 'realestate' },
    match: [],
    subcategories: [
      { slug: 'realestate-flats', label: 'Квартири', q: 'квартир' },
      { slug: 'realestate-houses', label: 'Будинки', q: 'будин' },
      { slug: 'realestate-land', label: 'Ділянки', q: 'ділянк' },
      { slug: 'realestate-commercial', label: 'Комерційна', q: 'комерційн' },
      { slug: 'realestate-rent', label: 'Оренда', deal: 'Оренда' },
      { slug: 'realestate-sale', label: 'Продаж', deal: 'Продаж' },
    ],
  },
  {
    slug: 'jobs',
    name: 'Робота',
    hint: 'Вакансії',
    icon: 'briefcase',
    path: '/jobs',
    params: {},
    sections: ['jobs'],
    match: [],
    subcategories: [],
    note: 'Вакансії мають власну сторінку з пошуком за містом, типом зайнятості та зарплатою.',
  },
  {
    slug: 'electronics',
    name: 'Електроніка',
    hint: 'Техніка та гаджети',
    icon: 'chip',
    sections: ['electronics'],
    params: { category: 'electronics' },
    match: [],
    subcategories: [
      { slug: 'electronics-phones', label: 'Смартфони', q: 'смартфон' },
      { slug: 'electronics-laptops', label: 'Ноутбуки', q: 'ноутбук' },
      { slug: 'electronics-tv', label: 'Телевізори', q: 'телевізор' },
      { slug: 'electronics-audio', label: 'Навушники', q: 'навушник' },
      { slug: 'electronics-appliances', label: 'Побутова техніка', q: 'побутов' },
    ],
  },
  {
    slug: 'phones',
    name: 'Телефони',
    hint: 'Смартфони й планшети',
    icon: 'phone',
    sections: ['electronics'],
    params: { category: 'electronics' },
    match: ['смартфон', 'телефон', 'iphone', 'samsung', 'xiaomi', 'redmi', 'pixel', 'galaxy', 'планшет'],
    subcategories: [
      { slug: 'phones-apple', label: 'Apple iPhone', q: 'iphone' },
      { slug: 'phones-samsung', label: 'Samsung', q: 'samsung' },
      { slug: 'phones-xiaomi', label: 'Xiaomi / Redmi', q: 'xiaomi' },
      { slug: 'phones-rugged', label: 'Google Pixel', q: 'pixel' },
      { slug: 'phones-tablets', label: 'Планшети', q: 'планшет' },
      { slug: 'phones-accessories', label: 'Аксесуари', q: 'аксесуар' },
    ],
  },
  {
    slug: 'computers',
    name: 'Комп’ютери',
    hint: 'Ноутбуки та ПК',
    icon: 'laptop',
    sections: ['electronics'],
    params: { category: 'electronics' },
    match: ['ноутбук', 'комп', 'монітор', 'перифер', 'процесор', 'відеокарт', 'ssd', 'клаів'],
    subcategories: [
      { slug: 'computers-laptops', label: 'Ноутбуки', q: 'ноутбук' },
      { slug: 'computers-desktops', label: 'Стаціонарні ПК', q: 'пк' },
      { slug: 'computers-monitors', label: 'Монітори', q: 'монітор' },
      { slug: 'computers-parts', label: 'Комплектуючі', q: 'комплектуюч' },
      { slug: 'computers-peripherals', label: 'Периферія', q: 'перифер' },
    ],
  },
  {
    slug: 'kids',
    name: 'Дитячий світ',
    hint: 'Іграшки та коляски',
    icon: 'toy',
    sections: ['kids'],
    params: { category: 'kids' },
    match: [],
    subcategories: [
      { slug: 'kids-toys', label: 'Іграшки', q: 'іграшк' },
      { slug: 'kids-strollers', label: 'Коляски', q: 'коляск' },
      { slug: 'kids-seats', label: 'Автокрісла', q: 'автокрісл' },
      { slug: 'kids-clothes', label: 'Дитячий одяг', q: 'одяг' },
      { slug: 'kids-bikes', label: 'Велосипеди', q: 'велосипед' },
    ],
  },
  {
    slug: 'apparel',
    name: 'Одяг і взуття',
    hint: 'Жіноче, чоловіче',
    icon: 'hanger',
    sections: ['clothing', 'shoes'],
    params: { category: 'clothing' },
    match: [],
    subcategories: [
      { slug: 'apparel-women', label: 'Жіночий одяг', q: 'жіноч' },
      { slug: 'apparel-men', label: 'Чоловічий одяг', q: 'чоловіч' },
      { slug: 'apparel-dresses', label: 'Сукні', q: 'сукн' },
      { slug: 'apparel-sneakers', label: 'Кросівки', params: { category: 'shoes', q: 'кросівк' } },
      { slug: 'apparel-shoes', label: 'Усе взуття', params: { category: 'shoes' } },
    ],
  },
  {
    slug: 'homeGarden',
    name: 'Дім і сад',
    hint: 'Меблі та декор',
    icon: 'sofa',
    sections: ['furniture'],
    params: { category: 'furniture' },
    match: [],
    subcategories: [
      { slug: 'homeGarden-sofas', label: 'Дивани та крісла', q: 'диван' },
      { slug: 'homeGarden-beds', label: 'Ліжка', q: 'ліжк' },
      { slug: 'homeGarden-wardrobes', label: 'Шафи', q: 'шаф' },
      { slug: 'homeGarden-tables', label: 'Столи', q: 'стіл' },
      { slug: 'homeGarden-decor', label: 'Декор', q: 'декор' },
      { slug: 'homeGarden-lighting', label: 'Освітлення', q: 'освітл' },
    ],
  },
  {
    slug: 'building',
    name: 'Будівництво і ремонт',
    hint: 'Інструменти й матеріали',
    icon: 'tools',
    sections: ['other'],
    params: { category: 'other' },
    match: ['інструмент', 'будматеріал', 'сантехнік', 'ремонт', 'будівниц', 'плитк', 'цемент'],
    subcategories: [
      { slug: 'building-tools', label: 'Інструменти', q: 'інструмент' },
      { slug: 'building-materials', label: 'Будматеріали', q: 'будматеріал' },
      { slug: 'building-plumbing', label: 'Сантехніка', q: 'сантехнік' },
      { slug: 'building-masters', label: 'Майстри та ремонт', params: { category: 'services', q: 'ремонт' } },
    ],
  },
  {
    slug: 'tires',
    name: 'Шини та диски',
    hint: 'Колеса та диски',
    icon: 'wheel',
    sections: ['cars'],
    params: { category: 'cars' },
    match: ['шин', 'диск', 'колес'],
    subcategories: [
      { slug: 'tires-tyres', label: 'Шини', q: 'шини' },
      { slug: 'tires-rims', label: 'Диски', q: 'диски' },
      { slug: 'tires-sets', label: 'Колеса в зборі', q: 'колес' },
      { slug: 'tires-moto', label: 'Мотошини', q: 'мото' },
    ],
  },
  {
    slug: 'services',
    name: 'Послуги',
    hint: 'Ремонт, перевезення',
    icon: 'gear',
    sections: ['services'],
    params: { category: 'services' },
    match: [],
    subcategories: [
      { slug: 'services-repair', label: 'Ремонт і будівництво', q: 'ремонт' },
      { slug: 'services-moving', label: 'Перевезення', q: 'перевезен' },
      { slug: 'services-cleaning', label: 'Прибирання', q: 'прибиран' },
      { slug: 'services-beauty', label: 'Краса та здоров’я', q: 'краса' },
      { slug: 'services-tutoring', label: 'Навчання', q: 'навчан' },
      { slug: 'services-auto', label: 'Автосервіс', q: 'автосервіс' },
    ],
  },
  {
    slug: 'animals',
    name: 'Тварини',
    hint: 'Зоотовари та корм',
    icon: 'paw',
    sections: ['other'],
    params: { category: 'other' },
    match: ['тварин', 'зоотовар', 'корм', 'акваріум', 'собак', 'кот', 'птах'],
    subcategories: [
      { slug: 'animals-goods', label: 'Зоотовари', q: 'зоотовар' },
      { slug: 'animals-food', label: 'Корм', q: 'корм' },
      { slug: 'animals-aquarium', label: 'Акваріуми', q: 'акваріум' },
      { slug: 'animals-dogs', label: 'Для собак', q: 'собак' },
      { slug: 'animals-cats', label: 'Для котів', q: 'кот' },
    ],
  },
  {
    slug: 'sport',
    name: 'Спорт і відпочинок',
    hint: 'Велосипеди, туризм',
    icon: 'dumbbell',
    sections: ['other'],
    params: { category: 'other' },
    match: ['спорт', 'велосипед', 'тренажер', 'туризм', 'риболов', 'кемпінг', 'самокат'],
    subcategories: [
      { slug: 'sport-bikes', label: 'Велосипеди', q: 'велосипед' },
      { slug: 'sport-gym', label: 'Тренажери', q: 'тренажер' },
      { slug: 'sport-tourism', label: 'Туризм', q: 'туризм' },
      { slug: 'sport-fishing', label: 'Риболовля', q: 'риболов' },
    ],
  },
  {
    slug: 'accessories',
    name: 'Аксесуари',
    hint: 'Сумки, годинники',
    icon: 'bag',
    sections: ['clothing'],
    params: { category: 'clothing' },
    match: ['аксесуар', 'сумк', 'рюкзак', 'годинник', 'прикрас', 'окуляр', 'ремен', 'біжутер'],
    subcategories: [
      { slug: 'accessories-bags', label: 'Сумки та рюкзаки', q: 'сумк' },
      { slug: 'accessories-watches', label: 'Годинники', q: 'годинник' },
      { slug: 'accessories-jewelry', label: 'Прикраси', q: 'прикрас' },
      { slug: 'accessories-glasses', label: 'Окуляри', q: 'окуляр' },
      { slug: 'accessories-belts', label: 'Ремені', q: 'ремен' },
    ],
  },
  {
    slug: 'other',
    name: 'Інші товари',
    hint: 'Хобі та обладнання',
    icon: 'grid',
    sections: ['other'],
    params: { category: 'other' },
    match: [],
    subcategories: [
      { slug: 'other-hobby', label: 'Хобі', q: 'хобі' },
      { slug: 'other-music', label: 'Музичні інструменти', q: 'музичн' },
      { slug: 'other-books', label: 'Книги', q: 'книг' },
      { slug: 'other-equipment', label: 'Обладнання', q: 'обладнан' },
    ],
  },
]

/** Where a tile goes: its own page («Робота») or the catalog with its filter. */
export function categoryHref(category) {
  if (!category) return CATALOG_PATH
  if (category.path && category.path !== CATALOG_PATH) {
    return catalogHref(category.params) === CATALOG_PATH
      ? category.path
      : `${category.path}${catalogHref(category.params).slice(CATALOG_PATH.length)}`
  }
  return catalogHref(category.params)
}

/**
 * Where a chip goes. A chip either names another section outright
 * (`params`, e.g. «Усе взуття» inside «Одяг і взуття»), or it narrows the
 * tile's own section by a search word, or by the deal type of real estate.
 */
export function subcategoryHref(category, subcategory) {
  if (!subcategory) return categoryHref(category)
  if (subcategory.params) return catalogHref(subcategory.params)

  const section = category?.params?.category
  return catalogHref({
    category: section,
    q: subcategory.q,
    deal: subcategory.deal,
  })
}

// ── Counting ───────────────────────────────────────────────────────────────
// A tile prints how many published listings are behind it, so «Тварини» never
// advertises an empty room. The count is DERIVED from the listings the page
// already loaded — nothing is stored, nothing can go stale.
const attrText = (item) =>
  Object.entries(item || {})
    .filter(([key]) => key.startsWith('attr_'))
    .map(([, value]) => (typeof value === 'string' || typeof value === 'number' ? String(value) : ''))
    .join(' ')

/** Everything a chip's search word is matched against. */
export function listingHaystack(item) {
  const parts = [
    item?.name,
    item?.title,
    item?.description,
    item?.city,
    item?.cityLabel,
    Array.isArray(item?.keywords) ? item.keywords.join(' ') : item?.keywords,
    Array.isArray(item?.specs) ? item.specs.join(' ') : item?.specs,
    attrText(item),
  ]

  return parts
    .filter((value) => value != null && value !== '')
    .join(' ')
    .toLowerCase()
}

/** The catalog section a listing belongs to, however the page labelled it. */
const sectionOf = (item) => item?.kind || item?.category || item?.collection || ''

/**
 * How many listings sit behind each tile and each of its chips:
 *   { cars: { total: 4, subs: { 'cars-sedan': 1, … } } }
 *
 * `categories` is the merged tree (`mergeHomeCategoryTree()`), so a tile the
 * owner reordered or renamed is counted under its own handle. Without the
 * argument the built-in taxonomy is counted.
 *
 * A chip is counted against the section it OPENS, which is not always the
 * tile's own section — «Усе взуття» inside «Одяг і взуття» counts the shoes
 * collection — so every listing is indexed once and each chip asks the index.
 */
export function countCategories(items = [], categories = HOME_CATEGORIES) {
  const tiles = Array.isArray(categories) && categories.length ? categories : HOME_CATEGORIES

  const rows = (Array.isArray(items) ? items : [])
    .map((item) => ({
      section: sectionOf(item),
      haystack: listingHaystack(item),
      deal: String(item?.attr_dealType || ''),
    }))
    .filter((row) => row.section)

  const result = {}

  tiles.forEach((category) => {
    const ownSection = category.params?.category || category.sections?.[0]

    // The tile itself: its section(s), narrowed by `match` when it is a slice
    // of a section (Телефони inside Електроніка).
    const sections = Array.isArray(category.sections) ? category.sections : []
    const match = Array.isArray(category.match) ? category.match : []
    const total = rows.filter(
      (row) =>
        sections.includes(row.section) &&
        (!match.length || match.some((word) => row.haystack.includes(word)))
    ).length

    const subs = {}
    ;(category.subcategories || []).forEach((sub) => {
      const target = sub.params?.category || ownSection
      const words = [sub.q, sub.params?.q].filter(Boolean).map((word) => String(word).toLowerCase())

      subs[sub.slug] = rows.filter(
        (row) =>
          row.section === target &&
          words.every((word) => row.haystack.includes(word)) &&
          (!sub.deal || row.deal === sub.deal)
      ).length
    })

    result[category.slug] = { total, subs }
  })

  return result
}

export default HOME_CATEGORIES
