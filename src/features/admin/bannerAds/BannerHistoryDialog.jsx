// ── «ІСТОРІЯ БАНЕРА» — what happened to one banner, in the owner's words ────
//
// The list gives every banner a row; this dialog answers the question that comes
// next, usually years later and usually from an advertiser: «коли ви зняли мій
// банер і хто це зробив?».
//
// WHERE THE LINES COME FROM. The server writes one entry per move into
// `db.json` → `bannerHistory` (server-banner-form.js → `actOnBanner`,
// `sweepExpiredBanners`, and the save path), and `/api/banner-form/banners/:id/
// history` returns them newest first. NOTHING IS WRITTEN HERE: a change log the
// screen could edit would not be a log. Nothing is invented either — an empty
// answer is printed as an empty history, not as a plausible fake one.
//
// WHAT EACH LINE SHOWS
//   the word of the move («Опубліковано», «Призупинено», «Строк показу минув»);
//   when, and by whom (an administrator or the system's own sweep);
//   the two states it connected («Чернетка → Активний»), when they differ;
//   every field that really changed, old → new, with dates and prices written
//   the way the rest of the panel writes them, and the picture replaced by the
//   words «завантажене зображення» (an address is not a fact an owner reads).
//
// THE DIALOG BEHAVES LIKE A DIALOG. Escape closes it, a click on the dark
// backdrop closes it, the close button is focused when it opens, the page behind
// it does not scroll, and the list is the only thing that scrolls. On a phone it
// becomes a full-width sheet.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadBannerHistory } from '../../../services/bannerFormApi.js'
import StatusChip from '../../../components/ui/StatusChip.jsx'
import { AdminIcon, ICONS } from '../adminNav.js'
import {
  bannerPageOf,
  bannerPlaceOf,
  bannerRowState,
  historyActor,
  historyMoment,
  historyRows,
  historyStatusLine,
  historyTimeline,
  historyTitle,
  historyTone,
} from './bannerStatusActions.js'
import {
  BTN_GHOST,
  EYEBROW,
  HEAD_TITLE,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
  TAB_OFF,
  TAB_ON,
} from './bannerAdsUi.js'

/** The cross of the close button — a control, so it is not in the nav icon set. */
const CLOSE_ICON = ['M6 6l12 12', 'M18 6 6 18']

/** «Записів: 4» — «запис / записи / записів», written the way Ukrainian counts. */
function entriesLabel(count) {
  const value = Math.abs(Number(count) || 0)
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return 'запис'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'записи'
  return 'записів'
}

/** The dialog refuses nothing: a failed read says so and offers «Спробувати ще». */
function friendlyHistoryError(error) {
  if (error?.status === 401) return 'Сесія панелі завершилася — увійдіть у панель ще раз.'
  const raw = String(error?.message || '')
  if (/Failed to fetch|NetworkError/i.test(raw)) {
    return 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.'
  }
  return raw || 'Не вдалося прочитати історію банера.'
}

/** The dot of a timeline step, per the entry's own tone. */
const STEP_DOT = {
  buy: 'bg-buy',
  gold: 'bg-gold',
  warn: 'bg-warn',
  danger: 'bg-danger',
  neutral: 'bg-pewter',
}

/**
 * The banner's story in one line: «Створено · Опубліковано · Показ розпочато ·
 * Показ завершиться». Built from the very entries printed below it — plus the
 * one step the server says is still ahead — so the line and the log can never
 * tell two different stories.
 *
 * A step that has not happened yet is drawn hollow: a promise of the clock, not
 * a fact. Nothing is drawn at all when the banner has done nothing.
 */
