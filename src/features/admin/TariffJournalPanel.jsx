import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  adminFetchAudit,
  adminFetchNotifications,
  adminMarkNotificationRead,
} from '../../services/tariffsApi.js'
import { AdminIcon, TONE_CLASSES, chipTone, dateTime, plural } from './adminNav.js'
import StatusChip from '../../components/ui/StatusChip.jsx'
import { PageHead } from '../../components/layout/PageShell.jsx'

// «Журнал і повідомлення» — what happened with the money, and what the site
// wanted to tell the owner about it.
//
// Two lists, one screen, because they answer one question each:
//   • «Повідомлення» — the notices that also went to Telegram: a new order, a
//     receipt sent for review, an approval, a rejection, an expired package.
//     The same queue is visible here even when the bot is switched off, so no
//     event can be lost just because a phone was silent.
//   • «Журнал дій» — an append-only line for every decision: a package created,
//     priced or switched off, a receipt confirmed or refused, the bank details
//     changed, the bot reconfigured. Written by the server on the action itself,
//     so the journal cannot be edited from a browser.
//
// Both are reads plus one gentle write (mark a notice as read); nothing here can
// change an amount or an activation.

// The actions the server writes, in the owner's words. An unknown action is
// printed as it came instead of being hidden — a journal that drops lines is
// worse than one with a raw label.
const ACTION_LABELS = {
  tariff_order_created: 'Створено замовлення тарифу',
  tariff_receipt_uploaded: 'Покупець надіслав квитанцію',
  tariff_receipt_refused: 'Квитанцію відхилено перевіркою файлу',
  tariff_receipt_viewed: 'Відкрито квитанцію в панелі',
  tariff_order_paid: 'Оплату підтверджено, тариф активовано',
  tariff_order_rejected: 'Оплату відхилено',
  tariff_order_cancelled: 'Замовлення скасовано',
  tariff_order_subscription_missing: 'Оплату підтверджено, але пакет не знайдено',
  auto_pending: 'Автоперевірка: об’явлення на ручний розгляд',
  tariff_plan_created: 'Створено тарифний пакет',
  tariff_plan_updated: 'Змінено тарифний пакет',
  tariff_plan_disabled: 'Пакет знято з продажу',
  tariff_promotion_used: 'Використано VIP або ТОП',
  payment_settings_updated: 'Змінено реквізити оплати',
  telegram_settings_updated: 'Змінено налаштування Telegram',
  telegram_test_sent: 'Telegram: тест пройшов',
  telegram_test_failed: 'Telegram: тест не пройшов',
  telegram_queue_flushed: 'Telegram: чергу надіслано',
  telegram_message_requeued: 'Telegram: повторна відправка',
  telegram_skipped_replayed: 'Telegram: пропущені повідомлення повернуто в чергу',
}

const ACTION_TONE = {
  tariff_order_paid: 'done',
  tariff_order_rejected: 'danger',
  tariff_order_cancelled: 'muted',
  tariff_order_subscription_missing: 'danger',
  tariff_receipt_uploaded: 'new',
  tariff_receipt_refused: 'danger',
  tariff_receipt_viewed: 'muted',
  tariff_order_created: 'new',
  tariff_plan_updated: 'progress',
  tariff_plan_created: 'progress',
  tariff_plan_disabled: 'muted',
  telegram_test_failed: 'danger',
  payment_settings_updated: 'progress',
}

const NOTICE_TONE = {
  tariff_order: 'new',
  tariff_receipt: 'new',
  tariff_paid: 'done',
  tariff_rejected: 'danger',
  tariff_expired: 'muted',
  user_registered: 'progress',
}

