// Automatic screening of a new listing — ONE pure module.
//
// The server calls `screenListing()` when a seller submits a product and decides
// the moderation status from the answer; the sell form calls the same functions
// to show a hint under the field while the seller types. Because both sides
// import this file, the form can never promise something the server disagrees
// with.
//
// Nothing here touches React, fetch or the database: it is rules only.
//
// The rule of thumb is «підозріле — не відмовляємо, а показуємо адміністратору».
// A clean listing publishes immediately; anything that looks like a fake contact
// or a mash of letters is saved as `pending_review` with human-readable reasons
// and waits for the owner's decision in the admin panel.

// --- Moderation vocabulary -------------------------------------------------

export const MODERATION = {
  // A seller submitted it and the automatic check found nothing wrong.
  AUTO_APPROVED: 'auto_approved',
  // The automatic check found something — the owner decides.
  PENDING_REVIEW: 'pending_review',
  // The owner approved / rejected it by hand.
  APPROVED: 'approved',
  REJECTED: 'rejected',
  // Legacy: a submission that never went through the automatic check.
  PENDING: 'pending',
}

// What a visitor is allowed to see in the catalog.
export const PUBLIC_STATUSES = [MODERATION.APPROVED, MODERATION.AUTO_APPROVED]

// What still waits for the owner's decision.
export const AWAITING_STATUSES = [MODERATION.PENDING, MODERATION.PENDING_REVIEW]

// The owner's ONE switch for everything visitors publish. `adminHidden` is set
// in bulk from the admin panel («приховати всі об’явлення користувачів») and
// cleared in bulk again; a listing the owner created in the panel carries
// `createdByAdmin` and is never touched by that sweep.
export const isAdminHidden = (listing) => listing?.adminHidden === true

// A listing typed into the admin panel belongs to the owner's own catalogue.
export const isOwnerListing = (listing) => listing?.createdByAdmin === true

// `isPublicListing` carries the WHOLE visibility rule, so one write takes a
// listing off the storefront everywhere at once: the catalog, the home rows,
// search, favourites, the cart and the product page all ask this function.
export const isPublicListing = (row) =>
  !isAdminHidden(row) &&
  (!row?.moderationStatus || PUBLIC_STATUSES.includes(String(row.moderationStatus)))

export const isAwaitingReview = (row) =>
  AWAITING_STATUSES.includes(String(row?.moderationStatus || MODERATION.PENDING))

// --- Small helpers ---------------------------------------------------------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i

// Runs of neighbouring keys on a Ukrainian/English keyboard. A real word never
// contains one; a hand dragged across the keyboard almost always does.
const KEYBOARD_RUNS = [
  'qwerty', 'qwert', 'werty', 'asdfg', 'asdf', 'sdfg', 'dfgh', 'zxcvb', 'zxcv',
  'xcvb', 'qazwsx', '1q2w3e', 'йцукен', 'йцук', 'фывап', 'фыва', 'ячсми',
  'ячсм', '123456', '12345', '23456', '09876', '98765',
]

function hasKeyboardMash(value) {
  const text = String(value || '')
    .toLowerCase()
    .replace(/[^a-zа-яіїєґ0-9]/g, '')
  if (text.length < 4) return false
  return KEYBOARD_RUNS.some((run) => text.includes(run))
}

// Six or more digits in a row, ascending or descending: 1234567, 9876543.
function isSequentialDigits(value) {
  const digits = String(value || '')
  if (digits.length < 6) return false
  let up = 0
  let down = 0
  for (let i = 1; i < digits.length; i += 1) {
    const step = Number(digits[i]) - Number(digits[i - 1])
    if (step === 1) up += 1
    if (step === -1) down += 1
  }
  return up >= 5 || down >= 5
}

const VOWELS = /[аеєиіїоуюяaeiouy]/i
const CONSONANT_CLUSTER = /[бвгґджзйклмнпрстфхцчшщbcdfghjklmnpqrstvwxz]{5,}/i

// --- E-mail ----------------------------------------------------------------

