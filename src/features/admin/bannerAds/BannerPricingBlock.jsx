// ── КРОК 07 · СКІЛЬКИ ЦЕ КОШТУЄ — прочитано з прайсу, не набрано руками ───
//
// The panel owns no prices. Every figure printed here was read from the price
// list the owner already edits in «Баннерна реклама → Ціни та знижки» — the
// `promotionPricing` / `promotionTariffs` rows of the «Банери на сайті» service,
// with the live campaigns applied by the same engine the checkout charges with
// (src/lib/adPromotions.js, through src/lib/bannerPricing.js).
//
// SO THIS BAND IS A LEDGER, NOT A FORM. It answers the three questions an
// advertiser asks in one breath — «за який строк?», «скільки без знижки?»,
// «скільки з нею?» — and then the fourth: «скільки заплатить цей». The only
// input is the owner's own amount («індивідуальна вартість»), because a special
// deal for one advertiser is a decision nobody can derive from a price list.
//
// THE PERIOD IS NOT A FIELD EITHER. It is the distance between the two dates of
// the show (step 08), which is why the price appears, changes and disappears as
// those two dates are edited — one fact, one place. When the period matches no
// length on sale, the band says which length was charged and why
// (`BANNER_TERM_NOTE`), so «чому 900, а не 750?» is answered before the order.
//
// NOTHING IS WRITTEN HERE. The save settles the same numbers on the banner row
// (src/lib/bannerPricing.js → applyBannerPricing), which freezes them: raising a
// tariff tomorrow must not rewrite what this advertiser was quoted today.

import { useId } from 'react'
import { Link } from 'react-router-dom'
import {
  CHIP_GOLD,
  CHIP_QUIET,
  ERROR_TEXT,
  EYEBROW,
  HEAD_HINT,
  HEAD_TITLE,
  HINT,
  LABEL,
  NOTE_TEXT,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
  WARN_TEXT,
  fieldClass,
} from './bannerAdsUi.js'
import { priceViewOfDraft } from './bannerFormDraft.js'
import { bannerAdsPath } from '../bannerAdsNav.js'

const text = (value) => String(value ?? '').trim()

/** One line of the ledger: a quiet label, a right-aligned figure. */
function MoneyRow({ label, value, hint = '', strong = false }) {
  return (
    <div
      className={`flex items-baseline justify-between gap-2 py-1 ${
        strong ? 'mt-0.5 border-t border-gold/30 pt-1.5' : 'border-b border-line-dark/60'
      }`}
    >
      <dt className="shrink-0 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter">
        {label}
      </dt>
      <dd className="min-w-0 text-right">
        <span
          className={`tabular-nums ${
            strong
              ? 'text-[15px] font-extrabold text-gold'
              : 'text-[11.5px] font-semibold text-white'
          }`}
        >
          {value}
        </span>
        {hint ? (
          <span className="block truncate text-[9.5px] font-semibold leading-snug text-pewter">
            {hint}
          </span>
        ) : null}
      </dd>
    </div>
  )
}

/**
 * What the chosen place, page and period cost — with the owner's own amount as
 * the single overridable number.
 *
 * `pricing` is the `pricing` block of the options endpoint (`bannerTerms()`):
 * every length on sale with the price of this moment, already labelled. `draft`
 * supplies the two dates and the individual amount.
 */
export default function BannerPricingBlock({
  draft = {},
  pricing = null,
  now = Date.now(),
  setField = () => {},
  saving = false,
  error = '',
}) {
  const terms = Array.isArray(pricing?.terms) ? pricing.terms : []
  const view = priceViewOfDraft(draft, terms, now)
  const priceId = useId()
  const offSale = pricing ? pricing.enabled === false : false
  const noTerms = pricing && !terms.length

  return (
    <section className={PANEL}>
      <header className={PANEL_HEAD}>
        <div className="min-w-0">
          <p className={EYEBROW}>Крок 07 · Вартість розміщення</p>
          <h3 className={HEAD_TITLE}>Ціна з прайсу реклами</h3>
          <p className={HEAD_HINT}>
            Базова ціна, знижка й сума рахуються за строк, який дають дві дати показу, — за прайсом
            «Ціни та знижки».
          </p>
        </div>
        <Link
          to={bannerAdsPath('pricing', 'prices')}
          className="shrink-0 text-[10px] font-bold text-pewter underline decoration-gold/40 underline-offset-2 transition-colors hover:text-champagne"
        >
          Прайс →
        </Link>
      </header>

      <div className={PANEL_BODY}>
        <dl className="rounded-lg border border-line-dark bg-graphite/40 px-2 py-1">
          <MoneyRow
            label="Строк показу"
            value={view.termLabel || (view.days ? `${view.days} дн.` : 'не задано')}
            hint={
              view.termLabel && !view.exact && view.days
                ? `період ${view.days} дн. — рахуємо за найближчий тариф`
                : ''
            }
          />
          <MoneyRow
            label="Базова вартість"
            value={view.matched || view.isManual ? view.baseLabel : '—'}
            hint={text(pricing?.serviceLabel) || 'Банери на сайті'}
          />
          <MoneyRow
            label="Знижка"
            value={view.hasDiscount ? `− ${view.discountLabel}` : 'немає'}
            hint={
              view.hasDiscount
                ? [view.percent ? `${view.percent}%` : '', text(view.promotionTitle)]
                    .filter(Boolean)
                    .join(' · ')
                : ''
            }
          />
          <MoneyRow
            label={view.isManual ? 'Разом (індивідуальна)' : 'Разом'}
            value={view.priced ? view.finalLabel : '—'}
            hint={
              view.isManual
                ? 'ціну вказав адміністратор'
                : view.hasDiscount
                  ? `економія ${view.discountLabel}`
                  : ''
            }
            strong
          />
        </dl>

        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <span className={view.isManual ? CHIP_GOLD : CHIP_QUIET}>
            {view.isManual ? 'Індивідуальна ціна' : 'За тарифом'}
          </span>
          {view.isManual ? (
            <span className="text-[9.5px] leading-snug text-pewter">
              Тариф лишається {view.baseLabel}
            </span>
          ) : null}
        </div>

        {view.note ? <p className={NOTE_TEXT}>{view.note}</p> : null}
        {offSale ? (
          <p className={WARN_TEXT}>
            Послугу «{text(pricing?.serviceLabel) || 'Банери на сайті'}» вимкнено в «Цінах та
            знижках» — банер збережеться, але за тарифом ціна не порахується.
          </p>
        ) : null}
        {noTerms && !offSale ? (
          <p className={WARN_TEXT}>
            У «Цінах та знижках» немає жодного строку для банерів на сайті — ціну взяти нема звідки.
            Додайте тариф, і сума з’явиться сама.
          </p>
        ) : null}

        <div className="mt-2">
          <label htmlFor={priceId} className={LABEL}>
            Індивідуальна вартість, грн
          </label>
          <input
            id={priceId}
            type="number"
            min="0"
            step="1"
            value={draft?.price || ''}
            onChange={(event) => setField('price', event.target.value)}
            disabled={saving}
            placeholder={view.priced ? String(view.final) : '0'}
            className={fieldClass(Boolean(error))}
          />
          {error ? (
            <p className={ERROR_TEXT}>{error}</p>
          ) : (
            <p className={HINT}>
              Порожньо — сума береться з прайсу. Заповніть, якщо цьому рекламодавцю погоджено
              особливу ціну.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
