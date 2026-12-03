import { useState } from 'react'
import { useAdminAuth } from '../../store/adminAuth.jsx'
import { AdminIcon } from './adminNav.js'
import CaptchaField from './CaptchaField.jsx'
import useCaptcha from './useCaptcha.js'

// The panel's door. One password, verified on the server — the browser only
// ever holds the short-lived token that comes back. A reload drops it and
// returns here, which is correct behaviour, not a bug.
//
// Two locks guard it: a human check (a self-hosted checkbox challenge, burned
// on first use) and a server-side lockout after five wrong passwords. A failed
// attempt always throws the challenge away, so a script cannot retry the same
// answer.
export default function AdminLogin() {
  const { signIn, notice } = useAdminAuth()
  const captcha = useCaptcha()
  const [password, setPassword] = useState('')
  const [account, setAccount] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [locked, setLocked] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(event) {
    event.preventDefault()
    if (!password || !captcha.ready) return
    setBusy(true)
    setError('')
    setLocked('')
    try {
      await signIn(password, { id: captcha.challenge?.id, answer: captcha.answer }, account.trim())
    } catch (err) {
      setPassword('')
      if (err?.status === 429) {
        const minutes = err.retryAfter ? Math.max(1, Math.ceil(err.retryAfter / 60)) : 15
        setLocked(`Вхід тимчасово заблоковано через невдалі спроби. Спробуйте через ${minutes} хв.`)
      } else if (err?.status === 401) {
        setError('Невірний пароль. Спробуйте ще раз.')
      } else {
        setError(err?.message || 'Не вдалося увійти. Спробуйте ще раз.')
      }
      // The challenge is single-use — a new one is required for the next try.
      captcha.reset()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-bg px-4 py-10 text-text" data-admin-theme="dark">
      <div className="w-full max-w-sm">
        {/* Brand */}
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary font-serif text-base font-extrabold leading-none text-white shadow-lg shadow-primary/25">
            BA
          </span>
          <p className="mt-3 font-serif text-lg font-extrabold tracking-tight text-text">Market</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-text-muted">
            Адмінпанель
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-2xl border border-line bg-surface p-6 shadow-sm shadow-text/5 sm:p-7"
        >
          <h1 className="font-serif text-xl font-extrabold tracking-tight text-text">Вхід до панелі</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
            Введіть пароль власника сайту, щоб керувати товарами, замовленнями та текстами.
          </p>

          {notice && (
            <p className="mt-4 flex items-start gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs font-semibold leading-relaxed text-primary">
              <AdminIcon paths={['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 16v-4', 'M12 8h.01']} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {notice}
            </p>
          )}

          {/* Optional: an administrator account signs in with its own e-mail and
              password. Left empty, the owner's panel password is checked. */}
          <label htmlFor="admin-account" className="mt-5 block text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">
            Пошта або логін адміністратора
          </label>
          <input
            id="admin-account"
            type="text"
            value={account}
            onChange={(event) => {
              setAccount(event.target.value)
              if (error) setError('')
            }}
            autoComplete="username"
            placeholder="Можна залишити порожнім"
            className="mt-1.5 w-full rounded-lg border border-line bg-bg/60 px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
          />

          <label htmlFor="admin-password" className="mt-4 block text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">
            Пароль
          </label>
          <div className="relative mt-1.5">
            <input
              id="admin-password"
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                if (error) setError('')
              }}
              autoFocus
              autoComplete="current-password"
              placeholder="••••••••••"
              className="w-full rounded-lg border border-line bg-bg/60 py-2.5 pl-3 pr-11 text-sm text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
            />
            <button
              type="button"
              onClick={() => setVisible((value) => !value)}
              aria-label={visible ? 'Приховати пароль' : 'Показати пароль'}
              className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-text-muted transition-colors hover:bg-bg hover:text-text"
            >
              {visible ? (
                <AdminIcon
                  paths={['M17.9 17.9A10.1 10.1 0 0 1 12 20C5 20 2 12 2 12a18.4 18.4 0 0 1 5.1-5.9', 'M1 1l22 22', 'M9.9 4.2A10.9 10.9 0 0 1 12 4c7 0 10 8 10 8a18.5 18.5 0 0 1-2.2 3.2', 'M9.9 9.9a3 3 0 0 0 4.2 4.2']}
                  className="h-4 w-4"
                />
              ) : (
                <AdminIcon
                  paths={['M2 12s3-8 10-8 10 8 10 8-3 8-10 8-10-8-10-8z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z']}
                  className="h-4 w-4"
                />
              )}
            </button>
          </div>

          <CaptchaField
            challenge={captcha.challenge}
            answer={captcha.answer}
            onAnswer={captcha.setAnswer}
            onRefresh={captcha.refresh}
            loading={captcha.loading}
            error={captcha.error}
            disabled={busy}
          />

          {locked && (
            <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{locked}</p>
          )}
          {error && !locked && (
            <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>
          )}

          <button
            type="submit"
            disabled={busy || !password || !captcha.ready || Boolean(locked)}
            className="mt-5 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/25 transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Перевіряємо…' : 'Увійти'}
          </button>

          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-text-muted">
            <AdminIcon paths={['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4']} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Пароль і перевірка звіряються на сервері. Після п’яти невдалих спроб вхід закривається на 15 хвилин, а сесія завершується після 30 хвилин без дій.
          </p>
        </form>

        <p className="mt-5 text-center text-xs text-text-muted">
          <a href="/" className="font-semibold text-primary transition-colors hover:text-accent">
            ← Повернутися на сайт
          </a>
        </p>
      </div>
    </div>
  )
}
