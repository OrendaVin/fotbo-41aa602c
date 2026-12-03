import { Link } from 'react-router-dom'
import { normalizeImage } from '../../lib/media.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'

// ── One article teaser ─────────────────────────────────────────────────────
// The same shell as a listing card: a white sheet on the warm paper, one
// hairline instead of a heavy drop shadow, a gold hover, and the action pushed
// to the bottom so a row of teasers keeps one height. The price row of the
// listing card is replaced by the date and «Читати далі».
//
// `section` is 'boxes' | 'pallets' and travels in the query string so the
// article page knows which collection to read.
export default function ArticleCard({ article, section }) {
  const { t } = useSiteTexts()
  const cover = normalizeImage((article.media || [])[0])

  const date = article.createdAt
    ? new Date(article.createdAt).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''

  return (
    <Link
      to={`/articles/${article.id}?section=${section}`}
      className="group card-lit relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-all duration-200 hover:border-gold/40"
    >
      {/* Cover */}
      <div className="aspect-[16/10] overflow-hidden bg-bg">
        {cover?.type === 'video' ? (
          <video
            src={cover.url}
            muted
            playsInline
            preload="metadata"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : cover ? (
          <img
            src={cover.url}
            alt={article.title}
            width={cover.width || 800}
            height={cover.height || 500}
            loading="lazy"
            style={{ backgroundColor: cover.avgColor || '#EFEDE8' }}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          /* No photo — a quiet printed monogram instead of an emoji tile. */
          <span className="grid h-full w-full place-items-center border-b border-line bg-bg">
            <span className="font-display text-lg font-extrabold uppercase tracking-[0.1em] text-line">
              Market
            </span>
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        <h3 className="line-clamp-2 font-serif text-[13.5px] font-bold leading-snug text-text transition-colors duration-200 group-hover:text-primary sm:text-sm">
          {article.title}
        </h3>

        {article.lead && (
          <p className="mt-1 line-clamp-2 font-sans text-[11.5px] leading-snug text-text-muted">
            {article.lead}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/60 pt-2">
          <span className="font-sans text-[10px] tabular-nums text-text-muted/80">{date}</span>
          <span className="inline-flex items-center gap-1 font-sans text-[10.5px] font-bold uppercase tracking-[0.06em] text-primary transition-colors duration-200 group-hover:text-text">
            {t('article.readMore')}
            <span
              aria-hidden
              className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5"
            >
              →
            </span>
          </span>
        </div>
      </div>
    </Link>
  )
}
