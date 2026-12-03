// Human check for every door into an account.
//
// The challenge is issued by our own server (GET /api/captcha): a simple
// checkbox «Я не робот», valid for five minutes and burned on first use.
// Nothing is loaded from a third party, so no visitor data leaves the site
// and there is no key to leak.
//
// The widget owns the challenge and reports { id, answer } upwards through
// `onChange`; the form only has to send those two fields with its request.
// A challenge is single-use, so after a failed submit the form bumps
// `refreshKey` and a fresh challenge appears — or it calls `refresh()` through
// the ref when it needs a new one mid-flow (the seller form does).
//
// Visual language: a bordered card with a green checkbox accent — the same
// green the shop uses for buying. Errors borrow the red of the «Продано» mark.
// The checkbox replaces the old arithmetic challenge — no more typing numbers.

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { getCaptcha } from '../../services/authApi.js'

const Captcha = forwardRef(function Captcha(
  { value, onChange, error, disabled = false, refreshKey = 0, hint },
  ref
) {
  const [challenge, setChallenge] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [checked, setChecked] = useState(false)
  const fieldId = useId()

  // The parent re-creates its handler on every render; keeping it in a ref lets
  // `load` stay stable so the effect below runs only when it should.
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    setChecked(false)
    try {
      const data = await getCaptcha()
      setChallenge(data)
      onChangeRef.current?.({ id: data.id, answer: '' })
      return data
    } catch {
      setChallenge(null)
      setLoadError('Не вдалося завантажити перевірку. Натисніть «Оновити».')
      onChangeRef.current?.({ id: '', answer: '' })
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load, refreshKey])

  // A form may need a new challenge without a re-render of its own.
  useImperativeHandle(ref, () => ({ refresh: load }), [load])

  const handleCheck = () => {
    const next = !checked
    setChecked(next)
    onChangeRef.current?.({ id: challenge?.id || '', answer: next ? '1' : '' })
  }

  const shownError = error || loadError

  return (
    <div className={`rounded-xl border p-4 transition-all duration-200 ${
      shownError
        ? 'border-sold/70 bg-sold/5'
        : checked
          ? 'border-buy/40 bg-buy/5'
          : 'border-line bg-bg/60'
    }`}>
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={fieldId}
          className="flex cursor-pointer items-center gap-3 select-none"
        >
          {/* Custom checkbox */}
          <span
            className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-all duration-200 ${
              disabled || loading || !challenge
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-pointer'
            } ${
              checked
                ? 'border-buy bg-buy'
                : shownError
                  ? 'border-sold/60'
                  : 'border-text-muted/30 hover:border-buy/60'
            }`}
          >
            {loading ? (
              <span className="h-3 w-3 animate-pulse rounded-sm bg-text-muted/30" />
            ) : checked ? (
              <svg
                width="14"
                height="14"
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
            id={fieldId}
            type="checkbox"
            checked={checked}
            onChange={handleCheck}
            disabled={disabled || loading || !challenge}
            className="sr-only"
            aria-invalid={shownError ? 'true' : undefined}
            aria-describedby={shownError ? `${fieldId}-error` : undefined}
          />

          <span className="flex items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-buy/10 text-buy">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </span>
            <span className={`font-sans text-sm font-semibold ${
              checked ? 'text-buy' : 'text-text'
            }`}>
              Я не робот
            </span>
          </span>
        </label>

        <button
          type="button"
          onClick={load}
          disabled={loading || disabled}
          aria-label="Оновити перевірку"
          title="Оновити перевірку"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-buy transition-all duration-200 hover:bg-buy/10 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={loading ? 'animate-spin' : ''}
          >
            <path d="M21 12a9 9 0 1 1-3.2-6.9" />
            <path d="M21 3v6h-6" />
          </svg>
        </button>
      </div>

      {shownError ? (
        <p id={`${fieldId}-error`} role="alert" className="mt-2 text-sm text-sold">
          {shownError}
        </p>
      ) : (
        <p className="mt-2 text-sm text-text-muted">
          {hint || 'Позначте прапорець, щоб підтвердити, що ви людина.'}
        </p>
      )}
    </div>
  )
})

export default Captcha