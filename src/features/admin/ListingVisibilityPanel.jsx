import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  fetchListingVisibility,
  hideUserListings,
  restoreUserListings,
} from '../../services/listingVisibilityApi.js'
import { AdminIcon, TONE_CLASSES, dateTime, money, plural } from './adminNav.js'
import { listingVisibilitySummary } from './panels.js'
import { sectionByCollection } from '../catalog/catalogSections.js'

// «Видимість об’явлень» — the owner's ONE switch over everything visitors
// publish.
//
// A launch, a stocktake, a marketing reset: sometimes the shop's own boxes and
// pallets must be the only thing on the site, without deleting a single visitor
// listing. This screen is that switch. Pressing it hides every listing published
// by a user at once; pressing it again puts them all back.
//
// Two rules make it safe, and both live on the server, not here:
//   • a listing typed into this panel carries `createdByAdmin` and the sweep can
//     never touch it — the list at the bottom of the screen is that catalogue,
//     read-only, so the owner can see what stays BEFORE pressing anything;
//   • hiding is a flag (`adminHidden`), never a deletion — every listing and its
//     photos survive, and one restore brings the whole set back.
//
// The numbers come from /api/admin/listings/visibility, derived from the rows
// themselves, so the screen can never show a count the storefront disagrees with.

const STATUS_META = {
  approved: { label: 'На сайті', tone: 'done' },
  pending: { label: 'На перевірці', tone: 'new' },
  rejected: { label: 'Відхилено', tone: 'danger' },
}

// The automatic screening's own two values folded into the owner's two words.
const statusOf = (raw) => {
  const value = String(raw || 'approved')
  if (value === 'auto_approved') return 'approved'
  if (value === 'pending_review') return 'pending'
  return STATUS_META[value] ? value : 'approved'
}