export function BannerTimeline({ steps = [] }) {
  if (!steps.length) return null
  return (
    <ol
      aria-label="Хронологія банера"
      data-timeline={steps.length}
      className="flex flex-wrap items-center gap-x-1 gap-y-1 text-[10px] leading-snug"
    >
      {steps.map((step, index) => (
        <li key={step.id} className="flex min-w-0 items-center gap-1">
          {index ? <span aria-hidden="true" className="h-px w-2.5 shrink-0 bg-line-dark" /> : null}
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              step.pending ? 'border border-pewter/60' : STEP_DOT[step.tone] || STEP_DOT.neutral
            }`}
          />
          <span
            className={
              step.pending
                ? 'truncate font-semibold text-pewter'
                : 'truncate font-bold text-white/90'
            }
          >
            {step.label}
          </span>
          {step.moment ? (
            <span className="shrink-0 tabular-nums text-pewter/70">{step.moment}</span>
          ) : null}
        </li>
      ))}
    </ol>
  )
}

/** One line of the log: the move, when, the changes — separated by a hairline. */
function HistoryEntry({ entry }) {
  const changes = historyRows(entry)
  const statusLine = historyStatusLine(entry)
  return (
    <li className="border-b border-line-dark/70 px-3 py-2 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <StatusChip tone={historyTone(entry)} size="xs">
            {historyTitle(entry)}
          </StatusChip>
          {statusLine ? (
            <span className="text-[10.5px] font-semibold text-pewter">{statusLine}</span>
          ) : null}
        </div>
        <p className="shrink-0 text-[10px] tabular-nums text-pewter">
          {historyMoment(entry)}
          <span className="mx-1 text-pewter/50">·</span>
          {historyActor(entry)}
        </p>
      </div>

      {changes.length ? (
        <dl className="mt-1 grid gap-x-3 gap-y-0.5 sm:grid-cols-2">
          {changes.map((change) => (
            <div key={change.field} className="flex min-w-0 items-baseline gap-1 text-[10.5px]">
              <dt className="shrink-0 text-pewter">{change.label}:</dt>
              <dd className="min-w-0 truncate text-white">
                <span className="text-pewter/80 line-through decoration-pewter/40">
                  {change.from}
                </span>
                <span aria-hidden="true" className="mx-1 text-gold">
                  →
                </span>
                <span className="font-semibold">{change.to}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-0.5 text-[10.5px] text-pewter">
          Значення не змінилися — записано сам факт дії.
        </p>
      )}

      {entry?.note && String(entry.note).trim() !== historyTitle(entry) ? (
        <p className="mt-0.5 text-[10px] leading-snug text-pewter/85">{entry.note}</p>
      ) : null}
    </li>
  )
}

/**
 * The log itself, as markup — exported so the acceptance check can print real
 * history entries (`scripts/banner-list-actions-check.mjs`) without driving a
 * fetch. The dialog is the only screen that mounts it in the panel.
 */
export function BannerHistoryList({ entries = [] }) {
  return (
    <ul>
      {entries.map((entry) => (
        <HistoryEntry key={entry.id} entry={entry} />
      ))}
    </ul>
  )
}

export default function BannerHistoryDialog({ banner, onClose }) {
  const closeRef = useRef(null)
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [onlyMoves, setOnlyMoves] = useState(false)

  const bannerId = String(banner?.id || '')
  const state = useMemo(() => bannerRowState(banner || {}, Date.now()), [banner])
  const page = useMemo(() => bannerPageOf(banner || {}), [banner])
  // The milestones of this banner, from the entries the dialog is showing: one
  // source for the line and the log, so they can never disagree.
  const timeline = useMemo(
    () => historyTimeline(entries, { banner: banner || {} }),
    [entries, banner]
  )

  // ── The one read ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!bannerId) return undefined
    let alive = true
    setLoading(true)
    setError('')
    loadBannerHistory(bannerId)
      .then((data) => {
        if (!alive) return
        setEntries(Array.isArray(data?.history) ? data.history : [])
      })
      .catch((failure) => {
        if (!alive) return
        setEntries([])
        setError(friendlyHistoryError(failure))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [bannerId, attempt])

  // ── Behaving like a dialog ─────────────────────────────────────────────
  const close = useCallback(() => onClose?.(), [onClose])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        close()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [close])

  useEffect(() => {
    closeRef.current?.focus()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  const shown = onlyMoves
    ? entries.filter((entry) => ['publish', 'pause', 'resume', 'unpublish', 'expired'].includes(String(entry.action || '')))
    : entries

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={close}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="banner-history-title"
        onClick={(event) => event.stopPropagation()}
        className={`${PANEL} flex max-h-[92vh] w-full flex-col overflow-hidden rounded-b-none sm:max-w-2xl sm:rounded-xl`}
      >
        {/* ── The head: which banner, in what state, since when ─────────── */}
        <header className={PANEL_HEAD}>
          <div className="min-w-0">
            <p className={EYEBROW}>Банерна реклама · Історія</p>
            <h2 id="banner-history-title" className={HEAD_TITLE}>
              {String(banner?.title || '').trim() || 'Без назви'}
            </h2>
            <p className="mt-0.5 text-[10.5px] leading-snug text-pewter">
              {bannerPlaceOf(banner || {})}
              {page.path ? ` · ${page.name}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <StatusChip tone={state.tone} size="xs" dot>
              {state.label}
            </StatusChip>
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              aria-label="Закрити історію"
              className={BTN_GHOST}
            >
              <AdminIcon paths={CLOSE_ICON} className="h-3.5 w-3.5" />
              Закрити
            </button>
          </div>
        </header>

        {/* ── What the banner is, in two facts the owner checks first ───── */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line-dark px-3 py-1.5 text-[10.5px] text-pewter">
          <span>
            Строк: <span className="text-white">{state.schedule}</span>
          </span>
          <span className="text-pewter/50">·</span>
          <span>
            {loading
              ? 'читаємо історію…'
              : `${entries.length} ${entriesLabel(entries.length)} в історії`}
          </span>
          <div className="ml-auto flex items-center gap-1" role="group" aria-label="Що показувати">
            <button
              type="button"
              onClick={() => setOnlyMoves(false)}
              aria-pressed={!onlyMoves}
              className={onlyMoves ? TAB_OFF : TAB_ON}
            >
              Усі
            </button>
            <button
              type="button"
              onClick={() => setOnlyMoves(true)}
              aria-pressed={onlyMoves}
              className={onlyMoves ? TAB_ON : TAB_OFF}
            >
              Лише публікації
            </button>
          </div>
        </div>

        {/* ── The story in one line ───────────────────────────────────────
            The log below is the full truth and reads like a log. This band
            answers the first question — «що з ним сталося і в якому порядку?» —
            without reading twenty rows, and its steps ARE those rows: the
            earliest entry of each action, plus the transition the server says is
            still ahead (drawn hollow). */}
        {!loading && !error ? timeline.length ? (
          <div className="border-b border-line-dark bg-graphite/30 px-3 py-1.5">
            <BannerTimeline steps={timeline} />
          </div>
        ) : null : null}

        {/* ── The log itself — the only thing that scrolls ──────────────── */}
        <div className={`${PANEL_BODY} min-h-0 flex-1 overflow-y-auto px-0 py-0`}>
          {loading ? (
            <p className="px-3 py-4 text-[11.5px] text-pewter">Читаємо історію банера…</p>
          ) : null}

          {error ? (
            <div className="flex flex-wrap items-center gap-2 px-3 py-3">
              <p className="min-w-0 flex-1 text-[11px] font-semibold leading-snug text-champagne">
                {error}
              </p>
              <button
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
                className={TAB_ON}
              >
                Спробувати ще
              </button>
            </div>
          ) : null}

          {!loading && !error && shown.length ? <BannerHistoryList entries={shown} /> : null}

          {!loading && !error && !shown.length ? (
            <div className="px-3 py-4 text-center">
              <span className="mx-auto grid h-9 w-9 place-items-center rounded-xl bg-gold/10 text-gold">
                <AdminIcon paths={ICONS.journal} className="h-4 w-4" />
              </span>
              <p className="mt-2 text-[11.5px] font-bold text-white">
                {onlyMoves ? 'Публікацій ще не було' : 'Історія ще порожня'}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-[10.5px] leading-relaxed text-pewter">
                {onlyMoves
                  ? 'Цей банер ще жодного разу не публікували — покажіть усі записи, щоб побачити зміни.'
                  : 'Кожна дія з банером — збереження, публікація, пауза, зняття, кінець строку — записується сюди сама, із часом і тим, що саме змінилося.'}
              </p>
            </div>
          ) : null}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line-dark bg-graphite/40 px-3 py-1.5">
          <p className="text-[10px] leading-snug text-pewter">
            Записи не редагуються й не видаляються — історія лишається навіть після зняття з
            публікації.
          </p>
        </footer>
      </div>
    </div>
  )
}