// Domains that exist only to receive one letter and forget it.
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'tempmail.com', 'temp-mail.org', '10minutemail.com',
  'guerrillamail.com', 'sharklasers.com', 'yopmail.com', 'trashmail.com',
  'getnada.com', 'maildrop.cc', 'fakeinbox.com', 'throwawaymail.com',
  'dispostable.com', 'mintemail.com', 'mytemp.email', 'emailondeck.com',
  'mohmal.com', 'luxusmail.org', 'spam4.me', 'mailnesia.com', 'tempr.email',
  'dropmail.me', 'inboxkitten.com', 'burnermail.io', 'moakt.com',
])

// The domain a typo most likely meant. A letter missing or swapped is the most
// common reason a real person never receives the answer to their own listing.
const TYPO_DOMAINS = {
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'gmail.cim': 'gmail.com',
  'gmail.comm': 'gmail.com',
  'gmailcom': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmail.ua': 'gmail.com',
  'ukrnet': 'ukr.net',
  'ukr.ne': 'ukr.net',
  'ukr.nett': 'ukr.net',
  'ukr.net.ua': 'ukr.net',
  'i.uaa': 'i.ua',
  'meta.uaa': 'meta.ua',
  'yahoo.con': 'yahoo.com',
  'hotmail.con': 'hotmail.com',
  'outlook.con': 'outlook.com',
  'outlook.comm': 'outlook.com',
  'icloud.con': 'icloud.com',
}

/**
 * Check one e-mail address.
 * @returns {{ ok: boolean, reason: string, normalized: string }}
 */
export function checkEmail(value) {
  const email = String(value || '').trim().toLowerCase()
  if (!email) return { ok: false, reason: 'Не вказано електронну пошту', normalized: '' }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, reason: 'Пошта має виглядати як name@example.com', normalized: email }
  }

  const [local, domain] = email.split('@')

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return {
      ok: false,
      reason: `Одноразова пошта ${domain} — така адреса не отримує листів`,
      normalized: email,
    }
  }
  if (TYPO_DOMAINS[domain]) {
    return {
      ok: false,
      reason: `Домен ${domain} схожий на помилку в ${TYPO_DOMAINS[domain]}`,
      normalized: email,
    }
  }
  if (local.length < 3) {
    return { ok: false, reason: 'Адреса пошти закоротка', normalized: email }
  }
  if (/^\d+$/.test(local)) {
    return { ok: false, reason: 'Пошта складається лише з цифр', normalized: email }
  }
  if (/(.)\1{3,}/.test(local)) {
    return { ok: false, reason: 'У пошті чотири однакові символи підряд', normalized: email }
  }
  if (hasKeyboardMash(local)) {
    return { ok: false, reason: 'Пошта схожа на випадковий набір символів', normalized: email }
  }
  if (local.length > 6 && !VOWELS.test(local)) {
    return { ok: false, reason: 'У пошті немає голосних — схоже на набір літер', normalized: email }
  }

  return { ok: true, reason: '', normalized: email }
}

// --- Phone -----------------------------------------------------------------

// Real Ukrainian mobile operator codes. A number with any other code cannot
// exist, so it is worth flagging rather than publishing.
const UA_MOBILE_CODES = new Set([
  '39', '50', '63', '66', '67', '68', '73', '75', '77', '89',
  '91', '92', '93', '94', '95', '96', '97', '98', '99',
])

/**
 * Bring any spelling of a number to one comparable form.
 * «067 214 55 08», «+38 (067) 214-55-08», «380672145508» → «+380672145508».
 * A number that is not Ukrainian keeps its digits with a leading «+», so the
 * blocklist can still match it exactly.
 */
export function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length === 12 && digits.startsWith('380')) return `+${digits}`
  if (digits.length === 11 && digits.startsWith('80')) return `+3${digits}`
  if (digits.length === 10 && digits.startsWith('0')) return `+38${digits}`
  if (digits.length === 9 && UA_MOBILE_CODES.has(digits.slice(0, 2))) return `+380${digits}`
  return `+${digits}`
}

/**
 * Check one phone number.
 * @returns {{ ok: boolean, reason: string, normalized: string }}
 */
