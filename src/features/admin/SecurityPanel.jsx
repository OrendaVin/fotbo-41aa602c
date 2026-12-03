import { useCallback, useEffect, useState } from 'react'
import {
  changeAdminPassword,
  listAdminSessions,
  listSecurityEvents,
  revokeAdminSession,
} from '../../services/securityApi.js'
import { AdminIcon, dateTime, plural } from './adminNav.js'

// The panel's own security screen: change the password, see and end the sessions
// that are open right now, and read the log of everything the server refused.
//
// Nothing here is decorative — every button calls a guarded route in server.js,
// and the password is hashed there, never in the browser.

const EVENT_META = {
  admin_login: { label: 'Вхід в адмінку', tone: 'bg-buy/10 text-buy border-buy/25' },
  login_failed: { label: 'Невдалий вхід', tone: 'bg-danger/10 text-danger border-danger/30' },
  captcha_failed: { label: 'Невірна перевірка', tone: 'bg-danger/10 text-danger border-danger/30' },
  rate_limited: { label: 'Забагато запитів', tone: 'bg-danger/10 text-danger border-danger/30' },
  password_changed: { label: 'Зміна пароля', tone: 'bg-primary/10 text-primary border-primary/25' },
  session_revoked: { label: 'Сесію завершено', tone: 'bg-text-muted/10 text-text-muted border-line' },
}

const metaFor = (type) =>
  EVENT_META[type] || { label: type || 'Подія', tone: 'bg-text-muted/10 text-text-muted border-line' }

