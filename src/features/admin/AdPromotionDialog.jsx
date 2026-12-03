import { useEffect, useMemo, useState } from 'react'
import { AdminIcon, ICONS, money } from './adminNav.js'
import {
  campaignError,
  candidateOf,
  parseDiscount,
  previewRows,
  toggleTerm,
  validateDraft,
} from './adPromotionDraft.js'
import { AD_DISCOUNT_TYPES, formatKyivDateTime, toIsoMoment } from '../../lib/adPromotions.js'
import { dayLabel } from '../../lib/promotionPricing.js'

// ОДНА АКЦІЯ — the dialog behind «Створити акцію» and «Змінити» in
// РЕКЛАМА › Акції та знижки.
//
// It asks for exactly what a campaign is: a name, a discount (a percentage or a
// sum of hryvnias), the terms of ONE service it applies to, and the moment it
// starts and ends — typed in Ukrainian time, which the panel prints back.
//
// IT NEVER INVENTS A PRICE. The preview under the form is computed with
// `previewRows()`, which calls the same `resolveAdPrice()` the server charges
// with, so «7 днів: 149 ₴ → 119 ₴ (−30 ₴)» is a promise the checkout keeps. And
// because only ONE discount is ever applied to a purchase, a term that another
// running campaign discounts MORE says so right in the preview instead of
// promising a sum of two.
//
// The dialog only collects the decision; the campaign is written by the server
// (see server-ad-promotions.js), which validates it again and stamps its state.
// Nothing here can create a campaign the server would refuse.

const inputClass =
  'w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:ring-2 focus:ring-primary/15'

const INPUT_ERROR = 'border-danger/40 focus:border-danger/60 focus:ring-danger/15'

function FieldError({ children }) {
  if (!children) return null
  return (
    <p className="mt-1 flex items-start gap-1 text-[11px] font-semibold leading-snug text-danger">
      <AdminIcon paths={['M12 9v4', 'M12 17h.01']} className="mt-0.5 h-3 w-3 shrink-0" />
      {children}
    </p>
  )
}

function FieldLabel({ htmlFor, children, hint }) {
  return (
    <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
      <label
        htmlFor={htmlFor}
        className="block text-xs font-bold uppercase tracking-[0.12em] text-text-muted"
      >
        {children}
      </label>
      {hint ? <span className="text-[11px] text-text-muted/80">{hint}</span> : null}
    </div>
  )
}

