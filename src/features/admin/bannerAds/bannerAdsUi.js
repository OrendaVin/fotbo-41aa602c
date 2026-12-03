// ── THE BANNER FORM'S TYPE SCALE, WRITTEN ONCE ─────────────────────────────
//
// Five files compose the form (page picker, place picker, upload field, device
// preview, the panel itself) and every one of them prints the same things: an
// uppercase 10px label, a graphite input with a gold focus ring, a red-rimmed
// message under a field, a pill for a state. Written twice, those classes drift
// — one panel ends up with a 11px label and a 2px radius while the next one has
// 10px and 8 — and the form stops looking like one instrument.
//
// SO THEY LIVE HERE and nowhere else. Nothing in this file renders: it is a
// vocabulary of class names plus three pure helpers, so it costs the bundle
// nothing and the check scripts can read it.
//
// THE PALETTE IS THE PANEL'S OWN, never a Tailwind ramp: `dark` / `graphite` for
// the shell, `gold` / `champagne` for what leads the eye, `pewter` for the quiet
// voice, `danger` / `warn` for the two signals — all of them tokens from
// src/index.css, so the form inherits the black-and-gold identity of the section
// instead of declaring a second one.

// ── Panels ─────────────────────────────────────────────────────────────────

/** A band of the form: a hairline frame on the dark shell. */
export const PANEL = 'rounded-xl border border-line-dark bg-dark text-white'

/** The head strip of a band — eyebrow, title, one sentence, optional action. */
export const PANEL_HEAD =
  'flex flex-wrap items-start justify-between gap-2 border-b border-line-dark bg-gradient-to-r from-graphite via-graphite/60 to-dark px-3 py-2'

/** «КРОК 01 · СТОРІНКА» — the small caps label above a title. */
export const EYEBROW = 'text-[10px] font-extrabold uppercase tracking-[0.16em] text-gold'

/** The band's one title. */
export const HEAD_TITLE = 'mt-0.5 font-serif text-[13.5px] font-extrabold tracking-tight text-white'

/** The band's one sentence — never more. */
export const HEAD_HINT = 'mt-0.5 max-w-prose text-[10.5px] leading-snug text-pewter'

/** The body of a band. */
export const PANEL_BODY = 'px-3 py-2.5'

// ── Fields ─────────────────────────────────────────────────────────────────

/** A field label: uppercase, tracked, quiet. */
export const LABEL = 'mb-0.5 block text-[10px] font-extrabold uppercase tracking-[0.14em] text-pewter'

/** A text input / select / textarea on the dark shell. */
export const FIELD =
  'w-full rounded-lg border border-line-dark bg-graphite px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-pewter/70 outline-none transition focus:border-gold/60 focus:ring-2 focus:ring-gold/20 disabled:opacity-60'

/** The same field, rimmed in red because the server refused it. */
export const FIELD_BAD = 'border-danger/60 focus:border-danger focus:ring-danger/25'

/** One line under a field: what it wants, not what it forbids. */
export const HINT = 'mt-1 text-[10px] leading-snug text-pewter'

/** The server's or the validator's refusal, under its own field. */
export const ERROR_TEXT =
  'mt-1 rounded-md border border-danger/40 bg-danger/15 px-2 py-1 text-[10.5px] font-semibold leading-snug text-white'

/** A remark that is not a refusal: «місце вимкнене», «пропорція інша». */
export const WARN_TEXT =
  'mt-1 rounded-md border border-warn/40 bg-warn/10 px-2 py-1 text-[10.5px] font-semibold leading-snug text-champagne'

/** A neutral remark — a fact about the place, not a problem. */
export const NOTE_TEXT =
  'mt-1 rounded-md border border-line-dark bg-graphite/60 px-2 py-1 text-[10px] leading-snug text-pewter'

/** `fieldClass(true)` rims a field red; `fieldClass(false)` leaves it alone. */
export const fieldClass = (bad) => (bad ? `${FIELD} ${FIELD_BAD}` : FIELD)

// ── Controls ───────────────────────────────────────────────────────────────

/** A small pill — the type of a page, the state of a place. */
export const CHIP =
  'inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-[2px] text-[9.5px] font-bold uppercase tracking-[0.08em]'

export const CHIP_GOLD = `${CHIP} border-gold/50 bg-gold/10 text-gold`
export const CHIP_QUIET = `${CHIP} border-line-dark bg-graphite text-pewter`
export const CHIP_OFF = `${CHIP} border-line-dark bg-graphite/60 text-pewter/70`

/** The tab-shaped switch (Desktop / Tablet / Mobile, a filter). */
export const TAB =
  'inline-flex items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition'
export const TAB_ON = `${TAB} border-gold/60 bg-gold/15 text-gold`
export const TAB_OFF = `${TAB} border-line-dark bg-dark text-pewter hover:border-gold/40 hover:text-champagne`

/** The one action of a screen — gold, dark ink, and nothing else that colour. */
export const BTN_GOLD =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-champagne via-gold to-primary px-3 py-1.5 text-[11.5px] font-extrabold text-dark shadow-sm shadow-gold/20 transition hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50'

/** A second action of the same weight, without the colour. */
export const BTN_DARK =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-line-dark bg-graphite px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:border-gold/40 hover:text-champagne disabled:cursor-not-allowed disabled:opacity-50'

/** A quiet action: cancel, replace, remove. */
export const BTN_GHOST =
  'inline-flex items-center gap-1 rounded-lg border border-line-dark px-2 py-1 text-[10.5px] font-bold text-pewter transition-colors hover:border-gold/40 hover:text-champagne disabled:cursor-not-allowed disabled:opacity-50'

/** The row of a list that can be chosen. `on` paints the gold left edge. */
export const ROW =
  'relative w-full border-b border-line-dark/70 px-2.5 py-1.5 text-left transition-colors last:border-b-0'
export const ROW_ON = `${ROW} bg-gold/[0.09]`
export const ROW_OFF = `${ROW} hover:bg-graphite/70`
export const ROW_CLOSED = `${ROW} cursor-not-allowed opacity-55`

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * One message out of a bag the validator or the server produced.
 * `bag` is `{ title: '…', slotKey: '…' }` — anything else is one line of text.
 */
export function messageOf(bag, key) {
  if (!bag || !key) return ''
  if (typeof bag === 'string') return bag
  return String(bag[key] || '').trim()
}

/** True when at least one of the given keys carries a message. */
export function hasMessage(bag, keys = []) {
  return keys.some((key) => Boolean(messageOf(bag, key)))
}

/** «3 поля» — how many refusals a save produced, for the bar at the bottom. */
export function problemsCount(errors = {}) {
  return Object.keys(errors || {}).filter((key) => Boolean(messageOf(errors, key))).length
}
