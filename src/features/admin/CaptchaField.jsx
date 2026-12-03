import { AdminIcon } from './adminNav.js'

// The human check, drawn as a simple checkbox «Я не робот» in the admin panel.
// Self-hosted: the challenge comes from our own server, nothing is loaded from
// a third party and no visitor data leaves the site.
export default function CaptchaField({
  challenge,
  answer,
  onAnswer,
  onRefresh,
  loading = false,
  error = '',
  disabled = false,
  id = 'captcha-check',
}) {
  const checked = String(answer) === '1'

  const handleToggle = () => {
    if (disabled || loading || !challenge) return
    onAnswer(checked ? '' : '1')
  }

  return (
    <div className={`mt-5 rounded-xl border p-3.5 transition-all duration-200 ${
      error
        ? 'border-danger/40 bg-danger/10'
        : checked
          ? 'border-primary/40 bg-primary/5'
          : 'border-line bg-bg/70'
    }`}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted">
          <AdminIcon
            paths={['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4']}
            className="h-3.5 w-3.5 text-primary"
          />
          Перевірка, що ви не робот
        </p>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading || disabled}
          aria-label="Оновити перевірку"
          title="Оновити перевірку"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-surface text-primary transition-all hover:border-primary/40 hover:bg-primary/5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <AdminIcon
            paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']}
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
          />
        </button>
      </div>

      <div className="mt-3">
        <label
          htmlFor={id}
          className="inline-flex cursor-pointer items-center gap-3 select-none"
        >
          <span
            className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-all duration-200 ${
              disabled || loading || !challenge
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-pointer'
            } ${
              checked
                ? 'border-primary bg-primary'
                : error
                  ? 'border-danger/60'
                  : 'border-text-muted/30 hover:border-primary/60'
            }`}
          >
            {loading ? (
              <span className="h-2.5 w-2.5 animate-pulse rounded-sm bg-text-muted/30" />
            ) : checked ? (
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 13l4 4L19 7" />
              </svg>
            ) : null}
          </span>

          <input
            id={id}
            type="checkbox"
            checked={checked}
            onChange={handleToggle}
            disabled={disabled || loading || !challenge}
            className="sr-only"
            aria-label="Підтвердити, що ви не робот"
          />

          <span className={`text-sm font-semibold ${
            checked ? 'text-primary' : 'text-text'
          }`}>
            Я не робот
          </span>
        </label>
      </div>

      {error && (
        <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-sold">
          <AdminIcon paths={['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 8v5', 'M12 16h.01']} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}