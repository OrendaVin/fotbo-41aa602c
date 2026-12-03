import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPromotionSettings } from '../../services/promotionsApi.js'
import { getPromotionPricing } from '../../services/promotionPricingApi.js'
import useAdOffers from '../../hooks/useAdOffers.js'
import { listingTier, tierDaysLeft } from '../../lib/listingTiers.js'
import { PromoNote, PromoPrice } from '../../components/ui/PromoPrice.jsx'
import { tierCards, tierEndLabel, tierPayPath, plural } from './promotionPlans.js'

// «Підняти об’явлення» — the sheet a seller opens from their own listing.
//
// The sheet only CHOOSES. It sells the two paid rows on top of an ordinary
// publication — VIP (the first row of the home page) and ТОП (the first
// positions of the catalogue and of the recommendations) — and says what the
// owner charges for each, read from the server every time it opens, so a price
// changed in the panel is the price here at once.
//
// The prices and the LENGTHS are not written into this file: they come from the
// owner's price list (РЕКЛАМА › Ціни та тарифи) through `tierCards()`. Pick a row,
// pick a term, and the sheet prints the amount the server will really charge for
// that term — «VIP, 14 днів, 249 ₴» — because both sides read the same rule.
//
// The money is never handled in this small window. Pressing «Перейти до оплати»
// closes the sheet and sends the seller to the receipt screen of
// /payment/tier/:id?tier=…&days=… — one page with the amount, the term, the card
// requisites and one green button. There the server prices the service again,
// and the balance pays first; a transfer takes over only when the balance is
// short. Nothing in this sheet can activate a row: the shop's own confirmation
// does that after the money arrives.
//
// The dialog is a controlled component: the parent decides whether it is open
// and which listing it is for.

const TIER_LOOK = {
  vip: {
    pill: 'bg-gradient-to-br from-brass-light to-primary text-white',
    active: 'border-brass-light bg-brass-light/10 ring-1 ring-brass-light/40',
    idle: 'border-line bg-surface hover:border-brass-light/60',
    dot: 'border-brass-light',
    dotOn: 'bg-brass-light',
    price: 'text-primary',
    icon: <path d="M2.6 7.4l4.3 3.2L12 4l5.1 6.6 4.3-3.2-1.9 10.6H4.5L2.6 7.4z" />,
    filled: true,
  },
  top: {
    pill: 'bg-buy text-white',
    active: 'border-buy bg-buy/5 ring-1 ring-buy/30',
    idle: 'border-line bg-surface hover:border-buy/50',
    dot: 'border-buy',
    dotOn: 'bg-buy',
    price: 'text-buy',
    icon: (
      <>
        <path d="M12 19V5" />
        <path d="M5 12l7-7 7 7" />
      </>
    ),
    filled: false,
  },
}

function TierGlyph({ tier, size = 12 }) {  const look = TIER_LOOK[tier]
  if (!look) return null
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={look.filled ? 'currentColor' : 'none'}
      stroke={look.filled ? 'none' : 'currentColor'}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {look.icon}
    </svg>
  )
}

/** «від 119 ₴ 149 ₴ · 4 терміни на вибір», or «149 ₴ · 7 днів» for a row sold in
 *  one length. The cheapest term is the honest headline, so no screen promises a
 *  price that only the shortest term has — and when a campaign is running that
 *  headline is the DISCOUNTED price, with the base one struck through. */
function tierSummary(item, look) {
  const tariffs = item.tariffs || []
  const many = tariffs.length > 1
  const cheapest = tariffs.reduce(
    (min, row) => (min === null || row.price < min.price ? row : min),
    null
  )
  const base = cheapest?.basePrice ?? cheapest?.price ?? item.price
  const price = cheapest?.price ?? item.price
  const saving = cheapest?.saving || 0
  return (
    <>
      {many && <span className={`font-extrabold ${look.price}`}>від</span>}
      <PromoPrice
        basePrice={base}
        price={price}
        saving={saving}
        tone={item.id === 'top' ? 'buy' : 'primary'}
      />
      <span className="text-text-muted">
        ·{' '}
        {many
          ? `${tariffs.length} ${plural(tariffs.length, ['термін', 'терміни', 'термінів'])} на вибір`
          : item.durationLabel}
      </span>
    </>
  )
}

