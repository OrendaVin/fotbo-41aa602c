import Reveal from './Reveal.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'

// The heading every home-page section shares: a micro-caps kicker with the gold
// tick of the ledger motif, the section name in Unbounded (uppercase, tight),
// one quiet line under it and an optional action on the right.
//
// One component, so the rhythm of the page can never drift apart: the kicker is
// 11px, the name is 17–24px (never a poster), the lead is one short line, and
// the whole head costs ~70px instead of ~130px — the goods start that much
// sooner.
//
// `tone="dark"` is for the obsidian strips (how-it-works): the kicker turns
// gold and the name turns white, exactly as the design system requires — gold
// text lives on dark surfaces only.
export default function SectionHead({
  kicker,
  title,
  subtitle,
  action,
  tone = 'paper',
  titleAs: Title = 'h2',
  className = '',
}) {
  const dark = tone === 'dark'

  return (
    <Reveal
      className={`flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5 ${className}`}
    >
      <div className="min-w-0">
        {kicker && (
          <Eyebrow tone={dark ? 'dark' : 'paper'} rule>
            {kicker}
          </Eyebrow>
        )}

        <Title
          className={`${kicker ? 'mt-1 ' : ''}font-display text-[1rem] font-extrabold uppercase leading-tight tracking-[-0.015em] sm:text-[1.12rem] lg:text-[1.25rem] ${
            dark ? 'text-white' : 'text-text'
          }`}
        >
          {title}
        </Title>

        {subtitle && (
          <p
            className={`mt-1 max-w-lg font-sans text-[11.5px] leading-snug sm:text-[12px] ${
              dark ? 'text-pewter' : 'text-text-muted'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>

      {action}
    </Reveal>
  )
}
