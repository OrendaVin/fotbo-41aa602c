import { useState } from 'react'
import { Link } from 'react-router-dom'
import StatusChip from '../../components/ui/StatusChip.jsx'
import { openMyAdReceipt } from '../../services/myAdsApi.js'
import { LedgerRow, Money, Sheet } from './tariffUi.jsx'
import {
  artworkOf,
  canPay,
  payLabel,
  pricePhrase,
  serviceTone,
  windowPhrase,
} from './accountAdsStatus.js'

// ── One advertising order, opened in full ─────────────────────────────────
//
// The list answers «що я купив і чи все гаразд». This sheet answers the next
// three questions without leaving the cabinet: WHAT exactly is on the site (both
// banner layouts and the link a visitor lands on), HOW MUCH it cost and where
// every hryvnia came from, and WHEN it is showing.
//
// NOTHING IS ACTIVATED HERE. An unpaid order carries a «Сплатити» button that
// leads to the screen holding its own invoice — the product-banner order page or
// the card-payment block of the cabinet — and a paid one carries no such button
// at all. A buyer can pay; only the owner's confirmation in the panel starts a
// placement.
function Artwork({ order, art }) {
  const bannerAlt = `Банер замовлення №${order.orderNumber}`
  return (
    <div className="space-y-1.5">
      {art.desktop && (
        <figure className="overflow-hidden rounded-lg border border-line bg-bg">
          <img
            src={art.desktop}
            alt={`${bannerAlt} — версія для комп’ютера`}
            width={1200}
            height={200}
            loading="lazy"
            className="aspect-[6/1] w-full object-cover"
          />
        </figure>
      )}

      {art.mobile && (
        <div className="flex items-center gap-2">
          <div className="w-32 shrink-0 overflow-hidden rounded-lg border border-line bg-bg">
            <img
              src={art.mobile}
              alt={`${bannerAlt} — версія для телефона`}
              width={600}
              height={300}
              loading="lazy"
              className="aspect-[2/1] w-full object-cover"
            />
          </div>
          <span className="font-sans text-[10px] leading-snug text-text-muted">
            Версія для телефона 600 × 300
            {art.desktop ? ' · комп’ютер 1200 × 200' : ''}
          </span>
        </div>
      )}

      {art.listing && (
        <div className="flex items-center gap-2">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-line bg-bg">
            <img
              src={art.listing}
              alt={order.listingName ? `Фото: ${order.listingName}` : 'Фото оголошення'}
              width={48}
              height={48}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
          <span className="min-w-0 font-sans text-[11px] leading-snug text-text-muted">
            {order.listingName || 'Оголошення'}
          </span>
        </div>
      )}
    </div>
  )
}

