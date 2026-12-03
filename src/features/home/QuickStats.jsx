import { useSiteTexts } from '../../store/siteTexts.jsx'
import Container from '../../components/ui/Container.jsx'
import Reveal from './Reveal.jsx'

// ── Three promises in one ruled strip ──────────────────────────────────────
// Sits right under the goods as a breath between the dense grid and the steps:
// the marketplace is «5 в 1», its publication is simple, and the conversation
// with a seller happens in one place.
//
// It is a ledger row, not three cards: hairline dividers, one bronze figure,
// one micro-caps caption. On a phone only the figures stay (the full sentence
// is desktop-only), so the strip costs ~44px instead of a full screen.
const STATS = [
  {
    valueKey: 'home.stats.value1',
    value: '5 в 1',
    labelKey: 'home.stats.label1',
    label: 'Купівля, продаж, оренда, обмін і безкоштовні речі',
  },
  {
    valueKey: 'home.stats.value2',
    value: 'Просто',
    labelKey: 'home.stats.label2',
    label: 'Зрозуміле розміщення оголошень',
  },
  {
    valueKey: 'home.stats.value3',
    value: 'Зручно',
    labelKey: 'home.stats.label3',
    label: 'Спілкування з продавцями в одному місці',
  },
]

export default function QuickStats() {
  const { t } = useSiteTexts()

  return (
    <section className="bg-bg pb-8 sm:pb-10">
      <Container>
        <Reveal className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line">
          {STATS.map((stat) => (
            <div
              key={stat.valueKey}
              className="flex min-w-0 flex-col items-center justify-center bg-surface px-2 py-2.5 text-center sm:items-start sm:px-4 sm:text-left"
            >
              <strong className="block truncate font-display text-[11.5px] font-extrabold uppercase tracking-[-0.01em] text-price sm:text-[13px]">
                {t(stat.valueKey, stat.value)}
              </strong>
              <span className="mt-1 hidden font-sans text-[11px] leading-snug text-text-muted sm:block">
                {t(stat.labelKey, stat.label)}
              </span>
            </div>
          ))}
        </Reveal>
      </Container>
    </section>
  )
}
