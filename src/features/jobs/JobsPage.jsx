import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { list } from '../../services/api.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import JobCard from './JobCard.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'
import {
  EMPLOYMENT_TYPES,
  isPublished,
  salaryValue,
} from './jobMeta.js'

// The photo behind the page heading — a real warehouse scene, kept very light
// so the section stays in the same airy palette as the rest of the site.
const HERO_IMAGE =
  'https://images.pexels.com/photos/4484073/pexels-photo-4484073.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940'

const SORTS = [
  { value: 'new', label: 'Спочатку нові' },
  { value: 'salary', label: 'За зарплатою' },
]

// «Робота та вакансії» — the jobs section of the marketplace.
// Vacancies live in the `jobs` collection and are managed in the admin panel;
// only published ones reach this page (the server hides the rest as well).
// Search, employment type, region and the remote switch all derive the shown
// list from state — nothing is stored anywhere.
export default function JobsPage() {
  const { t } = useSiteTexts()
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [employment, setEmployment] = useState('all')
  const [region, setRegion] = useState('all')
  const [remoteOnly, setRemoteOnly] = useState(false)
  const [sort, setSort] = useState('new')

  useEffect(() => {
    let alive = true
    list('jobs')
      .then((rows) => {
        if (!alive) return
        setJobs((Array.isArray(rows) ? rows : []).filter(isPublished))
        setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  // Regions come from the vacancies themselves, so the filter never offers a
  // region with nothing behind it.
  const regions = useMemo(
    () => [...new Set(jobs.map((job) => job.region).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'uk')),
    [jobs]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()

    const rows = jobs.filter((job) => {
      if (employment !== 'all' && job.employmentType !== employment) return false
      if (region !== 'all' && job.region !== region) return false
      if (remoteOnly && !job.remote && job.employmentType !== 'remote') return false
      if (!q) return true
      return [job.title, job.company, job.city, job.region, job.category, job.description]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    })

    return rows.sort((a, b) => {
      if (sort === 'salary') return salaryValue(b) - salaryValue(a)
      // Urgent vacancies first, then the freshest ones.
      return (
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        String(b.publishedAt || b.createdAt || '').localeCompare(
          String(a.publishedAt || a.createdAt || '')
        )
      )
    })
  }, [jobs, query, employment, region, remoteOnly, sort])

  const hasFilters =
    query.trim() !== '' || employment !== 'all' || region !== 'all' || remoteOnly

  const reset = () => {
    setQuery('')
    setEmployment('all')
    setRegion('all')
    setRemoteOnly(false)
    setSort('new')
  }

  const telegramUrl = t('site.telegramUrl', 'https://t.me/Box_Pallet')
  const postLink = `${telegramUrl}?text=${encodeURIComponent(
    'Добрий день! Хочу розмістити вакансію на сайті. Посада: '
  )}`

  const selectClass =
    'w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 font-sans text-sm text-text outline-none transition-colors duration-200 focus:border-primary/60 focus:ring-2 focus:ring-primary/15'

  return (
    <>
      {/* ── Heading + search ── */}
      <section className="relative overflow-hidden bg-bg pb-10 pt-4 sm:pt-5">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <img
            src={HERO_IMAGE}
            alt=""
            width={940}
            height={650}
            className="h-full w-full object-cover opacity-[0.16]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-bg/80 via-bg/90 to-bg" />
        </div>
        <div
          aria-hidden
          className="light-bloom light-bloom--warm animate-light-drift pointer-events-none -left-24 -top-24 h-64 w-[28rem]"
        />
        <div
          aria-hidden
          className="light-bloom light-bloom--cool animate-light-drift pointer-events-none -right-20 top-0 h-56 w-[24rem]"
          style={{ animationDelay: '-6s' }}
        />

        <div className="page-col relative">
          <div className="flex flex-col gap-6 border-b border-line pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-sans text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
                {t('jobs.badge', 'Робота та вакансії')}
              </p>
              <h1 className="mt-2 font-serif text-2xl font-extrabold uppercase leading-none tracking-tight text-text sm:text-4xl md:text-5xl">
                {t('jobs.title', 'Робота в Україні')}
              </h1>
              <p className="mt-3 text-text-muted">
                {t(
                  'jobs.subtitle',
                  'Вакансії складу, продажів, логістики та сервісу. Обирайте посаду, читайте умови й відгукуйтеся в один клік.'
                )}
              </p>
            </div>

            <a
              href={postLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-shrink-0 items-center justify-center gap-2 rounded-xl bg-buy px-6 py-3.5 font-sans text-sm font-bold text-white shadow-lg shadow-buy/20 transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {t('jobs.postCta', 'Розмістити вакансію')}
            </a>
          </div>

          {/* Місце під заголовком сторінки (registry key `content_top`): смуга
              над пошуком вакансій. Порожньо — нічого не малюється. */}
          <AdSlotMount slotKey="content_top" variant="inline" className="mt-6" />

          {/* Search + filters */}
          <div className="mt-6 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
            <div className="relative">
              <svg
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('jobs.searchPlaceholder', 'Посада, компанія або місто')}
                aria-label={t('jobs.searchPlaceholder', 'Посада, компанія або місто')}
                className="w-full rounded-lg border border-line bg-surface py-2.5 pl-10 pr-3.5 font-sans text-sm text-text outline-none transition-colors duration-200 placeholder:text-text-muted/60 focus:border-primary/60 focus:ring-2 focus:ring-primary/15"
              />
            </div>

            <select
              value={region}
              onChange={(event) => setRegion(event.target.value)}
              aria-label="Регіон"
              className={selectClass}
            >
              <option value="all">Усі регіони</option>
              {regions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label="Сортування"
              className={selectClass}
            >
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setRemoteOnly((value) => !value)}
              aria-pressed={remoteOnly}
              className={`inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 font-sans text-sm font-semibold transition-all duration-200 ${
                remoteOnly
                  ? 'border-secondary/50 bg-secondary/10 text-secondary'
                  : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
              }`}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="4" width="20" height="14" rx="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
              </svg>
              Віддалено
            </button>
          </div>

          {/* Employment type chips */}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setEmployment('all')}
              className={`rounded-full border px-3.5 py-1.5 font-sans text-[12px] font-semibold transition-all duration-200 ${
                employment === 'all'
                  ? 'border-primary/50 bg-primary/10 text-primary'
                  : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
              }`}
            >
              Усі вакансії
            </button>
            {EMPLOYMENT_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => setEmployment(type.value)}
                className={`rounded-full border px-3.5 py-1.5 font-sans text-[12px] font-semibold transition-all duration-200 ${
                  employment === type.value
                    ? 'border-primary/50 bg-primary/10 text-primary'
                    : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── Vacancy grid ── */}
      <section className="relative overflow-hidden bg-bg pb-16 md:pb-24">
        <div className="page-col relative">
          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="font-sans text-sm text-text-muted">
              {loading ? 'Завантажуємо вакансії…' : `Знайдено: ${filtered.length}`}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={reset}
                className="font-sans text-[12px] font-semibold text-primary transition-colors duration-200 hover:text-primary/80"
              >
                Скинути фільтри
              </button>
            )}
          </div>

          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="rounded-xl border border-line bg-surface p-5">
                  <div className="flex gap-3">
                    <div className="h-11 w-11 animate-pulse rounded-xl bg-black/5" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-1/2 animate-pulse rounded bg-black/5" />
                      <div className="h-3 w-1/3 animate-pulse rounded bg-black/5" />
                    </div>
                  </div>
                  <div className="mt-4 h-4 w-3/4 animate-pulse rounded bg-black/5" />
                  <div className="mt-3 h-6 w-1/2 animate-pulse rounded bg-black/5" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-20 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-line bg-bg text-text-muted">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="7" width="20" height="14" rx="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
              </div>
              <h2 className="mt-4 font-serif text-xl font-bold text-text sm:text-2xl">
                {t('jobs.emptyTitle', 'Вакансій не знайдено')}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-text-muted">
                {t(
                  'jobs.emptyText',
                  'Спробуйте інший запит або скиньте фільтри — можливо, підійде інша посада.'
                )}
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={reset}
                  className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
                >
                  Скинути фільтри
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          )}

          {/* Back to the shop — the jobs section is one part of the marketplace */}
          <div className="mt-12 rounded-2xl border border-line bg-surface p-6 text-center sm:p-8">
            <h2 className="font-serif text-xl font-bold text-text sm:text-2xl">
              Шукаєте не роботу, а товар?
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-text-muted">
              Бокси, палети та електроніка з перевірених складів — у каталозі магазину.
            </p>
            <Link
              to="/catalog"
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-line bg-bg px-6 py-3 font-sans text-sm font-bold text-text transition-all duration-200 hover:border-primary/40 hover:text-primary active:scale-[0.99]"
            >
              Перейти до каталогу
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </Link>
          </div>
        </div>
      </section>

      {/* Місце наприкінці сторінки (registry key `content_bottom`) — остання
          смуга перед підвалом сайту. Порожньо — сторінка закінчується там, де
          закінчувалася. */}
      <AdSlotMount slotKey="content_bottom" />
    </>
  )
}