function Chip({ label, tone = 'neutral' }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
        TONE_CLASSES[tone] || TONE_CLASSES.neutral
      }`}
    >
      {label}
    </span>
  )
}

function Stat({ label, value, hint, tone = 'text-text' }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">{label}</p>
      <p className={`mt-1.5 font-serif text-2xl font-extrabold tracking-tight ${tone}`}>{value}</p>
      {hint && <p className="mt-1 text-[11px] leading-relaxed text-text-muted">{hint}</p>}
    </div>
  )
}

/** The confirmation dialog — a decision about every visitor listing at once is
 *  never taken on a single click. */
function ConfirmSweep({ open, summary, busy, error, onCancel, onConfirm }) {
  useEffect(() => {
    if (!open) return undefined
    const handler = (event) => {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', handler)
    // The list behind the dialog must not scroll while the decision is open.
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', handler)
      document.body.style.overflow = previousOverflow
    }
  }, [open, busy, onCancel])

  if (!open) return null

  const hiding = summary.nextAction === 'hide'
  const count = summary.affected
  const listings = plural(count, 'об’явлення', 'об’явлення', 'об’явлень')

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sweep-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-text/40 p-4 backdrop-blur-sm sm:items-center"
      onClick={() => {
        if (!busy) onCancel()
      }}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-line bg-surface p-5 shadow-lift shadow-text/20 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
              hiding ? 'bg-text/5 text-text' : 'bg-buy/10 text-buy'
            }`}
          >
            <AdminIcon
              paths={
                hiding
                  ? ['M17.9 17.9A10 10 0 0 1 12 20a10 10 0 0 1-9-6', 'M2 2l20 20', 'M9.9 4.2A10 10 0 0 1 12 4a10 10 0 0 1 9 6 10 10 0 0 1-2.2 3.1']
                  : ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z']
              }
              className="h-5 w-5"
            />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">Підтвердження</p>
            <h2 id="sweep-title" className="mt-1 font-serif text-xl font-extrabold tracking-tight text-text">
              {hiding ? 'Приховати всі об’явлення користувачів?' : 'Повернути об’явлення користувачів?'}
            </h2>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-text">
          {hiding ? (
            <>
              З сайту зникнуть <strong>{count} {listings}</strong> користувачів: каталог, головна сторінка, пошук,
              обрані товари й сторінки цих об’явлень.
            </>
          ) : (
            <>
              На сайт повернуться <strong>{count} {listings}</strong>: вони знову з’являться в каталозі, на головній
              сторінці та в пошуку.
            </>
          )}
        </p>

        <p className="mt-3 rounded-xl border border-line bg-bg/60 px-3 py-2.5 text-xs leading-relaxed text-text-muted">
          <strong className="text-text">Ваші {summary.own} {plural(summary.own, 'позиція', 'позиції', 'позицій')}</strong>{' '}
          залишаться на місці — об’явлення, додані з цієї панелі, ця кнопка не чіпає. Нічого не видаляється: фото й
          описи зберігаються, і все можна повернути тією ж кнопкою.
        </p>

        {error && (
          <p className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            autoFocus
            className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text-muted transition-colors hover:border-text/30 hover:text-text disabled:opacity-50"
          >
            Скасувати
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || count === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-buy px-4 py-2.5 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-[.99] disabled:opacity-50"
          >
            {busy && (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            )}
            {hiding ? `Так, приховати ${count}` : `Так, повернути ${count}`}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ListingVisibilityPanel() {
  const [state, setState] = useState(null)
  const [ownListings, setOwnListings] = useState([])
  const [byCollection, setByCollection] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [result, setResult] = useState(null)

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const data = await fetchListingVisibility()
      setState(data.state)
      setOwnListings(data.ownListings)
      setByCollection(data.byCollection)
      setError('')
    } catch (err) {
      if (!silent) setError(err.message || 'Не вдалося завантажити стан об’явлень')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const summary = useMemo(() => listingVisibilitySummary(state), [state])
  const hiding = summary.nextAction === 'hide'

  async function runSweep() {
    setBusy(true)
    setActionError('')
    const action = summary.nextAction
    const expected = summary.affected
    try {
      const data = action === 'hide' ? await hideUserListings() : await restoreUserListings()
      setState(data.state)
      setResult({
        action,
        affected: data.affected || expected,
        at: new Date().toISOString(),
      })
      setDialogOpen(false)
      // The per-section numbers are not part of the sweep's answer, so they are
      // read again — silently, so the screen does not flicker.
      load({ silent: true })
    } catch (err) {
      setActionError(err.message || 'Не вдалося змінити видимість об’явлень')
    } finally {
      setBusy(false)
    }
  }

  const sections = byCollection
    .map((row) => ({ ...row, label: sectionByCollection(row.collection)?.label || row.collection }))
    .sort((a, b) => b.total - a.total)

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
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">Каталог</p>
            <h1 className="mt-1 font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
              Видимість об’явлень
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-muted">
              Одна кнопка прибирає з сайту все, що опублікували користувачі, і лишає тільки ваші позиції. Нічого не
              видаляється — об’явлення, фото й описи зберігаються, і все повертається тією ж кнопкою.
            </p>
          </div>
          <button
            type="button"
            onClick={() => load()}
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
                summary.sweepActive ? 'border-text/25 bg-text/5 text-text' : 'border-buy/30 bg-buy/10 text-buy'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${summary.sweepActive ? 'bg-text' : 'bg-buy'}`} />
              {summary.statusLabel}
            </span>
            {summary.sweepActive && summary.lastSweepAt && (
              <span className="text-xs text-text-muted">Приховано {dateTime(summary.lastSweepAt)}</span>
            )}
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[112px] animate-pulse rounded-2xl border border-line bg-surface" />
          ))}
        </div>
      )}

      {!loading && !error && (
        <>
          {/* The numbers, at a glance. */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Усіх об’явлень"
              value={summary.total}
              hint="У каталозі, разом із прихованими"
            />
            <Stat
              label="Ваші з панелі"
              value={summary.own}
              hint="Ця кнопка їх не чіпає"
              tone="text-buy"
            />
            <Stat
              label="Користувачів"
              value={summary.users}
              hint={
                summary.hidden
                  ? `${summary.visibleUsers} на сайті, ${summary.hidden} приховано`
                  : 'Усі зараз на сайті'
              }
            />
            <Stat
              label="Приховано зараз"
              value={summary.hidden}
              hint={summary.hidden ? 'Повертаються однією кнопкою' : 'Нічого не приховано'}
              tone={summary.hidden ? 'text-text' : 'text-text-muted'}
            />
          </div>

          {/* The switch itself. */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm shadow-text/5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-serif text-lg font-extrabold tracking-tight text-text">
                  {summary.sweepActive
                    ? 'Об’явлення користувачів зараз приховані'
                    : 'Приховати всі об’явлення користувачів'}
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">{summary.statusHint}</p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                  summary.sweepActive
                    ? 'border-text/20 bg-text/5 text-text'
                    : 'border-buy/25 bg-buy/10 text-buy'
                }`}
              >
                <AdminIcon
                  paths={
                    summary.sweepActive
                      ? ['M17.9 17.9A10 10 0 0 1 12 20a10 10 0 0 1-9-6', 'M2 2l20 20', 'M9.9 4.2A10 10 0 0 1 12 4a10 10 0 0 1 9 6 10 10 0 0 1-2.2 3.1']
                      : ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z']
                  }
                  className="h-3.5 w-3.5"
                />
                {summary.sweepActive ? 'Перемикач увімкнено' : 'Перемикач вимкнено'}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActionError('')
                  setDialogOpen(true)
                }}
                disabled={busy || summary.affected === 0}
                className={
                  hiding
                    ? 'inline-flex items-center gap-2 rounded-lg border border-text/25 bg-surface px-5 py-3 text-sm font-bold text-text transition-all hover:border-text/50 hover:bg-text/5 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50'
                    : 'inline-flex items-center gap-2 rounded-lg bg-buy px-5 py-3 text-sm font-bold text-white shadow-sm shadow-buy/25 transition-all hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50'
                }
              >
                <AdminIcon
                  paths={
                    hiding
                      ? ['M17.9 17.9A10 10 0 0 1 12 20a10 10 0 0 1-9-6', 'M2 2l20 20', 'M9.9 4.2A10 10 0 0 1 12 4a10 10 0 0 1 9 6 10 10 0 0 1-2.2 3.1']
                      : ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z']
                  }
                  className="h-4 w-4"
                />
                {summary.actionLabel}
              </button>

              <p className="text-xs leading-relaxed text-text-muted">
                {summary.affected > 0
                  ? `Торкнеться ${summary.affected} ${plural(
                      summary.affected,
                      'об’явлення',
                      'об’явлення',
                      'об’явлень',
                    )} користувачів · ваших ${summary.own} ${plural(
                      summary.own,
                      'позиція',
                      'позиції',
                      'позицій',
                    )} не зміниться`
                  : summary.sweepActive
                    ? 'Прихованих об’явлень немає'
                    : 'Об’явлень користувачів на сайті немає'}
              </p>
            </div>

            {/* The result of the last press, in the owner's words. */}
            {result && (
              <p
                className={`mt-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
                  result.action === 'hide'
                    ? 'border-text/20 bg-text/5 text-text'
                    : 'border-buy/25 bg-buy/10 text-buy'
                }`}
              >
                <AdminIcon paths={['M20 6 9 17l-5-5']} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {result.action === 'hide'
                    ? `Готово: ${result.affected} ${plural(
                        result.affected,
                        'об’явлення',
                        'об’явлення',
                        'об’явлень',
                      )} користувачів знято з сайту.`
                    : `Готово: ${result.affected} ${plural(
                        result.affected,
                        'об’явлення',
                        'об’явлення',
                        'об’явлень',
                      )} користувачів повернуто на сайт.`}{' '}
                  <span className="text-text-muted">О {dateTime(result.at)}</span>
                </span>
              </p>
            )}
          </section>

          {/* Where the visitor listings sit — one line per section. */}
          {sections.length > 0 && (
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm shadow-text/5 sm:p-6">
              <h2 className="font-serif text-lg font-extrabold tracking-tight text-text">
                Об’явлення користувачів за розділами
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-text-muted">
                Скільки об’явлень користувачів у кожному розділі й скільки з них зараз приховано.
              </p>
              <ul className="mt-4 divide-y divide-line">
                {sections.map((row) => (
                  <li key={row.collection} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0 truncate text-sm font-semibold text-text">{row.label}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-xs text-text-muted">
                        {row.hidden ? `${row.hidden} з ${row.total} приховано` : `${row.total} на сайті`}
                      </span>
                      <Chip
                        label={row.hidden === row.total ? 'Приховано' : row.hidden ? 'Частково' : 'Видно'}
                        tone={row.hidden === row.total ? 'neutral' : row.hidden ? 'progress' : 'done'}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* The owner's own catalogue — read-only, and the point of the switch:
              this is what stays on the site. */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm shadow-text/5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-serif text-lg font-extrabold tracking-tight text-text">
                  Ваші об’явлення — залишаються на сайті
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">
                  Додані з цієї панелі. Перемикач вище їх не приховує — ні зараз, ні після натискання.
                </p>
              </div>
              <Link
                to="/catalog"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
              >
                Відкрити каталог
                <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3.5 w-3.5" />
              </Link>
            </div>

            {ownListings.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-line bg-bg/60 px-4 py-6 text-center text-sm text-text-muted">
                Власних позицій у каталозі немає — усе, що зараз на сайті, опублікували користувачі.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {ownListings.map((item) => {
                  const status = statusOf(item.moderationStatus)
                  const meta = STATUS_META[status]
                  return (
                    <li key={`${item.collection}-${item.id}`} className="flex items-center gap-3 py-3">
                      <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-line bg-bg">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            width={44}
                            height={44}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="grid h-full w-full place-items-center text-text-muted">
                            <AdminIcon paths={['M3 5h18v14H3z', 'M3 15l5-5 4 4 3-3 6 6']} className="h-4 w-4" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <Link
                          to={`/admin/${item.collection}/${item.id}`}
                          className="block truncate text-sm font-semibold text-text transition-colors hover:text-primary"
                        >
                          {item.name || 'Без назви'}
                        </Link>
                        <span className="mt-0.5 block text-[11px] text-text-muted">
                          {sectionByCollection(item.collection)?.label || item.collection}
                          {item.price ? ` · ${money(item.price)}` : ''}
                          {item.createdAt ? ` · додано ${dateTime(item.createdAt)}` : ''}
                        </span>
                      </span>
                      <Chip label={meta.label} tone={meta.tone} />
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <ConfirmSweep
        open={dialogOpen}
        summary={summary}
        busy={busy}
        error={actionError}
        onCancel={() => {
          if (!busy) setDialogOpen(false)
        }}
        onConfirm={runSweep}
      />
    </div>
  )
}
