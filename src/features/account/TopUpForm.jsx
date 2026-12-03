import { useMemo, useState } from 'react'
import {
  MIN_TOPUP,
  MAX_TOPUP,
  TOPUP_PRESETS,
  TOPUP_METHODS,
  money,
  normalizeAmount,
  creditedAmount,
  promotionForAmount,
} from '../../lib/wallet.js'
import { copyText, groupCardNumber } from '../../lib/clipboard.js'
import TopupPromoBanner from './TopupPromoBanner.jsx'

// «Поповнити баланс» — the form that puts REAL money on the account.
//
// The money does not appear by itself: the visitor picks an amount, gets the
// card of the shop and a code for the payment comment, transfers the sum in
// their bank app, and presses «Я переказав(ла)». The owner then checks the
// arrival in the panel and the balance is credited — with the bonus the
// promotion promised, frozen on the request at the moment it was created.
//
// So the form has two steps, and the second one is the important one: it shows
// exactly where the money goes and what to write in the comment.

/** One line of the requisites: a label, a big value and a copy button. */
function CopyRow({ label, value, display, copied, onCopy, mono = true }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3">
      <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted">
        {label}
      </p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <p
          className={`min-w-0 break-words font-sans text-lg font-extrabold leading-tight text-text ${
            mono ? 'tabular-nums tracking-[0.06em]' : ''
          }`}
        >
          {display || value}
        </p>
        <button
          type="button"
          onClick={() => onCopy(value)}
          className="shrink-0 rounded-lg border border-line bg-bg px-2.5 py-1.5 font-sans text-[11px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
        >
          {copied ? 'Скопійовано' : 'Копіювати'}
        </button>
      </div>
    </div>
  )
}

