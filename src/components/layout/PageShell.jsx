import { cn } from '../../lib/cn.js'
import Container from '../ui/Container.jsx'

// ── The layout contract, in code ───────────────────────────────────────────
// Every dense screen of the marketplace (price list, invoice, cabinet, panel)
// is built from these three pieces, so the compactness rules of the brief are
// enforced by ONE place instead of being re-typed in every page:
//
//   · a page is never drawn edge to edge — it sits in a capped column;
//   · a page head is one tight block (kicker → title → one lead line → actions)
//     with no display-size heading and no empty band above it;
//   · money and settings screens use the NARROW column, so the amount, the
//     payment purpose and the requisites stay within one reading line.
//
// The width itself is NOT decided here: `PageColumn` delegates to
// `src/components/ui/Container.jsx`, which reads the tokens in src/index.css
// (`--container-page` 1240px, `--container-narrow` 720px,
// `--container-wide` 1400px). One column, one place. Never pass an arbitrary
// `max-w-[…]` to these components: if a screen needs another width, the token
// set is what changes.

/**
 * The page column on its own — for a section that already has its own
 * background, border or decorative layers and only needs the shared width,
 * centring and 16/24/32px gutters.
 *
 *   <section className="border-b border-line bg-bg">
 *     <PageColumn>…</PageColumn>
 *   </section>
 */
export function PageColumn({ as: Tag = 'div', width = 'page', className = '', children }) {
  return (
    <Container as={Tag} width={width} className={className}>
      {children}
    </Container>
  )
}

/**
 * A whole page block: the column plus its own paper background.
 *
 * `width="narrow"` is the invoice / check-out / sign-in sheet; `width="page"`
 * is everything public; `width="wide"` exists for the owner's panel tables.
 *
 * Vertical rhythm is passed in (`className="pt-5 pb-10"`), never baked in: a
 * landing section wants 14/16, a dense invoice wants 5/10, and the token set
 * must not decide that for both.
 */
export default function PageShell({
  as: Tag = 'section',
  width = 'page',
  className = '',
  innerClassName = '',
  children,
  ...rest
}) {
  return (
    <Tag className={cn('bg-bg', className)} {...rest}>
      <PageColumn width={width} className={innerClassName}>
        {children}
      </PageColumn>
    </Tag>
  )
}

/**
 * The compact page head shared by the tariffs page, the invoice, the cabinet
 * and the panel: a small letter-spaced kicker, a heading that stays at
 * 18–28px, ONE line of explanation and an optional action cluster on the
 * right. It carries the gold left rule (`.rule-gold`) that marks the head of a
 * ledger sheet — the signature of the Market design.
 *
 * On a phone the actions wrap under the heading instead of squeezing it.
 */
export function PageHead({
  kicker,
  title,
  lead,
  aside,
  titleAs: Title = 'h1',
  className = '',
  kickerClassName = '',
  titleClassName = '',
  leadClassName = '',
}) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="rule-gold min-w-0 flex-1 basis-full sm:basis-0">
        {kicker ? (
          <p
            className={cn(
              'font-sans text-[9.5px] font-bold uppercase tracking-[0.18em] text-text-muted',
              kickerClassName
            )}
          >
            {kicker}
          </p>
        ) : null}

        {title ? (
          <Title
            className={cn(
              // 20px on a phone, 24px from `sm` — the dense-page h1 of the
              // design system (see src/design-system.md → Typography). Never a
              // display size: a heading is a label on a ledger sheet, not a
              // poster, and every page of the marketplace shares this one scale.
              'mt-0.5 font-serif text-xl font-extrabold leading-tight tracking-tight text-text sm:text-2xl',
              titleClassName
            )}
          >
            {title}
          </Title>
        ) : null}

        {lead ? (
          <p
            className={cn(
              'mt-1 max-w-xl font-sans text-[12px] leading-snug text-text-muted',
              leadClassName
            )}
          >
            {lead}
          </p>
        ) : null}
      </div>

      {aside ? <div className="flex shrink-0 flex-wrap items-center gap-1.5">{aside}</div> : null}
    </div>
  )
}
