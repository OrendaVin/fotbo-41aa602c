import { useState } from 'react'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { formatUaPhone, uaPhoneDigits } from '../../lib/format.js'
import AvatarUploader from './AvatarUploader.jsx'

// "Налаштування" — the visitor edits their own account.
// Login, name and password are editable. The e-mail and the phone are given ONCE,
// at registration, and are locked afterwards: only support changes them, and the
// server refuses both (403) — the read-only fields here are only a courtesy.
// Every save goes through the real API and the header/profile update instantly.

const LOGIN_RE = /^[a-zA-Z0-9._-]{3,32}$/

const inputClass =
  'w-full rounded-xl bg-bg/60 border px-4 py-3 text-text placeholder:text-text-muted/60 outline-none transition-all duration-200 focus:ring-2'

function Field({ id, label, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="block font-sans text-sm font-semibold text-text mb-2">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-2 text-sm text-secondary">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-2 text-sm text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export default function AccountSettings() {
  const { user, updateProfile } = useAuth()
  const { t } = useSiteTexts()

  // A phone that is already on the account is locked for good. Only an account
  // created before the phone was asked for may fill it in — once.
  const phoneLocked = Boolean(String(user?.phone || '').trim())
  const supportUrl = t('site.telegramUrl', 'https://t.me/Box_Pallet')

  const [form, setForm] = useState({
    login: user?.login || '',
    name: user?.name || '',
    phone: user?.phone ? formatUaPhone(user.phone) : '',
    currentPassword: '',
    newPassword: '',
    repeatPassword: '',
  })
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState(null) // { type: 'ok' | 'error', text }
  const [saving, setSaving] = useState(false)

  const set = (key) => (event) => {
    const { value } = event.target
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
    setStatus(null)
  }

  const validate = () => {
    const next = {}
    if (!LOGIN_RE.test(form.login.trim())) {
      next.login = t(
        'account.settings.loginError',
        '3–32 символи: латинські літери, цифри, крапка, дефіс або підкреслення'
      )
    }
    if (form.name.trim().length < 2) {
      next.name = t('account.settings.nameError', 'Вкажіть ім’я (мінімум 2 символи)')
    }
    const phoneDigits = uaPhoneDigits(form.phone)
    if (!phoneLocked && phoneDigits.length !== 9) {
      next.phone = t(
        'account.settings.phoneError',
        'Вкажіть номер повністю: +380 XX XXX XX XX'
      )
    }
    if (form.newPassword || form.repeatPassword) {
      if (form.newPassword.length < 6) {
        next.newPassword = t(
          'account.settings.passwordError',
          'Новий пароль має містити щонайменше 6 символів'
        )
      } else if (form.newPassword !== form.repeatPassword) {
        next.repeatPassword = t('account.settings.repeatError', 'Паролі не збігаються')
      }
      if (!form.currentPassword) {
        next.currentPassword = t(
          'account.settings.currentRequired',
          'Введіть поточний пароль, щоб змінити його'
        )
      }
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setStatus(null)
    if (!validate()) return

    setSaving(true)
    try {
      const payload = {
        login: form.login.trim(),
        name: form.name.trim(),
      }
      // The phone travels only while it is still empty on the account — after
      // that the server refuses any change to it.
      if (!phoneLocked) payload.phone = formatUaPhone(form.phone)
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword
        payload.newPassword = form.newPassword
      }
      await updateProfile(payload)
      setForm((prev) => ({
        ...prev,
        currentPassword: '',
        newPassword: '',
        repeatPassword: '',
      }))
      setStatus({
        type: 'ok',
        text: t('account.settings.saved', 'Зміни збережено'),
      })
    } catch (error) {
      setStatus({
        type: 'error',
        text: error?.message || t('account.settings.saveError', 'Не вдалося зберегти зміни'),
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Profile photo first: it is what buyers and sellers see in the chat,
          and it accepts an animated GIF. */}
      <AvatarUploader />

      <div className="bg-surface rounded-2xl border border-black/10 shadow-lg shadow-primary/5 p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 shrink-0 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.14.36.44.65.8.79H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </span>
        <div>
          <h2 className="font-serif text-xl font-bold text-text">
            {t('account.settings.title', 'Налаштування')}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            {t(
              'account.settings.subtitle',
              'Змініть логін, ім’я або пароль. Пошту й телефон змінює лише служба підтримки.'
            )}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            id="settings-login"
            label={t('account.settings.login', 'Логін')}
            error={errors.login}
            hint={t('account.settings.loginHint', 'Ним можна входити на сайт замість пошти')}
          >
            <input
              id="settings-login"
              name="settings-login"
              type="text"
              value={form.login}
              onChange={set('login')}
              autoComplete="username"
              placeholder={t('account.settings.loginPlaceholder', 'my-login')}
              aria-invalid={errors.login ? 'true' : undefined}
              className={`${inputClass} ${
                errors.login
                  ? 'border-secondary/70 focus:border-secondary focus:ring-secondary/30'
                  : 'border-black/10 focus:border-primary/60 focus:ring-primary/25'
              }`}
            />
          </Field>

          <Field id="settings-name" label={t('account.settings.name', 'Ім’я')} error={errors.name}>
            <input
              id="settings-name"
              name="settings-name"
              type="text"
              value={form.name}
              onChange={set('name')}
              autoComplete="name"
              placeholder={t('account.settings.namePlaceholder', 'Ваше ім’я')}
              aria-invalid={errors.name ? 'true' : undefined}
              className={`${inputClass} ${
                errors.name
                  ? 'border-secondary/70 focus:border-secondary focus:ring-secondary/30'
                  : 'border-black/10 focus:border-primary/60 focus:ring-primary/25'
              }`}
            />
          </Field>

          <Field
            id="settings-phone"
            label={t('account.settings.phone', 'Телефон')}
            error={errors.phone}
            hint={
              phoneLocked
                ? t(
                    'account.settings.phoneLockedHint',
                    'Телефон змінює лише служба підтримки — напишіть нам у Telegram'
                  )
                : t(
                    'account.settings.phoneOnceHint',
                    'Вкажіть номер зараз: після збереження змінити його можна лише через підтримку'
                  )
            }
          >
            {phoneLocked ? (
              <div className="relative">
                <input
                  id="settings-phone"
                  name="settings-phone"
                  type="tel"
                  value={form.phone}
                  readOnly
                  disabled
                  aria-describedby="settings-phone-hint"
                  className="w-full rounded-xl bg-bg/30 border border-black/10 px-4 py-3 pr-11 text-text-muted cursor-not-allowed outline-none"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted/70">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
              </div>
            ) : (
              <input
                id="settings-phone"
                name="settings-phone"
                type="tel"
                value={form.phone}
                onChange={(event) => {
                  const value = formatUaPhone(event.target.value)
                  setForm((prev) => ({ ...prev, phone: value }))
                  setErrors((prev) => ({ ...prev, phone: undefined }))
                  setStatus(null)
                }}
                autoComplete="tel"
                placeholder={t('account.settings.phonePlaceholder', '+380 67 123 45 67')}
                aria-invalid={errors.phone ? 'true' : undefined}
                className={`${inputClass} ${
                  errors.phone
                    ? 'border-secondary/70 focus:border-secondary focus:ring-secondary/30'
                    : 'border-black/10 focus:border-primary/60 focus:ring-primary/25'
                }`}
              />
            )}
          </Field>

          {/* E-mail — read-only on purpose: only support changes it. */}
          <Field
            id="settings-email"
            label={t('account.settings.email', 'Електронна пошта')}
            hint={t(
              'account.settings.emailHint',
              'Пошту змінює лише служба підтримки — напишіть нам у Telegram'
            )}
          >
            <div className="relative">
              <input
                id="settings-email"
                name="settings-email"
                type="email"
                value={user?.email || ''}
                readOnly
                disabled
                aria-describedby="settings-email-hint"
                className="w-full rounded-xl bg-bg/30 border border-black/10 px-4 py-3 pr-11 text-text-muted cursor-not-allowed outline-none"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted/70">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
            </div>
          </Field>
        </div>

        {/* Password block */}
        <div className="rounded-xl border border-black/10 bg-bg/40 p-5">
          <h3 className="font-serif text-lg font-bold text-text">
            {t('account.settings.passwordTitle', 'Зміна пароля')}
          </h3>
          <p className="mt-1 text-sm text-text-muted">
            {t(
              'account.settings.passwordHint',
              'Заповніть, лише якщо хочете змінити пароль. Інакше залиште поля порожніми.'
            )}
          </p>

          <div className="mt-4 grid gap-5 sm:grid-cols-3">
            <Field
              id="settings-current-password"
              label={t('account.settings.currentPassword', 'Поточний пароль')}
              error={errors.currentPassword}
            >
              <input
                id="settings-current-password"
                name="settings-current-password"
                type="password"
                value={form.currentPassword}
                onChange={set('currentPassword')}
                autoComplete="current-password"
                placeholder={t('account.settings.passwordPlaceholder', '••••••')}
                aria-invalid={errors.currentPassword ? 'true' : undefined}
                className={`${inputClass} ${
                  errors.currentPassword
                    ? 'border-secondary/70 focus:border-secondary focus:ring-secondary/30'
                    : 'border-black/10 focus:border-primary/60 focus:ring-primary/25'
                }`}
              />
            </Field>

            <Field
              id="settings-new-password"
              label={t('account.settings.newPassword', 'Новий пароль')}
              error={errors.newPassword}
            >
              <input
                id="settings-new-password"
                name="settings-new-password"
                type="password"
                value={form.newPassword}
                onChange={set('newPassword')}
                autoComplete="new-password"
                placeholder={t('account.settings.passwordPlaceholder', '••••••')}
                aria-invalid={errors.newPassword ? 'true' : undefined}
                className={`${inputClass} ${
                  errors.newPassword
                    ? 'border-secondary/70 focus:border-secondary focus:ring-secondary/30'
                    : 'border-black/10 focus:border-primary/60 focus:ring-primary/25'
                }`}
              />
            </Field>

            <Field
              id="settings-repeat-password"
              label={t('account.settings.repeatPassword', 'Повторіть пароль')}
              error={errors.repeatPassword}
            >
              <input
                id="settings-repeat-password"
                name="settings-repeat-password"
                type="password"
                value={form.repeatPassword}
                onChange={set('repeatPassword')}
                autoComplete="new-password"
                placeholder={t('account.settings.passwordPlaceholder', '••••••')}
                aria-invalid={errors.repeatPassword ? 'true' : undefined}
                className={`${inputClass} ${
                  errors.repeatPassword
                    ? 'border-secondary/70 focus:border-secondary focus:ring-secondary/30'
                    : 'border-black/10 focus:border-primary/60 focus:ring-primary/25'
                }`}
              />
            </Field>
          </div>
        </div>

        {status && (
          <p
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-semibold border ${
              status.type === 'ok'
                ? 'bg-primary/10 border-primary/30 text-primary'
                : 'bg-secondary/10 border-secondary/30 text-secondary'
            }`}
          >
            {status.text}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 bg-primary text-white font-sans font-bold px-6 py-3 rounded-xl hover:brightness-110 active:scale-95 transition-all duration-200 shadow-lg shadow-primary/30 disabled:opacity-60 disabled:active:scale-100"
          >
            {saving
              ? t('account.settings.saving', 'Зберігаємо…')
              : t('account.settings.save', 'Зберегти зміни')}
          </button>
          <p className="text-xs text-text-muted">
            {t(
              'account.settings.footnote',
              'Зміни застосовуються одразу після збереження.'
            )}
          </p>
        </div>
      </form>

      {/* The one way to change a locked e-mail or phone: support. A real link,
          not a dead note — the visitor can act on it right here. */}
      <div className="mt-6 rounded-xl border border-primary/25 bg-primary/5 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 shrink-0 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </span>
            <div>
              <p className="font-sans text-sm font-bold text-text">
                {t('account.settings.supportTitle', 'Потрібно змінити пошту або телефон?')}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-text-muted">
                {t(
                  'account.settings.supportText',
                  'Ці дані фіксуються при реєстрації, щоб ніхто сторонній не міг перевести акаунт на іншу адресу. Напишіть у підтримку з поточної пошти — ми змінимо їх після перевірки.'
                )}
              </p>
            </div>
          </div>
          <a
            href={supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-sans text-sm font-bold text-white shadow-lg shadow-primary/25 transition-all duration-200 hover:brightness-110 active:scale-95"
          >
            {t('account.settings.supportAction', 'Написати в підтримку')}
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </a>
        </div>
      </div>
      </div>
    </div>
  )
}
