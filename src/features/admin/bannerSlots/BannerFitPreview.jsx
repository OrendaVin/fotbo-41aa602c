// ── ONE PICTURE, THREE SCREENS — what the advertiser's file will really do ──
//
// A place is sold by its numbers: «макет 1200 × 600, на комп’ютері 1240 px
// завширшки, на планшеті 768, на телефоні 360». This frame shows exactly that,
// and since part 7.3 it reads those numbers from the ONE fit engine the
// storefront itself draws with — src/lib/bannerFit.js:
//
//   placeFit(size)      the three boxes, the three caps and the frame's own
//                       proportion, computed by the same call that mounts a
//                       strip on a public page (AdSlotMount / AdSlot / BannerSlot);
//   pictureFit(size,file) what the uploaded file really covers inside each of
//                       them — the drawn pixels and the empty bands, so
//                       «не обрізати, не розтягувати» is a number, not a promise;
//   AD_IMAGE_CLASS      the picture's own class — `object-contain`, `max-w-full`
//                       and never a fixed width, shared with every public strip.
//
// There is no arithmetic of this component's own left. That is the whole point:
// a preview that computes its own box is a preview that can quietly disagree with
// the page the advertiser paid for.
//
// WHAT IT DELIBERATELY DOES NOT DO
//
//   It never crops. The picture is drawn with `object-contain` inside a frame
//   whose proportion is the place's own, so a 3:1 creative in a 6:1 place keeps
//   its logo and shows air instead — the rule the site itself follows.
//
//   It never stretches. The height always follows the frame's proportion, so no
//   branch here can put an oval on a round logo.
//
//   It never invents a picture. Without a published banner the frame says so and
//   stays empty — an «example», a stock photo or a grey block would be a
//   mock-up, and a mock-up is exactly what an owner cannot check.
//
//   It never disagrees with the table. The three boxes are `placeFit().boxes`,
//   which is the same call the «Розмір Desktop / Розмір Mobile» columns read.
//
// ONE SCALE FOR ALL THREE FRAMES. Each frame is as wide as its device's cap is
// compared with the site's 1240px column, so the owner sees how much smaller the
// same banner becomes on a phone — and the drawing is the only thing scaled: the
// pixel numbers printed beside each frame are exact.
//
// READING THE BANNER. `useSlotBanner()` reads `adBanners` through one short
// module cache (20 s) shared by every sheet in the panel, and returns the picture
// standing in this place now — preferring the one visitors actually see, falling
// back to the place's most recent banner so a switched-off campaign can still be
// checked. The cache expires, so a banner created on another tab of the section
// appears in the preview without a page reload.

import { useEffect, useMemo, useState } from 'react'
import { list } from '../../../services/api.js'
import {
  AD_BANNERS_COLLECTION,
  liveBannersForSlot,
  normalizeAdBanner,
} from '../../../lib/adBanners.js'
import {
  DEVICE_KEYS,
  DEVICE_LABELS,
  DEVICE_REFERENCE_WIDTH,
  fitModeHint,
  fitModeLabel,
  sizeLabel,
} from '../../../lib/bannerSize.js'
import {
  AD_IMAGE_CLASS,
  bannerFit,
} from '../../../lib/bannerFit.js'

/**
 * How wide one screen's frame is drawn inside the panel, relative to the site's
 * own 1240px column.
 *
 * It is the SAME proportion the place itself will use: the cap of that screen
 * over the widest the column ever gets. So a place whose phone cap is 360px is
 * drawn at 29% of its computer frame — the owner sees the real relationship
 * between the three screens, and the pixels printed beside each frame stay exact
 * because only the drawing is scaled. Without a cap (a place whose size was never
 * resolved) the device's own reference width stands.
 */
function frameShareOf(caps, device) {
  const desktop = Number(caps?.desktop) || DEVICE_REFERENCE_WIDTH.desktop
  const cap = Number(caps?.[device]) || DEVICE_REFERENCE_WIDTH[device]
  const share = cap / Math.max(desktop, cap, DEVICE_REFERENCE_WIDTH.desktop)
  return Math.min(1, Math.max(0.08, share))
}

const TAB =
  'inline-flex items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition'
const TAB_ON = 'border-gold/60 bg-gold/15 text-gold'
const TAB_OFF = 'border-line-dark bg-dark text-pewter hover:border-gold/40 hover:text-champagne'

