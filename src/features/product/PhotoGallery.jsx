// The photo block of a listing page: one large stage plus a strip of
// thumbnails underneath.
//
// A listing may carry up to eight photos (the seller form enforces the limit),
// so the strip wraps into two rows instead of scrolling sideways — every photo
// stays visible at once and the buyer can jump to any of them with one click.
// The stage itself is a button: clicking the photo opens the full-screen
// viewer, which is the only way to look at a detail on a phone.
//
// The badges that sit on top of the photo (Хіт, ТОП, «Продано», «Відео») are
// passed in as children by the page, so this component stays purely about the
// photos and never has to know about promotions or stock.

function PlayIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <polygon points="6,4 20,12 6,20" />
    </svg>
  )
}

function ExpandIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 3h6v6" />
      <path d="M9 21H3v-6" />
      <path d="M21 3l-7 7" />
      <path d="M3 21l7-7" />
    </svg>
  )
}

function ArrowIcon({ direction = 'right' }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {direction === 'right' ? <polyline points="9 6 15 12 9 18" /> : <polyline points="15 6 9 12 15 18" />}
    </svg>
  )
}

export default function PhotoGallery({
  media,
  index = 0,
  onIndexChange,
  onOpen,
  title = '',
  children,
}) {
  const items = Array.isArray(media) ? media : []
  const total = items.length
  const safeIndex = Math.min(Math.max(index, 0), Math.max(total - 1, 0))
  const current = items[safeIndex]
  const isVideo = current?.type === 'video'
  const placeholder = current?.avgColor || '#E4E6E3'

  const go = (next) => {
    if (total < 2) return
    onIndexChange?.((next + total) % total)
  }

  if (!current) {
    return (
      <div
        className="mx-auto aspect-[3/4] w-full rounded-2xl border border-line bg-surface"
        aria-hidden="true"
      />
    )
  }

  return (
    // The stage fills the column it is given, so the photo is shown at the size
    // the page was designed around — the 3:4 shape of a listing photo, never
    // cropped to fit.
    <div className="mx-auto w-full space-y-3">
      {/* Stage — the photo itself, the arrows and the badges the page passes in */}
      <div className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-surface shadow-lg shadow-primary/5">
        {isVideo ? (
          <video
            key={current.url}
            src={current.url}
            controls
            playsInline
            preload="metadata"
            className="h-full w-full object-contain"
            style={{ backgroundColor: placeholder }}
          />
        ) : (
          <button
            type="button"
            onClick={() => onOpen?.(safeIndex)}
            aria-label="Відкрити фото на весь екран"
            className="relative block h-full w-full cursor-zoom-in"
          >
            <img
              key={current.url}
              src={current.url}
              alt={current.alt || title}
              width={current.width || 800}
              height={current.height || 1200}
              style={{ backgroundColor: placeholder }}
              className="h-full w-full object-contain"
            />
            <span className="pointer-events-none absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-dark/55 text-white opacity-100 backdrop-blur-sm transition-opacity duration-200 sm:opacity-0 sm:group-hover:opacity-100">
              <ExpandIcon />
            </span>
          </button>
        )}

        {/* Badges drawn by the page (Хіт, ТОП, наявність, «Відео») */}
        {children}

        {/* Arrows — always visible on touch, on hover from the tablet up */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(safeIndex - 1)}
              aria-label="Попереднє фото"
              className="absolute left-2 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/25 bg-dark/45 text-white backdrop-blur-sm transition-all duration-200 hover:bg-dark/70 active:scale-95 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <ArrowIcon direction="left" />
            </button>
            <button
              type="button"
              onClick={() => go(safeIndex + 1)}
              aria-label="Наступне фото"
              className="absolute right-2 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/25 bg-dark/45 text-white backdrop-blur-sm transition-all duration-200 hover:bg-dark/70 active:scale-95 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <ArrowIcon direction="right" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnails — the counter sits on the same line as the label, so the
          strip below stays a clean grid of squares */}
      {total > 1 && (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted">
              Фото
            </p>
            <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted tabular-nums">
              {safeIndex + 1} з {total}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {items.map((item, i) => {
              const active = i === safeIndex
              return (
                <button
                  key={`${item.url}-${i}`}
                  type="button"
                  onClick={() => onIndexChange?.(i)}
                  aria-label={`Фото ${i + 1} з ${total}`}
                  aria-current={active ? 'true' : undefined}
                  className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-all duration-200 sm:h-24 sm:w-24 ${
                    active
                      ? 'border-primary shadow-md shadow-primary/30'
                      : 'border-line opacity-70 hover:opacity-100'
                  }`}
                >
                  {item.type === 'video' ? (
                    <>
                      <video
                        src={item.url}
                        className="h-full w-full object-cover"
                        muted
                        preload="metadata"
                      />
                      <span className="absolute inset-0 grid place-items-center bg-dark/35 text-white">
                        <PlayIcon size={14} />
                      </span>
                    </>
                  ) : (
                    <img
                      src={item.url}
                      alt=""
                      loading="lazy"
                      style={{ backgroundColor: item.avgColor || '#E4E6E3' }}
                      className="h-full w-full object-cover"
                    />
                  )}
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
