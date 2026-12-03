// ── ONE PICTURE, EVERY SCREEN — the measured size of an advertising place ───
//
// An advertising place is a strip of a page, and a strip has REAL dimensions.
// Before this module each place only carried the room the layout reserved
// (`maxWidth` + a proportion like `6/1`), which was enough to say «1240 × 207»
// but not enough to sell a banner: the advertiser had no source size to design
// against, the panel could not say what a phone would actually show, and the
// owner could not narrow a strip without editing code.
//
// So a place now holds SEVEN numbers, and only these:
//
//   width            source width of the uploaded picture, px (admin-defined)
//   height           source height of the uploaded picture, px (admin-defined)
//   maxWidth         widest it may be drawn on a computer, px — never wider
//                    than the column the page really reserves (`containerWidth`)
//   tabletMaxWidth   the same cap for a tablet
//   mobileMaxWidth   the same cap for a phone
//   maxHeight        optional ceiling for the height (0 = no ceiling)
//   fitMode          how the cap is applied when the picture is taller than
//                    `maxHeight` — «contain» shrinks it, «fill-width» keeps the
//                    width and lets the height follow the proportion
//
// ONE IMAGE IS ENOUGH. Nothing here asks for a second phone file: the same
// picture is scaled down proportionally, which is what a browser does perfectly
// well on its own. A 1200 × 600 creative in a 360px-wide phone column becomes
// 360 × 180 — the exact example the brief gives.
//
// NOTHING IS EVER CROPPED OR STRETCHED, and that is arithmetic, not a promise:
// a box is always `width × (height / width)`, so the proportion is untouched;
// the width is only ever the smallest of {source width, device cap}; and a
// height ceiling shrinks the box instead of cutting it.
//
// WHY THIS FILE IS SHARED BY THREE CALLERS
//
//   src/lib/adSlotRegistry.js    turns a stored row + its template into a place
//   server.js                    validates and normalises every write to `adSlots`
//   scripts/add-slot-banner-sizes.mjs  fills the places that already exist
//
// Three callers, one arithmetic. A size the panel shows, a size the server
// accepts and a size the page draws can therefore never disagree — which is the
// only way «не растягивать и не обрезать» can be guaranteed rather than hoped.
//
// NOTHING HERE READS OR WRITES DATA. Pure functions, no fetch, no React, so a
// check script can answer «what would a phone show?» without a browser.

const text = (value) => (value == null ? '' : String(value).trim())

/** The hard limits every number has to live inside. */
export const SIZE_LIMITS = {
  width: { min: 64, max: 4000 },
  height: { min: 16, max: 3000 },
  /** A display cap below ~96px could not carry a legible advertisement. */
  display: { min: 96, max: 4000 },
  /** `minHeight` is how tall the strip may be at most, when the owner caps it. */
  maxHeight: { min: 40, max: 3000 },
}

/** The fields this module owns — the only columns a size write may touch. */
export const SLOT_SIZE_FIELDS = [
  'width',
  'height',
  'maxWidth',
  'tabletMaxWidth',
  'mobileMaxWidth',
  'maxHeight',
  'fitMode',
]

/**
 * The two rules for a picture that is taller than the height ceiling.
 *
 * `contain`     the whole picture is visible, so the box may end up narrower
 *               than the column — a vertical creative in a wide strip.
 * `fill-width`  the width is always the full cap and the height follows the
 *               picture; the ceiling then does not apply (a strip is a strip).
 */
export const FIT_MODES = [
  {
    id: 'contain',
    label: 'Вписувати повністю',
    hint: 'Банер завжди видно цілком: якщо він вищий за обмеження, смуга стане вужчою.',
  },
  {
    id: 'fill-width',
    label: 'Заповнювати ширину',
    hint: 'Смуга завжди на всю ширину місця, а висота йде за пропорцією банера.',
  },
]

const FIT_MODE_IDS = new Set(FIT_MODES.map((mode) => mode.id))

/** «Вписувати повністю» — the rule's name; an unknown id reads as the default. */
export function fitModeLabel(id) {
  return (FIT_MODES.find((mode) => mode.id === text(id)) || FIT_MODES[0]).label
}

/** The sentence under the rule's name. */
export function fitModeHint(id) {
  return (FIT_MODES.find((mode) => mode.id === text(id)) || FIT_MODES[0]).hint
}

/** The three screens every banner has to survive. */
export const DEVICE_KEYS = ['desktop', 'tablet', 'mobile']

export const DEVICE_LABELS = { desktop: 'Desktop', tablet: 'Tablet', mobile: 'Mobile' }

