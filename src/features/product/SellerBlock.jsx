import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import RatingStars from '../../components/ui/RatingStars.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import PresenceAvatar, { PresenceLine } from '../../components/ui/PresenceAvatar.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { listSellerReviews } from '../../services/sellersApi.js'
import ContactSellerButton from './ContactSellerButton.jsx'

// Блок продавця на сторінці товару.
//
// Показує, хто саме продає цю позицію: аватар, назву магазину, місто й рейтинг
// із кількістю відгуків. Дві дії — перейти на сторінку магазину та написати
// продавцю у внутрішній чат (він же бачить нитку в адмінці).
//
// Кнопку чату дає спільний `ContactSellerButton` — той самий, що й у блоці
// «Звʼязок із продавцем» на сторінці оголошення. Один компонент тримає одну
// логіку: нитка привʼязана до оголошення, гість спершу входить в акаунт, а
// повторне натискання відкриває ту саму розмову, а не другу.
//
// Під блоком продавця показуються останні 2 відгуки про магазин — щоб покупець
// одразу бачив, що кажуть інші, не йдучи на окрему сторінку.
//
// Телефон тут НЕ друкується: на сторінці оголошення він відкривається кнопкою
// «Показати телефон» у блоці «Звʼязок із продавцем» (BuyerActions.jsx), де
// враховано дозвіл продавця показувати номер. Кнопку чату можна вимкнути
// пропом `showChat` — коли вона вже стоїть у тому блоці.
export default function SellerBlock({ seller, productId, showChat = true }) {
  // Shops and the internal chat are two separate switches in the panel: with
  // shops off the whole block disappears, with only the chat off the shop card
  // stays but the «Написати продавцю» button does not.
  const { sellerFeaturesEnabled, chatEnabled } = useAuthSettings()
  const [recentReviews, setRecentReviews] = useState([])

  useEffect(() => {
    if (!seller?.id) return
    let alive = true
    listSellerReviews(seller.id).then((rows) => {
      if (alive) setRecentReviews(rows.slice(0, 2))
    })
    return () => { alive = false }
  }, [seller?.id])

  if (!sellerFeaturesEnabled || !seller) return null

  const rating = Number(seller.rating) || 0
  const reviewsCount = Number(seller.reviewsCount) || 0

  const dateLabel = (value) => {
    if (!value) return ''
    try {
      return new Date(value).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    } catch {
      return ''
    }
  }

  return (
    <section
      aria-label="Продавець"
      className="mt-5 overflow-hidden rounded-xl border border-line bg-surface"
    >
      <div className="flex flex-col gap-3 p-3.5 sm:p-4">
        <div className="flex items-start gap-3">
          <Link
            to={`/seller/${seller.slug}`}
            className="shrink-0 rounded-full transition-opacity hover:opacity-90"
            aria-label={seller.name}
          >
            <PresenceAvatar
              name={seller.name}
              avatarUrl={seller.avatarUrl}
              lastSeenAt={seller.lastSeenAt}
              isOnline={seller.isOnline}
              size="lg"
            />
          </Link>

          <div className="min-w-0 flex-1">
            <Eyebrow>Продавець</Eyebrow>
            <Link
              to={`/seller/${seller.slug}`}
              className="mt-1 block truncate font-serif text-base font-extrabold leading-tight text-text transition-colors hover:text-primary"
            >
              {seller.name}
            </Link>

            <PresenceLine
              lastSeenAt={seller.lastSeenAt}
              isOnline={seller.isOnline}
              className="mt-1"
            />

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-buy/25 bg-buy/8 px-2 py-0.5">
                <RatingStars rating={rating} size="xs" />
                <span className="font-sans text-[11px] font-extrabold tabular-nums text-buy">
                  {rating > 0 ? rating.toFixed(1) : '—'}
                </span>
              </span>
              <span className="font-sans text-[11px] font-medium text-text-muted">
                {reviewsCount === 0
                  ? 'ще без відгуків'
                  : `${reviewsCount} відгук${reviewsCount === 1 ? '' : reviewsCount < 5 ? 'и' : 'ів'}`}
              </span>
              {seller.city && (
                <span className="font-sans text-[11px] font-medium uppercase tracking-[0.08em] text-text-muted">
                  {seller.city}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          {chatEnabled && showChat && (
            <ContactSellerButton
              listingId={productId}
              sellerId={seller.id}
              variant="primary"
              size="md"
              className="sm:flex-1"
            />
          )}

          <Link
            to={`/seller/${seller.slug}`}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-bg px-4 py-2.5 font-sans text-[13px] font-bold text-text transition-all duration-200 hover:border-primary/40 hover:text-primary active:scale-[0.98]"
          >
            Про магазин
          </Link>
        </div>

        {chatEnabled && showChat && (
          <p className="font-sans text-[11px] leading-relaxed text-text-muted">
            Чат працює тут, на сайті: домовляйтеся в ньому — так замовлення й гарантія
            залишаються захищеними. Посилання, телефони та месенджери в повідомленнях
            прибираються автоматично.
          </p>
        )}
      </div>

      {/* Останні відгуки про магазин — прямо на сторінці товару */}
      {recentReviews.length > 0 && (
        <div className="border-t border-line px-3.5 py-3.5 sm:px-4 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <Eyebrow tone="paper-muted">Останні відгуки</Eyebrow>
            <Link
              to={`/seller/${seller.slug}#reviews`}
              className="font-sans text-[11px] font-semibold text-primary underline-offset-2 transition-colors hover:underline"
            >
              Усі відгуки →
            </Link>
          </div>
          <ul className="mt-2.5 space-y-2">
            {recentReviews.map((review) => (
              <li
                key={review.id}
                className="rounded-lg border border-line/60 bg-bg/60 p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line bg-surface font-sans text-[10px] font-extrabold text-primary">
                      {(review.buyerName || 'П').slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <p className="font-sans text-[12px] font-bold text-text">
                        {review.buyerName || 'Покупець'}
                      </p>
                      <p className="font-sans text-[10px] text-text-muted">
                        {dateLabel(review.createdAt)}
                      </p>
                    </div>
                  </div>
                  <RatingStars rating={review.rating} size="xs" />
                </div>
                {review.text && (
                  <p className="mt-2 font-sans text-[12.5px] leading-relaxed text-text-muted line-clamp-2">
                    {review.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
