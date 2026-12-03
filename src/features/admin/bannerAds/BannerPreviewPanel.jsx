// ── КРОК 05 · ONE FILE, THREE SCREENS ─────────────────────────────────────
//
// The owner uploads ONE picture (step 04) and, right under it, sees what that
// picture really looks like on a computer, a tablet and a phone — before paying
// for a strip nobody has checked. Nothing here is a mock-up:
//
//   the frame      `BannerFitPreview` (admin/bannerSlots/BannerFitPreview.jsx) —
//                  the same component «Місця розміщення» shows, drawing the
//                  place's own proportion and three caps from `bannerFit()`
//                  (src/lib/bannerFit.js), the ONE engine the storefront mounts
//                  its strips with (AdSlotMount / AdSlot / BannerSlot);
//   the numbers    `fitRows()` — the same engine's answer for the owner's file:
//                  what it really covers inside that strip and how wide the empty
//                  bands are, because a 2:1 creative in a 6:1 place is shown
//                  whole with air at the sides, and the owner should read the
//                  pixel number rather than guess;
//   the emptiness  no file → the frame says so and invents nothing.
//
// WHY IT SITS UNDER THE FILE AND NOT ABOVE IT. Step 03 answers «how big is this
// place?» — that is a fact of the place and is known the moment the place is
// chosen. This band answers «how will MY file look there?» — it cannot answer
// anything until a file exists, so it comes after the field that provides one.
//
// ONE PICTURE FOR EVERY SCREEN, ALWAYS. There is no second mobile frame and no
// second upload: the three switches change only the DEVICE the same file is
// drawn in, and the widths printed beside each frame are the caps the place
// stores (computer / tablet / phone). That is the whole adaptation rule, and it
// is the browser that applies it on the real site.
//
// NOTHING IS WRITTEN HERE. This band only reads the place's size and the draft's
// file; the save, the publish and the clock belong to the form's footer.

import {
  DEVICE_LABELS,
  sizeLabel,
} from '../../../lib/bannerSize.js'
import { bannerFit, fitRows } from '../../../lib/bannerFit.js'
import {
  CHIP_QUIET,
  EYEBROW,
  HEAD_HINT,
  HEAD_TITLE,
  NOTE_TEXT,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
} from './bannerAdsUi.js'
import { devicesOfSlot, sizeGuardOf } from './bannerFormDraft.js'
import BannerFitPreview, { deviceAvailability } from '../bannerSlots/BannerFitPreview.jsx'

/** «100%» — how much of the strip's width the advert fills. */
const shareLabel = (share) => `${Math.max(1, Math.round((Number(share) || 0) * 100))}%`

/**
 * One device's own line: what the strip is, and what the file covers in it.
 *
 * `row` is a row of `fitRows()` (src/lib/bannerFit.js) — the engine's own answer
 * for this screen, not an arithmetic done here. It carries the place's box, the
 * pixels the picture really occupies inside it, and the empty bands on either
 * side: the three numbers behind «не обрізати, не розтягувати».
 */
function DeviceFitRow({ row, available = true }) {
  const { device, box, picture, bandWidth, share, pictureKnown } = row
  return (
    <li className="rounded-md border border-line-dark bg-graphite/40 px-1.5 py-1">
      <span className="block text-[9px] font-extrabold uppercase tracking-[0.12em] text-pewter">
        {DEVICE_LABELS[device]}
      </span>
      <span className="mt-0.5 block text-[10.5px] font-semibold tabular-nums text-white">
        {available ? (picture ? `${sizeLabel(picture)} у смузі` : '—') : 'не показується'}
      </span>
      <span className="mt-0.5 block text-[9.5px] leading-snug text-pewter">
        {!available
          ? 'місце вимкнене для цього екрана в налаштуваннях місця'
          : picture && box
            ? !pictureKnown
              ? `смуга ${sizeLabel(box)} · розмір файлу не визначено`
              : bandWidth > 0
                ? `смуга ${sizeLabel(box)} · ${shareLabel(share)} ширини, поля по ${bandWidth} px`
                : `смуга ${sizeLabel(box)} · без полів`
            : 'розмір місця не задано'}
      </span>
    </li>
  )
}

/**
 * `image` is the file the draft holds right now — `{ url, width, height,
 * filename }` — not a banner read from the database. The panel must show what
 * the owner is about to publish, including a file that is not saved yet.
 *
 * ONE CALL FOR EVERYTHING. The frame, the three boxes and the picture's own
 * pixels come from `bannerFit()` (src/lib/bannerFit.js) — the same engine a
 * public page mounts its strip with. So «перегляд» is not a second opinion about
 * the geometry, it is the site's own answer drawn in the panel.
 */