/**
 * The viewport a device stands for, in px. Used for the admin preview and for
 * the numbers printed next to a size — never to detect a real visitor's screen
 * (the page itself does that with CSS).
 */
export const DEVICE_REFERENCE_WIDTH = { desktop: 1240, tablet: 768, mobile: 360 }

/** «1200 × 600 px» — a source size, as an advertiser writes it. */
export function sizeLabel(box) {
  const width = Math.round(Number(box?.width) || 0)
  const height = Math.round(Number(box?.height) || 0)
  return width && height ? `${width} × ${height} px` : '—'
}

// ── Numbers ────────────────────────────────────────────────────────────────

/** A value as a finite number, or null. Accepts «1 200» and «1200,5». */
function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const raw = text(value).replace(/\s+/g, '').replace(',', '.')
  if (!raw) return null
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : null
}

const roundInt = (value) => Math.round(Number(value) || 0)

/** A number held inside its limits, rounded to whole pixels. */
function within(value, { min, max }) {
  return Math.min(max, Math.max(min, roundInt(value)))
}

/** «6/1» → { width: 6, height: 1 } — null when unreadable. */
function parseRatioText(ratio) {
  const [width, height] = text(ratio)
    .split('/')
    .map((part) => Number(text(part)))
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null
  return { width, height }
}

/**
 * The clean proportion of a picture: «6:1», «2:1», «1:3».
 *
 * 1240 × 207 is not «1240:207» to a person — it is a 6:1 strip whose height was
 * rounded to whole pixels. The search below finds the smallest proportion that
 * matches within 2%, which is the same tolerance the eye uses, and falls back to
 * the exact pixels for a creative that has no neat fraction at all.
 */
export function proportionLabel(width, height) {
  const w = Number(width) || 0
  const h = Number(height) || 0
  if (!w || !h) return '—'
  const target = w / h
  let best = null
  for (let denominator = 1; denominator <= 12; denominator += 1) {
    const numerator = Math.round(target * denominator)
    if (numerator < 1 || numerator > 40) continue
    const error = Math.abs(numerator / denominator - target) / target
    if (error > 0.02) continue
    // The smallest denominator wins; a tie goes to the better approximation.
    const score = error + denominator / 1000
    if (!best || score < best.score) best = { numerator, denominator, score }
  }
  if (best) return `${best.numerator}:${best.denominator}`
  return `${Math.round(w)}:${Math.round(h)}`
}

// ── The model ──────────────────────────────────────────────────────────────

/**
 * The room a TEMPLATE reserves, as a source size.
 *
 * A place that never had a size typed into it is defined by its layout: a 1240px
 * column and a 6:1 proportion is a 1240 × 207 source size. That is why filling
 * the sizes of the places that already exist changes nothing a visitor can see —
 * it only makes explicit what the layout already decided.
 */
export function sizeFromTemplate(template = {}) {
  const maxWidth = toNumber(template.maxWidth) || 1240
  const ratio = parseRatioText(template.ratio) || { width: 8, height: 1 }
  const width = toNumber(template.width) || maxWidth
  const height =
    toNumber(template.height) || Math.max(1, Math.round((width * ratio.height) / ratio.width))
  return { width, height, maxWidth }
}

/**
 * Every size of one place, resolved and clamped.
 *
 * `input`  what is stored (a db.json row) — anything may be missing or stale
 * `template` the room the layout reserves; it is the ceiling, never a guess
 *
 * The result carries both the seven stored numbers and the facts derived from
 * them, so no caller has to repeat this arithmetic.
 */
