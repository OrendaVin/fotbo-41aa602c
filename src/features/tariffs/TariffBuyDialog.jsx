import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useWallet } from '../../store/walletStore.jsx'
import { getMyShop } from '../../services/sellersApi.js'
import { buyTariffPlan, buyPromotionService } from '../../services/tariffsApi.js'
import { isPublicListing } from '../../lib/listingValidation.js'
import { groupCardNumber } from '../../lib/clipboard.js'
import {
  bundledSlotsLabel,
  hryvnia,
  listingsLabel,
  placementLabel,
  serviceDaysLabel,
} from '../../lib/tariffs.js'
import CopyField from '../../components/ui/CopyField.jsx'

// Buying a package or one promotion — the sheet behind every «Обрати пакет»
// and «Придбати» on the page.
//
// It has exactly three jobs, in order:
//   1. say what is bought and which listing it lifts (a package needs none);
//   2. take the money — the balance first, a transfer to the card only when the
//      balance is short;
//   3. say what happened: the package is on, the placement is running, or the
//      money is on its way and the owner will confirm it.
//
// The sheet never computes a price: it prints the row the owner saved, and the
// server charges that same row. Every button here does something real — the
// sheet closes only when there is nothing left to do.

const BRASS_BUTTON =
  'inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60'

const QUIET_BUTTON =
  'w-full rounded-lg border border-line px-4 py-2.5 font-sans text-[13px] font-semibold text-text-muted transition-colors duration-200 hover:border-primary/50 hover:text-primary'

