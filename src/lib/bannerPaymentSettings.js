// ── THE MONEY SIDE OF BANNER ADVERTISING — one row of requisites, one journal ─
//
// A buyer of banner advertising pays by a bank transfer to the owner's card, so
// the card has to be written down somewhere the owner can change it WITHOUT
// touching code — and the change has to be readable years later («хто і коли
// поміняв картку?»). This module is that one place:
//
//   bannerPaymentSettings           ONE row: recipientName, bankName, cardNumber,
//                                   iban, instructions, paymentsEnabled,
//                                   updatedAt, updatedBy
//   bannerPaymentSettingsHistory    one line per change that really moved a
//                                   value — who, when, which fields, what was
//                                   there before and what it became
//
// WHY ONE ROW AND NOT A LIST. There is exactly one card the advertising money
// goes to. A second row would be a second truth, and the buyer's page would
// have to guess which one is real. The id is fixed, so a save can only ever
// replace the row it read.
//
// WHY THE RULES LIVE HERE. Three very different callers ask the same questions:
//
//   • the panel (tasks 3): «is this form valid?», «what changed?», «may payment
//     be taken at all?»;
//   • the server (server-banner-payment-settings.js): the same, with the last
//     word on a save;
//   • the buyer's payment page (task 4): «may I show a card right now?», and
//     «what exactly was I shown when this order was placed?» — the snapshot.
//
// One implementation, three readers. A rule written twice is a rule that ends
// up disagreeing with itself, and here the disagreement would be about money.
//
// NOTHING HERE FETCHES, RENDERS OR WRITES. Every function is a pure answer over
// plain objects, so the same code runs in the browser, in Node and in a check
// script with no server at all.
//
// THE CARD NUMBER IS NEVER HIDDEN FROM THE BUYER WHO IS PAYING — it is the whole
// point of the row — but it is masked everywhere a human only needs to recognise
// it: in the journal, in a summary, in a log line. «•••• 1005» is enough to see
// WHICH card was changed without copying a full number into a place it does not
// belong.

// ── Collections ────────────────────────────────────────────────────────────

/** The single row of requisites. */
export const BANNER_PAYMENT_SETTINGS_COLLECTION = 'bannerPaymentSettings'
/** Every change made to that row — appended, never edited, never deleted. */
export const BANNER_PAYMENT_HISTORY_COLLECTION = 'bannerPaymentSettingsHistory'

/** The fixed id of the one row, as `topupSettings` and `paymentSettings` do it. */
export const BANNER_PAYMENT_SETTINGS_ID = 'bannerPayments'

/** How many journal lines are kept. Enough for years, small enough for db.json. */
export const BANNER_PAYMENT_HISTORY_LIMIT = 500

/** The name of the SERVICE on the buyer's screen — never the card holder's name. */
export const BANNER_SERVICE_NAME = 'MARKET.COM.UA'

/** Advertising is sold in hryvnia, like every other placement of this site. */
export const BANNER_PAYMENT_CURRENCY = 'UAH'

/**
 * What the buyer reads instead of requisites while payment is switched off.
 *
 * No card, no bank, no recipient: an old number on a live page is how a
 * visitor transfers money to a card that is no longer watched.
 */
export const BANNER_PAYMENTS_CLOSED_NOTICE =
  'Прийом оплати реклами тимчасово зупинено. Нові замовлення зараз не приймаються — напишіть нам, і ми підкажемо, коли оплата відкриється знову.'

/** The instruction a fresh database starts with. The owner can rewrite it. */
export const BANNER_PAYMENT_DEFAULT_INSTRUCTIONS = [
  '1. Перекажіть суму на картку вище — у застосунку вашого банку.',
  '2. У призначенні платежу вкажіть номер замовлення з рахунку — так ми знайдемо ваш платіж.',
  '3. Поверніться на сторінку замовлення й прикріпіть квитанцію — після перевірки банер виходить на сайт.',
].join('\n')

