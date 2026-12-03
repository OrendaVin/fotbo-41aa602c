import { AdminIcon } from './adminNav.js'
import { dayLabel } from '../../lib/promotionPricing.js'

// ONE ROW OF AN ADVERTISING PRICE LIST — «7 днів · 149 ₴ · увімкнено».
//
// The row owns no state. The panel keeps the draft (see PromotionPricingPanel),
// this file draws one line of it and reports every keystroke back. That is what
// keeps a half-typed «1» in a price box from ever reaching the store: only a
// draft the panel has accepted is ever sent to the server.
//
// Two shapes of the same row:
//   • an open-ended service (VIP, ТОП, підняття, виділення, банери) — the owner
//     types the length himself, so the days box is an input and the row can be
//     removed;
//   • the «тов-баннер» — sold only for 1, 2, 3, 4, 5, 15 and 30 days, so the
//     length is printed and cannot be edited or deleted. Its price and its
//     switch stay fully editable, because that is what the owner sells.

const INPUT =
  'rounded-lg border bg-bg px-2.5 py-2 text-sm font-semibold tabular-nums text-text outline-none transition-colors placeholder:font-normal focus:bg-surface'

/** The panel's switch — a real `role="switch"`, keyboard operable, gold-free in
 *  the track so it never looks like a button that runs an action. */
export function ToggleSwitch({
  checked,
  onChange,
  label,
  onText = 'Увімкнено',
  offText = 'Вимкнено',
  disabled = false,
  size = 'md',
}) {
  const compact = size === 'sm'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex shrink-0 items-center gap-2 rounded-lg border font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
      } ${
        checked
          ? 'border-buy/30 bg-buy/10 text-buy hover:bg-buy/15'
          : 'border-line bg-bg text-text-muted hover:border-text/25 hover:text-text'
      }`}
    >
      <span
        aria-hidden="true"
        className={`relative h-3.5 w-6 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-buy' : 'bg-text-muted/35'
        }`}
      >
        <span
          className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white shadow-sm transition-all duration-200 ${
            checked ? 'left-3' : 'left-0.5'
          }`}
        />
      </span>
      <span className="whitespace-nowrap">{checked ? onText : offText}</span>
    </button>
  )
}

/**
 * One tariff of one service.
 *
 * `errors` is `{ days?: string, price?: string }` — the panel's verdict on this
 * row, printed under it so the owner sees WHICH box is wrong, not just that the
 * form cannot be saved.
 *
 * `savedPrice` is the price this length has IN THE STORE: when the typed price
 * differs, the row says «було 149 ₴» next to the box, so an owner reading a long
 * list sees what the save will move without remembering what it was.
 */