export default function TopUpForm({
  promotion,
  onRequest,
  onClaim,
  onCancel,
  onDone,
  // The page can be opened with the amount already filled in — the cabinet
  // links here with a sum the visitor asked for (/account/payments?amount=500).
  initialAmount = '',
}) {
  const [amount, setAmount] = useState(initialAmount ? String(initialAmount) : '')
  const [method, setMethod] = useState(TOPUP_METHODS[0].id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // The request that was just created, and the card it has to be paid to.
  const [request, setRequest] = useState(null)
  const [settings, setSettings] = useState(null)
  const [claimed, setClaimed] = useState(false)
  const [copied, setCopied] = useState('')

  const value = normalizeAmount(amount)
  const applicable = useMemo(
    () => promotionForAmount(promotion ? [promotion] : [], value),
    [promotion, value]
  )
  const { bonus, credited } = creditedAmount(value, applicable)

  const tooSmall = value > 0 && value < MIN_TOPUP
  const tooBig = value > MAX_TOPUP
  const canSubmit = value >= MIN_TOPUP && !tooBig && !busy

  async function copy(field, text) {
    const ok = await copyText(text)
    if (!ok) return
    setCopied(field)
    setTimeout(() => setCopied(''), 2500)
  }

  async function submit(event) {
    event.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setError('')
    try {
      const result = await onRequest({ amount: value, method })
      setRequest(result?.request || null)
      setSettings(result?.settings || null)
      setClaimed(false)
      setAmount('')
      onDone?.(result)
    } catch (err) {
      setError(err?.message || 'Не вдалося створити заявку на поповнення')
    } finally {
      setBusy(false)
    }
  }

  async function claim() {
    if (!request) return
    setBusy(true)
    setError('')
    try {
      await onClaim(request.id)
      setClaimed(true)
    } catch (err) {
      setError(err?.message || 'Не вдалося позначити переказ')
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    if (!request) return
    setBusy(true)
    setError('')
    try {
      await onCancel(request.id)
      setRequest(null)
      setSettings(null)
      setClaimed(false)
    } catch (err) {
      setError(err?.message || 'Не вдалося скасувати заявку')
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    setRequest(null)
    setSettings(null)
    setClaimed(false)
    setError('')
  }

  // --- Step 2: where the money goes ---------------------------------------
  if (request) {
    const card = groupCardNumber(request.cardNumber || settings?.cardNumber || '')
    const holder = request.cardHolder || settings?.cardHolder || ''
    const instructions = String(settings?.instructions || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    return (
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
              Крок 2 із 2
            </p>
            <h2 className="mt-1 font-serif text-xl font-extrabold text-text sm:text-2xl">
              {claimed ? 'Заявку надіслано на перевірку' : 'Перекажіть суму на картку'}
            </h2>
            <p className="mt-1.5 max-w-xl font-sans text-[13px] leading-relaxed text-text-muted">
              {claimed
                ? 'Ми перевіримо надходження і зарахуємо гроші на баланс. Зазвичай це кілька годин у робочий час — статус видно нижче, у списку поповнень.'
                : 'Переказ робиться у застосунку вашого банку. Обов’язково вкажіть код заявки в коментарі — за ним ми знайдемо ваш платіж.'}
            </p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="shrink-0 rounded-lg border border-line bg-bg px-3 py-2 font-sans text-[12px] font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
          >
            {claimed ? 'Нова заявка' : 'Змінити суму'}
          </button>
        </div>

        {/* The amount and the code — the two things the visitor must not mix up */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-buy/30 bg-buy/5 px-4 py-3">
            <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-buy">
              Сума до переказу
            </p>
            <p className="mt-1 font-serif text-2xl font-extrabold tabular-nums leading-none text-price">
              {money(request.amount)}
            </p>
            {Number(request.bonus) > 0 && (
              <p className="mt-1.5 font-sans text-[11px] font-semibold text-buy">
                На баланс зарахуємо {money(request.credited)} — з них бонус {money(request.bonus)}
              </p>
            )}
          </div>
          <CopyRow
            label="Код заявки — у коментар до переказу"
            value={request.code}
            copied={copied === 'code'}
            onCopy={(text) => copy('code', text)}
          />
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <CopyRow
            label="Номер картки"
            value={String(request.cardNumber || settings?.cardNumber || '').replace(/\s+/g, '')}
            display={card}
            copied={copied === 'card'}
            onCopy={(text) => copy('card', text)}
          />
          <CopyRow
            label="Отримувач"
            value={holder}
            copied={copied === 'holder'}
            onCopy={(text) => copy('holder', text)}
            mono={false}
          />
        </div>

        {settings?.bank && (
          <p className="mt-2 font-sans text-[12px] text-text-muted">Банк: {settings.bank}</p>
        )}

        {instructions.length > 0 && (
          <ol className="mt-4 space-y-1.5 rounded-xl border border-line bg-bg/60 px-4 py-3">
            {instructions.map((line, index) => (
              <li key={line} className="flex gap-2 font-sans text-[12px] leading-relaxed text-text">
                <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-primary/15 font-sans text-[10px] font-bold text-primary">
                  {index + 1}
                </span>
                <span>{line.replace(/^\d+[.)]\s*/, '')}</span>
              </li>
            ))}
          </ol>
        )}

        {settings?.note && (
          <p className="mt-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 font-sans text-[12px] leading-relaxed text-text">
            {settings.note}
          </p>
        )}

        {error && (
          <p className="mt-3 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] text-sold">
            {error}
          </p>
        )}

        {claimed ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-buy/30 bg-buy/10 p-4">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-buy text-white">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </span>
            <p className="font-sans text-[12px] leading-relaxed text-text">
              Заявка <span className="font-bold">{request.code}</span> на {money(request.amount)} у
              черзі на перевірку. Гроші з’являться на балансі після підтвердження — про це буде
              видно в історії поповнень.
            </p>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={claim}
              disabled={busy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-buy px-5 py-3.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Надсилаємо…' : 'Я переказав(ла)'}
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={busy}
              className="rounded-xl border border-line bg-bg px-4 py-3.5 font-sans text-sm font-semibold text-text-muted transition-colors hover:border-sold/40 hover:text-sold disabled:opacity-50"
            >
              Скасувати заявку
            </button>
          </div>
        )}

        <p className="mt-2 text-center font-sans text-[10px] leading-relaxed text-text-muted">
          Баланс не змінюється, поки ми не підтвердимо надходження. Дані картки сайт не зберігає.
        </p>
      </div>
    )
  }

  // --- Step 1: how much ---------------------------------------------------
  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5 sm:p-8">
      <p className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
        Крок 1 із 2
      </p>
      <h2 className="mt-1 font-serif text-xl font-extrabold text-text sm:text-2xl">
        Поповнити баланс
      </h2>
      <p className="mt-1.5 font-sans text-[13px] leading-relaxed text-text-muted">
        Оберіть суму — ми покажемо картку для переказу та код заявки. Гроші зарахуємо на баланс
        після підтвердження переказу. Баланс витрачається на рекламу ваших об’явлень у ТОП і VIP.
      </p>

      {promotion && (
        <div className="mt-5">
          <TopupPromoBanner promotion={promotion} amount={value} compact />
        </div>
      )}

      <form onSubmit={submit} className="mt-5">
        {/* Quick amounts */}
        <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
          Сума поповнення
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TOPUP_PRESETS.map((preset) => {
            const active = value === preset
            return (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setAmount(String(preset))
                  setError('')
                }}
                aria-pressed={active}
                className={`rounded-xl border px-3 py-2.5 font-sans text-sm font-extrabold tabular-nums transition-all duration-200 ${
                  active
                    ? 'border-buy bg-buy text-white shadow-md shadow-buy/25'
                    : 'border-line bg-surface text-text hover:border-buy/50'
                }`}
              >
                {money(preset)}
              </button>
            )
          })}
        </div>

        <label className="mt-4 block">
          <span className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
            Або своя сума
          </span>
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-line bg-bg px-3.5 py-3 focus-within:border-primary/60">
            <input
              type="text"
              inputMode="numeric"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value.replace(/[^\d\s]/g, ''))
                setError('')
              }}
              placeholder={`від ${MIN_TOPUP} до ${MAX_TOPUP.toLocaleString('uk-UA')}`}
              className="w-full bg-transparent font-sans text-lg font-bold tabular-nums text-text outline-none placeholder:font-normal placeholder:text-text-muted/70"
            />
            <span className="font-sans text-lg font-bold text-text-muted">₴</span>
          </div>
        </label>

        {tooSmall && (
          <p className="mt-2 font-sans text-[12px] text-sold">
            Мінімальна сума поповнення — {money(MIN_TOPUP)}
          </p>
        )}
        {tooBig && (
          <p className="mt-2 font-sans text-[12px] text-sold">
            Максимальна сума одного поповнення — {money(MAX_TOPUP)}
          </p>
        )}

        {/* How the money arrives */}
        <p className="mt-5 font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
          Спосіб оплати
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {TOPUP_METHODS.map((item) => {
            const active = item.id === method
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMethod(item.id)}
                aria-pressed={active}
                className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-200 ${
                  active ? 'border-buy bg-buy/5' : 'border-line bg-surface hover:border-buy/40'
                }`}
              >
                <span
                  className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${
                    active ? 'border-buy' : 'border-line'
                  }`}
                >
                  {active && <span className="h-2 w-2 rounded-full bg-buy" />}
                </span>
                <span className="min-w-0">
                  <span className="block font-sans text-[13px] font-bold text-text">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block font-sans text-[11px] leading-snug text-text-muted">
                    {item.hint}
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        {/* What will actually land on the balance */}
        <div className="mt-5 rounded-xl border border-line bg-bg px-4 py-3.5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">
                На баланс зарахуємо
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-text-muted">
                {value > 0 ? `Переказ ${money(value)}` : 'Вкажіть суму'}
                {bonus > 0 ? ` · бонус ${money(bonus)}` : ''}
              </p>
            </div>
            <p className="font-serif text-2xl font-extrabold tabular-nums text-price">
              {money(credited)}
            </p>
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] text-sold">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-buy px-5 py-3.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy
            ? 'Готуємо реквізити…'
            : value > 0
              ? `Перейти до переказу ${money(value)}`
              : 'Перейти до переказу'}
        </button>

        <p className="mt-2 text-center font-sans text-[10px] leading-relaxed text-text-muted">
          Далі — картка для переказу та код заявки. Баланс поповниться після підтвердження.
        </p>
      </form>
    </div>
  )
}
