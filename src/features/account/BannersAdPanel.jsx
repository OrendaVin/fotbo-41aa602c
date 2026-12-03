import { useRef, useState } from 'react'
import { create } from '../../services/api.js'
import { uploadProductImage } from '../../services/sellersApi.js'
import { useAuth } from '../../store/authStore.jsx'
import { money } from '../../lib/wallet.js'

// «Банерна реклама» — замовлення рекламних банерів на сайті прямо з кабінету.
// Надсилає реальну заявку в колекцію `bannerRequests` (видиму власнику в адмінці).

const BANNER_OPTIONS = [
  {
    id: 'Головний банер',
    badge: 'Головна сторінка',
    badgeClass: 'border-primary/40 bg-primary/10 text-primary',
    pricePerWeek: 900,
    description: 'Великий рекламний блок на головній сторінці сайту.',
  },
  {
    id: 'Банер у категорії',
    badge: 'Бічні поля',
    badgeClass: 'border-secondary/35 bg-secondary/10 text-secondary',
    pricePerWeek: 500,
    description: 'Показ реклами в бічних полях сторінок каталогу та товарів.',
  },
  {
    id: 'Промоблок',
    badge: 'Нижній блок',
    badgeClass: 'border-line bg-bg text-text-muted',
    pricePerWeek: 350,
    description: 'Широкий рекламний блок у нижній частині сайту над підвалом.',
  },
]

const DURATIONS = [
  { value: '7 днів', multiplier: 1 },
  { value: '14 днів', multiplier: 2 },
  { value: '30 днів', multiplier: 4 },
]

const inputClass =
  'mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 font-sans text-sm text-text outline-none transition-colors duration-200 placeholder:text-text-muted/60 focus:border-primary/60 focus:ring-2 focus:ring-primary/15'
const labelClass = 'block font-sans text-[13px] font-bold text-text'

