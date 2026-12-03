import { useEffect, useRef, useState } from 'react'
import { uploadProductImage, uploadProductVideo } from '../../services/sellersApi.js'
import { MAX_PHOTOS, limitPhotos, photoCounter, photosFull, photosLeft } from '../../lib/photoLimit.js'
import { MAX_VIDEO_DURATION_SEC } from '../../lib/listingValidation.js'
import { SellerIcon } from './SellerLayout.jsx'
import { plural } from './sellerNav.js'

// Media uploaders for the listing composer — aligned with the template's
// «3. Фото та відео» section while keeping drag-reorder, mobile controls,
// real /api/seller/upload persistence, and 60s client video duration probing.

const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

const labelClass =
  'block font-sans text-[13px] font-bold text-text'

/** One photo thumbnail: the photo, its number, the cover mark and its controls. */
function PhotoTile({
  url,
  index,
  total,
  dragging,
  over,
  onRemove,
  onMove,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) {
  return (
    <li
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`group relative aspect-[4/5] cursor-grab overflow-hidden rounded-xl border bg-bg transition-all duration-200 active:cursor-grabbing ${
        over
          ? 'border-primary ring-2 ring-primary/30'
          : 'border-line hover:border-primary/40 hover:shadow-sm'
      } ${dragging ? 'opacity-40' : 'opacity-100'}`}
    >
      <img
        src={url}
        alt={`Фото ${index + 1}`}
        loading="lazy"
        className="h-full w-full object-cover"
      />

      {index === 0 ? (
        <span className="absolute left-1.5 top-1.5 rounded-md bg-surface/95 px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.08em] text-primary shadow-sm">
          Головне
        </span>
      ) : (
        <span className="absolute left-1.5 top-1.5 grid h-5 min-w-5 place-items-center rounded-md bg-dark/60 px-1.5 font-sans text-[10px] font-bold tabular-nums text-white">
          {index + 1}
        </span>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-dark/65 px-1.5 py-1 backdrop-blur-[2px]">
        <button
          type="button"
          onClick={() => onMove(index, -1)}
          disabled={index === 0}
          aria-label="Перемістити фото лівіше"
          className="grid h-6 w-6 place-items-center rounded text-white/90 transition-colors hover:bg-white/20 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <SellerIcon name="arrow" size={12} className="rotate-180" />
        </button>
        <button
          type="button"
          onClick={() => onRemove(index)}
          aria-label="Видалити фото"
          className="grid h-6 w-6 place-items-center rounded text-white/90 transition-colors hover:bg-sold hover:text-white"
        >
          <SellerIcon name="trash" size={12} />
        </button>
        <button
          type="button"
          onClick={() => onMove(index, 1)}
          disabled={index === total - 1}
          aria-label="Перемістити фото правіше"
          className="grid h-6 w-6 place-items-center rounded text-white/90 transition-colors hover:bg-white/20 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <SellerIcon name="arrow" size={12} />
        </button>
      </div>
    </li>
  )
}

export default function PhotoUploader({
  images = [],
  onChange,
  onBusyChange,
  disabled = false,
}) {
  const inputRef = useRef(null)
  const imagesRef = useRef(images)

  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [fileOver, setFileOver] = useState(false)
  const [dragIndex, setDragIndex] = useState(null)
  const [overIndex, setOverIndex] = useState(null)

  useEffect(() => {
    imagesRef.current = images
  }, [images])

  useEffect(() => {
    onBusyChange?.(uploading)
  }, [uploading, onBusyChange])

  const count = images.length
  const full = photosFull(count)
  const room = photosLeft(count)

  const commit = (next) => {
    const limited = limitPhotos(next)
    imagesRef.current = limited
    onChange?.(limited)
  }

  async function addFiles(fileList) {
    if (disabled || uploading) return
    const files = Array.from(fileList || [])
    if (!files.length) return

    setError('')
    setNotice('')

    const free = photosLeft(imagesRef.current.length)
    if (free === 0) {
      setNotice(
        `Усі ${MAX_PHOTOS} фото вже додані — це максимум для одного оголошення. Видаліть одне, щоб додати нове.`
      )
      return
    }

    const photos = files.filter((file) => {
      const mime = String(file.type || '').toLowerCase()
      return ACCEPTED_IMAGE_TYPES.has(mime) || mime.startsWith('image/')
    })
    const notPhotos = files.length - photos.length
    const accepted = photos.slice(0, free)
    const overflow = photos.length - accepted.length

    if (!accepted.length) {
      setError(
        notPhotos
          ? 'Дозволені лише файли зображень: JPG, PNG, WEBP.'
          : `Можна додати максимум ${MAX_PHOTOS} фотографій.`
      )
      return
    }

    setUploading(true)
    setProgress({ done: 0, total: accepted.length })

    let failed = 0
    for (let i = 0; i < accepted.length; i += 1) {
      try {
        const url = await uploadProductImage(accepted[i])
        commit([...imagesRef.current, url])
      } catch (err) {
        failed += 1
        setError(err.message || 'Не вдалося завантажити фото')
      }
      setProgress({ done: i + 1, total: accepted.length })
    }

    setUploading(false)
    setProgress({ done: 0, total: 0 })

    const notes = []
    if (overflow > 0) {
      notes.push(
        `Додано ${accepted.length} з ${photos.length} — можна додати максимум ${MAX_PHOTOS} фотографій.`
      )
    }
    if (notPhotos > 0) {
      notes.push(
        `${notPhotos} ${plural(notPhotos, ['файл', 'файли', 'файлів'])} пропущено — дозволені лише JPG, PNG, WEBP.`
      )
    }
    if (failed > 0) {
      notes.push(
        `${failed} ${plural(failed, ['фото', 'фото', 'фото'])} не завантажилось — спробуйте ще раз.`
      )
    }
    if (notes.length) setNotice(notes.join(' '))
  }

  function onPick(event) {
    addFiles(event.target.files)
    if (inputRef.current) inputRef.current.value = ''
  }

  function move(from, to) {
    if (from === to || to < 0 || to >= imagesRef.current.length) return
    const next = [...imagesRef.current]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    commit(next)
  }

  const remove = (index) => {
    setError('')
    setNotice('')
    commit(imagesRef.current.filter((_, i) => i !== index))
  }

  function onZoneDragOver(event) {
    if (dragIndex !== null || disabled) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setFileOver(true)
  }

  function onZoneDragLeave(event) {
    if (event.currentTarget.contains(event.relatedTarget)) return
    setFileOver(false)
  }

  function onZoneDrop(event) {
    if (dragIndex !== null) return
    event.preventDefault()
    setFileOver(false)
    addFiles(event.dataTransfer?.files)
  }

  function onTileDragStart(event, index) {
    setDragIndex(index)
    setFileOver(false)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }

  function onTileDragOver(event, index) {
    if (dragIndex === null) return
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'move'
    setOverIndex(index)
  }

  function onTileDrop(event, index) {
    if (dragIndex === null) return
    event.preventDefault()
    event.stopPropagation()
    move(dragIndex, index)
    setDragIndex(null)
    setOverIndex(null)
  }

  function onTileDragEnd() {
    setDragIndex(null)
    setOverIndex(null)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={labelClass}>Фотографії — максимум {MAX_PHOTOS}</span>
        <span
          className={`rounded-full border px-2.5 py-0.5 font-sans text-[11px] font-bold tabular-nums tracking-wide ${
            full
              ? 'border-primary/40 bg-primary/10 text-primary'
              : 'border-line bg-bg text-text-muted'
          }`}
        >
          {photoCounter(count)}
        </span>
      </div>

      {/* Template-aligned dropzone */}
      <div
        onDragOver={onZoneDragOver}
        onDragLeave={onZoneDragLeave}
        onDrop={onZoneDrop}
        className={`mt-2 rounded-xl border-[1.5px] border-dashed p-4 transition-colors duration-200 sm:p-5 ${
          fileOver
            ? 'border-primary bg-primary/[0.06] ring-2 ring-primary/15'
            : 'border-line bg-bg/60'
        }`}
      >
        {count === 0 && !uploading ? (
          <div className="py-2 text-center">
            <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-primary shadow-sm">
              <SellerIcon name="image" size={20} />
            </div>
            <strong className="mt-3 block font-sans text-sm font-bold text-text">
              Виберіть фотографії оголошення
            </strong>
            <p className="mt-1 font-sans text-[13px] text-text-muted">
              Формати JPG, PNG, WEBP · перетягніть файли сюди або натисніть кнопку
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={disabled}
              className="mt-3.5 inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 font-sans text-xs font-bold text-text shadow-sm transition-all hover:border-primary/50 hover:text-primary active:scale-[0.98] disabled:opacity-50"
            >
              <SellerIcon name="plus" size={14} />
              Обрати фото
            </button>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {images.map((url, index) => (
              <PhotoTile
                key={`${url}-${index}`}
                url={url}
                index={index}
                total={count}
                dragging={dragIndex === index}
                over={overIndex === index && dragIndex !== null && dragIndex !== index}
                onRemove={remove}
                onMove={move}
                onDragStart={(event) => onTileDragStart(event, index)}
                onDragOver={(event) => onTileDragOver(event, index)}
                onDrop={(event) => onTileDrop(event, index)}
                onDragEnd={onTileDragEnd}
              />
            ))}

            {!full && (
              <li>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={uploading || disabled}
                  className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-surface px-2 text-text-muted transition-colors duration-200 hover:border-primary/60 hover:bg-primary/[0.04] hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <SellerIcon name={uploading ? 'refresh' : 'plus'} size={20} />
                  <span className="font-sans text-[12px] font-bold leading-tight">
                    {uploading ? 'Завантажуємо…' : 'Додати фото'}
                  </span>
                  {!uploading && (
                    <span className="font-sans text-[10px] leading-tight text-text-muted">
                      можна кілька
                    </span>
                  )}
                </button>
              </li>
            )}

            {uploading &&
              progress.total > 0 &&
              Array.from({ length: Math.max(0, progress.total - progress.done) }).map((_, i) => (
                <li
                  key={`pending-${i}`}
                  className="flex aspect-[4/5] flex-col items-center justify-center gap-1.5 rounded-xl border border-line bg-surface text-text-muted"
                >
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-primary" />
                  <span className="font-sans text-[11px] font-semibold">Завантаження</span>
                </li>
              ))}
          </ul>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          onChange={onPick}
          className="hidden"
        />
      </div>

      {/* Status text matching the template */}
      <p className="mt-2 font-sans text-[12px] text-text-muted" aria-live="polite">
        {count === 0
          ? 'Ще не додано жодної фотографії'
          : full
            ? `Додано фотографій: ${count} з ${MAX_PHOTOS} (максимум). Щоб замінити фото, видаліть одне й додайте нове.`
            : `Додано фотографій: ${count} з ${MAX_PHOTOS}. Перетягніть мініатюри, щоб змінити порядок — залишилось місця: ${room}.`}
      </p>

      {notice && (
        <p className="mt-2 rounded-lg border border-secondary/30 bg-secondary/[0.08] px-3 py-2 font-sans text-[12px] leading-relaxed text-secondary">
          {notice}
        </p>
      )}

      {error && (
        <p className="mt-2 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] leading-relaxed text-sold">
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * Probe video duration in the browser before uploading so clips longer than
 * MAX_VIDEO_DURATION_SEC (60s) are caught immediately with a clear message.
 */
function probeVideoDuration(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'

    const cleanup = () => {
      video.onloadedmetadata = null
      video.onerror = null
      URL.revokeObjectURL(objectUrl)
    }

    video.onloadedmetadata = () => {
      const duration = video.duration
      cleanup()
      resolve(duration)
    }

    video.onerror = () => {
      cleanup()
      reject(new Error('Не вдалося прочитати відео.'))
    }

    video.src = objectUrl
  })
}

/**
 * VideoUploader — matches template section 3 («Відео — максимум 1, до 60 секунд»),
 * validates duration <= 60s, uploads via /api/seller/upload, and renders the
 * inline video preview player.
 */
export function VideoUploader({
  videos = [],
  onChange,
  onBusyChange,
  disabled = false,
}) {
  const inputRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const [durationSec, setDurationSec] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    onBusyChange?.(uploading)
  }, [uploading, onBusyChange])

  async function onPick(event) {
    const file = event.target.files?.[0]
    if (inputRef.current) inputRef.current.value = ''
    if (!file || disabled || uploading) return

    setError('')
    if (!String(file.type || '').startsWith('video/')) {
      setError('Оберіть відеофайл (MP4, MOV або WEBM).')
      return
    }

    setUploading(true)
    try {
      const duration = await probeVideoDuration(file)
      if (!Number.isFinite(duration) || duration > MAX_VIDEO_DURATION_SEC) {
        setError(`Відео має тривати не більше ${MAX_VIDEO_DURATION_SEC} секунд.`)
        setUploading(false)
        return
      }
      const url = await uploadProductVideo(file)
      setDurationSec(Math.ceil(duration))
      onChange?.([url])
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити відео')
    } finally {
      setUploading(false)
    }
  }

  const remove = (index) => {
    setError('')
    setDurationSec(null)
    onChange?.(videos.filter((_, i) => i !== index))
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={labelClass}>Відео — максимум 1, до {MAX_VIDEO_DURATION_SEC} секунд</span>
        <span className="rounded-full border border-line bg-bg px-2.5 py-0.5 font-sans text-[11px] font-bold tabular-nums text-text-muted">
          {videos.length > 0 ? `${videos.length} додано` : 'Необов’язково'}
        </span>
      </div>

      {videos.length === 0 ? (
        <div className="mt-2 rounded-xl border-[1.5px] border-dashed border-line bg-bg/60 p-4 text-center sm:p-5">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-secondary shadow-sm">
            <SellerIcon name={uploading ? 'refresh' : 'video'} size={20} />
          </div>
          <strong className="mt-3 block font-sans text-sm font-bold text-text">
            {uploading ? 'Перевіряємо та завантажуємо відео…' : 'Виберіть одне відео'}
          </strong>
          <p className="mt-1 font-sans text-[13px] text-text-muted">
            Тривалість не більше 1 хвилини · MP4, MOV або WEBM
          </p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading || disabled}
            className="mt-3.5 inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 font-sans text-xs font-bold text-text shadow-sm transition-all hover:border-primary/50 hover:text-primary active:scale-[0.98] disabled:opacity-50"
          >
            <SellerIcon name="video" size={14} />
            {uploading ? 'Завантаження…' : 'Обрати відео'}
          </button>
        </div>
      ) : (
        <div className="mt-2 space-y-3">
          {videos.map((url, index) => (
            <div
              key={`${url}-${index}`}
              className="rounded-xl border border-line bg-surface p-3 shadow-sm"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <strong className="font-sans text-xs font-bold text-text">
                  Попередній перегляд відео
                </strong>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    disabled={uploading || disabled}
                    className="rounded-lg border border-line px-2.5 py-1 font-sans text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50"
                  >
                    Замінити
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 font-sans text-[11px] font-semibold text-sold transition-colors hover:border-sold/40 hover:bg-sold/5"
                  >
                    <SellerIcon name="trash" size={12} />
                    Видалити
                  </button>
                </div>
              </div>
              <video
                src={url}
                controls
                playsInline
                preload="metadata"
                className="max-h-72 w-full rounded-lg bg-dark"
              >
                Ваш браузер не підтримує відтворення відео.
              </video>
              <p className="mt-2 font-sans text-[12px] text-text-muted">
                Покупець зможе переглядати відео безпосередньо на сторінці оголошення після публікації.
              </p>
            </div>
          ))}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        onChange={onPick}
        className="hidden"
      />

      <p className="mt-2 font-sans text-[12px] text-text-muted" aria-live="polite">
        {videos.length === 0
          ? 'Відео не додано'
          : durationSec
            ? `Відео додано: ${durationSec} сек.`
            : 'Відео додано'}
      </p>

      {error && (
        <p className="mt-2 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] leading-relaxed text-sold">
          {error}
        </p>
      )}
    </div>
  )
}
