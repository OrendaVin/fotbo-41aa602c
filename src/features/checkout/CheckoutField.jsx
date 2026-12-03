// Field primitives for the checkout sheet.
//
// The page is built like a printed invoice: numbered sections separated by thin
// brass rules, and inside them plain labelled fields. These four pieces are all
// the form needs — a section heading, a field wrapper, a text input / textarea,
// and a radio group drawn as selectable cards (delivery and payment methods).

const inputBase =
  'w-full rounded-lg border bg-bg/60 px-3.5 py-2.5 font-sans text-[15px] text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/30 focus:bg-surface focus:ring-2 focus:ring-primary/15'

const inputTone = (hasError) =>
  hasError
    ? 'border-accent/60 focus:border-accent focus:ring-accent/15'
    : 'border-line focus:border-primary'

/** "01 КОНТАКТИ" — the numbered heading of one block of the invoice. */
export function StepHeading({ index, title, hint, aside }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 border-b border-primary/25 pb-3">
      <span className="font-sans text-xs font-bold tabular-nums tracking-[0.22em] text-primary">
        {index}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-serif text-base font-extrabold uppercase tracking-[0.1em] text-text sm:text-lg">
          {title}
        </h2>
        {hint ? <p className="mt-1 text-sm leading-relaxed text-text-muted">{hint}</p> : null}
      </div>
      {aside}
    </div>
  )
}

/** Label + hint + error around any control. */
export function Field({ label, hint, error, required, htmlFor, children, className = '' }) {
  return (
    <div className={className} data-error={error ? 'true' : undefined}>
      {label ? (
        <label
          htmlFor={htmlFor}
          className="mb-1.5 flex items-baseline gap-1 font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted"
        >
          {label}
          {required ? <span className="text-accent">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="mt-1.5 font-sans text-xs font-medium text-accent">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 font-sans text-xs leading-relaxed text-text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

export function TextField({
  id,
  label,
  hint,
  error,
  required,
  className = '',
  inputClassName = '',
  ...inputProps
}) {
  return (
    <Field label={label} hint={hint} error={error} required={required} htmlFor={id} className={className}>
      <input
        id={id}
        aria-invalid={error ? 'true' : undefined}
        className={`${inputBase} ${inputTone(Boolean(error))} ${inputClassName}`}
        {...inputProps}
      />
    </Field>
  )
}

export function TextArea({ id, label, hint, error, required, className = '', rows = 3, ...props }) {
  return (
    <Field label={label} hint={hint} error={error} required={required} htmlFor={id} className={className}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? 'true' : undefined}
        className={`${inputBase} ${inputTone(Boolean(error))} resize-none`}
        {...props}
      />
    </Field>
  )
}

/** A radio group drawn as cards: the whole card is the control, the chosen one
 *  gets a brass border and a filled dot. `options` items: { id, label, hint, meta }. */
export function OptionCards({ name, label, options, value, onChange, error, columns = 1 }) {
  return (
    <div data-error={error ? 'true' : undefined}>
      {label ? (
        <p className="mb-2 font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
          {label}
        </p>
      ) : null}
      <div
        role="radiogroup"
        aria-label={label}
        className={`grid gap-2.5 ${columns === 2 ? 'sm:grid-cols-2' : ''}`}
      >
        {options.map((option) => {
          const active = value === option.id
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.id)}
              className={`group flex items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-all duration-200 active:scale-[0.995] ${
                active
                  ? 'border-primary bg-primary/[0.06] shadow-sm shadow-primary/10'
                  : 'border-line bg-surface hover:border-primary/40'
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border transition-colors ${
                  active ? 'border-primary' : 'border-text-muted/40 group-hover:border-primary/50'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full transition-transform ${
                    active ? 'scale-100 bg-primary' : 'scale-0 bg-primary'
                  }`}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="font-sans text-sm font-semibold text-text">{option.label}</span>
                  {option.meta ? (
                    <span className="font-sans text-xs font-bold tabular-nums text-primary">
                      {option.meta}
                    </span>
                  ) : null}
                </span>
                {option.hint ? (
                  <span className="mt-0.5 block font-sans text-xs leading-relaxed text-text-muted">
                    {option.hint}
                  </span>
                ) : null}
              </span>
            </button>
          )
        })}
      </div>
      {error ? <p className="mt-1.5 font-sans text-xs font-medium text-accent">{error}</p> : null}
      <input type="hidden" name={name} value={value} readOnly />
    </div>
  )
}
