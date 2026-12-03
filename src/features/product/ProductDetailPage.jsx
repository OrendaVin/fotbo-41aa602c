import { useEffect, useState } from 'react'
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom'
import { list } from '../../services/api.js'
import { productMedia } from '../../lib/media.js'
import { scrollToTop } from '../../lib/scroll.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { addHistory } from '../../services/historyApi.js'
import { useBuyNow } from '../../hooks/useBuyNow.js'
import { getProductSeller } from '../../services/sellersApi.js'
import { formatDateTimeUk } from '../../lib/format.js'
import { isPromoted } from '../../lib/promotions.js'
import { isPublicListing } from '../../lib/listingValidation.js'
import { listingTier } from '../../lib/listingTiers.js'
import { money } from '../../lib/wallet.js'
import { useWallet } from '../../store/walletStore.jsx'
import { usePromotionSettings } from '../../hooks/usePromotionSettings.js'
import useAdOffers from '../../hooks/useAdOffers.js'
import { attributeRows } from '../../data/categoryFields.js'
import { dealTypeLabel } from '../../data/dealTypes.js'
import { CATALOG_SECTIONS } from '../catalog/catalogSections.js'
import ItemCard from '../catalog/ItemCard.jsx'
import { showsFreeDelivery } from '../../lib/delivery.js'
import SellerBlock from './SellerBlock.jsx'
import BuyerActions from './BuyerActions.jsx'
import PhotoGallery from './PhotoGallery.jsx'
import PhotoViewer from './PhotoViewer.jsx'
import PromoteDialog from '../promotion/PromoteDialog.jsx'
import { tierCards } from '../promotion/promotionPlans.js'
import PriceTag from '../../components/ui/PriceTag.jsx'
import Container from '../../components/ui/Container.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import FavoriteButton from '../../components/ui/FavoriteButton.jsx'
import PromotedBadge from '../../components/ui/PromotedBadge.jsx'
import ProductBannerSlot from '../../components/ads/ProductBannerSlot.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'

// Maps the first URL segment to the API collection and its catalog section.
// The list itself is written once, in catalogSections.js — every section of the
// catalog has a product page, not just the two wholesale ones.
const COLLECTION_BY_PATH = {
  ...Object.fromEntries(
    CATALOG_SECTIONS.map((section) => [
      section.basePath,
      {
        collection: section.collection,
        label: section.label,
        categorySlug: section.collection,
        kind: section.kind,
      },
    ])
  ),
  '/product': null, // legacy route — search all collections
}

// The reverse of the map above: a collection name back to its URL segment, so
// the viewing history can link straight back to the product page.
const PATH_BY_COLLECTION = Object.entries(COLLECTION_BY_PATH).reduce((acc, [path, meta]) => {
  if (meta) acc[meta.collection] = path
  return acc
}, {})

