import { useSiteTexts } from '../../store/siteTexts.jsx'
import { TierMark } from '../../components/ui/PromotedBadge.jsx'

// ── The paid head of the catalog, named above the first row ─────────────────
//
// The grid is ordered ТОП-first (`orderCatalogRows()` in useCatalogFilters), and
// a rule a visitor cannot see is a rule they will read as a bug — a listing that
// jumps above cheaper ones looks broken until the mark explains it. So the count
// of RUNNING ТОП windows is stated once, in one compact line, above the goods.
//
// Two things it says, and neither is decoration:
//   · how many listings hold a paid ТОП right now — read against the clock by
//     the caller (`isTopListing`), so an ended window stops being counted and
//     the line disappears with the last one;
//   · that VIP is NOT a lift here — it buys the home page's block. Without that
//     sentence a seller would wonder why a VIP card stands in the middle.
//
// The chip is not drawn here: it is `<TierMark tier="top" />`, the very mark the
// cards wear, so the legend and the badge on a photograph can never drift apart.
// `count <= 0` draws nothing: no «0 оголошень» strip on a shop without ТОП.
export default function TopLegend({ count = 0, className = '' }) {
  const { t } = useSiteTexts()
  const total = Math.max(0, Math.round(Number(count) || 0))
  if (total <= 0) return null

  return (
    <div
      className={`mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b border-line pb-2.5 ${className}`}
    >
      <TierMark tier="top" />

      <p className="min-w-0 font-sans text-[11px] leading-snug text-text-muted">
        {t(
          'catalog.topLegend',
          'ТОП: {count} — оплачене підняття, ці оголошення стоять першими у видачі.'
        ).replace('{count}', String(total))}{' '}
        <span className="hidden sm:inline">
          {t(
            'catalog.topLegend.vip',
            'VIP-розміщення показується в блоці на головній і не піднімає оголошення в каталозі.'
          )}
        </span>
      </p>
    </div>
  )
}
