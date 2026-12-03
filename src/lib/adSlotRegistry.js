// ── THE CANONICAL SLOT REGISTRY — every place a banner can stand ────────────
//
// One question decides everything in «Банерна реклама»: WHERE can a banner stand,
// and what exactly is that place? This module is the only answer the site, the
// server and the panel share.
//
// A SLOT IS A PLACE, NOT A COMPONENT. `home_top` is a strip of the front page
// between the hero and the categories; `catalog_grid` is the row inserted inside
// the catalog grid. Each one is:
//
//   id / key          stable handle — a banner row names it, nothing else does
//   name              what the owner reads in the panel
//   pageTypes         which KINDS of page carry it ('home', 'catalog', 'shop'…)
//   pageRoute         the shape of the address it lives on ('/catalog?category=…')
//   position          exactly where on the page it sits
//   deviceDesktop /   which screens show it. A phone gets the same picture
//   deviceMobile      full-width; the page gutter exists on desktop only
//   status            active or disabled — disabling keeps every record and
//                     every banner's history, and simply draws nothing
//   width / height    the picture's own size, px — the admin designs to it
//   maxWidth /        the three display caps (computer, tablet, phone) and an
//   tabletMaxWidth /  optional height ceiling, so one uploaded image is enough
//   mobileMaxWidth /  for every screen. Resolved by src/lib/bannerSize.js.
//   maxHeight /
//   fitMode
//   sizeDesktop /     what the panel prints: the boxes those numbers produce on
//   sizeTablet /      each screen. Never typed in by hand — always arithmetic
//   sizeMobile        on the size above.
//
// WHAT IS DERIVED AND WHAT IS STORED — the rule that keeps this honest
//
//   The TEMPLATE below is code: it describes the strips the pages really mount
//   (src/features/home/HomePage.jsx, CatalogPage, ProductDetailPage …). So the
//   page, the position and the reserved room of a system slot come from the
//   template — editing them in a form would move a banner to a place the layout
//   does not draw, which is exactly how a shop ends up with invisible
//   advertising. The template is also the CEILING of the display width: a place
//   may be narrowed in the panel, never widened over its neighbours.
//
//   db.json → `adSlots` holds what the OWNER may change: the name, the sentence
//   describing the place, the order, the on/off switch, the two device switches
//   and the seven numbers of its size (source width/height, three display caps,
//   a height ceiling and the fit rule). A stored row is merged over its template
//   by `key`; a template with no stored row is still listed (with its built-in
//   defaults), so a place that exists on the site can never be missing from the
//   panel.
//
//   A STORED ROW WITH NO TEMPLATE IS KEPT, NOT DELETED. It means the page that
//   reserved the strip was removed or renamed; the banners sold there have a
//   history the owner still has to be able to read, so the row stays in the list
//   marked `orphan` — with its own page, position and status — and draws nothing
//   on the site.
//
// WHY NO ROUTES LIVE HERE
//
//   The real list of addresses is the Router's (src/lib/sitePages.js). This
//   module only knows the SHAPE of each kind of address, which is what a table
//   cell and an advertiser's contract need. When the panel passes the real pages
//   in, each slot also reports the addresses it covers (`pageRoutes`, capped) and
//   how many there are (`pageCount`); the server — which cannot read the Router —
//   simply omits them. Everything else is identical on both sides, because it is
//   the same code.
//
// THIS MODULE WRITES NOTHING. No banner, price, order, payment or promotion is
// read or changed here, and the VIP/ТОП system is a different one altogether.

import { CATALOG_SECTIONS } from '../features/catalog/catalogSections.js'
import { PAGE_TYPES, TYPE_BY_ID } from './pageTypes.js'
import {
  displaySizes,
  fitModeLabel,
  resolveSlotSize,
  sizeLabel,
  validateSlotSize,
} from './bannerSize.js'

const text = (value) => (value == null ? '' : String(value).trim())

/** The booleans db.json may hold as true / 'true' / 1 / '1'. */
function boolOr(value, fallback = false) {
  if (value === true || value === 'true' || value === 1 || value === '1') return true
  if (value === false || value === 'false' || value === 0 || value === '0') return false
  return fallback
}

// ── The vocabulary ─────────────────────────────────────────────────────────

/** Where on a page a strip can stand. One id per real position. */
export const SLOT_POSITIONS = [
  {
    id: 'under-header',
    label: 'Під шапкою',
    hint: 'Одразу під шапкою сайту, над заголовком сторінки.',
  },
  {
    id: 'after-hero',
    label: 'Під першим екраном',
    hint: 'Після головного банера сторінки — перше, що бачить відвідувач, коли прокрутив екран.',
  },
  {
    id: 'above-content',
    label: 'Над списком',
    hint: 'Між заголовком сторінки та сіткою оголошень.',
  },
  {
    id: 'in-content',
    label: 'Між блоками',
    hint: 'Між двома смугами вмісту — коли відвідувач уже побачив перші картки.',
  },
  {
    id: 'in-grid',
    label: 'Усередині сітки',
    hint: 'Смуга, вставлена між картками списку — після першого ряду.',
  },
  {
    id: 'inside-listing',
    label: 'Усередині оголошення',
    hint: 'Під описом товару, перед блоком продавця.',
  },
  {
    id: 'sidebar',
    label: 'Бічна колонка',
    hint: 'Вузька рейка в полі сторінки — лише на широких екранах.',
  },
  {
    id: 'bottom',
    label: 'Наприкінці сторінки',
    hint: 'Остання смуга перед підвалом сайту.',
  },
]