export function checkPhone(value) {
  const raw = String(value || '').trim()
  if (!raw) return { ok: false, reason: 'Не вказано номер телефону', normalized: '' }

  const normalized = normalizePhone(raw)
  if (!/^\+380\d{9}$/.test(normalized)) {
    return {
      ok: false,
      reason: 'Номер має бути українським: +380 XX XXX XX XX',
      normalized,
    }
  }

  const code = normalized.slice(4, 6)
  if (!UA_MOBILE_CODES.has(code)) {
    return { ok: false, reason: `Коду оператора ${code} не існує`, normalized }
  }

  const rest = normalized.slice(6)
  if (/^(\d)\1{6}$/.test(rest)) {
    return { ok: false, reason: 'Номер складається з однакових цифр', normalized }
  }
  if (isSequentialDigits(rest)) {
    return { ok: false, reason: 'Номер — послідовність цифр', normalized }
  }
  if (/(\d)\1{4,}/.test(rest)) {
    return { ok: false, reason: 'У номері п’ять однакових цифр підряд', normalized }
  }

  return { ok: true, reason: '', normalized }
}

// --- Name ------------------------------------------------------------------

const NAME_ALLOWED = /^[А-Яа-яІіЇїЄєҐґA-Za-z'’\-\s.]+$/

/**
 * Check a person's or a shop's name: letters only, at least one vowel, no mash.
 * @param {string} value
 * @param {string} label what to call the field in the message («Ім’я», «Магазин»)
 * @returns {{ ok: boolean, reason: string }}
 */
export function checkName(value, label = 'Ім’я') {
  const name = String(value || '').trim().replace(/\s+/g, ' ')
  if (name.length < 2) return { ok: false, reason: `${label}: вкажіть справжню назву` }
  if (name.length > 60) return { ok: false, reason: `${label}: задовга назва` }
  if (/\d/.test(name)) return { ok: false, reason: `${label}: цифри в назві` }
  if (!NAME_ALLOWED.test(name)) return { ok: false, reason: `${label}: лише літери, дефіс і апостроф` }

  const letters = name.replace(/[^А-Яа-яІіЇїЄєҐґA-Za-z]/g, '')
  if (letters.length < 2) return { ok: false, reason: `${label}: замало літер` }
  if (!VOWELS.test(letters)) {
    return { ok: false, reason: `${label}: немає голосних — схоже на набір літер` }
  }
  if (/(.)\1{2,}/i.test(letters)) {
    return { ok: false, reason: `${label}: три однакові літери підряд` }
  }
  if (hasKeyboardMash(letters)) {
    return { ok: false, reason: `${label}: схоже на випадкові літери` }
  }
  if (CONSONANT_CLUSTER.test(letters)) {
    return { ok: false, reason: `${label}: схоже на випадкові літери` }
  }

  return { ok: true, reason: '' }
}

// --- Listing text ----------------------------------------------------------

// Words that turn a listing into an advertisement for something else.
const SPAM_WORDS = [
  'казино', 'букмекер', 'ставки на спорт', '1xbet', 'vulkan', 'криптовалют',
  'біткоїн', 'bitcoin', 'швидкий заробіток', 'заробіток без вкладень',
  'інвестуй', 'фінансова піраміда', 'пірамід', 'лотерея', 'розіграш призів',
  'гарантований прибуток', 'кредит без довідки', 'заробіток вдома',
]

// Contact details belong in the chat, not in the description — otherwise the
// site becomes a free billboard and the buyer never gets a protected deal.
const CONTACT_PATTERNS = [
  { re: /(\+?\d[\d\s\-()]{8,}\d)/, what: 'номер телефону' },
  { re: /[^\s@]+@[^\s@]+\.[a-z]{2,}/i, what: 'електронну пошту' },
  { re: /(https?:\/\/|www\.)/i, what: 'посилання' },
  { re: /(t\.me\/|telegram|телеграм|вайбер|viber|whatsapp|інстаграм|instagram)/i, what: 'месенджер' },
]

/**
 * Check the title, the description and the price of a listing.
 * @returns {string[]} human-readable reasons, empty when everything is fine
 */
export function checkListingText({ name, description, price } = {}) {
  const reasons = []
  const title = String(name || '').trim()
  const text = String(description || '').trim()
  const amount = Number(price)

  if (title.length < 3) reasons.push('Заголовок закороткий — покупцю незрозуміло, що продається')
  if (title.length > 120) reasons.push('Заголовок задовгий')
  if (title.length > 10 && title === title.toUpperCase() && /[А-ЯІЇЄҐA-Z]/.test(title)) {
    reasons.push('Заголовок написаний великими літерами')
  }
  if (/(.)\1{4,}/.test(title)) reasons.push('У заголовку п’ять однакових символів підряд')
  if (hasKeyboardMash(title)) reasons.push('Заголовок схожий на випадковий набір літер')

  if (text.length < 20) reasons.push('Опис закороткий — додайте стан товару та комплектацію')
  if (/(.)\1{5,}/.test(text)) reasons.push('В описі п’ять однакових символів підряд')
  if ((text.match(/!/g) || []).length >= 5) reasons.push('В описі надто багато знаків оклику')

  const haystack = `${title} ${text}`.toLowerCase()
  const spam = SPAM_WORDS.find((word) => haystack.includes(word))
  if (spam) reasons.push(`Згадка «${spam}» — схоже на рекламу сторонніх послуг`)

  for (const pattern of CONTACT_PATTERNS) {
    if (pattern.re.test(text)) {
      reasons.push(`В описі є ${pattern.what} — контакти мають бути лише в чаті`)
      break
    }
  }

  if (!Number.isFinite(amount) || amount <= 0) reasons.push('Не вказано ціну')
  else if (amount < 10) reasons.push('Ціна підозріло низька')
  else if (amount > 50_000_000) reasons.push('Ціна підозріло висока')

  return reasons
}

// --- The whole listing -----------------------------------------------------

// How much each kind of problem counts towards `moderationScore`. The score is
// only a sorting hint for the owner's queue — the decision is always the list of
// reasons, which is what the panel shows.
const WEIGHTS = {
  email: 3,
  phone: 3,
  name: 2,
  contact: 3,
  spam: 3,
  text: 1,
}

/**
 * Screen a listing before it is published.
 *
 * @param {object} input
 * @param {string} input.email      the seller's account e-mail
 * @param {string} input.phone      the shop's phone
 * @param {string} input.firstName  the account holder's name
 * @param {string} input.sellerName the shop name
 * @param {string} input.name       the listing title
 * @param {string} input.description
 * @param {number} input.price
 * @returns {{ status: string, reasons: string[], score: number }}
 */
export function screenListing(input = {}) {
  const reasons = []
  let score = 0

  const add = (reason, weight) => {
    if (!reason || reasons.includes(reason)) return
    reasons.push(reason)
    score += weight
  }

  const email = checkEmail(input.email)
  if (!email.ok) add(email.reason, WEIGHTS.email)

  const phone = checkPhone(input.phone)
  if (!phone.ok) add(phone.reason, WEIGHTS.phone)

  const person = checkName(input.firstName, 'Ім’я')
  if (!person.ok) add(person.reason, WEIGHTS.name)

  if (input.sellerName) {
    const shop = checkName(input.sellerName, 'Магазин')
    if (!shop.ok) add(shop.reason, WEIGHTS.name)
  }

  for (const reason of checkListingText(input)) {
    const weight = reason.includes('контакти') ? WEIGHTS.contact : reason.includes('рекламу') ? WEIGHTS.spam : WEIGHTS.text
    add(reason, weight)
  }

  return {
    status: reasons.length ? MODERATION.PENDING_REVIEW : MODERATION.AUTO_APPROVED,
    reasons,
    score,
  }
}

/**
 * The three contact fields on their own — what the sell form shows under the
 * inputs while the seller types.
 * @returns {{ email: object, phone: object, name: object }}
 */
export function checkContacts({ email, phone, name } = {}) {
  return {
    email: checkEmail(email),
    phone: checkPhone(phone),
    name: checkName(name, 'Ім’я'),
  }
}

// --- Template-aligned form validation & completion -------------------------

export const MIN_TITLE_LENGTH = 3
export const MAX_TITLE_LENGTH = 100
export const MIN_DESCRIPTION_LENGTH = 20
export const MAX_VIDEO_DURATION_SEC = 60
const MAX_FORM_PHOTOS = 8

/**
 * Validate listing title against template & server rules.
 * @returns {{ ok: boolean, reason: string }}
 */
export function checkTitle(value) {
  const title = String(value || '').trim()
  if (title.length < MIN_TITLE_LENGTH) {
    return { ok: false, reason: 'Вкажіть назву оголошення — мінімум 3 символи' }
  }
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, reason: `Назва не має перевищувати ${MAX_TITLE_LENGTH} символів` }
  }
  if (title.length > 10 && title === title.toUpperCase() && /[А-ЯІЇЄҐA-Z]/.test(title)) {
    return { ok: false, reason: 'Не пишіть всю назву великими літерами' }
  }
  if (/(.)\1{4,}/.test(title)) {
    return { ok: false, reason: 'У назві п’ять однакових символів підряд' }
  }
  if (hasKeyboardMash(title)) {
    return { ok: false, reason: 'Назва схожа на випадковий набір літер' }
  }
  return { ok: true, reason: '' }
}

