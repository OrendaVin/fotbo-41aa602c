import { Link } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'

// Shared shell for /login and /register.
// Carries the site's signature motif: a thin gradient rule above a left-aligned
// heading, then the form card on the same surface/border tokens as every other
// card on the site — so the auth screens read as part of the site, not a widget.
export default function AuthShell({ badge, title, subtitle, children, footer }) {
  const { t } = useSiteTexts()

  return (
    <section className="pt-4 sm:pt-5 pb-10 bg-bg">
      <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Signature rule + left-aligned heading */}
        <div className="w-20 h-1 bg-gradient-to-r from-primary to-secondary rounded-full shadow-sm shadow-primary/30" />
        <div className="mt-6">
          {badge && (
            <span className="inline-block bg-primary/15 text-primary text-xs font-bold px-4 py-1.5 rounded-full mb-4 border border-primary/30 uppercase tracking-wider">
              {badge}
            </span>
          )}
          <h1 className="font-serif text-2xl sm:text-4xl md:text-5xl font-bold text-text leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-3 text-text-muted text-base sm:text-lg leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {/* Form card */}
        <div className="mt-8 bg-surface rounded-2xl border border-black/10 shadow-lg shadow-primary/5 p-6 sm:p-8">
          {children}
        </div>

        {footer && <div className="mt-6 text-center text-sm text-text-muted">{footer}</div>}

        <div className="mt-8 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-text-muted hover:text-primary transition-colors duration-200"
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
            {t('auth.backHome', 'На головну')}
          </Link>
        </div>
      </div>
    </section>
  )
}