/** Which screens this place is switched on for. Tablet rides with the computer. */
export function deviceAvailability(devices = {}) {
  const desktop = devices?.desktop !== false
  const mobile = devices?.mobile !== false
  return { desktop, tablet: desktop, mobile }
}

/** «на комп’ютері» / «на планшеті» / «на телефоні» — the title of a switch. */
const DEVICE_TITLE = {
  desktop: 'на комп’ютері',
  tablet: 'на планшеті',
  mobile: 'на телефоні',
}

// ── The banner standing in a place ─────────────────────────────────────────

let bannerCache = null
let bannerCacheAt = 0
let bannerPending = null

/** How long the panel trusts the banners it has already read. */
const BANNER_CACHE_MS = 20 * 1000

function cacheIsFresh() {
  return Boolean(bannerCache) && Date.now() - bannerCacheAt < BANNER_CACHE_MS
}

function loadBanners() {
  if (cacheIsFresh()) return Promise.resolve(bannerCache)
  if (!bannerPending) {
    bannerPending = list(AD_BANNERS_COLLECTION)
      .then((rows) => {
        bannerCache = Array.isArray(rows) ? rows : []
        bannerCacheAt = Date.now()
        return bannerCache
      })
      .catch(() => {
        // A failed read is not cached: the next place opened tries again, and
        // until then the frame simply says there is nothing to show.
        bannerPending = null
        return []
      })
      .finally(() => {
        bannerPending = null
      })
  }
  return bannerPending
}

/** Puts the shared read back to «not asked yet» — used by the check scripts. */
export function resetSlotBannerCache() {
  bannerCache = null
  bannerCacheAt = 0
  bannerPending = null
}

/**
 * The banner of one place: `{ imageUrl, title, live, loading }`.
 *
 * `live` is the honest bit — a campaign that is switched off or whose paid term
 * is over still has a picture to look at, but the frame has to say that a
 * visitor does not see it right now.
 */
