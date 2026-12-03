import { Link } from 'react-router-dom'
import { relativeTimeUk } from '../../lib/format.js'
import {
  companyInitials,
  employmentLabel,
  formatSalary,
  placeLabel,
} from './jobMeta.js'

// One vacancy tile of the /jobs grid. Same card language as the catalog
// (rounded-xl, hairline border, hover lift) so the section reads as part of the
// same marketplace — but the content is a job, not a product: company, place,
// salary and employment type instead of a price and a «Купити» button.
export default function JobCard({ job }) {
  const salary = formatSalary(job)
  const place = placeLabel(job)
  const employment = employmentLabel(job.employmentType)
  // A vacancy created in the admin panel may have no slug yet — the id always
  // works, so a card never links to /jobs/undefined.
  const href = `/jobs/${job.slug || job.id}`

  return (
    <article className="group flex h-full flex-col rounded-xl border border-line bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 sm:p-5">
      {/* Company row */}
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-xl bg-primary/10 font-sans text-sm font-extrabold tracking-tight text-primary"
        >
          {companyInitials(job.company)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-sans text-[13px] font-semibold text-text">
            {job.company}
          </p>
          <p className="mt-0.5 truncate font-sans text-[11px] uppercase tracking-[0.08em] text-text-muted">
            {job.category || 'Вакансія'}
          </p>
        </div>
        {job.featured && (
          <span className="flex-shrink-0 rounded bg-accent/10 px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-accent">
            Терміново
          </span>
        )}
      </div>

      {/* Title */}
      <Link to={href} className="mt-3 focus:outline-none">
        <h3 className="line-clamp-2 font-sans text-[15px] font-bold leading-snug text-text transition-colors duration-200 group-hover:text-primary sm:text-base">
          {job.title}
        </h3>
      </Link>

      {/* Place */}
      <p className="mt-2 inline-flex items-center gap-1.5 font-sans text-[12px] text-text-muted">
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="flex-shrink-0"
          aria-hidden="true"
        >
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
        <span className="truncate">{place}</span>
      </p>

      {/* Salary + employment type, pushed to the bottom so every card in a row
          ends on the same line */}
      <div className="mt-auto pt-4">
        <p className="font-serif text-lg font-extrabold leading-none text-price">
          {salary}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {employment && (
            <span className="rounded border border-line bg-bg px-2 py-0.5 font-sans text-[10px] font-semibold text-text-muted">
              {employment}
            </span>
          )}
          {job.remote && job.employmentType !== 'remote' && (
            <span className="rounded border border-secondary/25 bg-secondary/10 px-2 py-0.5 font-sans text-[10px] font-semibold text-secondary">
              Можна віддалено
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-line/60 pt-2.5">
          <span className="font-sans text-[10px] text-text-muted/70">
            {job.publishedAt ? relativeTimeUk(job.publishedAt) : ''}
          </span>
          <Link
            to={href}
            className="inline-flex items-center gap-1 font-sans text-[12px] font-bold text-primary transition-colors duration-200 hover:text-primary/80"
          >
            Детальніше
            <svg
              width="12"
              height="12"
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
    </article>
  )
}
