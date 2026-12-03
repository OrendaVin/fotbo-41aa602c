import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { list } from '../../services/api.js'
import { scrollToTop } from '../../lib/scroll.js'
import { formatDateUk } from '../../lib/format.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import JobApplyForm from './JobApplyForm.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'
import {
  companyInitials,
  employmentLabel,
  formatSalary,
  isPublished,
  placeLabel,
} from './jobMeta.js'

// One vacancy: what the job is, what the person will do, what we expect and
// what we offer — plus the reply form on the right.
function BulletList({ title, items, icon }) {
  if (!Array.isArray(items) || items.length === 0) return null
  return (
    <section className="mt-8">
      <h2 className="font-serif text-lg font-bold text-text">{title}</h2>
      <ul className="mt-3 space-y-2">
        {items.map((item, index) => (
          <li
            key={`${item}-${index}`}
            className="flex items-start gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5"
          >
            <span className="mt-0.5 flex-shrink-0 text-primary" aria-hidden="true">
              {icon}
            </span>
            <span className="font-sans text-sm leading-relaxed text-text">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const CHECK_ICON = (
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
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

const DOT_ICON = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="12" cy="12" r="4" />
  </svg>
)

export default function JobDetailPage() {
  const { t } = useSiteTexts()
  const { slug } = useParams()
  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    list('jobs')
      .then((rows) => {
        if (!alive) return
        const found = (Array.isArray(rows) ? rows : []).find(
          (row) => (row.slug === slug || String(row.id) === slug) && isPublished(row)
        )
        setJob(found || null)
        setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })
    scrollToTop('auto')
    return () => {
      alive = false
    }
  }, [slug])

  const telegramUrl = t('site.telegramUrl', 'https://t.me/Box_Pallet')

  if (loading) {
    return (
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <div className="mx-auto max-w-6xl animate-pulse px-4 sm:px-6 lg:px-8">
          <div className="h-4 w-48 rounded bg-surface" />
          <div className="mt-6 h-10 w-2/3 rounded bg-surface" />
          <div className="mt-4 h-6 w-1/3 rounded bg-surface" />
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="h-64 rounded-2xl bg-surface" />
            <div className="h-64 rounded-2xl bg-surface" />
          </div>
        </div>
      </section>
    )
  }

  if (!job) {
    return (
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-line bg-surface text-text-muted">
            <svg
              width="28"
              height="28"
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
          <h1 className="mt-5 font-serif text-2xl font-bold text-text sm:text-3xl">
            Вакансію не знайдено
          </h1>
          <p className="mt-2 text-text-muted">
            Можливо, її вже закрили. Подивіться інші актуальні вакансії.
          </p>
          <Link
            to="/jobs"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
          >
            Усі вакансії
          </Link>
        </div>
      </section>
    )
  }

  const salary = formatSalary(job)
  const employment = employmentLabel(job.employmentType)
  const place = placeLabel(job)
  const tgLink = `${telegramUrl}?text=${encodeURIComponent(
    `Добрий день! Пишу щодо вакансії «${job.title}».`
  )}`

  return (
    <section className="bg-bg pb-10 pt-4 sm:pt-5">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="mb-6 flex flex-wrap items-center gap-2 font-sans text-[12px] text-text-muted">
          <Link to="/" className="transition-colors hover:text-primary">
            Головна
          </Link>
          <span>/</span>
          <Link to="/jobs" className="transition-colors hover:text-primary">
            Робота
          </Link>
          <span>/</span>
          <span className="text-text">{job.title}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          {/* ── Main column ── */}
          <div>
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
              <div className="flex items-start gap-3.5">
                <span
                  aria-hidden="true"
                  className="grid h-14 w-14 flex-shrink-0 place-items-center rounded-xl bg-primary/10 font-sans text-base font-extrabold text-primary"
                >
                  {companyInitials(job.company)}
                </span>
                <div className="min-w-0">
                  <p className="font-sans text-sm font-semibold text-text">{job.company}</p>
                  <p className="mt-0.5 font-sans text-[11px] uppercase tracking-[0.1em] text-text-muted">
                    {job.category || 'Вакансія'}
                  </p>
                </div>
                {job.featured && (
                  <span className="ml-auto flex-shrink-0 rounded bg-accent/10 px-2.5 py-1 font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-accent">
                    Терміново
                  </span>
                )}
              </div>

              <h1 className="mt-4 font-serif text-2xl font-extrabold leading-tight text-text sm:text-3xl md:text-4xl">
                {job.title}
              </h1>

              <p className="mt-3 font-serif text-2xl font-extrabold text-price">{salary}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg px-3 py-1 font-sans text-[12px] font-semibold text-text-muted">
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  {place}
                </span>
                {employment && (
                  <span className="rounded-full border border-line bg-bg px-3 py-1 font-sans text-[12px] font-semibold text-text-muted">
                    {employment}
                  </span>
                )}
                {job.remote && job.employmentType !== 'remote' && (
                  <span className="rounded-full border border-secondary/25 bg-secondary/10 px-3 py-1 font-sans text-[12px] font-semibold text-secondary">
                    Можна віддалено
                  </span>
                )}
                {job.publishedAt && (
                  <span className="rounded-full border border-line bg-bg px-3 py-1 font-sans text-[12px] font-semibold text-text-muted">
                    Опубліковано {formatDateUk(job.publishedAt)}
                  </span>
                )}
              </div>

              {job.description && (
                <p className="mt-5 whitespace-pre-line font-sans text-[15px] leading-relaxed text-text">
                  {job.description}
                </p>
              )}
            </div>

            {/* The place «Інформаційні сторінки — під шапкою» (registry key
                `content_top`): under the vacancy's heading, above its text. No
                paid banner for this page → nothing is drawn here at all. */}
            <AdSlotMount slotKey="content_top" variant="inline" className="mt-8" />

            <BulletList title="Що ви будете робити" items={job.responsibilities} icon={DOT_ICON} />
            <BulletList title="Що ми очікуємо" items={job.requirements} icon={CHECK_ICON} />
            <BulletList title="Що ми пропонуємо" items={job.conditions} icon={CHECK_ICON} />

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/jobs"
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-5 py-2.5 font-sans text-sm font-semibold text-text transition-colors duration-200 hover:border-primary/40 hover:text-primary"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                Усі вакансії
              </Link>
              <a
                href={tgLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-5 py-2.5 font-sans text-sm font-semibold text-text transition-colors duration-200 hover:border-primary/40 hover:text-primary"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
                Запитати в Telegram
              </a>
            </div>
          </div>

          {/* ── Sidebar ── */}
          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <JobApplyForm job={job} />

            {job.contactName && (
              <div className="rounded-2xl border border-line bg-surface p-5">
                <p className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted">
                  Контактна особа
                </p>
                <p className="mt-1.5 font-sans text-sm font-semibold text-text">
                  {job.contactName}
                </p>
                <a
                  href={tgLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-2 font-sans text-[13px] font-semibold text-primary transition-colors duration-200 hover:text-primary/80"
                >
                  Написати в Telegram
                  <svg
                    width="13"
                    height="13"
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
                </a>
              </div>
            )}
          </aside>
        </div>

        {/* The closing place of informational pages (registry key
            `content_bottom`) — the last band of the vacancy, above the footer.
            Empty place: nothing is drawn, the page ends with the reply form. */}
        <AdSlotMount slotKey="content_bottom" variant="inline" className="mt-10" />
      </div>
    </section>
  )
}
