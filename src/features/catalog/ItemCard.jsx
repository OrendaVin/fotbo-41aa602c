import { Link } from 'react-router-dom'
import { normalizeMedia } from '../../lib/media.js'
import { useBuyNow } from '../../hooks/useBuyNow.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { formatDateTimeUk } from '../../lib/format.js'
import { cardAttributes } from '../../data/categoryFields.js'
import { dealTypeShort } from '../../data/dealTypes.js'
import { sectionByBasePath } from './catalogSections.js'
import { showsFreeDelivery } from '../../lib/delivery.js'
import PriceTag from '../../components/ui/PriceTag.jsx'
import FavoriteButton from '../../components/ui/FavoriteButton.jsx'
import RatingStars from '../../components/ui/RatingStars.jsx'
import PromotedBadge from '../../components/ui/PromotedBadge.jsx'
import ContactSellerButton from '../product/ContactSellerButton.jsx'

// One product tile of the catalog grid — the reference layout: photo on top,
// title and country under it, the price in UAH set large, and a single green
// "Купити" button at the bottom. Every card is the same height (flex column +
// mt-auto on the price block), so a dense 4-up grid keeps clean rows.
//
// Enhanced with: condition, quantity, delivery info, seller rating.
export default function ItemCard({ item, basePath }) {
  const { t } = useSiteTexts()
  const buyNow = useBuyNow()
  // A shop owner browsing their own card must not get «Написати продавцю»: the
  // server refuses a thread with yourself, so the card offers the ad itself.
  const { user, seller: myShop } = useAuth()
  const price = Number(item.price) || 0
  const inStock = item.inStock !== false
  const quantity = item.quantity || 1
  const condition = item.condition || 'new'
  const delivery = item.delivery || ''
  const sellerRating = item.sellerRating || 0

  const conditionLabels = {
    new: 'Новий',
    used: 'Вживаний',
    refurbished: 'Відновлений',
    openbox: 'Відкрита упаковка',
    damaged: 'З дефектом',
  }

  const conditionColors = {
    new: 'bg-buy/10 text-buy border-buy/20',
    used: 'bg-secondary/10 text-secondary border-secondary/20',
    refurbished: 'bg-primary/10 text-primary border-primary/20',
    openbox: 'bg-accent/10 text-accent border-accent/20',
    damaged: 'bg-sold/10 text-sold border-sold/20',
  }

  const cover = normalizeMedia(item.images, item.video)[0] || null

  // Оголошення продавця-користувача не продається кнопкою «Купити»: покупець
  // переходить на сторінку товару, де бачить телефон продавця і чат. Товари
  // самого сайту (з адмінки) купують одразу, як і раніше.
  const isMarketplace = Boolean(item.sellerId)

  // Власне оголошення продавця: писати самому собі немає сенсу, тому замість
  // кнопки чату — тихе посилання на саму сторінку оголошення.
  const isOwn = Boolean(
    item.sellerId &&
      user &&
      (String(user.sellerId || '') === String(item.sellerId) ||
        String(myShop?.id || '') === String(item.sellerId))
  )

  // The section this card belongs to, so its own characteristics can be shown
  // («M», «2019», «68 м²»…) — the two most telling ones only, the card is small.
  // The section also decides the URL of the product page and the `kind` the
  // cart stores, so an electronics listing is never linked to /box.
  const section = sectionByBasePath(basePath)
  const collection = section?.collection || String(basePath || '').replace(/^\//, '')
  const cartKind = section?.kind || 'item'
  const chips = cardAttributes(item, collection)

  // «Продаж» / «Оренда» / «Купівля» — the deal type of a real-estate listing.
  // It is the first thing a buyer looks for in that section, so it is printed
  // next to the country instead of being buried in the characteristics.
  const deal = collection === 'realestate' ? dealTypeShort(item) : ''

  // Власні позиції сайту в «Боксах» і «Палетах» обіцяють безкоштовне
  // перевезення від двох палет — так само, як це робить оформлення замовлення.
  const freeDelivery = showsFreeDelivery(item, collection)

  const handleAdd = () => {
    buyNow({
      productId: item.id,
      title: item.name,
      price,
      image: cover?.url || '',
      kind: cartKind,
      slug: item.slug,
    })
  }

  return (
    <article className="group card-lit relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-all duration-200 hover:border-gold/40">
      {/* Photo */}
      <Link
        to={`${basePath}/${item.slug}`}
        className="relative block overflow-hidden bg-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        aria-label={item.name}
      >
        <div className="aspect-[4/5] overflow-hidden">
          {cover?.type === 'video' ? (
            <video
              src={cover.url}
              muted
              playsInline
              preload="metadata"
              style={{ backgroundColor: cover.avgColor || '#EFEDE8' }}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : cover?.url ? (
            <img
              src={cover.url}
              alt={item.name}
              width={cover.width || 600}
              height={cover.height || 750}
              loading="lazy"
              style={{ backgroundColor: cover.avgColor || '#EFEDE8' }}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            /* A listing saved without a photo: a quiet placeholder instead of
               a broken-image icon (`src=""` used to ask the browser for the
               page itself and render nothing). */
            <span className="grid h-full w-full place-items-center bg-bg text-text-muted/50">
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="2.5" />
                <circle cx="8.5" cy="9" r="1.6" />
                <path d="M21 15.5 16.5 11 6 21" />
              </svg>
            </span>
          )}
        </div>

        {/* Badges row */}
        <div className="absolute top-2 left-2 right-2 flex flex-wrap gap-1.5 pr-11">
          {/* Платне розміщення: золотий VIP (головна) або графітовий ТОП із
              золотою рискою (початок каталогу). Обидва — лише поки чинний
              оплачений строк, тому прострочене просування не залишає позначки. */}
          <PromotedBadge listing={item} />
          {item.featured && (
            <span className="rounded bg-primary px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-white">
              {t('itemCard.hit', 'Хіт')}
            </span>
          )}
          {/* Condition badge — on a phone the photo is small, so only the
              «Новий» mark is kept; the rest would cover the product itself. */}
          <span className={`${condition === 'new' ? '' : 'hidden sm:inline'} rounded px-2 py-0.5 font-sans text-[9px] font-bold uppercase tracking-[0.08em] ${conditionColors[condition] || conditionColors.new}`}>
            {conditionLabels[condition] || conditionLabels.new}
          </span>
        </div>

        {!inStock && (
          <span className="absolute inset-0 grid place-items-center bg-white/70">
            <span className="sold-badge-blink rounded-full border border-sold/40 bg-surface px-4 py-1.5 font-sans text-[12px] font-extrabold uppercase tracking-[0.14em] text-sold">
              {t('itemCard.outOfStock', 'Продано')}
            </span>
          </span>
        )}
      </Link>

      {/* Обране — серце на самому фото, у верхньому правому куті: його видно
          одразу, не треба доскролювати картку до ціни. */}
      <div className="absolute right-2 top-2 z-20 rounded-lg bg-surface/95 shadow-sm backdrop-blur-sm">
        <FavoriteButton
          productId={item.id}
          kind={collection}
          product={{
            id: item.id,
            name: item.name,
            price,
            image: cover?.url || '',
            kind: cartKind,
            slug: item.slug,
            country: item.country,
            city: item.city,
          }}
          size="sm"
        />
      </div>

      {/* Text + price + buy action */}
      <div className="flex flex-1 flex-col p-2.5 sm:p-4">
        <Link to={`${basePath}/${item.slug}`} className="focus:outline-none">
          <h3 className="line-clamp-2 font-sans text-sm font-semibold leading-snug text-text transition-colors duration-200 group-hover:text-primary sm:text-[15px]">
            {item.name}
          </h3>
        </Link>

        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 font-sans text-[11px] font-medium uppercase tracking-[0.08em] text-text-muted">
          {deal && (
            <>
              <span className="rounded border border-buy/30 bg-buy/10 px-1.5 py-0.5 font-bold text-buy">
                {deal}
              </span>
              <span className="text-line">•</span>
            </>
          )}
          {item.country && <span className="truncate">{item.country}</span>}
          {item.country && <span className="text-line">•</span>}
          {inStock ? (
            <span className="stock-dot" aria-label={t('itemCard.inStock', 'В наявності')} />
          ) : (
            <span className="sold-blink sold-pill font-bold text-sold">
              {t('itemCard.preorder', 'Продано')}
            </span>
          )}
          {/* Quantity */}
          {inStock && quantity > 1 && (
            <>
              <span className="text-line">•</span>
              <span className="text-text-muted">{quantity} шт.</span>
            </>
          )}
        </p>

        {/* Section characteristics — розмір, рік, площа… */}
        {chips.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {chips.map((chip) => (
              <span
                key={chip.key}
                title={chip.label}
                className="rounded border border-line bg-bg px-1.5 py-0.5 font-sans text-[10px] font-semibold text-text-muted"
              >
                {chip.value}
              </span>
            ))}
          </div>
        )}

        {/* Seller rating */}
        {item.sellerName && sellerRating > 0 && (
          <div className="mt-1 flex items-center gap-1.5">
            <RatingStars rating={sellerRating} size="xs" />
            <span className="font-sans text-[10px] text-text-muted">
              {sellerRating.toFixed(1)}
            </span>
          </div>
        )}

        {/* Delivery info — власні позиції сайту обіцяють безкоштовне
            перевезення від двох палет, решта показує свій рядок доставки. */}
        {freeDelivery ? (
          <p className="mt-1 flex w-full items-center gap-1 rounded-md bg-buy/5 px-1.5 py-1 font-sans text-[10px] font-semibold text-buy">
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="1" y="3" width="15" height="13" rx="1" />
              <path d="M16 8h4l3 3v5h-7z" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
            <span className="truncate">
              {t('delivery.freeFromPalletsShort', 'Від 2 палет — безкоштовно')}
            </span>
          </p>
        ) : (
          delivery && (
            <p className="mt-1 flex items-start gap-1 font-sans text-[10px] leading-snug text-text-muted/70">
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="mt-px shrink-0"
              >
                <rect x="1" y="3" width="15" height="13" rx="1" />
                <path d="M16 8h4l3 3v5h-7z" />
                <circle cx="5.5" cy="18.5" r="2.5" />
                <circle cx="18.5" cy="18.5" r="2.5" />
              </svg>
              <span className="line-clamp-2">{delivery}</span>
            </p>
          )
        )}

        {/* Pushed to the bottom */}
        <div className="mt-auto pt-3">
          <div>
            <PriceTag value={price} />
          </div>

          {isMarketplace ? (
            /* «Звʼязатися з продавцем» веде туди, де справді можна звʼязатися:
               покупець з акаунтом одразу відкриває чат, привʼязаний до цього
               оголошення (нитка створюється одна й далі перевикористовується),
               а гість спершу бачить саме оголошення — і вже з нього входить в
               акаунт кнопкою «Написати продавцю». Власнику власної картки
               кнопка чату не потрібна — він відкриває своє оголошення. */
            isOwn ? (
              <Link
                to={`${basePath}/${item.slug}`}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 py-2.5 font-sans text-[13px] font-bold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary active:scale-[0.98]"
              >
                Ваше оголошення →
              </Link>
            ) : (
              <ContactSellerButton
                listingId={item.id}
                sellerId={item.sellerId}
                label={t('itemCard.showSeller', 'Звʼязатися з продавцем')}
                busyLabel="Відкриваємо чат…"
                variant="soft"
                size="md"
                guestPath={`${basePath}/${item.slug}`}
                className="mt-2.5"
              />
            )
          ) : (
          <button
            type="button"
            onClick={handleAdd}
            disabled={!inStock}
            className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-3 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-sold/10 disabled:text-sold"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            {inStock ? t('itemCard.buy', 'Купити') : t('itemCard.outOfStock', 'Продано')}
          </button>
          )}

          {/* City + date. On a phone the card is ~160px wide and this is the
              last, least useful line: the country is already in the meta line
              above, so the row waits for a wider screen. */}
          {(item.city || item.createdAt) && (
            <div className="mt-2 hidden items-center justify-between border-t border-line/40 pt-2 sm:flex">
              {item.city && (
                <span className="inline-flex min-w-0 items-center gap-1 font-sans text-[10px] font-medium uppercase tracking-[0.06em] text-text-muted/60">
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="shrink-0"
                  >
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span className="truncate">{item.city}</span>
                </span>
              )}
              {item.createdAt && (
                <span className="font-sans text-[9px] text-text-muted/40">
                  {formatDateTimeUk(item.createdAt)}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
