import { cn } from '../../lib/cn.js'
import { listingBlockDomId } from './listingFormOrder.js'

// ── The shape of ONE line of the listing composer ──────────────────────────
//
// The «Додати оголошення» page is a single continuous sheet: the seller walks
// down it field by field instead of opening seven cards. That only works if
// every field is drawn the same way, so the shapes live here — one place —
// and the form keeps only values and handlers.
//
// Measurements follow the site's system (src/design-system.md): control 36px,
// `rounded-lg` (8px), a hairline `border-line` that turns bronze on focus, a
// warm-paper field inside the white sheet, micro-caps labels of 11px with
// +0.14em tracking. No shadows, no per-field card, no rounded-3xl.

/* A field is warm paper on the white sheet; on focus it lifts to white and
   gets the bronze ring, so the cursor always sits in the lit cell. */
export const INPUT_CLASS =
  'w-full rounded-lg border border-line bg-bg/60 px-3 py-2 font-sans text-[14px] leading-normal text-text outline-none transition-colors duration-200 placeholder:text-text-muted/60 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15'

/* The native arrow is replaced by a 14px chevron in the muted ink of the
   system — a select must not look like a different family of control. */
export const SELECT_CLASS = cn(
  INPUT_CLASS,
  'appearance-none bg-[url(\'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2214%22%20height%3D%2214%22%20fill%3D%22%23666C77%22%3E%3Cpath%20d%3D%22M3%205l4%204%204-4%22%2F%3E%3C%2Fsvg%3E\')] bg-[length:14px_14px] bg-[right_0.625rem_center] bg-no-repeat pr-9'
)

export const TEXTAREA_CLASS = cn(INPUT_CLASS, 'min-h-[104px] resize-y leading-relaxed')

/* The micro-caps label above a field. It is the same voice as a section
   eyebrow (11px / bold / uppercase / +0.14em), one step quieter: the block
   number already carries the bronze. */
export const LABEL_CLASS =
  'mb-1 flex items-baseline gap-1 font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted'

/* A hint under a field is one short line, never a paragraph. */
export const HINT_CLASS = 'mt-1 font-sans text-[11px] leading-snug text-text-muted'

/** The asterisk of a required field — copper, like every accent on paper. */
export function RequiredMark() {
  return (
    <span className="text-accent" aria-hidden="true">
      *
    </span>
  )
}

/**
 * The message under a field.
 *
 * It carries the state of the field on its own (the control keeps its normal
 * border): one bronze-less line of `danger` under the input, announced to a
 * screen reader, and the form scrolls the block into view on a failed submit.
 */
export function FieldError({ message }) {
  if (!message) return null
  return (
    <p role="alert" className="mt-1 font-sans text-[11px] font-medium text-danger">
      {message}
    </p>
  )
}

/** A quiet line under a group of fields (not an error, not a heading). */
export function FieldHint({ children, className = '' }) {
  return <p className={cn(HINT_CLASS, className)}>{children}</p>
}

/**
 * The sheet: ONE white panel for the whole form. Blocks inside are separated
 * by hairlines (`FormBlock` draws its own top border), so the seller reads a
 * document rather than a pile of cards.
 */
export function FormSheet({ children }) {
  return (
    <div className="card-lit overflow-hidden rounded-xl border border-line bg-surface">
      {children}
    </div>
  )
}

/**
 * One numbered block of the sheet — «01 · КАТЕГОРІЯ ТА ТИП».
 *
 * `block` comes from `listingFormOrder.js` (id · num · title · hint · step), so
 * the printed number, the heading, the one-line hint and the scroll anchor are
 * described once for the form, the progress bar and the error map.
 *
 * The DOM id is `listing-block-<id>` and is the ONLY scroll target: the page is
 * laid out by blocks, the 4-step progress by steps, and `scrollTargetForStep`
 * translates between them.
 */
export function FormBlock({ block, done = false, children }) {
  return (
    <section
      id={listingBlockDomId(block.id)}
      aria-labelledby={`listing-block-title-${block.id}`}
      className="scroll-mt-24 border-t border-line px-4 py-4 first:border-t-0 sm:px-5"
    >
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="font-sans text-[11px] font-bold tabular-nums tracking-[0.2em] text-primary">
          {block.num}
        </span>
        <h3
          id={`listing-block-title-${block.id}`}
          className="font-serif text-[13px] font-extrabold uppercase tracking-[0.08em] text-text"
        >
          {block.title}
        </h3>
        {done ? (
          <span className="ml-auto inline-flex items-center gap-1 font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-buy">
            <span aria-hidden="true">✓</span>
            заповнено
          </span>
        ) : null}
      </div>

      {block.hint ? (
        <p className="mt-1 max-w-[58ch] font-sans text-[11.5px] leading-snug text-text-muted">
          {block.hint}
        </p>
      ) : null}

      <div className="mt-3">{children}</div>
    </section>
  )
}
