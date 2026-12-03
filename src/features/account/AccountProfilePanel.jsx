import { useState } from 'react'
import { useAuth } from '../../store/authStore.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { formatUaPhone, uaPhoneDigits } from '../../lib/format.js'
import PresenceAvatar from '../../components/ui/PresenceAvatar.jsx'
import RatingStars from '../../components/ui/RatingStars.jsx'
import AvatarUploader from './AvatarUploader.jsx'
import SellerProfileForm from '../seller/SellerProfileForm.jsx'

// «Мій профіль» — особисті дані, аватар та (для продавців) профіль магазину.

const LOGIN_RE = /^[a-zA-Z0-9._-]{3,32}$/
const inputClass =
  'mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 font-sans text-sm text-text outline-none transition-colors duration-200 placeholder:text-text-muted/60 focus:border-primary/60 focus:ring-2 focus:ring-primary/15'
const labelClass = 'block font-sans text-[13px] font-bold text-text'

export default function AccountProfilePanel() {
  const { user, seller, sellerStatus, updateProfile } = useAuth()
  const { sellerFeaturesEnabled } = useAuthSettings()
  const { t } = useSiteTexts()

  const phoneLocked = Boolean(String(user?.phone || '').trim())
  const hasApprovedShop = Boolean(seller && sellerStatus === 'approved' && sellerFeaturesEnabled)

  const [form, setForm] = useState({
    name: user?.name || '',
    login: user?.login || '',
    phone: user?.phone ? formatUaPhone(user.phone) : '',
  })
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState(null)
  const [saving, setSaving] = useState(false)

  const set = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
    setStatus(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setStatus(null)
    const next = {}
    if (form.name.trim().length < 2) next.name = 'Вкажіть ім’я (мінімум 2 символи)'
    if (!LOGIN_RE.test(form.login.trim())) {
      next.login = '3–32 символи: латинські літери, цифри, крапка, дефіс або підкреслення'
    }
    if (!phoneLocked && uaPhoneDigits(form.phone).length !== 9) {
      next.phone = 'Вкажіть номер повністю: +380 XX XXX XX XX'
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        login: form.login.trim(),
      }
      if (!phoneLocked) payload.phone = formatUaPhone(form.phone)
      await updateProfile(payload)
      setStatus({ type: 'ok', text: 'Дані профілю збережено' })
    } catch (err) {
      setStatus({ type: 'error', text: err?.message || 'Не вдалося зберегти зміни' })
    } finally {
      setSaving(false)
    }
  }

  const displayRating =
    seller && Number(seller.rating) > 0 ? Number(seller.rating) : Number(user?.rating) || 0

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-extrabold tracking-tight text-text">
          Мій профіль
        </h2>
        <p className="mt-1 font-sans text-sm text-text-muted">
          Інформація, яку бачать інші користувачі на платформі.
        </p>
      </div>

      {/* Summary + personal form */}
      <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center gap-4 border-b border-line pb-5">
          <PresenceAvatar
            name={user?.name}
            avatarUrl={user?.avatarUrl}
            lastSeenAt={user?.lastSeenAt}
            isOnline={user?.isOnline}
            size="lg"
          />
          <div className="min-w-0">
            <h3 className="truncate font-serif text-xl font-extrabold text-text">
              {user?.name}
            </h3>
            <p className="truncate font-sans text-xs text-text-muted">
              {user?.login ? `@${user.login}` : user?.email}
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <RatingStars value={displayRating} size={14} />
              <span className="font-sans text-xs font-semibold text-text-muted">
                {displayRating > 0 ? displayRating.toFixed(1) : 'Без оцінок'}
                {seller?.reviewsCount ? ` · ${seller.reviewsCount} відгуків` : ''}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={labelClass}>Ім’я</span>
              <input
                type="text"
                value={form.name}
                onChange={set('name')}
                className={inputClass}
              />
              {errors.name && (
                <span className="mt-1 block font-sans text-xs text-sold">{errors.name}</span>
              )}
            </label>

            <label className="block">
              <span className={labelClass}>Нікнейм (логін)</span>
              <input
                type="text"
                value={form.login}
                onChange={set('login')}
                className={inputClass}
              />
              {errors.login && (
                <span className="mt-1 block font-sans text-xs text-sold">{errors.login}</span>
              )}
            </label>

            <label className="block">
              <span className={labelClass}>Телефон</span>
              {phoneLocked ? (
                <input
                  type="tel"
                  value={form.phone}
                  readOnly
                  disabled
                  className={`${inputClass} cursor-not-allowed bg-bg text-text-muted`}
                />
              ) : (
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, phone: formatUaPhone(e.target.value) }))
                    setErrors((prev) => ({ ...prev, phone: undefined }))
                    setStatus(null)
                  }}
                  placeholder="+380 67 123 45 67"
                  className={inputClass}
                />
              )}
              {errors.phone && (
                <span className="mt-1 block font-sans text-xs text-sold">{errors.phone}</span>
              )}
            </label>

            <label className="block">
              <span className={labelClass}>Email</span>
              <input
                type="email"
                value={user?.email || ''}
                readOnly
                disabled
                className={`${inputClass} cursor-not-allowed bg-bg text-text-muted`}
              />
              <span className="mt-1 block font-sans text-[11px] text-text-muted">
                Пошту та зафіксований телефон змінює лише{' '}
                <a
                  href={t('site.telegramUrl', 'https://t.me/Box_Pallet')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline-offset-2 hover:underline"
                >
                  підтримка
                </a>
                .
              </span>
            </label>
          </div>

          {status && (
            <p
              role="status"
              className={`rounded-xl border px-4 py-3 font-sans text-sm font-semibold ${
                status.type === 'ok'
                  ? 'border-buy/30 bg-buy/10 text-buy'
                  : 'border-sold/30 bg-sold/10 text-sold'
              }`}
            >
              {status.text}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-buy px-6 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98] disabled:opacity-60"
          >
            {saving ? 'Зберігаємо…' : 'Зберегти зміни'}
          </button>
        </form>
      </div>

      {/* Avatar */}
      <AvatarUploader />

      {/* Public shop profile when approved seller */}
      {hasApprovedShop && <SellerProfileForm />}
    </div>
  )
}