export default function BannerPreviewPanel({ slot = null, image = null, title = '' }) {
  const guard = sizeGuardOf(slot)
  const url = String(image?.url || '')
  const width = Math.round(Number(image?.width) || 0)
  const height = Math.round(Number(image?.height) || 0)
  const filename = String(image?.filename || '')
  const known = Boolean(width && height)

  const devices = slot ? devicesOfSlot(slot) : { desktop: true, mobile: true }
  // Tablet rides with the computer — the same rule the frame itself applies.
  const available = deviceAvailability(devices)

  // The engine's answer for the owner's own file in this place: the three boxes,
  // the drawn pixels and the empty bands, per screen.
  const fit = slot
    ? bannerFit({ slot, image: known ? { width, height } : null })
    : null
  const rows = fit ? fitRows(fit) : []

  // No place yet: there is no strip to preview into, and drawing a frame of an
  // invented size is exactly the mock-up this panel must never be.
  if (!slot || guard.state === 'none') {
    return (
      <section className={PANEL}>
        <header className={PANEL_HEAD}>
          <div className="min-w-0">
            <p className={EYEBROW}>Крок 05 · Перегляд</p>
            <h3 className={HEAD_TITLE}>Один файл — три екрани</h3>
            <p className={HEAD_HINT}>
              Перегляд з’явиться, щойно буде обране рекламне місце: рамка малюється з його
              розмірів, а не з вигаданих.
            </p>
          </div>
        </header>
      </section>
    )
  }

  return (
    <section className={PANEL}>
      <header className={PANEL_HEAD}>
        <div className="min-w-0">
          <p className={EYEBROW}>Крок 05 · Перегляд</p>
          <h3 className={HEAD_TITLE}>Один файл — три екрани</h3>
          <p className={HEAD_HINT}>
            Той самий файл на комп’ютері, планшеті й телефоні. Окремого мобільного макета не
            потрібно — сайт зменшує цей.
          </p>
        </div>
        {filename ? (
          <p className="min-w-0 max-w-[45%] shrink-0 text-right">
            <span className={CHIP_QUIET} title={filename}>
              {filename}
            </span>
          </p>
        ) : null}
      </header>

      <div className={PANEL_BODY}>
        {url ? (
          <p className="mb-1.5 flex flex-wrap items-baseline gap-x-2 text-[10px] text-pewter">
            <span className="font-bold text-champagne">Ваш файл:</span>
            <span className="tabular-nums text-white">
              {known ? `${width} × ${height} px` : 'розмір не визначено'}
            </span>
            {known ? (
              <span>
                пропорція {(width / height).toFixed(2)} : 1 · місце{' '}
                {sizeLabel(guard.size)}
              </span>
            ) : null}
          </p>
        ) : (
          <p className={`${NOTE_TEXT} mt-0`}>
            Файл ще не обрано — завантажте його в кроці 04, і перегляд оновиться сам. Поки файлу
            немає, на сайті в цьому місці нічого не показується.
          </p>
        )}

        {/* The frame itself: three switches, exact pixels, `object-contain`.
            `showImageState={false}` — this is the file the owner just chose, not
            a banner the site draws now, so «вимкнений або строк минув» would be
            about a different thing. The engine is handed the file's own pixels
            so a small picture is not blown up in the preview either. */}
        <div className="mt-1.5">
          <BannerFitPreview
            size={guard.size}
            imageUrl={url}
            imageTitle={title || 'Макет банера'}
            imageWidth={width}
            imageHeight={height}
            devices={devices}
            showImageState={false}
          />
        </div>

        {/* What the file covers inside each strip — the honest pixel numbers
            behind «не обрізати, не розтягувати», straight from `fitRows()`. */}
        {url && known && rows.length ? (
          <ul className="mt-1.5 grid gap-1 sm:grid-cols-3">
            {rows.map((row) => (
              <DeviceFitRow
                key={row.device}
                row={row}
                available={Boolean(available[row.device])}
              />
            ))}
          </ul>
        ) : null}

        {guard.state === 'unset' ? <p className={NOTE_TEXT}>{guard.message}</p> : null}

        {url ? (
          <p className={NOTE_TEXT}>
            Перегляд показує файл, який ви обрали зараз. На сайті він з’явиться в цьому місці після
            публікації — і зникне сам, коли строк показу мине.
          </p>
        ) : null}
      </div>
    </section>
  )
}