const POSITION_BY_ID = Object.fromEntries(SLOT_POSITIONS.map((item) => [item.id, item]))

/** «Під шапкою» — the position's name; an unknown id is printed as it is. */
export function slotPositionLabel(id) {
  return POSITION_BY_ID[text(id)]?.label || text(id) || 'Не вказано'
}

/** The sentence that explains a position — used as a title in the panel. */
export function slotPositionHint(id) {
  return POSITION_BY_ID[text(id)]?.hint || ''
}

/** The two screens every place answers for. */
export const SLOT_DEVICES = [
  {
    id: 'desktop',
    label: 'Desktop',
    hint: 'Комп’ютер і планшет у горизонтальній орієнтації — смуга в колонці сайту.',
  },
  {
    id: 'mobile',
    label: 'Mobile',
    hint: 'Телефон — та сама смуга на всю ширину екрана, з тією самою пропорцією.',
  },
]

/** «Desktop і Mobile» / «Лише Desktop» — the devices cell, written once. */
export function deviceSupportLabel(slot) {
  const desktop = slot?.deviceDesktop !== false
  const mobile = slot?.deviceMobile !== false
  if (desktop && mobile) return 'Desktop і Mobile'
  if (desktop) return 'Лише Desktop'
  if (mobile) return 'Лише Mobile'
  return 'Не показується'
}

/** Active or disabled. Disabling never deletes a record or a banner's history. */
export const SLOT_STATUS = [
  { id: 'active', label: 'Активне', hint: 'Банер цього місця показується на сторінці.' },
  {
    id: 'disabled',
    label: 'Вимкнене',
    hint: 'Місце лишається в панелі з усією історією, але на сайті його немає.',
  },
]

const STATUS_BY_ID = Object.fromEntries(SLOT_STATUS.map((item) => [item.id, item]))

/** «Активне» / «Вимкнене». */
export function slotStatusLabel(status) {
  return (STATUS_BY_ID[text(status)] || STATUS_BY_ID.disabled).label
}

// ── Page kinds a place can belong to ───────────────────────────────────────

/**
 * The gutter rail is not tied to one kind of page — it runs beside every page
 * of the site — so the registry has one extra pseudo-type the page vocabulary
 * does not need.
 */
export const GLOBAL_PAGE_TYPE = {
  id: 'global',
  label: 'Усі сторінки',
  hint: 'Місце живе в полі кожної сторінки сайту.',
}

/** The page kinds advertising may stand on, in the panel's order. */
export const SLOT_PAGE_TYPES = [
  ...PAGE_TYPES.filter((type) => type.ad !== false).map(({ id, label, hint }) => ({
    id,
    label,
    hint,
  })),
  GLOBAL_PAGE_TYPE,
]

const PAGE_TYPE_BY_ID = Object.fromEntries(SLOT_PAGE_TYPES.map((type) => [type.id, type]))

/** «Головна» / «Каталог» … — the page kind's name. */
export function slotPageTypeLabel(id) {
  return PAGE_TYPE_BY_ID[text(id)]?.label || TYPE_BY_ID[text(id)]?.label || text(id) || '—'
}

/** The shape of an address of this kind — what a contract and a table need. */
export function routePatternOf(pageType) {
  const type = text(pageType)
  if (type === 'global') return 'усі сторінки сайту'
  // A listing lives on a per-section address (`/box/:slug`, `/electronics/:slug`):
  // the sections are the site's own list, so the shape is built from them.
  if (type === 'listing') {
    const paths = CATALOG_SECTIONS.map((section) => `${section.basePath}/:slug`)
    const head = paths.slice(0, 3).join(' · ')
    const rest = paths.length - 3
    return rest > 0 ? `${head} та ще ${rest}` : head
  }
  return TYPE_BY_ID[type]?.routePattern || ''
}

// ── The templates: the strips the pages really mount ───────────────────────
//
// One row per mount point in the storefront. `placement` is the legacy column
// the existing panel filters by (home / catalog / listing / shop / content /
// rails) and it is kept because banners already reference these keys.
//
// CHANGING A KEY HERE RENAMES A PLACE. A banner attached to the old key would
// lose its slot, so keys are permanent: a new strip gets a new key.

