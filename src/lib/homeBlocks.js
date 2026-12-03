// ── The home page as a list of blocks ───────────────────────────────────────
//
// The front page is not a fixed sketch anymore: it is a numbered list of named
// blocks, and every block has a row in db.json (`homepageBlocks`) that the owner
// edits in the panel — show it or hide it, move it up or down, change how many
// listings it holds, rewrite its heading.
//
// THIS MODULE IS THE ONLY PLACE THOSE BLOCKS ARE DEFINED. A page that composes
// the home page asks `homeBlock(rows, 'newListings')` for the numbers; it never
// hardcodes "eight listings" or "show the sellers strip", because a hardcoded
// number is a switch the owner cannot reach without a programmer.
//
// The rules that keep it honest:
//
//   1. THE DEFAULTS ARE THE WORKING SITE. If the collection is missing, empty or
//      half-written, `normalizeHomeBlocks()` returns this list — the home page
//      looks exactly as it does today. The owner's edits are an OVERLAY on top of
//      a page that already works, never a prerequisite for it.
//   2. AN UNKNOWN KEY IS IGNORED, A MISSING KEY GETS ITS DEFAULT. A row typed by
//      hand cannot invent a section the renderer does not know, and a row that
//      was deleted cannot leave a hole in the page.
//   3. NUMBERS ARE CLAMPED. `itemsLimit` is 1…60 (0 means "the block has no list
//      of its own", e.g. the banner), so a typo of 800 cannot ask the page to
//      render eight hundred cards.
//   4. `sortOrder` IS THE ONLY ORDER. Defaults are spaced by ten (10, 20, 30…)
//      so the owner can drop a block between two others without renumbering the
//      whole page.
//
// Block shape (flat columns, because the panel edits flat fields):
//
//   { id, key, label, hint, tone, visible, sortOrder, itemsLimit,
//     titleOverride, slotKey, actions, layout, note }
//
// and the shape the page consumes, where the three optional columns are folded
// into one `settings` object:
//
//   { key, label, visible, sortOrder, itemsLimit, title,
//     settings: { slotKey, actions, layout }, defaults: {...} }

export const HOME_BLOCKS_COLLECTION = 'homepageBlocks'

// `tone` is not decoration: the page rhythm alternates an obsidian band with
// warm-paper sections, and the composer reads this field instead of deciding
// per component, so a block moved by the owner keeps the rhythm.
const DEFAULTS = [
  {
    key: 'hero',
    label: 'Головний банер',
    hint: 'Перший екран: заголовок, дві кнопки, живі цифри. Тексти й фото правляться в «Банер головної».',
    tone: 'dark',
    itemsLimit: 0,
  },
  {
    key: 'categories',
    label: 'Популярні категорії',
    hint: 'Плитки категорій одразу під банером. Порядок і видимість кожної плитки — у «Категорії головної».',
    tone: 'paper',
    // Eighteen sections are seeded (16 from the brief + Бокси and Палети, the
    // shop's own stock), so the default shows the whole index; the owner lowers
    // it in the panel if the grid grows beyond one glance.
    itemsLimit: 20,
    layout: 'grid',
  },
  {
    key: 'quickActions',
    label: 'Швидкі дії',
    hint: 'Продати · Купити · Оренда · Обмін · Даром · Робота. Через кому — які саме дії показувати.',
    tone: 'dark',
    itemsLimit: 6,
    actions: 'sell,buy,rent,exchange,give,job',
  },
  {
    key: 'newListings',
    label: 'Нові оголошення',
    hint: 'VIP-оголошення, які продавці підняли на головну. Звичайні та ТОП-оголошення на головній не показуються.',
    tone: 'paper',
    itemsLimit: 8,
    layout: 'grid',
  },
  {
    key: 'promoted',
    label: 'Рекомендовані оголошення',
    hint: 'Блок VIP на головній. Сюди потрапляє лише оголошення з чинним купленим VIP — ТОП стоїть першим у каталозі.',
    tone: 'paper',
    itemsLimit: 6,
    layout: 'rows',
  },
  {
    key: 'adSlotTop',
    label: 'Реклама під банером',
    hint: 'Місце для платного банера. Показується лише тоді, коли є банер із чинним строком.',
    tone: 'paper',
    itemsLimit: 1,
    slotKey: 'home_top',
    layout: 'strip',
  },
  {
    key: 'howItWorks',
    label: 'Як працює MARKET',
    hint: 'Короткі кроки: реєстрація → оголошення → зв’язок → домовленість.',
    tone: 'dark',
    itemsLimit: 4,
  },
  {
    key: 'sellerCta',
    label: 'Пропозиція продавцю',
    hint: 'Аркуш-запрошення: подати оголошення або подивитися тарифи.',
    tone: 'paper',
    itemsLimit: 0,
  },
  {
    key: 'benefits',
    label: 'Переваги платформи',
    hint: 'Шість коротких причин користуватися MARKET.',
    tone: 'paper',
    itemsLimit: 6,
  },
  {
    key: 'adSlotMid',
    label: 'Реклама всередині сторінки',
    hint: 'Друге платне рекламне місце — між каталогом і магазинами.',
    tone: 'paper',
    itemsLimit: 1,
    slotKey: 'home_mid',
    layout: 'strip',
  },
  {
    key: 'sellers',
    label: 'Магазини продавців',
    hint: 'Рейтинг магазинів. Ховається автоматично, якщо магазинів на сайті немає.',
    tone: 'paper',
    itemsLimit: 6,
  },
  {
    key: 'faq',
    label: 'Часті питання',
    hint: 'Короткий вибір питань перед рекламною смугою.',
    tone: 'paper',
    itemsLimit: 6,
  },
  {
    key: 'cta',
    label: 'Зв’язок з нами',
    hint: 'Остання темна смуга перед підвалом: кнопка Telegram і сторінка частих питань.',
    tone: 'dark',
    itemsLimit: 0,
  },
]