export default function ProductDetailPage() {
  const { t } = useSiteTexts()
  const buyNow = useBuyNow()
  // The seller block (shop, rating, phone, chat) is part of the marketplace.
  const { sellerFeaturesEnabled } = useAuthSettings()
  // A signed-in visitor gets the page remembered in their viewing history.
  const { user, seller: myShop } = useAuth()
  const { slug } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [product, setProduct] = useState(null)
  const [seller, setSeller] = useState(null)
  const [collectionMeta, setCollectionMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeMedia, setActiveMedia] = useState(0)
  // The full-screen photo viewer — opened by tapping the big photo.
  const [viewerOpen, setViewerOpen] = useState(false)
  // The owner of the listing can push it to the top of the catalog from here.
  const [promoteOpen, setPromoteOpen] = useState(false)
  // The promotion is paid from the balance, so the owner sees the money that
  // will pay for it right next to the button — before opening the sheet.
  const { balance, refresh: refreshWallet } = useWallet()
  // The owner's promotion prices. Read here, above the loading/not-found
  // returns, so the hook order never changes between renders. `pricing` is the
  // live price list (lengths + prices), so the balance the page asks for is the
  // price of the cheapest row that is actually on sale today.
  const { settings: promotionSettings, pricing: promotionPricing } = usePromotionSettings()
  // The campaigns running on those rows (РЕКЛАМА › Акції та знижки), so the sum
  // the balance is compared with is the sum that will really be charged.
  const { offers: adOffers } = useAdOffers()
  // What to open instead of a dead end. A hidden (or deleted) listing answers
  // with «не знайдено», and a bare sentence on an empty page is a wall — so the
  // page offers the listings of this section that shoppers can open right now.
  const [suggestions, setSuggestions] = useState([])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setSeller(null)
    setActiveMedia(0)
    setViewerOpen(false)

    const firstSegment = '/' + (pathname.split('/')[1] || '')
    const meta = COLLECTION_BY_PATH[firstSegment]

    const load = async () => {
      let found = null
      let redirecting = false
      try {
        if (meta) {
          const items = await list(meta.collection)
          found = (Array.isArray(items) ? items : []).find((i) => i.slug === slug) || null
          // The listing may have been filed into another section — the owner can
          // move a record in the admin panel, and the sixteen «Amazon paleta»
          // rows used to live under «Бокси». A link that worked yesterday
          // follows the listing instead of dying on «Товар не знайдено».
          if (!found) {
            const others = CATALOG_SECTIONS.filter(
              (section) => section.collection !== meta.collection
            )
            const results = await Promise.all(
              others.map((section) => list(section.collection).catch(() => []))
            )
            const index = results.findIndex((rows) =>
              (Array.isArray(rows) ? rows : []).some((row) => row.slug === slug)
            )
            if (index >= 0) {
              // Keep the skeleton on screen while the router moves the visitor.
              redirecting = true
              navigate(`${others[index].basePath}/${slug}`, { replace: true })
              return
            }
          }
        } else {
          // Legacy /product/... — the listing can live in ANY section, so every
          // collection is searched. Looking only in boxes and pallets used to
          // turn an old link to a phone or a flat into «Товар не знайдено».
          const results = await Promise.all(
            CATALOG_SECTIONS.map((section) => list(section.collection).catch(() => []))
          )
          const index = results.findIndex((rows) =>
            (Array.isArray(rows) ? rows : []).some((row) => row.slug === slug)
          )
          if (index >= 0) {
            found = results[index].find((row) => row.slug === slug) || null
            // Inherit the meta of the collection the item actually belongs to.
            if (found) setCollectionMeta(COLLECTION_BY_PATH[CATALOG_SECTIONS[index].basePath])
          }
        }

        // The shop behind the item — null for the owner's own catalog positions.
        const shop = found ? await getProductSeller(found) : null

        if (!cancelled) {
          setProduct(found)
          setSeller(shop)
          if (meta) setCollectionMeta(meta)
        }
      } catch {
        // A failed read is not a broken page: the visitor gets the honest
        // «товар не знайдено» screen instead of a skeleton that never ends.
        if (!cancelled) {
          setProduct(null)
          setSeller(null)
        }
      } finally {
        if (!cancelled && !redirecting) setLoading(false)
      }
    }

    load()
    scrollToTop('auto')
    return () => {
      cancelled = true
    }
  }, [slug, pathname, navigate])

  // Something to open instead of a dead end. When the listing is gone — deleted,
  // or taken off the storefront by the owner's bulk switch — the page returns
  // «не знайдено»; this effect fills that screen with listings of the same
  // section that shoppers can actually open right now.
  useEffect(() => {
    let alive = true
    if (loading || product) {
      setSuggestions([])
      return () => {
        alive = false
      }
    }
    const preferred = collectionMeta?.collection || ''
    const ordered = [...CATALOG_SECTIONS].sort((a, b) => {
      if (a.collection === preferred) return -1
      if (b.collection === preferred) return 1
      return 0
    })
    Promise.all(ordered.map((section) => list(section.collection).catch(() => [])))
      .then((results) => {
        if (!alive) return
        const rows = results.flatMap((items, index) =>
          (Array.isArray(items) ? items : [])
            .filter((item) => isPublicListing(item))
            .map((item) => ({ ...item, basePath: ordered[index].basePath }))
        )
        setSuggestions(rows.slice(0, 4))
      })
      .catch(() => {
        if (alive) setSuggestions([])
      })
    return () => {
      alive = false
    }
  }, [loading, product, collectionMeta?.collection])

  // Remember the visit in the account's «Історія перегляду». Only for a
  // signed-in visitor — a guest has no history to keep — and the server keeps
  // one row per product, so opening the page twice does not duplicate it.
  useEffect(() => {
    if (!user || !product?.id) return
    const cover = productMedia(product)[0]
    addHistory({
      productId: product.id,
      kind: collectionMeta?.collection || 'boxes',
      name: product.name,
      imageUrl: cover?.url || '',
      price: product.price,
      slug: product.slug,
      basePath: PATH_BY_COLLECTION[collectionMeta?.collection] || '',
    }).catch(() => {
      /* history is a convenience — a failed write must never break the page */
    })
  }, [user, product?.id, collectionMeta?.collection])

  // A fresh balance for the owner, so the price of a plan is compared with the
  // money that is really on the account — not with a number from an hour ago.
  useEffect(() => {
    if (!user?.id || !product?.sellerId) return
    const owns =
      String(user.sellerId || '') === String(product.sellerId) ||
      String(myShop?.id || '') === String(product.sellerId)
    if (owns) refreshWallet?.()
  }, [user?.id, user?.sellerId, myShop?.id, product?.sellerId, refreshWallet])

  if (loading) {
    return (
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <Container>
          <div className="grid animate-pulse grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10">
            <div className="mx-auto aspect-[3/4] w-full rounded-xl border border-line bg-surface" />
            <div className="space-y-4">
              <div className="h-7 w-3/4 rounded-lg bg-surface" />
              <div className="h-5 w-1/4 rounded-lg bg-surface" />
              <div className="h-20 w-full rounded-lg bg-surface" />
              <div className="h-12 w-full rounded-lg bg-surface" />
            </div>
          </div>
        </Container>
      </section>
    )
  }

  if (!product) {
    const telegram = t('site.telegramUrl', 'https://t.me/Box_Pallet')
    return (
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <Container>
          <div className="ledger-panel mx-auto max-w-xl px-4 py-8 text-center sm:px-6">
            <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-line bg-bg text-text-muted">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 8l-9-5-9 5 9 5 9-5z" />
                <path d="M3 8v8l9 5 9-5V8" />
                <path d="M12 13v8" />
              </svg>
            </div>

            <Eyebrow className="mt-4 justify-center">
              {t('product.unavailableBadge', 'Оголошення недоступне')}
            </Eyebrow>
            <h1 className="mt-1.5 font-serif text-xl font-extrabold text-text sm:text-2xl">
              {t('product.notFoundTitle')}
            </h1>
            <p className="mx-auto mt-2 max-w-md font-sans text-[13px] leading-snug text-text-muted">
              {t('product.notFoundText')}
            </p>
            <p className="mx-auto mt-1.5 max-w-md font-sans text-[12px] leading-snug text-text-muted/80">
              {t(
                'product.unavailableHint',
                'Буває, що власник сайту тимчасово знімає частину оголошень з показу — тоді сторінка недоступна, хоча оголошення не видалене. Загляньте трохи згодом або напишіть нам.'
              )}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Link
                to="/catalog"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 font-sans text-[13px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                {t('product.backToCatalog')}
              </Link>
              <a
                href={telegram}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 font-sans text-[13px] font-bold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary"
              >
                {t('product.unavailableContact', 'Запитати в Telegram')}
              </a>
            </div>
          </div>

          {/* Instead of a wall — what else is on the storefront right now. */}
          {suggestions.length > 0 && (
            <div className="mt-7">
              <h2 className="font-serif text-base font-extrabold text-text sm:text-lg">
                {t('product.similarTitle', 'Інші оголошення')}
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
                {suggestions.map((item) => (
                  <ItemCard
                    key={`${item.basePath}-${item.id}`}
                    item={item}
                    basePath={item.basePath}
                  />
                ))}
              </div>
            </div>
          )}
        </Container>
      </section>
    )
  }

  // Build the media gallery from images[] + video[]. Handles both the seeded
  // shape (objects with .url) and admin uploads (plain URL strings), and a
  // video dropped into `images` still renders as a video.
  const mediaItems = productMedia(product)

  // Legacy single-image fallback
  if (mediaItems.length === 0 && product.imageUrl) {
    mediaItems.push({ url: product.imageUrl, type: 'image' })
  }
  if (mediaItems.length === 0 && Array.isArray(product.media)) {
    product.media.forEach((url) => {
      if (!url) return
      const isVideo = /\.(mp4|mov|avi|webm)$/i.test(url)
      mediaItems.push({ url, type: isVideo ? 'video' : 'image' })
    })
  }

  const currentMedia = mediaItems[activeMedia] || mediaItems[0]
  // The section's own characteristics — марка й рік для авто, розмір для одягу.
  const attrs = attributeRows(product, collectionMeta?.collection)
  // «Продаж» / «Оренда» / «Купівля» — only real estate carries a deal type.
  const dealType =
    collectionMeta?.collection === 'realestate' ? dealTypeLabel(product) : ''
  // Оголошення продавця-користувача (у нього є магазин) і товар самого сайту,
  // доданий з адмінки, продаються по-різному: перший — через магазин і чат,
  // другий — звичайною кнопкою «Купити».
  //
  // Магазин може бути невидимим покупцеві: ще не схвалений, відхилений
  // власником сайту або вимкнений перемикачем у панелі. Тоді домовлятися ні з
  // ким, і сторінка без жодної дії була б глухим кутом — така позиція
  // продається звичайним кошиком.
  const hasShop = Boolean(product.sellerId)
  const isMarketplace = hasShop && sellerFeaturesEnabled && Boolean(seller)
  // Власні позиції сайту в «Боксах» і «Палетах» обіцяють безкоштовну доставку
  // від двох палет — саме цю обіцянку виконує оформлення замовлення.
  const freeDelivery = showsFreeDelivery(product, collectionMeta?.collection)
  const sectionLabel = collectionMeta?.label || t('breadcrumb.catalog')
  const sectionLink = `/catalog${collectionMeta ? `?category=${collectionMeta.categorySlug}` : ''}`

  // Only the seller who owns this listing may promote it — the server checks
  // the same thing again, this just decides whether the button is drawn.
  // A listing carries the SHOP id (`sellerId`), while the signed-in visitor is a
  // user, so the two are compared through the shop the account owns.
  const isOwner = Boolean(
    user?.id &&
      product.sellerId &&
      (String(user.sellerId || '') === String(product.sellerId) ||
        String(myShop?.id || '') === String(product.sellerId))
  )
  const promoted = isPromoted(product)
  // The two paid rows the owner sells, with the LIVE prices from the price list
  // (РЕКЛАМА › Ціни та тарифи). The cheapest term that is actually on sale is the
  // amount the balance must hold for the button to work at all — below it the
  // page offers the top-up instead of a refusal. When both rows are switched off
  // (or have no active term) there is nothing to buy, so the button is not shown.
  const sellableTiers = tierCards(promotionSettings, promotionPricing, adOffers).filter(
    (tier) => tier.onSale
  )
  const cheapestTier = sellableTiers.reduce(
    (min, tier) => {
      const price = tier.fromPrice ?? tier.price
      return min === null || price < min.price ? { price } : min
    },
    null
  )
  const cheapestPlan = cheapestTier ? Number(cheapestTier.price) || 0 : 0

  return (
    <section className="bg-bg pb-10 pt-4 sm:pt-5">
      <Container>
        {/* Breadcrumb — wraps instead of pushing the page sideways on a phone:
            a long listing name ends with an ellipsis, never off the screen. */}
        <nav
          aria-label="Навігаційний ланцюжок"
          className="mb-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 font-sans text-[11.5px] text-text-muted"
        >
          <Link to="/" className="transition-colors hover:text-primary">
            {t('breadcrumb.home')}
          </Link>
          <span aria-hidden="true" className="text-line">
            /
          </span>
          <Link to="/catalog" className="transition-colors hover:text-primary">
            {t('breadcrumb.catalog')}
          </Link>
          <span aria-hidden="true" className="text-line">
            /
          </span>
          <Link to={sectionLink} className="transition-colors hover:text-primary">
            {sectionLabel}
          </Link>
          <span aria-hidden="true" className="text-line">
            /
          </span>
          <span className="min-w-0 max-w-full truncate text-text">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10">
          {/* Media gallery — up to eight photos, thumbnails under the stage,
              and a tap on the photo opens the full-screen viewer. */}
          <div>
            <PhotoGallery
              media={mediaItems}
              index={activeMedia}
              onIndexChange={setActiveMedia}
              onOpen={(i) => {
                setActiveMedia(i)
                setViewerOpen(true)
              }}
              title={product.name}
            >
              {product.featured && (
                <div className="absolute left-4 top-4">
                  {/* The same «Хіт» mark the cards wear — one badge, one look. */}
                  <span className="rounded bg-primary px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                    {t('itemCard.hit', 'Хіт')}
                  </span>
                </div>
              )}
              {promoted && (
                <div className="absolute bottom-4 left-4">
                  <PromotedBadge listing={product} size="md" />
                </div>
              )}
              {currentMedia?.type === 'video' && (
                <div className="absolute bottom-4 right-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-dark/75 px-3 py-1.5 font-sans text-[11px] font-bold uppercase tracking-[0.1em] text-white backdrop-blur-sm">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <polygon points="6,4 20,12 6,20" />
                    </svg>
                    {t('product.video', 'Відео')}
                  </span>
                </div>
              )}
              {product.inStock ? (
                <div className="absolute top-4 right-4">
                  <span className="stock-dot-badge" aria-label={t('product.inStock')} />
                </div>
              ) : (
                <div className="absolute top-4 right-4">
                  <span className="sold-badge-blink inline-flex items-center gap-1.5 rounded-full border border-sold/45 bg-surface/90 px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.1em] text-sold backdrop-blur-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-sold" />
                    {t('product.outOfStock', 'Продано')}
                  </span>
                </div>
              )}
            </PhotoGallery>
          </div>

          {/* Product info */}
          <div className="flex flex-col">
            {/* Title & price — the dense-page h1 of the system: 24px on a
                phone, 28px on a desk. Never a poster. */}
            <h1 className="font-serif text-2xl font-extrabold leading-tight text-text sm:text-[1.75rem]">
              {product.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="font-sans">
                <PriceTag value={product.price} size="lg" />
              </p>
              <PromotedBadge listing={product} size="md" />
              <FavoriteButton
                productId={product.id}
                kind={collectionMeta?.collection || 'boxes'}
                product={{
                  name: product.name,
                  price: product.price,
                  imageUrl: product.imageUrl || '',
                  slug: product.slug,
                }}
                size="md"
              />
            </div>

            {/* The owner's own listing: push it to the top of the catalog.
                Hidden when the owner switched both paid rows off — there is
                nothing to sell, so the button would only lead to a refusal. */}
            {isOwner && sellableTiers.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPromoteOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-buy px-4 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]"
                >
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
                    <path d="M12 19V5" />
                    <path d="M5 12l7-7 7 7" />
                  </svg>
                  {listingTier(product) !== 'none' ? 'Продовжити рекламу' : 'Рекламувати'}
                </button>
                <Link
                  to="/account?tab=promotions"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2.5 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
                >
                  Мої рекламні об’явлення
                </Link>

                {/* What pays for the promotion, right next to the button */}
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 font-sans text-[12px] text-text-muted">
                  Баланс
                  <span
                    className={`font-bold tabular-nums ${
                      balance >= cheapestPlan ? 'text-price' : 'text-sold'
                    }`}
                  >
                    {money(balance)}
                  </span>
                </span>
                {balance < cheapestPlan && (
                  <Link
                    to="/account/payments"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-buy px-3 py-2 font-sans text-[12px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
                  >
                    Поповнити
                  </Link>
                )}
              </div>
            )}

            {product.country && (
              <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-accent bg-accent/10 border border-accent/25 px-3 py-1.5 rounded-full w-fit">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                {t('product.countryLabel')} {product.country}
              </p>
            )}

            {/* The deal type of a real-estate listing — продаж, оренда, купівля.
                It is the first thing a buyer looks for in that section, so it
                sits right under the title, not among the characteristics. */}
            {dealType && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-buy/30 bg-buy/10 px-3 py-1.5 font-sans text-sm font-bold text-buy">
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
                  <path d="M3 10.5 12 3l9 7.5" />
                  <path d="M5 9.5V21h14V9.5" />
                </svg>
                {dealType}
              </p>
            )}

            {/* City + date */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-[11.5px] text-text-muted">
              {product.city && (
                <span className="inline-flex items-center gap-1">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  {product.city}
                </span>
              )}
              {product.createdAt && (
                <span className="inline-flex items-center gap-1">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  {formatDateTimeUk(product.createdAt)}
                </span>
              )}
            </div>

            {/* Звʼязок із продавцем — головна дія оголошення магазину.
                «Написати продавцю» відкриває внутрішній чат, привʼязаний саме
                до цього оголошення (одна нитка на пару покупець-продавець-
                оголошення), а «Показати телефон» показує номер лише тоді, коли
                продавець це дозволив. Власнику власного оголошення блок не
                потрібен — писати самому собі немає сенсу. */}
            {isMarketplace && !isOwner && (
              <BuyerActions seller={seller} listing={product} />
            )}

            {/* Description */}
            <div className="mt-4 rounded-xl border border-line bg-surface p-3.5 sm:p-4">
              <p className="font-sans text-[13.5px] leading-relaxed text-text">
                {product.description}
              </p>
            </div>

            {/* Section characteristics — марка, рік випуску, розмір, площа… */}
            {attrs.length > 0 && (
              <div className="mt-5">
                <h3 className="mb-2.5 font-serif text-base font-extrabold text-text">
                  {t('product.specs', 'Характеристики')}
                </h3>
                <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {attrs.map((row) => (
                    <div
                      key={row.key}
                      className="flex items-baseline justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2"
                    >
                      <dt className="font-sans text-[11.5px] text-text-muted">{row.label}</dt>
                      <dd className="text-right font-sans text-[12.5px] font-semibold text-text">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Specifications */}
            {product.specs && product.specs.length > 0 && (
              <div className="mt-5">
                <h3 className="mb-2.5 font-serif text-base font-extrabold text-text">
                  {attrs.length > 0
                    ? t('product.specsExtra', 'Додаткові характеристики')
                    : t('product.specs')}
                </h3>
                <ul className="space-y-1.5">
                  {product.specs.map((spec, i) => {
                    // "Вага: ~4 кг" reads better as a label + value pair; a row
                    // without a colon stays a single line.
                    const text = String(spec)
                    const split = text.indexOf(':')
                    const label = split > 0 ? text.slice(0, split).trim() : ''
                    const rest = split > 0 ? text.slice(split + 1).trim() : text
                    return (
                      <li
                        key={i}
                        className="flex items-center gap-2.5 rounded-lg border border-line bg-surface p-2.5"
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        <span className="font-sans text-[12.5px] text-text-muted">
                          {label ? (
                            <>
                              <span className="text-text-muted/80">{label}:</span>{' '}
                              <span className="font-semibold text-text">{rest}</span>
                            </>
                          ) : (
                            rest
                          )}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            {/* Товар самого сайту — з адмінки — купують одразу, одним
                натисканням. Оголошення продавця-користувача так не продається:
                там покупець спершу бачить телефон і кнопку «Написати продавцю». */}
            {!isMarketplace && (
            <div className="mt-6 rounded-xl border border-line bg-surface p-3.5 sm:p-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                {/* The quantity stepper is gone: one listing is bought one at a
                    time here, and the cart page still lets a buyer change the
                    amount before confirming the order. The green «Купити»
                    button keeps its size, colour, position and behaviour. */}
                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={() =>
                    buyNow({
                      productId: product.id,
                      title: product.name,
                      price: product.price,
                      image: currentMedia?.url || product.imageUrl || '',
                      // The cart stores the section, so the line links back to
                      // /electronics/… and not to /box/… for a phone.
                      kind: collectionMeta?.kind || 'box',
                      slug: product.slug,
                    })
                  }
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-buy px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-sold/10 disabled:text-sold"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="9" cy="21" r="1" />
                    <circle cx="20" cy="21" r="1" />
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                  </svg>
                  {product.inStock ? t('itemCard.buy', 'Купити') : t('product.outOfStock', 'Продано')}
                </button>
              </div>

              <p
                className={`mt-3 text-center text-xs ${
                  product.inStock ? 'text-text-muted' : 'font-semibold text-sold'
                }`}
              >
                {product.inStock
                  ? t(
                      'product.buyHint',
                      'Натисніть «Купити» — і ми одразу перейдемо до оформлення покладної.'
                    )
                  : t(
                      'product.soldHint',
                      'Ця позиція вже продана. Підберіть схожий варіант у каталозі — там є схожі товари в наявності.'
                    )}
              </p>

              {/* Обіцянка доставки власних позицій сайту: від двох палет у
                  замовленні перевезення беремо на себе. */}
              {freeDelivery && (
                <div className="mt-2.5 flex w-full items-center gap-2.5 rounded-lg border border-buy/25 bg-buy/5 px-3 py-2">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="shrink-0 text-buy"
                  >
                    <rect x="1" y="3" width="15" height="13" rx="1" />
                    <path d="M16 8h4l3 3v5h-7z" />
                    <circle cx="5.5" cy="18.5" r="2.5" />
                    <circle cx="18.5" cy="18.5" r="2.5" />
                  </svg>
                  <p className="min-w-0 flex-1 font-sans text-[13px] font-bold leading-snug text-buy">
                    {t('delivery.freeFromPallets', 'Доставка від 2 палет — безкоштовно')}
                  </p>
                </div>
              )}
            </div>
            )}

            {/* Власник бачить на своєму оголошенні підказку. */}
            {hasShop && isOwner && (
              <div className="mt-5 rounded-xl border border-buy/30 bg-buy/5 p-3.5 sm:p-4">
                <p className="font-sans text-[13px] font-bold text-text">Це ваше оголошення</p>
                <p className="mt-1 font-sans text-[12px] leading-snug text-text-muted">
                  Покупці можуть написати вам у внутрішній чат на сайті або перейти
                  на сторінку магазину. Керувати оголошенням можна в кабінеті продавця.
                </p>
                <Link
                  to="/account?tab=listings"
                  className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 font-sans text-[12px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
                >
                  Мої товари
                </Link>
              </div>
            )}

            {/* The place inside a listing (registry key `listing_inline`): a
                strip under the description and the characteristics, before the
                seller's block — it never covers the price, the photo or the
                «Купити» button. Empty → the column closes up as if the place
                had never been reserved. */}
            <AdSlotMount slotKey="listing_inline" variant="inline" className="mt-6" />

            {/* Хто продає цю позицію — магазин, рейтинг і відгуки.
                Контактні дії (чат і телефон) стоять вище, у блоці «Звʼязок із
                продавцем», тому тут кнопка чату вимкнена: одна дія — одне
                місце, без двох однакових кнопок на одній сторінці. */}
            {sellerFeaturesEnabled && (
              <SellerBlock seller={seller} productId={product.id} showChat={false} />
            )}

            {/* Features */}
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {[
                {
                  icon: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2',
                  label: t('product.feature1.title'),
                  desc: freeDelivery
                    ? t('delivery.freeFromPalletsShort', 'Від 2 палет — безкоштовно')
                    : t('product.feature1.desc'),
                },
                {
                  icon: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
                  label: t('product.feature2.title'),
                  desc: t('product.feature2.desc'),
                },
                {
                  icon: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z',
                  label: t('product.feature3.title'),
                  desc: t('product.feature3.desc'),
                },
                {
                  icon: 'M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83',
                  label: t('product.feature4.title'),
                  desc: t('product.feature4.desc'),
                },
              ].map((feat) => (
                <div
                  key={feat.label}
                  className="flex items-start gap-2.5 rounded-lg border border-line bg-surface p-2.5"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-primary flex-shrink-0 mt-0.5"
                  >
                    <path d={feat.icon} />
                  </svg>
                  <div>
                    <p className="font-sans text-sm font-semibold text-text">
                      {feat.label}
                    </p>
                    <p className="text-xs text-text-muted">{feat.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* «Тов-баннер» — оплачене рекламне місце (РЕКЛАМА › Тов-баннер).
            Стоїть перед блоком «Інші оголошення продавця та схожі товари»,
            тобто внизу сторінки оголошення. Немає чинного банера — не малюється
            нічого: ні рамки, ні порожнього відступу. */}
        <ProductBannerSlot />
      </Container>

      {/* Full-screen photo viewer — opened by tapping the big photo. */}
      {viewerOpen && (
        <PhotoViewer
          media={mediaItems}
          index={activeMedia}
          onIndexChange={setActiveMedia}
          onClose={() => setViewerOpen(false)}
          title={product.name}
        />
      )}

      {/* «Просунути» — VIP or ТОП, priced by the owner. The sheet only chooses
          the row; the payment itself happens on /payment/tier/:id. */}
      <PromoteDialog open={promoteOpen} listing={product} onClose={() => setPromoteOpen(false)} />
    </section>
  )
}
