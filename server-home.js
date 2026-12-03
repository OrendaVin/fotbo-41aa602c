// ── The home page's own API ─────────────────────────────────────────────────
//
// The front page is the one screen every visitor loads, and it is assembled from
// seven kinds of record: the banner row, the block list, the category tree with
// its counters, the listings of eleven sections, the paid VIP/ТОП rows, the
// scheduled ad banners, the shops and the questions. Reading them one request at
// a time is a dozen round trips before the first card is painted.
//
// This module answers all of it in ONE payload (`GET /api/home`) and keeps the
// owner's side of the same page — the switches he edits — on the same set of
// rules:
//
//   PUBLIC (no token, rate limited)
//     GET  /api/home                    the whole front page
//     GET  /api/home/listings           one filtered, paged list of listings
//     GET  /api/home/categories         the tiles and their counters
//     GET  /api/home/ads?slot=home_top  what is live in a paid place
//     GET  /api/home/stats              the shop's own numbers
//
//   ADMIN (the panel's token, verified by server.js)
//     GET   /api/home/admin/config      everything a control screen needs, once
//     GET   /api/home/admin/blocks      the blocks with their built-in defaults
//     PUT   /api/home/admin/blocks      save the block list (visibility/order/size)
//     PATCH /api/home/admin/blocks/:key one block
//     GET   /api/home/admin/categories  the tree INCLUDING hidden tiles
//     POST  /api/home/admin/categories  add a tile or a chip
//     PATCH /api/home/admin/categories/:id
//     DELETE/api/home/admin/categories/:id
//     POST  /api/home/admin/categories/reorder
//     GET   /api/home/admin/banners     every banner with its live status
//     POST  /api/home/admin/banners
//     PATCH /api/home/admin/banners/:id
//     DELETE/api/home/admin/banners/:id
//
// THREE PROMISES, and where each one is kept:
//
//   1. THE PAGE AND THE PANEL READ THE SAME RULES. Every answer here comes from
//      `src/lib/homeFeed.js` (what a visitor sees), `src/lib/homeBlocks.js`
//      (which sections exist and how big they are), `src/lib/homeCategoryTree.js`
//      (the tiles) and `src/lib/adBanners.js` (whether a paid banner is live).
//      Nothing about the front page is decided twice.
//   2. A WRITE IS VALIDATED, NOT TRUSTED. A block key the renderer does not know
//      is refused; a catalogue address that does not parse is refused; a banner
//      whose paid window ends before it starts is refused. Every accepted write
//      leaves a line in `auditLog`, because "who changed the front page" must
//      have an answer.
//   3. NOTHING IS DELETED BY ACCIDENT. Removing a tile removes its chips (an
//      orphan chip would silently reappear under another tile); removing a
//      banner removes nothing else. The blocks themselves cannot be deleted at
//      all — they can only be switched off, so the page can never lose a section
//      the code knows how to draw.

import { randomUUID } from 'crypto'

import {
  HOME_BLOCK_DEFAULTS,
  HOME_BLOCK_KEYS,
  HOME_BLOCKS_COLLECTION,
  normalizeHomeBlocks,
  sanitizeHomeBlock,
} from './src/lib/homeBlocks.js'
import {
  HOME_CATEGORIES_COLLECTION,
  normalizeCategoryRow,
  parseCatalogQuery,
} from './src/lib/homeCategoryTree.js'
import {
  AD_BANNERS_COLLECTION,
  adBannerDaysLeft,
  adBannerStatus,
  normalizeAdBanner,
} from './src/lib/adBanners.js'
import { AD_SLOTS_COLLECTION, AD_SLOT_KEYS, normalizeAdSlots } from './src/data/adSlots.js'
import { QUICK_ACTIONS } from './src/data/quickActions.js'
// The one disk check of the banner programme: a paid picture that was tidied off
// the server is not an advertisement, and only the server can know. Asked here
// for the front page's paid places, from the module the panel and the clock
// already ask it from — never copied.
import { imageIsStored } from './server-banner-form.js'
import {
  HOME_AD_SLOTS,
  QUICK_ACTION_KEYS,
  buildHomeFeed,
  buildListingsPage,
  categoryTreeForAdmin,
  categoryTiles,
  collectCatalogListings,
  liveAdBanners,
} from './src/lib/homeFeed.js'