const MAX_ITEMS = 60

// ── Order of the page ───────────────────────────────────────────────────────
// The list above is written in reading order for whoever opens this file; the
// page itself is ordered by these numbers. Ad places sit where their name says
// they sit: `home_top` right under the banner, `home_mid` before the shops.
// Gaps of ten leave room for the owner to drop a block between two others
// without renumbering the page.
const ORDER = {
  hero: 10,
  adSlotTop: 15,
  categories: 20,
  quickActions: 30,
  newListings: 40,
  promoted: 50,
  howItWorks: 60,
  sellerCta: 70,
  adSlotMid: 80,
  sellers: 90,
  faq: 100,
  benefits: 110,
  cta: 120,
}

const defaultSortOrder = (key, index) => ORDER[key] ?? (index + 1) * 10

const str = (value, fallback = '') =>
  value == null ? fallback : String(value).trim() || fallback

const bool = (value, fallback) => {
  if (value === true || value === 'true' || value === 1 || value === '1') return true
  if (value === false || value === 'false' || value === 0 || value === '0') return false
  return fallback
}

const clampLimit = (value, fallback) => {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return value === 0 || value === '0' ? 0 : fallback
  return Math.min(MAX_ITEMS, Math.round(number))
}

/** A comma-separated column from the panel → a clean list of handles. */
export function splitList(value) {
  if (Array.isArray(value)) return value.map((entry) => String(entry).trim()).filter(Boolean)
  return String(value || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
}

/**
 * One block row (as stored, as typed by hand, or as the default above) → the
 * shape the page renders. `fallback` is the default block this row overlays.
 */
export function normalizeHomeBlock(raw = {}, fallback = {}) {
  const record = raw || {}
  const key = str(record.key, fallback.key)
  if (!key) return null

  const base = fallback.key === key ? fallback : {}
  const order = Number(record.sortOrder)
  // A row can arrive in two shapes: the flat columns the panel writes, or the
  // already-resolved block the server sends in `/api/home` (where the three
  // optional columns are folded into `settings` and the heading is `title`).
  // Both must survive a second pass, otherwise the front page would silently
  // drop the owner's ad-place key, quick-action set or heading.
  const settings = record.settings || {}

  return {
    key,
    id: record.id != null && record.id !== '' ? String(record.id) : key,
    label: str(record.label, str(base.label, key)),
    hint: str(record.hint, str(base.hint)),
    tone: str(record.tone, str(base.tone, 'paper')),
    visible: bool(record.visible, bool(base.visible, true)),
    sortOrder: Number.isFinite(order) ? order : Number(base.sortOrder) || 0,
    itemsLimit: clampLimit(record.itemsLimit, Number(base.itemsLimit) || 0),
    title: str(record.titleOverride, str(record.title, str(base.titleOverride))),
    settings: {
      slotKey: str(record.slotKey, str(settings.slotKey, str(base.slotKey))),
      actions: splitList(
        record.actions != null ? record.actions : settings.actions != null ? settings.actions : base.actions
      ),
      layout: str(record.layout, str(settings.layout, str(base.layout, 'grid'))),
    },
    // What the defaults said, so a screen can show «як було» next to an edit.
    defaults: {
      visible: bool(base.visible, true),
      sortOrder: Number(base.sortOrder) || 0,
      itemsLimit: Number(base.itemsLimit) || 0,
      title: str(base.titleOverride),
      slotKey: str(base.slotKey),
      actions: splitList(base.actions),
      layout: str(base.layout, 'grid'),
    },
  }
}

/**
 * The whole page: defaults, overlaid by whatever is stored, sorted by
 * `sortOrder`. Rows with an unknown `key` are dropped — the renderer has no
 * section for them, and a silently ignored row is better than a blank band.
 */
export function normalizeHomeBlocks(rows = []) {
  const byKey = new Map(DEFAULTS.map((block) => [block.key, block]))

  ;(Array.isArray(rows) ? rows : []).forEach((row) => {
    const key = str(row?.key)
    if (!byKey.has(key)) return
    byKey.set(key, row)
  })

  return DEFAULTS.map((block, index) =>
    normalizeHomeBlock(byKey.get(block.key), { ...block, sortOrder: defaultSortOrder(block.key, index) })
  ).sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key))
}

