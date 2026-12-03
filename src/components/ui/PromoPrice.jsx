// «149 ₴ 119 ₴ · −30 ₴» — one advertising price under a running campaign.
//
// Every buyer screen that sells a service prints the campaign in exactly this
// way: the base price of the price list struck through, the amount that will
// really be charged, the sum the buyer saves and — where there is room — the
// moment the deal ends in Kyiv time. One component, so the sheet, the price
// table and the receipt can never phrase a discount three different ways.
//
// The numbers themselves are never computed here: they arrive from the server's
// quote (`basePrice`, `finalPrice`, `discountAmount`), which is the same quote
// the checkout charges.

const money = (value) => `${Math.round(Number(value) || 0).toLocaleString('uk-UA')} ₴`

/**
 * The inline price: struck base, the promo price, and the saving as a chip.
 *
 * `size` is 'sm' (inside a table row) or 'md' (the sheet and the receipt), and
 * `tone` colours the amount — «primary» for VIP gold, «buy» for ТОП green, so a
 * row keeps the colour it is recognised by.
 */
export function PromoPrice({
  basePrice = 0,
  price = 0,
  saving = 0,
  tone = 'price',
  size = 'sm',
  className = '',
}) {
  const base = Math.max(0, Math.round(Number(basePrice) || 0))
  const final = Math.max(0, Math.round(Number(price) || 0))
  const saved = Math.max(0, Math.round(Number(saving) || 0))
  const plain = saved <= 0 || base <= final

  const amountClass = size === 'md' ? 'text-[15px]' : 'text-[13px]'
  const baseClass = size === 'md' ? 'text-[12px]' : 'text-[11px]'
  const chipClass = size === 'md' ? 'text-[10.5px] px-1.5 py-[2px]' : 'text-[9.5px] px-1.5 py-[1px]'

  const toneClass =
    tone === 'buy' ? 'text-buy' : tone === 'primary' ? 'text-primary' : 'text-price'

  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 ${className}`}>
      {!plain && (
        <s
          className={`font-sans font-semibold tabular-nums text-text-muted/70 decoration-text-muted/50 ${baseClass}`}
        >
          {money(base)}
        </s>
      )}
      <span className={`font-sans font-extrabold tabular-nums ${amountClass} ${toneClass}`}>
        {money(final)}
      </span>
      {!plain && (
        <span
          className={`inline-flex items-center rounded-full bg-buy/10 font-bold tabular-nums text-buy ${chipClass}`}
          title="Економія за акцією"
        >
          −{money(saved)}
        </span>
      )}
    </span>
  )
}

/**
 * The line under the price: which campaign it is and when it ends, in Kyiv time.
 *
 * Renders nothing without a campaign, so a screen does not have to guard it.
 */
export function PromoNote({ title = '', endsLabel = '', saving = 0, className = '' }) {
  const saved = Math.max(0, Math.round(Number(saving) || 0))
  if (saved <= 0) return null
  const parts = [title ? `Акція «${title}»` : 'Акція', endsLabel ? `діє ${endsLabel}` : ''].filter(
    Boolean,
  )
  return (
    <p
      className={`font-sans text-[10.5px] leading-snug text-text-muted ${className}`}
    >
      {parts.join(' · ')}
      {', далі — звичайна ціна.'}
    </p>
  )
}

export default PromoPrice