/** The row as it looks before the owner has written anything. */
export const BANNER_PAYMENT_DEFAULTS = {
  id: BANNER_PAYMENT_SETTINGS_ID,
  recipientName: '',
  bankName: '',
  cardNumber: '',
  iban: '',
  instructions: BANNER_PAYMENT_DEFAULT_INSTRUCTIONS,
  // The site sells advertising today, so a fresh install starts open. A row
  // that was never saved is not a decision to stop taking money.
  paymentsEnabled: true,
  updatedAt: null,
  updatedBy: '',
}

// ── The five fields, described once ────────────────────────────────────────
//
// The form (task 3) renders these, the server validates against them, and the
// preview prints their labels — so a label is never spelled twice and a limit is
// never a number in one file and a different number in another.
//
// `required` means "required to TAKE MONEY", not "required to save a draft": with
// payment switched off the owner may clear the form, save it, and fill it in
// later. Validation below applies the stricter rule only while payment is open.

export const BANNER_PAYMENT_FIELDS = [
  {
    name: 'recipientName',
    label: 'Отримувач',
    kind: 'text',
    required: true,
    maxLength: 120,
    placeholder: 'Ім’я, вказане на картці',
    hint: 'Те, що покупець побачить як отримувача: ім’я та прізвище власника картки. Не замінюйте його назвою сервісу — банк звіряє саме це ім’я.',
  },
  {
    name: 'bankName',
    label: 'Банк',
    kind: 'text',
    required: false,
    maxLength: 80,
    placeholder: 'monobank, ПриватБанк, Ощадбанк…',
    hint: 'Необов’язково, але з назвою банку покупцеві простіше переказати зі свого застосунку.',
  },
  {
    name: 'cardNumber',
    label: 'Номер картки',
    kind: 'card',
    required: true,
    maxLength: 23,
    placeholder: '0000 0000 0000 0000',
    hint: '16–19 цифр. Пробіли ставляться самі; номер зберігається в базі, а не в коді сторінки.',
  },
  {
    name: 'iban',
    label: 'IBAN',
    kind: 'text',
    required: false,
    maxLength: 40,
    placeholder: 'UA00 0000 0000 0000 0000 0000 000',
    hint: 'Необов’язково. Потрібен, якщо ви приймаєте переказ на рахунок, а не на картку.',
  },
  {
    name: 'instructions',
    label: 'Інструкція покупцеві',
    kind: 'textarea',
    required: false,
    maxLength: 1200,
    rows: 5,
    placeholder: '1. Перекажіть суму…',
    hint: 'Кілька коротких кроків. Кожен рядок показується покупцеві окремим пунктом.',
  },
]

/** The field descriptions, by name — for a form that walks its own fields. */
export const BANNER_PAYMENT_FIELD_MAP = BANNER_PAYMENT_FIELDS.reduce((map, field) => {
  map[field.name] = field
  return map
}, {})

/** The label of one field, or the field's name when it is not described. */
export function bannerPaymentFieldLabel(name) {
  return BANNER_PAYMENT_FIELD_MAP[name]?.label || String(name || '')
}

/** The fields a journal line can mention, in the order the form shows them. */
const JOURNAL_FIELDS = [...BANNER_PAYMENT_FIELDS.map((field) => field.name), 'paymentsEnabled']

// ── The card number ────────────────────────────────────────────────────────

/** Only the digits of a card number — what is checked, grouped and counted. */
export function cardDigits(value) {
  return String(value ?? '').replace(/\D/g, '')
}

/**
 * A card number the way a human reads it: groups of four.
 *
 * Applied on every keystroke and again before storing, so «5355571416841005»
 * typed in a hurry and «5355 5714 1684 1005» pasted from a bank app end up in
 * the same shape — and a buyer never sees the two different.
 */
export function formatCardNumber(value) {
  const digits = cardDigits(value).slice(0, 19)
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ')
}