export const SLOT_TEMPLATES = [
  {
    key: 'home_top',
    name: 'Головна — під банером',
    description:
      'Широка смуга одразу під першим екраном, над категоріями. Найпомітніше місце на сайті.',
    pageTypes: ['home'],
    placement: 'home',
    position: 'after-hero',
    maxWidth: 1240,
    ratio: '6/1',
    minHeight: 64,
    sortOrder: 10,
  },
  {
    key: 'home_mid',
    name: 'Головна — усередині сторінки',
    description:
      'Друга смуга на головній: між каталогом і магазинами. Показується після того, як відвідувач побачив товари.',
    pageTypes: ['home'],
    placement: 'home',
    position: 'in-content',
    maxWidth: 1240,
    ratio: '6/1',
    minHeight: 64,
    sortOrder: 20,
  },
  {
    key: 'home_bottom',
    name: 'Головна — наприкінці',
    description:
      'Смуга перед смугою зв’язку й підвалом: її бачить той, хто дочитав головну до кінця.',
    pageTypes: ['home'],
    placement: 'home',
    position: 'bottom',
    maxWidth: 1240,
    ratio: '8/1',
    minHeight: 56,
    sortOrder: 30,
  },
  {
    key: 'catalog',
    name: 'Каталог — над товарами',
    description:
      'Смуга над сіткою каталогу. Її бачать ті, хто вже шукає конкретну річ — і в каталозі, і в розділі, і в результатах пошуку.',
    pageTypes: ['catalog', 'category', 'subcategory', 'search'],
    placement: 'catalog',
    position: 'above-content',
    maxWidth: 1240,
    ratio: '8/1',
    minHeight: 56,
    sortOrder: 40,
  },
  {
    key: 'catalog_grid',
    name: 'Каталог — усередині сітки',
    description:
      'Смуга між картками: вставляється після першого ряду оголошень, тому не відсуває список і не рве сітку.',
    pageTypes: ['catalog', 'category', 'subcategory', 'search'],
    placement: 'catalog',
    position: 'in-grid',
    maxWidth: 600,
    ratio: '4/1',
    minHeight: 48,
    sortOrder: 50,
  },
  {
    key: 'catalog_bottom',
    name: 'Каталог — наприкінці списку',
    description: 'Смуга під останнім рядом карток, перед підвалом каталогу.',
    pageTypes: ['catalog', 'category', 'subcategory', 'search'],
    placement: 'catalog',
    position: 'bottom',
    maxWidth: 1240,
    ratio: '8/1',
    minHeight: 56,
    sortOrder: 60,
  },
  {
    key: 'listing_inline',
    name: 'Оголошення — під описом',
    description:
      'Смуга на сторінці товару: під описом і характеристиками, перед блоком продавця. Не перекриває ні ціну, ні кнопку покупки.',
    pageTypes: ['listing'],
    placement: 'listing',
    position: 'inside-listing',
    maxWidth: 760,
    ratio: '5/1',
    minHeight: 48,
    sortOrder: 70,
  },
  {
    key: 'sidebar',
    name: 'Поля сторінки — вузька рейка',
    description:
      'Вертикальний банер у полі сторінки. З’являється лише на широких екранах (від 1560px), тому не тисне на телефони.',
    pageTypes: ['global'],
    placement: 'rails',
    position: 'sidebar',
    maxWidth: 240,
    ratio: '1/3',
    minHeight: 400,
    mobile: false,
    sortOrder: 80,
  },
  {
    key: 'shop_top',
    name: 'Магазини — під шапкою',
    description:
      'Смуга під заголовком довідника магазинів і під шапкою сторінки продавця — над його товарами.',
    pageTypes: ['seller', 'shop'],
    placement: 'shop',
    position: 'under-header',
    maxWidth: 1240,
    ratio: '8/1',
    minHeight: 56,
    sortOrder: 90,
  },
  {
    key: 'shop_bottom',
    name: 'Магазини — наприкінці',
    description: 'Смуга під товарами продавця, перед підвалом сторінки.',
    pageTypes: ['seller', 'shop'],
    placement: 'shop',
    position: 'bottom',
    maxWidth: 1240,
    ratio: '8/1',
    minHeight: 56,
    sortOrder: 100,
  },
  {
    key: 'content_top',
    name: 'Інформаційні сторінки — під шапкою',
    description:
      'Смуга над статтею, вакансією, тарифом чи питанням — під заголовком сторінки, над текстом.',
    pageTypes: ['content', 'jobs'],
    placement: 'content',
    position: 'under-header',
    maxWidth: 1240,
    ratio: '8/1',
    minHeight: 56,
    sortOrder: 110,
  },
  {
    key: 'content_bottom',
    name: 'Інформаційні сторінки — наприкінці',
    description: 'Смуга під текстом сторінки, перед підвалом сайту.',
    pageTypes: ['content', 'jobs'],
    placement: 'content',
    position: 'bottom',
    maxWidth: 1240,
    ratio: '8/1',
    minHeight: 56,
    sortOrder: 120,
  },
]

/** Every slot key the site can mount. */
export const AD_SLOT_KEYS = SLOT_TEMPLATES.map((template) => template.key)

const TEMPLATE_BY_KEY = Object.fromEntries(SLOT_TEMPLATES.map((template) => [template.key, template]))

// ── Sizes: derived from the room the layout reserved ───────────────────────

/** «6/1» → { width: 6, height: 1 }; null when the ratio is not readable. */
export function parseRatio(ratio) {
  const [width, height] = text(ratio)
    .split('/')
    .map((part) => Number(text(part)))
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null
  return { width, height }
}

const trimNumber = (value) => String(Math.round(value * 100) / 100)

/** «6:1» — the proportion as it is spoken to an advertiser. */
export function ratioLabel(ratio) {
  const parsed = parseRatio(ratio)
  return parsed ? `${trimNumber(parsed.width)}:${trimNumber(parsed.height)}` : '—'
}

/** The pixels a strip really reserves: the column width and the height it implies. */
export function desktopSize(maxWidth, ratio) {
  const width = Number(maxWidth) || 0
  const parsed = parseRatio(ratio)
  if (!width || !parsed) return null
  return { width, height: Math.max(1, Math.round((width * parsed.height) / parsed.width)) }
}

/**
 * The box a strip is really drawn in on one device.
 *
 * Read from the resolved size model (src/lib/bannerSize.js) when the slot has
 * one — that is the whole point of the model: a 1200 × 600 creative in a 360px
 * phone column is 360 × 180, and the panel must say so before anyone uploads a
 * file. Without the model (an old caller holding a bare record) the arithmetic
 * falls back to the reserved room, which is what it always was.
 */
export function deviceBox(slot, device = 'desktop') {
  const box = slot?.sizes?.[device]
  if (box) return box
  const width = device === 'desktop' ? Number(slot?.maxWidth) : 0
  return width ? desktopSize(width, slot?.ratio) : null
}

/** «1240 × 207 px» — the desktop cell. */
export function desktopSizeLabel(slot) {
  return sizeLabel(deviceBox(slot, 'desktop'))
}

