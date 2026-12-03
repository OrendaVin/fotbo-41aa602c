import { cn } from '../../lib/cn.js'

// ── The micro-caps label ───────────────────────────────────────────────────
// Every block of the marketplace opens with one: «КАТАЛОГ», «ОБРАНЕ»,
// «ТАРИФИ ТА ПРОСУВАННЯ», «КРОК 1». Eleven pixels, 600 weight, +0.12em of
// tracking, uppercase — a printed ledger heading above a figure, not a
// secondary paragraph.
//
// The colour is chosen by the SURFACE, not by taste, because gold behaves in
// exactly one way:
//
//   tone="paper"  (default) — on warm white or on a white card: BRONZE
//                   (text-primary, 4.8:1). Gold text here would read at 2.4:1.
//   tone="dark"             — on obsidian / graphite: GOLD (text-gold, 8.3:1).
//   tone="paper-muted"      — quiet ink on paper (text-text-muted, 4.9:1).
//   tone="dark-muted"       — quiet pewter on the dark bars (text-pewter, 5.4:1).
//
// `rule` puts the signature short gold tick BEFORE the words — the gold
// underline of the "gold ledger" motif, used when an eyebrow heads a section.
const TONE_CLASS = {
  paper: 'text-primary',
  dark: 'text-gold',
  'paper-muted': 'text-text-muted',
  'dark-muted': 'text-pewter',
}

export default function Eyebrow({
  as: Tag = 'p',
  tone = 'paper',
  rule = false,
  className = '',
  children,
  ...rest
}) {
  return (
    <Tag
      className={cn(
        'flex items-center gap-2 font-sans text-[11px] font-semibold uppercase leading-none tracking-[0.12em]',
        TONE_CLASS[tone] || TONE_CLASS.paper,
        className
      )}
      {...rest}
    >
      {rule ? (
        <span aria-hidden="true" className="h-[2px] w-5 shrink-0 rounded-full bg-gold" />
      ) : null}
      <span className="min-w-0">{children}</span>
    </Tag>
  )
}
