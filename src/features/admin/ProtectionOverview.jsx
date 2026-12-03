import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchSecurityOverview } from '../../services/securityApi.js'
import { AdminIcon, dateTime } from './adminNav.js'

// «Захист сайту» — a plain-language answer to one question: what protects the
// shop and this panel RIGHT NOW?
//
// Read-only by design. Every status on this screen is computed by the server
// from its own configuration and the real rows in db.json (see
// /api/admin/security/overview), so the page can never claim a protection that
// is switched off. Nothing here changes a setting — the buttons lead to the
// screens that do.

const STATUS_META = {
  active: {
    label: 'Активно',
    pill: 'border-buy/30 bg-buy/10 text-buy',
    dot: 'bg-buy',
    icon: ['M20 6 9 17l-5-5'],
  },
  not_configured: {
    label: 'Не налаштовано',
    pill: 'border-warn/40 bg-warn/10 text-warn',
    dot: 'bg-warn',
    icon: ['M12 9v4', 'M12 17h.01', 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'],
  },
}

const metaFor = (status) => STATUS_META[status] || STATUS_META.not_configured

// One icon per protection, so the grid is scannable before it is read.
const CARD_ICONS = {
  captcha: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4', 'M12 17h.01'],
  passwords: ['M7 11V7a5 5 0 0 1 10 0v4', 'M5 11h14v10H5z', 'M12 15v2'],
  lockout: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 7v5l3 2'],
  sessions: ['M4 4h16v12H4z', 'M2 20h20', 'M9 16v4', 'M15 16v4'],
  journal: ['M9 2h6a1 1 0 0 1 1 1v1H8V3a1 1 0 0 1 1-1z', 'M6 4h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', 'M9 10h6', 'M9 14h6', 'M9 18h3'],
  'admin-password': ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4'],
  'chat-filter': ['M21 11.5a8.4 8.4 0 0 1-9 8.4 9.9 9.9 0 0 1-4.2-.9L3 21l1.9-4.7A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z', 'M9 10h6'],
  moderation: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M20 8l2 2 3-3'],
  headers: ['M3 12h18', 'M12 3v18', 'M5 5l14 14'],
}

const iconForCard = (id) => CARD_ICONS[id] || ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z']

function StatusPill({ status }) {
  const meta = metaFor(status)
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] ${meta.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

function ProtectionCard({ card }) {
  const [open, setOpen] = useState(false)
  const meta = metaFor(card.status)

  return (
    <article
      className={`group flex flex-col rounded-2xl border bg-surface p-5 shadow-sm shadow-text/5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-text/5 ${
        card.status === 'active' ? 'border-line' : 'border-warn/40'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
            card.status === 'active' ? 'bg-buy/10 text-buy' : 'bg-warn/15 text-warn'
          }`}
        >
          <AdminIcon paths={iconForCard(card.id)} className="h-[18px] w-[18px]" />
        </span>
        <StatusPill status={card.status} />
      </div>

      {card.category && (
        <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.16em] text-text-muted/80">{card.category}</p>
      )}
      <h3 className="mt-1 font-serif text-base font-extrabold leading-snug tracking-tight text-text">{card.title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-text-muted">{card.summary}</p>

      {card.detail && (
        <>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-lg border border-line bg-bg/60 px-2.5 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon
              paths={open ? ['M18 15l-6-6-6 6'] : ['M6 9l6 6 6-6']}
              className="h-3.5 w-3.5"
            />
            {open ? 'Згорнути' : 'Детальніше'}
          </button>
          {open && (
            <p className="mt-2 rounded-xl border border-line bg-bg/60 px-3 py-2.5 text-xs leading-relaxed text-text-muted">
              {card.detail}
            </p>
          )}
        </>
      )}

      <div className="mt-auto pt-4">
        {card.linkTo ? (
          <Link
            to={card.linkTo}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary transition-colors hover:text-brass-deep"
          >
            Перейти до налаштувань
            <AdminIcon paths={['M5 12h14', 'M13 6l6 6-6 6']} className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted">
            <AdminIcon paths={meta.icon} className="h-3.5 w-3.5" />
            Працює автоматично
          </span>
        )}
      </div>
    </article>
  )
}

function StatChip({ label, value, tone = 'neutral' }) {
  const tones = {
    neutral: 'border-line bg-surface text-text',
    good: 'border-buy/25 bg-buy/5 text-buy',
    warn: 'border-warn/40 bg-warn/10 text-warn',
  }
  return (
    <div className={`rounded-xl border px-3.5 py-2.5 ${tones[tone] || tones.neutral}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] opacity-70">{label}</p>
      <p className="mt-0.5 font-serif text-lg font-extrabold leading-none">{value}</p>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-[210px] animate-pulse rounded-2xl border border-line bg-surface" />
      ))}
    </div>
  )
}

export default function ProtectionOverview() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await fetchSecurityOverview()
      setData(result)
    } catch (err) {
      setError(err?.message || 'Не вдалося завантажити стан захисту.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const cards = Array.isArray(data?.cards) ? data.cards : []
  const advice = Array.isArray(data?.advice) ? data.advice : []
  const summary = data?.summary || {}
  const stats = data?.stats || {}
  const allActive = cards.length > 0 && cards.every((card) => card.status === 'active')

  return (
    <div className="space-y-6">
      {/* Header — the whole screen in one sentence. */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-sm shadow-text/5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">Безпека</p>
            <h1 className="mt-1 font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
              Захист сайту
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-muted">
              Тут зібрано все, що зараз охороняє магазин і цю панель: вхід покупців, ваш пароль, чати й перевірку
              продавців. Статуси рахуються на сервері з реальних налаштувань, тому сторінка не може показати захист,
              якого немає.
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
          >
            <AdminIcon paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']} className="h-3.5 w-3.5" />
            Оновити
          </button>
        </div>

        {!loading && !error && (
          <div className="relative mt-5 flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-bold ${
                allActive ? 'border-buy/30 bg-buy/10 text-buy' : 'border-warn/40 bg-warn/10 text-warn'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${allActive ? 'bg-buy' : 'bg-warn'}`} />
              {summary.label || 'Стан захисту'}
            </span>
            {data?.generatedAt && (
              <span className="text-xs text-text-muted">Перевірено {dateTime(data.generatedAt)}</span>
            )}
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
          <button type="button" onClick={load} className="ml-2 font-bold underline">
            Спробувати ще раз
          </button>
        </div>
      )}

      {loading ? (
        <Skeleton />
      ) : (
        <>
          {/* Live numbers behind the statuses. */}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatChip
              label="Невдалі входи за добу"
              value={String(stats.failed24h ?? 0)}
              tone={Number(stats.failed24h) > 0 ? 'warn' : 'good'}
            />
            <StatChip label="Зупинено звернень" value={String(stats.blocked24h ?? 0)} />
            <StatChip label="Відкриті сесії адмінки" value={String(stats.adminSessions ?? 0)} />
            <StatChip
              label="Чекають перевірки"
              value={String((stats.pendingSellers ?? 0) + (stats.pendingProducts ?? 0))}
              tone={(stats.pendingSellers ?? 0) + (stats.pendingProducts ?? 0) > 0 ? 'warn' : 'good'}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <ProtectionCard key={card.id} card={card} />
            ))}
          </div>

          {/* What to do next — only real, actionable items come from the server. */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm shadow-text/5 sm:p-6">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                <AdminIcon paths={['M12 2v4', 'M12 18v4', 'M4.9 4.9l2.8 2.8', 'M16.3 16.3l2.8 2.8', 'M2 12h4', 'M18 12h4', 'M4.9 19.1l2.8-2.8', 'M16.3 7.7l2.8-2.8']} className="h-4 w-4" />
              </span>
              <h2 className="font-serif text-lg font-extrabold tracking-tight text-text">Що варто зробити</h2>
            </div>
            <ul className="mt-4 space-y-2.5">
              {advice.map((item) => (
                <li key={item.id} className="flex flex-wrap items-start gap-2 text-sm leading-relaxed text-text-muted">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="min-w-0 flex-1">{item.text}</span>
                  {item.linkTo && (
                    <Link
                      to={item.linkTo}
                      className="shrink-0 text-xs font-bold text-primary transition-colors hover:text-brass-deep"
                    >
                      Відкрити
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-bg/60 px-5 py-4">
            <p className="text-sm text-text-muted">
              Пароль, сесії та журнал входів — в окремому розділі «Безпека панелі».
            </p>
            <Link
              to="/admin/security"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/25 transition-all hover:brightness-110 active:scale-[0.99]"
            >
              <AdminIcon paths={['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4']} className="h-4 w-4" />
              Безпека панелі
            </Link>
          </div>
        </>
      )}
    </div>
  )
}