export default function MyAdOrderDetail({ order, onClose, refreshing = false }) {
  const [openingReceipt, setOpeningReceipt] = useState(false)
  const [receiptError, setReceiptError] = useState('')
  const art = artworkOf(order)
  const included = Boolean(order.includedInPlan)
  const live = order.placementStatus === 'active'

  async function showReceipt() {
    setOpeningReceipt(true)
    setReceiptError('')
    try {
      await openMyAdReceipt(order.receiptUrl)
    } catch (err) {
      setReceiptError(err?.message || 'Не вдалося відкрити квитанцію')
    } finally {
      setOpeningReceipt(false)
    }
  }

  return (
    <div className="space-y-2.5">
      {/* ── Back to the list, and the two states of this order ── */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[11px] font-bold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary"
        >
          <span aria-hidden="true">←</span>
          До списку
        </button>

        <div className="flex flex-wrap items-center gap-1">
          <StatusChip tone={serviceTone(order.serviceType)}>{order.serviceShort}</StatusChip>
          <StatusChip tone={order.paymentTone} dot>
            {order.paymentLabel}
          </StatusChip>
          <StatusChip tone={order.placementTone}>{order.placementLabel}</StatusChip>
          {refreshing && (
            <span className="font-sans text-[10px] text-text-muted">оновлюємо…</span>
          )}
        </div>
      </div>

      <Sheet
        goldRule
        kicker={`Замовлення №${order.orderNumber}`}
        title={order.serviceTitle}
        hint={windowPhrase(order)}
      >
        <div className="grid gap-3 lg:grid-cols-2">
          {/* ── What is advertised ── */}
          <div className="min-w-0 space-y-2">
            {art.any ? (
              <Artwork order={order} art={art} />
            ) : (
              <p className="rounded-lg border border-dashed border-line bg-bg px-2.5 py-2 font-sans text-[11px] leading-snug text-text-muted">
                Замовлення без зображення: розміщення стосується вашого оголошення в каталозі.
              </p>
            )}

            {order.listingName && art.desktop && (
              <p className="truncate font-sans text-[11px] text-text-muted">
                Оголошення: <span className="font-semibold text-text">{order.listingName}</span>
              </p>
            )}

            {order.targetUrl && (
              <p className="min-w-0 font-sans text-[11px] leading-snug text-text-muted">
                Посилання:{' '}
                <a
                  href={order.targetUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="break-all font-semibold text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
                >
                  {order.targetUrl}
                </a>
              </p>
            )}

            {order.note && (
              <p className="rounded-lg border border-primary/25 bg-primary/[0.06] px-2.5 py-1.5 font-sans text-[10.5px] leading-snug text-primary">
                {order.note}
              </p>
            )}
          </div>

          {/* ── The money, and the one move ── */}
          <div className="min-w-0 space-y-2">
            <div className="rounded-lg border border-line bg-bg/60 px-2.5 py-1.5">
              {included ? (
                <LedgerRow label="Вартість" value={order.planLabel || 'У складі пакета'} tone="buy" />
              ) : (
                <>
                  <LedgerRow label="Звичайна ціна" value={order.basePriceLabel} />
                  {order.hasDiscount && (
                    <LedgerRow label="Знижка" value={order.discountLabel} tone="primary" />
                  )}
                  <div className="mt-0.5 flex items-baseline justify-between gap-3 border-t border-line pt-1.5">
                    <span className="font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-text-muted">
                      До сплати
                    </span>
                    <Money value={order.totalAmount} />
                  </div>
                </>
              )}
              <p className="mt-1 font-sans text-[10px] leading-snug text-text-muted">
                {pricePhrase(order)}
              </p>
            </div>

            <div className="rounded-lg border border-line bg-bg/60 px-2.5 py-1.5">
              <LedgerRow label="Замовлено" value={order.createdAtLabel || '—'} />
              <LedgerRow label="Строк розміщення" value={order.termLabel || '—'} />
              <LedgerRow
                label="Показ з"
                value={order.startsAtLabel || 'після підтвердження оплати'}
              />
              <LedgerRow
                label="Показ до"
                value={order.endsAtLabel || '—'}
                tone={live ? 'buy' : 'default'}
              />
              <LedgerRow
                label={live ? 'Залишилось' : 'Стан розміщення'}
                value={
                  live && order.daysLeft > 0
                    ? `${order.daysLeft} дн.`
                    : order.placementLabel
                }
                tone={live ? 'buy' : 'default'}
                strong
              />
            </div>

            {order.hasReceipt && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={showReceipt}
                  disabled={openingReceipt}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[11px] font-bold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary disabled:opacity-60"
                >
                  {openingReceipt ? 'Відкриваємо…' : 'Квитанція'}
                </button>
                <span className="font-sans text-[10px] leading-snug text-text-muted">
                  Ваш переказ до цього замовлення
                </span>
              </div>
            )}

            {receiptError && (
              <p className="font-sans text-[10.5px] leading-snug text-danger">{receiptError}</p>
            )}
          </div>
        </div>
      </Sheet>

      {/* ── The footer band: paying, or why there is nothing to pay ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 sm:px-3.5">
        <p className="min-w-0 font-sans text-[10.5px] leading-snug text-text-muted">
          {order.paymentStatus === 'paid'
            ? 'Оплату підтверджено. Розміщення показується рівно стільки, скільки оплачено.'
            : order.paymentStatus === 'review'
              ? 'Квитанцію отримано: показ почнеться після підтвердження оплати власником.'
              : order.paymentStatus === 'rejected'
                ? 'Оплату не підтверджено — розміщення не показувалось.'
                : 'Розміщення не почнеться, доки оплату не підтверджено.'}
        </p>

        {canPay(order) && (
          <Link
            to={order.payPath}
            className="shrink-0 rounded-lg bg-primary px-3 py-1.5 font-sans text-[11.5px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
          >
            {payLabel(order)}
          </Link>
        )}
      </div>
    </div>
  )
}
