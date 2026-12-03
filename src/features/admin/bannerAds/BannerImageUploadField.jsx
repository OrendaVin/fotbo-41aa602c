// ── ONE PICTURE FOR EVERY SCREEN ───────────────────────────────────────────
//
// The advertiser uploads ONE file. There is no second «mobile» upload and no
// second banner row per device: the site scales the same image down to the
// phone's width with CSS (`src/lib/bannerSize.js` decides the numbers, the page
// draws them). This field is the only door the file comes in through.
//
// WHAT IT CHECKS, AND WHEN — always with the shared rules module, so the panel
// and the server can never disagree about what «a banner» is
// (src/lib/bannerImageRules.js):
//
//   before the upload   the format and the weight of the file against the form's
//                       own settings row (db.json → bannerFormSettings), with the
//                       very rule the server enforces — so an oversized PNG is
//                       refused in the panel, not after a 20-second upload;
//   while it uploads    one honest line, and the field is locked: a second click
//                       cannot produce two files;
//   after the upload    the picture's own pixels and type, measured by the server
//                       from the BYTES (a renamed text file never gets in), its
//                       name and its weight;
//   always              a warning when its proportion is far from the place's,
//                       because a very different shape is NOT cropped by the
//                       site — it is shown whole with air at the sides, and the
//                       owner should know that before paying for the place.
//
// The place owns the proportion, so the place's own ratio is printed as a gold
// badge and spelled out under the field («Рекомендований макет для цього
// місця — 1200 × 200 px»): the advertiser designs against a number, not a guess.
//
// IT NEVER INVENTS A PICTURE and never leaves a broken frame: no file is an
// empty drop zone that says «Файл не обрано», and the site itself draws nothing
// until a banner is really published.

import { useId, useRef, useState } from 'react'
import { uploadBannerImage } from '../../../services/bannerFormApi.js'
import {
  bannerImageRules,
  imageDisplayName,
  imageFormatLabel,
  imageRatioFit,
  imageWidthWarning,
  mimeOfImageName,
  slotRatioHint,
  validateBannerImagePick,
} from '../../../lib/bannerImageRules.js'
import { sizeLabel } from '../../../lib/bannerSize.js'
import { AdminIcon, ICONS } from '../adminNav.js'
import { BTN_GHOST, CHIP_GOLD, ERROR_TEXT, HINT, LABEL, NOTE_TEXT, WARN_TEXT } from './bannerAdsUi.js'
import { boxesOfSlot, sizeOfSlot } from './bannerFormDraft.js'

