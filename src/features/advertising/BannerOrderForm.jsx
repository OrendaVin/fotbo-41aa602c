// Замовлення «Тов-баннера» — одна форма для гостя й для зареєстрованого покупця.
//
// РЕЄСТРАЦІЯ НЕ ПОТРІБНА. Гостю достатньо назви (або імені), телефону, пошти,
// двох зображень, посилання й строку — цього вистачає, щоб створити замовлення з
// номером і надіслати рахунок. Покупцеві з акаунтом імʼя, телефон і пошта
// підставляються з нього самого, але лишаються редагованими: рекламу може
// замовляти й не власник акаунта — наприклад, маркетолог компанії.
//
// ЦІНУ НЕ РАХУЄ БРАУЗЕР. Форма надсилає лише СТРОК; суму, знижку й номер
// замовлення визначає сервер за прайсом і чинною акцією (POST
// /api/product-banner/orders), і саме ці числа зберігаються в замовленні. Тому
// підсумок у правій колонці — це ті самі числа, які прийшли з прайса, а не
// власна арифметика екрана.
//
// НІЧОГО НЕ АКТИВУЄТЬСЯ ТУТ. Форма створює замовлення й веде на сторінку
// оплати; банер зʼявиться на сторінках оголошень тільки після того, як власник
// підтвердить оплату в РЕКЛАМА › Замовлення реклами.
//
// ДВОКРАТНЕ НАТИСКАННЯ — ОДНЕ ЗАМОВЛЕННЯ. Кожна спроба несе `requestId`, і
// сервер повертає вже створене замовлення замість другого такого самого.
//
// ТРИ КОНТАКТИ — ОДНЕ ПРАВИЛО. Імʼя та прізвище, телефон і пошта перевіряються
// не тут, а в src/lib/contactForm.js — тим самим модулем, яким їх перевіряє
// сервер. Телефон уводиться без коду країни: «+380» стоїть підписом у рамці
// поля (src/components/ui/PhoneField.jsx), покупець вводить девʼять цифр, і
// зберігається номер уже в одному вигляді — «+380 67 123 45 67». Ці самі три
// контакти бачить власник у картці замовлення й у сповіщенні Telegram, коли
// покупець натискає «Я оплатив(ла)», тому вводити їх удруге на сторінці оплати
// не доводиться.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { createBannerOrder } from '../../services/bannerOrdersApi.js'
import {
  phoneComplete,
  phoneFromInput,
  phoneText,
  validateBuyerContacts,
} from '../../lib/contactForm.js'
import { PromoNote, PromoPrice } from '../../components/ui/PromoPrice.jsx'
import PhoneField from '../../components/ui/PhoneField.jsx'
import BannerTermPicker from './BannerTermPicker.jsx'
import BannerImageField from './BannerImageField.jsx'
import { moneyLabel } from './useBannerQuote.js'

const inputBase =
  'w-full rounded-lg border bg-bg/60 px-3 py-2 font-sans text-[14px] text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/30 focus:bg-surface focus:ring-2 focus:ring-primary/15'

const inputTone = (hasError) =>
  hasError
    ? 'border-accent/60 focus:border-accent focus:ring-accent/15'
    : 'border-line focus:border-primary'