function Card({ title, description, action, children }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm shadow-text/5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-serif text-lg font-extrabold tracking-tight text-text">{title}</h2>
          {description && <p className="mt-1 text-sm leading-relaxed text-text-muted">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Field({ id, label, value, onChange, autoComplete = 'new-password' }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">
        {label}
      </label>
      <input
        id={id}
        type="password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        placeholder="••••••••••"
        className="mt-1.5 w-full rounded-lg border border-line bg-bg/60 px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
      />
    </div>
  )
}

function PasswordCard() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  const strong = next.length >= 8 && /[a-zA-Zа-яА-Я]/.test(next) && /\d/.test(next)

  async function onSubmit(event) {
    event.preventDefault()
    setError('')
    setDone('')
    if (!current) return setError('Введіть поточний пароль.')
    if (next.length < 8) return setError('Новий пароль має містити щонайменше 8 символів.')
    if (!strong) return setError('Додайте до пароля хоча б одну літеру та одну цифру.')
    if (next !== repeat) return setError('Нові паролі не збігаються.')
    setBusy(true)
    try {
      await changeAdminPassword(current, next)
      setCurrent('')
      setNext('')
      setRepeat('')
      setDone('Пароль змінено. Усі інші сесії завершено — на інших пристроях потрібно увійти знову.')
    } catch (err) {
      setError(err?.message || 'Не вдалося змінити пароль.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card
      title="Пароль власника"
      description="Пароль зберігається на сервері у вигляді незворотного хешу — прочитати його неможливо навіть із бази. Після зміни всі інші сесії закриваються."
    >
      <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3">
        <Field id="pw-current" label="Поточний пароль" value={current} onChange={setCurrent} autoComplete="current-password" />
        <Field id="pw-next" label="Новий пароль" value={next} onChange={setNext} />
        <Field id="pw-repeat" label="Повторіть новий" value={repeat} onChange={setRepeat} />
        <div className="sm:col-span-3">
          <p className="text-xs leading-relaxed text-text-muted">
            Мінімум 8 символів, хоча б одна літера та одна цифра.
            {next.length > 0 && (
              <span className={`ml-1 font-semibold ${strong ? 'text-buy' : 'text-sold'}`}>
                {strong ? 'Надійний пароль.' : 'Пароль ще слабкий.'}
              </span>
            )}
          </p>
          {error && (
            <p className="mt-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>
          )}
          {done && (
            <p className="mt-2 rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-sm font-semibold text-buy">{done}</p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="mt-3 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/25 transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Зберігаємо…' : 'Змінити пароль'}
          </button>
        </div>
      </form>
    </Card>
  )
}

function SessionsCard() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listAdminSessions()
      setRows(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err?.message || 'Не вдалося завантажити сесії.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function revoke(id) {
    setBusyId(id)
    try {
      await revokeAdminSession(id)
      await load()
    } catch (err) {
      setError(err?.message || 'Не вдалося завершити сесію.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Card
      title="Відкриті сесії"
      description="Кожен вхід в адмінку — окрема сесія. Якщо тут є пристрій, який вам не належить, завершіть його сесію: токен перестане працювати негайно."
      action={
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
        >
          <AdminIcon paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']} className="h-3.5 w-3.5" />
          Оновити
        </button>
      }
    >
      {error && <p className="mb-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      {loading ? (
        <p className="text-sm text-text-muted">Завантаження…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-text-muted">Активних сесій немає.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <AdminIcon
                  paths={['M4 4h16v12H4z', 'M2 20h20', 'M9 16v4', 'M15 16v4']}
                  className="h-4 w-4"
                />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-text">
                  {row.ip || 'невідома адреса'}
                  {row.current && (
                    <span className="rounded-full border border-buy/25 bg-buy/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-buy">
                      цей пристрій
                    </span>
                  )}
                </p>
                <p className="mt-0.5 truncate text-xs text-text-muted">
                  {row.userAgent || 'невідомий браузер'}
                </p>
                <p className="mt-0.5 text-xs text-text-muted">
                  Вхід: {dateTime(row.issuedAt)} · Остання дія: {dateTime(row.lastSeenAt || row.issuedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => revoke(row.id)}
                disabled={busyId === row.id}
                className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger transition-colors hover:bg-danger/15 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busyId === row.id ? 'Завершуємо…' : 'Завершити'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function EventsCard() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listSecurityEvents()
      setRows(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err?.message || 'Не вдалося завантажити журнал.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <Card
      title="Журнал безпеки"
      description="Останні 200 подій: входи, невдалі спроби, спрацювання перевірки «не робот» і зміни пароля. За цим журналом видно, чи хтось намагався підібрати пароль."
      action={
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
        >
          <AdminIcon paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']} className="h-3.5 w-3.5" />
          Оновити
        </button>
      }
    >
      {error && <p className="mb-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      {loading ? (
        <p className="text-sm text-text-muted">Завантаження…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-text-muted">Поки що подій немає.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-text-muted">
            {rows.length} {plural(rows.length, 'подія', 'події', 'подій')} у журналі
          </p>
          <ul className="divide-y divide-line">
            {rows.map((row) => {
              const meta = metaFor(row.type)
              return (
                <li key={row.id} className="flex flex-wrap items-center gap-2 py-2.5 first:pt-0 last:pb-0">
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${meta.tone}`}>
                    {meta.label}
                  </span>
                  <span className="text-xs text-text-muted">{row.ip || '—'}</span>
                  {row.detail && <span className="min-w-0 flex-1 truncate text-xs text-text-muted">{row.detail}</span>}
                  <span className="ml-auto shrink-0 text-xs text-text-muted">{dateTime(row.createdAt)}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Card>
  )
}

export default function SecurityPanel() {
  return (
    <div className="space-y-5">
      <header className="rounded-2xl border border-line bg-surface p-5 shadow-sm shadow-text/5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-graphite to-dark text-white shadow-sm shadow-dark/25">
            <AdminIcon paths={['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4']} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="font-serif text-xl font-extrabold tracking-tight text-text">Безпека панелі</h1>
            <p className="mt-1 text-sm leading-relaxed text-text-muted">
              Пароль, відкриті сесії та журнал спроб входу. Усе перевіряється на сервері: пароль зберігається
              лише як хеш, сесія має строк дії, а після п’яти невдалих спроб вхід закривається на 15 хвилин.
            </p>
          </div>
        </div>
      </header>

      <PasswordCard />
      <SessionsCard />
      <EventsCard />
    </div>
  )
}