/** «248 КБ» — the file's weight, in the unit an owner reads. */
function weightLabel(bytes) {
  const size = Number(bytes) || 0
  if (!size) return ''
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} КБ`
  return `${(size / (1024 * 1024)).toFixed(1)} МБ`
}

/** The picture's address in the air: a dashed gold frame that also accepts a drop. */
const ZONE =
  'rounded-lg border border-dashed p-2 transition-colors duration-150'
const ZONE_EMPTY = `${ZONE} border-gold/45 bg-gold/[0.05] hover:border-gold/70 hover:bg-gold/[0.09]`
const ZONE_FILLED = `${ZONE} border-gold/30 bg-graphite/40`
const ZONE_DRAGGING = `${ZONE} border-gold bg-gold/15`
const ZONE_BAD = `${ZONE} border-danger/60 bg-graphite/40`

export default function BannerImageUploadField({
  value = {},
  onChange,
  settings = null,
  slot = null,
  error = '',
  disabled = false,
}) {
  const inputId = useId()
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [localError, setLocalError] = useState('')
  const [fileSize, setFileSize] = useState(0)

  // The owner's own limits, read once, in the shape the server validates with.
  const rules = bannerImageRules(settings)
  const url = String(value?.url || value?.imageUrl || '')
  const width = Number(value?.width || value?.imageWidth) || 0
  const height = Number(value?.height || value?.imageHeight) || 0
  const filename = String(value?.filename || value?.imageFilename || '')
  const formatLabel = imageFormatLabel(String(value?.mimeType || '') || mimeOfImageName(filename))

  // The place owns the proportion — the field only reads it back out.
  const placeSize = sizeOfSlot(slot)
  const placeBoxes = slot ? boxesOfSlot(slot) : null
  const ratioHint = slotRatioHint(placeSize || {})
  const fit =
    url && placeSize
      ? imageRatioFit({ imageWidth: width, imageHeight: height }, placeSize)
      : { level: 'none', message: '' }

  // Two honest remarks an advertiser can act on before paying.
  const narrowerThanPlace =
    url && width && placeSize?.width && width < Number(placeSize.width)
      ? `Макет ${width} px завширшки, а смуга цього місця на комп’ютері — ${placeSize.width} px. Картинку буде збільшено, і вона може виглядати м’якше за оригінал.`
      : ''
  const tooSmall = url ? imageWidthWarning(width, rules) : ''

  const shown = localError || error
  const locked = disabled || busy

  const pick = () => {
    if (locked) return
    inputRef.current?.click()
  }

  /** One road in, whether the file was dropped or chosen in the picker. */
  const startUpload = async (file) => {
    setLocalError('')
    setConfirming(false)

    const verdict = validateBannerImagePick(file, rules)
    if (!verdict.ok) {
      setLocalError(verdict.error)
      return
    }

    setBusy(true)
    setFileSize(Number(file.size) || 0)
    try {
      // The server reads the picture's own pixels and its real type from the
      // bytes, so the banner stores what the advertiser really sent.
      const uploaded = await uploadBannerImage(file)
      onChange?.({
        url: uploaded.url,
        width: uploaded.width || 0,
        height: uploaded.height || 0,
        filename: imageDisplayName(uploaded.originalName || file.name) || uploaded.filename || '',
        mimeType: uploaded.mimeType || '',
        avgColor: '',
      })
    } catch (uploadError) {
      setFileSize(0)
      setLocalError(String(uploadError?.message || 'Не вдалося завантажити файл.'))
    } finally {
      setBusy(false)
    }
  }

  const handleFile = (event) => {
    const file = event.target.files?.[0]
    // The same input is reused for «Замінити», so its value has to be cleared or
    // choosing the same file twice fires no change event at all.
    event.target.value = ''
    if (file) startUpload(file)
  }

  const remove = () => {
    setLocalError('')
    setFileSize(0)
    setConfirming(false)
    onChange?.({ url: '', width: 0, height: 0, filename: '', mimeType: '', avgColor: '' })
  }

  // ── Dropping a file on the frame ─────────────────────────────────────────
  const handleDragOver = (event) => {
    if (locked) return
    event.preventDefault()
    if (!dragging) setDragging(true)
  }

  const handleDragLeave = (event) => {
    // Moving between the frame's own children fires a dragleave on the parent;
    // only a real exit ends the highlight.
    if (event.currentTarget.contains(event.relatedTarget)) return
    setDragging(false)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    if (locked) return
    const file = event.dataTransfer?.files?.[0]
    if (file) startUpload(file)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <label htmlFor={inputId} className={LABEL}>
          Зображення банера
        </label>
        {/* The ratio an advertiser should design against, straight off the place. */}
        {ratioHint.ratioLabel ? (
          <span className={CHIP_GOLD} title={ratioHint.text}>
            Пропорція {ratioHint.ratioLabel}
          </span>
        ) : null}
      </div>

      <input
        id={inputId}
        ref={inputRef}
        type="file"
        accept={rules.accept}
        onChange={handleFile}
        disabled={locked}
        className="sr-only"
      />

      <div
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={dragging ? ZONE_DRAGGING : shown ? ZONE_BAD : url ? ZONE_FILLED : ZONE_EMPTY}
      >
        {url ? (
          <div className="flex items-start gap-2">
            {/* The picture itself, whole: `object-contain` — a 3:1 file in a
                6:1 place shows its edges instead of losing them. */}
            <div className="grid h-14 w-24 shrink-0 place-items-center overflow-hidden rounded-md border border-line-dark bg-dark">
              <img
                src={url}
                alt="Завантажений макет банера"
                width={width || 240}
                height={height || 80}
                className="h-full w-full object-contain"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p
                className="truncate font-mono text-[11px] font-bold text-white"
                title={filename}
              >
                {filename || 'Файл завантажено'}
              </p>
              <p className="text-[10px] tabular-nums text-pewter">
                {width && height ? `${width} × ${height} px` : 'розмір не визначено'}
                {formatLabel ? ` · ${formatLabel}` : ''}
                {fileSize ? ` · ${weightLabel(fileSize)}` : ''}
              </p>

              {confirming ? (
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] font-semibold text-champagne">
                    Видалити файл із банера?
                  </span>
                  <button
                    type="button"
                    onClick={remove}
                    disabled={locked}
                    className="inline-flex items-center gap-1 rounded-lg border border-danger/50 bg-danger/15 px-2 py-1 text-[10.5px] font-bold text-white transition-colors hover:bg-danger/25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Так, видалити
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    disabled={locked}
                    className={BTN_GHOST}
                  >
                    Скасувати
                  </button>
                </div>
              ) : (
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={pick} disabled={locked} className={BTN_GHOST}>
                    <AdminIcon paths={ICONS.banners} className="h-3 w-3" />
                    {busy ? 'Хвилинку…' : 'Замінити'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(true)}
                    disabled={locked}
                    className={BTN_GHOST}
                  >
                    Видалити
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          // Empty state IS the button: Enter and Space work, and the whole frame
          // is a drop target with or without a file in it.
          <button
            type="button"
            onClick={pick}
            disabled={locked}
            className="flex w-full items-center gap-2 text-left disabled:cursor-not-allowed"
          >
            <span className="grid h-14 w-24 shrink-0 place-items-center rounded-md border border-line-dark bg-dark">
              <AdminIcon paths={ICONS.banners} className="h-4 w-4 text-gold/70" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-bold text-white">
                {busy ? 'Завантажуємо файл…' : 'Файл не обрано'}
              </span>
              <span className="mt-0.5 block text-[10px] leading-snug text-pewter">
                {busy
                  ? 'Зачекайте, будь ласка, — файл іде на сайт.'
                  : 'Перетягніть файл у цю рамку або оберіть з комп’ютера чи телефона.'}
              </span>
              <span className={`${BTN_GHOST} mt-1 pointer-events-none`}>
                <AdminIcon paths={ICONS.banners} className="h-3 w-3" />
                Обрати файл
              </span>
            </span>
          </button>
        )}
      </div>

      {shown ? <p className={ERROR_TEXT}>{shown}</p> : null}

      <p className={HINT}>
        Один файл для всіх пристроїв: {rules.formatsLabel} · до {rules.maxFileSizeMb} МБ.
        {placeSize
          ? ` Рекомендований макет для цього місця — ${sizeLabel(placeSize)}${
              placeBoxes ? `, на телефоні до ${placeBoxes.mobile.width} px` : ''
            }.`
          : ''}
      </p>

      {!placeSize ? (
        <p className={NOTE_TEXT}>
          Спершу оберіть рекламне місце — його розмір підкаже пропорцію макета. Картинка
          зберігається й без цього, але сайт не покаже її, доки місце не обране.
        </p>
      ) : null}

      {fit.level === 'warn' ? <p className={WARN_TEXT}>{fit.message}</p> : null}
      {fit.level === 'ok' ? (
        <p className="mt-1 text-[10px] font-semibold text-gold">
          Пропорція макета збігається з місцем — картинка заповнить смугу без полів.
        </p>
      ) : null}
      {narrowerThanPlace ? <p className={WARN_TEXT}>{narrowerThanPlace}</p> : null}
      {tooSmall ? <p className={WARN_TEXT}>{tooSmall}</p> : null}
    </div>
  )
}
