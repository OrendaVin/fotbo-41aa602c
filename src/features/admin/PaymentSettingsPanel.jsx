import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminFetchPaymentSettings, adminSavePaymentSettings } from '../../services/tariffsApi.js'
import { copyText, groupCardNumber } from '../../lib/clipboard.js'
import { AdminIcon, dateTime } from './adminNav.js'

// «Реквізити оплати» — the bank details every tariff invoice prints.
//
// A buyer chooses a package, presses «Оплатити» and lands on an invoice with the
// amount, the payment purpose and the card to transfer to. Those last lines come
// from HERE: one row in db.json, read by the public invoice route and written
// only by this screen (never by a file in the front-end bundle, so the details
// can be changed without touching code and are not frozen into a build).
//
// The rule the screen follows: what the owner types here is exactly what the
// buyer sees. The preview on the right prints the same strings the invoice
// prints, so a mistyped card number is caught before any money moves.

const INPUT =
  'mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15'

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-[10px] font-bold uppercase tracking-[0.13em] text-text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[10px] leading-snug text-text-muted">{hint}</span>}
    </label>
  )
}

const EMPTY = { cardNumber: '', recipientName: '', iban: '', bankName: '', instructions: '' }

export default function PaymentSettingsPanel() {
  const [saved, setSaved] = useState(EMPTY)
  const [draft, setDraft] = useState(EMPTY)
  const [updatedAt, setUpdatedAt] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)
  const [copied, setCopied] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminFetchPaymentSettings()
      const row = {
        cardNumber: String(data?.cardNumber || ''),
        recipientName: String(data?.recipientName || ''),
        iban: String(data?.iban || ''),
        bankName: String(data?.bankName || ''),
        instructions: String(data?.instructions || ''),
      }
      setSaved(row)
      setDraft(row)
      setUpdatedAt(data?.updatedAt || null)
      setError('')
    } catch (err) {
      setError(String(err.message || err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(null), 8000)
    return () => clearTimeout(timer)
  }, [notice])

  const dirty = Object.keys(EMPTY).some((key) => String(draft[key] || '') !== String(saved[key] || ''))

  const bind = (key, extra = {}) => ({
    value: draft[key],
    onChange: (event) => setDraft((prev) => ({ ...prev, [key]: event.target.value })),
    ...extra,
  })

  async function save() {
    setBusy(true)
    setNotice(null)
    try {
      const data = await adminSavePaymentSettings({
        cardNumber: draft.cardNumber,
        recipientName: draft.recipientName,
        iban: draft.iban,
        bankName: draft.bankName,
        instructions: draft.instructions,
      })
      const row = {
        cardNumber: String(data?.cardNumber || ''),
        recipientName: String(data?.recipientName || ''),
        iban: String(data?.iban || ''),
        bankName: String(data?.bankName || ''),
        instructions: String(data?.instructions || ''),
      }
      setSaved(row)
      setDraft(row)
      setUpdatedAt(data?.updatedAt || null)
      setNotice({
        tone: 'ok',
        text: 'Реквізити збережено — усі нові рахунки на оплату тарифів уже показують нові дані.',
      })
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy(false)
    }
  }

  async function copy(key, value) {
    const ok = await copyText(value)
    if (!ok) return
    setCopied(key)
    setTimeout(() => setCopied(''), 2000)
  }

  const cardEmpty = !String(saved.cardNumber).trim() || !String(saved.recipientName).trim()

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5 sm:p-5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-brass-light via-primary to-brass-deep"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Продажі сайту</p>
            <h1 className="mt-0.5 font-serif text-xl font-extrabold tracking-tight text-text sm:text-2xl">
              Реквізити оплати
            </h1>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-text-muted">
              Картка, отримувач та IBAN, на які покупці переказують оплату тарифу. Ці дані друкуються на кожному
              рахунку — і зберігаються тільки на сервері, не в коді сторінки.
            </p>
          </div>
          <Link
            to="/admin/tariffs/orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="card" className="h-3.5 w-3.5" />
            Оплати тарифів
          </Link>
        </div>

        {cardEmpty && (
          <p className="mt-3 flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-[11px] leading-relaxed text-text">
            <AdminIcon
              paths={['M12 9v4', 'M12 17h.01', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z']}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
            />
            <span>
              Реквізити не заповнені: покупець побачить рахунок без картки й не зможе переказати гроші. Заповніть
              номер картки та ім’я отримувача.
            </span>
          </p>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">{error}</div>
      )}

      {notice && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[13px] ${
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
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-2xl border border-line bg-surface" />
          <div className="h-72 animate-pulse rounded-2xl border border-line bg-surface" />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start">
          {/* ── The form ───────────────────────────────────────────────── */}
          <section className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Куди переказувати</h2>
              {updatedAt && <span className="text-[10px] text-text-muted">змінено {dateTime(updatedAt)}</span>}
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Номер картки" hint="16 цифр — на рахунку вони друкуються групами по чотири.">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0000 0000 0000 0000"
                  className={`${INPUT} tabular-nums`}
                  {...bind('cardNumber')}
                />
              </Field>
              <Field label="Отримувач" hint="Ім’я, яке покупець побачить у своєму банку.">
                <input type="text" placeholder="Прізвище Ім’я По батькові" className={INPUT} {...bind('recipientName')} />
              </Field>
              <Field label="IBAN" hint="Необов’язково. Якщо заповнено — покупець побачить і його.">
                <input
                  type="text"
                  placeholder="UA00 0000 0000 0000 0000 0000 000"
                  className={`${INPUT} uppercase tabular-nums`}
                  {...bind('iban')}
                />
              </Field>
              <Field label="Банк" hint="Необов’язково: назва банку отримувача.">
                <input type="text" placeholder="Назва банку" className={INPUT} {...bind('bankName')} />
              </Field>
              <div className="sm:col-span-2">
                <Field
                  label="Інструкція для покупця"
                  hint="Що написати в коментарі до переказу та що робити після нього. Порожньо — покажемо стандартний текст."
                >
                  <textarea
                    rows={4}
                    placeholder="У коментарі до переказу вкажіть номер замовлення. Після оплати прикріпіть квитанцію."
                    className={INPUT}
                    {...bind('instructions')}
                  />
                </Field>
              </div>
            </div>

            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDraft(saved)}
                disabled={!dirty || busy}
                className="rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-text-muted transition-colors hover:border-text/30 hover:text-text disabled:opacity-40"
              >
                Скасувати зміни
              </button>
              <button
                type="button"
                onClick={save}
                disabled={!dirty || busy}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-[.99] disabled:opacity-50"
              >
                {busy && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                Зберегти реквізити
              </button>
            </div>
          </section>

          {/* ── What the buyer sees ────────────────────────────────────── */}
          <section className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Як бачить покупець</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-text-muted">
              Блок «Реквізити для оплати» на сторінці рахунку. Кожен рядок можна скопіювати одним дотиком.
            </p>

            <div className="mt-3 space-y-1.5">
              {[
                { key: 'card', label: 'Номер картки', value: groupCardNumber(saved.cardNumber), mono: true },
                { key: 'recipient', label: 'Отримувач', value: saved.recipientName },
                { key: 'iban', label: 'IBAN', value: saved.iban, mono: true },
                { key: 'bank', label: 'Банк', value: saved.bankName },
              ].map((row) =>
                row.value ? (
                  <div
                    key={row.key}
                    className="flex items-center gap-2 rounded-lg border border-line bg-bg/60 px-2.5 py-1.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted">
                        {row.label}
                      </span>
                      <span
                        className={`block truncate text-[12px] font-semibold text-text ${
                          row.mono ? 'tabular-nums' : ''
                        }`}
                      >
                        {row.value}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => copy(row.key, row.value)}
                      className="shrink-0 rounded-md border border-line bg-surface px-2 py-1 text-[10px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      {copied === row.key ? 'Скопійовано' : 'Копіювати'}
                    </button>
                  </div>
                ) : null,
              )}
              {!saved.cardNumber && !saved.iban && (
                <p className="rounded-lg border border-dashed border-line bg-bg/60 px-3 py-4 text-center text-[11px] text-text-muted">
                  Поки нічого не заповнено — покупець побачить рахунок без реквізитів.
                </p>
              )}
            </div>

            <div className="mt-3 rounded-lg border border-line bg-bg/60 px-2.5 py-2">
              <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted">Призначення платежу</p>
              <p className="mt-0.5 text-[11px] font-semibold leading-snug text-text">
                Оплата тарифу BUSINESS, замовлення №MKT-100001 Market
              </p>
              <p className="mt-1 text-[10px] leading-snug text-text-muted">
                Формується автоматично з назви пакета й номера замовлення — покупцеві не треба нічого вписувати.
              </p>
            </div>

            <div className="mt-2 rounded-lg border border-line bg-bg/60 px-2.5 py-2">
              <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted">Інструкція</p>
              <p className="mt-0.5 whitespace-pre-line text-[11px] leading-snug text-text">
                {saved.instructions ||
                  'Перекажіть суму на картку, вкажіть у коментарі номер замовлення та прикріпіть квитанцію на сторінці оплати.'}
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