export function useSlotBanner(slotKey) {
  const [rows, setRows] = useState(() => bannerCache || [])
  const [loading, setLoading] = useState(() => !bannerCache)

  useEffect(() => {
    let alive = true
    // Nothing is being edited yet: no place, no read. The panel mounts both
    // sheets closed, so this guard is what keeps the table from fetching
    // advertising before the owner asked to look at it.
    if (!String(slotKey || '').trim()) {
      setLoading(false)
      return () => {
        alive = false
      }
    }
    if (cacheIsFresh()) {
      setRows(bannerCache)
      setLoading(false)
      return () => {
        alive = false
      }
    }
    // Older rows (if any) stay on screen while the refresh runs, so the frame
    // never blinks empty for a read it has already done once this session.
    setLoading(!bannerCache)
    loadBanners().then((value) => {
      if (!alive) return
      setRows(value)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [slotKey])

  return useMemo(() => {
    const wanted = String(slotKey || '').trim()
    const empty = { imageUrl: '', title: '', live: false, loading }
    if (!wanted) return empty

    const all = rows
      .map(normalizeAdBanner)
      .filter((banner) => banner.slotKey === wanted && banner.imageUrl)
      .sort((a, b) => a.sortOrder - b.sortOrder || String(a.id).localeCompare(String(b.id)))
    if (!all.length) return empty

    const liveOne = liveBannersForSlot(rows, wanted, Date.now(), 1)[0]
    const chosen = liveOne && liveOne.imageUrl ? liveOne : all[0]
    return {
      imageUrl: chosen.imageUrl,
      title: chosen.title,
      live: Boolean(liveOne && liveOne.imageUrl),
      loading: false,
    }
  }, [rows, slotKey, loading])
}

// ── The frame ──────────────────────────────────────────────────────────────

/** Why a frame is empty — in the frame, not in a legend somewhere below. */
function EmptyFrame({ device, available, loading }) {
  if (!available) {
    return (
      <>
        <span className="text-[10.5px] font-bold text-champagne">На цьому екрані місце не показується</span>
        <span className="mt-0.5 text-[10px] leading-snug text-pewter">
          {device === 'mobile'
            ? 'перемикач Mobile вимкнено в налаштуваннях місця'
            : 'перемикач Desktop вимкнено в налаштуваннях місця'}
        </span>
      </>
    )
  }
  if (loading) {
    return <span className="text-[10.5px] font-semibold text-pewter">Читаємо банери місця…</span>
  }
  return (
    <>
      <span className="text-[10.5px] font-bold text-pewter">Банер ще не завантажено</span>
      <span className="mt-0.5 text-[10px] leading-snug text-pewter/80">
        порожня смуга на сайті не займає місця
      </span>
    </>
  )
}

/**
 * The live preview of one place's size — drawn by the same engine as the site.
 *
 * Props are the whole contract — nothing here reads the database, so the same
 * component renders in the editor (from the form) and in the check script (from
 * a stored row) with identical output.
 *
 *   size          the resolved size model (src/lib/bannerSize.js → resolveSlotSize)
 *   imageUrl      the banner standing in the place — '' means an honest empty frame
 *   imageWidth    the uploaded file's own pixels, when they are known; they are
 *   imageHeight   what stops a 200px file being blown up into a 1240px strip
 *   devices       { desktop, mobile } switches of the place
 */
export default function BannerFitPreview({
  size,
  imageUrl = '',
  imageTitle = '',
  imageWidth = 0,
  imageHeight = 0,
  imageLive = false,
  imageLoading = false,
  devices = {},
  defaultDevice = 'desktop',
  // Is the picture on screen a banner that is ALREADY in the place (the place
  // editor) or a file the owner just chose and has not published yet (the
  // banner form)? Only the first one may be told «показується зараз» or «строк
  // минув» — about a file that was never published both sentences would be a
  // false alarm, so the form switches that line off with `showImageState={false}`.
  showImageState = true,
  className = '',
}) {
  const available = deviceAvailability(devices)
  const [device, setDevice] = useState(
    DEVICE_KEYS.includes(defaultDevice) ? defaultDevice : 'desktop'
  )

  // THE ONE CALL. The three boxes, the three caps, the frame's proportion and
  // the picture's own ceiling all come from src/lib/bannerFit.js — the module a
  // public page mounts its strip with. Nothing is recomputed here, so what the
  // owner approves below is what a visitor is given above the fold.
  const fit = useMemo(
    () =>
      bannerFit({
        slot: size,
        image: Number(imageWidth) && Number(imageHeight)
          ? { width: Number(imageWidth), height: Number(imageHeight) }
          : null,
      }),
    [size, imageWidth, imageHeight]
  )

  const boxes = fit.boxes || {}
  const box = boxes[device]
  const shown = available[device]
  // The frame's proportion IS the place's: `aspect-ratio` and never a height, so
  // the drawing cannot be squeezed on one screen and stretched on another.
  const frameStyle = fit.known ? fit.styles.box : { aspectRatio: '8 / 1' }
  const share = frameShareOf(fit.caps, device)
  const ceiling = Number(size?.maxHeight) || 0

  // The picture's natural-pixel ceiling, expressed in the preview's own scale.
  //
  // On the site the file is capped at its own pixels inside a `caps.desktop`-wide
  // frame; the panel draws that frame smaller, so an absolute `max-width: 200px`
  // would stop making sense the moment the panel narrows. A PERCENTAGE of the
  // frame is the same rule in a scale-free form: a 200px file in a 1240px place
  // is 16% of the frame here and 200px there — one number, two drawings.
  const capWidth = Number(fit.caps?.[device]) || 0
  const naturalWidth = Number(fit.picture?.natural?.width) || 0
  const pictureMaxWidth =
    naturalWidth > 0 && capWidth > 0
      ? `${Math.round(Math.min(100, (naturalWidth / capWidth) * 100))}%`
      : '100%'
  const pictureStyle = {
    maxWidth: pictureMaxWidth,
    backgroundColor: fit.styles.image?.backgroundColor,
  }

  return (
    <section className={`rounded-xl border border-line-dark bg-dark/60 px-2.5 py-2 ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <h4 className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-champagne">
          Попередній перегляд
        </h4>
        <p className="text-[10px] text-pewter">
          макет <span className="font-semibold tabular-nums text-white">{sizeLabel(size)}</span>
        </p>
      </div>

      {/* ── Desktop / Tablet / Mobile: one frame at a time ──────────────── */}
      <div className="mt-1.5 flex flex-wrap items-center gap-1" role="group" aria-label="Пристрій перегляду">
        {DEVICE_KEYS.map((key) => {
          const on = key === device
          return (
            <button
              key={key}
              type="button"
              onClick={() => setDevice(key)}
              aria-pressed={on}
              title={
                available[key]
                  ? `Показати, як банер виглядає ${DEVICE_TITLE[key]}`
                  : 'Місце вимкнене для цього екрана'
              }
              className={`${TAB} ${on ? TAB_ON : TAB_OFF}`}
            >
              {DEVICE_LABELS[key]}
              <span className={`tabular-nums ${on ? 'text-gold' : 'text-pewter/80'}`}>
                {available[key] && boxes[key] ? `${boxes[key].width}px` : '—'}
              </span>
            </button>
          )
        })}
      </div>

      {/* ── The frame itself, at this screen's own share of the column ──── */}
      <div className="mt-2" style={{ maxWidth: `${Math.round(share * 100)}%` }}>
        <div
          className="relative overflow-hidden rounded-lg border border-line-dark bg-graphite"
          // An empty frame keeps its proportion but gets a readable floor: the
          // shape matters when a picture is being judged, the sentence matters
          // more when there is none.
          style={shown && imageUrl ? frameStyle : { ...frameStyle, minHeight: 56 }}
        >
          {shown && imageUrl ? (
            // The engine's own picture class: `object-contain`, `max-w-full` and
            // no fixed width — the whole creative is visible, never cropped and
            // never stretched, whatever shape it has. Its inline `max-width` is
            // the file's own pixels, so a small file is not blown up.
            <img
              src={imageUrl}
              alt={imageTitle || 'Банер у цьому місці'}
              width={fit.intrinsic.width || size?.width || 1200}
              height={fit.intrinsic.height || size?.height || 200}
              loading="lazy"
              decoding="async"
              style={pictureStyle}
              className={AD_IMAGE_CLASS}
            />
          ) : (
            <div className="grid h-full place-items-center px-2 text-center">
              <div className="flex flex-col items-center py-1">
                <EmptyFrame device={device} available={shown} loading={imageLoading} />
              </div>
            </div>
          )}
        </div>

        <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-[10px] text-pewter">
          <span className="font-semibold tabular-nums text-white">
            {shown && box ? sizeLabel(box) : '—'}
          </span>
          <span>
            {device === 'desktop'
              ? `колонка сайту ${DEVICE_REFERENCE_WIDTH.desktop} px`
              : device === 'tablet'
                ? `ширина планшета ${DEVICE_REFERENCE_WIDTH.tablet} px`
                : `ширина телефона ${DEVICE_REFERENCE_WIDTH.mobile} px`}
          </span>
        </p>

        {imageUrl && showImageState ? (
          <p
            className={`mt-0.5 text-[10px] font-semibold leading-snug ${
              imageLive ? 'text-gold' : 'text-warn'
            }`}
          >
            {imageLive
              ? 'Цей банер показується в місці зараз.'
              : 'Банер у місці вимкнений або його строк минув — на сайті його не видно.'}
          </p>
        ) : null}
      </div>

      {/* ── All three boxes at once, so nothing hides behind the switch ──── */}
      <ul className="mt-1.5 grid grid-cols-3 gap-1">
        {DEVICE_KEYS.map((key) => (
          <li
            key={key}
            className={`rounded-md border px-1.5 py-1 ${
              key === device ? 'border-gold/40 bg-gold/[0.07]' : 'border-line-dark bg-graphite/40'
            }`}
          >
            <span className="block text-[9px] font-extrabold uppercase tracking-[0.12em] text-pewter">
              {DEVICE_LABELS[key]}
            </span>
            <span className="mt-0.5 block text-[10.5px] font-semibold tabular-nums text-white">
              {available[key] && boxes[key] ? sizeLabel(boxes[key]) : 'не показується'}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-1.5 text-[10px] leading-snug text-pewter">
        {fitModeLabel(size?.fitMode)} — {fitModeHint(size?.fitMode)}
        {ceiling > 0 && size?.fitMode !== 'fill-width'
          ? ` Висота обмежена ${ceiling} px, тому на широкому місці банер стане вужчим — зате його видно цілком.`
          : ''}{' '}
        Одне завантажене зображення масштабується саме: друге фото для телефона не потрібне.
      </p>

      <p className="mt-0.5 text-[10px] leading-snug text-pewter/80">
        Рамку, пропорцію й три межі рахує той самий модуль, що малює смугу на сторінці сайту —
        перегляд не може показати інше, ніж побачить відвідувач.
      </p>
    </section>
  )
}