export function resolveSlotSize(input, template = {}) {
  const source = input && typeof input === 'object' ? input : {}
  const layout = sizeFromTemplate(template)
  const containerWidth = layout.maxWidth

  // The picture's own size. Without a stored size the layout's own size stands,
  // so an unfilled place is never «0 × 0».
  const width = within(toNumber(source.width) ?? layout.width, SIZE_LIMITS.width)
  const height = within(toNumber(source.height) ?? layout.height, SIZE_LIMITS.height)

  // The display cap: the owner may narrow a strip, never widen it past the
  // column the page really reserves. Widening would overlap the neighbours.
  const displayCeiling = Math.min(SIZE_LIMITS.display.max, Math.max(containerWidth, SIZE_LIMITS.display.min))
  const maxWidth = Math.min(
    within(toNumber(source.maxWidth) ?? layout.maxWidth, { min: SIZE_LIMITS.display.min, max: displayCeiling }),
    containerWidth
  )

  const capOf = (value, reference) =>
    Math.min(
      within(toNumber(value) ?? Math.min(maxWidth, reference), {
        min: SIZE_LIMITS.display.min,
        max: maxWidth,
      }),
      maxWidth
    )

  const tabletMaxWidth = capOf(source.tabletMaxWidth, DEVICE_REFERENCE_WIDTH.tablet)
  const mobileMaxWidth = capOf(source.mobileMaxWidth, DEVICE_REFERENCE_WIDTH.mobile)

  const rawMaxHeight = toNumber(source.maxHeight)
  const maxHeight =
    rawMaxHeight && rawMaxHeight > 0 ? within(rawMaxHeight, SIZE_LIMITS.maxHeight) : 0

  const fitMode = FIT_MODE_IDS.has(text(source.fitMode)) ? text(source.fitMode) : FIT_MODES[0].id

  const storedWidth = toNumber(source.width)
  const storedHeight = toNumber(source.height)

  return {
    width,
    height,
    maxWidth,
    tabletMaxWidth,
    mobileMaxWidth,
    maxHeight,
    fitMode,
    // Where the ceiling came from — the page's own column, in pixels.
    containerWidth,
    // The proportion in the three forms the app needs: a ratio string (legacy
    // readers), a CSS value, and the words an advertiser understands.
    ratio: `${width}/${height}`,
    ratioCss: `${width} / ${height}`,
    proportion: proportionLabel(width, height),
    /** Did the owner choose this picture size, or is it the layout's own? */
    custom:
      storedWidth !== null &&
      storedHeight !== null &&
      (storedWidth !== layout.width || storedHeight !== layout.height),
  }
}

/**
 * The size of a place, WHICHEVER SHAPE it arrives in.
 *
 * Two callers hand a place around and they hand over two different shapes: the
 * registry (src/lib/adSlotRegistry.js) spreads the seven numbers at the top level
 * of the record, while the form's options endpoint (server-banner-form.js →
 * `slotView`) groups them under `size`, because that is what a screen reads.
 *
 * Reading the numbers from the wrong level does not fail loudly — it falls back
 * to the LAYOUT's default, which is a real number — so the form used to print
 * «1240 × 155» for a 600-px grid tile, a 760-px listing strip and a 240-px rail
 * alike, and compared the advertiser's picture against a proportion the place
 * does not have. One reader, used by the panel (`bannerFormDraft.sizeOfSlot`) and
 * by the server's own validation, is what keeps the printed size and the drawn
 * size the same number.
 */
export function slotSizeOf(slot) {
  const source = slot && typeof slot === 'object' ? slot : {}
  const nested = source.size && typeof source.size === 'object' ? source.size : null
  const merged = nested ? { ...source, ...nested } : source
  return resolveSlotSize(merged, merged)
}

/**
 * Does the place carry a picture size of its own?
 *
 * A place defined only by its layout answers `false`: the strip exists, its room
 * is known, but nobody ever set the size of the creative that will stand there.
 * Such a place may hold a draft, not a paid banner — the form says so instead of
 * drawing a picture at a width the page never reserved. `undefined` (a caller
 * that does not track this, like a check script) reads as «set», so a missing
 * flag can never block a save.
 */
export const slotSizeIsSet = (slot) => Boolean(slot) && slot.sizeSet !== false

/**
 * Which places carry a picture size of their own — read from the STORED rows.
 *
 * The fact above (`sizeSet`) is not derivable from the registry: every template
 * has a measured room, so a place whose owner never set a creative size still
 * answers with the layout's numbers. Whether a size was really SET is therefore
 * a fact about `adSlots` in db.json, and this is the single place it is read.
 *
 * It is exported because two very different readers need it and must agree: the
 * panel's option list (server-banner-form.js → `placesOf`, so the form refuses
 * to publish into an unsized place) and the public resolution
 * (src/lib/bannerVisibility.js, part 7.5 §1 — «вказано розмір рекламного
 * місця» is one of the facts a strip must satisfy before it is drawn). Written
 * twice, the panel would refuse a publication the site then happily drew at a
 * size nobody reserved — or the other way round, which is worse.
 */
export function storedSizedSlotKeys(rows = []) {
  const list = Array.isArray(rows) ? rows : []
  return new Set(
    list
      .filter((row) => row && typeof row === 'object')
      .filter((row) => Number(row.width) > 0 && Number(row.height) > 0)
      .map((row) => String(row.key || row.id || ''))
      .filter(Boolean)
  )
}