/**
 * The mask used wherever the full number is not needed: «•••• 1005».
 *
 * A journal line about a card change has to be readable, not copyable.
 */
export function maskCardNumber(value) {
  const digits = cardDigits(value)
  if (!digits) return ''
  if (digits.length <= 4) return `•••• ${digits}`
  return `•••• ${digits.slice(-4)}`
}

/** An IBAN stored without spaces, uppercase; a Ukrainian one is 29 characters. */
export function normalizeIban(value) {
  return String(value ?? '').replace(/\s+/g, '').toUpperCase()
}

/** An IBAN the way the panel prints it: groups of four. */
export function formatIban(value) {
  return normalizeIban(value).replace(/(.{4})(?=.)/g, '$1 ')
}

// ── Reading the row ────────────────────────────────────────────────────────

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const text = (value, max) => String(value ?? '').trim().slice(0, max)

/**
 * The stored row, filled and tidied. Never throws, never returns `undefined`:
 * a database that has never held the row answers with the defaults, so a screen
 * can always render something truthful.
 */
export function normalizeBannerPaymentSettings(row) {
  const source = isPlainObject(row) ? row : {}
  return {
    id: BANNER_PAYMENT_SETTINGS_ID,
    recipientName: text(source.recipientName, 120),
    bankName: text(source.bankName, 80),
    cardNumber: formatCardNumber(source.cardNumber),
    iban: normalizeIban(source.iban).slice(0, 34),
    instructions: String(source.instructions ?? '').trim().slice(0, 1200),
    // Absent means open: a row written before this switch existed was selling.
    paymentsEnabled: source.paymentsEnabled !== false,
    updatedAt: source.updatedAt || null,
    updatedBy: text(source.updatedBy, 120),
  }
}

/**
 * The row as stored in a database object, without writing anything.
 *
 * This is the reader task 4's order engine needs: «may this order be paid right
 * now?» and «what was the buyer shown?» both start from this call, and neither
 * of them should have to know the collection's name.
 */
export function bannerPaymentSettingsOf(db) {
  const rows = Array.isArray(db?.[BANNER_PAYMENT_SETTINGS_COLLECTION])
    ? db[BANNER_PAYMENT_SETTINGS_COLLECTION]
    : []
  const row =
    rows.find((candidate) => String(candidate?.id || '') === BANNER_PAYMENT_SETTINGS_ID) ||
    rows[0] ||
    null
  return normalizeBannerPaymentSettings(row)
}

/** Is money being taken at all? The one question the buyer's page asks. */
export function bannerPaymentsOpen(settings) {
  const value = isPlainObject(settings) ? settings : normalizeBannerPaymentSettings(settings)
  return value.paymentsEnabled !== false
}

/**
 * The switch as the panel prints it: a word, a tone for the pill and one
 * sentence of consequence. The panel never invents its own wording for this.
 */
export function bannerPaymentStatus(settings) {
  const open = bannerPaymentsOpen(settings)
  return open
    ? {
        open: true,
        label: 'Прийом оплати відкрито',
        tone: 'buy',
        short: 'Відкрито',
        hint: 'Покупець бачить реквізити на сторінці оплати й може надіслати квитанцію.',
      }
    : {
        open: false,
        label: 'Прийом оплати зупинено',
        tone: 'danger',
        short: 'Зупинено',
        hint: 'Покупець не бачить номера картки, а нові замовлення на оплату не приймаються. Уже створені замовлення зберігають власні реквізити.',
      }
}

// ── Checking before saving ─────────────────────────────────────────────────

/**
 * Validate a candidate row.
 *
 * Two different bars, on purpose:
 *
 *   • always — every value fits its field (a card number cannot be a paragraph,
 *     an IBAN cannot contain a letter from another alphabet);
 *   • while payment is OPEN — the row must actually be able to take money: a
 *     recipient and a card. Saving an empty form with the switch off is allowed,
 *     because taking a card offline is a legitimate first move.
 *
 * Returns `{ ok: true, settings }` with the tidied row, or
 * `{ ok: false, error, errors: { field: sentence } }` — the shape the form prints
 * under each input.
 */
