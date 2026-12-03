import { useState } from 'react'
import {
  money,
  topupRequestStatus,
  isOpenTopupRequest,
  transactionDate,
} from '../../lib/wallet.js'
import { copyText, groupCardNumber } from '../../lib/clipboard.js'

// «Мої поповнення» — every top-up request of the visitor, with the state it is
// in right now.
//
// A top-up is a real transfer, so it takes time: the money leaves the visitor's
// bank, the owner checks the arrival, and only then does the balance grow. This
// list is what makes that wait visible — a transfer that is being checked is
// never a mystery, and a request that was never paid can be cancelled here.

const TONE_CLASSES = {
  new: 'border-primary/30 bg-primary/10 text-primary',
  progress: 'border-secondary/30 bg-secondary/10 text-secondary',
  done: 'border-buy/30 bg-buy/10 text-buy',
  danger: 'border-sold/30 bg-sold/10 text-sold',
  muted: 'border-line bg-bg text-text-muted',
}

function StatusChip({ status }) {
  const meta = topupRequestStatus(status)
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-1 font-sans text-[11px] font-bold ${
        TONE_CLASSES[meta.tone] || TONE_CLASSES.muted
      }`}
    >
      {meta.label}
    </span>
  )
}

export default function TopupRequests({ requests = [], loading = false, onClaim, onCancel }) {
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')

  async function copy(field, text) {
    const ok = await copyText(text)
    if (!ok) return
    setCopied(field)
    setTimeout(() => setCopied(''), 2500)
  }

  async function run(id, action) {
    setBusyId(id)
    setError('')
    try {
      await action(id)
    } catch (err) {
      setError(err?.message || 'Не вдалося оновити заявку')
    } finally {
      setBusyId('')
    }
  }

  if (loading && !requests.length) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 sm:p-8">
        <div className="h-5 w-40 animate-pulse rounded bg-bg" />
        <div className="mt-4 h-16 animate-pulse rounded-xl bg-bg" />
      </div>
    )
  }

  if (!requests.length) return null

  const open = requests.filter(isOpenTopupRequest)

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-xl font-extrabold text-text sm:text-2xl">Мої поповнення</h2>
        <p className="font-sans text-[12px] font-semibold text-text-muted">
          {open.length > 0
            ? `${open.length} у роботі · ${requests.length} усього`
            : `${requests.length} заявок`}
        </p>
      </div>
      <p className="mt-1.5 font-sans text-[13px] leading-relaxed text-text-muted">
        Кожен переказ проходить перевірку: гроші з’являються на балансі після підтвердження. Тут
        видно, на якому кроці заявка зараз.
      </p>

      {error && (
        <p className="mt-3 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] text-sold">
          {error}
        </p>
      )}

      <ul className="mt-4 space-y-2">
        {requests.map((request) => {
          const meta = topupRequestStatus(request.status)
          const busy = busyId === request.id
          return (
            <li
              key={request.id}
              className="rounded-xl border border-line bg-bg/60 px-4 py-3.5 transition-colors hover:border-primary/30"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-sans text-base font-extrabold tabular-nums text-price">
                      {money(request.amount)}
                    </span>
                    <StatusChip status={request.status} />
                    <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-[10px] font-bold tracking-[0.06em] text-text-muted">
                      {request.code}
                    </span>
                  </div>
                  <p className="mt-1 font-sans text-[12px] leading-relaxed text-text-muted">
                    {meta.hint}
                  </p>
                  <p className="mt-1 font-sans text-[11px] text-text-muted/80">
                    {transactionDate(request.createdAt)}
                    {Number(request.bonus) > 0
                      ? ` · бонус ${money(request.bonus)} → на баланс ${money(request.credited)}`
                      : ''}
                    {request.note ? ` · ${request.note}` : ''}
                  </p>

                  {/* A top-up made for an order: the buyer must see that the
                      order is paid from the balance once the money arrives. */}
                  {request.orderId && (
                    <p className="mt-1.5 rounded-lg border border-primary/25 bg-primary/5 px-2.5 py-1.5 font-sans text-[11px] leading-relaxed text-text">
                      Для замовлення {request.orderNumber || ''}
                      {request.paidOrderId
                        ? ' — замовлення оплачено з балансу.'
                        : ' — після підтвердження переказу замовлення оплатиться з балансу автоматично.'}
                    </p>
                  )}

                  {/* The requisites stay reachable after a reload: a visitor who
                      closed the page still has to know where to send the money. */}
                  {request.status === 'pending' && request.cardNumber && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-line bg-surface px-2.5 py-2">
                      <span className="font-sans text-[11px] text-text-muted">Картка</span>
                      <span className="font-sans text-[12px] font-bold tabular-nums tracking-[0.06em] text-text">
                        {groupCardNumber(request.cardNumber)}
                      </span>
                      <button
                        type="button"
                        onClick={() => copy(`card-${request.id}`, String(request.cardNumber).replace(/\s+/g, ''))}
                        className="rounded-md border border-line bg-bg px-2 py-0.5 font-sans text-[10px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
                      >
                        {copied === `card-${request.id}` ? 'Скопійовано' : 'Копіювати'}
                      </button>
                      <span className="font-sans text-[11px] text-text-muted">· код у коментар</span>
                      <span className="font-sans text-[12px] font-bold tracking-[0.06em] text-text">
                        {request.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => copy(`code-${request.id}`, request.code)}
                        className="rounded-md border border-line bg-bg px-2 py-0.5 font-sans text-[10px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
                      >
                        {copied === `code-${request.id}` ? 'Скопійовано' : 'Копіювати'}
                      </button>
                    </div>
                  )}
                </div>

                {isOpenTopupRequest(request) && (
                  <div className="flex shrink-0 flex-wrap gap-1.5">
                    {request.status === 'pending' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => run(request.id, onClaim)}
                        className="rounded-lg bg-buy px-3 py-1.5 font-sans text-[12px] font-bold text-white transition hover:bg-buy-dark disabled:opacity-50"
                      >
                        {busy ? '…' : 'Я переказав(ла)'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(request.id, onCancel)}
                      className="rounded-lg border border-line bg-surface px-3 py-1.5 font-sans text-[12px] font-semibold text-text-muted transition-colors hover:border-sold/40 hover:text-sold disabled:opacity-50"
                    >
                      Скасувати
                    </button>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
