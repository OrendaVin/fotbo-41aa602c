import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { list } from '../../services/api.js'
import { normalizeImage } from '../../lib/media.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'

// Full article page. The section travels in the query string
// (/articles/2?section=pallets) so we know which collection to read; if it is
// missing we look in both.
export default function ArticlePage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const { t } = useSiteTexts()

  const sectionParam = searchParams.get('section')
  const section = sectionParam === 'pallets' ? 'pallets' : 'boxes'

  const [article, setArticle] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)

    const collections =
      sectionParam === 'pallets' || sectionParam === 'boxes'
        ? [sectionParam === 'pallets' ? 'palletArticles' : 'boxArticles']
        : ['boxArticles', 'palletArticles']

    Promise.all(collections.map((c) => list(c).catch(() => [])))
      .then((results) => {
        if (!alive) return
        const all = results.flat().filter(Boolean)
        const found = all.find((a) => String(a.id) === String(id)) || null
        setArticle(found)
        setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [id, sectionParam])

  const sectionLabel = section === 'pallets' ? t('catalog.palletsTitle') : t('catalog.boxesTitle')
  const sectionHref = `/catalog?category=${section}`

  if (loading) {
    return (
      <section className="pt-4 sm:pt-5 pb-10 bg-bg">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 animate-pulse">
          <div className="h-4 bg-black/5 rounded w-1/3" />
          <div className="h-10 bg-black/5 rounded w-4/5" />
          <div className="h-5 bg-black/5 rounded w-2/3" />
          <div className="aspect-[16/9] bg-black/5 rounded-2xl mt-8" />
          <div className="h-4 bg-black/5 rounded w-full" />
          <div className="h-4 bg-black/5 rounded w-full" />
          <div className="h-4 bg-black/5 rounded w-4/5" />
        </div>
      </section>
    )
  }

  if (!article) {
    return (
      <section className="pt-4 sm:pt-5 pb-10 bg-bg">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="text-6xl mb-4">📝</div>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-text">
            {t('article.notFoundTitle')}
          </h1>
          <p className="mt-3 text-text-muted">{t('article.notFoundText')}</p>
          <Link
            to={sectionHref}
            className="mt-8 inline-flex items-center gap-2 bg-primary text-white font-sans font-semibold px-7 py-3 rounded-xl hover:brightness-110 active:scale-95 transition-all duration-200 shadow-lg shadow-primary/30"
          >
            {t('article.backToSection')}
          </Link>
        </div>
      </section>
    )
  }

  const cover = normalizeImage((article.media || [])[0])
  const paragraphs = String(article.body || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)

  const date = article.createdAt
    ? new Date(article.createdAt).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''

  const tgLink = `${t('site.telegramUrl', 'https://t.me/Box_Pallet')}?text=${encodeURIComponent(
    t(
      'article.telegramMessage',
      'Привіт! Прочитав статтю «{title}» — хочу дізнатися більше.'
    ).replace('{title}', article.title)
  )}`

  return (
    <section className="pt-4 sm:pt-5 pb-10 bg-bg">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-2 text-sm text-text-muted mb-8">
          <Link to="/" className="hover:text-primary transition-colors">
            {t('breadcrumb.home')}
          </Link>
          <span className="text-text-muted/40">/</span>
          <Link to="/catalog" className="hover:text-primary transition-colors">
            {t('breadcrumb.catalog')}
          </Link>
          <span className="text-text-muted/40">/</span>
          <Link to="/articles" className="hover:text-primary transition-colors">
            {t('nav.articles')}
          </Link>
          <span className="text-text-muted/40">/</span>
          <Link to={sectionHref} className="hover:text-primary transition-colors">
            {sectionLabel}
          </Link>
          <span className="text-text-muted/40">/</span>
          <span className="text-text-muted line-clamp-1">{article.title}</span>
        </nav>

        {/* Header */}
        <header className="relative">
          <div className="absolute -top-10 -left-6 w-40 h-40 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
          <span className="inline-block bg-secondary/15 text-secondary text-xs font-bold px-4 py-1.5 rounded-full mb-4 border border-secondary/30 uppercase tracking-wider">
            {sectionLabel}
          </span>
          <h1 className="font-serif text-2xl sm:text-4xl md:text-5xl font-bold text-text leading-tight">
            {article.title}
          </h1>
          {article.lead && (
            <p className="mt-4 text-text-muted text-lg leading-relaxed">{article.lead}</p>
          )}
          {date && (
            <p className="mt-4 text-sm text-text-muted/80">
              {t('article.publishedOn')} {date}
            </p>
          )}
          <div className="mt-6 w-20 h-1 bg-gradient-to-r from-primary to-secondary rounded-full shadow-sm shadow-primary/30" />
        </header>

        {/* Cover */}
        {cover && (
          <div className="mt-10 rounded-2xl overflow-hidden border border-black/10 bg-surface">
            {cover.type === 'video' ? (
              <video
                src={cover.url}
                controls
                playsInline
                preload="metadata"
                className="w-full aspect-video object-cover bg-white"
              />
            ) : (
              <img
                src={cover.url}
                alt={article.title}
                width={cover.width || 1200}
                height={cover.height || 750}
                style={{ backgroundColor: cover.avgColor || '#1a1a1a' }}
                className="w-full aspect-video object-cover"
              />
            )}
          </div>
        )}

        {/* The place «Інформаційні сторінки — під шапкою» (registry key
            `content_top`). It stands under the article's heading and above its
            text, and it draws NOTHING at all while no banner is paid for this
            page — no frame, no gap, no reserved height. */}
        <AdSlotMount slotKey="content_top" variant="inline" className="mt-10" />

        {/* Body */}
        <div className="mt-10 space-y-5">
          {paragraphs.map((p, i) => (
            <p key={i} className="text-text text-base sm:text-lg leading-relaxed">
              {p}
            </p>
          ))}
        </div>

        {/* Telegram CTA */}
        <div className="mt-12 p-8 bg-gradient-to-r from-primary/5 via-secondary/5 to-accent/5 rounded-2xl border border-primary/10 text-center">
          <h2 className="font-serif text-2xl font-bold text-text">
            {t('catalog.ctaTitle')}
          </h2>
          <p className="mt-2 text-text-muted max-w-lg mx-auto">{t('catalog.ctaText')}</p>
          <a
            href={tgLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-2 bg-primary text-white font-sans font-semibold px-8 py-3.5 rounded-xl hover:brightness-110 active:scale-95 transition-all duration-200 shadow-lg shadow-primary/30"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
            </svg>
            {t('article.telegramCta')}
          </a>
        </div>

        {/* Back link */}
        <div className="mt-10 text-center">
          <Link
            to={sectionHref}
            className="inline-flex items-center gap-2 text-sm font-semibold text-text-muted hover:text-primary transition-colors"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            {t('article.backToSection')}
          </Link>
        </div>

        {/* The closing place of informational pages (registry key
            `content_bottom`) — under the article's own call to action. An empty
            place is not drawn, so the page still ends right after the back link. */}
        <AdSlotMount slotKey="content_bottom" variant="inline" className="mt-10" />
      </div>
    </section>
  )
}
