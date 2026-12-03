// ── КОНТАКТИ ПОКУПЦЯ — одні правила для форми, сервера й Telegram ──────────
//
// Рекламне замовлення тримається на трьох контактах: імʼя та прізвище, телефон і
// пошта. Ці три поля є в формі, вони ж лягають у замовлення, з них же власник
// бачить, кому телефонувати, і вони ж їдуть у сповіщення Telegram, коли покупець
// натискає «Я оплатив(ла)». Тому правило «який телефон вважається повним» і
// «який текст помилки показати» живе ОДНЕ — тут.
//
// ЧОМУ +380 — ЦЕ НЕ ПОЛЕ, А ПІДПИС. Покупець вводить лише девʼять цифр після
// коду країни: «67 123 45 67». Префікс стоїть окремим підписом у рамці поля
// (src/components/ui/PhoneField.jsx), тому його не можна стерти, він не буває
// «380» без плюса і номер не зберігається у трьох різних виглядах. Усе, що
// приходить у поле — вставлений номер із кодом, номер із дужками, номер із
// нулем попереду — приводиться до тих самих девʼяти цифр.
//
// ФУНКЦІЇ ЧИСТІ. Тут немає ні fetch, ні React, ні запису в базу: модуль читають
// і браузер (форма замовлення), і сервер (server-product-banner-orders.js,
// src/lib/bannerOrder.js), тому «номер повний» означає одне й те саме з обох
// боків — і покупець не отримує протилежних відповідей від екрана й сервера.

import { formatUaPhone, uaPhoneDigits } from './format.js'

/** Код країни, який стоїть у рамці поля й не редагується. */
export const PHONE_PREFIX = '+380'

/** Скільки цифр покупець вводить після префікса. */
export const PHONE_DIGITS = 9

/** Межі текстових полів — ті самі, що приймає сервер. */
export const NAME_MIN = 2
export const NAME_MAX = 120
export const EMAIL_MAX = 160

/** Формат пошти. Одна перевірка на весь проєкт (форми, пошук замовлення, API). */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/

/** Тексти помилок — їх читає покупець, тому вони людські, а не технічні. */
export const CONTACT_ERRORS = {
  customerName: 'Вкажіть ім’я та прізвище — щонайменше 2 літери.',
  phone: 'Номер неповний: після +380 має бути 9 цифр — наприклад, 67 123 45 67.',
  email: 'Вкажіть пошту у форматі name@example.com — на неї прийде номер замовлення.',
}

// ---------------------------------------------------------------------------
// Телефон
// ---------------------------------------------------------------------------

/**
 * Девʼять цифр номера — з будь-якого запису: «+380 67 123 45 67»,
 * «380671234567», «(067) 123-45-67», «67 123 45 67». Зайве відкидається,
 * тому вставити номер із сайту банку так само легко, як набрати руками.
 */
export const phoneDigits = (value) => uaPhoneDigits(value)

/** «67 123 45 67» — те, що видно в полі (без префікса). */
export function phoneEntry(value) {
  return formatUaPhone(value).slice(PHONE_PREFIX.length).trim()
}

/** «+380 67 123 45 67» — те, що зберігається в замовленні. Порожньо — «». */
export function phoneText(value) {
  const digits = phoneDigits(value)
  return digits && digits.length === PHONE_DIGITS ? formatUaPhone(digits) : ''
}

/**
 * Будь-який ввід або вставка → номер у тому вигляді, у якому його тримає поле:
 * «+380 67 123 45» поки покупець не доїхав до девʼятої цифри, «+380 67 123 45
 * 67» коли доїхав, і '' коли не введено нічого. Поля без префікса тут немає —
 * «+380» стоїть у рамці, тому обрізати його нічим.
 */
export function phoneFromInput(text) {
  const digits = phoneDigits(text)
  return digits ? formatUaPhone(digits) : ''
}

/** Чи є в номері всі девʼять цифр (тобто чи його можна зберігати). */
export const phoneComplete = (value) => phoneDigits(value).length === PHONE_DIGITS

/** Скільки цифр ще бракує — для підказки «ще 2 цифри» під полем. */
export const phoneDigitsLeft = (value) =>
  Math.max(0, PHONE_DIGITS - phoneDigits(value).length)

/** `tel:` для кнопки «подзвонити» в панелі — завжди з кодом країни. */
export function phoneTelHref(value) {
  const digits = phoneDigits(value)
  return digits ? `tel:+380${digits}` : ''
}