export default function PromoteDialog({ open, listing, onClose }) {
  const navigate = useNavigate()

  // The owner's prices and lengths — read on every opening, so the sheet never
  // quotes a row the server would charge differently.
  const [settings, setSettings] = useState(null)
  const [pricing, setPricing] = useState(null)
  const [settingsLoading, setSettingsLoading] = useState(true)
  const [tierId, setTierId] = useState('')
  // Which LENGTH of the chosen row the seller wants — a number of days.
  const [termDays, setTermDays] = useState(0)

  // The campaigns running right now (РЕКЛАМА › Акції та знижки), read when the
  // sheet opens: a term under a campaign shows the struck-through base price,
  // the amount that will be charged, the saving and the end of the deal.
  const { offers } = useAdOffers({ enabled: open })

  // Every opening starts clean: a fresh price list and the row the listing
  // already wears, preselected — «Продовжити» must not silently move it.
  useEffect(() => {
    if (!open) return
    setTierId('')
    setTermDays(0)

    let alive = true
    setSettingsLoading(true)
    Promise.allSettled([getPromotionSettings(), getPromotionPricing()])
      .then(([settingsResult, pricingResult]) => {
        if (!alive) return
        setSettings(settingsResult.status === 'fulfilled' ? settingsResult.value : null)
        setPricing(pricingResult.status === 'fulfilled' ? pricingResult.value : null)
      })
      .finally(() => {
        if (alive) setSettingsLoading(false)
      })

    return () => {
      alive = false
    }
  }, [open, listing?.id])

  // Escape closes the sheet, and the page behind it must not scroll while it is
  // open — otherwise the dialog drifts away from the finger on a phone.
  useEffect(() => {
    if (!open) return
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  // Both rows with the live prices and the lengths each one is sold in. `tiers`
  // is what the sheet draws (a switched-off row is drawn greyed out), `buyable`
  // is what can actually be bought.
  const tiers = useMemo(() => tierCards(settings, pricing, offers), [settings, pricing, offers])
  const buyable = useMemo(() => tiers.filter((tier) => tier.onSale), [tiers])

  useEffect(() => {
    if (!open) return
    const current = listingTier(listing)
    setTierId((prev) => {
      if (prev && buyable.some((tier) => tier.id === prev)) return prev
      if (buyable.some((tier) => tier.id === current)) return current
      return buyable[0]?.id || ''
    })
  }, [open, listing, buyable])

  const tier = useMemo(() => tiers.find((item) => item.id === tierId) || null, [tiers, tierId])

  // The lengths the chosen row is sold in. A row whose price list has never been
  // filled in still has its one length from the older settings row, so the sheet
  // never offers a purchase without a term.
  const terms = useMemo(() => {
    if (!tier || !tier.onSale) return []
    if (tier.tariffs?.length) return tier.tariffs
    return [
      {
        days: tier.days,
        price: tier.price,
        priceLabel: tier.priceLabel,
        durationLabel: tier.durationLabel,
      },
    ]
  }, [tier])

  // A term that is still for sale stays chosen; otherwise the row's own length
  // is preselected (the one the price list highlights), so switching VIP → ТОП
  // never points at a term that is gone.
  useEffect(() => {
    if (!terms.length) {
      setTermDays(0)
      return
    }
    const preferred = terms.find((row) => row.days === tier?.days)?.days || terms[0].days
    setTermDays((prev) => (terms.some((row) => row.days === prev) ? prev : preferred))
  }, [terms, tier])

  const term = useMemo(
    () => terms.find((row) => row.days === termDays) || terms[0] || null,
    [terms, termDays]
  )

  const currentTier = listingTier(listing)
  const currentLeft = tierDaysLeft(listing)

  if (!open || !listing) return null

  // The whole point of the sheet: hand the seller over to the receipt screen
  // with BOTH choices written into the address — the row and its length. The
  // sheet closes first, so going back never lands on a half-open dialog.
  function goToPayment() {
    if (!tier || !term) return
    onClose?.()
    navigate(tierPayPath(listing.id, tier.id, term.days))
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-dark/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promote-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-surface shadow-lift shadow-dark/40 sm:max-w-xl sm:rounded-2xl">
        {/* Dark-navy header band — the same ink as the prices */}
        <div className="relative bg-price px-5 py-4 text-white sm:px-6">
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6L6 18" />
              <path d="M6 6l12 12" />
            </svg>
          </button>

          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-white/60">
            Реклама об’явлення · крок 1 із 2
          </p>
          <h2 id="promote-title" className="mt-1 pr-8 font-serif text-xl font-extrabold leading-tight">
            Оберіть ряд і термін
          </h2>
          <p className="mt-1 line-clamp-1 font-sans text-[12px] text-white/70">{listing.name}</p>
        </div>

        <div className="px-5 py-5 sm:px-6">
          {currentTier !== 'none' && currentLeft > 0 && (
            <p className="mb-4 rounded-lg border border-buy/30 bg-buy/10 px-3 py-2 font-sans text-[12px] leading-relaxed text-buy">
              Зараз об’явлення в ряді {currentTier === 'vip' ? 'VIP' : 'ТОП'} — залишилось{' '}
              {currentLeft} {plural(currentLeft, ['день', 'дні', 'днів'])}. Нові дні додадуться до
              цього терміну.
            </p>
          )}

          {settingsLoading ? (
            <div className="space-y-2">
              <div className="h-24 animate-pulse rounded-xl bg-bg" />
              <div className="h-24 animate-pulse rounded-xl bg-bg" />
            </div>
          ) : buyable.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-bg px-4 py-8 text-center">
              <p className="font-sans text-sm font-bold text-text">Реклама тимчасово недоступна</p>
              <p className="mx-auto mt-1 max-w-sm font-sans text-[12px] leading-relaxed text-text-muted">
                Власник сайту вимкнув обидва платні ряди. Об’явлення й далі показується в каталозі у
                звичайному режимі — спробуйте пізніше.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 rounded-lg border border-line px-4 py-2.5 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
              >
                Закрити
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {tiers.map((item) => {
                  const look = TIER_LOOK[item.id]
                  const active = item.id === tierId
                  const disabled = !item.onSale
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => setTierId(item.id)}
                      aria-pressed={active}
                      className={`flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition-all duration-200 ${
                        disabled
                          ? 'cursor-not-allowed border-line bg-bg/60 opacity-70'
                          : active
                            ? look.active
                            : look.idle
                      }`}
                    >
                      <span
                        className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${
                          active && !disabled ? look.dot : 'border-line'
                        }`}
                      >
                        {active && !disabled && (
                          <span className={`h-2 w-2 rounded-full ${look.dotOn}`} />
                        )}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-[10px] font-extrabold uppercase tracking-[0.1em] ${look.pill}`}
                          >
                            <TierGlyph tier={item.id} size={9} />
                            {item.label}
                          </span>
                          <span className="font-sans text-[13px] font-bold text-text">
                            {item.title}
                          </span>
                        </span>

                        <span className="mt-1 block font-sans text-[11px] leading-snug text-text-muted">
                          {item.where}
                        </span>

                        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-sans text-[11px]">
                          {disabled ? (
                            <span className="font-bold text-text-muted">
                              {item.enabled
                                ? 'Немає активних термінів — купити неможливо'
                                : 'Вимкнено — купити неможливо'}
                            </span>
                          ) : (
                            tierSummary(item, look)
                          )}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* The lengths of the chosen row, with their live prices. Only a
                  term that is actually on sale can be picked, so the amount
                  below is always a price the server will charge. */}
              {tier && terms.length > 0 && (
                <div className="mt-4">
                  <p className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-text-muted">
                    Термін розміщення
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {terms.map((row) => {
                      const picked = row.days === term?.days
                      const look = TIER_LOOK[tier.id]
                      return (
                        <button
                          key={row.days}
                          type="button"
                          onClick={() => setTermDays(row.days)}
                          aria-pressed={picked}
                          className={`rounded-xl border px-2 py-2 text-center transition-all duration-200 ${
                            picked
                              ? look.active
                              : 'border-line bg-surface hover:border-primary/40'
                          }`}
                        >
                          <span className="block font-sans text-[12px] font-bold text-text">
                            {row.durationLabel}
                          </span>
                          <span className="mt-0.5 flex flex-col items-center gap-0.5">
                            {row.hasDiscount && (
                              <s className="font-sans text-[10px] font-semibold tabular-nums text-text-muted/70">
                                {row.basePriceLabel}
                              </s>
                            )}
                            <span
                              className={`font-sans text-[12px] font-extrabold tabular-nums ${
                                picked ? look.price : 'text-text-muted'
                              }`}
                            >
                              {row.priceLabel}
                            </span>
                            {row.hasDiscount && (
                              <span className="rounded-full bg-buy/10 px-1.5 py-[1px] font-sans text-[9px] font-bold tabular-nums text-buy">
                                −{row.savingLabel}
                              </span>
                            )}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Total — the same amount the receipt on the next screen prints */}
              {tier && term && (
                <div className="mt-4 rounded-xl border border-line bg-bg px-3.5 py-3">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">
                        Разом
                      </p>
                      <p className="mt-0.5 font-sans text-[11px] text-text-muted">
                        {tier.title} · {term.durationLabel}
                        {currentTier !== 'none' && currentLeft > 0
                          ? ` · +${currentLeft} ${plural(currentLeft, ['день', 'дні', 'днів'])}`
                          : ''}
                      </p>
                      <p className="mt-0.5 font-sans text-[11px] text-text-muted">
                        Діятиме до {tierEndLabel(listing, term.days)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      {term.hasDiscount && (
                        <s className="block font-sans text-[11px] font-semibold tabular-nums text-text-muted/70">
                          {term.basePriceLabel}
                        </s>
                      )}
                      <p className="font-serif text-2xl font-extrabold tabular-nums text-price">
                        {term.priceLabel}
                      </p>
                      {term.hasDiscount && (
                        <span className="mt-0.5 inline-flex items-center rounded-full bg-buy/10 px-2 py-[2px] font-sans text-[10px] font-bold tabular-nums text-buy">
                          Економія {term.savingLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  {term.hasDiscount && (
                    <PromoNote
                      title={term.promotionTitle}
                      endsLabel={term.endsLabel}
                      saving={term.saving}
                      className="mt-2 border-t border-line pt-2"
                    />
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={goToPayment}
                disabled={!tier || !term}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Перейти до оплати
                {term ? ` · ${term.priceLabel}` : ''}
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  <path d="M13 6l6 6-6 6" />
                </svg>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="mt-2 w-full rounded-lg border border-line px-4 py-2.5 font-sans text-sm font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
              >
                Скасувати
              </button>

              <p className="mt-2 text-center font-sans text-[10px] leading-relaxed text-text-muted">
                Далі — сторінка оплати з сумою, номером картки та кодом переказу. Списуємо з балансу,
                а якщо на ньому не вистачить — покажемо реквізити картки. Ряд увімкнеться після
                підтвердження оплати власником.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