/**
 * The box a picture really occupies on one device.
 *
 * Proportional by construction: the height is always derived from the width, so
 * no branch of this function can stretch a creative. The width is the smallest
 * of {source width, the device's cap}; a height ceiling may then shrink both.
 */
export function displayBox(size, device = 'desktop') {
  const width = Number(size?.width) || 0
  const height = Number(size?.height) || 0
  if (!width || !height) return null

  const cap =
    device === 'mobile'
      ? Number(size?.mobileMaxWidth)
      : device === 'tablet'
        ? Number(size?.tabletMaxWidth)
        : Number(size?.maxWidth)
  const boxWidth = Math.max(1, Math.round(cap > 0 ? Math.min(width, cap) : width))
  let boxHeight = Math.max(1, Math.round((boxWidth * height) / width))

  const ceiling = Number(size?.maxHeight) || 0
  // «fill-width» keeps the width and lets the height follow the picture; the
  // ceiling is then the owner's own choice of a strip, not a limit.
  if (ceiling > 0 && size?.fitMode !== 'fill-width' && boxHeight > ceiling) {
    boxHeight = Math.round(ceiling)
    return { width: Math.max(1, Math.round((boxHeight * width) / height)), height: boxHeight }
  }
  return { width: boxWidth, height: boxHeight }
}

/**
 * What a picture of `source` pixels really COVERS inside a `container` box.
 *
 * The site draws every banner with `object-contain` inside a frame whose
 * proportion is the place's own (`src/lib/adSlotMount.js` → `slotBoxStyle`).
 * So when the advertiser's file has a different shape from the strip — a 2:1
 * creative in a 6:1 place — the picture is NOT stretched to the strip and NOT
 * cropped to it: it is scaled until it fits, and the rest of the strip stays
 * empty. This function is that arithmetic, so the panel can tell the owner the
 * exact number («414 × 207 px у смузі 1240 × 207, поля по 413 px») instead of a
 * promise.
 *
 * `bandWidth` / `bandHeight` are ONE side's empty band, the way a margin reads.
 * A picture whose proportion matches the frame returns the frame itself and zero
 * bands — that is the case worth aiming at, and the panel says «без полів».
 */
export function containBox(container = {}, source = {}) {
  const frameWidth = Math.round(Number(container?.width) || 0)
  const frameHeight = Math.round(Number(container?.height) || 0)
  if (!frameWidth || !frameHeight) return null

  const sourceWidth = Math.round(Number(source?.width) || 0)
  const sourceHeight = Math.round(Number(source?.height) || 0)
  // No readable picture size (a GIF the browser could not measure, a row from
  // before the field existed): the frame itself is the honest answer, and the
  // caller prints «розмір файлу не визначено» beside it.
  if (!sourceWidth || !sourceHeight) {
    return {
      width: frameWidth,
      height: frameHeight,
      bandWidth: 0,
      bandHeight: 0,
      share: 1,
      known: false,
    }
  }

  const scale = Math.min(frameWidth / sourceWidth, frameHeight / sourceHeight)
  const width = Math.max(1, Math.round(sourceWidth * scale))
  const height = Math.max(1, Math.round(sourceHeight * scale))
  return {
    width,
    height,
    bandWidth: Math.max(0, Math.round((frameWidth - width) / 2)),
    bandHeight: Math.max(0, Math.round((frameHeight - height) / 2)),
    // How much of the strip's width the advert fills — «100%» when the
    // proportions agree, less when the file is taller than the place.
    share: Math.min(1, width / frameWidth),
    known: true,
  }
}

/** The three boxes of one place, in the order the panel prints them. */
export function displaySizes(size) {
  return {
    desktop: displayBox(size, 'desktop'),
    tablet: displayBox(size, 'tablet'),
    mobile: displayBox(size, 'mobile'),
  }
}

// ── Validation, shared by the panel and the server ─────────────────────────

/**
 * What is wrong with a size, field by field — and the value that would be stored.
 *
 * A missing field is not an error: it means «use the place's own default», which
 * is how a place that predates this model keeps working. A field that IS sent
 * has to be a real number inside its limits, because a typo here is a banner
 * that either covers the goods or is invisible on a phone.
 *
 * `template` is optional: with it, the layout's column is a hard ceiling; without
 * it (a place whose page is gone) the generic limits apply.
 */