/** Помилка телефону, або '' — коли номер повний. */
export function validateBuyerPhone(value) {
  return phoneComplete(value) ? '' : CONTACT_ERRORS.phone
}

// ---------------------------------------------------------------------------
// Імʼя та пошта
// ---------------------------------------------------------------------------

/**
 * «Імʼя та прізвище» — або назва компанії, якщо рекламу замовляє бізнес.
 * Пробіли з країв і подвійні всередині збираються в один, довжина обрізається
 * так само, як на сервері.
 */
export function normalizeBuyerName(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX)
}

/** Помилка імені, або ''. Сама пунктуація іменем не вважається. */
export function validateBuyerName(value) {
  const name = normalizeBuyerName(value)
  if (name.length < NAME_MIN) return CONTACT_ERRORS.customerName
  if (!/\p{L}/u.test(name)) return CONTACT_ERRORS.customerName
  return ''
}

/** Пошта в одному вигляді: без пробілів, малими літерами («Іван@Example.com» =
 *  «ivan@example.com» — інакше пошук замовлення не знайде його ж лист). */
export function normalizeBuyerEmail(value) {
  return String(value ?? '').trim().toLowerCase().slice(0, EMAIL_MAX)
}

/** Помилка пошти, або ''. */
export function validateBuyerEmail(value) {
  return EMAIL_RE.test(normalizeBuyerEmail(value)) ? '' : CONTACT_ERRORS.email
}

// ---------------------------------------------------------------------------
// Три контакти разом — те, що бачить і форма, і сервер
// ---------------------------------------------------------------------------

/**
 * Запис форми (або тіло запиту, або рядок замовлення) → три контакти у
 * збережуваному вигляді, або перша помилка.
 *
 * `errors` підписані тими самими ключами, що й поля форми (`customerName`,
 * `phone`, `email`), тому екран підсвічує рівно те поле, яке треба виправити, а
 * `error` — одне речення для відповіді API.
 */
export function validateBuyerContacts(record = {}) {
  const source = record || {}
  const customerName = normalizeBuyerName(source.customerName ?? source.name)
  const phone = phoneText(source.phone)
  const email = normalizeBuyerEmail(source.email)

  const errors = {}
  const nameError = validateBuyerName(customerName)
  if (nameError) errors.customerName = nameError
  const phoneError = validateBuyerPhone(source.phone)
  if (phoneError) errors.phone = phoneError
  const emailError = validateBuyerEmail(email)
  if (emailError) errors.email = emailError

  const first = ['customerName', 'phone', 'email'].find((key) => errors[key]) || ''

  return {
    ok: !first,
    error: first ? errors[first] : '',
    errors,
    value: { customerName, phone, email },
  }
}

// ---------------------------------------------------------------------------
// Як контакти друкуються — панель, лист, Telegram
// ---------------------------------------------------------------------------

/**
 * Три рядки «Замовник / Телефон / Пошта».
 *
 * Їх друкує і картка замовлення в панелі, і повідомлення Telegram про натиснуте
 * «Я оплатив(ла)»: власник бачить у сповіщенні рівно те саме, що в панелі, і
 * може подзвонити покупцеві, не відкриваючи нічого.
 */
export function buyerContactLines(record = {}) {
  const source = record || {}
  const name = normalizeBuyerName(source.customerName ?? source.name) || 'не вказано'
  const phone = phoneText(source.phone) || String(source.phone ?? '').trim() || 'не вказано'
  const email = normalizeBuyerEmail(source.email) || 'не вказано'
  return [`Замовник: ${name}`, `Телефон: ${phone}`, `Пошта: ${email}`]
}

/**
 * Ті самі три контакти як поля картки: підпис, значення й посилання, яке
 * справді працює (`tel:` для дзвінка, `mailto:` для листа).
 */
export function buyerContactRows(record = {}) {
  const source = record || {}
  const phone = phoneText(source.phone)
  const email = normalizeBuyerEmail(source.email)
  return [
    {
      id: 'name',
      label: 'Замовник',
      value: normalizeBuyerName(source.customerName ?? source.name),
      href: '',
    },
    { id: 'phone', label: 'Телефон', value: phone, href: phoneTelHref(phone) },
    { id: 'email', label: 'Пошта', value: email, href: email ? `mailto:${email}` : '' },
  ]
}

export default validateBuyerContacts
