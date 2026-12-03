// FavoritesPage — shows all products the signed-in user has added to their
// favourites. A guest sees a prompt to log in. Each card shows the product
// photo, name, price and a filled heart to remove it.
//
// The data comes from the favorites store (which persists through the API),
// so the list survives a page reload.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFavorites } from '../../store/favoritesStore.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { list } from '../../services/api.js'
import { normalizeMedia } from '../../lib/media.js'
import FavoriteButton from '../../components/ui/FavoriteButton.jsx'
import PriceTag from '../../components/ui/PriceTag.jsx'
import { CATALOG_SECTIONS } from '../catalog/catalogSections.js'

export default function FavoritesPage() {
  const { t } = useSiteTexts()
  const { user } = useAuth()
  const { favorites, loading, count } = useFavorites()
  const [products, setProducts] = useState([])
  const [loadingProducts, setLoadingProducts] = useState(true)

  // Load full product details for each favorite
  useEffect(() => {
    let alive = true
    setLoadingProducts(true)

    if (!user || favorites.length === 0) {
      setProducts([])
      setLoadingProducts(false)
      return
    }

    // Favourites can come from any catalog section, so every collection is read
    // and each product is tagged with the section it lives in — that tag is what
    // the saved favourite stores as `kind`.
    Promise.all(
      CATALOG_SECTIONS.map(({ collection }) => list(collection).catch(() => []))
    )
      .then((results) => {
        if (!alive) return
        const all = results.flatMap((rows, index) =>
          (Array.isArray(rows) ? rows : []).map((item) => ({
            ...item,
            kind: CATALOG_SECTIONS[index].collection,
            basePath: CATALOG_SECTIONS[index].basePath,
          }))
        )

        const matched = favorites
          .map((fav) => {
            const found = all.find(
              (p) => String(p.id) === String(fav.productId) && p.kind === fav.kind
            )
            return found ? { ...found, favoriteId: fav.id } : null
          })
          .filter(Boolean)

        setProducts(matched)
        setLoadingProducts(false)
      })
      .catch(() => {
        if (alive) {
          setProducts([])
          setLoadingProducts(false)
        }
      })

    return () => {
      alive = false
    }
  }, [user, favorites])

  if (!user) {
    return (
      <section className="bg-bg pb-10 pt-4 sm:pt-5">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <div className="rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-16">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface shadow-sm">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-text-muted"
              >
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </div>
            <h1 className="font-serif text-2xl font-extrabold uppercase tracking-tight text-text sm:text-3xl">
              {t('favorites.loginTitle', 'Обрані товари')}
            </h1>
            <p className="mx-auto mt-3 max-w-md text-text-muted">
              {t('favorites.loginText', 'Увійдіть в акаунт, щоб додавати товари в обране та повертатися до них пізніше.')}
            </p>
            <Link
              to="/login"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
            >
              {t('favorites.loginBtn', 'Увійти')}
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="bg-bg pb-10 pt-4 sm:pt-5">
      <div className="page-col">
        {/* Heading */}
        <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
              {t('favorites.badge', 'Market')}
            </p>
            <h1 className="mt-2 font-serif text-2xl font-extrabold uppercase leading-none tracking-tight text-text sm:text-4xl">
              {t('favorites.title', 'Обрані товари')}
            </h1>
            <p className="mt-2 text-text-muted">
              {t('favorites.subtitle', 'Товари, які ви додали в обране. Вони зберігаються у вашому акаунті.')}
            </p>
          </div>
          <p className="flex-shrink-0 font-sans text-sm text-text-muted">
            <span className="block font-serif text-2xl font-extrabold tabular-nums text-text">
              {count}
            </span>
            {t('favorites.countLabel', 'товарів')}
          </p>
        </div>

        {/* Content */}
        {loading || loadingProducts ? (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="aspect-[4/5] animate-pulse bg-black/5" />
                <div className="space-y-2.5 p-4">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-black/5" />
                  <div className="h-6 w-1/2 animate-pulse rounded bg-black/5" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface shadow-sm">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-text-muted"
              >
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </div>
            <h3 className="font-serif text-xl font-bold text-text sm:text-2xl">
              {t('favorites.emptyTitle', 'Обрані товари')}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-text-muted">
              {t('favorites.emptyText', 'Ви ще не додали жодного товару в обране. Натисніть сердечко на картці товару, щоб зберегти його тут.')}
            </p>
            <Link
              to="/catalog"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
            >
              {t('favorites.toCatalog', 'До каталогу')}
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => {
              // The saved card shows the cover — the first photo of the listing.
              const cover = normalizeMedia(product.images, product.video)[0] || null
              const coverUrl = cover?.url || product.imageUrl || ''
              return (
              <article
                key={`${product.kind}-${product.id}`}
                className="group card-lit flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-all duration-200 hover:border-primary/40"
              >
                <Link
                  to={`${product.basePath}/${product.slug}`}
                  className="relative block overflow-hidden bg-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  aria-label={product.name}
                >
                  <div className="aspect-[4/5] overflow-hidden">
                    {coverUrl ? (
                      <img
                        src={coverUrl}
                        alt={product.name}
                        width={cover?.width || product.imageWidth || 600}
                        height={cover?.height || product.imageHeight || 750}
                        loading="lazy"
                        style={{ backgroundColor: cover?.avgColor || product.avgColor || '#EFEDE8' }}
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center bg-bg font-sans text-[11px] text-text-muted/70">
                        {t('cart.noPhoto', 'Немає фото')}
                      </span>
                    )}
                  </div>
                  {!product.inStock && (
                    <span className="absolute inset-0 grid place-items-center bg-white/70">
                      <span className="rounded-full border border-sold/40 bg-surface px-4 py-1.5 font-sans text-[12px] font-extrabold uppercase tracking-[0.14em] text-sold">
                        {t('itemCard.outOfStock', 'Продано')}
                      </span>
                    </span>
                  )}
                </Link>

                <div className="flex flex-1 flex-col p-3 sm:p-4">
                  <Link to={`${product.basePath}/${product.slug}`} className="focus:outline-none">
                    <h3 className="line-clamp-2 font-sans text-sm font-semibold leading-snug text-text transition-colors duration-200 group-hover:text-primary sm:text-[15px]">
                      {product.name}
                    </h3>
                  </Link>

                  <p className="mt-1.5 flex items-center gap-1.5 font-sans text-[11px] font-medium uppercase tracking-[0.08em] text-text-muted">
                    {product.country && <span className="truncate">{product.country}</span>}
                    {product.country && <span className="text-line">•</span>}
                    {product.inStock !== false ? (
                      <span className="stock-dot" aria-label={t('itemCard.inStock', 'В наявності')} />
                    ) : (
                      <span className="font-bold text-sold">{t('itemCard.preorder', 'Продано')}</span>
                    )}
                  </p>

                  <div className="mt-auto pt-3">
                    <div className="flex items-end justify-between gap-2">
                      <PriceTag value={product.price} />
                      <FavoriteButton
                        productId={product.id}
                        kind={product.kind}
                        product={product}
                        size="sm"
                      />
                    </div>
                  </div>
                </div>
              </article>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}