export function validateSlotSize(input, template = {}) {
  const source = input && typeof input === 'object' ? input : {}
  const errors = {}
  const read = (name) => {
    const raw = source[name]
    if (raw === undefined || raw === null || text(raw) === '') return null
    return toNumber(raw)
  }

  const width = read('width')
  if (width !== null && (!width || width < SIZE_LIMITS.width.min || width > SIZE_LIMITS.width.max)) {
    errors.width = `Ширина банера — ціле число від ${SIZE_LIMITS.width.min} до ${SIZE_LIMITS.width.max} px.`
  }

  const height = read('height')
  if (
    height !== null &&
    (!height || height < SIZE_LIMITS.height.min || height > SIZE_LIMITS.height.max)
  ) {
    errors.height = `Висота банера — ціле число від ${SIZE_LIMITS.height.min} до ${SIZE_LIMITS.height.max} px.`
  }

  const layout = sizeFromTemplate(template)
  const maxWidth = read('maxWidth')
  if (maxWidth !== null) {
    if (maxWidth < SIZE_LIMITS.display.min || maxWidth > SIZE_LIMITS.display.max) {
      errors.maxWidth = `Максимальна ширина — від ${SIZE_LIMITS.display.min} до ${SIZE_LIMITS.display.max} px.`
    } else if (maxWidth > layout.maxWidth) {
      errors.maxWidth = `Максимальна ширина не може бути більшою за колонку сторінки — ${layout.maxWidth} px.`
    }
  }

  const tablet = read('tabletMaxWidth')
  const tabletCeiling = maxWidth !== null ? Math.min(maxWidth, layout.maxWidth) : layout.maxWidth
  if (tablet !== null && (tablet < SIZE_LIMITS.display.min || tablet > tabletCeiling)) {
    errors.tabletMaxWidth = `Ширина для планшета — від ${SIZE_LIMITS.display.min} до ${tabletCeiling} px.`
  }

  const mobile = read('mobileMaxWidth')
  const mobileCeiling = maxWidth !== null ? Math.min(maxWidth, layout.maxWidth) : layout.maxWidth
  if (mobile !== null && (mobile < SIZE_LIMITS.display.min || mobile > mobileCeiling)) {
    errors.mobileMaxWidth = `Ширина для телефона — від ${SIZE_LIMITS.display.min} до ${mobileCeiling} px.`
  }

  const maxHeight = read('maxHeight')
  if (maxHeight !== null && maxHeight !== 0) {
    if (maxHeight < SIZE_LIMITS.maxHeight.min || maxHeight > SIZE_LIMITS.maxHeight.max) {
      errors.maxHeight = `Обмеження висоти — 0 (без обмеження) або ${SIZE_LIMITS.maxHeight.min}–${SIZE_LIMITS.maxHeight.max} px.`
    }
  }

  const fitMode = text(source?.fitMode)
  if (fitMode && !FIT_MODE_IDS.has(fitMode)) {
    errors.fitMode = 'Оберіть правило показу: вписувати повністю або заповнювати ширину.'
  }

  return { ok: Object.keys(errors).length === 0, errors, value: resolveSlotSize(source, template) }
}

/**
 * What the server stores for a size write — the seven fields, nothing else.
 *
 * Returns `{ error }` with the first sentence a person can act on, or
 * `{ size, errors }` with the normalised numbers. Every other column of the row
 * (the name, the switches, the history) is left exactly as it was: a size write
 * must never be able to change what a place IS.
 */
export function normalizeSlotSizeFields(input = {}, { template = {} } = {}) {
  const result = validateSlotSize(input, template)
  if (!result.ok) {
    return { error: Object.values(result.errors)[0], errors: result.errors, size: null }
  }
  const value = result.value
  return {
    error: '',
    errors: {},
    size: {
      width: value.width,
      height: value.height,
      maxWidth: value.maxWidth,
      tabletMaxWidth: value.tabletMaxWidth,
      mobileMaxWidth: value.mobileMaxWidth,
      maxHeight: value.maxHeight,
      fitMode: value.fitMode,
      // The proportion is stored with the size so older readers of a row — they
      // exist — see the same shape the site draws.
      ratio: value.ratio,
    },
  }
}

// ── Counters the panel prints ──────────────────────────────────────────────

/** How many places already have a real size, and how many the owner changed. */
export function summarizeSlotSizes(slots = []) {
  const rows = Array.isArray(slots) ? slots : []
  const sized = rows.filter((slot) => Number(slot?.width) > 0 && Number(slot?.height) > 0)
  const custom = sized.filter((slot) => slot?.customSize === true)
  const widest = sized.reduce((max, slot) => Math.max(max, Number(slot.maxWidth) || 0), 0)
  return {
    total: rows.length,
    sized: sized.length,
    custom: custom.length,
    layoutDefault: sized.length - custom.length,
    widestDesktop: widest,
  }
}