const AUDIT = 'auditLog'
const HERO = 'homeHero'
const MAX_BANNERS = 200
const MAX_CATEGORY_ROWS = 400

const nowIso = () => new Date().toISOString()
const rowsOf = (db, collection) => (Array.isArray(db?.[collection]) ? db[collection] : [])
const text = (value, max = 200) => String(value ?? '').trim().slice(0, max)
const whole = (value, fallback = 0) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) ? parsed : fallback
}
const bool = (value, fallback) => {
  if (value === true || value === 'true' || value === 1 || value === '1') return true
  if (value === false || value === 'false' || value === 0 || value === '0') return false
  return fallback
}

// ── Slugs for a category the owner adds ─────────────────────────────────────
// A tile the owner creates needs a handle the URL can carry. Ukrainian names are
// transliterated rather than stripped, so «Шини та диски» becomes
// `shyny-ta-dysky` instead of `-`.
const TRANSLIT = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z',
  и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'shch', ь: '', ю: 'iu', я: 'ia', ы: 'y', э: 'e', ъ: '', ё: 'e',
}

export function slugFromName(value) {
  const raw = String(value || '').toLowerCase()
  let out = ''
  for (const char of raw) out += TRANSLIT[char] ?? char
  return out
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/** A handle no sibling already uses: `shyny`, `shyny-2`, `shyny-3`… */
function uniqueSlug(base, taken) {
  const root = base || 'category'
  if (!taken.has(root)) return root
  let index = 2
  while (taken.has(`${root}-${index}`)) index += 1
  return `${root}-${index}`
}

// ── Audit ───────────────────────────────────────────────────────────────────
// The same row shape the money side writes (server-tariff-routes.js), so the
// panel's journal shows one list, not two.

function audit(db, { action, entity, entityId = '', details = '' } = {}) {
  const row = {
    id: randomUUID(),
    actorId: 'admin',
    actorRole: 'admin',
    action: String(action || ''),
    entity: String(entity || ''),
    entityId: String(entityId || ''),
    details: String(details || '').slice(0, 2000),
    createdAt: nowIso(),
  }
  db[AUDIT] = [row, ...rowsOf(db, AUDIT)].slice(0, 3000)
  return row
}

export function registerHomeRoutes(app, dependencies) {
  const deps = dependencies || {}
  const readDb = deps.readDb
  const writeDb = deps.writeDb
  const isAuthed = deps.isAuthed
  const limiter = deps.limiter

  if (typeof readDb !== 'function' || typeof writeDb !== 'function') {
    throw new Error('registerHomeRoutes: readDb and writeDb are required')
  }

  const adminOnly = (req, res) => {
    if (typeof isAuthed === 'function' && isAuthed(req)) return true
    res.status(401).json({ error: 'Потрібен вхід адміністратора.' })
    return false
  }

  const publicLimit = (name, limit, windowMs) =>
    typeof limiter === 'function' ? limiter({ name, limit, windowMs }) : (_req, _res, next) => next()

  /** The listings of the whole shop, as the counters and the rows both read them. */
  const catalogOf = (db) => collectCatalogListings(db)

  /** The query string, narrowed to the keys the feed understands. */
  const feedQuery = (req) => ({
    city: text(req.query.city, 80),
    q: text(req.query.q, 120),
    category: text(req.query.category, 40),
    deal: text(req.query.deal, 60),
    tier: text(req.query.tier, 12),
  })

  // ── PUBLIC: the front page in one answer ─────────────────────────────────

  app.get('/api/home', publicLimit('home-feed', 300, 5 * 60 * 1000), (req, res) => {
    try {
      const db = readDb()
      // The owner edits a heading and reloads — the next request must show it,
      // so no proxy and no browser is allowed to hold yesterday's front page.
      res.set('Cache-Control', 'no-store')
      res.json(buildHomeFeed({ db, query: feedQuery(req), imageExists: imageIsStored }))
    } catch (error) {
      console.error('[home] не вдалося зібрати головну', error)
      res.status(500).json({ error: 'Не вдалося завантажити головну сторінку.' })
    }
  })

  app.get(
    '/api/home/listings',
    publicLimit('home-listings', 300, 5 * 60 * 1000),
    (req, res) => {
      const db = readDb()
      // `scope` picks the storey a list may show: `catalog` / `recommended`
      // (running ТОП first, ordinary listings under them), `vip`, `top`,
      // `promoted`, `new` (freshest first). Ordering and expiry are decided in
      // src/lib/feedRanking.js — this route only passes the question on.
      const page = buildListingsPage({
        db,
        query: {
          ...feedQuery(req),
          scope: text(req.query.scope, 20) || 'all',
          sort: text(req.query.sort, 20) || 'new',
          limit: whole(req.query.limit, 24) || 24,
          offset: whole(req.query.offset, 0),
        },
      })
      res.json(page)
    }
  )

  app.get('/api/home/categories', publicLimit('home-cats', 300, 5 * 60 * 1000), (req, res) => {
    const db = readDb()
    const catalog = catalogOf(db)
    const tiles = categoryTiles(db?.[HOME_CATEGORIES_COLLECTION], catalog)
    res.json({
      tiles,
      total: tiles.length,
      withListings: tiles.filter((tile) => tile.count > 0).length,
    })
  })

  // THE FRONT PAGE'S OWN PLACES, AND NOTHING ELSE.
  //
  // This route answers about the two paid places of the front page. It used to
  // take any key a caller typed (`?slot=catalog`), which made it a second, weaker
  // door onto every place of the site: the rows came back by the clock alone,
  // without the payment verdict, the page and the readiness checklist the public
  // route applies. A place this page does not hold is now answered as an empty
  // place — no leak, no error for a visitor — and the banner verdict itself comes
  // from `liveAdBanners()` in src/lib/homeFeed.js, which asks the banner
  // programme's own gate.
  app.get('/api/home/ads', publicLimit('home-ads', 300, 5 * 60 * 1000), (req, res) => {
    const db = readDb()
    const asked = text(req.query.slot, 40)
    const slot = HOME_AD_SLOTS.includes(asked) ? asked : ''
    const banners = slot
      ? liveAdBanners(db, Date.now(), [slot], { imageExists: imageIsStored })
      : liveAdBanners(db, Date.now(), HOME_AD_SLOTS, { imageExists: imageIsStored })
    res.json({
      slot: slot || '',
      banner: slot ? banners[slot] || null : null,
      banners,
    })
  })

  app.get('/api/home/stats', (req, res) => {
    const db = readDb()
    const catalog = catalogOf(db)
    const tiles = categoryTiles(db?.[HOME_CATEGORIES_COLLECTION], catalog)
    const feed = buildHomeFeed({ db })
    res.json({
      ...feed.stats,
      listings: catalog.length,
      categories: tiles.filter((tile) => tile.count > 0).length,
    })
  })

  // ── ADMIN: the blocks ────────────────────────────────────────────────────

  app.get('/api/home/admin/config', (req, res) => {
    if (!adminOnly(req, res)) return
    const db = readDb()
    const catalog = catalogOf(db)
    const rows = rowsOf(db, HOME_CATEGORIES_COLLECTION)
    const banners = rowsOf(db, AD_BANNERS_COLLECTION).map(normalizeAdBanner)
    const feed = buildHomeFeed({ db })

    res.json({
      blocks: normalizeHomeBlocks(db?.[HOME_BLOCKS_COLLECTION]),
      blockDefaults: HOME_BLOCK_DEFAULTS,
      blockKeys: HOME_BLOCK_KEYS,
      quickActionKeys: QUICK_ACTION_KEYS,
      quickActions: QUICK_ACTIONS,
      categories: {
        tiles: categoryTreeForAdmin(rows, catalog),
        rows: rows.map(normalizeCategoryRow).filter(Boolean),
      },
      slots: normalizeAdSlots(db?.[AD_SLOTS_COLLECTION]),
      banners,
      hero: feed.hero,
      stats: feed.stats,
      limits: feed.meta.limits,
    })
  })

  app.get('/api/home/admin/blocks', (req, res) => {
    if (!adminOnly(req, res)) return
    const db = readDb()
    res.json({
      blocks: normalizeHomeBlocks(db?.[HOME_BLOCKS_COLLECTION]),
      defaults: HOME_BLOCK_DEFAULTS,
    })
  })

  /**
   * Saving the page's skeleton: which blocks show, in what order, how big, with
   * which heading and which quick actions.
   *
   * The body may carry the whole list (`{ blocks: [...] }`) or one entry —
   * a panel that moves one block should not have to send the other twelve.
   * Whatever arrives is merged onto the stored row and then run through
   * `sanitizeHomeBlock()`, so an unknown column, a 900-card limit or a stray key
   * cannot reach the database.
   */
  const saveBlocks = (req, res) => {
    if (!adminOnly(req, res)) return
    const body = req.body || {}
    // Either the whole list, or one block (a panel that moves a single block
    // should not have to send the other twelve).
    const input = Array.isArray(body.blocks)
      ? body.blocks
      : body.block || body.key
        ? [body.block || body]
        : []

    if (!input.length) return res.status(400).json({ error: 'Немає що зберігати.' })
    if (input.length > HOME_BLOCK_KEYS.length + 5) {
      return res.status(400).json({ error: 'Забагато блоків в одному запиті.' })
    }

    const db = readDb()
    const byKey = new Map(
      rowsOf(db, HOME_BLOCKS_COLLECTION).map((row) => [String(row.key || row.id || ''), row])
    )
    const unknown = []
    let saved = 0

    input.forEach((entry) => {
      const key = text(entry?.key, 40)
      if (!HOME_BLOCK_KEYS.includes(key)) {
        unknown.push(key || '(без ключа)')
        return
      }
      // A block that was never seeded is merged onto its DEFAULT, not onto an
      // empty row: the owner changes one switch and the section keeps its name,
      // its order and its built-in size instead of collapsing to nothing.
      const fallback = HOME_BLOCK_DEFAULTS.find((block) => block.key === key) || {}
      const existing = byKey.get(key) || { ...fallback, id: key, key }
      const merged = { ...existing, ...entry, key, id: existing.id || key }
      // `actions` may arrive as an array from a checkbox group.
      if (Array.isArray(merged.actions)) merged.actions = merged.actions.join(',')
      const clean = sanitizeHomeBlock(merged)
      if (!clean) return
      byKey.set(key, clean)
      saved += 1
    })

    if (unknown.length) {
      return res.status(400).json({ error: `Невідомий блок: ${unknown.join(', ')}` })
    }

    db[HOME_BLOCKS_COLLECTION] = [...byKey.values()].sort(
      (a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || String(a.key).localeCompare(String(b.key))
    )
    audit(db, {
      action: 'home.blocks.save',
      entity: HOME_BLOCKS_COLLECTION,
      entityId: input.map((entry) => text(entry?.key, 40)).join(','),
      details: `Збережено блоків: ${saved}`,
    })
    writeDb(db)

    res.json({ blocks: normalizeHomeBlocks(db[HOME_BLOCKS_COLLECTION]), saved })
  }

  app.put('/api/home/admin/blocks', saveBlocks)
  app.post('/api/home/admin/blocks', saveBlocks)

  app.patch('/api/home/admin/blocks/:key', (req, res) => {
    if (!adminOnly(req, res)) return
    const key = text(req.params.key, 40)
    if (!HOME_BLOCK_KEYS.includes(key)) {
      return res.status(404).json({ error: 'Такого блоку немає на головній.' })
    }

    const db = readDb()
    const rows = rowsOf(db, HOME_BLOCKS_COLLECTION)
    const index = rows.findIndex((row) => String(row.key || row.id) === key)
    const fallback = HOME_BLOCK_DEFAULTS.find((block) => block.key === key) || {}
    const existing = index === -1 ? { ...fallback, id: key, key } : rows[index]
    const merged = { ...existing, ...(req.body || {}), key, id: existing.id || key }
    if (Array.isArray(merged.actions)) merged.actions = merged.actions.join(',')
    const clean = sanitizeHomeBlock(merged)
    if (!clean) return res.status(400).json({ error: 'Не вдалося зберегти блок.' })

    if (index === -1) rows.push(clean)
    else rows[index] = clean

    db[HOME_BLOCKS_COLLECTION] = [...rows].sort(
      (a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || String(a.key).localeCompare(String(b.key))
    )
    audit(db, {
      action: 'home.blocks.update',
      entity: HOME_BLOCKS_COLLECTION,
      entityId: key,
      details: `Видимість: ${clean.visible ? 'так' : 'ні'}, порядок: ${clean.sortOrder}, елементів: ${clean.itemsLimit}`,
    })
    writeDb(db)

    const saved = normalizeHomeBlocks(db[HOME_BLOCKS_COLLECTION]).find((block) => block.key === key)
    res.json({ block: saved })
  })

  // ── ADMIN: the category tiles ────────────────────────────────────────────

  app.get('/api/home/admin/categories', (req, res) => {
    if (!adminOnly(req, res)) return
    const db = readDb()
    const rows = rowsOf(db, HOME_CATEGORIES_COLLECTION)
    res.json({
      tiles: categoryTreeForAdmin(rows, catalogOf(db)),
      rows: rows.map(normalizeCategoryRow).filter(Boolean),
    })
  })

  /** The fields the panel may change on one row. Everything else is ignored. */
  const categoryPatch = (input, current) => {
    const next = { ...current }

    if (input.name !== undefined) next.name = text(input.name, 80) || current.name
    if (input.hint !== undefined) next.hint = text(input.hint, 120)
    if (input.note !== undefined) next.note = text(input.note, 300)
    if (input.icon !== undefined) next.icon = text(input.icon, 40) || current.icon || 'grid'
    if (input.imageUrl !== undefined) next.imageUrl = text(input.imageUrl, 400)
    if (input.sortOrder !== undefined) next.sortOrder = whole(input.sortOrder, current.sortOrder)
    if (input.visible !== undefined) next.visible = bool(input.visible, current.visible)
    if (input.parentSlug !== undefined) next.parentSlug = text(input.parentSlug, 60)
    if (input.path !== undefined) {
      const path = text(input.path, 200)
      if (path && !path.startsWith('/')) return { error: 'Адреса плитки має починатися з «/».' }
      next.path = path
    }
    if (input.query !== undefined) {
      const query = text(input.query, 300)
      if (query && !parseCatalogQuery(query)) {
        return { error: 'Адреса каталогу не читається. Приклад: category=cars&q=седан' }
      }
      next.query = query
    }

    return { row: next }
  }

  app.patch('/api/home/admin/categories/:id', (req, res) => {
    if (!adminOnly(req, res)) return
    const id = text(req.params.id, 80)
    const db = readDb()
    const rows = rowsOf(db, HOME_CATEGORIES_COLLECTION)
    const index = rows.findIndex((row) => String(row.id) === id || String(row.slug) === id)

    if (index === -1) return res.status(404).json({ error: 'Такої категорії немає.' })

    const current = normalizeCategoryRow(rows[index])
    const patched = categoryPatch(req.body || {}, current)
    if (patched.error) return res.status(400).json({ error: patched.error })

    const next = { ...rows[index], ...patched.row, id: rows[index].id ?? current.id }
    rows[index] = next
    db[HOME_CATEGORIES_COLLECTION] = rows
    audit(db, {
      action: 'home.category.update',
      entity: HOME_CATEGORIES_COLLECTION,
      entityId: String(next.id),
      details: `${next.name} · ${next.visible === false ? 'приховано' : 'видимо'} · порядок ${next.sortOrder}`,
    })
    writeDb(db)

    res.json({ row: normalizeCategoryRow(next), tiles: categoryTreeForAdmin(rows, catalogOf(db)) })
  })

  app.post('/api/home/admin/categories', (req, res) => {
    if (!adminOnly(req, res)) return
    const body = req.body || {}
    const name = text(body.name, 80)
    if (!name) return res.status(400).json({ error: 'Вкажіть назву категорії.' })

    const db = readDb()
    const rows = rowsOf(db, HOME_CATEGORIES_COLLECTION)
    if (rows.length >= MAX_CATEGORY_ROWS) {
      return res.status(400).json({ error: 'Категорій уже занадто багато.' })
    }

    const parentSlug = text(body.parentSlug, 60)
    const parent = parentSlug ? rows.find((row) => String(row.slug) === parentSlug && !row.parentSlug) : null
    if (parentSlug && !parent) return res.status(400).json({ error: 'Батьківської плитки не знайдено.' })

    const siblings = rows.filter((row) => text(row.parentSlug, 60) === parentSlug)
    const taken = new Set(siblings.map((row) => String(row.slug)))
    const slug = uniqueSlug(slugFromName(text(body.slug, 60) || name), taken)

    const query = text(body.query, 300)
    if (query && !parseCatalogQuery(query)) {
      return res.status(400).json({ error: 'Адреса каталогу не читається. Приклад: category=cars&q=седан' })
    }
    const path = text(body.path, 200)
    if (path && !path.startsWith('/')) return res.status(400).json({ error: 'Адреса має починатися з «/».' })

    const row = {
      id: parentSlug ? `${parentSlug}/${slug}` : slug,
      slug,
      parentSlug,
      name,
      hint: text(body.hint, 120),
      note: text(body.note, 300),
      icon: text(body.icon, 40) || (parentSlug ? '' : 'grid'),
      imageUrl: text(body.imageUrl, 400),
      sortOrder: whole(body.sortOrder, (siblings.length + 1) * 10),
      visible: bool(body.visible, true),
      query,
      path,
      createdAt: nowIso(),
    }

    db[HOME_CATEGORIES_COLLECTION] = [...rows, row]
    audit(db, {
      action: 'home.category.create',
      entity: HOME_CATEGORIES_COLLECTION,
      entityId: String(row.id),
      details: `${name}${parentSlug ? ` (під «${parentSlug}»)` : ''}`,
    })
    writeDb(db)

    res.status(201).json({ row: normalizeCategoryRow(row) })
  })

  app.delete('/api/home/admin/categories/:id', (req, res) => {
    if (!adminOnly(req, res)) return
    const id = text(req.params.id, 80)
    const db = readDb()
    const rows = rowsOf(db, HOME_CATEGORIES_COLLECTION)
    const row = rows.find((item) => String(item.id) === id || String(item.slug) === id && !item.parentSlug)

    if (!row) return res.status(404).json({ error: 'Такої категорії немає.' })

    const slug = String(row.slug)
    const isTile = !text(row.parentSlug, 60)
    // A tile takes its chips with it: an orphan chip would silently attach itself
    // to nothing and never be reachable from the panel again.
    const removed = rows.filter(
      (item) => item === row || (isTile && text(item.parentSlug, 60) === slug)
    )
    db[HOME_CATEGORIES_COLLECTION] = rows.filter((item) => !removed.includes(item))

    audit(db, {
      action: 'home.category.delete',
      entity: HOME_CATEGORIES_COLLECTION,
      entityId: String(row.id),
      details: `${row.name}${removed.length > 1 ? ` (+${removed.length - 1} підкатегорій)` : ''}`,
    })
    writeDb(db)

    res.json({ removed: removed.length })
  })

  /**
   * Reordering, in one request: a drag on a phone sends dozens of moves, and one
   * write per move would rewrite db.json dozens of times.
   */
  app.post('/api/home/admin/categories/reorder', (req, res) => {
    if (!adminOnly(req, res)) return
    const body = req.body || {}
    const db = readDb()
    const rows = rowsOf(db, HOME_CATEGORIES_COLLECTION)

    const byId = new Map(rows.map((row) => [String(row.id), row]))
    let moved = 0

    if (Array.isArray(body.items)) {
      body.items.slice(0, MAX_CATEGORY_ROWS).forEach((entry) => {
        const row = byId.get(text(entry?.id, 80))
        if (!row) return
        row.sortOrder = whole(entry?.sortOrder, row.sortOrder)
        moved += 1
      })
    } else if (Array.isArray(body.order)) {
      const parentSlug = text(body.parentSlug, 60)
      body.order.slice(0, MAX_CATEGORY_ROWS).forEach((id, index) => {
        const row = byId.get(text(id, 80))
        if (!row) return
        if (parentSlug && text(row.parentSlug, 60) !== parentSlug) return
        row.sortOrder = (index + 1) * 10
        moved += 1
      })
    }

    if (!moved) return res.status(400).json({ error: 'Немає що переставляти.' })

    db[HOME_CATEGORIES_COLLECTION] = rows
    audit(db, {
      action: 'home.categories.reorder',
      entity: HOME_CATEGORIES_COLLECTION,
      details: `Переставлено плиток: ${moved}`,
    })
    writeDb(db)

    res.json({ moved, tiles: categoryTreeForAdmin(rows, catalogOf(db)) })
  })

  // ── ADMIN: the paid banners ──────────────────────────────────────────────

  // The status itself is computed by the same module the page uses
  // (`adBannerStatus`), so the panel and the front page can never disagree about
  // whether a banner is showing: disabled · scheduled · active · expired.
  const bannerStatus = (banner, now = Date.now()) => adBannerStatus(banner, now)

  const bannerInput = (body, current = {}) => {
    const slotKey = text(body.slotKey ?? current.slotKey, 40)
    if (slotKey && !AD_SLOT_KEYS.includes(slotKey)) {
      return { error: 'Такого рекламного місця немає на сайті.' }
    }
    const imageUrl = text(body.imageUrl ?? current.imageUrl, 500)
    if (!imageUrl) return { error: 'Додайте зображення банера — без нього показувати нічого.' }

    const startsAt = text(body.startsAt ?? current.startsAt, 40)
    const endsAt = text(body.endsAt ?? current.endsAt, 40)
    if (startsAt && endsAt) {
      const start = new Date(startsAt).getTime()
      const end = new Date(endsAt).getTime()
      if (Number.isFinite(start) && Number.isFinite(end) && end < start) {
        return { error: 'Дата завершення раніше за дату початку.' }
      }
    }

    const clean = normalizeAdBanner({
      ...current,
      ...body,
      slotKey: slotKey || current.slotKey || 'home_top',
      imageUrl,
      startsAt,
      endsAt,
    })

    return {
      row: {
        ...current,
        id: clean.id || randomUUID(),
        slotKey: clean.slotKey,
        title: clean.title || text(body.title, 120),
        imageUrl: clean.imageUrl,
        href: clean.href,
        startsAt: clean.startsAt,
        endsAt: clean.endsAt,
        enabled: clean.enabled,
        sortOrder: clean.sortOrder,
        orderId: clean.orderId,
        imageWidth: whole(body.imageWidth, current.imageWidth) || undefined,
        imageHeight: whole(body.imageHeight, current.imageHeight) || undefined,
        avgColor: text(body.avgColor ?? current.avgColor, 20),
        createdAt: current.createdAt || nowIso(),
        updatedAt: nowIso(),
      },
    }
  }

  app.get('/api/home/admin/banners', (req, res) => {
    if (!adminOnly(req, res)) return
    const db = readDb()
    const now = Date.now()
    const banners = rowsOf(db, AD_BANNERS_COLLECTION).map(normalizeAdBanner)
    res.json({
      banners: banners.map((banner) => ({
        ...banner,
        state: bannerStatus(banner, now),
        daysLeft: adBannerDaysLeft(banner, now),
      })),
      slots: normalizeAdSlots(db?.[AD_SLOTS_COLLECTION]),
      live: liveAdBanners(db, now),
    })
  })

  app.post('/api/home/admin/banners', (req, res) => {
    if (!adminOnly(req, res)) return
    const db = readDb()
    const rows = rowsOf(db, AD_BANNERS_COLLECTION)
    if (rows.length >= MAX_BANNERS) {
      return res.status(400).json({ error: 'Банерів уже занадто багато — приберіть старі.' })
    }

    const prepared = bannerInput(req.body || {})
    if (prepared.error) return res.status(400).json({ error: prepared.error })

    db[AD_BANNERS_COLLECTION] = [...rows, prepared.row]
    audit(db, {
      action: 'home.banner.create',
      entity: AD_BANNERS_COLLECTION,
      entityId: String(prepared.row.id),
      details: `${prepared.row.slotKey} · ${prepared.row.startsAt || 'без дати'} — ${prepared.row.endsAt || 'без кінця'}`,
    })
    writeDb(db)

    res.status(201).json({ banner: normalizeAdBanner(prepared.row) })
  })

  app.patch('/api/home/admin/banners/:id', (req, res) => {
    if (!adminOnly(req, res)) return
    const id = text(req.params.id, 80)
    const db = readDb()
    const rows = rowsOf(db, AD_BANNERS_COLLECTION)
    const index = rows.findIndex((row) => String(row.id) === id)
    if (index === -1) return res.status(404).json({ error: 'Такого банера немає.' })

    const prepared = bannerInput(req.body || {}, normalizeAdBanner(rows[index]))
    if (prepared.error) return res.status(400).json({ error: prepared.error })

    rows[index] = prepared.row
    db[AD_BANNERS_COLLECTION] = rows
    audit(db, {
      action: 'home.banner.update',
      entity: AD_BANNERS_COLLECTION,
      entityId: id,
      details: `${prepared.row.slotKey} · ${prepared.row.enabled ? 'увімкнено' : 'вимкнено'}`,
    })
    writeDb(db)

    res.json({ banner: normalizeAdBanner(prepared.row) })
  })

  app.delete('/api/home/admin/banners/:id', (req, res) => {
    if (!adminOnly(req, res)) return
    const id = text(req.params.id, 80)
    const db = readDb()
    const rows = rowsOf(db, AD_BANNERS_COLLECTION)
    const row = rows.find((item) => String(item.id) === id)
    if (!row) return res.status(404).json({ error: 'Такого банера немає.' })

    db[AD_BANNERS_COLLECTION] = rows.filter((item) => String(item.id) !== id)
    audit(db, {
      action: 'home.banner.delete',
      entity: AD_BANNERS_COLLECTION,
      entityId: id,
      details: String(row.title || row.slotKey || ''),
    })
    writeDb(db)

    res.json({ removed: 1 })
  })
}

export const HOME_COLLECTIONS = {
  BLOCKS: HOME_BLOCKS_COLLECTION,
  CATEGORIES: HOME_CATEGORIES_COLLECTION,
  SLOTS: AD_SLOTS_COLLECTION,
  BANNERS: AD_BANNERS_COLLECTION,
  HERO,
  AUDIT,
}

export default registerHomeRoutes
