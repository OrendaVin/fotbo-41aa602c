import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { updateMyShop, uploadProductImage } from '../../services/sellersApi.js'
import { useAuth } from '../../store/authStore.jsx'
import { SellerIcon } from './SellerLayout.jsx'
import { dateOnly } from './sellerNav.js'

// «Профіль магазину» — what buyers see on the public seller page.
//
// Name, phone, city, description and the shop photo are edited here. The phone
// is the number buyers call, so it is validated before it is saved; the rating
// and the review count are derived from real reviews and are shown read-only.

const PHONE_RE = /^[+()\d\s-]{7,20}$/

const labelClass =
  'block font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted'
const inputClass =
  'mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 font-sans text-sm text-text outline-none transition-colors duration-200 placeholder:text-text-muted/60 focus:border-primary/60 focus:ring-2 focus:ring-primary/15'

export default function SellerProfileForm() {
  const { seller, refreshSeller } = useAuth()
  const fileInput = useRef(null)

  const [form, setForm] = useState(() => ({
    name: seller?.name || '',
    phone: seller?.phone || '',
    city: seller?.city || '',
    description: seller?.description || '',
    avatarUrl: seller?.avatarUrl || '',
  }))
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const set = (key) => (event) => {
    const value = event?.target ? event.target.value : event
    setForm((prev) => ({ ...prev, [key]: value }))
    setError('')
    setSaved(false)
  }

  async function onAvatar(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const url = await uploadProductImage(file)
      setForm((prev) => ({ ...prev, avatarUrl: url }))
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити фото')
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  async function onSubmit(event) {
    event.preventDefault()
    if (form.name.trim().length < 2) return setError('Вкажіть назву магазину')
    if (!PHONE_RE.test(form.phone.trim())) {
      return setError('Вкажіть номер телефону, наприклад +380 67 123 45 67')
    }
    if (form.city.trim().length < 2) return setError('Вкажіть місто')

    setSaving(true)
    setError('')
    try {
      await updateMyShop({
        name: form.name.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        description: form.description.trim(),
        avatarUrl: form.avatarUrl,
      })
      await refreshSeller()
      setSaved(true)
    } catch (err) {
      setError(err.message || 'Не вдалося зберегти профіль')
    } finally {
      setSaving(false)
    }
  }

  const initials = String(form.name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-extrabold tracking-tight text-text">
            Профіль магазину
          </h2>
          <p className="mt-1 text-[13px] text-text-muted">
            Ці дані бачать покупці на сторінці вашого магазину.
          </p>
        </div>
        {seller?.slug && (
          <Link
            to={`/seller/${seller.slug}`}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
          >
            <SellerIcon name="external" size={15} />
            Відкрити профіль
          </Link>
        )}
      </div>

      <form onSubmit={onSubmit} className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        {/* Shop photo */}
        <div className="flex flex-wrap items-center gap-4 border-b border-line pb-5">
          {form.avatarUrl ? (
            <img
              src={form.avatarUrl}
              alt={form.name || 'Магазин'}
              width={72}
              height={72}
              className="rounded-xl border border-line object-cover"
              style={{ height: 72, width: 72 }}
            />
          ) : (
            <span className="grid h-[72px] w-[72px] place-items-center rounded-xl bg-primary/10 font-sans text-lg font-extrabold text-primary">
              {initials || 'M'}
            </span>
          )}
          <div>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-60"
            >
              <SellerIcon name="image" size={15} />
              {uploading ? 'Завантаження…' : form.avatarUrl ? 'Замінити фото' : 'Додати фото'}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              onChange={onAvatar}
              className="hidden"
            />
            <p className="mt-1.5 text-[11px] text-text-muted">
              Квадратне фото магазину — логотип або фото вітрини.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className={labelClass}>Назва магазину</span>
            <input value={form.name} onChange={set('name')} className={inputClass} />
          </label>

          <label className="block">
            <span className={labelClass}>Телефон</span>
            <input
              value={form.phone}
              onChange={set('phone')}
              placeholder="+380 67 123 45 67"
              className={`${inputClass} font-mono`}
            />
            <span className="mt-1 block text-[11px] text-text-muted">
              Покупці бачать номер у вашому профілі.
            </span>
          </label>

          <label className="block">
            <span className={labelClass}>Місто</span>
            <input value={form.city} onChange={set('city')} className={inputClass} />
          </label>

          <label className="block sm:col-span-2">
            <span className={labelClass}>Про магазин</span>
            <textarea
              value={form.description}
              onChange={set('description')}
              rows={5}
              placeholder="Що ви продаєте, звідки товар, як відправляєте…"
              className={`${inputClass} resize-y leading-relaxed`}
            />
          </label>
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-sold/30 bg-sold/10 px-3.5 py-2.5 font-sans text-sm text-sold">
            {error}
          </p>
        )}
        {saved && (
          <p className="mt-4 rounded-lg border border-buy/30 bg-buy/10 px-3.5 py-2.5 font-sans text-sm text-buy">
            Профіль збережено — зміни вже видно покупцям.
          </p>
        )}

        <div className="mt-5 flex justify-end border-t border-line pt-4">
          <button
            type="submit"
            disabled={saving || uploading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-buy px-6 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98] disabled:opacity-60"
          >
            {saving ? 'Зберігаємо…' : 'Зберегти профіль'}
          </button>
        </div>
      </form>

      {/* Read-only facts */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
            Рейтинг
          </p>
          <p className="mt-1 inline-flex items-center gap-1.5 font-sans text-lg font-extrabold text-text">
            <SellerIcon name="star" size={15} className="text-primary" />
            {seller?.rating ? Number(seller.rating).toFixed(1) : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-text-muted">
            {seller?.reviewsCount || 0} відгуків покупців
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
            Товарів у каталозі
          </p>
          <p className="mt-1 font-sans text-lg font-extrabold text-text">
            {seller?.productsCount || 0}
          </p>
          <p className="mt-0.5 text-[11px] text-text-muted">Схвалені власником</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
            Магазин з
          </p>
          <p className="mt-1 font-sans text-lg font-extrabold text-text">
            {dateOnly(seller?.createdAt)}
          </p>
          <p className="mt-0.5 text-[11px] text-text-muted">Дата схвалення заявки</p>
        </div>
      </div>

      <p className="rounded-xl border border-line bg-surface px-4 py-3 font-sans text-[12px] leading-relaxed text-text-muted">
        <span className="font-bold text-text">Рейтинг і відгуки</span> ставлять покупці після
        замовлення — змінити їх вручну не можна. Відповісти на відгук або поскаржитися на нього
        можна в чаті з покупцем.
      </p>
    </div>
  )
}