/** «768 × 128 px» — what a tablet really shows. */
export function tabletSizeLabel(slot) {
  return sizeLabel(deviceBox(slot, 'tablet'))
}

/** What a phone gets: the same picture, full width — or nothing in the gutter. */
export function mobileSizeLabel(slot) {
  if (slot?.deviceMobile === false) return 'Не показується'
  const box = deviceBox(slot, 'mobile')
  return box ? `на всю ширину · ${sizeLabel(box)}` : 'на всю ширину'
}

/** A one-sentence hint under the mobile cell — why there is no second size. */
export function mobileSizeHint(slot) {
  if (slot?.deviceMobile === false) {
    return slot?.position === 'sidebar' ? 'рейка лише від 1560 px' : 'вимкнено для телефонів'
  }
  return 'те саме фото, без обрізання'
}

// ── Building the registry ──────────────────────────────────────────────────

/**
 * A stored row → the two facts that decide its status.
 *
 * `visible` is the switch every existing screen writes, so it wins when it is
 * present; `status` is the mirror the records carry (and what a row written by
 * an import may only have). Reading both keeps a half-migrated row working.
 */
function statusOf(row, fallback = true) {
  if (row && row.visible !== undefined && row.visible !== null && row.visible !== '') {
    return boolOr(row.visible, fallback) ? 'active' : 'disabled'
  }
  const stored = text(row?.status)
  if (stored) return stored === 'disabled' ? 'disabled' : 'active'
  return fallback ? 'active' : 'disabled'
}

/** Device switches: a row may hold `devices: []` or the two booleans. */
function devicesOf(row, fallback) {
  const list = Array.isArray(row?.devices) ? row.devices.map((item) => text(item)) : null
  const fromList = (id) => (list ? list.includes(id) : null)
  return {
    desktop: fromList('desktop') ?? boolOr(row?.deviceDesktop, fallback.desktop),
    mobile: fromList('mobile') ?? boolOr(row?.deviceMobile, fallback.mobile),
  }
}

/** The real addresses a slot covers, when the panel knows the Router's pages. */
function pagesOf(pageTypes, pages) {
  const list = Array.isArray(pages) ? pages : []
  if (pageTypes.includes('global')) {
    return { pageRoutes: ['усі сторінки сайту'], pageCount: list.length }
  }
  const wanted = new Set(pageTypes)
  const routes = []
  let count = 0
  list.forEach((page) => {
    if (!wanted.has(text(page?.type))) return
    const path = text(page?.path)
    if (!path) return
    count += 1
    if (routes.length < 6 && !routes.includes(path)) routes.push(path)
  })
  return { pageRoutes: routes, pageCount: count }
}

/**
 * The address shape of a place that lives on more than one kind of page.
 *
 * A strip on the shops directory sits on `/sellers` AND on `/seller/:slug`, and
 * the owner has to see both: hiding one of them is how a place gets sold twice.
 * Two shapes are printed in full; a place on four kinds (the catalog strip, which
 * also covers categories, subcategories and search) prints the base address and
 * how many more shapes it covers, because a cell is not a list.
 */
function pageRouteOf(pageTypes = []) {
  const patterns = [...new Set((Array.isArray(pageTypes) ? pageTypes : []).map(routePatternOf))].filter(
    Boolean
  )
  if (!patterns.length) return ''
  if (patterns.length <= 2) return patterns.join(' · ')
  return `${patterns[0]} та ще ${patterns.length - 1}`
}

/**
 * The derived facts every slot carries, added in one place.
 *
 * Both builders (a place the layout mounts, and a stored row whose page is gone)
 * end here, so the labels the panel prints are written once. `size` is always the
 * resolved model from src/lib/bannerSize.js — never a string typed into a file.
 */
function withSizeLabels(slot, size) {
  const boxes = displaySizes(size)
  slot.size = size
  slot.sizes = boxes
  slot.sizeDesktop = sizeLabel(boxes.desktop)
  slot.sizeTablet = sizeLabel(boxes.tablet)
  // Read through the device switch: a place off on phones says exactly that.
  slot.sizeMobile = mobileSizeLabel(slot)
  slot.sizeMobileHint = mobileSizeHint(slot)
  slot.sourceSize = sizeLabel({ width: size.width, height: size.height })
  slot.proportionLabel = size.proportion
  slot.deviceSupport = deviceSupportLabel(slot)
  slot.pageTypeLabel = slotPageTypeLabel(slot.pageType)
  slot.pageLabel = slotPageTypesText(slot.pageTypes)
  return slot
}

