import { cn } from '../../lib/cn.js'

// ── The signature rule of Market ───────────────────────────────────────────
// A one-pixel hairline with a short gold segment (2px) at the start of it. It
// is the motif the whole design rests on: the page is fenced by lines instead
// of by empty space, and the gold tick is what tells the eye "a new block
// starts here" without a heading, an icon or a card shadow.
//
// Where it is used:
//   · under a section's eyebrow label (side="start", short accent);
//   · between two blocks of a dense panel (accent={false} — a plain hairline);
//   · at the top edge of a dark strip or the header (tone="dark").
//
// Tones: "paper" draws the warm beige hairline (#E6E1D6), "dark" draws the
// cool graphite one (#26292E) for obsidian and graphite surfaces. The gold
// segment is the same antique gold on both — 8.3:1 on dark, and on paper it is
// a rule, not text, so no contrast floor applies to it.
export default function GoldRule({
  tone = 'paper',
  accent = true,
  side = 'start',
  className = '',
  accentClassName = 'w-8',
}) {
  const hairline = tone === 'dark' ? 'bg-line-dark' : 'bg-line'

  return (
    <div className={cn('flex items-center gap-0', className)} aria-hidden="true">
      {accent && side === 'start' ? (
        <span className={cn('h-[2px] shrink-0 rounded-full bg-gold', accentClassName)} />
      ) : null}

      <span className={cn('h-px flex-1', hairline)} />

      {accent && side === 'end' ? (
        <span className={cn('h-[2px] shrink-0 rounded-full bg-gold', accentClassName)} />
      ) : null}
    </div>
  )
}