export default function PromotionTariffRow({
  row,
  errors = null,
  locked = false,
  saving = false,
  canRemove = true,
  savedPrice = null,
  onChange,
  onRemove,
}) {
  const days = Number(String(row.days).trim()) || 0
  const priceValue = String(row.price ?? '')
  const priceNumber = Number(priceValue.replace(/[^\d.-]/g, ''))
  const free = row.active && priceValue !== '' && Number.isFinite(priceNumber) && Math.round(priceNumber) === 0
  const invalid = Boolean(errors && (errors.days || errors.price))
  const wasPrice =
    savedPrice !== null && savedPrice !== undefined && Number.isFinite(priceNumber)
      ? Math.round(priceNumber)
      : null
  const priceMoved = wasPrice !== null && wasPrice !== savedPrice

  return (
    <li
      className={`rounded-xl border px-3 py-2.5 transition-colors ${
        invalid
          ? 'border-danger/40 bg-danger/10'
          : row.active
            ? 'border-line bg-surface hover:border-primary/25'
            : 'border-line bg-bg/50'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-nowrap">
        {/* ── Length: a printed fact for the тов-баннер, an input otherwise ── */}
        <div className="flex min-w-0 items-center gap-1.5">
          {locked ? (
            <span
              className={`inline-flex min-w-[4.5rem] items-center justify-center rounded-lg border px-2 py-2 text-sm font-bold tabular-nums ${
                row.active ? 'border-primary/25 bg-primary/5 text-primary' : 'border-line bg-bg text-text-muted'
              }`}
            >
              {dayLabel(days)}
            </span>
          ) : (
            <label className="flex items-center gap-1.5">
              <span className="sr-only">Строк розміщення, днів</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                step={1}
                value={row.days}
                disabled={saving}
                onChange={(event) => onChange({ days: event.target.value })}
                className={`${INPUT} w-[4.5rem] text-center disabled:opacity-60 ${
                  errors?.days ? 'border-danger/40' : 'border-line focus:border-primary'
                }`}
              />
              <span className="whitespace-nowrap text-xs text-text-muted">
                {days === 1 ? 'день' : days >= 2 && days <= 4 ? 'дні' : 'днів'}
              </span>
            </label>
          )}
        </div>

        {/* ── Price ─────────────────────────────────────────────────────────── */}
        <label className="flex items-center gap-1">
          <span className="sr-only">{`Ціна за ${dayLabel(days)}`}</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={1000000}
            step={1}
            value={priceValue}
            disabled={saving}
            onChange={(event) => onChange({ price: event.target.value })}
            className={`${INPUT} w-[6.5rem] text-right disabled:opacity-60 ${
              errors?.price ? 'border-danger/40' : 'border-line focus:border-primary'
            }`}
          />
          <span className="text-sm font-semibold text-text-muted">₴</span>
        </label>

        {/* ── What this length costs today, when the box already moved ──────── */}
        {priceMoved && (
          <span
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-line bg-bg px-2 py-0.5 text-[10px] font-bold tabular-nums text-text-muted"
            title={`Збережена ціна — ${savedPrice} ₴`}
          >
            <span aria-hidden="true" className="font-normal">
              було
            </span>
            {savedPrice} ₴
          </span>
        )}

        {/* ── Whether this length is on sale ────────────────────────────────── */}
        <div className="ml-auto flex items-center gap-2">
          {locked && (
            <span
              className="hidden items-center gap-1 rounded-full border border-line bg-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-text-muted lg:inline-flex"
              title="Строк «тов-баннера» фіксований — змінюється лише ціна"
            >
              <AdminIcon paths={['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4']} className="h-3 w-3" />
              фіксований строк
            </span>
          )}
          <ToggleSwitch
            size="sm"
            checked={row.active}
            disabled={saving}
            label={`Тариф ${dayLabel(days)} на сайті`}
            onText="У продажу"
            offText="Вимкнено"
            onChange={(next) => onChange({ active: next })}
          />
          {!locked && (
            <button
              type="button"
              onClick={onRemove}
              disabled={saving || !canRemove}
              aria-label={`Видалити тариф ${dayLabel(days)}`}
              title={canRemove ? 'Видалити тариф' : 'У послуги має лишитися хоча б один тариф'}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-danger/30 hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
            >
              <AdminIcon
                paths={['M3 6h18', 'M8 6V4h8v2', 'M6 6l1 14h10l1-14', 'M10 10v7', 'M14 10v7']}
                className="h-3.5 w-3.5"
              />
            </button>
          )}
        </div>
      </div>

      {/* ── Why this row cannot be saved ───────────────────────────────────── */}
      {errors?.days || errors?.price ? (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-danger">
          {errors.days && <span>{errors.days}</span>}
          {errors.price && <span>{errors.price}</span>}
        </p>
      ) : free ? (
        <p className="mt-1.5 text-[11px] text-text-muted">
          Ціна 0 ₴ — тариф безкоштовний. Щоб прибрати його з продажу, вимкніть перемикач.
        </p>
      ) : !row.active ? (
        <p className="mt-1.5 text-[11px] text-text-muted">
          Тариф вимкнено: цей строк не пропонується покупцям, ціна збережена.
        </p>
      ) : null}
    </li>
  )
}