/**
 * Validate listing description against template & server moderation rules.
 * @returns {{ ok: boolean, reason: string }}
 */
export function checkDescription(value) {
  const text = String(value || '').trim()
  if (text.length < MIN_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      reason: `Опис закороткий (${text.length} з ${MIN_DESCRIPTION_LENGTH} символів) — опишіть стан і комплектацію`,
    }
  }
  if (/(.)\1{5,}/.test(text)) {
    return { ok: false, reason: 'В описі п’ять однакових символів підряд' }
  }
  if ((text.match(/!/g) || []).length >= 5) {
    return { ok: false, reason: 'В описі надто багато знаків оклику' }
  }
  const lower = text.toLowerCase()
  const spam = SPAM_WORDS.find((word) => lower.includes(word))
  if (spam) {
    return { ok: false, reason: `Згадка «${spam}» схожа на рекламу сторонніх послуг` }
  }
  for (const pattern of CONTACT_PATTERNS) {
    if (pattern.re.test(text)) {
      return {
        ok: false,
        reason: `Не додавайте ${pattern.what} в опис — для зв’язку є окремий блок контактів`,
      }
    }
  }
  return { ok: true, reason: '' }
}

/**
 * Validate listing price.
 * @returns {{ ok: boolean, reason: string }}
 */
