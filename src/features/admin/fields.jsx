import { useState } from 'react'
import { getToken } from '../../services/api.js'
import { MAX_PHOTOS } from '../../lib/photoLimit.js'

// Field vocabulary for the generic admin. A resource in admin.config.json
// describes its fields with these types; nothing here is per-project, so the
// panel renders any collection without new code.
//
//   text | textarea | number | money | boolean | date | image | select | files
//   | rating | list | readonly | note
//
// `select` links to another collection: { type: 'select', from: 'categories' }.
// The option label comes from that resource's labelKey (see labelOf).
// A `select` may instead carry a FIXED list — no collection lookup:
//   { type: 'select', options: [{ value: 'left', label: 'Зліва' }, …] }
// `image` is a single-photo field: upload a file (stored in /uploads) or paste a URL.
// `files` is an upload field that accepts image and video files. It stops at
// the site-wide photo limit (src/lib/photoLimit.js) unless the field sets `max`.
// `rating` is a 0–5 star picker (visitor accounts).
// `list` is a repeatable list of short text rows — product characteristics
// (specs), bullet points, delivery terms. Stored as an array of strings.
// `readonly` shows a value the panel must not edit (createdAt, lastLoginAt).
// `note` is a caption only — it never writes a value into the record.

export const FIELD_TYPES = [
  'text',
  'textarea',
  'number',
  'money',
  'boolean',
  'date',
  'image',
  'select',
  'files',
  'rating',
  'list',
  'rows',
  'readonly',
  'note',
]

/** ISO timestamp -> readable Ukrainian date + time. */
function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Column/field caption. `label` in the config wins; otherwise the field name is
 *  made readable (imageUrl -> "Image url") so a minimal config still looks right. */
export function humanize(field) {
  if (field.label) return field.label
  const spaced = field.name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

/** One piece of a composed label: an ISO date becomes "12.11.2026", anything else stays as is. */
function labelPart(value) {
  if (value == null || value === '') return ''
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' })
    }
  }
  return String(value)
}

/** Human label for a record: the resource's labelKey, or the first thing that reads like a name.
 *  `labelKey` may also be a LIST of fields — a relation picker then reads
 *  "Ігор Мельник · 05.11.2026" instead of a bare, ambiguous name. */
export function labelOf(record, labelKey) {
  if (!record) return ''
  if (Array.isArray(labelKey)) {
    const parts = labelKey.map((key) => labelPart(record[key])).filter(Boolean)
    if (parts.length) return parts.join(' · ')
  }
  if (labelKey && !Array.isArray(labelKey) && record[labelKey] != null) {
    return String(record[labelKey])
  }
  for (const key of ['name', 'title', 'label', 'email']) {
    if (record[key] != null) return String(record[key])
  }
  return String(record.id ?? '')
}

export function formatValue(value, field, options) {
  if (value == null || value === '') return '—'
  switch (field.type) {
    case 'money':
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: field.currency || 'USD',
      }).format(Number(value) || 0)
    case 'boolean':
      return value ? 'Так' : 'Ні'
    case 'date':
      return new Date(value).toLocaleDateString('uk-UA')
    case 'select': {
      // Fixed option list declared in the config (banner slots, statuses…).
      if (Array.isArray(field.options)) {
        const match = field.options.find((o) => String(o.value ?? o.id) === String(value))
        return match ? String(match.label ?? match.value ?? value) : String(value)
      }
      const match = (options || []).find((o) => String(o.id) === String(value))
      return match ? labelOf(match, field.labelKey) : String(value)
    }
    case 'textarea':
      return String(value).length > 80 ? `${String(value).slice(0, 80)}…` : String(value)
    case 'files': {
      const arr = Array.isArray(value) ? value : []
      return `${arr.length} файл(ів)`
    }
    case 'list': {
      const arr = (Array.isArray(value) ? value : []).filter((item) => String(item).trim())
      if (!arr.length) return '—'
      return arr.length === 1 ? String(arr[0]) : `${arr[0]} (+${arr.length - 1})`
    }
    case 'rows': {
      const arr = Array.isArray(value) ? value : []
      if (!arr.length) return '—'
      return `${arr.length} ${arr.length === 1 ? 'рядок' : 'рядків'}`
    }
    case 'rating': {
      const stars = Math.max(0, Math.min(5, Number(value) || 0))
      const filled = Math.round(stars)
      return `${'★'.repeat(filled)}${'☆'.repeat(5 - filled)} ${stars.toFixed(1)}`
    }
    case 'readonly':
      return formatDateTime(value)
    case 'note':
      return ''
    default:
      return String(value)
  }
}

