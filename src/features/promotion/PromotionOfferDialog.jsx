// «Бажаєте більше переглядів?» — вікно, що стоїть МІЖ формою оголошення і
// його публікацією.
//
// Продавець натиснув «Опублікувати» — і оголошення ще не створене. Спершу це
// вікно: звичайна безкоштовна публікація, VIP або ТОП. Обидва платні ряди
// показані з тією ціною, яку сервер справді спише: ціни й терміни приходять із
// прайсу власника (РЕКЛАМА › Ціни та тарифи), а чинна акція — з
// РЕКЛАМА › Акції та знижки, тому перекреслена ціна, сума до сплати й
// економія тут ті самі, що на сторінці оплати.
//
// Нічого не купується у вікні: вибір VIP/ТОП лише веде на наявну сторінку
// оплати, а ряд вмикає підтвердження оплати власником. Кнопка ✕ (і Esc)
// означає «опублікувати без просування» — безкоштовно й без списань; це
// написано під кнопками, щоб закриття не було несподіванкою.
//
// Вікно кероване ззовні: `open` вирішує батько, `publishing` показує, що
// оголошення вже створюється (кнопки на цей час заблоковані).

import { useEffect, useMemo, useState } from 'react'
import { getPromotionPricing } from '../../services/promotionPricingApi.js'
import { getPromotionSettings } from '../../services/promotionsApi.js'
import useAdOffers from '../../hooks/useAdOffers.js'
import { PromoNote, PromoPrice } from '../../components/ui/PromoPrice.jsx'
import { tierCards } from './promotionPlans.js'

// Ті самі два кольори рядів, що й у великому вікні просування: латунь у VIP,
// зелений у ТОП. Тут — лише те, що потрібно маленькій картці вибору.
const ROW_LOOK = {
  vip: {
    pill: 'bg-gradient-to-br from-brass-light to-primary text-white',
    dot: 'border-brass-light',
    dotOn: 'bg-brass-light',
    active: 'border-brass-light bg-brass-light/[0.08]',
    from: 'text-primary',
  },
  top: {
    pill: 'bg-buy text-white',
    dot: 'border-buy',
    dotOn: 'bg-buy',
    active: 'border-buy bg-buy/[0.06]',
    from: 'text-buy',
  },
  free: {
    pill: 'bg-bg text-text-muted ring-1 ring-line',
    dot: 'border-line',
    dotOn: 'bg-text-muted',
    active: 'border-primary/45 bg-bg',
    from: 'text-text-muted',
  },
}

/** «від» — коли ряд продається кількома термінами, найдешевший і є заголовком. */
const cheapestOf = (item) => {
  const rows =
    item?.tariffs?.length > 0
      ? item.tariffs
      : [{ days: item?.days || 0, price: item?.price || 0, basePrice: item?.price || 0, saving: 0 }]
  return rows.reduce((min, row) => (min === null || row.price < min.price ? row : min), null)
}

