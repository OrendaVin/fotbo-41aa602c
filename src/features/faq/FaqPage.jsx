import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { list } from '../../services/api.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { FAQ_CATEGORIES } from './faqCategories.js'
import FaqItem from './FaqItem.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'

// «Часті питання» — every question a buyer asks before ordering: how to order,
// delivery, payment, what is inside a box, returns and support.
//
// Questions live in the `faq` collection of db.json and are edited by the owner
// in the admin panel («Часті питання»), so nothing here is hardcoded. The page
// filters them live by topic and by a search query.
export default function FaqPage() {
  const { t } = useSiteTexts()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [openId, setOpenId] = useState(null)

  useEffect(() => {
    let alive = true
    setLoading(true)

    list('faq')
      .then((data) => {
        if (!alive) return
        const published = (Array.isArray(data) ? data : [])
          .filter((item) => item && item.published !== false)
          .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
        setItems(published)
        setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [])

  // Live search over the question and the answer text.
  const searched = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        String(item.question || '').toLowerCase().includes(q) ||
        String(item.answer || '').toLowerCase().includes(q)
    )
  }, [items, query])

  const filtered = useMemo(
    () => (category === 'all' ? searched : searched.filter((item) => item.category === category)),
    [searched, category]
  )

  // Questions grouped by topic — the page shows a heading per group.
  const groups = useMemo(
    () =>
      FAQ_CATEGORIES.map((topic) => ({
        ...topic,
        items: filtered.filter((item) => item.category === topic.id),
      })).filter((group) => group.items.length > 0),
    [filtered]
  )

  const counts = useMemo(() => {
    const map = {}
    searched.forEach((item) => {
      map[item.category] = (map[item.category] || 0) + 1
    })
    return map
  }, [searched])

  const pickCategory = (id) => {
    setCategory(id)
    setOpenId(null)
  }

  // One place for the Telegram address: the site text the owner edits.
  const telegramUrl = t('site.telegramUrl', 'https://t.me/Box_Pallet')

  const resetFilters = () => {
    setQuery('')
    setCategory('all')
    setOpenId(null)
  }

  return (
    <section className="pt-4 sm:pt-5 pb-10 bg-bg">
      <div className="page-col">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-text-muted mb-8">
          <Link to="/" className="hover:text-primary transition-colors">
            {t('breadcrumb.home')}
          </Link>
          <span className="text-text-muted/40">/</span>
          <span className="text-text-muted">{t('faq.title', 'Часті питання')}</span>
        </nav>

        {/* Page intro */}
        <header className="relative max-w-3xl">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -left-8 h-44 w-44 rounded-full bg-primary/10 blur-3xl"
          />
          <span className="relative inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-primary">
            {t('faq.badge', 'Довідка')}
          </span>
          <h1 className="relative mt-4 font-serif text-4xl sm:text-5xl font-extrabold leading-[1.05] text-text">
            {t('faq.title', 'Часті питання')}
          </h1>
          <p className="relative mt-4 text-lg leading-relaxed text-text-muted">
            {t(
              'faq.subtitle',
              'Зібрали все, що покупці питають перед замовленням: як купити, скільки йде доставка, як оплатити та що робити, якщо щось не так. Якщо відповіді немає — напишіть нам у Telegram.'
            )}
          </p>
        </header>

        {/* The place «Інформаційні сторінки — під шапкою» (registry key
            `content_top`): under the page's heading, above the questions. With
            no paid banner for this page the band does not exist — not even as an
            empty frame. */}
        <AdSlotMount slotKey="content_top" variant="inline" className="mt-8" />

        {/* Search */}
        <div className="mt-8 max-w-2xl">
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setOpenId(null)
              }}
              placeholder={t('faq.search', 'Пошук по питаннях — наприклад, доставка або оплата')}
              aria-label={t('faq.search', 'Пошук по питаннях')}
              className="w-full rounded-xl border border-black/10 bg-surface py-3.5 pl-11 pr-11 text-text placeholder:text-text-muted/70 shadow-sm transition-all duration-200 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={t('faq.clearSearch', 'Очистити пошук')}
                className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-text-muted transition-colors hover:bg-black/5 hover:text-text"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Topics + questions */}
        <div className="mt-10 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12">
          {/* Topic nav — sticky on desktop, a scrollable row on mobile */}
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-text-muted">
              {t('faq.topics', 'Теми')}
            </p>

            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
              <button
                type="button"
                onClick={() => pickCategory('all')}
                aria-pressed={category === 'all'}
                className={`flex flex-shrink-0 items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all duration-200 lg:w-full ${
                  category === 'all'
                    ? 'border-primary bg-primary text-white shadow-md shadow-primary/20'
                    : 'border-black/10 bg-surface text-text hover:border-primary/40 hover:text-primary'
                }`}
              >
                <span>{t('faq.all', 'Усі питання')}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    category === 'all' ? 'bg-white/20 text-white' : 'bg-black/5 text-text-muted'
                  }`}
                >
                  {searched.length}
                </span>
              </button>

              {FAQ_CATEGORIES.map((topic) => {
                const active = category === topic.id
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => pickCategory(topic.id)}
                    aria-pressed={active}
                    className={`flex flex-shrink-0 items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all duration-200 lg:w-full ${
                      active
                        ? 'border-primary bg-primary text-white shadow-md shadow-primary/20'
                        : 'border-black/10 bg-surface text-text hover:border-primary/40 hover:text-primary'
                    }`}
                  >
                    <span>{topic.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-black/5 text-text-muted'
                      }`}
                    >
                      {counts[topic.id] || 0}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Small help card under the topic list */}
            <div className="mt-6 hidden rounded-2xl border border-primary/20 bg-primary/5 p-5 lg:block">
              <p className="font-serif text-base font-bold text-text">
                {t('faq.helpTitle', 'Не знайшли відповідь?')}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
                {t('faq.helpText', 'Напишіть у Telegram — відповімо протягом 15–30 хвилин.')}
              </p>
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:brightness-110 active:scale-95"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
                {t('faq.helpButton', 'Написати в Telegram')}
              </a>
            </div>
          </aside>

          {/* Questions */}
          <div>
            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-[4.5rem] animate-pulse rounded-2xl border border-black/5 bg-surface"
                  />
                ))}
              </div>
            ) : groups.length === 0 ? (
              <div className="rounded-2xl border border-black/10 bg-surface px-6 py-14 text-center">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary/10 text-primary">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </div>
                <h2 className="mt-4 font-serif text-xl font-bold text-text">
                  {t('faq.emptyTitle', 'Нічого не знайдено')}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-text-muted">
                  {t(
                    'faq.emptyText',
                    'Спробуйте інше слово або оберіть іншу тему — можливо, питання сформульоване інакше.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl border-2 border-primary/30 bg-surface px-6 py-2.5 text-sm font-semibold text-primary transition-all duration-200 hover:bg-primary hover:text-white active:scale-95"
                >
                  {t('faq.reset', 'Скинути пошук')}
                </button>
              </div>
            ) : (
              <div className="space-y-10">
                {groups.map((group) => (
                  <div key={group.id}>
                    <div className="mb-4 flex items-baseline gap-3">
                      <h2 className="font-serif text-xl sm:text-2xl font-bold text-text">
                        {group.label}
                      </h2>
                      <span className="text-sm text-text-muted">{group.hint}</span>
                    </div>
                    <div className="space-y-3">
                      {group.items.map((item, index) => (
                        <FaqItem
                          key={item.id}
                          item={item}
                          index={index}
                          open={openId === item.id}
                          onToggle={() => setOpenId(openId === item.id ? null : item.id)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Useful pages */}
            <div className="mt-12 rounded-2xl border border-black/10 bg-surface p-6">
              <h2 className="font-serif text-lg font-bold text-text">
                {t('faq.usefulTitle', 'Корисні сторінки')}
              </h2>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {[
                  { to: '/info/delivery', label: t('footer.delivery', 'Доставка та оплата') },
                  { to: '/info/returns', label: t('footer.returns', 'Повернення') },
                  { to: '/info/contacts', label: t('footer.contacts', 'Контакти') },
                  { to: '/catalog', label: t('footer.catalog', 'Каталог') },
                ].map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="rounded-full border border-black/10 bg-bg px-4 py-2 text-sm font-medium text-text-muted transition-all duration-200 hover:border-primary/40 hover:text-primary"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Closing CTA */}
        <div className="relative mt-14 overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary to-brass-deep px-6 py-10 text-white shadow-lift shadow-primary/20 sm:px-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-brass-light/25 blur-3xl"
          />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <h2 className="font-serif text-2xl sm:text-3xl font-extrabold leading-tight">
                {t('faq.ctaTitle', 'Залишилось питання?')}
              </h2>
              <p className="mt-2 text-white/80 leading-relaxed">
                {t(
                  'faq.ctaText',
                  'Напишіть нам у Telegram — підкажемо, який бокс чи палета підійде саме вам, і порахуємо доставку у ваше місто.'
                )}
              </p>
            </div>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-shrink-0 items-center gap-2 rounded-xl bg-white px-7 py-3.5 font-sans font-semibold text-primary shadow-lg transition-all duration-200 hover:brightness-105 active:scale-95"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
              </svg>
              {t('faq.ctaButton', 'Написати в Telegram')}
            </a>
          </div>
        </div>

        {/* The closing place of informational pages (registry key
            `content_bottom`) — the last band above the footer. */}
        <AdSlotMount slotKey="content_bottom" variant="inline" className="mt-10" />
      </div>
    </section>
  )
}