export default function BannersAdPanel({ onGoPayments }) {
  const { user, seller, sellerStatus } = useAuth()
  const formRef = useRef(null)
  const fileRef = useRef(null)

  const [bannerType, setBannerType] = useState(BANNER_OPTIONS[0].id)
  const [duration, setDuration] = useState(DURATIONS[0].value)
  const [campaignTitle, setCampaignTitle] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [comment, setComment] = useState('')
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(null)

  const selectedOption =
    BANNER_OPTIONS.find((item) => item.id === bannerType) || BANNER_OPTIONS[0]
  const selectedDuration =
    DURATIONS.find((item) => item.value === duration) || DURATIONS[0]
  const estimatedPrice = selectedOption.pricePerWeek * selectedDuration.multiplier

  const canUpload = Boolean(seller && sellerStatus === 'approved')

  const chooseOption = (option) => {
    setBannerType(option.id)
    setError('')
    setSubmitted(null)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleImagePick = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const url = await uploadProductImage(file)
      setImageUrl(url)
    } catch (err) {
      setError(err?.message || 'Не вдалося завантажити зображення банера')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (campaignTitle.trim().length < 3) {
      setError('Вкажіть назву рекламної кампанії (мінімум 3 символи)')
      return
    }
    const cleanLink = linkUrl.trim()
    if (!cleanLink || !/^(https?:\/\/|\/)/i.test(cleanLink)) {
      setError('Вкажіть коректне посилання (наприклад https://... або /catalog)')
      return
    }

    setSubmitting(true)
    try {
      const created = await create('bannerRequests', {
        bannerType,
        duration,
        price: estimatedPrice,
        campaignTitle: campaignTitle.trim(),
        linkUrl: cleanLink,
        imageUrl: imageUrl.trim(),
        comment: comment.trim(),
        userId: user?.id || '',
        userName: user?.name || '',
        userEmail: user?.email || '',
        status: 'pending',
      })
      setSubmitted(created)
      setCampaignTitle('')
      setLinkUrl('')
      setImageUrl('')
      setComment('')
    } catch (err) {
      setError(err?.message || 'Не вдалося надіслати заявку на банер')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-extrabold tracking-tight text-text">
          Банерна реклама
        </h2>
        <p className="mt-1 font-sans text-sm text-text-muted">
          Замовляйте рекламне місце на сайті напряму через кабінет.
        </p>
      </div>

      {/* Placement options */}
      <div className="grid gap-4 md:grid-cols-3">
        {BANNER_OPTIONS.map((option) => {
          const active = bannerType === option.id
          return (
            <div
              key={option.id}
              className={`flex flex-col justify-between rounded-2xl border bg-surface p-5 shadow-sm transition-all duration-200 ${
                active
                  ? 'border-primary ring-2 ring-primary/15'
                  : 'border-line hover:border-primary/40'
              }`}
            >
              <div>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-sans text-[11px] font-bold ${option.badgeClass}`}
                >
                  {option.badge}
                </span>
                <h3 className="mt-3 font-serif text-lg font-extrabold text-text">
                  {option.id}
                </h3>
                <p className="mt-1 font-serif text-2xl font-extrabold tabular-nums text-price">
                  {money(option.pricePerWeek)}{' '}
                  <span className="font-sans text-xs font-medium text-text-muted">/ 7 днів</span>
                </p>
                <p className="mt-2 font-sans text-[13px] leading-relaxed text-text-muted">
                  {option.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => chooseOption(option)}
                className={`mt-5 w-full rounded-xl px-4 py-2.5 font-sans text-sm font-bold transition-all duration-200 active:scale-[0.98] ${
                  active
                    ? 'bg-buy text-white hover:bg-buy-dark'
                    : 'bg-primary text-white hover:brightness-110'
                }`}
              >
                {active ? 'Обрано' : 'Замовити'}
              </button>
            </div>
          )
        })}
      </div>

      {/* Application form */}
      <div
        ref={formRef}
        className="scroll-mt-32 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
          <div>
            <h3 className="font-serif text-xl font-extrabold text-text">
              Створити заявку на банер
            </h3>
            <p className="mt-1 font-sans text-[13px] text-text-muted">
              Після перевірки адміністратор погодить макет і запустить показ на вибраний термін.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-bg px-4 py-2 text-right">
            <span className="block font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
              Орієнтовна вартість
            </span>
            <span className="font-serif text-lg font-extrabold tabular-nums text-price">
              {money(estimatedPrice)}
            </span>
          </div>
        </div>

        {submitted && (
          <div className="mt-5 rounded-xl border border-buy/30 bg-buy/10 p-4">
            <p className="font-sans text-sm font-bold text-buy">
              Заявку на банер «{submitted.campaignTitle}» надіслано!
            </p>
            <p className="mt-1 font-sans text-[13px] text-text">
              Місце: {submitted.bannerType} · Тривалість: {submitted.duration} · Орієнтовно:{' '}
              {money(submitted.price)}. Власник перевірить заявку та зв’яжеться з вами.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={labelClass}>Тип рекламного місця</span>
              <select
                value={bannerType}
                onChange={(e) => setBannerType(e.target.value)}
                className={inputClass}
              >
                {BANNER_OPTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id} ({money(item.pricePerWeek)} / 7 днів)
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelClass}>Тривалість</span>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className={inputClass}
              >
                {DURATIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.value}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelClass}>Назва рекламної кампанії</span>
              <input
                type="text"
                value={campaignTitle}
                onChange={(e) => setCampaignTitle(e.target.value)}
                placeholder="Наприклад: Осінній розпродаж електроніки"
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className={labelClass}>Посилання, куди вести банер</span>
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://... або /catalog"
                className={inputClass}
              />
            </label>
          </div>

          <div>
            <span className={labelClass}>Зображення або посилання на макет (необов’язково)</span>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="URL зображення банера або завантажте файл"
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 font-sans text-sm text-text outline-none transition-colors focus:border-primary/60 focus:ring-2 focus:ring-primary/15"
              />
              {canUpload && (
                <>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="shrink-0 rounded-xl border border-line bg-bg px-4 py-2.5 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-60"
                  >
                    {uploading ? 'Завантаження…' : 'Завантажити макет'}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleImagePick}
                    className="hidden"
                  />
                </>
              )}
            </div>
            {imageUrl && (
              <div className="mt-3 w-48 overflow-hidden rounded-xl border border-line bg-bg">
                <img src={imageUrl} alt="Макет банера" className="h-28 w-full object-cover" />
              </div>
            )}
          </div>

          <label className="block">
            <span className={labelClass}>Коментар до заявки</span>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Побажання щодо розміщення, категорія, бажані дати показу…"
              className={`${inputClass} resize-y`}
            />
          </label>

          {error && (
            <p className="rounded-xl border border-sold/30 bg-sold/10 px-4 py-3 font-sans text-sm font-medium text-sold">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting || uploading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-buy px-6 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98] disabled:opacity-60"
            >
              {submitting ? 'Надсилаємо…' : 'Створити заявку'}
            </button>
            {onGoPayments && (
              <button
                type="button"
                onClick={onGoPayments}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
              >
                Спершу поповнити баланс
              </button>
            )}
          </div>
        </form>

        <p className="mt-5 rounded-xl border border-line bg-bg/70 px-4 py-3 font-sans text-[12px] leading-relaxed text-text-muted">
          Рекламний банер проходить перевірку адміністратора перед публікацією, щоб відповідати
          правилам платформи.
        </p>
      </div>
    </div>
  )
}
