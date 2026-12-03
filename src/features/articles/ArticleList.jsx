import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { list } from '../../services/api.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import ArticleCard from './ArticleCard.jsx'

// Published articles of one catalog section.
// `section` is 'boxes' | 'pallets' → reads the boxArticles / palletArticles
// collection the owner fills in the admin panel.
export default function ArticleList({ section }) {
  const { t } = useSiteTexts()
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(true)

  const collection = section === 'pallets' ? 'palletArticles' : 'boxArticles'

  useEffect(() => {
    let alive = true
    setLoading(true)
    list(collection)
      .then((data) => {
        if (!alive) return
        const published = (Array.isArray(data) ? data : [])
          .filter((a) => a.published !== false)
          .sort((a, b) => {
            const orderDiff = (Number(a.order) || 0) - (Number(b.order) || 0)
            if (orderDiff !== 0) return orderDiff
            return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
          })
        setArticles(published)
        setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [collection])

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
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
    )
  }

  // Nothing published yet — keep the section page clean instead of an empty block.
  if (articles.length === 0) return null

  return (
    <div>
      {/* Section header: one ruled line, no icon tile and no display heading —
          a reading list on the site is a footnote of the catalog, not a
          second front page. */}
      <div className="mb-2.5 flex flex-wrap items-end justify-between gap-2 border-b border-line pb-1.5">
        <h2 className="font-display text-[12px] font-extrabold uppercase tracking-[-0.01em] text-text sm:text-[13px]">
          {t('article.sectionTitle')}
        </h2>
        <div className="flex items-center gap-2.5">
          <span className="font-sans text-[10.5px] font-semibold tabular-nums text-text-muted">
            {articles.length}{' '}
            {articles.length === 1
              ? t('article.countOne', 'стаття')
              : articles.length < 5
                ? t('article.countFew', 'статті')
                : t('article.countMany', 'статей')}
          </span>
          <Link
            to="/articles"
            className="group inline-flex items-center gap-1 font-sans text-[10.5px] font-bold uppercase tracking-[0.08em] text-primary transition-colors duration-200 hover:text-text"
          >
            {t('articles.all')}
            <span
              aria-hidden
              className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5"
            >
              →
            </span>
          </Link>
        </div>
      </div>

      <p className="mb-3 max-w-xl font-sans text-[11.5px] leading-snug text-text-muted">
        {t('article.sectionSubtitle')}
      </p>

      {/* Grid */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
        {articles.map((article) => (
          <ArticleCard key={article.id} article={article} section={section} />
        ))}
      </div>
    </div>
  )
}