export default function TariffJournalPanel() {
  const [notices, setNotices] = useState([])
  const [unread, setUnread] = useState(0)
  const [audit, setAudit] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState('')
  const [q, setQ] = useState('')
  const [onlyUnread, setOnlyUnread] = useState(false)

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const [noticeData, auditRows] = await Promise.all([
        adminFetchNotifications().catch(() => ({ notifications: [], unread: 0 })),
        adminFetchAudit().catch(() => []),
      ])
      setNotices(Array.isArray(noticeData?.notifications) ? noticeData.notifications : [])
      setUnread(Number(noticeData?.unread) || 0)
      setAudit(Array.isArray(auditRows) ? auditRows : [])
      setError('')
    } catch (err) {
      setError(String(err.message || err))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(null), 6000)
    return () => clearTimeout(timer)
  }, [notice])

  const shownNotices = useMemo(() => {
    const rows = onlyUnread ? notices.filter((row) => row.read !== true) : notices
    return rows.slice(0, 100)
  }, [notices, onlyUnread])

  const shownAudit = useMemo(() => {
    const term = q.trim().toLowerCase()
    const rows = term
      ? audit.filter((row) =>
          [ACTION_LABELS[row.action] || row.action, row.details, row.actorRole, row.entityId]
            .map((value) => String(value || '').toLowerCase())
            .some((value) => value.includes(term)),
        )
      : audit
    return rows.slice(0, 150)
  }, [audit, q])

  async function markRead(id) {
    setBusy(id)
    try {
      await adminMarkNotificationRead(id)
      setNotices((prev) => prev.map((row) => (String(row.id) === String(id) ? { ...row, read: true } : row)))
      setUnread((prev) => Math.max(0, prev - 1))
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  async function markAllRead() {
    const pending = notices.filter((row) => row.read !== true)
    if (!pending.length) return
    setBusy('all')
    try {
      for (const row of pending.slice(0, 40)) {
        // The server owns the flag; the panel only asks for each one in turn.
        // eslint-disable-next-line no-await-in-loop
        await adminMarkNotificationRead(row.id)
      }
      await load({ silent: true })
      setNotice({ tone: 'ok', text: 'Усі повідомлення позначено прочитаними.' })
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-3">
      <section className="ledger-panel p-3.5 sm:p-4">
        <PageHead
          kicker="Продажі сайту"
          title="Журнал і повідомлення"
          lead="Усі події з тарифами й оплатами: хто що зробив і коли. Повідомлення дублюють те, що надходить у Telegram — жодна квитанція не загубиться, навіть якщо бот вимкнено."
          aside={
            <>
              <StatusChip tone={unread ? 'gold' : 'neutral'} size="xs" dot>
                {unread
                  ? `${unread} ${plural(unread, 'непрочитане', 'непрочитані', 'непрочитаних')}`
                  : 'усе прочитано'}
              </StatusChip>
              <span className="text-[10.5px] text-text-muted">
                {audit.length} {plural(audit.length, 'запис у журналі', 'записи в журналі', 'записів у журналі')}
              </span>
              <button
                type="button"
                onClick={() => load()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
              >
                <AdminIcon paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']} className="h-3 w-3" />
                Оновити
              </button>
              <Link
                to="/admin/tariffs/orders"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
              >
                <AdminIcon name="card" className="h-3 w-3" />
                Оплати тарифів
              </Link>
            </>
          }
        />
      </section>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{error}</div>
      )}

      {notice && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[12.5px] ${
            notice.tone === 'err' ? 'border-danger/30 bg-danger/10 text-danger' : 'border-buy/25 bg-buy/10 text-buy'
          }`}
        >
          <AdminIcon
            paths={
              notice.tone === 'err'
                ? ['M12 9v4', 'M12 17h.01', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z']
                : ['M20 6 9 17l-5-5']
            }
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          <span className="flex-1">{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Закрити повідомлення"
            className="shrink-0 opacity-70 transition-opacity hover:opacity-100"
          >
            <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-3 xl:grid-cols-2">
          <div className="h-96 animate-pulse rounded-xl border border-line bg-surface" />
          <div className="h-96 animate-pulse rounded-xl border border-line bg-surface" />
        </div>
      ) : (
        <div className="grid gap-3 xl:grid-cols-2 xl:items-start">
          {/* ── Notices ─────────────────────────────────────────────────── */}
          <section className="ledger-panel min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Повідомлення</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOnlyUnread((prev) => !prev)}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors ${
                    onlyUnread
                      ? 'border-primary bg-primary text-white'
                      : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  Лише нові
                </button>
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={!unread || busy === 'all'}
                  className="rounded-lg border border-line bg-surface px-2 py-1 text-[10px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-40"
                >
                  Прочитати всі
                </button>
              </div>
            </div>

            {shownNotices.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-semibold text-text">Повідомлень немає</p>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-text-muted">
                  Тут з’являться нові замовлення, квитанції на перевірку, підтвердження оплат і завершення терміну
                  тарифів.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {shownNotices.map((row) => {
                  const isNew = row.read !== true
                  return (
                    <li key={row.id} className={`px-3 py-2.5 sm:px-4 ${isNew ? 'bg-primary/[0.035]' : ''}`}>
                      <div className="flex items-start gap-2">
                        <span
                          className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                            isNew ? 'bg-primary' : 'bg-text-muted/30'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className={`text-[13px] leading-tight ${isNew ? 'font-bold' : 'font-semibold'} text-text`}>
                              {row.title || 'Повідомлення'}
                            </p>
                            <StatusChip tone={chipTone(NOTICE_TONE[row.type] || 'neutral')} size="xs">
                              {row.type === 'tariff_receipt'
                                ? 'квитанція'
                                : row.type === 'tariff_paid'
                                  ? 'оплачено'
                                  : row.type === 'tariff_rejected'
                                    ? 'відмова'
                                    : row.type === 'tariff_expired'
                                      ? 'завершено'
                                      : row.type === 'user_registered'
                                        ? 'новий користувач'
                                        : 'замовлення'}
                            </StatusChip>
                          </div>
                          <p className="mt-0.5 whitespace-pre-line text-[11px] leading-snug text-text-muted">
                            {row.body}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span className="text-[10px] text-text-muted">{dateTime(row.createdAt)}</span>
                            {row.orderId && (
                              <Link
                                to="/admin/tariffs/orders"
                                className="text-[10px] font-bold text-primary hover:underline"
                              >
                                Відкрити замовлення
                              </Link>
                            )}
                            {isNew && (
                              <button
                                type="button"
                                onClick={() => markRead(row.id)}
                                disabled={busy === row.id}
                                className="text-[10px] font-bold text-text-muted hover:text-text disabled:opacity-50"
                              >
                                Позначити прочитаним
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* ── The journal ─────────────────────────────────────────────── */}
          <section className="ledger-panel min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Журнал дій</h2>
              <label className="relative w-full sm:w-52">
                <span className="sr-only">Пошук у журналі</span>
                <AdminIcon
                  paths={['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3']}
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
                />
                <input
                  type="search"
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                  placeholder="Дія, деталі, роль"
                  className="w-full rounded-lg border border-line bg-surface py-1 pl-7 pr-2 text-[11px] text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary"
                />
              </label>
            </div>

            {shownAudit.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-semibold text-text">Журнал порожній</p>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-text-muted">
                  {q
                    ? 'За цим запитом нічого не знайдено.'
                    : 'Перший запис з’явиться, коли ви зміните пакет, підтвердите оплату або зміните реквізити.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {shownAudit.map((row) => (
                  <li key={row.id} className="flex items-start gap-2 px-3 py-2 sm:px-4">
                    <span className="mt-0.5 shrink-0">
                      <span
                        className={`grid h-6 w-6 place-items-center rounded-md border text-[10px] font-bold ${
                          TONE_CLASSES[ACTION_TONE[row.action] || 'neutral'] || TONE_CLASSES.neutral
                        }`}
                      >
                        {String(row.actorRole || 's').slice(0, 1).toUpperCase()}
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-semibold leading-tight text-text">
                        {ACTION_LABELS[row.action] || row.action}
                      </p>
                      {row.details && (
                        <p className="mt-0.5 break-words text-[11px] leading-snug text-text-muted">{row.details}</p>
                      )}
                      <p className="mt-0.5 text-[10px] text-text-muted">
                        {dateTime(row.createdAt)} · {row.actorRole === 'admin' ? 'адміністратор' : row.actorRole || '—'}
                        {row.entity ? ` · ${row.entity}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
