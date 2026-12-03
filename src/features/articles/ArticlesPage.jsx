import { useEffect, useState } from 'react'
import { list } from '../../services/api.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import ArticleCard from './ArticleCard.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'
import Container from '../../components/ui/Container.jsx'
import { PageHead } from '../../components/layout/PageShell.jsx'

// ── «Статті» — a reading list on the same ledger as the rest of the site ────
// Compact head (kicker → title → one lead line → the section filter), then a
// dense 1 / 2 / 3 grid of the same teaser cards the catalog uses. No centred
// poster heading, no `pt-36` band, no emoji empty state, no card stretched to
// the edge of a 2560px monitor: everything sits in the shared 1240px column.
//
// The owner writes the articles in the admin panel («Бокси → Статті» /
// «Палети → Статті»); here the two collections are merged, filtered by section
// from local state and ordered the same way as on the section pages.
export default function ArticlesPage() {
  const { t } = useSiteTexts()
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    let alive = true
    setLoading(true)

    Promise.all([list('boxArticles').catch(() => []), list('palletArticles').catch(() => [])])
      .then(([boxes, pallets]) => {
        if (!alive) return

        const normalize = (data, section) =>
          (Array.isArray(data) ? data : [])
            .filter((a) => a.published !== false)
            .map((a) => ({ ...a, section }))

        const all = [...normalize(boxes, 'boxes'), ...normalize(pallets, 'pallets')].sort(
          (a, b) => {
            const orderDiff = (Number(a.order) || 0) - (Number(b.order) || 0)
            if (orderDiff !== 0) return orderDiff
            return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
          }
        )

        setArticles(all)
        setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [])

  const shown = filter === 'all' ? articles : articles.filter((a) => a.section === filter)

  const filters = [
    { id: 'all', label: t('articles.all') },
    { id: 'boxes', label: t('catalog.boxes') },
    { id: 'pallets', label: t('catalog.pallets') },
  ]

  // The Telegram address is a site text — one place to change it for the owner.
  const telegramUrl = t('site.telegramUrl', 'https://t.me/Box_Pallet')

  return (
    <section className="bg-bg pb-10 pt-4 sm:pt-5">
      <Container>
        <PageHead
          kicker={t('articles.badge')}
          title={t('articles.title')}
          lead={t('articles.subtitle')}
          aside={
            // The section filter sits in the head, where the count of pages
            // usually sits — one row instead of a centred pill strip below it.
            <div className="flex flex-wrap items-center gap-1.5">
              {filters.map((entry) => {
                const active = filter === entry.id
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setFilter(entry.id)}
                    aria-pressed={active}
                    className={`inline-flex h-8 items-center rounded-md border px-2.5 font-sans text-[11px] font-bold transition-colors duration-200 ${
                      active
                        ? 'border-gold/60 bg-dark text-gold'
                        : 'border-line bg-surface text-text-muted hover:border-gold/50 hover:text-text'
                    }`}
                  >
                    {entry.label}
                  </button>
                )
              })}
            </div>
          }
        />

        {/* Місце під шапкою (registry key `content_top`) — між заголовком
            сторінки та першим рядом статей. Порожньо — нічого не малюється. */}
        <AdSlotMount slotKey="content_top" variant="inline" className="mt-3.5" />

        {loading ? (
          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="aspect-[16/10] animate-pulse bg-black/5" />
                <div className="space-y-2 p-3">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-black/5" />
                  <div className="h-3 w-full animate-pulse rounded bg-black/5" />
                </div>
              </div>
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="mt-3.5 rounded-xl border border-dashed border-line bg-surface px-4 py-9 text-center">
            <h2 className="font-serif text-base font-extrabold text-text sm:text-lg">
              {t('article.empty')}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md font-sans text-[12.5px] leading-snug text-text-muted">
              {t('articles.emptyText')}
            </p>
          </div>
        ) : (
          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
            {shown.map((article) => (
              <ArticleCard
                key={`${article.section}-${article.id}`}
                article={article}
                section={article.section}
              />
            ))}
          </div>
        )}

        {/* One compact strip instead of a gradient block the width of the page */}
        <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="font-serif text-base font-extrabold leading-tight text-text sm:text-lg">
              {t('catalog.ctaTitle')}
            </h2>
            <p className="mt-1 max-w-xl font-sans text-[12px] leading-snug text-text-muted">
              {t('catalog.ctaText')}
            </p>
          </div>
          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg bg-primary px-3.5 py-2.5 font-sans text-[12px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98] sm:self-auto"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
            </svg>
            {t('catalog.ctaTelegram')}
          </a>
        </div>

        {/* Місце наприкінці сторінки (registry key `content_bottom`). */}
        <AdSlotMount slotKey="content_bottom" variant="inline" className="mt-6" />
      </Container>
    </section>
  )
}