export function checkPrice(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, reason: 'Вкажіть коректну ціну більше 0' }
  }
  if (amount > 50_000_000) {
    return { ok: false, reason: 'Ціна занадто висока' }
  }
  return { ok: true, reason: '' }
}

/**
 * Validate city / locality.
 * @returns {{ ok: boolean, reason: string }}
 */
export function checkCity(value) {
  const city = String(value || '').trim()
  if (city.length < 2) {
    return { ok: false, reason: 'Вкажіть місто або населений пункт' }
  }
  return { ok: true, reason: '' }
}

/**
 * Validate the full listing form before submission.
 * Pure function so both the composer and tests share the same contract.
 */
export function validateListingForm(draft = {}) {
  const errors = {}
  const collection = String(draft.collection || '').trim()
  if (!collection) errors.collection = 'Оберіть категорію оголошення'

  const dealType = String(draft.dealType || '').trim()
  if (collection === 'realestate' && !dealType) {
    errors.dealType = 'Оберіть тип угоди: продаж, оренда або купівля'
  }

  const titleRes = checkTitle(draft.name)
  if (!titleRes.ok) errors.name = titleRes.reason

  const descRes = checkDescription(draft.description)
  if (!descRes.ok) errors.description = descRes.reason

  const images = Array.isArray(draft.images) ? draft.images.filter(Boolean) : []
  if (images.length === 0) {
    errors.images = 'Додайте хоча б одне фото — без нього товар не опублікують'
  } else if (images.length > MAX_FORM_PHOTOS) {
    errors.images = `Можна додати максимум ${MAX_FORM_PHOTOS} фотографій`
  }

  const priceRes = checkPrice(draft.price)
  if (!priceRes.ok) errors.price = priceRes.reason

  const cityRes = checkCity(draft.city)
  if (!cityRes.ok) errors.city = cityRes.reason

  if (draft.contactName !== undefined) {
    const nameRes = checkName(draft.contactName, 'Ім’я / назва компанії')
    if (!nameRes.ok) errors.contactName = nameRes.reason
  }

  if (draft.contactPhone !== undefined) {
    const phoneRes = checkPhone(draft.contactPhone)
    if (!phoneRes.ok) errors.contactPhone = phoneRes.reason
  }

  if (draft.contactEmail && String(draft.contactEmail).trim()) {
    const emailRes = checkEmail(draft.contactEmail)
    if (!emailRes.ok) errors.contactEmail = emailRes.reason
  }

  if (draft.requireConfirmations) {
    if (!draft.confirmTruth) {
      errors.confirmTruth = 'Підтвердіть правдивість інформації та право на публікацію'
    }
    if (!draft.confirmRules) {
      errors.confirmRules = 'Погодьтеся з правилами платформи та політикою конфіденційності'
    }
  }

  const firstError = Object.values(errors)[0] || ''
  return {
    ok: Object.keys(errors).length === 0,
    errors,
    firstError,
  }
}

