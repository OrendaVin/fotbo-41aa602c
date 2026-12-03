import { cn } from '../../lib/cn.js'

// ── A wide table that cannot push the page sideways ───────────────────────
// The owner's panel prints eight-column tables (orders, users, receipts). On a
// 360px phone those columns physically do not fit, and a table wider than its
// card is the classic way a marketplace ends up with a page that drags left and
// right and leaves an empty strip on the right.
//
// This component is the ONE frame for such a table:
//
//   · the table scrolls INSIDE its card (`.table-scroll` — overscroll contained,
//     momentum scrolling on touch), so the page itself never moves sideways;
//   · the first column stays pinned (`.table-pin`) while the rest slides under
//     it, so a row never loses the name it belongs to;
//   · the card keeps the panel's own surface, hairline border and radius, so a
//     table looks like every other block of the panel instead of a bare grid;
//   · the region is focusable and labelled, so a keyboard user can scroll it
//     with the arrow keys and a screen reader announces what it is.
//
// The table keeps ONE width on a phone (`minWidth`, 36rem by default) and grows
// to fill the card on a desk — a table that squeezed itself to 360px would just
// wrap every price into two lines.
const MIN_WIDTH_CLASS = {
  none: '',
  sm: 'min-w-[26rem]',
  md: 'min-w-[36rem]',
  lg: 'min-w-[48rem]',
  xl: 'min-w-[60rem]',
}

// The radius is a prop, not something a caller adds through `className`: two
// rounding classes in one element are resolved by the stylesheet order, not by
// the component, so the screen would silently get whichever Tailwind emitted
// last. `panel` is the 16px card of the owner's panel, `page` the 12px panel of
// a public page (see the radius rule in src/design-system.md).
const RADIUS_CLASS = {
  panel: 'rounded-2xl',
  page: 'rounded-xl',
}

export default function ScrollTable({
  label,
  minWidth = 'md',
  pinFirst = true,
  radius = 'panel',
  className = '',
  tableClassName = '',
  children,
}) {
  return (
    <div
      className={cn(
        'overflow-hidden border border-line bg-surface',
        RADIUS_CLASS[radius] || RADIUS_CLASS.panel,
        className
      )}
    >
      <div className="table-scroll" role="region" aria-label={label} tabIndex={0}>
        <table
          className={cn(
            'w-full border-collapse text-left text-[12.5px] text-text',
            MIN_WIDTH_CLASS[minWidth] ?? MIN_WIDTH_CLASS.md,
            pinFirst && 'table-pin',
            tableClassName
          )}
        >
          {children}
        </table>
      </div>
    </div>
  )
}

// The two cells that carry the table's rhythm. They are exported so a panel
// table cannot drift: 12px uppercase heads on the paper, 8/10px padding on the
// rows, prices and dates in tabular figures.
export function Th({ align = 'left', className = '', children, ...rest }) {
  return (
    <th
      scope="col"
      className={cn(
        'whitespace-nowrap border-b border-line bg-bg px-3 py-2 font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-text-muted',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className
      )}
      {...rest}
    >
      {children}
    </th>
  )
}

export function Td({ align = 'left', numeric = false, className = '', children, ...rest }) {
  return (
    <td
      className={cn(
        'border-b border-line/70 px-3 py-2.5 align-middle',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        numeric && 'tabular-nums',
        className
      )}
      {...rest}
    >
      {children}
    </td>
  )
}
