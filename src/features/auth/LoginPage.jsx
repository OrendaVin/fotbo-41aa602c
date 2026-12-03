import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import AuthShell from './AuthShell.jsx'
import AuthField from './AuthField.jsx'
import AuthClosed from './AuthClosed.jsx'
import Captcha from '../../components/ui/Captcha.jsx'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const LOGIN_RE = /^[a-zA-Z0-9._-]{3,32}$/

// Sign-in. A blocked account is refused by the server (403) and the reason is
// shown right here instead of a generic error.
// The visitor may sign in with the e-mail OR with the login they set in the
// cabinet — the server accepts either.
//
// Every attempt also has to pass the human check: the server refuses a sign-in
// without a solved challenge, counts wrong passwords per account and pauses the
// door for a quarter of an hour after five of them.
export default function LoginPage() {
  const { t } = useSiteTexts()
  const { user, loading, login } = useAuth()
  // The owner's switch: when the sign-in form is closed, this page explains it
  // instead of showing a form the server would refuse.
  const { loginEnabled, registrationEnabled, loading: settingsLoading } = useAuthSettings()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // Where to land after signing in. «Додати товар» sends a guest here with
  // ?next=…, so the action they started is not lost behind the login form.
  // Only an internal path is accepted — never an outside address.
  const rawNext = params.get('next') || ''
  const nextTo = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/account'

  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // The solved challenge travels with the request; `captchaKey` forces a new
  // question after every refused attempt, because a challenge is single-use.
  const [captcha, setCaptcha] = useState({ id: '', answer: '' })
  const [captchaKey, setCaptchaKey] = useState(0)

  useEffect(() => {
    if (!loading && user) navigate(nextTo, { replace: true })
  }, [loading, user, navigate, nextTo])

  const setField = (key) => (event) => {
    const { value } = event.target
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: '' }))
    setServerError('')
  }

  const setCaptchaValue = (next) => {
    setCaptcha(next)
    setErrors((prev) => ({ ...prev, captcha: '' }))
  }

  const validate = () => {
    const next = {}
    const identifier = form.email.trim()
    if (!EMAIL_RE.test(identifier) && !LOGIN_RE.test(identifier)) {
      next.email = t('auth.login.identifierError', 'Вкажіть пошту або логін')
    }
    if (!form.password) next.password = t('auth.login.passwordRequired', 'Введіть пароль')
    if (!captcha.id || !captcha.answer.trim()) {
      next.captcha = t('auth.captcha.required', 'Підтвердіть, що ви не робот')
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setServerError('')
    if (!validate()) return

    setSubmitting(true)
    try {
      await login({
        login: form.email.trim(),
        password: form.password,
        captchaId: captcha.id,
        captchaAnswer: captcha.answer,
      })
      navigate(nextTo, { replace: true })
    } catch (error) {
      // Whatever went wrong, the challenge is spent — show a new one.
      setCaptchaKey((key) => key + 1)
      if (error.status === 403) {
        setServerError(
          t('auth.login.blocked', 'Акаунт заблоковано. Зверніться до адміністратора.')
        )
      } else if (error.status === 429) {
        setServerError(error.message)
      } else if (error.status === 401) {
        setServerError(t('auth.login.wrong', 'Невірна пошта, логін або пароль'))
      } else {
        setServerError(error.message || t('auth.login.genericError', 'Не вдалося увійти'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  // Closed by the owner — say so plainly instead of showing a form that cannot
  // work. The catalog stays open, so the visitor is sent there.
  if (!settingsLoading && !loginEnabled) {
    return (
      <AuthShell
        badge={t('auth.login.badge', 'Вхід')}
        title={t('auth.login.title', 'Вхід в акаунт')}
        subtitle={t('auth.closed.subtitle', 'Форма входу зараз закрита адміністратором.')}
      >
        <AuthClosed
          title={t('auth.closed.loginTitle', 'Вхід тимчасово вимкнено')}
          text={t(
            'auth.closed.loginText',
            'Адміністратор закрив вхід в акаунт. Каталог і оформлення замовлення працюють як завжди — купувати можна без реєстрації.'
          )}
          actionTo="/catalog"
          actionLabel={t('auth.closed.action', 'До каталогу')}
          hint={t(
            'auth.closed.hint',
            'Якщо у вас уже є акаунт, спробуйте пізніше — доступ відкриють знову.'
          )}
        />
      </AuthShell>
    )
  }

  return (
    <AuthShell
      badge={t('auth.login.badge', 'Вхід')}
      title={t('auth.login.title', 'Вхід в акаунт')}
      subtitle={t(
        'auth.login.subtitle',
        'Увійдіть, щоб бачити свій рейтинг та історію активності.'
      )}
      footer={
        registrationEnabled ? (
          <>
            {t('auth.login.noAccount', 'Ще немає акаунта?')}{' '}
            <Link
              to={nextTo === '/account' ? '/register' : `/register?next=${encodeURIComponent(nextTo)}`}
              className="font-semibold text-primary hover:brightness-110 transition-colors duration-200"
            >
              {t('auth.login.registerLink', 'Зареєструватися')}
            </Link>
          </>
        ) : null
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <AuthField
          id="email"
          label={t('auth.field.identifier', 'Пошта або логін')}
          type="text"
          value={form.email}
          onChange={setField('email')}
          placeholder={t('auth.placeholder.identifier', 'you@example.com')}
          autoComplete="username"
          error={errors.email}
        />
        <AuthField
          id="password"
          label={t('auth.field.password', 'Пароль')}
          type="password"
          value={form.password}
          onChange={setField('password')}
          placeholder={t('auth.placeholder.password', 'Ваш пароль')}
          autoComplete="current-password"
          error={errors.password}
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
            ? t('auth.login.submitting', 'Входимо…')
            : t('auth.login.submit', 'Увійти')}
        </button>
      </form>
    </AuthShell>
  )
}
