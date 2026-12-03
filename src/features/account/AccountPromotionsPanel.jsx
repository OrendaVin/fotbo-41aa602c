import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { applyPromotion, fetchMyPromotions } from '../../services/tariffsApi.js'
import { PROMOTION_TYPES, listingTier, tierDaysLeft, tierLabel } from '../../lib/listingTiers.js'
import { daysLeft, plural } from '../../lib/tariffs.js'
import { PageHead } from '../../components/layout/PageShell.jsx'
import { Counter, CounterGrid, LedgerRow, Sheet, dateLabel } from './tariffUi.jsx'

// «Мої просування» — the VIP and ТОП placements that came WITH a package.
//
// A package like BUSINESS or PREMIUM bundles a few placements; each one is
// spent here, on ONE listing the seller picks by hand. Nothing happens by
// itself: a placement never lands on a random listing and never disappears at
// the end of the month — it waits until the seller uses it.
//
// The panel keeps the whole action on one screen and in one obvious order: the
// balance at the top, the listings below it, and a confirmation before the
// counter moves. The server checks the balance again and takes the counter in
// the same write, so a double click cannot spend two placements.
//
// The vocabulary is the site's own (src/lib/listingTiers.js): the same words
// and colours the home rows and the price list print, so «VIP» here means the
// same first row it means everywhere else.

// The statuses the catalog shows. A row with no moderation status at all is a
// listing the server already publishes (see isPublicListing), so it belongs in
// the picker as well.
const PUBLISHED = ['approved', 'auto_approved']

const isPublished = (listing) => {
  const status = String(listing?.moderationStatus || '')
  return !status || PUBLISHED.includes(status)
}

const coverOf = (listing) => {
  const image = listing?.image
  if (!image) return ''
  if (typeof image === 'string') return image
  return image.url || ''
}

const liveStatusOf = (promotion) => {
  const end = promotion?.endAt ? new Date(promotion.endAt).getTime() : 0
  if (promotion?.status === 'cancelled') return 'cancelled'
  return Number.isFinite(end) && end > Date.now() ? 'active' : 'expired'
}

const STATUS_CHIP = {
  active: 'border-buy/30 bg-buy/10 text-buy',
  expired: 'border-line bg-bg text-text-muted',
  cancelled: 'border-sold/30 bg-sold/10 text-sold',
}

const STATUS_LABEL = { active: 'Активне', expired: 'Завершилось', cancelled: 'Скасоване' }

const TIER_PILL = {
  vip: 'border-primary/35 bg-primary/10 text-primary',
  top: 'border-buy/30 bg-buy/10 text-buy',
}

