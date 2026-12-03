import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  listTopupRequests,
  approveTopupRequest,
  rejectTopupRequest,
  getTopupSettingsAdmin,
  saveTopupSettings,
} from '../../services/walletApi.js'
import { money, topupRequestStatus, isOpenTopupRequest } from '../../lib/wallet.js'
import { formatDateTimeUk } from '../../lib/format.js'
import { AdminIcon, TONE_CLASSES, plural } from './adminNav.js'

// «Заявки на поповнення» — the money that comes IN.
//
// A top-up is a real transfer to the shop's card, so nothing is credited by the
// site itself: the visitor transfers the sum, says they paid, and the owner
// checks the bank statement and confirms. This screen is that check — the queue
// of requests, the card the money goes to, and the two buttons that decide.
//
// Approving is the ONLY way money appears on a balance (see
// /api/admin/topup-requests/:id/approve in server.js): the amount and the bonus
// come from the stored request, so the panel cannot invent a sum.

const TONE_CLASSES_LOCAL = TONE_CLASSES

const inputClass =
  'mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15'

const labelClass = 'block text-sm font-semibold text-text'

const FILTERS = [
  { id: 'open', label: 'Чекають рішення' },
  { id: 'approved', label: 'Зараховані' },
  { id: 'rejected', label: 'Відхилені' },
  { id: 'all', label: 'Усі' },
]

function Chip({ label, tone = 'neutral' }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
        TONE_CLASSES_LOCAL[tone] || TONE_CLASSES_LOCAL.neutral
      }`}
    >
      {label}
    </span>
  )
}

function StatTile({ label, value, hint, tone = 'neutral' }) {
  const accent =
    tone === 'wait'
      ? 'border-primary/30 bg-primary/5'
      : tone === 'money'
        ? 'border-buy/30 bg-buy/5'
        : 'border-line bg-surface'
  return (
    <div className={`rounded-2xl border p-4 ${accent}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">{label}</p>
      <p className="mt-1.5 font-serif text-xl font-extrabold leading-tight tracking-tight text-text">
        {value}
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-text-muted">{hint}</p>
    </div>
  )
}

