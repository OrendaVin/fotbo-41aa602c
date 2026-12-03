import { useCallback, useEffect, useState } from 'react'
import StatusChip from '../../components/ui/StatusChip.jsx'
import {
  fetchTelegramErrors,
  fetchTelegramLog,
  flushTelegram,
  resendTelegramMessage,
} from '../../services/telegramAdminApi.js'
import { AdminIcon, dateTime } from './adminNav.js'

// ── ЖУРНАЛ ДОСТАВКИ TELEGRAM-БОТА ──────────────────────────────────────────
//
// Одне місце, де видно КОЖНЕ сповіщення, яке сайт вирішив надіслати: тип події,
// коли воно з'явилось, скільки разів бот намагався його віддати, чи Telegram
// підтвердив доставку і що саме відповів, якщо ні.
//
// Читає те, що вже записав сервер (`telegramNotification` — журнал, і
// `telegramErrorLog` — помилки). Нічого не рахує й не вигадує: рядок показує
// рівно свій стан, тому «мовчання» бота завжди має пояснення на екрані.
//
// СТАНИ, ЯКІ ВАРТО ЗНАТИ ВЛАСНИКУ:
//   надіслано   — Telegram підтвердив (у рядку лишається message id);
//   у черзі     — чекає наступного циклу надсилання (до 20 секунд);
//   повтор      — спроба не вдалась, бот спробує ще раз сам, із паузою;
//   помилка     — спроби вичерпано; «Ще раз» поставить повідомлення в чергу;
//   вимкнено    — цей тип сповіщень вимкнено перемикачем у налаштуваннях;
//   пропущено   — подія сталася, коли бот ще не мав токена або чату.
//
// ВЕРСТКА: жодної таблиці й жодної фіксованої ширини — на телефоні кожен рядок
// складається у стовпчик, тому горизонтальної прокрутки немає ні тут, ні на
// сторінці навколо.

const SELECT =
  'w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-[11.5px] font-semibold text-text outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15'

// Типи подій, які пише бот. Невідомий тип не ламає журнал — він показується
// своїм кодом, щоб новий тип було видно одразу після випуску.
const EVENT_LABELS = {
  vip_purchase: { emoji: '👑', label: 'VIP-розміщення' },
  top_purchase: { emoji: '🚀', label: 'ТОП-розміщення' },
  listing_boost: { emoji: '🔼', label: 'Підняття в ТОП' },
  balance_topup: { emoji: '💰', label: 'Поповнення балансу' },
  user_registered: { emoji: '🆕', label: 'Новий користувач' },
  banner_purchase: { emoji: '🖼️', label: 'Рекламний банер' },
  banner_order: { emoji: '📥', label: 'Замовлення Тов-баннера' },
  banner_receipt: { emoji: '📎', label: 'Квитанція банера' },
  banner_expired: { emoji: '⌛', label: 'Строк банера минув' },
  tariff_order: { emoji: '🧾', label: 'Замовлення тарифу' },
  tariff_receipt: { emoji: '📎', label: 'Квитанція' },
  tariff_paid: { emoji: '✅', label: 'Оплату підтверджено' },
  tariff_rejected: { emoji: '⛔', label: 'Оплату відхилено' },
  tariff_expired: { emoji: '⌛', label: 'Тариф завершився' },
  connection_test: { emoji: '🔌', label: 'Перевірка з’єднання' },
}

const STATUS_LABELS = {
  queued: 'у черзі',
  sending: 'надсилається',
  retry: 'повтор',
  sent: 'надіслано',
  failed: 'помилка',
  muted: 'вимкнено',
  skipped: 'пропущено',
}

const STATUS_TONES = {
  queued: 'neutral',
  sending: 'neutral',
  retry: 'warn',
  sent: 'buy',
  failed: 'danger',
  muted: 'neutral',
  skipped: 'info',
}

const STATUS_FILTERS = [
  { value: '', label: 'Усі стани' },
  { value: 'sent', label: 'Надіслано' },
  { value: 'queued', label: 'У черзі' },
  { value: 'retry', label: 'Повтор' },
  { value: 'failed', label: 'Помилка' },
  { value: 'muted', label: 'Вимкнено' },
  { value: 'skipped', label: 'Пропущено' },
]

const TYPE_FILTERS = Object.entries(EVENT_LABELS).map(([value, meta]) => ({
  value,
  label: `${meta.emoji} ${meta.label}`,
}))

