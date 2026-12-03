import { cn } from '../../lib/cn.js'

// ── The one status pill of Market ──────────────────────────────────────────
// Every screen that reports a state — an order, a payment, a receipt, a
// campaign, a seller's account — used to draw its own pill: same shape, six
// different sets of Tailwind ramps, and a red here that was not the red three
// screens away. This component is now the single answer.
//
// THE TONE IS CHOSEN BY THE MESSAGE, NOT BY TASTE:
//
//   neutral  (default) — no decision needed: «Скасовано», «Без знижки»
//   gold               — the owner's move: «Чекає рішення», «На перевірці»
//   buy                — money arrived, the advert is live: «Оплачено»
//   danger             — something failed or was refused: «Відхилено»
//   warn               — attention, but nothing is broken: «Термін спливає»
//   info               — a neutral fact about the row: «Гість», «Зареєстрований»
//   dark               — the same pill on an obsidian bar (header, hero)
//
// A tone always maps to a token (see src/index.css): gold → primary, buy →
// buy, danger → danger, warn → warn, info → secondary. No screen writes a
// colour here, which is what keeps the panel's statuses one family.
//
// `dot` adds the small leading bullet the payment rows use; `plain` drops the
// uppercase micro-caps for a sentence-sized label (e.g. inside a table cell).
// The three `SIZES` entries are whole recipes, not layers on top of one
// another: `cn()` simply joins strings, so a size and an override would both
// reach the browser and the stylesheet order — not the component — would
// decide. One recipe per state of the pill avoids that entirely.
const TONES = {
  neutral: 'border-line bg-bg text-text-muted',
  gold: 'border-primary/25 bg-primary/10 text-primary',
  buy: 'border-buy/25 bg-buy/10 text-buy',
  danger: 'border-danger/30 bg-danger/10 text-danger',
  warn: 'border-warn/30 bg-warn/10 text-warn',
  info: 'border-secondary/25 bg-secondary/10 text-secondary',
  dark: 'border-white/15 bg-white/10 text-white',
}

// Old names the panel already used in its own `Chip` helpers, kept so a screen
// can be moved over without renaming its vocabulary first.
const ALIASES = {
  muted: 'neutral',
  primary: 'gold',
  green: 'buy',
  red: 'danger',
  amber: 'warn',
  secondary: 'info',
  slate: 'info',
  white: 'dark',
}

const SIZES = {
  xs: 'px-2 py-0.5 font-sans text-[9.5px] font-bold uppercase tracking-[0.08em]',
  sm: 'px-2.5 py-1 font-sans text-[10.5px] font-bold uppercase tracking-[0.07em]',
  text: 'px-2.5 py-1 font-sans text-[11px] font-semibold tracking-normal',
}

export function resolveTone(tone) {
  const key = ALIASES[tone] || tone
  return TONES[key] ? key : 'neutral'
}

export default function StatusChip({
  as: Tag = 'span',
  tone = 'neutral',
  size = 'xs',
  dot = false,
  plain = false,
  className = '',
  children,
  ...rest
}) {
  const key = resolveTone(tone)
  const recipe = plain ? SIZES.text : SIZES[size] || SIZES.xs

  return (
    <Tag
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border align-middle',
        recipe,
        TONES[key],
        className
      )}
      {...rest}
    >
      {dot ? (
        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      ) : null}
      {children}
    </Tag>
  )
}
