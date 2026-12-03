import { Link } from 'react-router-dom'
import { normalizeMedia } from '../../lib/media.js'
import { formatDateUk, isOnlineNow, relativeTimeUk } from '../../lib/format.js'
import { initialsOf, lastSeenLabel } from '../../lib/lastSeen.js'
import PriceTag from './PriceTag.jsx'
import PromotedBadge from './PromotedBadge.jsx'
import FavoriteButton from './FavoriteButton.jsx'

// ── One compact tile of a listing row ───────────────────────────────────────
// The card the home page's «Нові оголошення» strip is built from. It is the
// small sister of the catalog's `ItemCard`: same warm sheet, same 1px hairline,
// same bronze ink for the price — only fewer lines and a fixed 4:3 photo box,
// so a row of cards is exactly as tall as its tallest card and never staggers.
//
// WHAT A BUYER SEES WITHOUT OPENING IT (that is the whole contract):
//   photo · title · price · city · how long ago · who sells it · the seller's
//   green dot when they are on the site right now · the VIP/ТОП pill when the
//   listing is promoted.
//
// Nothing here is decorative: the photo and the title open the listing's own
// page, the shop name opens that seller's page, the heart really saves the
// listing for the visitor who signed in, and a listing without a photo shows a
// quiet placeholder instead of a broken image (an empty `src` asks the browser
// for the page itself).
export default function ListingCard({
  listing,
  to = '',
  seller = null,
  favorite = true,
  className = '',
}) {
  if (!listing) return null

  const name = listing.name || listing.title || 'Оголошення'
  const price = Number(listing.price) || 0
  const free = price <= 0

  // The cover, whatever shape the record was saved in (an `images` array from
  // the seller form, a plain `imageUrl` from the old admin, a single string).
  const cover =
    normalizeMedia(listing.images, listing.video)[0] ||
    (listing.imageUrl ? { url: listing.imageUrl, type: 'image' } : null)

  // The listing's own page. The caller passes the ready `to`; otherwise the
  // section's base path (written by the home page's normaliser) decides it.
  const href =
    to || (listing.basePath ? `${listing.basePath}/${listing.slug}` : `/product/${listing.slug || listing.id}`)

  // Presence is read from the shop row when the home page has it, and from the
  // listing itself when the seller fields were copied onto the record.
  const presenceSource = seller || listing
  const online = isOnlineNow(presenceSource)
  // A listing of the owner's own stock has no shop behind it: the dot then has
  // nothing truthful to say, so it stays grey and the tooltip stays silent.
  const hasPresence = Boolean(presenceSource?.lastSeenAt || presenceSource?.isOnline)
  const sellerName = seller?.name || listing.sellerName || 'Market'
  const sellerHref = seller?.slug ? `/seller/${seller.slug}` : ''
  // The section decides the `kind` a favourite line stores, so the heart on a
  // listing and the heart in the catalog point at the same row.
  const collection = listing.collection || listing.kind || 'other'

  const publishedLabel = listing.createdAt ? relativeTimeUk(listing.createdAt) : ''
  const sold = listing.inStock === false

  return (
    <article
      className={`group card-lit relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-colors duration-200 hover:border-gold/40 ${className}`}
    >
      {/* ── Photo ── */}
      <Link
        to={href}
        className="relative block overflow-hidden bg-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        aria-label={name}
      >
        <div className="aspect-[4/3] overflow-hidden">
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
              alt={name}
              width={cover.width || listing.imageWidth || 940}
              height={cover.height || listing.imageHeight || 650}
              loading="lazy"
              style={{ backgroundColor: cover.avgColor || listing.avgColor || '#EFEDE8' }}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <span className="grid h-full w-full place-items-center bg-bg text-text-muted/40">
              <svg
                width="30"
                height="30"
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

        {/* VIP / ТОП pill — only while the paid placement is still running */}
        <div className="pointer-events-none absolute left-1.5 top-1.5 flex max-w-[calc(100%-2.75rem)] flex-wrap gap-1">
          <PromotedBadge listing={listing} />
        </div>

        {sold && (
          <span className="absolute inset-0 grid place-items-center bg-white/70">
            <span className="rounded-full border border-sold/40 bg-surface px-2.5 py-1 font-sans text-[10px] font-extrabold uppercase tracking-[0.12em] text-sold">
              Продано
            </span>
          </span>
        )}
      </Link>

      {/* ── Saved ── */}
      {favorite && (
        <div className="absolute right-1.5 top-1.5 z-10 rounded-lg bg-surface/95 shadow-sm">
          <FavoriteButton
            productId={listing.id}
            kind={collection}
            product={{
              id: listing.id,
              name,
              price,
              image: cover?.url || '',
              kind: collection,
              slug: listing.slug,
              city: listing.city,
              country: listing.country,
            }}
            size="sm"
          />
        </div>
      )}

      {/* ── Words, price, place, seller ── */}
      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <Link to={href} className="focus:outline-none">
          <h3 className="line-clamp-2 font-sans text-[13px] font-semibold leading-snug text-text transition-colors duration-200 group-hover:text-primary sm:text-[13.5px]">
            {name}
          </h3>
        </Link>

        <div className="mt-1.5 min-w-0">
          {free ? (
            <span className="font-sans text-[13px] font-extrabold leading-none text-buy">
              Безкоштовно
            </span>
          ) : (
            <PriceTag value={price} size="sm" />
          )}
        </div>

        {/* City · how long ago */}
        <p className="mt-1.5 flex min-w-0 items-center gap-1.5 font-sans text-[10.5px] leading-tight text-text-muted">
          {listing.city && (
            <span className="inline-flex min-w-0 items-center gap-0.5">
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
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
                <circle cx="12" cy="10" r="2.6" />
              </svg>
              <span className="truncate">{listing.city}</span>
            </span>
          )}
          {listing.city && publishedLabel && (
            <span aria-hidden="true" className="shrink-0 text-line">
              ·
            </span>
          )}
          {publishedLabel && (
            <span
              className="shrink-0"
              title={listing.createdAt ? formatDateUk(listing.createdAt) : ''}
            >
              {publishedLabel}
            </span>
          )}
        </p>

        {/* Seller — the green dot means they are on the site right now */}
        <div className="mt-auto pt-2">
          <div className="flex items-center gap-1.5 border-t border-line/70 pt-1.5">
            <span
              aria-hidden="true"
              className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-dark font-sans text-[9px] font-extrabold text-gold"
            >
              {initialsOf(sellerName).slice(0, 1)}
            </span>

            {sellerHref ? (
              <Link
                to={sellerHref}
                className="min-w-0 flex-1 truncate font-sans text-[10.5px] font-semibold text-text-muted transition-colors duration-200 hover:text-primary"
                title={sellerName}
              >
                {sellerName}
              </Link>
            ) : (
              <span
                className="min-w-0 flex-1 truncate font-sans text-[10.5px] font-semibold text-text-muted"
                title={sellerName}
              >
                {sellerName}
              </span>
            )}

            <span
              className="relative flex h-1.5 w-1.5 shrink-0 items-center justify-center"
              title={hasPresence ? lastSeenLabel(presenceSource) : undefined}
            >
              {online && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-buy opacity-60" />
              )}
              <span
                className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                  online ? 'bg-buy' : 'bg-line'
                }`}
              />
              <span className="sr-only">
                {online
                  ? 'Продавець на сайті'
                  : hasPresence
                    ? lastSeenLabel(presenceSource)
                    : `Продавець: ${sellerName}`}
              </span>
            </span>
          </div>
        </div>
      </div>
    </article>
  )
}
