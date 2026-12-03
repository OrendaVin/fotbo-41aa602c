import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'

// The first screen: a compact, business-like banner WITHOUT a photo, so the
// products start right below it. Three text slides rotate (headline, subtitle,
// CTA) — every string is editable in the admin panel ("Тексти сайту",
// keys hero.slide1..3.*), so nothing here is hardcoded copy.
const slides = [
  { id: 1, link: '/catalog' },
  { id: 2, link: '/catalog?category=boxes' },
  { id: 3, link: '/catalog?category=pallets' },
]

const stats = [
  { valueKey: 'hero.stat1.value', labelKey: 'hero.stat1.label', value: '4', label: 'країни-постачальники' },
  { valueKey: 'hero.stat2.value', labelKey: 'hero.stat2.label', value: '80–120', label: 'одиниць у палеті' },
  { valueKey: 'hero.stat3.value', labelKey: 'hero.stat3.label', value: '14 днів', label: 'на обмін і повернення' },
]

export default function HeroSlider() {
  const { t } = useSiteTexts()
  const [current, setCurrent] = useState(0)

  const goTo = useCallback((index) => setCurrent(index), [])

  // Auto-rotate the headline — slow and calm, no zooming or flashing.
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length)
    }, 7000)
    return () => clearInterval(timer)
  }, [])

  const slide = slides[current]
  const tgLink = t('site.telegramUrl', 'https://t.me/Box_Pallet')

  return (
    <section className="relative overflow-hidden border-b border-black/5 bg-surface/30 pt-4 sm:pt-5 pb-10">
      {/* Fine engineering grid — quiet texture instead of a photo */}
      <div aria-hidden className="bg-grid pointer-events-none absolute inset-0 opacity-60" />

      {/* Light layer — the first screen is lit from above: a bright wash across
          the top edge, a warm brass pool on the left, a cool steel pool on the
          right, and a slow band of light that crosses the whole banner. */}
      <div aria-hidden className="hero-light pointer-events-none absolute inset-0" />
      <div
        aria-hidden
        className="light-bloom light-bloom--warm animate-light-drift pointer-events-none -left-24 -top-32 h-72 w-[30rem]"
      />
      <div
        aria-hidden
        className="light-bloom light-bloom--cool animate-light-drift pointer-events-none -right-20 -top-24 h-64 w-[26rem]"
        style={{ animationDelay: '-6s' }}
      />
      <div aria-hidden className="light-sweep" />

      <div className="page-col relative">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr] lg:items-end">
          {/* Headline block */}
          <div>
            <span className="inline-flex items-center gap-2 border border-primary/30 bg-primary/10 px-3 py-1 rounded-md text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              {t('hero.badge', 'Market')}
            </span>

            <h1 className="mt-5 font-serif text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-text leading-[1.1] tracking-tight min-h-[2.2em] sm:min-h-[2.2em]">
              {t(`hero.slide${slide.id}.title`)}
            </h1>

            <p className="mt-4 max-w-2xl text-base sm:text-lg text-text-muted leading-relaxed">
              {t(`hero.slide${slide.id}.subtitle`)}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to={slide.link}
                className="inline-flex items-center gap-2 bg-primary text-white font-sans text-sm sm:text-base font-semibold px-6 py-3 rounded-lg hover:brightness-110 active:scale-[.98] transition-all duration-200"
              >
                {t(`hero.slide${slide.id}.cta`)}
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </Link>

              <a
                href={tgLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-black/15 bg-black/[0.03] text-text font-sans text-sm sm:text-base font-medium px-6 py-3 rounded-lg hover:border-primary/50 hover:text-primary active:scale-[.98] transition-all duration-200"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
                {t('hero.telegram', 'Написати в Telegram')}
              </a>
            </div>

            {/* Slide switcher — thin lines, no arrows */}
            <div className="mt-7 flex items-center gap-2">
              {slides.map((item, index) => (
                <button
                  key={item.id}
                  onClick={() => goTo(index)}
                  aria-label={`${t('hero.slideLabel', 'Слайд')} ${index + 1}`}
                  className={`h-1 rounded-full transition-all duration-300 ${
                    index === current
                      ? 'w-10 bg-primary'
                      : 'w-5 bg-black/15 hover:bg-black/30'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Key figures — the "business card" of the company */}
          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-black/10 bg-black/[0.04] lg:grid-cols-1">
            {stats.map((stat) => (
              <div
                key={stat.valueKey}
                className="bg-surface/70 px-4 py-4 lg:flex lg:items-baseline lg:justify-between lg:gap-4"
              >
                <dt className="order-2 text-[11px] sm:text-xs uppercase tracking-wider text-text-muted lg:order-1 lg:text-right">
                  {t(stat.labelKey, stat.label)}
                </dt>
                <dd className="order-1 font-serif text-xl sm:text-2xl font-bold text-primary lg:order-2">
                  {t(stat.valueKey, stat.value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