export default function AdPromotionDialog({
  open = false,
  mode = 'create',
  initialDraft = null,
  serviceLabel = '',
  terms = [],
  services = [],
  promotions = [],
  now = Date.now(),
  onClose,
  onSubmit,
}) {
  const [draft, setDraft] = useState(initialDraft)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Every opening starts from the draft the panel handed in — a dialog that
  // remembered the previous campaign would be a way to save the wrong one.
  useEffect(() => {
    if (!open) return
    setDraft(initialDraft)
    setError('')
    setSaving(false)
  }, [open, initialDraft])

  // Escape closes it: the dialog is a decision, not a page.
  useEffect(() => {
    if (!open) return
    const handler = (event) => {
      if (event.key === 'Escape' && !saving) onClose?.()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, saving, onClose])

  const validation = useMemo(() => validateDraft(draft, { services }), [draft, services])
  const preview = useMemo(
    () => previewRows(draft, { services, promotions, now }),
    [draft, services, promotions, now],
  )

  if (!open || !draft) return null

  const patch = (next) => {
    setError('')
    setDraft((current) => ({ ...current, ...next }))
  }

  const windowLabel =
    toIsoMoment(draft.startsAt) && toIsoMoment(draft.endsAt)
      ? `${formatKyivDateTime(toIsoMoment(draft.startsAt))} — ${formatKyivDateTime(toIsoMoment(draft.endsAt))}`
      : ''

  const candidate = candidateOf(draft)
  const allTermsChosen = !(draft.planIds || []).length
  const better = preview.rows.filter((row) => row.betterElsewhere)

  // Why the campaign cannot be saved yet — shown in words, unless the owner has
  // not even typed a discount (an empty form is not a mistake, it is a start).
  const typedDiscount = Number.isFinite(parseDiscount(draft.discountValue))
  const hint = error || (typedDiscount ? validation.error : '')

  async function submit() {
    if (saving) return
    if (!validation.ok) {
      setError(validation.error || 'Перевірте заповнені поля')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSubmit(draft)
      onClose?.()
    } catch (err) {
      setError(campaignError(err))
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-text/40 backdrop-blur-sm sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Закрити"
        onClick={() => !saving && onClose?.()}
        className="absolute inset-0 cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ad-promotion-dialog-title"
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-lift shadow-text/20 sm:rounded-2xl"
      >
        <header className="flex items-start gap-3 border-b border-line px-5 py-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold to-primary text-dark shadow-sm shadow-primary/25">
            <AdminIcon paths={ICONS.gift} className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="ad-promotion-dialog-title"
              className="font-serif text-lg font-extrabold leading-tight tracking-tight text-text"
            >
              {mode === 'edit' ? 'Змінити акцію' : 'Нова акція'}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
              Акція діє лише для послуги «{serviceLabel || '—'}» — ціни інших послуг вона не змінює.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !saving && onClose?.()}
            aria-label="Закрити"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-text-muted transition-colors hover:bg-bg hover:text-text"
          >
            <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* ── The name ───────────────────────────────────────────────────── */}
          <div>
            <FieldLabel htmlFor="promo-title" hint="до 90 символів">
              Назва акції
            </FieldLabel>
            <input
              id="promo-title"
              value={draft.title}
              disabled={saving}
              onChange={(event) => patch({ title: event.target.value })}
              placeholder="Наприклад: Знижка на VIP до кінця листопада"
              className={`${inputClass} ${validation.fieldErrors.title ? INPUT_ERROR : ''}`}
            />
            <FieldError>{validation.fieldErrors.title}</FieldError>
            <p className="mt-1 text-[11px] leading-relaxed text-text-muted">
              Назву побачить покупець у вікні покупки — пишіть коротко й по суті.
            </p>
          </div>

          {/* ── The discount: a percentage or a sum, never both ─────────────── */}
          <div className="rounded-xl border border-line bg-bg/40 p-3">
            <div
              role="group"
              aria-label="Тип знижки"
              className="flex flex-wrap items-center gap-2"
            >
              {['percent', 'fixed'].map((type) => {
                const active = draft.discountType === type
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={active}
                    disabled={saving}
                    onClick={() => patch({ discountType: type })}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                      active
                        ? 'border-primary bg-gradient-to-r from-primary to-brass-deep text-white shadow-sm shadow-primary/25'
                        : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                    }`}
                  >
                    {AD_DISCOUNT_TYPES[type]}
                  </button>
                )
              })}
              <label className="ml-auto flex items-center gap-1.5">
                <span className="sr-only">Розмір знижки</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={draft.discountType === 'percent' ? 100 : 100000}
                  step={1}
                  value={draft.discountValue}
                  disabled={saving}
                  onChange={(event) => patch({ discountValue: event.target.value })}
                  className={`w-24 rounded-lg border bg-surface px-2.5 py-1.5 text-right text-sm font-bold tabular-nums text-text outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15 ${
                    validation.fieldErrors.discountValue ? 'border-danger/40' : 'border-line'
                  }`}
                />
                <span className="text-sm font-bold text-text-muted">
                  {draft.discountType === 'fixed' ? '₴' : '%'}
                </span>
              </label>
            </div>
            <FieldError>{validation.fieldErrors.discountValue}</FieldError>
            <p className="mt-1.5 text-[11px] leading-relaxed text-text-muted">
              {draft.discountType === 'fixed'
                ? 'Фіксована сума знімається з ціни кожного обраного строку, але не більше за саму ціну.'
                : 'Відсоток знімається з ціни кожного обраного строку; ціна не стає від’ємною.'}
            </p>
          </div>

          {/* ── Which terms of this service ─────────────────────────────────── */}
          <div>
            <FieldLabel hint={allTermsChosen ? 'нічого не обрано — усі строки' : `обрано ${draft.planIds.length}`}>
              Строки, на які діє знижка
            </FieldLabel>
            {terms.length ? (
              <div className="flex flex-wrap gap-1.5">
                {terms.map((term) => {
                  const active = (draft.planIds || []).includes(term.planId)
                  return (
                    <button
                      key={term.planId}
                      type="button"
                      aria-pressed={active}
                      disabled={saving}
                      onClick={() => patch({ planIds: toggleTerm(draft.planIds, term.planId) })}
                      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded border ${
                          active ? 'border-primary bg-primary text-white' : 'border-text-muted/40'
                        }`}
                      >
                        {active ? (
                          <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-2.5 w-2.5" />
                        ) : null}
                      </span>
                      {dayLabel(term.days)}
                      <span className="tabular-nums text-[11px] font-bold opacity-70">
                        {money(term.price)}
                      </span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn">
                У прайсі «{serviceLabel}» немає жодного строку в продажу — спершу додайте тариф у
                «Цінах і тарифах».
              </p>
            )}
            <FieldError>{validation.fieldErrors.planIds}</FieldError>
            <p className="mt-1.5 text-[11px] leading-relaxed text-text-muted">
              {allTermsChosen
                ? 'Знижка діє на всі строки послуги, зокрема на ті, що ви додасте пізніше.'
                : 'Знижка діє лише на обрані строки — інші продаються за звичайною ціною.'}
            </p>
          </div>

          {/* ── When ────────────────────────────────────────────────────────── */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="promo-start" hint="час Києва">
                Початок акції
              </FieldLabel>
              <input
                id="promo-start"
                type="datetime-local"
                value={draft.startsAt}
                disabled={saving}
                onChange={(event) => patch({ startsAt: event.target.value })}
                className={`${inputClass} tabular-nums ${validation.fieldErrors.startsAt ? INPUT_ERROR : ''}`}
              />
              <FieldError>{validation.fieldErrors.startsAt}</FieldError>
            </div>
            <div>
              <FieldLabel htmlFor="promo-end" hint="час Києва">
                Завершення акції
              </FieldLabel>
              <input
                id="promo-end"
                type="datetime-local"
                value={draft.endsAt}
                disabled={saving}
                onChange={(event) => patch({ endsAt: event.target.value })}
                className={`${inputClass} tabular-nums ${validation.fieldErrors.endsAt ? INPUT_ERROR : ''}`}
              />
              <FieldError>{validation.fieldErrors.endsAt}</FieldError>
            </div>
          </div>
          {windowLabel ? (
            <p className="flex items-center gap-1.5 text-[11px] leading-relaxed text-text-muted">
              <AdminIcon paths={['M12 7v5l3 2', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z']} className="h-3 w-3 shrink-0" />
              Акція діє з {windowLabel} за київським часом. Після завершення ціна автоматично стає
              звичайною.
            </p>
          ) : null}

          {/* ── What the buyer will pay ─────────────────────────────────────── */}
          <div className="rounded-xl border border-primary/25 bg-primary/[0.04] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary">
                Що побачить покупець
              </p>
              {candidate ? (
                <span className="rounded-full border border-primary/30 bg-surface px-2 py-0.5 text-[10px] font-bold text-primary">
                  {draft.discountType === 'fixed'
                    ? `−${money(candidate.discountValue)}`
                    : `−${candidate.discountValue} %`}
                </span>
              ) : (
                <span className="text-[10px] font-bold text-text-muted">заповніть знижку й дати</span>
              )}
            </div>

            {preview.rows.length ? (
              <ul className="mt-2 space-y-1">
                {preview.rows.slice(0, 8).map((row) => (
                  <li
                    key={row.planId}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-surface px-2.5 py-1.5"
                  >
                    <span className="text-xs font-semibold text-text">{row.daysLabel}</span>
                    <span className="flex items-center gap-2 text-xs tabular-nums">
                      {row.savings > 0 ? (
                        <>
                          <span className="text-text-muted line-through">{money(row.basePrice)}</span>
                          <span className="font-bold text-price">{money(row.finalPrice)}</span>
                          <span className="rounded-full bg-buy/10 px-1.5 py-0.5 text-[10px] font-bold text-buy">
                            −{money(row.savings)}
                          </span>
                        </>
                      ) : (
                        <span className="text-text-muted">{money(row.basePrice)} — без зміни</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-text-muted">
                У цієї послуги немає строків у продажу — акцію нема на що поширити.
              </p>
            )}

            {preview.totals.savings > 0 ? (
              <p className="mt-2 text-[11px] leading-relaxed text-text-muted">
                Економія на обраних строках:{' '}
                <span className="font-bold text-buy">{money(preview.totals.savings)}</span> — це сума
                знижок за всі строки, покупець платить за один.
              </p>
            ) : null}

            {better.length ? (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-warn/40 bg-warn/10 px-2.5 py-2 text-[11px] leading-relaxed text-warn">
                <AdminIcon paths={['M12 9v4', 'M12 17h.01']} className="mt-0.5 h-3 w-3 shrink-0" />
                <span>
                  На {better.map((row) => row.daysLabel).join(', ')} уже діє акція «
                  {better[0].betterTitle}» з більшою знижкою. Покупець отримає кращу з двох — знижки
                  не додаються.
                </span>
              </p>
            ) : null}
          </div>

          {/* ── A note for the owner ───────────────────────────────────────── */}
          <div>
            <FieldLabel htmlFor="promo-note" hint="не показується покупцям">
              Нотатка для себе
            </FieldLabel>
            <textarea
              id="promo-note"
              rows={2}
              value={draft.note}
              disabled={saving}
              onChange={(event) => patch({ note: event.target.value })}
              placeholder="Наприклад: домовились із постачальником про весняну ціну"
              className={inputClass}
            />
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg/60 px-5 py-3">
          <div className="min-w-0 flex-1">
            {hint ? (
              <p className="flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-danger">
                <AdminIcon paths={['M12 9v4', 'M12 17h.01']} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {hint}
              </p>
            ) : (
              <p className="text-[11px] leading-relaxed text-text-muted">
                Ціни в прайсі не змінюються: акція — це шар над ними, і після її завершення діє
                звичайна ціна.
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => !saving && onClose?.()}
              className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-text/25 hover:text-text"
            >
              Скасувати
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-brass-deep px-4 py-2 text-xs font-bold text-white shadow-sm shadow-primary/25 transition-all hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-3.5 w-3.5" />
              )}
              {mode === 'edit' ? 'Зберегти зміни' : 'Створити акцію'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