/** `{ hero: {...}, categories: {...} }` — O(1) lookups for the composer. */
export function homeBlocksByKey(rows = []) {
  const map = {}
  normalizeHomeBlocks(rows).forEach((block) => {
    map[block.key] = block
  })
  return map
}

/** One block's resolved config. Never null: an unknown key gets a hidden stub. */
export function homeBlock(rows, key) {
  const found = normalizeHomeBlocks(rows).find((block) => block.key === key)
  if (found) return found
  return normalizeHomeBlock({ key, visible: false, sortOrder: 999 })
}

/** Does this block belong on the page right now? */
export function isHomeBlockVisible(rows, key) {
  return homeBlock(rows, key).visible
}

/** How many items the block should render (0 = the block has no list). */
export function homeBlockLimit(rows, key, fallback = 0) {
  const block = homeBlock(rows, key)
  const limit = Number(block.itemsLimit)
  return Number.isFinite(limit) && limit > 0 ? limit : fallback
}

/** The owner's heading for a block, or the built-in one. */
export function homeBlockTitle(rows, key, fallback = '') {
  return homeBlock(rows, key).title || fallback
}

/** Every visible block, in the owner's order — what the page actually draws. */
export function visibleHomeBlocks(rows = []) {
  return normalizeHomeBlocks(rows).filter((block) => block.visible)
}

/** The quick-action handles this block shows, in the owner's order. */
export function homeBlockActions(rows, fallback = []) {
  const block = homeBlock(rows, 'quickActions')
  const wanted = block.settings.actions
  return wanted.length ? wanted : splitList(fallback)
}

/**
 * A payload from the panel → a row that is safe to store. Used by the admin
 * screen and by the seed script, so both write the same shape.
 */
export function sanitizeHomeBlock(input = {}) {
  const block = normalizeHomeBlock(input)
  if (!block) return null
  return {
    id: block.id,
    key: block.key,
    label: block.label,
    hint: block.hint,
    tone: block.tone,
    visible: block.visible,
    sortOrder: block.sortOrder,
    itemsLimit: block.itemsLimit,
    titleOverride: block.title,
    slotKey: block.settings.slotKey,
    actions: block.settings.actions.join(','),
    layout: block.settings.layout,
  }
}

/** The defaults as storable rows — what `scripts/seed-homepage-blocks.mjs` writes. */
export const HOME_BLOCK_DEFAULTS = DEFAULTS.map((block, index) =>
  sanitizeHomeBlock({ ...block, sortOrder: defaultSortOrder(block.key, index) })
)

export const HOME_BLOCK_KEYS = DEFAULTS.map((block) => block.key)

export default HOME_BLOCK_DEFAULTS
