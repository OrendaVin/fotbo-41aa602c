import { Link } from 'react-router-dom'

// Shown instead of the form when the owner has closed one of the two doors from
// the admin panel («Доступ і реєстрація»). It says plainly what happened and
// what a visitor can still do — no dead form, no confusing error after typing a
// password the server would refuse anyway.
export default function AuthClosed({ title, text, actionTo, actionLabel, hint }) {
  return (
    <div className="text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-line bg-bg text-text-muted">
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
          <rect x="4" y="10" width="16" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          <path d="M12 15v2" />
        </svg>
      </span>

      <h2 className="mt-5 font-serif text-2xl font-bold text-text">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-text-muted">{text}</p>

      {actionTo ? (
        <Link
          to={actionTo}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 font-sans text-sm font-semibold text-white shadow-lg shadow-primary/25 transition-all duration-200 hover:brightness-110 active:scale-[.98]"
        >
          {actionLabel}
        </Link>
      ) : null}

      {hint ? <p className="mt-4 text-xs leading-relaxed text-text-muted/80">{hint}</p> : null}
    </div>
  )
}
