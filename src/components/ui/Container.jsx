import { cn } from '../../lib/cn.js'

// ── The column of the whole site, as a component ───────────────────────────
// Market is a document, not a banner: nothing is ever drawn edge to edge. This
// is the ONE place that decides how wide "a page" is, so the header, the
// footer, the advertising strip and every section line up on exactly the same
// two edges — and a card, a table or a form physically cannot stretch across a
// 2560px monitor.
//
// Widths come from the tokens in src/index.css, never from a number typed in a
// component:
//
//   width="page"    → 1240px  every public page (home, catalog, tariffs, cabinet)
//   width="narrow"  →  720px  invoice, checkout, sign-in — one reading line
//   width="wide"    → 1400px  the owner's panel tables only
//
// If a screen ever needs another width, the token set is what changes — not a
// `max-w-[…]` buried in a page.
const WIDTH_CLASS = {
  page: 'max-w-page',
  narrow: 'max-w-narrow',
  wide: 'max-w-wide',
}

const VARIANT_CLASS = {
  page: '',
  narrow: 'page-col--narrow',
  wide: 'page-col--wide',
}

/**
 * <Container as="section" width="narrow">…</Container>
 *
 * Renders `.page-col` — the capped, centred column with its 16 / 24 / 32px
 * gutters — so a section that already has its own background, border or
 * decorative layers only has to supply its content.
 */
export default function Container({
  as: Tag = 'div',
  width = 'page',
  className = '',
  children,
  ...rest
}) {
  return (
    <Tag
      className={cn(
        'page-col',
        VARIANT_CLASS[width] || VARIANT_CLASS.page,
        WIDTH_CLASS[width] || WIDTH_CLASS.page,
        className
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
