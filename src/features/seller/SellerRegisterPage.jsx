import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import AuthField from '../auth/AuthField.jsx'
import Captcha from '../../components/ui/Captcha.jsx'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^[+()\d\s-]{7,20}$/

// Seller application (/seller/register).
//
// One form does two jobs: a guest gets an account AND submits the shop in a
// single step, a signed-in visitor only fills in the shop. Either way the shop
// starts as «на перевірці» — nothing reaches the storefront until the owner
// approves it, so the page ends by handing over to /seller/pending.
//
// Both requests behind this form are guarded by a human check, and a challenge
// is single-use: a guest therefore solves one to create the account and a fresh
// one to send the shop, which the page explains in a short notice instead of
// silently asking twice.
export default function SellerRegisterPage() {
  const { t } = useSiteTexts()
  const { user, seller, loading, register, registerSeller } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    accountName: '',
    email: '',
    password: '',
    repeat: '',
    shopName: '',
    phone: '',
    city: '',
    description: '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [captcha, setCaptcha] = useState({ id: '', answer: '' })
  const [captchaKey, setCaptchaKey] = useState(0)

  // Already applied → the status page is the only useful destination.
  useEffect(() => {
    if (!loading && seller) navigate('/seller/pending', { replace: true })
  }, [loading, seller, navigate])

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
    if (!user) {
      if (form.accountName.trim().length < 2)
        next.accountName = t('seller.register.nameError', 'Вкажіть ім’я (мінімум 2 символи)')
      if (!EMAIL_RE.test(form.email.trim()))
        next.email = t('seller.register.emailError', 'Вкажіть коректну електронну пошту')
      if (form.password.length < 6)
        next.password = t('seller.register.passwordError', 'Пароль має містити щонайменше 6 символів')
      if (form.repeat !== form.password)
        next.repeat = t('seller.register.repeatError', 'Паролі не збігаються')
    }
    if (form.shopName.trim().length < 2)
      next.shopName = t('seller.register.shopNameError', 'Вкажіть назву магазину (мінімум 2 символи)')
    if (!PHONE_RE.test(form.phone.trim()))
      next.phone = t('seller.register.phoneError', 'Вкажіть номер телефону, наприклад +380 67 123 45 67')
    if (form.city.trim().length < 2)
      next.city = t('seller.register.cityError', 'Вкажіть місто')
    if (!captcha.id || !captcha.answer.trim())
      next.captcha = t('auth.captcha.required', 'Підтвердіть, що ви не робот')
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setServerError('')
    setNotice('')
    if (!validate()) return

    setSubmitting(true)
    try {
      if (!user) {
        // Step one: the account. Its challenge is spent by this request.
        await register({
          name: form.accountName.trim(),
          email: form.email.trim(),
          password: form.password,
          captchaId: captcha.id,
          captchaAnswer: captcha.answer,
        })
        setCaptchaKey((key) => key + 1)
        setNotice(
          t(
            'seller.register.secondCheck',
            'Акаунт створено. Дайте відповідь на нове завдання — і ми надішлемо заявку магазину.'
          )
        )
        return
      }

      // Step two (or the only step for a signed-in visitor): the shop.
      await registerSeller({
        name: form.shopName.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        description: form.description.trim(),
        captchaId: captcha.id,
        captchaAnswer: captcha.answer,
      })
      navigate('/seller/pending', { replace: true })
    } catch (error) {
      // A refused attempt burns the challenge — always ask a new question.
      setCaptchaKey((key) => key + 1)
      setServerError(
        error.message || t('seller.register.genericError', 'Не вдалося надіслати заявку. Спробуйте ще раз.')
      )
    } finally {
      setSubmitting(false)
    }
  }

  const steps = [
    {
      title: t('seller.register.step1Title', 'Заявка'),
      text: t('seller.register.step1Text', 'Заповнюєте дані магазину — це займає дві хвилини.'),
    },
    {
      title: t('seller.register.step2Title', 'Перевірка'),
      text: t(
        'seller.register.step2Text',
        'Власник перевіряє магазин і телефон. Зазвичай до 24 годин.'
      ),
    },
    {
      title: t('seller.register.step3Title', 'Товари'),
      text: t(
        'seller.register.step3Text',
        'Після схвалення додаєте товари в кабінеті — кожен проходить перевірку.'
      ),
    },
    {
      title: t('seller.register.step4Title', 'Продажі'),
      text: t(
        'seller.register.step4Text',
        'Магазин з’являється в каталозі та в ленті топ-продавців, покупці пишуть у чат.'
      ),
    },
  ]

  return (
    <section className="pt-4 sm:pt-5 pb-10 bg-bg">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Signature rule + left-aligned heading */}
        <div className="w-20 h-1 bg-gradient-to-r from-primary to-secondary rounded-full shadow-sm shadow-primary/30" />
        <div className="mt-6 max-w-2xl">
          <span className="inline-block bg-primary/15 text-primary text-xs font-bold px-4 py-1.5 rounded-full mb-4 border border-primary/30 uppercase tracking-wider">
            {t('seller.register.badge', 'Продавцям')}
          </span>
          <h1 className="font-serif text-2xl sm:text-4xl md:text-5xl font-bold text-text leading-tight">
            {t('seller.register.title', 'Станьте продавцем')}
          </h1>
          <p className="mt-3 text-text-muted text-base sm:text-lg leading-relaxed">
            {t(
              'seller.register.subtitle',
              `Власний магазин на ${t('brand.name', 'сайті')}: свої товари, свій профіль із рейтингом, чат із покупцями та виплати за продані замовлення.`
            )}
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          {/* --- Application form --- */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-surface rounded-2xl border border-line shadow-lg shadow-primary/5 p-6 sm:p-8"
          >
            {!user && (
              <fieldset className="border-0 p-0 m-0">
                <legend className="font-serif text-xl font-bold text-text">
                  {t('seller.register.accountLegend', '1. Акаунт')}
                </legend>
                <p className="mt-1 text-sm text-text-muted">
                  {t(
                    'seller.register.accountHint',
                    'Акаунт потрібен, щоб ви бачили свої замовлення та повідомлення. Якщо він уже є — увійдіть, і ми пропустимо цей крок.'
                  )}
                </p>

                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <AuthField
                    id="accountName"
                    label={t('seller.register.accountName', "Ваше ім'я")}
                    value={form.accountName}
                    onChange={setField('accountName')}
                    placeholder={t('seller.register.accountNamePlaceholder', 'Олена Ковальчук')}
                    autoComplete="name"
                    error={errors.accountName}
                  />
                  <AuthField
                    id="email"
                    label={t('seller.register.email', 'Електронна пошта')}
                    type="email"
                    value={form.email}
                    onChange={setField('email')}
                    placeholder={t('seller.register.emailPlaceholder', 'you@example.com')}
                    autoComplete="email"
                    error={errors.email}
                  />
                  <AuthField
                    id="password"
                    label={t('seller.register.password', 'Пароль')}
                    type="password"
                    value={form.password}
                    onChange={setField('password')}
                    placeholder={t('seller.register.passwordPlaceholder', 'Мінімум 6 символів')}
                    autoComplete="new-password"
                    error={errors.password}
                  />
                  <AuthField
                    id="repeat"
                    label={t('seller.register.repeat', 'Повторіть пароль')}
                    type="password"
                    value={form.repeat}
                    onChange={setField('repeat')}
                    placeholder={t('seller.register.repeatPlaceholder', 'Ще раз пароль')}
                    autoComplete="new-password"
                    error={errors.repeat}
                  />
                </div>

                <p className="mt-4 text-sm text-text-muted">
                  {t('seller.register.haveAccount', 'Вже маєте акаунт?')}{' '}
                  <Link
                    to="/login"
                    className="font-semibold text-primary hover:brightness-110 transition-colors duration-200"
                  >
                    {t('seller.register.loginLink', 'Увійти')}
                  </Link>
                </p>
              </fieldset>
            )}

            <fieldset
              className={`border-0 p-0 m-0 ${!user ? 'mt-8 border-t border-line pt-8' : ''}`}
            >
              <legend className="font-serif text-xl font-bold text-text">
                {user
                  ? t('seller.register.shopLegend', 'Дані магазину')
                  : t('seller.register.shopLegendNumbered', '2. Дані магазину')}
              </legend>
              <p className="mt-1 text-sm text-text-muted">
                {t(
                  'seller.register.shopHint',
                  'Ці дані побачать покупці: назва, місто та телефон у профілі магазину.'
                )}
              </p>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <AuthField
                  id="shopName"
                  label={t('seller.register.shopName', 'Назва магазину')}
                  value={form.shopName}
                  onChange={setField('shopName')}
                  placeholder={t('seller.register.shopNamePlaceholder', 'ТехноСвіт')}
                  error={errors.shopName}
                />
                <AuthField
                  id="phone"
                  label={t('seller.register.phone', 'Телефон')}
                  type="tel"
                  value={form.phone}
                  onChange={setField('phone')}
                  placeholder={t('seller.register.phonePlaceholder', '+380 67 123 45 67')}
                  autoComplete="tel"
                  error={errors.phone}
                  hint={t('seller.register.phoneHint', 'Покупці бачать номер у вашому профілі.')}
                />
                <AuthField
                  id="city"
                  label={t('seller.register.city', 'Місто')}
                  value={form.city}
                  onChange={setField('city')}
                  placeholder={t('seller.register.cityPlaceholder', 'Київ')}
                  error={errors.city}
                />
              </div>

              <div className="mt-5">
                <label
                  htmlFor="description"
                  className="block font-sans text-sm font-semibold text-text mb-2"
                >
                  {t('seller.register.description', 'Про магазин')}
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={4}
                  value={form.description}
                  onChange={setField('description')}
                  placeholder={t(
                    'seller.register.descriptionPlaceholder',
                    'Що ви продаєте, звідки товар, скільки часу працюєте…'
                  )}
                  className="w-full rounded-xl bg-bg/60 border border-black/10 px-4 py-3 text-text placeholder:text-text-muted/60 outline-none transition-all duration-200 focus:border-primary/60 focus:ring-2 focus:ring-primary/25 resize-y"
                />
                <p className="mt-2 text-sm text-text-muted">
                  {t('seller.register.descriptionHint', 'Необов’язково, але покупці довіряють більше.')}
                </p>
              </div>
            </fieldset>

            {notice && (
              <div
                role="status"
                className="mt-6 rounded-xl border border-buy/40 bg-buy/10 px-4 py-3 text-sm text-buy"
              >
                {notice}
              </div>
            )}

            <div className="mt-6">
              <Captcha
                value={captcha}
                onChange={setCaptchaValue}
                refreshKey={captchaKey}
                error={errors.captcha}
                disabled={submitting}
                hint={
                  user
                    ? 'Одна відповідь — і заявка піде на перевірку власнику.'
                    : 'Спершу створюємо акаунт, потім — заявку магазину.'
                }
              />
            </div>

            {serverError && (
              <div
                role="alert"
                className="mt-6 rounded-xl border border-sold/40 bg-sold/10 px-4 py-3 text-sm text-sold"
              >
                {serverError}
              </div>
            )}

            <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 bg-primary text-white font-sans font-semibold px-7 py-3.5 rounded-xl hover:brightness-110 active:scale-[.98] transition-all duration-200 shadow-lg shadow-primary/30 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting
                  ? t('seller.register.submitting', 'Надсилаємо заявку…')
                  : t('seller.register.submit', 'Надіслати заявку')}
              </button>
              <p className="text-sm text-text-muted">
                {t(
                  'seller.register.consent',
                  'Надсилаючи заявку, ви погоджуєтесь на перевірку даних магазину.'
                )}
              </p>
            </div>
          </form>

          {/* --- How it works --- */}
          <aside className="bg-surface rounded-2xl border border-line shadow-lg shadow-primary/5 p-6 lg:sticky lg:top-28">
            <h2 className="font-serif text-xl font-bold text-text">
              {t('seller.register.howTitle', 'Як це працює')}
            </h2>
            <ol className="mt-5 space-y-5">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 border border-primary/25 font-sans text-xs font-bold text-primary">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-sans text-sm font-semibold text-text">{step.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-text-muted">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-6 rounded-xl border border-line bg-bg/60 p-4">
              <p className="font-sans text-xs font-bold uppercase tracking-[0.12em] text-text-muted">
                {t('seller.register.freeLabel', 'Безкоштовно')}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-text-muted">
                {t(
                  'seller.register.freeText',
                  'Реєстрація магазину та розміщення товарів нічого не коштують.'
                )}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