/** One template + the stored row (if any) → the record the panel reads. */
function slotFromTemplate(template, row, pages) {
  const stored = Boolean(row)
  const name = text(row?.name) || text(row?.label) || template.name
  const status = statusOf(row, true)
  const devices = devicesOf(row, {
    desktop: true,
    mobile: template.mobile !== false,
  })
  const sortOrder = Number(row?.sortOrder)
  const pageTypes = [...template.pageTypes]
  const { pageRoutes, pageCount } = pagesOf(pageTypes, pages)
  // Seven numbers the owner may set — the picture's own size and the caps of
  // each screen — resolved and clamped by src/lib/bannerSize.js, so the panel,
  // the server and the page can never disagree. The layout's column is the
  // ceiling: a place may be narrowed, never widened over its neighbours.
  const size = resolveSlotSize(row, template)

  const slot = {
    id: text(row?.id) || template.key,
    key: template.key,
    name,
    // The legacy field the storefront and the older panels read (`label`).
    label: name,
    description: text(row?.description) || template.description,
    pageType: pageTypes[0],
    pageTypes,
    pageKey: pageTypes[0],
    pageRoute: pageRouteOf(pageTypes),
    pageRoutes,
    pageCount,
    placement: template.placement,
    position: template.position,
    positionLabel: slotPositionLabel(template.position),
    // The picture's own size and the three display caps.
    width: size.width,
    height: size.height,
    maxWidth: size.maxWidth,
    tabletMaxWidth: size.tabletMaxWidth,
    mobileMaxWidth: size.mobileMaxWidth,
    maxHeight: size.maxHeight,
    fitMode: size.fitMode,
    fitModeLabel: fitModeLabel(size.fitMode),
    containerWidth: size.containerWidth,
    // The proportion in the three forms the app needs (see bannerSize.js).
    ratio: size.ratio,
    ratioCss: size.ratioCss,
    proportion: size.proportion,
    customSize: size.custom,
    // The room the layout reserved for the band's floor height.
    minHeight: template.minHeight,
    deviceDesktop: devices.desktop,
    deviceMobile: devices.mobile,
    devices: [devices.desktop ? 'desktop' : '', devices.mobile ? 'mobile' : ''].filter(Boolean),
    status,
    statusLabel: slotStatusLabel(status),
    // `visible` mirrors the status for every screen that already reads it.
    visible: status === 'active',
    sortOrder: Number.isFinite(sortOrder) ? sortOrder : template.sortOrder,
    isSystem: true,
    stored,
    orphan: false,
    createdAt: text(row?.createdAt),
    updatedAt: text(row?.updatedAt),
  }

  return withSizeLabels(slot, size)
}

/** A stored row whose page no longer mounts a strip → kept as history. */
function slotFromRow(row) {
  const key = text(row?.key) || text(row?.id)
  const pageType = text(row?.pageType) || text(row?.placement) || 'global'
  const status = statusOf(row, false)
  const devices = devicesOf(row, { desktop: true, mobile: true })
  // No page reserves this strip any more, so the row is its own reference: its
  // stored column and proportion are the only room there ever was.
  const size = resolveSlotSize(row, {
    maxWidth: Number(row?.maxWidth) || 1240,
    ratio: text(row?.ratio) || '8/1',
  })
  const slot = {
    id: text(row?.id) || key,
    key,
    name: text(row?.name) || text(row?.label) || key,
    label: text(row?.label) || text(row?.name) || key,
    description: text(row?.description),
    pageType,
    pageTypes: [pageType],
    pageKey: pageType,
    pageRoute: text(row?.pageRoute) || routePatternOf(pageType),
    pageRoutes: [],
    pageCount: 0,
    placement: text(row?.placement) || pageType,
    position: text(row?.position),
    positionLabel: slotPositionLabel(row?.position),
    width: size.width,
    height: size.height,
    maxWidth: size.maxWidth,
    tabletMaxWidth: size.tabletMaxWidth,
    mobileMaxWidth: size.mobileMaxWidth,
    maxHeight: size.maxHeight,
    fitMode: size.fitMode,
    fitModeLabel: fitModeLabel(size.fitMode),
    containerWidth: size.containerWidth,
    ratio: size.ratio,
    ratioCss: size.ratioCss,
    proportion: size.proportion,
    customSize: size.custom,
    minHeight: Number(row?.minHeight) || 0,
    deviceDesktop: devices.desktop,
    deviceMobile: devices.mobile,
    devices: [devices.desktop ? 'desktop' : '', devices.mobile ? 'mobile' : ''].filter(Boolean),
    status,
    statusLabel: slotStatusLabel(status),
    visible: status === 'active',
    sortOrder: Number(row?.sortOrder) || 999,
    isSystem: false,
    stored: true,
    // The page that reserved this strip is gone. The history is not.
    orphan: true,
    createdAt: text(row?.createdAt),
    updatedAt: text(row?.updatedAt),
  }
  return withSizeLabels(slot, size)
}

/** «Головна · Каталог» — every page kind a strip appears on, in one line. */
export function slotPageTypesText(pageTypes = []) {
  return (Array.isArray(pageTypes) ? pageTypes : []).map(slotPageTypeLabel).join(' · ')
}

/**
 * THE REGISTRY. Templates overlaid by the stored rows, in display order.
 *
 *   rows   db.json → `adSlots` (what the owner changed)
 *   pages  the Router's real pages (src/lib/sitePages.js) — optional: the server
 *          has no Router, and every other field stays the same without it
 *
 * Returns `{ slots, summary, sources, generatedAt }`. Nothing is filtered out:
 * a disabled place and a place whose page was removed are both listed, because
 * the owner has to be able to see and account for them.
 */