export function validateBannerPaymentSettings(candidate) {
  const settings = normalizeBannerPaymentSettings(candidate)
  const errors = {}

  const digits = cardDigits(settings.cardNumber)
  if (digits && (digits.length < 16 || digits.length > 19)) {
    errors.cardNumber = 'Номер картки — це 16–19 цифр. Перевірте, чи не загубилася цифра.'
  }
  if (settings.iban && !/^[A-Z]{2}[A-Z0-9]{13,32}$/.test(settings.iban)) {
    errors.iban = 'IBAN починається з коду країни (UA…) і містить лише латинські літери та цифри.'
  }
  if (settings.instructions.length > 1200) {
    errors.instructions = 'Інструкція задовга — скоротіть її до 1200 символів.'
  }

  if (settings.paymentsEnabled) {
    if (settings.recipientName.length < 2) {
      errors.recipientName = 'Вкажіть отримувача — ім’я, на яке видано картку.'
    }
    if (!digits) {
      errors.cardNumber = 'Без номера картки покупцеві нема куди переказати гроші.'
    } else if (digits.length < 16) {
      errors.cardNumber = 'Номер картки — це 16–19 цифр. Перевірте, чи не загубилася цифра.'
    }
  }

  if (Object.keys(errors).length) {
    return {
      ok: false,
      errors,
      error: Object.values(errors)[0],
      settings,
    }
  }
  return { ok: true, settings, errors: {} }
}

// ── What changed ───────────────────────────────────────────────────────────

/** The saved shape of one value in the journal — card and IBAN masked. */
function journalValue(field, value) {
  if (field === 'cardNumber') return maskCardNumber(value)
  if (field === 'iban') return value ? formatIban(value) : ''
  return value
}

/**
 * Which values really moved between two rows.
 *
 * Compared on the NORMALISED rows, so re-saving the same card with different
 * spacing is not a change — a journal that fills with «нічого не змінилося» is
 * a journal nobody reads.
 */
export function bannerPaymentChanges(before, after) {
  const from = normalizeBannerPaymentSettings(before)
  const to = normalizeBannerPaymentSettings(after)
  const changes = []

  JOURNAL_FIELDS.forEach((field) => {
    const oldValue = from[field]
    const newValue = to[field]
    if (oldValue === newValue) return
    changes.push({
      field,
      label: field === 'paymentsEnabled' ? 'Прийом оплати' : bannerPaymentFieldLabel(field),
      before: journalValue(field, oldValue),
      after: journalValue(field, newValue),
    })
  })

  return changes
}

/**
 * One line of the journal for a set of changes.
 *
 * `actor` is `{ login, name }` — the account id and the name a human reads. Both
 * are stored: the id still answers «котрий адміністратор» after the account has
 * been renamed, and the name answers «хто це» without a second lookup.
 */
export function bannerPaymentHistoryEntry({
  before,
  after,
  actor,
  at,
  changes,
  action,
} = {}) {
  const moved = Array.isArray(changes) ? changes : bannerPaymentChanges(before, after)
  const beforeValues = {}
  const afterValues = {}
  moved.forEach((change) => {
    beforeValues[change.field] = change.before
    afterValues[change.field] = change.after
  })

  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    changedAt: at || new Date().toISOString(),
    action: action || (moved.some((change) => change.field === 'cardNumber') ? 'requisites_changed' : 'requisites_saved'),
    adminLogin: text(actor?.login || 'admin', 120),
    adminName: text(actor?.name || 'Адміністратор', 120),
    changedFields: moved.map((change) => change.field),
    labels: moved.map((change) => change.label),
    before: beforeValues,
    after: afterValues,
  }
}

