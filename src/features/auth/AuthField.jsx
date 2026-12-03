// One labelled input for the auth forms. Keeps label / error / focus styling
// identical on /login and /register.
export default function AuthField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  autoComplete,
  hint,
}) {
  return (
    <div>
      <label htmlFor={id} className="block font-sans text-sm font-semibold text-text mb-2">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`w-full rounded-xl bg-bg/60 border px-4 py-3 text-text placeholder:text-text-muted/60 outline-none transition-all duration-200 focus:ring-2 ${
          error
            ? 'border-secondary/70 focus:border-secondary focus:ring-secondary/30'
            : 'border-black/10 focus:border-primary/60 focus:ring-primary/25'
        }`}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-sm text-secondary">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-2 text-sm text-text-muted">{hint}</p>
      ) : null}
    </div>
  )
}
