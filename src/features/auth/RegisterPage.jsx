import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import AuthShell from './AuthShell.jsx'
import AuthField from './AuthField.jsx'
import AuthClosed from './AuthClosed.jsx'
import Captcha from '../../components/ui/Captcha.jsx'
import { formatUaPhone, uaPhoneDigits } from '../../lib/format.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// How hard the password would be to guess. Not a rule — the server only
// requires six characters — but a hint that pushes towards a longer one.
function passwordStrength(password) {
  if (!password) return null
  let score = 0
  if (password.length >= 6) score += 1
  if (password.length >= 10) score += 1
  if (/[a-zа-яіїєґ]/.test(password) && /[A-ZА-ЯІЇЄҐ]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^\w\s]/.test(password)) score += 1
  if (score <= 2) return { level: 1, label: 'Слабкий пароль', tone: 'bg-sold', text: 'text-sold' }
  if (score <= 3) return { level: 2, label: 'Середній пароль', tone: 'bg-primary', text: 'text-primary' }
  return { level: 3, label: 'Надійний пароль', tone: 'bg-buy', text: 'text-buy' }
}

// Registration. The account is active immediately — no e-mail confirmation —
// and the visitor lands straight in their personal account.
// A human check stands in front of the form, so a script cannot create accounts
// in bulk; the server also caps registrations per address.
export default function RegisterPage() {
  const { t } = useSiteTexts()
  const { user, loading, register } = useAuth()
  // The owner's switch: a closed registration form is explained, not shown.
  const { registrationEnabled, loginEnabled, loading: settingsLoading } = useAuthSettings()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // A guest who pressed «Додати товар» arrives here with ?next=… — after the
  // account is created they continue where they started. Internal paths only.
  const rawNext = params.get('next') || ''
  const nextTo = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/account'

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', repeat: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [captcha, setCaptcha] = useState({ id: '', answer: '' })
  const [captchaKey, setCaptchaKey] = useState(0)

  // Already signed in → the account page is the only sensible destination.
  useEffect(() => {
    if (!loading && user) navigate(nextTo, { replace: true })
  }, [loading, user, navigate, nextTo])

  const setField = (key) => (event) => {
    const { value } = event.target
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: '' }))
    setServerError('')
  }

  // The phone keeps its +380 prefix while the visitor types, so it can never be
  // saved in a broken shape.
  const setPhone = (event) => {
    const value = formatUaPhone(event.target.value)
    setForm((prev) => ({ ...prev, phone: value }))
    setErrors((prev) => ({ ...prev, phone: '' }))
    setServerError('')
  }

  const setCaptchaValue = (next) => {
    setCaptcha(next)
    setErrors((prev) => ({ ...prev, captcha: '' }))
  }

  const validate = () => {
    const next = {}
    if (form.name.trim().length < 2)
      next.name = t('auth.register.nameError', 'Вкажіть ім’я (мінімум 2 символи)')
    if (!EMAIL_RE.test(form.email.trim()))
      next.email = t('auth.register.emailError', 'Вкажіть коректну електронну пошту')
    // The phone is asked for here and nowhere else: after the account is created
    // it is locked, so it has to be right the first time.
    if (uaPhoneDigits(form.phone).length !== 9)
      next.phone = t(
        'auth.register.phoneError',
        'Вкажіть номер повністю: +380 XX XXX XX XX'
      )
    if (form.password.length < 6)
      next.password = t('auth.register.passwordError', 'Пароль має містити щонайменше 6 символів')
    if (form.repeat !== form.password)
      next.repeat = t('auth.register.repeatError', 'Паролі не збігаються')
    if (!captcha.id || !captcha.answer.trim())
      next.captcha = t('auth.captcha.required', 'Підтвердіть, що ви не робот')
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setServerError('')
    if (!validate()) return

    setSubmitting(true)
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: formatUaPhone(form.phone),
        password: form.password,
        captchaId: captcha.id,
        captchaAnswer: captcha.answer,
      })
      navigate(nextTo, { replace: true })
    } catch (error) {
      // The challenge is spent on any attempt — ask a new question.
      setCaptchaKey((key) => key + 1)
      setServerError(error.message || t('auth.register.genericError', 'Не вдалося створити акаунт'))
    } finally {
      setSubmitting(false)
    }
  }

  const strength = passwordStrength(form.password)

  // Closed by the owner — no form, just the reason and the way back.
  if (!settingsLoading && !registrationEnabled) {
    return (
      <AuthShell
        badge={t('auth.register.badge', 'Реєстрація')}
        title={t('auth.register.title', 'Створіть акаунт')}
        subtitle={t('auth.closed.subtitle', 'Форма входу зараз закрита адміністратором.')}
      >
        <AuthClosed
          title={t('auth.closed.registerTitle', 'Реєстрацію тимчасово вимкнено')}
          text={t(
            'auth.closed.registerText',
            'Адміністратор закрив створення нових акаунтів. Каталог і оформлення замовлення працюють як завжди — купувати можна без реєстрації.'
          )}
          actionTo="/catalog"
          actionLabel={t('auth.closed.action', 'До каталогу')}
          hint={
            loginEnabled
              ? t('auth.closed.registerHint', 'Якщо у вас уже є акаунт, увійдіть на сторінці входу.')
              : t('auth.closed.hint', 'Якщо у вас уже є акаунт, спробуйте пізніше — доступ відкриють знову.')
          }
        />
      </AuthShell>
    )
  }

  return (
    <AuthShell
      badge={t('auth.register.badge', 'Реєстрація')}
      title={t('auth.register.title', 'Створіть акаунт')}
      subtitle={t(
        'auth.register.subtitle',
        'Акаунт активується одразу — без підтвердження поштою. У ньому ви бачите свій рейтинг та історію.'
      )}
      footer={
        loginEnabled ? (
          <>
            {t('auth.register.haveAccount', 'Вже маєте акаунт?')}{' '}
            <Link
              to={nextTo === '/account' ? '/login' : `/login?next=${encodeURIComponent(nextTo)}`}
              className="font-semibold text-primary hover:brightness-110 transition-colors duration-200"
            >
              {t('auth.register.loginLink', 'Увійти')}
            </Link>
          </>
        ) : null
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <AuthField
          id="name"
          label={t('auth.field.name', "Ім'я")}
          value={form.name}
          onChange={setField('name')}
          placeholder={t('auth.placeholder.name', 'Олена Ковальчук')}
          autoComplete="name"
          error={errors.name}
        />
        <AuthField
          id="email"
          label={t('auth.field.email', 'Електронна пошта')}
          type="email"
          value={form.email}
          onChange={setField('email')}
          placeholder={t('auth.placeholder.email', 'you@example.com')}
          autoComplete="email"
          error={errors.email}
        />
        <AuthField
          id="phone"
          label={t('auth.field.phone', 'Телефон')}
          type="tel"
          value={form.phone}
          onChange={setPhone}
          placeholder={t('auth.placeholder.phone', '+380 67 123 45 67')}
          autoComplete="tel"
          error={errors.phone}
          hint={t(
            'auth.register.phoneHint',
            'Пошту й телефон після реєстрації змінити не можна — лише через службу підтримки. Перевірте їх.'
          )}
        />
        <AuthField
          id="password"
          label={t('auth.field.password', 'Пароль')}
          type="password"
          value={form.password}
          onChange={setField('password')}
          placeholder={t('auth.placeholder.passwordNew', 'Мінімум 6 символів')}
          autoComplete="new-password"
          error={errors.password}
        />

        {strength && !errors.password && (
          <div className="-mt-2">
            <div className="flex gap-1.5" aria-hidden="true">
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${
                    step <= strength.level ? strength.tone : 'bg-line'
                  }`}
                />
              ))}
            </div>
            <p className={`mt-1.5 text-sm ${strength.text}`} aria-live="polite">
              {strength.label}
            </p>
          </div>
        )}

        <AuthField
          id="repeat"
          label={t('auth.field.repeat', 'Повторіть пароль')}
          type="password"
          value={form.repeat}
          onChange={setField('repeat')}
          placeholder={t('auth.placeholder.passwordRepeat', 'Ще раз пароль')}
          autoComplete="new-password"
          error={errors.repeat}
        />

        <Captcha
          value={captcha}
          onChange={setCaptchaValue}
          refreshKey={captchaKey}
          error={errors.captcha}
          disabled={submitting}
        />

        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-sold/40 bg-sold/10 px-4 py-3 text-sm text-sold"
          >
            {serverError}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 bg-primary text-white font-sans font-semibold px-6 py-3.5 rounded-xl hover:brightness-110 active:scale-[.98] transition-all duration-200 shadow-lg shadow-primary/30 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting
            ? t('auth.register.submitting', 'Створюємо акаунт…')
            : t('auth.register.submit', 'Зареєструватися')}
        </button>
      </form>

      {/* A buyer account is the first step of selling too — the seller form
          creates the account itself, so this is a shortcut, not a detour. */}
      <div className="mt-6 rounded-xl border border-line bg-bg/60 p-4">
        <p className="font-sans text-sm font-semibold text-text">
          {t('auth.register.sellerTitle', `Хочете продавати на ${t('brand.name', 'сайті')}?`)}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-text-muted">
          {t(
            'auth.register.sellerText',
            'Заявка продавця створює акаунт і магазин одразу — власник перевірить дані та відкриє кабінет.'
          )}
        </p>
        <Link
          to="/seller/register"
          className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:gap-3 transition-all duration-200"
        >
          {t('auth.register.sellerLink', 'Стати продавцем')}
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </Link>
      </div>
    </AuthShell>
  )
}
