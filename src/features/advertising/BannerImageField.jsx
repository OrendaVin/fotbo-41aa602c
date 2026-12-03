// Одне зображення банера: завантажити, побачити, замінити, прибрати.
//
// «Тов-баннер» показується у двох формах — смуга 1200 × 200 на компʼютері й
// блок 600 × 300 на телефоні, — тому покупець завантажує ДВА файли, і кожен
// має свою рамку з правильною пропорцією: широке зображення не обрізається під
// квадрат, а квадратне не розтягується в смугу. Поки фото немає, рамка показує
// порожнє місце того самого розміру — тобто одразу видно, що саме потрібно.
//
// Файл їде на POST /api/product-banner/upload (той самий, що й у панелі), тип
// перевіряється і в браузері, і на сервері за першими байтами, тому перейменований
// .html у .jpg не потрапить у публічну теку сайту.
//
// Друге зображення необовʼязкове: якщо покупець не має окремої версії для
// телефона, на телефоні показується широке — про це сказано під полем.

import { useRef, useState } from 'react'
import { uploadBannerImage } from '../../services/bannerOrdersApi.js'

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_BYTES = 8 * 1024 * 1024

function UploadIcon({ name = 'upload', size = 18 }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '2',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  }
  if (name === 'trash') {
    return (
      <svg {...common}>
        <path d="M3 6h18" />
        <path d="M8 6V4h8v2" />
        <path d="M6 6l1 14h10l1-14" />
      </svg>
    )
  }
  if (name === 'swap') {
    return (
      <svg {...common}>
        <path d="M4 8h13l-3-3" />
        <path d="M20 16H7l3 3" />
      </svg>
    )
  }
  if (name === 'image') {
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="M4 18l5-5 4 4 3-3 4 4" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M12 16V4" />
      <path d="M7 9l5-5 5 5" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </svg>
  )
}

/**
 * `aspectClass` — пропорція місця, у якій банер справді показується
 * (`aspect-[6/1]` для компʼютера, `aspect-[2/1]` для телефона).
 */
export default function BannerImageField({
  id,
  label,
  hint,
  sizeLabel = '',
  aspectClass = 'aspect-[6/1]',
  value = '',
  onChange,
  required = false,
  disabled = false,
  error = '',
}) {
  const inputRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const [localError, setLocalError] = useState('')
  const [dragging, setDragging] = useState(false)

  const shownError = error || localError

  async function take(file) {
    if (!file || disabled || uploading) return
    setLocalError('')

    const type = String(file.type || '').toLowerCase()
    if (!ACCEPTED.includes(type)) {
      setLocalError('Додайте зображення JPG, PNG, WEBP або GIF.')
      return
    }
    if (file.size > MAX_BYTES) {
      setLocalError('Файл завеликий — максимум 8 МБ.')
      return
    }

    setUploading(true)
    try {
      const uploaded = await uploadBannerImage(file)
      if (!uploaded?.url) throw new Error('Сервер не повернув посилання на зображення')
      onChange?.(uploaded.url)
    } catch (err) {
      setLocalError(err?.message || 'Не вдалося завантажити зображення')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  function onPick(event) {
    take(event.target.files?.[0])
  }

  function onDrop(event) {
    event.preventDefault()
    setDragging(false)
    take(event.dataTransfer?.files?.[0])
  }

  const open = () => {
    if (!disabled && !uploading) inputRef.current?.click()
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <label
          htmlFor={id}
          className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted"
        >
          {label}
          {required ? <span className="text-accent"> *</span> : null}
        </label>
        {sizeLabel ? (
          <span className="rounded-full border border-line bg-bg px-2 py-[1px] font-sans text-[10px] font-bold tabular-nums text-text-muted">
            {sizeLabel}
          </span>
        ) : null}
      </div>

      {value ? (
        <div className="mt-2">
          <div
            className={`overflow-hidden rounded-lg border border-line bg-bg ${aspectClass}`}
          >
            <img
              src={value}
              alt={`${label} — попередній перегляд`}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={open}
              disabled={disabled || uploading}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 font-sans text-[11px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50"
            >
              <UploadIcon name="swap" size={12} />
              {uploading ? 'Завантажуємо…' : 'Замінити'}
            </button>
            <button
              type="button"
              onClick={() => {
                setLocalError('')
                onChange?.('')
              }}
              disabled={disabled || uploading}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 font-sans text-[11px] font-bold text-sold transition-colors hover:border-sold/40 hover:bg-sold/[0.06] disabled:opacity-50"
            >
              <UploadIcon name="trash" size={12} />
              Прибрати
            </button>
            <span className="font-sans text-[10.5px] text-text-muted">
              {uploading ? 'Надсилаємо файл…' : 'Зображення збережено на сайті'}
            </span>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={open}
          onDragOver={(event) => {
            event.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={(event) => {
            if (event.currentTarget.contains(event.relatedTarget)) return
            setDragging(false)
          }}
          onDrop={onDrop}
          disabled={disabled || uploading}
          className={`mt-2 flex w-full flex-col items-center justify-center gap-1 rounded-lg border-[1.5px] border-dashed px-3 py-4 text-center transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
            dragging
              ? 'border-primary bg-primary/[0.06]'
              : 'border-line bg-bg/60 hover:border-primary/55 hover:bg-primary/[0.03]'
          }`}
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-primary shadow-sm">
            {uploading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-primary" />
            ) : (
              <UploadIcon name="image" size={18} />
            )}
          </span>
          <span className="mt-1 font-sans text-[12px] font-bold text-text">
            {uploading ? 'Завантажуємо зображення…' : 'Завантажити зображення'}
          </span>
          <span className="font-sans text-[10.5px] leading-snug text-text-muted">
            JPG, PNG, WEBP або GIF · до 8 МБ · перетягніть файл сюди
          </span>
        </button>
      )}

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={onPick}
        disabled={disabled || uploading}
        className="sr-only"
      />

      {shownError ? (
        <p role="alert" className="mt-1.5 font-sans text-[11px] font-medium text-accent">
          {shownError}
        </p>
      ) : hint ? (
        <p className="mt-1.5 font-sans text-[11px] leading-snug text-text-muted">{hint}</p>
      ) : null}
    </div>
  )
}