const eventOf = (type) => {
  const key = String(type || '')
  const meta = EVENT_LABELS[key]
  if (meta) return meta
  return { emoji: '🔔', label: key ? key.replace(/_/g, ' ') : 'Сповіщення' }
}

const statusLabel = (status) => STATUS_LABELS[String(status || '')] || 'невідомо'

/** «3 спроби» — читабельне число замість цифри без пояснення. */
const attemptsLabel = (value) => {
  const count = Number(value) || 0
  if (!count) return 'без спроб'
  const word = count === 1 ? 'спроба' : count < 5 ? 'спроби' : 'спроб'
  return `${count} ${word}`
}

/**
 * `initialLog` / `initialErrors` let the screen be drawn from an already-known
 * answer (a server render, a preview, a check) instead of its loading skeleton.
 * In the panel they are unused: there the journal is always read live.
 */
export default function TelegramNotifyLog({
  onChanged,
  refreshKey = 0,
  className = '',
  initialLog = null,
  initialErrors = null,
}) {
  const [log, setLog] = useState(initialLog)
  const [errors, setErrors] = useState(Array.isArray(initialErrors) ? initialErrors : [])
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [loading, setLoading] = useState(!initialLog)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [logData, errorData] = await Promise.all([
        fetchTelegramLog({ status: statusFilter, eventType: typeFilter, limit: 60 }),
        fetchTelegramErrors(12).catch(() => null),
      ])
      setLog(logData || null)
      setErrors(Array.isArray(errorData?.rows) ? errorData.rows : [])
      setError('')
    } catch (err) {
      setError(String(err.message || err))
    } finally {
      setLoading(false)
    }
  }, [statusFilter, typeFilter])

  useEffect(() => {
    load()
  }, [load])

  // A save, a test or a flush on the screen above changes what the journal will
  // say next — so it is re-read, not guessed.
  useEffect(() => {
    if (!refreshKey) return
    load()
  }, [refreshKey, load])

  // The sender on the server works in the background, so a log drawn once goes
  // stale on its own. While the panel is open and visible it is re-read every
  // half minute — the list never freezes on «у черзі» after the message left.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden) return
      load()
    }, 30_000)
    return () => clearInterval(timer)
  }, [load])

  async function resend(row) {
    setBusy(String(row.id))
    setNotice('')
    try {
      await resendTelegramMessage(row.id)
      // «Ще раз» means NOW, not at the next nineteen-second tick: the row is
      // drained at once. `all: false` keeps the other failures where they are,
      // so one resend never becomes a burst of messages.
      const summary = await flushTelegram({ all: false }).catch(() => null)
      const delivered = Number(summary?.sent) > 0
      setNotice(
        delivered
          ? 'Повідомлення надіслано — перевірте Telegram.'
          : 'Повідомлення поставлено в чергу — бот спробує ще раз автоматично.'
      )
      await load()
      onChanged?.()
    } catch (err) {
      setError(String(err.message || err))
    } finally {
      setBusy('')
    }
  }

  const rows = Array.isArray(log?.rows) ? log.rows : []
  const counts = log?.counts || {}
  const total = Number(log?.total) || 0
  const shown = rows.length

  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Журнал доставки</h2>
          <p className="mt-0.5 text-[10.5px] leading-snug text-text-muted">
            Кожне сповіщення, яке сайт вирішив надіслати — разом зі станом і відповіддю Telegram.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
        >
          <AdminIcon paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']} className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Оновити
        </button>
      </div>

      <ul className="mt-2.5 flex flex-wrap gap-1.5">
        {[
          { key: 'sent', label: 'надіслано', tone: 'buy' },
          { key: 'queued', label: 'у черзі', tone: 'neutral' },
          { key: 'retry', label: 'повтор', tone: 'warn' },
          { key: 'failed', label: 'помилка', tone: 'danger' },
          { key: 'muted', label: 'вимкнено', tone: 'neutral' },
          { key: 'skipped', label: 'пропущено', tone: 'info' },
        ].map((cell) => (
          <li key={cell.key}>
            <StatusChip tone={cell.tone} size="xs">
              {Number(counts[cell.key]) || 0} {cell.label}
            </StatusChip>
          </li>
        ))}
        <li>
          <StatusChip tone="neutral" size="xs">
            усього {total}
          </StatusChip>
        </li>
      </ul>

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <label className="min-w-0">
          <span className="block text-[9.5px] font-bold uppercase tracking-[0.12em] text-text-muted">Стан</span>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={`${SELECT} mt-0.5`}
          >
            {STATUS_FILTERS.map((option) => (
              <option key={option.value || 'all'} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="block text-[9.5px] font-bold uppercase tracking-[0.12em] text-text-muted">Подія</span>
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className={`${SELECT} mt-0.5`}
          >
            <option value="">Усі події</option>
            {TYPE_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p className="mt-2 break-words rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-[11px] text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-2 break-words rounded-lg border border-buy/25 bg-buy/10 px-2.5 py-1.5 text-[11px] text-buy">
          {notice}
        </p>
      )}

      {loading && !log ? (
        <div className="mt-2.5 space-y-1.5">
          <div className="h-14 animate-pulse rounded-lg border border-line bg-bg/60" />
          <div className="h-14 animate-pulse rounded-lg border border-line bg-bg/60" />
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-2.5 rounded-lg border border-line bg-bg/60 px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted">
          {statusFilter || typeFilter
            ? 'За цим фільтром записів немає. Змініть стан або подію.'
            : 'Журнал порожній. Перший рядок з’явиться, щойно на сайті станеться подія з тих, що видно вище.'}
        </p>
      ) : (
        <>
          <ol className="mt-2.5 max-h-[26rem] space-y-1.5 overflow-y-auto pr-0.5">
            {rows.map((row) => {
              const event = eventOf(row.eventType)
              const sent = String(row.status) === 'sent'
              return (
                <li key={row.id} className="min-w-0 rounded-lg border border-line bg-bg/60 px-2.5 py-2">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                    <StatusChip tone={STATUS_TONES[row.status] || 'neutral'} size="xs">
                      {statusLabel(row.status)}
                    </StatusChip>
                    <span className="min-w-0 break-words text-[11.5px] font-bold leading-tight text-text">
                      {event.emoji} {event.label}
                    </span>
                    <span className="text-[10px] tabular-nums text-text-muted">
                      {dateTime(row.sentAt || row.createdAt)}
                    </span>
                  </div>

                  <p className="mt-1 whitespace-pre-line break-words text-[11px] leading-snug text-text line-clamp-3">
                    {row.text || row.title || '—'}
                  </p>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-text-muted">
                    <span>{attemptsLabel(row.attempts)}</span>
                    {row.telegramMessageId && <span className="tabular-nums">id {row.telegramMessageId}</span>}
                    {row.orderId && <span className="break-all">замовлення {row.orderId}</span>}
                    {row.receiptId && <span>квитанція</span>}
                    {!sent && (
                      <button
                        type="button"
                        onClick={() => resend(row)}
                        disabled={busy === String(row.id)}
                        className="ml-auto shrink-0 rounded-md border border-line bg-surface px-2 py-0.5 text-[10px] font-bold text-primary transition-colors hover:border-primary/40 disabled:opacity-50"
                      >
                        {busy === String(row.id) ? '…' : 'Ще раз'}
                      </button>
                    )}
                  </div>

                  {row.lastError && (
                    <p className="mt-1 break-words text-[10px] leading-snug text-danger">{row.lastError}</p>
                  )}
                </li>
              )
            })}
          </ol>
          {total > shown && (
            <p className="mt-1.5 text-[10px] text-text-muted">
              Показано останні {shown} із {total}. Звужте фільтр, щоб побачити інші.
            </p>
          )}
        </>
      )}

      {errors.length > 0 && (
        <details className="mt-2.5 rounded-lg border border-line bg-bg/60 px-2.5 py-2">
          <summary className="cursor-pointer text-[11px] font-bold text-text">
            Журнал помилок надсилання ({errors.length})
          </summary>
          <ol className="mt-1.5 space-y-1">
            {errors.map((row) => (
              <li key={row.id} className="min-w-0 border-t border-line pt-1 first:border-t-0 first:pt-0">
                <p className="flex flex-wrap items-center gap-x-1.5 text-[10px] text-text-muted">
                  <span className="font-bold text-text">{eventOf(row.eventType).label}</span>
                  <span className="tabular-nums">{dateTime(row.at)}</span>
                  <span>{attemptsLabel(row.attempt)}</span>
                </p>
                <p className="break-words text-[10.5px] leading-snug text-danger">{row.error || '—'}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  )
}