export default function AccountPromotionsPanel({ onNeedPlan }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [query, setQuery] = useState('')
  const [confirmType, setConfirmType] = useState('')
  const [busy, setBusy] = useState(false)
  const [showAllHistory, setShowAllHistory] = useState(false)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const answer = await fetchMyPromotions()
      setData(answer || null)
      setError('')
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити просування')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 7000)
    return () => clearTimeout(timer)
  }, [notice])

  const available = {
    vip: Math.max(0, Number(data?.available?.vip) || 0),
    top: Math.max(0, Number(data?.available?.top) || 0),
    publications: Math.max(0, Number(data?.available?.publications) || 0),
  }
  const placementDays = Math.max(1, Number(data?.placementDays) || 7)
  const subscription = data?.subscription || null

  const listings = useMemo(
    () =>
      (Array.isArray(data?.listings) ? data.listings : [])
        .filter(isPublished)
        .slice()
        .sort((a, b) => {
          const promoted =
            Number(listingTier(b) !== 'none') - Number(listingTier(a) !== 'none')
          if (promoted !== 0) return promoted
          return String(a.name || '').localeCompare(String(b.name || ''), 'uk')
        }),
    [data]
  )

  // A seller with fifty listings should not scroll a box to find one: the search
  // narrows the picker in the browser, over rows the server already returned.
  const search = query.trim().toLowerCase()
  const visibleListings = search
    ? listings.filter((listing) => String(listing.name || '').toLowerCase().includes(search))
    : listings

  const promotions = Array.isArray(data?.promotions) ? data.promotions : []
  const activePromotions = promotions.filter((row) => liveStatusOf(row) === 'active')
  const historyPromotions = promotions.filter((row) => liveStatusOf(row) !== 'active')
  const shownHistory = showAllHistory ? historyPromotions : historyPromotions.slice(0, 5)

  const selected = listings.find((listing) => String(listing.id) === String(selectedId)) || null
  // ТОП on a listing already sitting in the VIP row would push it DOWN and burn
  // the credit for nothing — the server refuses it, so the button says so first.
  const selectedTier = selected ? listingTier(selected) : 'none'
  const topBlocked = selectedTier === 'vip'
  const nothingLeft = available.vip === 0 && available.top === 0

  async function apply(type) {
    if (!selected) {
      setError('Оберіть оголошення зі списку')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await applyPromotion({ type, listingId: selected.id })
      const left = result?.available || null
      const leftLine = left
        ? ` Залишилось: VIP ${Math.max(0, Number(left.vip) || 0)}, ТОП ${Math.max(
            0,
            Number(left.top) || 0
          )}.`
        : ''
      setNotice(
        `«${selected.name}» піднято у ${tierLabel(type)} на ${placementDays} ${plural(
          placementDays,
          'день',
          'дні',
          'днів'
        )}. Використано одне розміщення з пакета.${leftLine}`
      )
      setConfirmType('')
      // The server answers with the balance it just spent from, so the counters
      // move at once instead of waiting for the slower re-read of the panel.
      if (left) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                available: {
                  ...prev.available,
                  vip: Math.max(0, Number(left.vip) || 0),
                  top: Math.max(0, Number(left.top) || 0),
                  publications: Math.max(
                    0,
                    Number(left.publications ?? prev.available?.publications) || 0
                  ),
                },
              }
            : prev
        )
      }
      await load(true)
    } catch (err) {
      setError(err.message || 'Не вдалося застосувати просування')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      {/* ── Head and balances ───────────────────────────────────────────── */}
      <PageHead
        kicker="Кабінет · просування"
        title="Мої просування"
        titleAs="h2"
        lead={`VIP і ТОП, що входять у ваш пакет. Оберіть оголошення — і воно підніметься у потрібний ряд на ${placementDays} ${plural(placementDays, 'день', 'дні', 'днів')}.${subscription?.planName ? ` Розміщення з пакета ${subscription.planName}.` : ''}`}
        aside={
          <>
            <div className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">
              <span className="font-sans text-[9px] font-bold uppercase tracking-[0.1em] text-text-muted">
                Вільно
              </span>
              <span className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-[1px] font-sans text-[10.5px] font-extrabold tabular-nums text-primary">
                VIP {available.vip}
              </span>
              <span className="rounded-full border border-buy/30 bg-buy/10 px-1.5 py-[1px] font-sans text-[10.5px] font-extrabold tabular-nums text-buy">
                ТОП {available.top}
              </span>
            </div>
            <button
              type="button"
              onClick={() => load(true)}
              aria-label="Оновити дані просувань"
              className="rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[10.5px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
            >
              Оновити
            </button>
          </>
        }
      />

      {notice && (
        <div className="flex items-start justify-between gap-2 rounded-lg border border-buy/30 bg-buy/[0.07] px-3 py-2">
          <p className="font-sans text-[11.5px] leading-snug text-buy">{notice}</p>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="shrink-0 font-sans text-[10.5px] font-bold text-buy/70 hover:text-buy"
          >
            Закрити
          </button>
        </div>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sold/30 bg-sold/[0.07] px-3 py-2">
          <p className="font-sans text-[11.5px] font-semibold leading-snug text-sold">{error}</p>
          <button
            type="button"
            onClick={() => setError('')}
            className="font-sans text-[10.5px] font-bold text-sold/70 hover:text-sold"
          >
            Закрити
          </button>
        </div>
      )}

      {/* ── Nothing left to spend ───────────────────────────────────────── */}
      {loading ? (
        <div className="space-y-1.5">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-12 animate-pulse rounded-lg bg-surface" />
          ))}
        </div>
      ) : nothingLeft ? (
        <Sheet
          goldRule
          kicker={subscription ? 'Пакет без вільних розміщень' : 'Розміщень немає'}
          title="VIP і ТОП входять у старші пакети"
          hint={
            subscription
              ? `У пакеті ${subscription.planName} усі VIP і ТОП уже використані або їх не було. Нові додадуться разом із наступним пакетом.`
              : 'Кожен пакет містить свою кількість VIP і ТОП. Оберіть пакет — і розміщення з’являться тут.'
          }
        >
          <CounterGrid columns={3}>
            <Counter label="VIP" value="0" hint="вільно" />
            <Counter label="ТОП" value="0" hint="вільно" />
            <Counter
              label="Публікації"
              value={available.publications}
              hint="залишилось у пакеті"
              strong
            />
          </CounterGrid>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Link
              to="/tariffs"
              className="inline-flex items-center gap-1 rounded-lg bg-buy px-3 py-1.5 font-sans text-[12px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
            >
              Обрати пакет
            </Link>
            {onNeedPlan && (
              <button
                type="button"
                onClick={() => onNeedPlan('tariff')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 font-sans text-[11px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
              >
                Мій тариф
              </button>
            )}
          </div>
        </Sheet>
      ) : (
        <Sheet
          kicker="Крок 1"
          title="Оберіть оголошення"
          hint="Просуваємо лише опубліковані оголошення — по одному за раз."
        >
          {listings.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line bg-bg px-3 py-6 text-center">
              <p className="font-sans text-[12.5px] font-bold text-text">
                Немає опублікованих оголошень
              </p>
              <p className="mx-auto mt-1 max-w-sm font-sans text-[11.5px] leading-snug text-text-muted">
                Спершу подайте оголошення — після перевірки воно з’явиться тут, і ви зможете підняти
                його у VIP або ТОП.
              </p>
              <Link
                to="/account?tab=create"
                className="mt-3 inline-flex items-center gap-1 rounded-lg bg-buy px-3 py-1.5 font-sans text-[11.5px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
              >
                Подати оголошення
              </Link>
            </div>
          ) : (
            <>
              {listings.length > 6 && (
                <div className="relative mb-2">
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={`Пошук серед ${listings.length} оголошень`}
                    aria-label="Пошук оголошення для просування"
                    className="w-full rounded-lg border border-line bg-bg py-1 pl-7 pr-2 font-sans text-[11.5px] text-text placeholder:text-text-muted/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/15"
                  />
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-text-muted"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="M20 20l-3.6-3.6" />
                  </svg>
                </div>
              )}

              {visibleListings.length === 0 && (
                <p className="rounded-lg border border-dashed border-line bg-bg px-2.5 py-3 text-center font-sans text-[11.5px] leading-snug text-text-muted">
                  За запитом «{query.trim()}» оголошень немає.
                </p>
              )}

              <ul className="max-h-72 space-y-1 overflow-y-auto pr-1">
                {visibleListings.map((listing) => {
                  // A tier whose end date has passed is no longer a promotion:
                  // the listing reads as ordinary again the moment it expires.
                  const tier = listingTier(listing)
                  const left = tier === 'none' ? 0 : tierDaysLeft(listing)
                  const checked = String(listing.id) === String(selectedId)
                  const cover = coverOf(listing)
                  return (
                    <li key={listing.id}>
                      <label
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors ${
                          checked
                            ? 'border-primary/50 bg-primary/[0.06]'
                            : 'border-line bg-bg/60 hover:border-primary/30'
                        }`}
                      >
                        <input
                          type="radio"
                          name="promotion-listing"
                          value={listing.id}
                          checked={checked}
                          onChange={() => {
                            setSelectedId(listing.id)
                            setConfirmType('')
                          }}
                          className="h-3.5 w-3.5 shrink-0 accent-[var(--color-primary)]"
                        />

                        <span className="h-9 w-9 shrink-0 overflow-hidden rounded-md border border-line bg-surface">
                          {cover ? (
                            <img
                              src={cover}
                              alt={listing.name || 'Оголошення'}
                              width={36}
                              height={36}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="grid h-full w-full place-items-center font-sans text-[9px] text-text-muted">
                              фото
                            </span>
                          )}
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-1 font-sans text-[12px] font-bold leading-tight text-text">
                            {listing.name || 'Оголошення'}
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 font-sans text-[10.5px] text-text-muted">
                            <span className="font-semibold tabular-nums text-text">
                              {Number(listing.price) > 0
                                ? `${Number(listing.price).toLocaleString('uk-UA')} ₴`
                                : 'Ціна не вказана'}
                            </span>
                            {tier !== 'none' ? (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-[1px] font-sans text-[9px] font-extrabold uppercase tracking-[0.06em] ${TIER_PILL[tier]}`}
                              >
                                {tierLabel(tier)} · {left}{' '}
                                {plural(left, 'день', 'дні', 'днів')}
                              </span>
                            ) : (
                              <span>без просування</span>
                            )}
                          </span>
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>

              {/* Confirmation first — a placement is spent once. */}
              {confirmType ? (
                <div className="mt-2.5 rounded-lg border border-primary/35 bg-primary/[0.06] px-2.5 py-2">
                  <p className="font-sans text-[11.5px] leading-snug text-text">
                    Списати одне {tierLabel(confirmType)}-розміщення для «{selected?.name}»? Воно
                    діятиме {placementDays} {plural(placementDays, 'день', 'дні', 'днів')}.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => apply(confirmType)}
                      disabled={busy}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 font-sans text-[11.5px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
                    >
                      {busy ? 'Активуємо…' : 'Так, активувати'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmType('')}
                      disabled={busy}
                      className="rounded-lg border border-line px-2.5 py-1.5 font-sans text-[11.5px] font-semibold text-text-muted transition-colors hover:text-text disabled:opacity-60"
                    >
                      Скасувати
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmType('vip')}
                    disabled={available.vip === 0 || !selected}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-sans text-[11.5px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Підняти у VIP
                    <span className="rounded-full bg-white/20 px-1.5 py-[1px] text-[10px] font-extrabold tabular-nums">
                      {available.vip}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmType('top')}
                    disabled={available.top === 0 || !selected || topBlocked}
                    title={topBlocked ? 'Оголошення вже у VIP-ряді — ТОП його не підніме' : undefined}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-buy px-3 py-1.5 font-sans text-[11.5px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Підняти в ТОП
                    <span className="rounded-full bg-white/20 px-1.5 py-[1px] text-[10px] font-extrabold tabular-nums">
                      {available.top}
                    </span>
                  </button>
                  {topBlocked ? (
                    <span className="font-sans text-[10.5px] text-text-muted">
                      Це оголошення вже у VIP-ряді — ТОП його не підніме. Оберіть інше.
                    </span>
                  ) : (
                    !selected && (
                      <span className="font-sans text-[10.5px] text-text-muted">
                        Оберіть оголошення, щоб застосувати розміщення
                      </span>
                    )
                  )}
                </div>
              )}
            </>
          )}
        </Sheet>
      )}

      {/* ── What is running right now ───────────────────────────────────── */}
      <Sheet
        kicker="Крок 2"
        title="Активні розміщення"
        hint={`${activePromotions.length} ${plural(
          activePromotions.length,
          'працює',
          'працюють',
          'працюють'
        )} зараз`}
        bodyClassName=""
      >
        {activePromotions.length === 0 ? (
          <p className="px-3.5 py-3 font-sans text-[11.5px] leading-snug text-text-muted sm:px-4">
            Активних розміщень за пакетом немає. Оберіть оголошення вище — і воно підніметься вже
            сьогодні.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {activePromotions.map((row) => {
              const left = daysLeft(row.endAt)
              return (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center gap-2 px-3.5 py-2 sm:px-4"
                >
                  <span
                    className={`inline-flex shrink-0 items-center rounded-full border px-1.5 py-[1px] font-sans text-[9.5px] font-extrabold uppercase tracking-[0.06em] ${TIER_PILL[String(row.tier)] || 'border-line bg-bg text-text-muted'}`}
                  >
                    {tierLabel(row.tier)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 font-sans text-[12px] font-bold leading-tight text-text">
                      {row.listingName || 'Оголошення'}
                    </p>
                    <p className="font-sans text-[10.5px] text-text-muted">
                      з {dateLabel(row.startAt)} до {dateLabel(row.endAt)} · залишилось {left}{' '}
                      {plural(left, 'день', 'дні', 'днів')}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-1.5 py-[1px] font-sans text-[10px] font-bold ${STATUS_CHIP.active}`}
                  >
                    {STATUS_LABEL.active}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
        {subscription && (
          <dl className="border-t border-line px-3.5 py-2 sm:px-4">
            <LedgerRow label="Пакет" value={subscription.planName || '—'} />
            <LedgerRow label="Одне розміщення діє" value={`${placementDays} дн.`} />
          </dl>
        )}
      </Sheet>

      {/* ── What was already spent ──────────────────────────────────────── */}
      {historyPromotions.length > 0 && (
        <Sheet kicker="Історія" title="Завершені та скасовані розміщення" bodyClassName="">
          <ul className="divide-y divide-line">
            {shownHistory.map((row) => {
              const status = liveStatusOf(row)
              return (
                <li key={row.id} className="flex flex-wrap items-center gap-2 px-3.5 py-2 sm:px-4">
                  <span className="inline-flex shrink-0 items-center rounded-full border border-line bg-bg px-1.5 py-[1px] font-sans text-[9.5px] font-extrabold uppercase tracking-[0.06em] text-text-muted">
                    {tierLabel(row.tier)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 font-sans text-[11.5px] font-semibold leading-tight text-text">
                      {row.listingName || 'Оголошення'}
                    </p>
                    <p className="font-sans text-[10.5px] text-text-muted">
                      {dateLabel(row.startAt)} — {dateLabel(row.endAt)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-1.5 py-[1px] font-sans text-[10px] font-bold ${STATUS_CHIP[status] || STATUS_CHIP.expired}`}
                  >
                    {STATUS_LABEL[status] || STATUS_LABEL.expired}
                  </span>
                </li>
              )
            })}
          </ul>
          {historyPromotions.length > 5 && (
            <div className="border-t border-line px-3.5 py-2 text-center sm:px-4">
              <button
                type="button"
                onClick={() => setShowAllHistory((value) => !value)}
                className="font-sans text-[11px] font-bold text-primary transition-colors hover:text-primary/80"
              >
                {showAllHistory ? 'Згорнути' : `Показати всі (${historyPromotions.length})`}
              </button>
            </div>
          )}
        </Sheet>
      )}

      <Sheet kicker="Правила" title="Як витрачаються розміщення">
        <ul className="space-y-1">
          {PROMOTION_TYPES.map((type) => (
            <li
              key={type.id}
              className="flex flex-wrap items-baseline justify-between gap-x-2 font-sans text-[11.5px] leading-snug"
            >
              <span className="font-bold text-text">{type.label}</span>
              <span className="text-text-muted">{type.hint}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 border-t border-line pt-2 font-sans text-[11px] leading-snug text-text-muted">
          <span className="font-bold text-text">Нічого не активується саме.</span> Одне натискання
          списує одне розміщення з пакета і лише на обране оголошення. Коли строк спливає, позначка
          зникає автоматично, а невикористані розміщення залишаються на акаунті.
        </p>
      </Sheet>
    </div>
  )
}
