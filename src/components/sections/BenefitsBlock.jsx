import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { postListingPath } from '../../lib/listingEntry.js'
import { BENEFITS } from '../../features/benefits/benefitsData.js'

// ── «Переваги MARKET» — щільна смуга з семи можливостей ────────────────────
// Передостанній блок головної (і останній на сторінці каталогу): короткий
// перелік того, що платформа вміє насправді. Кожна картка — маленька іконка,
// назва в один-два рядки й одне коротке пояснення. Жодних великих панелей:
// сім карток мусять уміститися в екран, а не зайняти його.
//
// ЧОМУ САМЕ ЦІ СІМ. Список у src/features/benefits/benefitsData.js повторює
// реальні можливості сайту (розділи каталогу, типи оголошень, фото й відео,
// чат, просування, кабінет), тому тут немає обіцянки, яку не можна натиснути.
//
// РУХ. Картки піднімаються одна за одною, коли смуга вперше потрапляє в
// екран (`IntersectionObserver`, класи .benefit-card у src/index.css). Якщо
// браузер не вміє спостерігати або відвідувач просив зменшити рух — картки
// просто видно одразу. Прихованого вмісту не буває.
//
// ДВІ ДІЇ ВНИЗУ — справжні двері: каталог оголошень і форма подачі (та сама,
// що в шапці; `postListingPath` добирає її під стан відвідувача).

const ICONS = {
  grid: (
    <>
      <path d="M4 4h6v6H4z" />
      <path d="M14 4h6v6h-6z" />
      <path d="M4 14h6v6H4z" />
      <path d="M14 14h6v6h-6z" />
    </>
  ),
  swap: (
    <>
      <path d="M4 8h14l-3.4-3.4" />
      <path d="M20 16H6l3.4 3.4" />
    </>
  ),
  tag: (
    <>
      <path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
      <path d="M7.6 7.6h.01" />
    </>
  ),
  chat: (
    <>
      <path d="M21 12a8 8 0 0 1-8 8H8l-4 3v-5.5A8 8 0 0 1 13 4a8 8 0 0 1 8 8z" />
      <path d="M9 11h6" />
      <path d="M9 14.5h4" />
    </>
  ),
  camera: (
    <>
      <path d="M3 8h4l1.6-2.4h6.8L17 8h4v12H3z" />
      <circle cx="12" cy="13.4" r="3.4" />
    </>
  ),
  rocket: (
    <>
      <path d="M13.5 4.5c3.4-1.4 6-1 6-1s.4 2.6-1 6c-1.2 3-3.6 5.4-6.2 6.8L8.7 13c1.4-2.6 3.8-5 5-8.5z" />
      <path d="M8.7 13l-3.2.8.9 4.6 4.6.9.8-3.2" />
      <path d="M6.5 17.5l-2 2" />
    </>
  ),
  user: (
    <>
      <path d="M20 21v-1.6a4.4 4.4 0 0 0-4.4-4.4H8.4A4.4 4.4 0 0 0 4 19.4V21" />
      <circle cx="12" cy="7.4" r="3.8" />
    </>
  ),
}

function BenefitIcon({ name }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {ICONS[name] || ICONS.grid}
    </svg>
  )
}

export default function BenefitsBlock({ className = '', limit = 0, title = '' }) {
  const { t } = useSiteTexts()
  const { user, seller } = useAuth()
  const sectionRef = useRef(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const node = sectionRef.current
    if (!node) return

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduced || typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setShown(true)
            observer.disconnect()
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -60px 0px' }
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const wanted = Number(limit) > 0 ? Number(limit) : BENEFITS.length
  const items = BENEFITS.slice(0, wanted)

  return (
    <section
      ref={sectionRef}
      aria-labelledby="benefits-title"
      className={`border-t border-line bg-bg pb-7 pt-9 sm:pb-8 sm:pt-10 ${className}`}
    >
      <div className="page-col">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-sans text-[11px] font-semibold uppercase leading-none tracking-[0.12em] text-primary">
              <span aria-hidden="true" className="h-[2px] w-5 shrink-0 rounded-full bg-gold" />
              {t('benefits.platform.badge', 'Переваги MARKET')}
            </p>
            <h2
              id="benefits-title"
              className="mt-1 font-display text-[1rem] font-extrabold uppercase leading-tight tracking-[-0.015em] text-text sm:text-[1.12rem] lg:text-[1.25rem]"
            >
              {title || t('benefits.platform.title', 'Усе для угоди — в одному місці')}
            </h2>
            <p className="mt-1 max-w-xl font-sans text-[11.5px] leading-snug text-text-muted sm:text-[12px]">
              {t(
                'benefits.platform.subtitle',
                'Сім можливостей, які вже працюють на сайті: від розділів каталогу й типів оголошень до чату, просування та власного кабінету.'
              )}
            </p>
          </div>
        </div>

        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((benefit) => (
            <li
              key={benefit.id}
              className={`benefit-card group flex h-full items-start gap-2.5 rounded-xl border border-line bg-surface p-2.5 transition-colors duration-300 hover:border-primary/35 hover:shadow-sm sm:p-3 ${
                shown ? 'is-visible' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className="benefit-tile relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-gradient-to-br from-primary to-accent text-white shadow-sm shadow-primary/20"
              >
                <span className="benefit-tile-sheen" aria-hidden="true" />
                <span className="relative z-10">
                  <BenefitIcon name={benefit.icon} />
                </span>
              </span>

              <span className="min-w-0">
                <h3 className="font-sans text-[12.5px] font-bold leading-snug text-text">
                  {t(benefit.titleKey, benefit.title)}
                </h3>
                <p className="mt-0.5 font-sans text-[11.5px] leading-snug text-text-muted">
                  {t(benefit.textKey, benefit.text)}
                </p>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link
            to="/catalog"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 font-sans text-[12px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
          >
            {t('benefits.platform.ctaCatalog', 'Перейти до каталогу')}
            <span aria-hidden="true">→</span>
          </Link>
          <Link
            to={postListingPath({ user, seller })}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-1.5 font-sans text-[12px] font-semibold text-text transition-all duration-200 hover:border-primary/45 hover:text-primary active:scale-[0.98]"
          >
            {t('benefits.platform.ctaPost', 'Подати оголошення')}
          </Link>
          <Link
            to="/tariffs"
            className="inline-flex min-h-9 items-center gap-1.5 px-1 py-1.5 font-sans text-[12px] font-semibold text-text-muted transition-colors duration-200 hover:text-primary"
          >
            {t('benefits.platform.ctaTariffs', 'Тарифи та просування')}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  )
}
