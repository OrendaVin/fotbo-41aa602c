import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ItemCard from '../catalog/ItemCard.jsx'
import RatingStars from '../../components/ui/RatingStars.jsx'
import PresenceAvatar, { PresenceLine } from '../../components/ui/PresenceAvatar.jsx'
import SellerReviews from './SellerReviews.jsx'
import { registeredLabel, registeredTitle } from '../../lib/lastSeen.js'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import {
  getSellerBySlug,
  listSellerProducts,
  listSellerReviews,
} from '../../services/sellersApi.js'
import { contactOf } from '../../lib/sellerContact.js'
import { scrollToTop } from '../../lib/scroll.js'
import ContactSellerButton from '../product/ContactSellerButton.jsx'
import PhoneReveal from '../product/PhoneReveal.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'

// Публічна сторінка магазину: шапка з назвою, містом, телефоном і рейтингом,
// кнопка «Написати продавцю» (внутрішній чат), товари магазину та відгуки.
//
// Показуються лише підтверджені власником товари — сервер віддає публічно
// тільки схвалені позиції, тож чернетки сюди не потрапляють.
export default function SellerProfilePage() {
  const { slug } = useParams()
  // Назва майданчика в підписі над назвою магазину — та сама, що в логотипі.
  const { t } = useSiteTexts()
  // The internal chat has its own switch: with it off the shop page keeps the
  // phone number and the assortment but offers no «Написати продавцю».
  const { chatEnabled } = useAuthSettings()

  const [seller, setSeller] = useState(null)
  const [products, setProducts] = useState([])
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)

  const loadReviews = useCallback(async (sellerId) => {
    const rows = await listSellerReviews(sellerId)
    setReviews(rows)
  }, [])

  useEffect(() => {
    let alive = true
    setLoading(true)

    ;(async () => {
      const found = await getSellerBySlug(slug)
      if (!alive) return
      setSeller(found)

      if (found) {
        const [items, rows] = await Promise.all([
          listSellerProducts(found.id),
          listSellerReviews(found.id),
        ])
        if (!alive) return
        setProducts(items)
        setReviews(rows)
      }
      if (alive) setLoading(false)
    })().catch(() => {
      if (alive) setLoading(false)
    })

    scrollToTop('auto')
    return () => {
      alive = false
    }
  }, [slug])

  // The contact facts of the shop: its number (only when the seller allows it
  // to be shown) — the chat never depends on it, so a shop without a phone is
  // still reachable.
  const contact = contactOf({ listing: null, seller })

  if (loading) {
    return (
      <section className="bg-bg pb-16 pt-4 sm:pt-5">
        <div className="page-col animate-pulse">
          <div className="h-40 rounded-2xl border border-line bg-surface" />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="aspect-[4/5] bg-black/5" />
                <div className="space-y-2 p-4">
                  <div className="h-4 w-3/4 rounded bg-black/5" />
                  <div className="h-6 w-1/2 rounded bg-black/5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    )
  }

  if (!seller) {
    return (
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <div className="rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-16">
            <h1 className="font-serif text-2xl font-extrabold uppercase tracking-tight text-text sm:text-3xl">
              Магазин не знайдено
            </h1>
            <p className="mx-auto mt-3 max-w-md text-text-muted">
              Можливо, продавець ще проходить перевірку або сторінку перейменовано.
              Подивіться інші магазини в каталозі продавців.
            </p>
            <Link
              to="/sellers"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
            >
              Усі продавці
            </Link>
          </div>
        </div>
      </section>
    )
  }

  const rating = Number(seller.rating) || 0
  const reviewsCount = Number(seller.reviewsCount) || reviews.length

  return (
    <section className="bg-bg pb-16 pt-4 sm:pt-5">
      <div className="page-col">
        {/* Хлібні крихти */}
        <nav className="flex items-center gap-2 font-sans text-[12px] text-text-muted" aria-label="Навігація">
          <Link to="/sellers" className="transition-colors hover:text-primary">
            Продавці
          </Link>
          <span className="text-line">/</span>
          <span className="truncate font-semibold text-text">{seller.name}</span>
        </nav>

        {/* Шапка магазину */}
        <header className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="flex flex-col gap-5 p-5 sm:p-6 md:flex-row md:items-start md:justify-between">
            <div className="flex items-start gap-4">
              <span className="hidden shrink-0 sm:block">
                <PresenceAvatar
                  name={seller.name}
                  avatarUrl={seller.avatarUrl}
                  lastSeenAt={seller.lastSeenAt}
                  isOnline={seller.isOnline}
                  size="xl"
                />
              </span>
              <span className="shrink-0 sm:hidden">
                <PresenceAvatar
                  name={seller.name}
                  avatarUrl={seller.avatarUrl}
                  lastSeenAt={seller.lastSeenAt}
                  isOnline={seller.isOnline}
                  size="lg"
                />
              </span>

              <div className="min-w-0">
                <p className="font-sans text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
                  Магазин на {t('brand.name', 'Market')}
                </p>
                <h1 className="mt-1 font-serif text-2xl font-extrabold uppercase leading-tight tracking-tight text-text sm:text-3xl md:text-4xl">
                  {seller.name}
                </h1>

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <PresenceLine
                    lastSeenAt={seller.lastSeenAt}
                    isOnline={seller.isOnline}
                    className="rounded-full border border-line bg-bg px-2.5 py-1"
                  />
                  <span
                    className="font-sans text-[12px] text-text-muted"
                    title={registeredTitle(seller)}
                  >
                    {registeredLabel(seller)}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-buy/25 bg-buy/8 px-2.5 py-1">
                    <RatingStars rating={rating} size="sm" />
                    <span className="font-sans text-[12px] font-extrabold tabular-nums text-buy">
                      {rating > 0 ? rating.toFixed(1) : '—'}
                    </span>
                  </span>
                  <a
                    href="#reviews"
                    className="font-sans text-[12px] font-semibold text-text-muted underline-offset-2 transition-colors hover:text-primary hover:underline"
                  >
                    {reviewsCount === 0
                      ? 'ще без відгуків'
                      : `${reviewsCount} відгук${reviewsCount === 1 ? '' : reviewsCount < 5 ? 'и' : 'ів'}`}
                  </a>
                  {seller.city && (
                    <span className="font-sans text-[12px] font-medium uppercase tracking-[0.08em] text-text-muted">
                      {seller.city}
                    </span>
                  )}
                  <span className="font-sans text-[12px] text-text-muted">
                    {products.length} товар{products.length === 1 ? '' : products.length < 5 ? 'и' : 'ів'} у наявності
                  </span>
                </div>

                {/* Номер магазину — за натисканням і лише тоді, коли продавець
                    дозволив його показувати (`contactOf` → `canRevealPhone`).
                    Схований номер не робить магазин недосяжним: чат поруч. */}
                {contact.revealable && (
                  <PhoneReveal
                    phone={contact.phone}
                    telHref={contact.telHref}
                    size="md"
                    className="mt-2.5 w-fit"
                  />
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2 md:w-56 md:flex-shrink-0">
              {chatEnabled && (
                <>
                  <ContactSellerButton sellerId={contact.sellerId} size="lg" variant="primary" />

                  <p className="font-sans text-[11px] leading-relaxed text-text-muted">
                    Чат працює тут, на сайті: домовляйтеся в ньому, і ваше замовлення
                    залишається захищеним.
                  </p>
                </>
              )}
            </div>
          </div>

          {seller.description && (
            <div className="border-t border-line bg-bg/40 px-5 py-4 sm:px-6">
              <p className="max-w-3xl font-sans text-[13.5px] leading-relaxed text-text-muted">
                {seller.description}
              </p>
            </div>
          )}
        </header>

        {/* Місце під шапкою магазину (registry key `shop_top`) — над
            асортиментом, не перекриваючи ні назву, ні рейтинг, ні телефон. */}
        <AdSlotMount slotKey="shop_top" variant="inline" className="mt-6" />

        {/* Товари магазину */}
        <div className="mt-10">
          <div className="flex items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <p className="font-sans text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
                Асортимент
              </p>
              <h2 className="mt-1 font-serif text-2xl font-extrabold uppercase tracking-tight text-text sm:text-3xl">
                Товари магазину
              </h2>
            </div>
            <Link
              to="/catalog"
              className="flex-shrink-0 font-sans text-[12px] font-bold text-primary underline-offset-2 transition-colors hover:underline"
            >
              Весь каталог →
            </Link>
          </div>

          {products.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-line bg-surface/60 px-6 py-14 text-center">
              <p className="font-sans text-sm text-text-muted">
                У магазині поки немає опублікованих товарів. Напишіть продавцю —
                він підкаже, що є в наявності.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {products.map((item) => (
                <ItemCard key={`${item.collection}-${item.id}`} item={item} basePath={item.basePath} />
              ))}
            </div>
          )}
        </div>

        {/* Відгуки */}
        <div className="mt-12">
          <SellerReviews seller={seller} reviews={reviews} onSaved={() => loadReviews(seller.id)} />
        </div>
      </div>

      {/* Місце наприкінці сторінки магазину (registry key `shop_bottom`). */}
      <AdSlotMount slotKey="shop_bottom" className="mt-10" />
    </section>
  )
}