export default function TariffBuyDialog({ item, onClose, onBought }) {
  const { user } = useAuth()
  const {
    balance,
    applySpend,
    refreshPayments,
    claimPaymentRequest,
    cancelPaymentRequest,
  } = useWallet()

  const [listings, setListings] = useState([])
  const [listingsLoading, setListingsLoading] = useState(false)
  const [listingId, setListingId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // The card transfer opened by the server: { purchase, request, card, shortfall }
  const [transfer, setTransfer] = useState(null)
  const [claimed, setClaimed] = useState(false)
  // The purchase that already went through (paid from the balance or free).
  const [done, setDone] = useState(null)

  const kind = item?.kind === 'service' ? 'service' : 'plan'
  const plan = kind === 'plan' ? item?.plan || null : null
  const service = kind === 'service' ? item?.service || null : null
  const price = Math.max(0, Number(plan?.price ?? service?.price ?? 0) || 0)
  const needsListing = kind === 'service' && service && service.placement !== 'listing'
  const open = Boolean(item)

  // Every opening starts clean — a stale receipt from a previous purchase would
  // be worse than an empty sheet.
  useEffect(() => {
    if (!open) return
    setListingId('')
    setBusy(false)
    setError('')
    setTransfer(null)
    setClaimed(false)
    setDone(null)
  }, [open, item?.plan?.id, item?.service?.id])

  // The seller's own published listings, for the services that lift one.
  useEffect(() => {
    if (!open || !user || !needsListing) return undefined
    let alive = true
    setListingsLoading(true)
    getMyShop()
      .then((data) => {
        if (!alive) return
        const rows = (Array.isArray(data?.products) ? data.products : []).filter(isPublicListing)
        setListings(rows)
        setListingId((prev) => (rows.some((row) => String(row.id) === String(prev)) ? prev : rows[0]?.id || ''))
      })
      .catch(() => {
        if (alive) setListings([])
      })
      .finally(() => {
        if (alive) setListingsLoading(false)
      })
    return () => {
      alive = false
    }
  }, [open, user, needsListing])

  // Escape closes the sheet; the page behind it must not scroll while it is open.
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

  const chosenListing = useMemo(
    () => listings.find((row) => String(row.id) === String(listingId)) || null,
    [listings, listingId]
  )

  const title = plan ? `Пакет ${plan.name}` : service?.name || 'Послуга'
  const canCover = balance >= price
  const enoughPicked = !needsListing || Boolean(listingId)

  if (!open) return null

  const summaryLines = plan
    ? [listingsLabel(plan.listings), bundledSlotsLabel(plan)].filter(Boolean)
    : service
      ? [
          placementLabel(service.placement),
          serviceDaysLabel(service),
          chosenListing ? chosenListing.name : '',
        ].filter(Boolean)
      : []

  async function submit() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result =
        kind === 'plan'
          ? await buyTariffPlan(plan.id)
          : await buyPromotionService({ serviceId: service.id, listingId })

      if (result?.needsPayment) {
        setTransfer(result)
        await refreshPayments()
      } else {
        // Paid from the balance (or free): the header, the cabinet and the
        // payments page all read the same balance, so they are refreshed here.
        if (result?.wallet) await applySpend(result)
        setDone(result?.purchase || null)
        onBought?.(result?.purchase || null)
      }
    } catch (err) {
      setError(err?.message || 'Не вдалося оформити покупку')
    } finally {
      setBusy(false)
    }
  }

  async function markTransferred() {
    if (busy || !transfer?.request?.id) return
    setBusy(true)
    setError('')
    try {
      await claimPaymentRequest(transfer.request.id)
      setClaimed(true)
    } catch (err) {
      setError(err?.message || 'Не вдалося позначити переказ')
    } finally {
      setBusy(false)
    }
  }

  async function cancelTransfer() {
    if (busy || !transfer?.request?.id) return
    setBusy(true)
    setError('')
    try {
      await cancelPaymentRequest(transfer.request.id)
      setTransfer(null)
      onClose?.()
    } catch (err) {
      setError(err?.message || 'Не вдалося скасувати оплату')
    } finally {
      setBusy(false)
    }
  }

  const step = done ? 'done' : transfer ? 'transfer' : 'choose'

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-dark/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tariff-buy-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-surface shadow-lift shadow-dark/40 sm:rounded-2xl">
        <div className="relative bg-dark px-5 py-4 text-white sm:px-6">
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6L6 18" />
              <path d="M6 6l12 12" />
            </svg>
          </button>

          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-white/60">
            {kind === 'plan' ? 'Пакет публікацій' : 'Послуга просування'} ·{' '}
            {step === 'choose' ? 'крок 1 із 2' : step === 'transfer' ? 'крок 2 із 2' : 'готово'}
          </p>
          <h2 id="tariff-buy-title" className="mt-1 pr-8 font-serif text-xl font-extrabold leading-tight">
            {done ? 'Оплачено' : title}
          </h2>
          {summaryLines.length > 0 && step !== 'done' && (
            <p className="mt-1 line-clamp-2 font-sans text-[12px] text-white/70">
              {summaryLines.join(' · ')}
            </p>
          )}
        </div>

        <div className="px-5 py-5 sm:px-6">
          {/* ── Done ─────────────────────────────────────────────────────── */}
          {step === 'done' && (
            <div>
              <div className="flex items-start gap-3 rounded-xl border border-buy/30 bg-buy/5 px-4 py-3">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-buy text-white">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <p className="font-sans text-[13px] font-bold text-text">
                    {kind === 'plan' ? 'Пакет активовано' : 'Просування увімкнено'}
                  </p>
                  <p className="mt-0.5 font-sans text-[12px] leading-relaxed text-text-muted">
                    {done?.itemLabel || title}
                    {kind === 'service' && service?.placement !== 'listing'
                      ? ' — об’явлення вже стоїть у своєму ряді.'
                      : kind === 'service'
                        ? ' — додана публікація вже доступна в кабінеті.'
                        : ' — ліміт публікацій оновлено в кабінеті.'}
                  </p>
                  <p className="mt-1 font-sans text-[11px] tabular-nums text-text-muted">
                    {done?.reference ? `Код покупки: ${done.reference}` : ''}
                  </p>
                </div>
              </div>

              <Link
                to={kind === 'plan' ? '/account?tab=listings' : '/account?tab=promotions'}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
              >
                {kind === 'plan' ? 'До моїх об’явлень' : 'До моїх просувань'}
              </Link>
              <button type="button" onClick={onClose} className={`mt-2 ${QUIET_BUTTON}`}>
                Закрити
              </button>
            </div>
          )}

          {/* ── Card transfer ────────────────────────────────────────────── */}
          {step === 'transfer' && (
            <div>
              {claimed ? (
                <div className="rounded-xl border border-buy/30 bg-buy/5 px-4 py-3">
                  <p className="font-sans text-[13px] font-bold text-buy">Переказ позначено</p>
                  <p className="mt-1 font-sans text-[12px] leading-relaxed text-text-muted">
                    Ми перевіримо надходження і ввімкнемо покупку — зазвичай це до години в робочий
                    час. Статус видно в кабінеті, у розділі «Платежі».
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-3 rounded-xl border border-line bg-bg px-3.5 py-3">
                    <div>
                      <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                        Сума до переказу
                      </p>
                      <p className="mt-0.5 font-sans text-[12px] text-text-muted">
                        {transfer?.purchase?.itemLabel || title}
                      </p>
                    </div>
                    <p className="font-serif text-2xl font-semibold tabular-nums text-buy">
                      {hryvnia(transfer?.price ?? price)}
                    </p>
                  </div>

                  <div className="mt-3 grid gap-2">
                    <CopyField
                      label="Код — у коментар до переказу"
                      value={transfer?.request?.reference || ''}
                    />
                    <CopyField
                      label="Номер картки"
                      value={transfer?.request?.cardNumber || ''}
                      display={groupCardNumber(transfer?.request?.cardNumber || '')}
                    />
                    <CopyField
                      label="Отримувач"
                      value={transfer?.request?.cardHolder || ''}
                      mono={false}
                    />
                  </div>

                  <p className="mt-3 font-sans text-[11px] leading-relaxed text-text-muted">
                    Перекажіть суму на картку в застосунку банку й обов’язково вкажіть код у
                    коментарі — так ми знайдемо ваш платіж. Потім поверніться сюди й натисніть «Я
                    переказав(ла)».
                  </p>
                </>
              )}

              {error && (
                <p className="mt-3 rounded-lg border border-sold/30 bg-sold/5 px-3 py-2 font-sans text-[12px] text-sold">
                  {error}
                </p>
              )}

              {!claimed && (
                <button type="button" onClick={markTransferred} disabled={busy} className={`mt-4 ${BRASS_BUTTON}`}>
                  {busy ? 'Надсилаємо…' : 'Я переказав(ла)'}
                </button>
              )}
              <button
                type="button"
                onClick={claimed ? onClose : cancelTransfer}
                disabled={busy}
                className={`mt-2 ${QUIET_BUTTON}`}
              >
                {claimed ? 'Готово' : 'Скасувати оплату'}
              </button>
            </div>
          )}

          {/* ── Choose + pay ─────────────────────────────────────────────── */}
          {step === 'choose' && (
            <div>
              {!user ? (
                <div>
                  <p className="font-sans text-[13px] leading-relaxed text-text-muted">
                    Пакет прив’язується до акаунта, а просування — до вашого об’явлення. Увійдіть,
                    будь ласка, і поверніться на цю сторінку — кошик не потрібен.
                  </p>
                  <Link
                    to="/login?next=%2Ftariffs"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
                  >
                    Увійти в акаунт
                  </Link>
                  <Link to="/register?next=%2Ftariffs" className={`mt-2 inline-flex w-full items-center justify-center ${QUIET_BUTTON}`}>
                    Створити акаунт
                  </Link>
                </div>
              ) : (
                <>
                  {/* Which listing does this service lift? */}
                  {needsListing && (
                    <div className="mb-4">
                      <p className="font-sans text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
                        Оберіть об’явлення
                      </p>

                      {listingsLoading ? (
                        <div className="mt-2 space-y-2">
                          <div className="h-12 animate-pulse rounded-lg bg-bg" />
                          <div className="h-12 animate-pulse rounded-lg bg-bg" />
                        </div>
                      ) : listings.length === 0 ? (
                        <div className="mt-2 rounded-xl border border-dashed border-line bg-bg px-3.5 py-4">
                          <p className="font-sans text-[12px] leading-relaxed text-text-muted">
                            У вас ще немає опублікованих об’явлень, які можна підняти. Опублікуйте
                            товар — і поверніться сюди.
                          </p>
                          <Link
                            to="/account?tab=create"
                            className="mt-2 inline-flex items-center gap-1.5 font-sans text-[12px] font-bold text-primary transition-colors hover:text-primary/80"
                          >
                            Подати оголошення
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M5 12h14" />
                              <path d="M13 6l6 6-6 6" />
                            </svg>
                          </Link>
                        </div>
                      ) : (
                        <div className="mt-2 max-h-52 space-y-1.5 overflow-y-auto pr-1">
                          {listings.map((row) => {
                            const active = String(row.id) === String(listingId)
                            return (
                              <button
                                key={row.id}
                                type="button"
                                onClick={() => setListingId(String(row.id))}
                                aria-pressed={active}
                                className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-all duration-200 ${
                                  active
                                    ? 'border-primary bg-primary/5 ring-1 ring-primary/25'
                                    : 'border-line bg-surface hover:border-primary/45'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${
                                    active ? 'border-primary' : 'border-line'
                                  }`}
                                >
                                  {active && <span className="h-2 w-2 rounded-full bg-primary" />}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-sans text-[12px] font-bold text-text">
                                    {row.name}
                                  </span>
                                  <span className="block font-sans text-[11px] text-text-muted">
                                    {hryvnia(row.price)}
                                  </span>
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="rounded-xl border border-line bg-bg px-3.5 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <div>
                        <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted">
                          До сплати
                        </p>
                        <p className="mt-0.5 font-sans text-[11px] text-text-muted">
                          Баланс: <span className="tabular-nums">{hryvnia(balance)}</span>
                          {price > 0 && !canCover
                            ? ` · не вистачає ${hryvnia(price - balance)}`
                            : ''}
                        </p>
                      </div>
                      <p className="font-serif text-2xl font-semibold tabular-nums text-price">
                        {price > 0 ? hryvnia(price) : 'Безкоштовно'}
                      </p>
                    </div>
                  </div>

                  {error && (
                    <p className="mt-3 rounded-lg border border-sold/30 bg-sold/5 px-3 py-2 font-sans text-[12px] text-sold">
                      {error}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={submit}
                    disabled={busy || !enoughPicked}
                    className={`mt-4 ${BRASS_BUTTON}`}
                  >
                    {busy
                      ? 'Оформлюємо…'
                      : price === 0
                        ? 'Активувати безкоштовно'
                        : canCover
                          ? `Сплатити ${hryvnia(price)} з балансу`
                          : `Переказати ${hryvnia(price)} на картку`}
                  </button>

                  <button type="button" onClick={onClose} className={`mt-2 ${QUIET_BUTTON}`}>
                    Скасувати
                  </button>

                  <p className="mt-2 text-center font-sans text-[10px] leading-relaxed text-text-muted">
                    Баланс списується одразу. Якщо грошей не вистачить — покажемо номер картки й код
                    переказу, а покупка ввімкнеться після підтвердження власником.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
