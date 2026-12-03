import { Link } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'

// The catch-all screen of the public site.
//
// Without it every unknown address (/box/… a typo, an old link, a listing that
// was deleted) rendered the header and the footer around an EMPTY <main> — a
// blank page with no way back. This page is the way back: a short explanation
// and the three places a visitor actually wants.

const LINKS = [
  { to: '/catalog', label: 'Каталог оголошень' },
  { to: '/sellers', label: 'Магазини продавців' },
  { to: '/faq', label: 'Часті питання' },
]

export default function NotFoundPage() {
  const { t } = useSiteTexts()

  return (
    <section className="bg-bg pt-4 sm:pt-5 pb-10">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="card-lit rounded-2xl border border-line bg-surface p-8 text-center shadow-lg shadow-primary/10 sm:p-12">
          <span className="inline-block rounded-full border border-primary/30 bg-primary/15 px-4 py-1.5 font-sans text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
            404
          </span>

          <h1 className="mt-5 font-serif text-2xl font-extrabold leading-tight text-text sm:text-4xl">
            {t('page.notFoundTitle', 'Сторінку не знайдено')}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-text-muted">
            {t(
              'page.notFoundText',
              'Можливо, її перейменували або видалили'
            )}
          </p>

          <Link
            to="/"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-buy px-7 py-3 font-sans text-sm font-bold text-white shadow-lg shadow-buy/25 transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]"
          >
            {t('page.backHome', 'На головну')}
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </Link>

          <div className="mt-8 border-t border-line pt-6">
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">
              {t('page.otherTitle', 'Інші сторінки')}
            </p>
            <ul className="mt-4 flex flex-wrap justify-center gap-2">
              {LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex rounded-full border border-line bg-bg px-4 py-2 font-sans text-sm font-semibold text-text-muted transition-colors duration-200 hover:border-primary/40 hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