export default function PromotionOfferDialog({
  open = false,
  listing = null,
  publishing = false,
  onClose,
  onFree,
  onChoose,
}) {
  const [settings, setSettings] = useState(null)
  const [pricing, setPricing] = useState(null)
  const [loading, setLoading] = useState(false)
  const [pricesFailed, setPricesFailed] = useState(false)
  const [choice, setChoice] = useState('free')
  const [days, setDays] = useState(0)

  // Чинні акції — щоб термін під акцією показував перекреслену ціну прайсу.
  const { offers } = useAdOffers({ enabled: open })

  useEffect(() => {
    if (!open) return undefined
    let alive = true
    setLoading(true)
    setPricesFailed(false)
    Promise.allSettled([getPromotionSettings(), getPromotionPricing()])
      .then(([settingsResult, pricingResult]) => {
        if (!alive) return
        setSettings(settingsResult.status === 'fulfilled' ? settingsResult.value : null)
        setPricing(pricingResult.status === 'fulfilled' ? pricingResult.value : null)
        // Обидва джерела мовчать — ряди не намалювати, але публікація мусить
        // лишатися можливою: вікно про це скаже й дасть безкоштовний шлях.
        setPricesFailed(
          settingsResult.status === 'rejected' && pricingResult.status === 'rejected'
        )
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [open])

  // Esc — те саме, що ✕: безкоштовна публікація. Поки вікно відкрите, сторінка
  // під ним не прокручується, інакше на телефоні воно «їде» з-під пальця.
  useEffect(() => {
    if (!open) return undefined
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

  const tiers = useMemo(() => tierCards(settings, pricing, offers), [settings, pricing, offers])
  const buyable = useMemo(() => tiers.filter((tier) => tier.onSale), [tiers])

  // Кожне відкриття починається з безкоштовного варіанта: ніщо платне не
  // вибране за продавця.
  useEffect(() => {
    if (!open) return
    setChoice('free')
    setDays(0)
  }, [open])

  const tier = useMemo(() => buyable.find((row) => row.id === choice) || null, [buyable, choice])

  const terms = useMemo(() => {
    if (!tier) return []
    if (tier.tariffs?.length) return tier.tariffs
    return [
      {
        days: tier.days,
        price: tier.price,
        priceLabel: tier.priceLabel,
        basePrice: tier.price,
        basePriceLabel: tier.priceLabel,
        durationLabel: tier.durationLabel,
        saving: 0,
        hasDiscount: false,
      },
    ]
  }, [tier])

  // Обраний термін лишається, поки він у продажу; інакше беремо основний
  // термін ряду — щоб перехід VIP → ТОП не вказував на зниклий термін.
  useEffect(() => {
    if (!terms.length) {
      setDays(0)
      return
    }
    const preferred = terms.find((row) => row.days === tier?.days)?.days || terms[0].days
    setDays((prev) => (terms.some((row) => row.days === prev) ? prev : preferred))
  }, [terms, tier])

  const term = useMemo(
    () => terms.find((row) => row.days === days) || terms[0] || null,
    [terms, days]
  )

  if (!open) return null

  const paid = Boolean(tier && term)

  function act() {
    if (publishing) return
    if (paid) onChoose?.({ tier: tier.id, days: term.days })
    else onFree?.()
  }

  const actionLabel = publishing
    ? 'Публікуємо…'
    : paid
      ? `Опублікувати з ${tier.label} · ${term.priceLabel}`
      : 'Опублікувати без просування'

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-dark/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promotion-offer-title"
    >
      {/* Клік по тлу навмисно нічого не робить: із цього вікна будь-яке
          закриття = безкоштовна публікація, тож воно мусить бути свідомим —
          ✕, Esc або кнопка. */}
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-surface shadow-lift shadow-dark/40 sm:rounded-2xl">
        {/* Шапка — та сама темна смуга, що й у вікнах тарифів і просування. */}
        <div className="relative bg-dark px-5 py-4 text-white sm:px-6">
          <button
            type="button"
            onClick={onClose}
            disabled={publishing}
            aria-label="Закрити й опублікувати без просування"
            className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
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
            Оголошення ще не опубліковане
          </p>
          <h2
            id="promotion-offer-title"
            className="mt-1 pr-8 font-serif text-lg font-extrabold leading-tight sm:text-xl"
          >
            Бажаєте більше переглядів?
          </h2>
          <p className="mt-1 line-clamp-1 font-sans text-[12px] text-white/70">
            {listing?.name ? listing.name : 'Ваше оголошення'}
            {listing?.price ? ` · ${listing.price}` : ''}
          </p>
        </div>

        <div className="px-5 py-4 sm:px-6">
          {pricesFailed && (
            <p className="mb-3 rounded-lg border border-warn/30 bg-warn/[0.07] px-3 py-2 font-sans text-[11.5px] leading-snug text-warn">
              Ціни просування зараз недоступні. Опублікуйте оголошення безкоштовно — VIP чи ТОП
              можна буде купити пізніше з розділу «Мої оголошення».
            </p>
          )}

          <div className="space-y-1.5">
            {loading ? (
              <>
                <div className="h-[52px] animate-pulse rounded-xl bg-bg" />
                <div className="h-[52px] animate-pulse rounded-xl bg-bg" />
              </>
            ) : (
              buyable.map((item) => {
                const look = ROW_LOOK[item.id] || ROW_LOOK.free
                const active = choice === item.id
                const cheapest = cheapestOf(item)
                const many = (item.tariffs?.length || 0) > 1
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setChoice(item.id)}
                    aria-pressed={active}
                    className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all duration-200 ${
                      active ? look.active : 'border-line bg-surface hover:border-primary/40'
                    }`}
                  >
                    <span
                      className={`mt-[3px] grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${
                        active ? look.dot : 'border-line'
                      }`}
                    >
                      {active && <span className={`h-2 w-2 rounded-full ${look.dotOn}`} />}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span
                          className={`inline-flex items-center rounded-full px-1.5 py-[1px] font-sans text-[9.5px] font-extrabold uppercase tracking-[0.1em] ${look.pill}`}
                        >
                          {item.label}
                        </span>
                        <span className="min-w-0 truncate font-sans text-[12.5px] font-bold text-text">
                          {item.title}
                        </span>
                      </span>
                      <span className="mt-0.5 line-clamp-1 font-sans text-[11px] leading-snug text-text-muted">
                        {item.where}
                      </span>
                    </span>

                    <span className="shrink-0 text-right font-sans text-[11px]">
                      {many && (
                        <span className={`font-extrabold ${active ? look.from : ''}`}>від </span>
                      )}
                      <PromoPrice
                        basePrice={cheapest?.basePrice ?? cheapest?.price ?? item.price}
                        price={cheapest?.price ?? item.price}
                        saving={cheapest?.saving || 0}
                        tone={item.id === 'top' ? 'buy' : 'primary'}
                      />
                    </span>
                  </button>
                )
              })
            )}

            {/* Третій, завжди доступний варіант — звичайна безкоштовна публікація. */}
            <button
              type="button"
              onClick={() => setChoice('free')}
              aria-pressed={choice === 'free'}
              className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all duration-200 ${
                choice === 'free'
                  ? ROW_LOOK.free.active
                  : 'border-line bg-surface hover:border-primary/40'
              }`}
            >
              <span
                className={`mt-[3px] grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${
                  choice === 'free' ? ROW_LOOK.free.dot : 'border-line'
                }`}
              >
                {choice === 'free' && (
                  <span className={`h-2 w-2 rounded-full ${ROW_LOOK.free.dotOn}`} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-sans text-[12.5px] font-bold text-text">
                  Без просування
                </span>
                <span className="mt-0.5 block font-sans text-[11px] leading-snug text-text-muted">
                  Звичайна публікація в каталозі — безкоштовно
                </span>
              </span>
              <span className="shrink-0 font-sans text-[12px] font-extrabold text-buy">0 ₴</span>
            </button>
          </div>

          {/* Терміни обраного ряду з живою ціною — тільки те, що справді продається. */}
          {tier && terms.length > 0 && (
            <div className="mt-3">
              <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted">
                Термін розміщення
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {terms.map((row) => {
                  const picked = row.days === term?.days
                  return (
                    <button
                      key={row.days}
                      type="button"
                      onClick={() => setDays(row.days)}
                      aria-pressed={picked}
                      className={`rounded-lg border px-2.5 py-1.5 text-center transition-all duration-200 ${
                        picked
                          ? 'border-primary bg-primary/[0.08]'
                          : 'border-line bg-surface hover:border-primary/40'
                      }`}
                    >
                      <span className="block font-sans text-[11.5px] font-bold text-text">
                        {row.durationLabel}
                      </span>
                      <span className="mt-0.5 flex items-baseline justify-center gap-1">
                        {row.hasDiscount && (
                          <s className="font-sans text-[9.5px] font-semibold tabular-nums text-text-muted/70">
                            {row.basePriceLabel}
                          </s>
                        )}
                        <span
                          className={`font-sans text-[11px] font-extrabold tabular-nums ${
                            picked ? 'text-price' : 'text-text-muted'
                          }`}
                        >
                          {row.priceLabel}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Підсумок по обраному ряду: сума, економія й кінець акції. */}
          {paid && (
            <div className="mt-3 rounded-xl border border-line bg-bg px-3 py-2.5">
              <div className="flex items-end justify-between gap-3">
                <p className="min-w-0 font-sans text-[11px] leading-snug text-text-muted">
                  {tier.title} · {term.durationLabel}
                  <span className="mt-0.5 block">
                    Вмикається після підтвердження оплати власником.
                  </span>
                </p>
                <div className="shrink-0 text-right">
                  {term.hasDiscount && (
                    <s className="block font-sans text-[10.5px] font-semibold tabular-nums text-text-muted/70">
                      {term.basePriceLabel}
                    </s>
                  )}
                  <p className="font-serif text-xl font-extrabold tabular-nums text-price">
                    {term.priceLabel}
                  </p>
                </div>
              </div>
              {term.hasDiscount && (
                <PromoNote
                  title={term.promotionTitle}
                  endsLabel={term.endsLabel}
                  saving={term.saving}
                  className="mt-1.5 border-t border-line pt-1.5"
                />
              )}
            </div>
          )}

          <button
            type="button"
            onClick={act}
            disabled={publishing}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {actionLabel}
          </button>

          <p className="mt-2 text-center font-sans text-[11px] leading-relaxed text-text-muted">
            ✕ або «Без просування» — звичайна безкоштовна публікація, без жодних списань. VIP і ТОП
            оплачуються окремо й вмикаються після підтвердження оплати.
          </p>
        </div>
      </div>
    </div>
  )
}
