import { useEffect } from 'react'

// Full-screen photo viewer for a listing.
//
// On a phone the gallery stage is only a few hundred pixels wide, which is not
// enough to read a label on a box or a serial number on a device — so tapping
// the photo opens it edge to edge on a dark backdrop.
//
// Everything a viewer needs is here: the counter «3 з 8», arrows, a thumbnail
// strip to jump anywhere, Escape to close, ← → to walk through the photos, and
// a locked page behind it so the listing does not scroll away underneath.

function ArrowIcon({ direction = 'right' }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {direction === 'right' ? (
        <polyline points="9 6 15 12 9 18" />
      ) : (
        <polyline points="15 6 9 12 15 18" />
      )}
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </svg>
  )
}

export default function PhotoViewer({
  media,
  index = 0,
  onIndexChange,
  onClose,
  title = '',
}) {
  const items = Array.isArray(media) ? media : []
  const total = items.length
  const safeIndex = Math.min(Math.max(index, 0), Math.max(total - 1, 0))
  const current = items[safeIndex]

  const go = (next) => {
    if (total < 2) return
    onIndexChange?.((next + total) % total)
  }

  // Keyboard: Escape closes, the arrows walk through the photos.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        onClose?.()
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        go(safeIndex + 1)
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        go(safeIndex - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // The page behind must not scroll while the viewer is open.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  if (!current) return null

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col bg-dark/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Перегляд фото"
    >
      {/* Top bar — what is open, where in the set, and the way out */}
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
            Фото об’явлення
          </p>
          {title ? (
            <p className="truncate font-sans text-sm font-semibold text-white/85">{title}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 font-sans text-xs font-bold tabular-nums text-white">
            {safeIndex + 1} / {total}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 active:scale-95"
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      {/* Stage — the photo fills the screen, the backdrop around it closes */}
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-3 sm:px-16"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose?.()
        }}
      >
        {current.type === 'video' ? (
          <video
            key={current.url}
            src={current.url}
            controls
            autoPlay
            playsInline
            className="max-h-full max-w-full rounded-xl bg-black object-contain"
          />
        ) : (
          <img
            key={current.url}
            src={current.url}
            alt={current.alt || title}
            width={current.width || 1200}
            height={current.height || 1600}
            style={{ backgroundColor: current.avgColor || '#0B0E12' }}
            className="max-h-full max-w-full rounded-xl object-contain shadow-lift shadow-black/60"
          />
        )}

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(safeIndex - 1)}
              aria-label="Попереднє фото"
              className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/25 active:scale-95 sm:left-4 sm:h-12 sm:w-12"
            >
              <ArrowIcon direction="left" />
            </button>
            <button
              type="button"
              onClick={() => go(safeIndex + 1)}
              aria-label="Наступне фото"
              className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/25 active:scale-95 sm:right-4 sm:h-12 sm:w-12"
            >
              <ArrowIcon direction="right" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnail strip — jump straight to any photo of the set */}
      {total > 1 && (
        <div className="shrink-0 overflow-x-auto px-4 py-3 sm:px-6">
          <div className="flex w-max gap-2 sm:mx-auto">
            {items.map((item, i) => {
              const active = i === safeIndex
              return (
                <button
                  key={`${item.url}-${i}`}
                  type="button"
                  onClick={() => onIndexChange?.(i)}
                  aria-label={`Фото ${i + 1} з ${total}`}
                  aria-current={active ? 'true' : undefined}
                  className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition-all duration-200 sm:h-16 sm:w-16 ${
                    active
                      ? 'border-white opacity-100'
                      : 'border-white/20 opacity-55 hover:opacity-90'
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
                      <span className="absolute inset-0 grid place-items-center bg-black/40 text-white">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <polygon points="6,4 20,12 6,20" />
                        </svg>
                      </span>
                    </>
                  ) : (
                    <img
                      src={item.url}
                      alt=""
                      loading="lazy"
                      style={{ backgroundColor: item.avgColor || '#0B0E12' }}
                      className="h-full w-full object-cover"
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