export default function TopupRequestsPanel() {
  const [requests, setRequests] = useState([])
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filter, setFilter] = useState('open')
  const [busyId, setBusyId] = useState('')
  const [rejectingId, setRejectingId] = useState('')
  const [rejectNote, setRejectNote] = useState('')

  // The requisites form — the card every visitor transfers to.
  const [form, setForm] = useState({ cardNumber: '', cardHolder: '', bank: '', instructions: '', note: '', enabled: true })
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsError, setSettingsError] = useState('')

  const reload = useCallback(() => {
    setLoading(true)
    Promise.all([listTopupRequests(), getTopupSettingsAdmin()])
      .then(([rows, card]) => {
        setRequests(Array.isArray(rows) ? rows : [])
        setSettings(card || null)
        setForm({
          cardNumber: card?.cardNumber || '',
          cardHolder: card?.cardHolder || '',
          bank: card?.bank || '',
          instructions: card?.instructions || '',
          note: card?.note || '',
          enabled: card?.enabled !== false,
        })
        setError('')
      })
      .catch((err) => setError(String(err.message || err)))
      .finally(() => setLoading(false))
  }, [])

  useEffect(reload, [reload])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 7000)
    return () => clearTimeout(timer)
  }, [notice])

  const open = useMemo(() => requests.filter(isOpenTopupRequest), [requests])
  const approved = useMemo(
    () => requests.filter((row) => row.status === 'approved'),
    [requests]
  )

  const shown = useMemo(() => {
    if (filter === 'open') return open
    if (filter === 'all') return requests
    return requests.filter((row) => row.status === filter)
  }, [requests, open, filter])

  const waitingSum = open.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
  const approvedSum = approved.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
  const bonusSum = approved.reduce((sum, row) => sum + (Number(row.bonus) || 0), 0)

  const set = (name) => (event) => setForm((prev) => ({ ...prev, [name]: event.target.value }))

  async function approve(request) {
    setBusyId(request.id)
    try {
      const result = await approveTopupRequest(request.id)
      setNotice(
        `Зараховано ${money(request.amount)}${
          Number(request.bonus) > 0 ? ` + бонус ${money(request.bonus)}` : ''
        } на баланс ${request.userName || request.userEmail || 'покупця'}.${
          result?.paidOrder
            ? ` Замовлення ${result.request?.paidOrderNumber || ''} оплачено з балансу автоматично.`
            : ''
        }`
      )
      reload()
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusyId('')
  }

  async function reject(request) {
    setBusyId(request.id)
    try {
      await rejectTopupRequest(request.id, rejectNote)
      setNotice('Заявку відхилено — гроші не зараховано, покупець бачить причину.')
      setRejectingId('')
      setRejectNote('')
      reload()
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusyId('')
  }

  async function saveSettings(event) {
    event.preventDefault()
    setSettingsError('')
    setSavingSettings(true)
    try {
      const saved = await saveTopupSettings(form)
      setSettings(saved)
      setNotice('Реквізити збережено — покупці бачать нову картку одразу.')
    } catch (err) {
      setSettingsError(String(err.message || err))
    }
    setSavingSettings(false)
  }

  return (
    <div className="space-y-5">
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <Link to="/admin" className="transition-colors hover:text-primary">
          Панель
        </Link>
        <span className="text-text-muted/40">/</span>
        <span>Замовлення та оплата</span>
        <span className="text-text-muted/40">/</span>
        <span className="font-semibold text-text">Заявки на поповнення</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            Заявки на поповнення
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            Покупці переводять гроші на вашу картку, а ви підтверджуєте надходження — і сума з
            бонусом з’являється на балансі. Без вашого підтвердження баланс не змінюється.
          </p>
          <p className="mt-2 text-xs text-text-muted">
            {loading
              ? 'Завантаження…'
              : `${open.length} ${plural(open.length, 'заявка чекає', 'заявки чекають', 'заявок чекають')} рішення`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/promotions/settings"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="promote" className="h-4 w-4" />
            Бонус за поповнення
          </Link>
          <Link
            to="/admin/walletTransactions"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="orders" className="h-4 w-4" />
            Історія балансу
          </Link>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          {notice}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile
          label="Чекають рішення"
          value={loading ? '…' : `${open.length}`}
          hint={loading ? 'Завантаження…' : open.length ? `На суму ${money(waitingSum)}` : 'Черга порожня'}
          tone="wait"
        />
        <StatTile
          label="Зараховано всього"
          value={loading ? '…' : money(approvedSum)}
          hint={
            loading
              ? 'Завантаження…'
              : `${approved.length} ${plural(approved.length, 'поповнення', 'поповнення', 'поповнень')} підтверджено`
          }
          tone="money"
        />
        <StatTile
          label="Бонусів разом із поповненнями"
          value={loading ? '…' : money(bonusSum)}
          hint="Бонуси за акціями, зараховані разом із переказами"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[380px_1fr] lg:items-start">
        {/* The card the money goes to */}
        <form onSubmit={saveSettings} className="rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:sticky lg:top-4">
          <h2 className="font-serif text-base font-bold text-text">Картка для поповнення</h2>
          <p className="mt-1 text-xs leading-relaxed text-text-muted">
            Ці реквізити покупець бачить у кабінеті, коли поповнює баланс. Перевірте номер — гроші
            підуть саме на цю картку.
          </p>

          <label htmlFor="topup-card" className={`${labelClass} mt-4`}>
            Номер картки
          </label>
          <input
            id="topup-card"
            value={form.cardNumber}
            onChange={set('cardNumber')}
            placeholder="5355 5714 1684 1005"
            inputMode="numeric"
            className={`${inputClass} font-mono tracking-[0.06em]`}
          />

          <label htmlFor="topup-holder" className={`${labelClass} mt-3`}>
            Отримувач
          </label>
          <input
            id="topup-holder"
            value={form.cardHolder}
            onChange={set('cardHolder')}
            placeholder="Market"
            className={inputClass}
          />

          <label htmlFor="topup-bank" className={`${labelClass} mt-3`}>
            Банк (необов’язково)
          </label>
          <input
            id="topup-bank"
            value={form.bank}
            onChange={set('bank')}
            placeholder="monobank"
            className={inputClass}
          />

          <label htmlFor="topup-instructions" className={`${labelClass} mt-3`}>
            Інструкція для покупця
          </label>
          <textarea
            id="topup-instructions"
            rows={5}
            value={form.instructions}
            onChange={set('instructions')}
            placeholder="1. Перекажіть суму на картку вище…"
            className={inputClass}
          />
          <p className="mt-1 text-[11px] text-text-muted">
            Кожен рядок — окремий крок зі своїм номером.
          </p>

          <label htmlFor="topup-note" className={`${labelClass} mt-3`}>
            Примітка під реквізитами
          </label>
          <textarea
            id="topup-note"
            rows={2}
            value={form.note}
            onChange={set('note')}
            placeholder="Зазвичай перевіряємо протягом кількох годин…"
            className={inputClass}
          />

          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-bg/60 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-text">Поповнення відкрите</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-text-muted">
                {form.enabled
                  ? 'Покупці можуть створювати заявки на поповнення.'
                  : 'Форма поповнення показує, що воно тимчасово недоступне.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.enabled}
              aria-label="Поповнення відкрите"
              onClick={() => setForm((prev) => ({ ...prev, enabled: !prev.enabled }))}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                form.enabled ? 'bg-buy' : 'bg-text-muted/30'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  form.enabled ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          {settingsError && (
            <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {settingsError}
            </p>
          )}

          <button
            type="submit"
            disabled={savingSettings}
            className="mt-4 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
          >
            {savingSettings ? 'Зберігаємо…' : 'Зберегти реквізити'}
          </button>

          {settings?.updatedAt && (
            <p className="mt-2 text-center text-[11px] text-text-muted">
              Оновлено {formatDateTimeUk(settings.updatedAt)}
            </p>
          )}
        </form>

        {/* The queue */}
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((item) => {
              const active = filter === item.id
              const count =
                item.id === 'open'
                  ? open.length
                  : item.id === 'all'
                    ? requests.length
                    : requests.filter((row) => row.status === item.id).length
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={active}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-primary bg-primary text-white'
                      : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {item.label}
                  <span className={`ml-1.5 ${active ? 'text-white/80' : 'text-text-muted/70'}`}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          {loading ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl border border-line bg-surface" />
              ))}
            </div>
          ) : !shown.length ? (
            <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-buy/10 text-buy">
                <AdminIcon name="card" className="h-5 w-5" />
              </span>
              <p className="mt-4 font-serif text-lg font-bold text-text">
                {filter === 'open' ? 'Черга порожня' : 'Тут поки нічого немає'}
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
                {filter === 'open'
                  ? 'Усі перекази підтверджені. Нова заявка з’явиться тут, щойно покупець поповнить баланс.'
                  : 'Оберіть інший фільтр, щоб побачити інші заявки.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {shown.map((request) => {
                const meta = topupRequestStatus(request.status)
                const busy = busyId === request.id
                const isRejecting = rejectingId === request.id
                return (
                  <li key={request.id} className="rounded-2xl border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-start gap-3">
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                          isOpenTopupRequest(request)
                            ? 'bg-primary/10 text-primary'
                            : request.status === 'approved'
                              ? 'bg-buy/10 text-buy'
                              : 'bg-text-muted/10 text-text-muted'
                        }`}
                      >
                        <AdminIcon name="card" className="h-4 w-4" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-base font-extrabold tabular-nums text-text">
                            {money(request.amount)}
                          </span>
                          <Chip label={meta.label} tone={meta.tone} />
                          <span className="rounded-md border border-line bg-bg px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.06em] text-text-muted">
                            {request.code}
                          </span>
                          {Number(request.bonus) > 0 && (
                            <Chip label={`+${money(request.bonus)} бонус`} tone="done" />
                          )}
                        </div>

                        <p className="mt-1 text-xs font-semibold text-text">
                          {request.userName || 'Покупець'}
                          {request.userEmail ? ` · ${request.userEmail}` : ''}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-text-muted">
                          {meta.hint}
                        </p>
                        <p className="mt-1 text-[11px] text-text-muted">
                          Створено {formatDateTimeUk(request.createdAt)}
                          {request.claimedAt ? ` · покупець підтвердив переказ ${formatDateTimeUk(request.claimedAt)}` : ''}
                          {request.decidedAt ? ` · рішення ${formatDateTimeUk(request.decidedAt)}` : ''}
                          {` · ${request.methodLabel || 'Переказ'}`}
                        </p>
                        {request.note && (
                          <p className="mt-1 rounded-lg border border-line bg-bg/60 px-2.5 py-1.5 text-[11px] text-text">
                            {request.note}
                          </p>
                        )}
                        {request.orderId && (
                          <p className="mt-1 rounded-lg border border-primary/25 bg-primary/5 px-2.5 py-1.5 text-[11px] text-text">
                            Поповнення для замовлення {request.orderNumber || ''}
                            {request.paidOrderId
                              ? ' — замовлення вже оплачено з балансу автоматично.'
                              : ' — після зарахування замовлення оплатиться з балансу саме.'}
                          </p>
                        )}
                      </div>

                      {isOpenTopupRequest(request) && (
                        <div className="flex shrink-0 flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => approve(request)}
                            className="rounded-lg bg-buy px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                          >
                            {busy ? '…' : 'Зарахувати'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setRejectingId(isRejecting ? '' : request.id)
                              setRejectNote('')
                            }}
                            className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
                          >
                            Відхилити
                          </button>
                        </div>
                      )}
                    </div>

                    {isRejecting && (
                      <div className="mt-3 rounded-xl border border-danger/30 bg-danger/10 p-3">
                        <label htmlFor={`reject-${request.id}`} className="block text-xs font-semibold text-text">
                          Причина відхилення
                        </label>
                        <input
                          id={`reject-${request.id}`}
                          value={rejectNote}
                          onChange={(event) => setRejectNote(event.target.value)}
                          placeholder="Наприклад: переказ не надійшов"
                          className={inputClass}
                        />
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => reject(request)}
                            className="rounded-lg bg-danger px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-danger disabled:opacity-50"
                          >
                            {busy ? '…' : 'Підтвердити відхилення'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId('')
                              setRejectNote('')
                            }}
                            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:text-text"
                          >
                            Скасувати
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-serif text-base font-bold text-text">Як це працює</h2>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-text-muted">
              <li>• Покупець обирає суму — сайт показує вашу картку та код заявки.</li>
              <li>• Він переказує гроші й натискає «Я переказав(ла)» — заявка потрапляє сюди.</li>
              <li>
                • Ви бачите надходження у застосунку банку (код заявки — у коментарі до переказу) і
                натискаєте «Зарахувати».
              </li>
              <li>
                • Тоді сума й бонус акції з’являються на балансі покупця, а в історії — два записи:
                поповнення і бонус.
              </li>
              <li>• «Відхилити» нічого не зараховує — покупець бачить причину у своєму кабінеті.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