/**
 * Four-stage progress & checklist state matching the 4-bar template header.
 */
export function listingCompletionSteps(draft = {}) {
  const collection = String(draft.collection || '').trim()
  const dealType = String(draft.dealType || '').trim()
  const images = Array.isArray(draft.images) ? draft.images.filter(Boolean) : []
  const contactNameOk = draft.contactName === undefined || checkName(draft.contactName, 'Ім’я').ok
  const contactPhoneOk = draft.contactPhone === undefined || checkPhone(draft.contactPhone).ok

  const steps = [
    {
      key: 'category',
      label: 'Категорія та тип оголошення',
      done: Boolean(collection) && (collection !== 'realestate' || Boolean(dealType)),
    },
    {
      key: 'content',
      label: 'Назва та детальний опис',
      done: checkTitle(draft.name).ok && checkDescription(draft.description).ok,
    },
    {
      key: 'media',
      label: 'Фотографії (мінімум 1)',
      done: images.length >= 1 && images.length <= MAX_FORM_PHOTOS,
    },
    {
      key: 'details',
      label: 'Ціна, місто та контакти',
      done:
        checkPrice(draft.price).ok &&
        checkCity(draft.city).ok &&
        contactNameOk &&
        contactPhoneOk,
    },
  ]

  const completed = steps.filter((step) => step.done).length
  return {
    steps,
    completed,
    total: steps.length,
    percent: Math.round((completed / steps.length) * 100),
  }
}

// --- Blocklist -------------------------------------------------------------

export const BLOCK_TYPES = [
  { value: 'email', label: 'Електронна пошта' },
  { value: 'phone', label: 'Номер телефону' },
  { value: 'device', label: 'Пристрій і браузер' },
  { value: 'ip', label: 'IP-адреса' },
  { value: 'user', label: 'Акаунт' },
]

/**
 * One comparable form for a blocked value, so «+38 (067) 214-55-08» and
 * «0672145508» are the same block, and «Ivan@Mail.com» is «ivan@mail.com».
 */
export function normalizeBlockValue(type, value) {
  const raw = String(value || '').trim()
  if (type === 'email') return raw.toLowerCase()
  if (type === 'phone') return normalizePhone(raw)
  if (type === 'device') return raw.toLowerCase()
  if (type === 'ip') return raw.replace(/^::ffff:/, '').toLowerCase()
  return raw
}

/**
 * Does this block apply to the person in front of us?
 * @param {object} block  a row from db.json `blocks`
 * @param {{ email?: string, phone?: string, ip?: string, deviceKey?: string, userId?: string }} subject
 */
export function blockMatches(block, subject = {}) {
  if (!block || block.active === false) return false
  const type = String(block.type || '')
  const value = normalizeBlockValue(type, block.value)

  if (type === 'email') {
    return Boolean(subject.email) && normalizeBlockValue('email', subject.email) === value
  }
  if (type === 'phone') {
    return Boolean(subject.phone) && normalizeBlockValue('phone', subject.phone) === value
  }
  if (type === 'device') {
    return Boolean(subject.deviceKey) && normalizeBlockValue('device', subject.deviceKey) === value
  }
  if (type === 'ip') {
    return Boolean(subject.ip) && normalizeBlockValue('ip', subject.ip) === value
  }
  if (type === 'user') {
    return Boolean(subject.userId) && String(subject.userId) === String(block.userId || block.value)
  }
  return false
}
