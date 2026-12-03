import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminIcon } from './adminNav.js'
import { addBlock, blockConfirmation, blockOptionsFor, normalizedPreview } from './blockActions.js'

// «Заблокувати» — the dialog behind every block button in the panel.
//
// It is opened from a buyer's card, from an order and from a listing, and it
// always asks the same two things: WHAT to close (the account, the e-mail, the
// phone, the address) and WHY. The reason is not decoration — it is the sentence
// the blocked person reads when the site turns them away, so the field says so.
//
// The dialog only collects the decision; the block itself is written by the
// server (see addBlock), which validates the value and stores it in one
// comparable form. Nothing here can create a block the server would refuse.

const inputClass =
  'w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:ring-2 focus:ring-primary/15'

const REASONS = [
  'Спам або реклама сторонніх послуг',
  'Шахрайство: товар не відправлено',
  'Образи в чаті',
  'Фальшиві контакти в об’явленні',
  'Підбір пароля до чужих акаунтів',
]

export default function BlockDialog({ person, open, onClose, onBlocked, defaultType = '' }) {
  const options = useMemo(() => blockOptionsFor(person), [person])
  const [type, setType] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // The most precise option is preselected — the account, when there is one —
  // unless the button that opened the dialog already named what to close
  // («Заблокувати цей пристрій»).
  useEffect(() => {
    if (!open) return
    const wanted = defaultType && options.some((option) => option.type === defaultType)
    setType(wanted ? defaultType : options[0]?.type || '')
    setReason('')
    setNote('')
    setError('')
    setBusy(false)
  }, [open, options, defaultType])

  // Escape closes the dialog — it is a decision, not a page.
  useEffect(() => {
    if (!open) return
    const handler = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  const chosen = options.find((option) => option.type === type) || null
  const preview = chosen ? normalizedPreview(chosen.type, chosen.value) : ''

  async function submit() {
    if (!chosen) {
      setError('Оберіть, що саме заблокувати')
      return
    }
    setBusy(true)
    setError('')
    try {
      const stored = await addBlock({
        type: chosen.type,
        value: chosen.value,
        // A device is stored as a key, so its readable name travels with it.
        label: chosen.type === 'device' ? chosen.display : '',
        reason,
        note,
        userId: chosen.type === 'user' ? chosen.value : person?.id || '',
      })
      onBlocked?.(stored, blockConfirmation(stored))
      onClose?.()
    } catch (err) {
      setError(String(err.message || err))
    }
    setBusy(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-text/40 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      {/* Clicking the backdrop closes — the same as Escape. */}
      <button
        type="button"
        aria-label="Закрити"
        onClick={() => onClose?.()}
        className="absolute inset-0 cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="block-dialog-title"
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-surface shadow-lift shadow-text/20 sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id="block-dialog-title" className="font-serif text-lg font-extrabold tracking-tight text-text">
              Заблокувати доступ
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
              {person?.name || person?.email || 'Цей запис'} більше не зможе користуватися сайтом. Блокування
              діє одразу — і на вхід, і на подання об’явлень.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClose?.()}
            aria-label="Закрити"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-text-muted transition-colors hover:bg-bg hover:text-text"
          >
            <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-4 w-4" />
          </button>
        </header>

        <div className="space-y-4 px-5 py-4">
          {!options.length ? (
            <p className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-warn">
              У цього запису немає ні пошти, ні телефону, ні акаунта — блокувати нічого. Відкрийте картку
              покупця, щоб побачити його контакти.
            </p>
          ) : (
            <>
              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-text-muted">
                  Що блокуємо
                </span>
                <div className="space-y-2">
                  {options.map((option) => {
                    const active = option.type === type
                    return (
                      <button
                        key={option.type}
                        type="button"
                        onClick={() => setType(option.type)}
                        aria-pressed={active}
                        className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                          active
                            ? 'border-primary bg-primary/5'
                            : 'border-line bg-surface hover:border-primary/40'
                        }`}
                      >
                        <span
                          className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${
                            active ? 'border-primary' : 'border-text-muted/40'
                          }`}
                        >
                          {active ? <span className="h-2 w-2 rounded-full bg-primary" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-text">{option.label}</span>
                            <span className="truncate font-mono text-[11px] text-text-muted">
                              {option.display}
                            </span>
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-relaxed text-text-muted">
                            {option.hint}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {chosen && preview && preview !== chosen.value ? (
                <p className="rounded-lg border border-line bg-bg/60 px-3 py-2 text-[11px] text-text-muted">
                  Сервер збереже в одному вигляді:{' '}
                  <span className="font-mono font-semibold text-text">{preview}</span> — тому інший запис
                  цього ж номера теж буде заблоковано.
                </p>
              ) : null}

              <div>
                <label htmlFor="block-reason" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-text-muted">
                  Причина
                </label>
                <input
                  id="block-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Коротко: за що блокуємо"
                  className={inputClass}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {REASONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setReason(item)}
                      className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-text-muted">
                  Цю фразу побачить заблокований користувач, тому пишіть коротко й по суті.
                </p>
              </div>

              <div>
                <label htmlFor="block-note" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-text-muted">
                  Нотатка для себе
                </label>
                <textarea
                  id="block-note"
                  rows={2}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Скільки скарг, що саме сталося — бачите тільки ви"
                  className={inputClass}
                />
              </div>
            </>
          )}

          {error ? (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>
          ) : null}
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-bg/60 px-5 py-3.5">
          <button
            type="button"
            disabled={busy || !options.length}
            onClick={submit}
            className="rounded-lg bg-danger px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-danger disabled:opacity-50"
          >
            {busy ? 'Блокуємо…' : 'Заблокувати'}
          </button>
          <button
            type="button"
            onClick={() => onClose?.()}
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-text-muted transition-colors hover:text-text"
          >
            Скасувати
          </button>
          <Link
            to="/admin/blocks"
            className="ml-auto text-xs font-semibold text-primary transition-colors hover:text-accent"
          >
            Увесь блок-лист
          </Link>
        </footer>
      </div>
    </div>
  )
}