// Every control in the panel is a white field with dark ink — see the
// «Form controls» block in src/index.css, which guarantees it even where a
// screen forgets a class. The border and the focus ring are the SAME recipe the
// hand-written panels use (border-line, focus: border-primary + 2px primary/15),
// so a field on the generic resource form and a field on the advertising screen
// cannot look like two different products.
const inputClass =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15'

async function uploadFile(file) {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${getToken()}` },
    body: form,
  })
  if (!res.ok) throw new Error(`Upload failed (${res.status})`)
  return res.json()
}

/** Single photo: upload a file (saved to /uploads and served from there) or paste
 *  a URL. Used by banner images and any other one-image field. */
function ImageField({ field, value, onChange }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const handleUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const result = await uploadFile(file)
      onChange(result.url)
    } catch (err) {
      setError(String(err.message || err))
    }
    setUploading(false)
    e.target.value = ''
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition hover:brightness-110">
          {uploading ? 'Завантаження…' : value ? 'Замінити фото' : '+ Завантажити фото'}
          <input
            type="file"
            accept={field.accept || 'image/*'}
            onChange={handleUpload}
            disabled={uploading}
            className="hidden"
          />
        </label>
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-sm text-danger transition hover:underline"
          >
            Видалити фото
          </button>
        ) : null}
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <input
        id={field.name}
        className={inputClass}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder="або вставте посилання на фото: https://…"
      />
      {value ? (
        <img
          src={value}
          alt=""
          className="h-28 w-28 rounded-lg border border-text-muted/20 object-cover"
        />
      ) : null}
    </div>
  )
}

/** Repeatable list of short text rows — product characteristics, bullet points.
 *  Each row can be edited, moved up/down or removed; "+ Додати рядок" appends an
 *  empty one. Stored as an array of strings, which is what the site renders. */
function ListField({ field, value, onChange }) {
  const items = Array.isArray(value) ? value : []

  const update = (index, text) => onChange(items.map((item, i) => (i === index ? text : item)))
  const add = () => onChange([...items, ''])
  const removeAt = (index) => onChange(items.filter((_, i) => i !== index))
  const move = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    const next = [...items]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  return (
    <div className="space-y-2">
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-text-muted/30 bg-bg/60 px-3 py-3 text-sm text-text-muted">
          Поки що порожньо. Натисніть «Додати рядок» — наприклад, «Вага: ~4 кг».
        </p>
      ) : null}

      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <span className="w-5 shrink-0 text-right text-xs font-semibold text-text-muted/70">
            {index + 1}
          </span>
          <input
            className={inputClass}
            value={item ?? ''}
            onChange={(e) => update(index, e.target.value)}
            placeholder={field.placeholder || 'Назва: значення'}
            aria-label={`${humanize(field)} — рядок ${index + 1}`}
          />
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => move(index, -1)}
              disabled={index === 0}
              aria-label="Підняти вище"
              className="grid h-8 w-8 place-items-center rounded-lg border border-line text-text-muted transition hover:border-primary/40 hover:text-primary disabled:opacity-30"
            >
              ↑
            </button>
            <button
              type="button"
              onClick={() => move(index, 1)}
              disabled={index === items.length - 1}
              aria-label="Опустити нижче"
              className="grid h-8 w-8 place-items-center rounded-lg border border-line text-text-muted transition hover:border-primary/40 hover:text-primary disabled:opacity-30"
            >
              ↓
            </button>
            <button
              type="button"
              onClick={() => removeAt(index)}
              aria-label="Видалити рядок"
              className="grid h-8 w-8 place-items-center rounded-lg border border-danger/30 bg-danger/10 text-danger transition hover:bg-danger/15"
            >
              ✕
            </button>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={add}
        className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-text transition hover:border-primary/40 hover:text-primary"
      >
        + Додати рядок
      </button>
    </div>
  )
}

/** Repeatable rows of OBJECTS — delivery methods, payment methods, any list the
 *  owner builds himself. Each row is a small card with its own sub-fields, and
 *  can be moved up/down or removed; "+ Додати" appends an empty one.
 *
 *  field = {
 *    name, label, type: 'rows',
 *    fields: [{ name, label, type, hint, … }],   // the sub-fields of one row
 *    create: (index) => ({ … }),                 // a fresh row
 *    titleKey: 'name',                           // what the row header shows
 *    addLabel, emptyLabel, rowFallback,
 *  }
 *  Stored as an array of objects — exactly what the site reads. */
export function RowsField({ field, value, onChange }) {
  const items = Array.isArray(value) ? value : []
  const subFields = field.fields || []
  const titleKey = field.titleKey || 'name'

  const update = (index, name, next) =>
    onChange(items.map((item, i) => (i === index ? { ...item, [name]: next } : item)))
  const add = () => onChange([...items, field.create ? field.create(items.length) : {}])
  const removeAt = (index) => onChange(items.filter((_, i) => i !== index))
  const move = (index, delta) => {
    const to = index + delta
    if (to < 0 || to >= items.length) return
    const next = [...items]
    ;[next[index], next[to]] = [next[to], next[index]]
    onChange(next)
  }

  return (
    <div className="space-y-3">
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-text-muted">
          {field.emptyLabel || 'Рядків ще немає — додайте перший.'}
        </p>
      ) : null}

      {items.map((item, index) => (
        <div key={item.id || index} className="rounded-xl border border-line bg-bg/40">
          <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text">
              {item[titleKey] || field.rowFallback || 'Без назви'}
            </span>
            {item.enabled === false ? (
              <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold text-text-muted">
                вимкнено
              </span>
            ) : null}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                aria-label="Підняти вище"
                className="grid h-8 w-8 place-items-center rounded-lg border border-line text-text-muted transition hover:border-primary/40 hover:text-primary disabled:opacity-30"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={index === items.length - 1}
                aria-label="Опустити нижче"
                className="grid h-8 w-8 place-items-center rounded-lg border border-line text-text-muted transition hover:border-primary/40 hover:text-primary disabled:opacity-30"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => removeAt(index)}
                aria-label="Видалити рядок"
                className="grid h-8 w-8 place-items-center rounded-lg border border-danger/30 bg-danger/10 text-danger transition hover:bg-danger/15"
              >
                ✕
              </button>
            </div>
          </header>

          <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
            {subFields.map((sub) => (
              <div
                key={sub.name}
                className={sub.type === 'textarea' ? 'sm:col-span-2' : ''}
              >
                <FieldRow
                  field={{ ...sub, name: `${field.name}-${index}-${sub.name}` }}
                  value={item[sub.name]}
                  onChange={(next) => update(index, sub.name, next)}
                />
              </div>
            ))}
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={add}
        className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-text transition hover:border-primary/40 hover:text-primary"
      >
        {field.addLabel || '+ Додати рядок'}
      </button>
    </div>
  )
}

export function FieldInput({ field, value, options, onChange }) {
  const common = { id: field.name, className: inputClass }

  if (field.type === 'textarea') {
    return <textarea {...common} rows={4} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  }
  if (field.type === 'boolean') {
    // Switch, not a bare checkbox: the state reads at a glance in a long form.
    return (
      <label htmlFor={field.name} className="inline-flex cursor-pointer select-none items-center gap-3">
        <span
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            value ? 'bg-primary' : 'bg-text-muted/30'
          }`}
        >
          <span
            className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              value ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </span>
        <input
          id={field.name}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
        />
        <span className="text-sm text-text-muted">
          {value ? field.onLabel || 'Так' : field.offLabel || 'Ні'}
        </span>
      </label>
    )
  }
  if (field.type === 'select') {
    // Fixed list from the config — no collection to fetch.
    if (Array.isArray(field.options)) {
      return (
        <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          {!field.required && <option value="">—</option>}
          {field.options.map((o) => {
            const optionValue = o.value ?? o.id
            return (
              <option key={optionValue} value={optionValue}>
                {o.label ?? optionValue}
              </option>
            )
          })}
        </select>
      )
    }
    return (
      <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {(options || []).map((o) => (
          <option key={o.id} value={o.id}>
            {labelOf(o, field.labelKey)}
          </option>
        ))}
      </select>
    )
  }
  // 0–5 stars. Clicking the current value again clears the rating.
  if (field.type === 'rating') {
    const current = Math.max(0, Math.min(5, Number(value) || 0))
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(current === star ? 0 : star)}
            aria-label={`${star} з 5`}
            aria-pressed={star <= current}
            className={`text-2xl leading-none transition ${
              star <= current ? 'text-accent' : 'text-text-muted/40 hover:text-accent/60'
            }`}
          >
            ★
          </button>
        ))}
        <span className="ml-2 text-sm text-text-muted">
          {current ? `${current} / 5` : 'без оцінки'}
        </span>
      </div>
    )
  }
  // Values the panel shows but must not change (registration date, last login).
  if (field.type === 'readonly') {
    return (
      <div className="rounded-lg border border-text-muted/15 bg-bg/60 px-3 py-2 text-text-muted">
        {formatValue(value, { type: 'readonly' })}
      </div>
    )
  }
  // Caption only — never calls onChange, so nothing is written to the record.
  if (field.type === 'note') {
    return (
      <p className="rounded-lg border border-accent/25 bg-accent/5 px-3 py-2 text-sm leading-relaxed text-text-muted">
        {field.text || ''}
      </p>
    )
  }
  if (field.type === 'image') {
    return <ImageField field={field} value={value} onChange={onChange} />
  }
  if (field.type === 'list') {
    return <ListField field={field} value={value} onChange={onChange} />
  }
  if (field.type === 'rows') {
    return <RowsField field={field} value={value} onChange={onChange} />
  }

  // File upload field — multiple images/videos
  if (field.type === 'files') {
    const items = Array.isArray(value) ? value : []
    const [uploading, setUploading] = useState(false)
    const [uploadError, setUploadError] = useState('')

    // The same ceiling the seller form enforces, so a listing can never be
    // saved from the admin with more photos than the site promises.
    const limit = Number(field.max) || MAX_PHOTOS
    const full = items.length >= limit

    const handleUpload = async (e) => {
      const file = e.target.files?.[0]
      if (!file) return
      if (full) {
        setUploadError(`Можна додати не більше ${limit} файлів`)
        e.target.value = ''
        return
      }
      setUploading(true)
      setUploadError('')
      try {
        const result = await uploadFile(file)
        onChange([...items, result.url])
      } catch (err) {
        setUploadError(String(err.message || err))
      }
      setUploading(false)
      // Reset input so the same file can be re-selected
      e.target.value = ''
    }

    const removeItem = (index) => {
      onChange(items.filter((_, i) => i !== index))
    }

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <label
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition ${
              full || uploading
                ? 'cursor-not-allowed bg-primary/40'
                : 'cursor-pointer bg-primary hover:brightness-110'
            }`}
          >
            {uploading ? 'Завантаження…' : '+ Додати файл'}
            <input
              type="file"
              accept={field.accept || 'image/*,video/*'}
              onChange={handleUpload}
              disabled={uploading || full}
              className="hidden"
            />
          </label>
          <span className="text-xs font-semibold tabular-nums text-text-muted">
            {items.length} з {limit}
          </span>
        </div>
        {full && (
          <p className="rounded-lg border border-accent/25 bg-accent/5 px-3 py-2 text-xs leading-relaxed text-text-muted">
            Ліміт вичерпано — в об’явленні може бути не більше {limit} файлів. Видаліть зайве, щоб додати нове.
          </p>
        )}
        {uploadError && <p className="text-sm text-danger">{uploadError}</p>}
        {items.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {items.map((url, i) => {
              const isVideo = /\.(mp4|mov|avi|webm)$/i.test(url)
              return (
                <div key={i} className="relative group">
                  {isVideo ? (
                    <video src={url} className="h-24 w-24 rounded-lg object-cover bg-black" />
                  ) : (
                    <img src={url} alt="" className="h-24 w-24 rounded-lg object-cover" />
                  )}
                  {i === 0 && (
                    <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-primary/90 py-0.5 text-center text-[9px] font-bold uppercase tracking-[0.08em] text-white">
                      Головне
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeItem(i)}
                    className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-danger text-white text-xs opacity-0 group-hover:opacity-100 transition shadow-md"
                  >
                    ✕
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  const type = field.type === 'number' || field.type === 'money' ? 'number' : field.type === 'date' ? 'date' : 'text'
  return (
    <input
      {...common}
      type={type}
      step={field.type === 'money' ? '0.01' : undefined}
      value={value ?? ''}
      onChange={(e) => onChange(type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)}
    />
  )
}

// ---------------------------------------------------------------------------
// Form layout — blocks of fields and one labelled row
// ---------------------------------------------------------------------------

// A long form reads better as two or three short blocks than as one column of
// fifteen inputs. A field may name its block with `group` in admin.config.json;
// otherwise the block is derived from the field's name and type, so an existing
// config groups itself without being rewritten.
const GROUP_ORDER = ['Основне', 'Умови акції', 'Характеристики', 'Фото та відео', 'Показ на сайті', 'Публікація', 'Доступ', 'Службове']

const GROUP_BY_NAME = {
  specs: 'Характеристики',
  characteristics: 'Характеристики',
  features: 'Характеристики',
  images: 'Фото та відео',
  media: 'Фото та відео',
  video: 'Фото та відео',
  imageUrl: 'Фото та відео',
  coverImage: 'Фото та відео',
  gallery: 'Фото та відео',
  inStock: 'Показ на сайті',
  featured: 'Показ на сайті',
  published: 'Публікація',
  enabled: 'Публікація',
  isPublished: 'Публікація',
  isActive: 'Публікація',
  order: 'Публікація',
  role: 'Доступ',
  blocked: 'Доступ',
  createdAt: 'Службове',
  updatedAt: 'Службове',
  lastLoginAt: 'Службове',
  // Top-up promotions — the terms of the bonus, kept together.
  bonusType: 'Умови акції',
  bonusValue: 'Умови акції',
  minTopup: 'Умови акції',
  maxBonus: 'Умови акції',
  startsAt: 'Умови акції',
  endsAt: 'Умови акції',
  active: 'Публікація',
  // Wallet rows and their history.
  balance: 'Основне',
  balanceAfter: 'Основне',
  amount: 'Основне',
  type: 'Основне',
  method: 'Основне',
  userId: 'Основне',
}

/** Which block a field belongs to. */
export function groupOf(field) {
  if (field.group) return field.group
  if (field.type === 'image' || field.type === 'files') return 'Фото та відео'
  if (field.type === 'readonly') return 'Службове'
  return GROUP_BY_NAME[field.name] || 'Основне'
}

/** Fields split into labelled blocks, in a stable order. `note` fields come back
 *  separately: they are instructions, not data, and belong at the top of the form. */
export function fieldGroups(fields) {
  const notes = []
  const buckets = new Map()
  for (const field of fields || []) {
    if (field.type === 'note') {
      notes.push(field)
      continue
    }
    const label = groupOf(field)
    if (!buckets.has(label)) buckets.set(label, [])
    buckets.get(label).push(field)
  }
  const groups = [...buckets.entries()]
    .map(([label, items]) => ({ label, fields: items }))
    .sort((a, b) => {
      const ai = GROUP_ORDER.indexOf(a.label)
      const bi = GROUP_ORDER.indexOf(b.label)
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
    })
  return { notes, groups }
}

/** One labelled field: caption, control, hint, error. */
export function FieldRow({ field, value, options, onChange, error }) {
  return (
    <div data-error={error ? 'true' : undefined}>
      <label
        htmlFor={field.name}
        className="mb-1.5 flex items-baseline gap-1 text-sm font-semibold text-text"
      >
        {humanize(field)}
        {field.required ? <span className="text-primary">*</span> : null}
      </label>
      <FieldInput field={field} value={value} options={options} onChange={onChange} />
      {field.hint ? (
        <p className="mt-1.5 text-xs leading-relaxed text-text-muted">{field.hint}</p>
      ) : null}
      {error ? <p className="mt-1.5 text-xs font-semibold text-danger">{error}</p> : null}
    </div>
  )
}