/** «01 СТРОК І ЦІНА» — заголовок блоку рахунку (той самий ритм, що в інвойсі). */
function Section({ index, title, hint, children }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-3.5 card-lit sm:p-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-primary/25 pb-2.5">
        <span className="font-sans text-[11px] font-bold tabular-nums tracking-[0.22em] text-primary">
          {index}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-[13px] font-extrabold uppercase tracking-[0.09em] text-text sm:text-sm">
            {title}
          </h2>
          {hint ? (
            <p className="mt-0.5 font-sans text-[11px] leading-snug text-text-muted">{hint}</p>
          ) : null}
        </div>
      </div>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Field({ id, label, hint, error, required, children }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 flex items-baseline gap-1 font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted"
      >
        {label}
        {required ? <span className="text-accent">*</span> : null}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1 font-sans text-[11px] font-medium text-accent">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 font-sans text-[11px] leading-snug text-text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

/** What is wrong with the filled form — the same rules the server enforces. */
function validate(form) {
  // Контакти перевіряє спільний модуль: те саме правило діє і на сервері, тому
  // екран не може пропустити номер, який сервер відхилить.
  const contacts = validateBuyerContacts(form)
  const errors = { ...contacts.errors }

  if (!form.desktopImageUrl) {
    errors.desktopImageUrl = 'Завантажте зображення для комп’ютера — 1200 × 200 px.'
  }

  const link = String(form.targetUrl || '').trim()
  if (!link) errors.targetUrl = 'Вкажіть посилання, на яке веде баннер.'
  else if (!/^(https?:\/\/|\/(?!\/))/i.test(link)) {
    errors.targetUrl = 'Посилання має починатися з https:// або з / для сторінки сайту.'
  }

  if (!Number(form.termDays)) errors.termDays = 'Оберіть строк розміщення.'

  return errors
}

/** One key/value line of the receipt. */
function Row({ label, value, strong = false, tone = '' }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-line/70 py-1 last:border-b-0">
      <dt className="font-sans text-[10.5px] leading-tight text-text-muted">{label}</dt>
      <dd
        className={`text-right font-sans text-[11px] font-bold leading-tight tabular-nums ${
          strong ? 'text-text' : tone || 'text-text-muted'
        }`}
      >
        {value}
      </dd>
    </div>
  )
}

export default function BannerOrderForm({
  terms = [],
  loading = false,
  error = '',
  onRetry,
  user = null,
  initialTermDays = 0,
  onCreated,
}) {
  const [form, setForm] = useState(() => ({
    // З акаунта, якщо він уже відомий: покупцеві лишається перевірити, а не
    // вписувати все заново. Телефон одразу приводиться до девʼяти цифр —
    // «+380» стоїть у рамці поля, а не в значенні.
    customerName: user?.name || '',
    phone: phoneFromInput(user?.phone || user?.login || ''),
    email: user?.email || '',
    targetUrl: '',
    desktopImageUrl: '',
    mobileImageUrl: '',
    termDays: Number(initialTermDays) || 0,
  }))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const alertRef = useRef(null)

  // Один і той самий `requestId` на весь час життя форми: повторний натиск (або
  // обрив мережі й нова спроба) не створює друге замовлення — сервер віддає
  // перше.
  const requestIdRef = useRef(
    `banner-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
  )

  // Дані акаунта підставляються, щойно він став відомий, і не затирають те, що
  // покупець уже встиг вписати сам.
  useEffect(() => {
    if (!user) return
    setForm((prev) => ({
      ...prev,
      customerName: prev.customerName || user.name || '',
      phone: prev.phone || phoneFromInput(user.phone || user.login || ''),
      email: prev.email || user.email || '',
    }))
  }, [user])

  // Строк, з яким замовлення піде на сервер: обраний покупцем, а якщо він ще
  // нічого не обрав — найкоротший (і найдешевший) з прайса. Так сума видна
  // одразу, і жодного разу не показується ціна строку, який не продається.
  const selectedDays = useMemo(() => {
    const rows = Array.isArray(terms) ? terms : []
    if (rows.some((term) => term.days === Number(form.termDays))) return Number(form.termDays)
    return rows.length ? rows[0].days : 0
  }, [terms, form.termDays])

  const selected = useMemo(
    () => (Array.isArray(terms) ? terms : []).find((term) => term.days === selectedDays) || null,
    [terms, selectedDays],
  )

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
    setSubmitError('')
  }

  async function submit(event) {
    event.preventDefault()
    if (submitting) return

    const found = validate({ ...form, termDays: selectedDays })
    setErrors(found)
    if (Object.keys(found).length) {
      setSubmitError('Перевірте позначені поля — замовлення ще не створено.')
      if (alertRef.current?.scrollIntoView) {
        alertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      return
    }

    setSubmitting(true)
    setSubmitError('')
    try {
      // На сервер їдуть контакти у збережуваному вигляді: імʼя без подвійних
      // пробілів, телефон «+380 67 123 45 67», пошта малими літерами.
      const contacts = validateBuyerContacts(form).value
      const created = await createBannerOrder({
        customerName: contacts.customerName,
        phone: contacts.phone,
        email: contacts.email,
        desktopImageUrl: form.desktopImageUrl,
        mobileImageUrl: form.mobileImageUrl,
        targetUrl: form.targetUrl.trim(),
        termDays: Number(selectedDays),
        requestId: requestIdRef.current,
      })

      const order = created?.order || null
      if (!order?.orderNumber) throw new Error('Сервер не повернув номер замовлення')
      onCreated?.({ order, token: created?.accessToken || '', reused: Boolean(created?.reused) })
    } catch (err) {
      setSubmitError(err?.message || 'Не вдалося створити замовлення — спробуйте ще раз.')
      if (alertRef.current?.scrollIntoView) {
        alertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const total = selected ? selected.price : 0
  const saving = selected ? selected.saving : 0
  const base = selected ? selected.basePrice : 0

  return (
    <form onSubmit={submit} noValidate className="mt-4">
      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        {/* ── Ліва колонка: строк, банер, контакти ───────────────────────── */}
        <div className="space-y-3.5">
          <Section
            index="01"
            title="Строк і ціна"
            hint="Строки й ціни — ті, що стоять у прайсі сайту. Акція, якщо вона є, врахована в кожній сумі."
          >
            <BannerTermPicker
              terms={terms}
              value={selectedDays}
              onChange={(days) => setField('termDays', days)}
              loading={loading}
              error={error}
              onRetry={onRetry}
              disabled={submitting}
            />
            {errors.termDays ? (
              <p role="alert" className="mt-1.5 font-sans text-[11px] font-medium text-accent">
                {errors.termDays}
              </p>
            ) : null}
          </Section>

          <Section
            index="02"
            title="Зображення банера"
            hint="Дві форми одного банера: широка смуга для компʼютера й окремий блок для телефона. Без тексту дрібним шрифтом — на телефоні він не читається."
          >
            <div className="space-y-3.5">
              <BannerImageField
                id="banner-desktop"
                label="Для комп’ютера"
                sizeLabel="1200 × 200 px"
                aspectClass="aspect-[6/1]"
                value={form.desktopImageUrl}
                onChange={(url) => setField('desktopImageUrl', url)}
                required
                disabled={submitting}
                error={errors.desktopImageUrl}
                hint="Показується на екранах від 640 px — широка смуга під описом оголошення."
              />
              <BannerImageField
                id="banner-mobile"
                label="Для телефона"
                sizeLabel="600 × 300 px"
                aspectClass="aspect-[2/1]"
                value={form.mobileImageUrl}
                onChange={(url) => setField('mobileImageUrl', url)}
                disabled={submitting}
                hint="Не обовʼязково. Без цього файлу на телефоні показується зображення для компʼютера."
              />
            </div>
          </Section>

          <Section
            index="03"
            title="Посилання переходу"
            hint="Куди потрапляє відвідувач, натиснувши баннер: ваша сторінка на сайті або зовнішня адреса."
          >
            <Field
              id="banner-target"
              label="Посилання"
              required
              error={errors.targetUrl}
              hint="Наприклад: https://your-shop.com.ua/promo або /catalog/electronics"
            >
              <input
                id="banner-target"
                type="text"
                inputMode="url"
                autoComplete="url"
                placeholder="https://"
                value={form.targetUrl}
                onChange={(event) => setField('targetUrl', event.target.value)}
                aria-invalid={errors.targetUrl ? 'true' : undefined}
                className={`${inputBase} ${inputTone(Boolean(errors.targetUrl))}`}
              />
            </Field>
          </Section>

          <Section
            index="04"
            title="Контакти замовника"
            hint={
              user
                ? 'Дані взяті з вашого акаунта — їх можна змінити. На пошту прийде номер замовлення.'
                : 'Реєстрація не потрібна. На пошту прийде номер замовлення, за ним і телефоном ви завжди відкриєте його стан.'
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                id="banner-name"
                label="Ім’я та прізвище"
                required
                error={errors.customerName}
                hint="Якщо замовляєте від бізнесу — вкажіть назву компанії."
              >
                <input
                  id="banner-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Олена Коваленко або «Палети Плюс»"
                  value={form.customerName}
                  onChange={(event) => setField('customerName', event.target.value)}
                  aria-invalid={errors.customerName ? 'true' : undefined}
                  className={`${inputBase} ${inputTone(Boolean(errors.customerName))}`}
                />
              </Field>

              <Field id="banner-phone" label="Телефон" required error={errors.phone}>
                {/* Код країни — підпис у рамці: стерти його не можна, а покупець
                    вводить лише девʼять цифр. */}
                <PhoneField
                  id="banner-phone"
                  value={form.phone}
                  onChange={(next) => setField('phone', next)}
                  error={errors.phone}
                  disabled={submitting}
                  required
                  label="Телефон"
                  hint="Дев’ять цифр після +380 — наприклад, 67 123 45 67."
                />
              </Field>

              <Field
                id="banner-email"
                label="Електронна пошта"
                required
                error={errors.email}
                hint="Сюди прийде номер замовлення й рахунок."
              >
                <input
                  id="banner-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(event) => setField('email', event.target.value)}
                  aria-invalid={errors.email ? 'true' : undefined}
                  className={`${inputBase} ${inputTone(Boolean(errors.email))}`}
                />
              </Field>
            </div>

            <p className="mt-2.5 border-t border-line pt-2 font-sans text-[10.5px] leading-snug text-text-muted">
              Ці три контакти бачить власник у замовленні та в сповіщенні — тому на сторінці
              оплати їх не питають удруге.
            </p>
          </Section>
        </div>

        {/* ── Права колонка: підсумок замовлення ─────────────────────────── */}
        <aside className="lg:sticky lg:top-24">
          <div className="rounded-xl border border-line bg-surface p-3.5 card-lit sm:p-4">
            <div className="flex items-baseline justify-between gap-2 border-b border-primary/25 pb-2">
              <h2 className="font-serif text-[13px] font-extrabold uppercase tracking-[0.09em] text-text">
                Ваше замовлення
              </h2>
              <span className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                Тов-баннер
              </span>
            </div>

            <dl className="mt-2">
              <Row label="Послуга" value="Тов-баннер" strong />
              <Row label="Строк" value={selected ? selected.label : 'не обрано'} />
              <Row label="Показ" value="сторінки оголошень" />
              <Row
                label="Версії"
                value={`${form.desktopImageUrl ? 'ПК ✓' : 'ПК —'} · ${
                  form.mobileImageUrl ? 'тел. ✓' : 'тел. —'
                }`}
              />
              {/* Контакти в рахунку: покупець бачить, що саме поїде в замовлення
                  й у сповіщення власнику, ще до натискання кнопки. */}
              <Row
                label="Замовник"
                value={form.customerName.trim() || 'не вказано'}
                strong={Boolean(form.customerName.trim())}
              />
              <Row
                label="Телефон"
                value={phoneComplete(form.phone) ? phoneText(form.phone) : 'не вказано'}
                strong={phoneComplete(form.phone)}
              />
            </dl>

            <div className="mt-2.5 rounded-lg border border-line bg-bg/70 px-2.5 py-2">
              {loading ? (
                <p className="font-sans text-[11.5px] leading-snug text-text-muted">
                  Завантажуємо ціни з прайса сайту…
                </p>
              ) : selected ? (
                <>
                  <PromoPrice
                    basePrice={base}
                    price={total}
                    saving={saving}
                    size="md"
                    tone="price"
                  />
                  <PromoNote
                    title={selected.promotionTitle}
                    endsLabel={selected.endsLabel}
                    saving={saving}
                    className="mt-1"
                  />
                  <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-line pt-1.5">
                    <span className="font-sans text-[10.5px] font-bold uppercase tracking-[0.1em] text-text-muted">
                      До сплати
                    </span>
                    <span className="font-sans text-[17px] font-extrabold tabular-nums text-price">
                      {moneyLabel(total)}
                    </span>
                  </div>
                  {saving > 0 && (
                    <p className="mt-1 font-sans text-[10.5px] leading-snug text-buy">
                      Економія {moneyLabel(saving)} за акцією
                    </p>
                  )}
                </>
              ) : (
                <p className="font-sans text-[11.5px] leading-snug text-text-muted">
                  Оберіть строк розміщення — і тут зʼявиться сума до сплати.
                </p>
              )}
            </div>

            {submitError ? (
              <div
                ref={alertRef}
                role="alert"
                className="mt-2.5 rounded-lg border border-sold/30 bg-sold/[0.06] px-2.5 py-2 font-sans text-[11.5px] leading-snug text-sold"
              >
                {submitError}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting || loading}
              aria-busy={submitting || undefined}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-buy px-3 py-2.5 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 animate-spin rounded-full border-2 border-white/60 border-t-white"
                  />
                  Створюємо замовлення…
                </>
              ) : (
                <>
                  Оформити замовлення
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14" />
                    <path d="M13 6l6 6-6 6" />
                  </svg>
                </>
              )}
            </button>

            <p className="mt-2 font-sans text-[10.5px] leading-snug text-text-muted">
              Замовлення одразу отримає номер і рахунок. Банер зʼявиться на сайті після
              підтвердження оплати — і зникне сам, коли строк закінчиться.
            </p>

            <p className="mt-2 border-t border-line pt-2 font-sans text-[10.5px] leading-snug text-text-muted">
              Уже мали замовлення?{' '}
              <Link
                to="/advertising/order-status"
                className="font-bold text-primary underline decoration-primary/30 underline-offset-2 transition-colors hover:text-primary/80"
              >
                Перевірити стан за номером
              </Link>
            </p>
          </div>
        </aside>
      </div>
    </form>
  )
}