/**
 * A journal line said in one sentence, for a table cell.
 *
 * «Номер картки: •••• 1005 → •••• 7712» — the panel prints this, so the wording
 * of a change is not written a second time in a component.
 */
export function bannerPaymentChangeSummary(entry) {
  const labels = Array.isArray(entry?.labels) ? entry.labels : []
  if (!labels.length) return 'Змін немає'
  if (labels.length === 1) {
    const field = entry.changedFields?.[0]
    const before = entry.before?.[field]
    const after = entry.after?.[field]
    if (field === 'paymentsEnabled') {
      return after === false ? 'Прийом оплати зупинено' : 'Прийом оплати відкрито'
    }
    if (!before && after) return `${labels[0]}: додано`
    if (before && !after) return `${labels[0]}: очищено`
    return `${labels[0]}: ${before} → ${after}`
  }
  return labels.join(', ')
}

/** Newest first, and safe against a hand-edited database. */
export function sortBannerPaymentHistory(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => row && typeof row === 'object')
    .slice()
    .sort((a, b) => new Date(b.changedAt || 0) - new Date(a.changedAt || 0))
}

// ── What the buyer sees ────────────────────────────────────────────────────

/**
 * The public answer: the fields needed to make a transfer, and nothing else.
 *
 * While payment is closed the answer carries NO card, NO bank and NO recipient —
 * only the service's name and the sentence explaining why. Task 4's payment page
 * leans on exactly that: it never has to remember to hide a number, because a
 * closed answer simply does not contain one.
 */
export function publicBannerPaymentSettings(settings) {
  const row = normalizeBannerPaymentSettings(settings)
  const status = bannerPaymentStatus(row)

  if (!status.open) {
    return {
      enabled: false,
      serviceName: BANNER_SERVICE_NAME,
      currency: BANNER_PAYMENT_CURRENCY,
      notice: BANNER_PAYMENTS_CLOSED_NOTICE,
      status,
      updatedAt: row.updatedAt,
    }
  }

  return {
    enabled: true,
    serviceName: BANNER_SERVICE_NAME,
    currency: BANNER_PAYMENT_CURRENCY,
    recipientName: row.recipientName,
    bankName: row.bankName,
    cardNumber: row.cardNumber,
    iban: row.iban,
    ibanFormatted: formatIban(row.iban),
    instructions: row.instructions,
    instructionLines: row.instructions
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    status,
    updatedAt: row.updatedAt,
  }
}

/**
 * The frozen copy an order keeps.
 *
 * A buyer was shown a card; that card is part of the deal they accepted. If the
 * owner changes the card tomorrow, yesterday's order must still print the number
 * the buyer transferred to — otherwise the owner cannot match the transfer on the
 * statement, and the buyer is told to pay somewhere they never saw.
 *
 * Stored ON the order (task 4) at the moment it is created. Nothing here reads
 * the order; this function only answers «what is worth freezing».
 */
export function bannerPaymentSnapshot(settings, { takenAt } = {}) {
  const row = normalizeBannerPaymentSettings(settings)
  return {
    enabled: bannerPaymentsOpen(row),
    serviceName: BANNER_SERVICE_NAME,
    currency: BANNER_PAYMENT_CURRENCY,
    recipientName: row.recipientName,
    bankName: row.bankName,
    cardNumber: row.cardNumber,
    iban: row.iban,
    instructions: row.instructions,
    settingsUpdatedAt: row.updatedAt,
    takenAt: takenAt || new Date().toISOString(),
  }
}

/** Does a stored snapshot carry enough to be printed? Used by the order page. */
export function hasBannerPaymentSnapshot(snapshot) {
  if (!isPlainObject(snapshot)) return false
  const digits = cardDigits(snapshot.cardNumber)
  return Boolean(String(snapshot.recipientName || '').trim()) && digits.length >= 16
}