export function buildAdSlotRegistry({ rows = [], pages = [] } = {}) {
  const stored = (Array.isArray(rows) ? rows : []).filter((row) => row && (row.key || row.id))
  const byKey = new Map()
  stored.forEach((row) => {
    const key = text(row?.key) || text(row?.id)
    if (key && !byKey.has(key)) byKey.set(key, row)
  })

  const slots = SLOT_TEMPLATES.map((template) =>
    slotFromTemplate(template, byKey.get(template.key) || null, pages)
  )

  // Rows the templates do not know: the page that reserved the strip is gone.
  stored.forEach((row) => {
    const key = text(row?.key) || text(row?.id)
    if (!key || TEMPLATE_BY_KEY[key]) return
    slots.push(slotFromRow(row))
  })

  const sorted = slots.sort(
    (a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || a.key.localeCompare(b.key)
  )

  return {
    slots: sorted,
    summary: slotRegistrySummary(sorted),
    sources: {
      templates: SLOT_TEMPLATES.length,
      rows: stored.length,
      stored: sorted.filter((slot) => slot.stored).length,
      orphan: sorted.filter((slot) => slot.orphan).length,
    },
    generatedAt: new Date().toISOString(),
  }
}

let memo = null

/** The registry with no stored rows — the built-in definition of every place. */
export function defaultSlotRegistry() {
  if (!memo) memo = buildAdSlotRegistry()
  return memo
}

/** One place by its key (or its id), from any registry list. */
export function adSlotByKey(slots, key) {
  const wanted = text(key)
  if (!wanted) return null
  return (Array.isArray(slots) ? slots : []).find((slot) => slot.key === wanted) || null
}

// ── Counters and filters ───────────────────────────────────────────────────

/** The numbers the tab prints without being asked. */
export function slotRegistrySummary(slots = []) {
  const rows = Array.isArray(slots) ? slots : []
  const count = (predicate) => rows.filter(predicate).length
  return {
    total: rows.length,
    active: count((slot) => slot.status === 'active'),
    disabled: count((slot) => slot.status === 'disabled'),
    desktopOnly: count((slot) => slot.deviceDesktop && !slot.deviceMobile),
    mobileReady: count((slot) => slot.deviceMobile),
    orphan: count((slot) => slot.orphan),
    pageTypes: new Set(rows.map((slot) => slot.pageType).filter(Boolean)).size,
    // How many places carry a real measured size, and how many of those the
    // owner has already changed from the room the layout reserves.
    sized: count((slot) => Number(slot.width) > 0 && Number(slot.height) > 0),
    customSize: count((slot) => slot.customSize === true),
  }
}

/** «місце / місця / місць» — the counter above the table. */
export function slotsCountLabel(count) {
  const value = Math.abs(Number(count) || 0)
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return 'місце'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'місця'
  return 'місць'
}

/** Everything the search field looks at, in one lowercase string. */
function haystack(slot) {
  return [
    slot?.name,
    slot?.key,
    slot?.description,
    slot?.pageTypeLabel,
    slot?.pageLabel,
    slot?.pageRoute,
    slot?.positionLabel,
    slot?.sizeDesktop,
    slot?.sizeTablet,
    slot?.sizeMobile,
    slot?.sourceSize,
    slot?.proportionLabel,
    slot?.fitModeLabel,
    slot?.deviceSupport,
    slot?.statusLabel,
    ...(slot?.pageRoutes || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/**
 * The rows the table shows. `placement` is the legacy page column the existing
 * tab filters by, `status` is active/disabled, `query` is what the owner typed.
 * All three apply at once — nothing is hidden for any other reason.
 */
export function filterAdSlots(
  slots,
  { query = '', placement = 'all', pageType = 'all', status = 'all' } = {}
) {
  const needle = text(query).toLowerCase()
  const wantedPlacement = text(placement) || 'all'
  const wantedType = text(pageType) || 'all'
  const wantedStatus = text(status) || 'all'

  return (Array.isArray(slots) ? slots : []).filter((slot) => {
    if (wantedPlacement !== 'all' && text(slot?.placement) !== wantedPlacement) return false
    if (wantedType !== 'all' && !(slot?.pageTypes || []).includes(wantedType)) return false
    if (wantedStatus !== 'all' && text(slot?.status) !== wantedStatus) return false
    if (!needle) return true
    return haystack(slot).includes(needle)
  })
}

/** The page-kind filter's options, with the real rows counted. */
export function slotPageTypeOptions(slots = [], { all = 'Усі сторінки' } = {}) {
  const rows = Array.isArray(slots) ? slots : []
  return [
    { id: 'all', label: all, count: rows.length },
    ...SLOT_PAGE_TYPES.map((type) => ({
      ...type,
      count: rows.filter((slot) => (slot?.pageTypes || []).includes(type.id)).length,
    })).filter((type) => type.count > 0),
  ]
}

/** The placement filter's options — the labels the older table prints. */
export function slotPlacementOptions(slots = [], pages = []) {
  const rows = Array.isArray(slots) ? slots : []
  const list = Array.isArray(pages) && pages.length ? pages : SLOT_PLACEMENTS
  return [
    { id: 'all', label: 'Усі сторінки', count: rows.length },
    ...list
      .map((page) => ({
        ...page,
        count: rows.filter((slot) => text(slot?.placement) === page.id).length,
      }))
      .filter((page) => page.count > 0),
  ]
}

/** The legacy page column: one row per group of pages a place can sit on. */
export const SLOT_PLACEMENTS = [
  { id: 'home', label: 'Головна сторінка' },
  { id: 'catalog', label: 'Каталог' },
  { id: 'listing', label: 'Оголошення' },
  { id: 'shop', label: 'Магазини' },
  { id: 'content', label: 'Інформаційні' },
  { id: 'rails', label: 'Поля сторінки' },
]

const PLACEMENT_BY_ID = Object.fromEntries(SLOT_PLACEMENTS.map((page) => [page.id, page]))

/** A placement key → the page name printed in the first column of the table. */
export function slotPageLabel(placement) {
  const key = text(placement)
  if (!key) return 'Не вказано'
  return PLACEMENT_BY_ID[key]?.label || slotPageTypeLabel(key)
}

/** The status filter's options, with the real rows counted. */
export function slotStatusOptions(slots = [], { all = 'Усі статуси' } = {}) {
  const rows = Array.isArray(slots) ? slots : []
  return [
    { id: 'all', label: all, count: rows.length },
    ...SLOT_STATUS.map((item) => ({
      ...item,
      count: rows.filter((slot) => text(slot?.status) === item.id).length,
    })).filter((item) => item.count > 0),
  ]
}

// ── THE WRITE DOOR: what an owner may change about a place ──────────────────
//
// A place is mostly DERIVED. Its page, its position and the column it may ever
// occupy belong to the layout — writing those from a form would move a banner to
// a spot nothing is drawn in. What the owner really owns is this short list: the
// name, the sentence for an advertiser, the order, the on/off switch, the two
// device switches and the seven numbers of the size.
//
// Everything below answers ONE question for three callers — the panel (task 4),
// the server (server-ad-slots-registry.js) and the seed: «what exactly would
// this change store, and is it allowed?». A rule written twice is a rule that
// ends up disagreeing with itself, and here the disagreement would be a strip
// that covers the goods or an invisible advertisement.

/** The fields an edit may touch. Nothing else is ever written to a stored row. */
export const SLOT_EDITABLE_FIELDS = [
  'name',
  'description',
  'sortOrder',
  'visible',
  'status',
  'deviceDesktop',
  'deviceMobile',
  'width',
  'height',
  'maxWidth',
  'tabletMaxWidth',
  'mobileMaxWidth',
  'maxHeight',
  'fitMode',
]

/** The seven numbers that make up a size — the columns bannerSize.js owns. */
export const SLOT_SIZE_FIELD_NAMES = [
  'width',
  'height',
  'maxWidth',
  'tabletMaxWidth',
  'mobileMaxWidth',
  'maxHeight',
  'fitMode',
]

/** How each editable field is named in the journal and in a form label. */
export const SLOT_FIELD_LABELS = {
  name: 'Назва місця',
  description: 'Опис для рекламодавця',
  sortOrder: 'Порядок у списку',
  visible: 'Місце активне',
  status: 'Стан місця',
  deviceDesktop: 'Показ на комп’ютері',
  deviceMobile: 'Показ на телефоні',
  width: 'Ширина макета',
  height: 'Висота макета',
  maxWidth: 'Максимум на комп’ютері',
  tabletMaxWidth: 'Максимум на планшеті',
  mobileMaxWidth: 'Максимум на телефоні',
  maxHeight: 'Обмеження висоти',
  fitMode: 'Правило показу',
}

/** «Ширина макета» — the field's name; an unknown field is printed as it is. */
export function slotFieldLabel(field) {
  return SLOT_FIELD_LABELS[text(field)] || text(field) || '—'
}

/** The layout's own definition of a place — the ceiling a size can never pass. */
export function slotTemplate(key) {
  return TEMPLATE_BY_KEY[text(key)] || null
}

/** A value as the journal compares and prints it — never `undefined`. */
function slotComparable(field, value) {
  if (field === 'visible' || field === 'deviceDesktop' || field === 'deviceMobile') {
    return boolOr(value, false)
  }
  if (SLOT_SIZE_FIELD_NAMES.includes(field) && field !== 'fitMode') {
    return Math.round(Number(value) || 0)
  }
  return text(value)
}

/** A boolean, a pixel number or a rule — written the way a person reads it. */
export function slotValueLabel(field, value) {
  if (field === 'visible') return boolOr(value, false) ? 'Активне' : 'Вимкнене'
  if (field === 'deviceDesktop' || field === 'deviceMobile') {
    return boolOr(value, false) ? 'Показується' : 'Вимкнено'
  }
  if (field === 'fitMode') return fitModeLabel(value)
  if (SLOT_SIZE_FIELD_NAMES.includes(field)) return `${Math.round(Number(value) || 0)} px`
  return text(value) || '—'
}

/**
 * What moved between two states of one place, field by field.
 *
 * `status` is skipped on purpose: it is the mirror of `visible`, and one switch
 * written twice in a journal reads like two changes.
 */
export function slotChanges(before = {}, after = {}, fields = SLOT_EDITABLE_FIELDS) {
  return (Array.isArray(fields) ? fields : SLOT_EDITABLE_FIELDS)
    .filter((field) => field !== 'status')
    .map((field) => ({
      field,
      label: slotFieldLabel(field),
      before: slotComparable(field, before?.[field]),
      after: slotComparable(field, after?.[field]),
    }))
    .filter((change) => change.before !== change.after)
}

/** «Назва місця: A → B; Показ на телефоні: Вимкнено → Показується». */
export function slotChangesText(changes = []) {
  return (Array.isArray(changes) ? changes : [])
    .map(
      (change) =>
        `${change.label}: ${slotValueLabel(change.field, change.before)} → ${slotValueLabel(
          change.field,
          change.after
        )}`
    )
    .join('; ')
}

/**
 * ONE EDIT → the values that would be stored, or the sentences that stop it.
 *
 *   key      which place
 *   current  the place as the registry already shows it (so a form that sends
 *            one field never erases the rest)
 *   patch    what the owner changed — unknown fields are ignored, because a
 *            place's page and position are the layout's, not a form's
 *
 * Returns `{ ok, errors, values, changes }`. `values` holds ONLY the fields the
 * patch really sent and that passed their check, ready to merge over the stored
 * row. A rejected field never blocks the others from being reported, so a form
 * can print every message at once under the right input.
 */
export function normalizeSlotEdit({ key, current = {}, patch = {} } = {}) {
  const source = patch && typeof patch === 'object' && !Array.isArray(patch) ? patch : {}
  const base = current && typeof current === 'object' ? current : {}
  const template = slotTemplate(key) || {
    maxWidth: Number(base?.containerWidth) || Number(base?.maxWidth) || 1240,
    ratio: text(base?.ratio) || '8/1',
  }

  const errors = {}
  const values = {}
  const sent = (field) => Object.prototype.hasOwnProperty.call(source, field)

  if (sent('name')) {
    const name = text(source.name)
    if (name.length < 2 || name.length > 80) {
      errors.name = 'Назва місця — від 2 до 80 символів.'
    } else {
      values.name = name
    }
  }

  if (sent('description')) {
    const description = text(source.description)
    if (description.length > 400) {
      errors.description = 'Опис — не довший за 400 символів.'
    } else {
      values.description = description
    }
  }

  if (sent('sortOrder')) {
    const sortOrder = Number(source.sortOrder)
    if (!Number.isFinite(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
      errors.sortOrder = 'Порядок у списку — ціле число від 0 до 9999.'
    } else {
      values.sortOrder = Math.round(sortOrder)
    }
  }

  // The switch. `visible` is what the older screens write, `status` is the
  // mirror the registry reads; sending either moves both, so a row can never
  // hold «visible: true» next to «status: disabled».
  if (sent('visible') || sent('status')) {
    let on = false
    if (sent('visible')) {
      on = boolOr(source.visible, base?.visible !== false)
    } else {
      const status = text(source.status)
      if (status && status !== 'active' && status !== 'disabled') {
        errors.status = 'Стан місця — «Активне» або «Вимкнене».'
      }
      on = status === 'active'
    }
    values.visible = on
    values.status = on ? 'active' : 'disabled'
  }

  ;['deviceDesktop', 'deviceMobile'].forEach((field) => {
    if (!sent(field)) return
    values[field] = boolOr(source[field], base?.[field] !== false)
  })

  // The size: seven numbers, checked by the module that also draws them, against
  // the room the layout really reserves.
  const sizePatch = {}
  SLOT_SIZE_FIELD_NAMES.forEach((field) => {
    if (sent(field)) sizePatch[field] = source[field]
  })

  if (Object.keys(sizePatch).length) {
    const checked = validateSlotSize(sizePatch, template)
    Object.assign(errors, checked.errors)
    if (checked.ok) {
      Object.assign(values, {
        width: checked.value.width,
        height: checked.value.height,
        maxWidth: checked.value.maxWidth,
        tabletMaxWidth: checked.value.tabletMaxWidth,
        mobileMaxWidth: checked.value.mobileMaxWidth,
        maxHeight: checked.value.maxHeight,
        fitMode: checked.value.fitMode,
        // The proportion is stored with the size, so older readers of a row see
        // the same shape the site draws.
        ratio: checked.value.ratio,
      })
    }
  }

  const changes = slotChanges(base, { ...base, ...values })
  return { ok: Object.keys(errors).length === 0, errors, values, changes }
}

/**
 * A stored row after one accepted edit — the columns the registry reads, plus
 * the two it mirrors (`label`, `ratio`), plus the stamp. The layout's own facts
 * (page kind, placement, position, floor height) are kept from the row or taken
 * from the template: an edit never moves a place.
 */
export function applySlotEdit({ key, row = null, values = {}, template = null, at = '' } = {}) {
  const slotKey = text(key)
  const existing = row && typeof row === 'object' ? row : {}
  // The layout's own definition of the room. Without a template (a place whose
  // page was removed) the row itself is the only reference there ever was, so its
  // own column is used — an edit must never resize an orphan to somebody else's
  // page.
  const layout =
    template ||
    slotTemplate(slotKey) || {
      maxWidth: Number(existing.containerWidth) || Number(existing.maxWidth) || 1240,
      ratio: text(existing.ratio) || '8/1',
    }
  const now = text(at) || new Date().toISOString()
  const pageTypes = Array.isArray(existing.pageTypes) && existing.pageTypes.length
    ? existing.pageTypes
    : Array.isArray(layout.pageTypes) && layout.pageTypes.length
      ? layout.pageTypes
      : ['global']
  const name = text(values.name) || text(existing.name) || text(existing.label) || slotKey
  const merged = { ...existing, ...values }

  const next = {
    ...existing,
    id: text(existing.id) || slotKey,
    key: slotKey,
    name,
    label: name,
    description: text(merged.description),
    pageType: text(existing.pageType) || text(layout.pageTypes?.[0]) || pageTypes[0],
    pageTypes,
    pageKey: text(existing.pageKey) || text(existing.pageType) || pageTypes[0],
    placement: text(existing.placement) || text(layout.placement) || pageTypes[0],
    position: text(existing.position) || text(layout.position),
    minHeight: Number(existing.minHeight) || Number(layout.minHeight) || 0,
    isSystem: existing.isSystem !== false,
    ...values,
    // The two derived mirrors are written AFTER the values, so a rename always
    // reaches `label` as well and no reader can see two names for one place.
    label: name,
    status: values.status || (values.visible === false ? 'disabled' : text(existing.status) || 'active'),
    visible:
      values.visible !== undefined
        ? values.visible !== false
        : existing.visible !== undefined
          ? existing.visible !== false
          : text(existing.status) !== 'disabled',
    createdAt: text(existing.createdAt) || now,
    updatedAt: now,
  }

  // The two labels older screens print are DERIVED from the numbers, so a row
  // that just got new numbers must not keep the old words next to them. Computed
  // with the same functions the registry uses — never typed in here.
  const size = resolveSlotSize(next, layout)
  const boxes = displaySizes(size)
  return {
    ...next,
    ratio: size.ratio,
    sizeDesktop: sizeLabel(boxes.desktop),
    sizeMobile: next.deviceMobile === false ? 'Не показується' : sizeLabel(boxes.mobile),
  }
}

export default SLOT_TEMPLATES
