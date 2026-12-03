// ── THE REQUISITES TAB'S VOCABULARY — classes once, answers once ─────────────
//
// «Налаштування оплати реклами» is one compact screen made of four bands (the
// switch, the form, the buyer's preview, the journal). Written inline, each band
// would spell its own input, its own label and its own red message — and the tab
// that is supposed to look like one instrument becomes four panels that merely
// sit near each other. So the classes live here, and the two answers the band
// cannot get from the screen live here too:
//
//   • «що покаже покупець?»  buyerPreviewModel() — the SAME function the public
//                            payment page uses to compose the answer
//                            (publicBannerPaymentSettings), fed with the DRAFT
//                            instead of the saved row — so the preview updates
//                            as the owner types and can never drift from the
//                            real page;
//   • «чи це вже інший рядок?» paymentDraftDirty() — compared on NORMALISED
//                            values, so re-typing the same card with other
//                            spacing is not an unsaved change.
//
// NOTHING HERE RENDERS AND NOTHING HERE FETCHES. It is class names plus pure
// answers, which is why a check script can read the preview's rules without a
// browser. The palette is the panel's own (dark / graphite / gold / champagne /
// pewter / danger / warn) — the requisites screen inherits the black-and-gold
// identity of «Банерна реклама» instead of declaring a second one.
//
// THE SHEET IS PAPER ON PURPOSE. The preview of the buyer's page is warm paper
// inside the dark panel: it is the only place in the admin where the owner looks
// at what a VISITOR sees, so it must look like the visitor's page, not like
// another admin card.

import {
  BANNER_PAYMENT_DEFAULTS,
  BANNER_PAYMENT_FIELDS,
  bannerPaymentChangeSummary,
  cardDigits,
  formatCardNumber,
  normalizeBannerPaymentSettings,
  normalizeIban,
  publicBannerPaymentSettings,
} from '../../../lib/bannerPaymentSettings.js'

// The pill's base lives with the rest of the form's vocabulary.
import { CHIP } from './bannerAdsUi.js'

export { CHIP }

export {
  BTN_DARK,
  BTN_GOLD,
  BTN_GHOST,
  CHIP_GOLD,
  CHIP_OFF,
  CHIP_QUIET,
  EYEBROW,
  ERROR_TEXT,
  FIELD,
  HEAD_HINT,
  HEAD_TITLE,
  HINT,
  LABEL,
  NOTE_TEXT,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
  TAB_OFF,
  TAB_ON,
  WARN_TEXT,
  fieldClass,
  hasMessage,
  messageOf,
  problemsCount,
} from './bannerAdsUi.js'

// ── The buyer's sheet ──────────────────────────────────────────────────────

/** The warm paper of the public payment page, framed inside the dark panel. */
export const SHEET = 'overflow-hidden rounded-lg border border-line bg-bg text-text'

/** The sheet's head: what is being paid for, and the service's own name. */
export const SHEET_HEAD =
  'flex flex-wrap items-center justify-between gap-1.5 border-b border-line px-2.5 py-2'

/** A requisite row inside the sheet — the same row CopyField prints publicly. */
export const SHEET_ROW = 'rounded-lg border border-line bg-surface px-2.5 py-1.5'

/** The steps of the instruction, as the buyer's page numbers them. */
export const SHEET_STEPS = 'mt-1 space-y-0.5 pl-4 text-[11px] leading-snug text-text-muted'

/** A remark inside the sheet — «покупець не побачить картку». */
export const SHEET_NOTE =
  'mt-1 rounded-md border border-warn/30 bg-warn/10 px-2 py-1 text-[10.5px] font-semibold leading-snug text-warn'

/** The stamp at the foot of the sheet. */
export const SHEET_FOOT = 'border-t border-line bg-bg/70 px-2.5 py-1.5 text-[10px] leading-snug text-text-muted'

// ── The journal ────────────────────────────────────────────────────────────

export const JOURNAL_HEAD =
  'whitespace-nowrap px-2.5 py-1.5 text-left text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pewter'

export const JOURNAL_CELL = 'px-2.5 py-1.5 align-top text-[11px] leading-snug text-white'

export const JOURNAL_CELL_QUIET = 'px-2.5 py-1.5 align-top text-[10.5px] leading-snug text-pewter'

/** The switch of the whole tab: payment taken / not taken. */
export const SWITCH_TRACK =
  'inline-flex h-[18px] w-8 shrink-0 items-center rounded-full border p-[2px] transition-colors disabled:cursor-wait disabled:opacity-60'

export const SWITCH_KNOB =
  'h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-200'

/**
 * The pill that states whether money is being taken.
 *
 * Written as two whole class strings rather than a shared base plus an override:
 * two `bg-*` utilities on one element are resolved by the order Tailwind emits
 * them in, not by the order they are written in the attribute — so an override
 * would one day lose and paint a green «відкрито» on a stopped switch.
 */
export const PILL_ON = `${CHIP} border-gold/50 bg-gold/15 text-gold`
export const PILL_OFF = `${CHIP} border-danger/40 bg-danger/20 text-white`

// ── The form ───────────────────────────────────────────────────────────────

/** The five fields a save may touch, in the order the form prints them. */
export const PAYMENT_FORM_KEYS = [
  'recipientName',
  'bankName',
  'cardNumber',
  'iban',
  'instructions',
]

/** One value as it is COMPARED — a card by its digits, an IBAN without spaces. */
function comparable(key, source) {
  const raw = String(source?.[key] ?? '')
  if (key === 'cardNumber') return cardDigits(raw)
  if (key === 'iban') return normalizeIban(raw)
  return raw.trim()
}

/** The saved row reduced to the five fields the form edits. */
export function paymentDraftOf(settings) {
  const row = normalizeBannerPaymentSettings(settings)
  const draft = {}
  PAYMENT_FORM_KEYS.forEach((key) => {
    draft[key] = row[key]
  })
  return draft
}

/** Does the form hold something the database does not? */
export function paymentDraftDirty(draft, settings) {
  if (!draft) return false
  const saved = paymentDraftOf(settings)
  return PAYMENT_FORM_KEYS.some((key) => comparable(key, draft) !== comparable(key, saved))
}

/**
 * The field descriptions the form renders.
 *
 * The server sends them (`meta.fields`) so a label, a limit or a hint is never
 * spelled twice; a server that answered without them still gets a working form,
 * because the same descriptions ship in the shared module.
 */
export function paymentFieldList(meta) {
  const fromServer = Array.isArray(meta?.fields) ? meta.fields : []
  const fields = fromServer.length ? fromServer : BANNER_PAYMENT_FIELDS
  return fields
    .filter((field) => field && PAYMENT_FORM_KEYS.includes(field.name))
    .map((field) => ({ required: false, ...field }))
}

/** The value a field writes into the draft — the card is grouped as it is typed. */
export function paymentFieldValue(name, raw) {
  return name === 'cardNumber' ? formatCardNumber(raw) : raw
}

/** How many fields a save must fill before money can really be taken. */
export const PAYMENT_REQUIRED_WHILE_OPEN = ['recipientName', 'cardNumber']

/** The instruction a fresh form starts with, if the row has none. */
export const PAYMENT_DEFAULT_INSTRUCTIONS = BANNER_PAYMENT_DEFAULTS.instructions

// ── «Що покаже покупець?» ──────────────────────────────────────────────────

/**
 * The buyer's answer for a DRAFT row.
 *
 * Calls the very function the public payment page calls, so the preview cannot
 * disagree with the page: while the switch is off the answer carries no card at
 * all (and the model says so), and while it is on the answer carries exactly the
 * rows, the steps and the service name the visitor will read.
 *
 * `missing` is the honest part of a draft preview: the page is open but the card
 * or the recipient is still empty, so the buyer would see a sheet with nothing
 * to pay to. The screen prints that instead of pretending the draft is complete.
 */
export function buyerPreviewModel(draft, { open = true } = {}) {
  const row = normalizeBannerPaymentSettings({ ...draft, paymentsEnabled: open })
  const view = publicBannerPaymentSettings(row)

  if (!view.enabled) {
    return {
      open: false,
      serviceName: view.serviceName,
      notice: view.notice,
      rows: [],
      steps: [],
      missing: [],
    }
  }

  const rows = []
  if (cardDigits(view.cardNumber)) {
    rows.push({
      key: 'cardNumber',
      label: 'Номер картки',
      value: cardDigits(view.cardNumber),
      display: view.cardNumber,
      mono: true,
    })
  }
  if (String(view.recipientName || '').trim()) {
    rows.push({
      key: 'recipientName',
      label: 'Отримувач',
      value: view.recipientName,
      display: view.recipientName,
      mono: false,
    })
  }
  if (normalizeIban(view.iban)) {
    rows.push({
      key: 'iban',
      label: 'IBAN',
      value: normalizeIban(view.iban),
      display: view.ibanFormatted,
      mono: true,
    })
  }
  if (String(view.bankName || '').trim()) {
    rows.push({
      key: 'bankName',
      label: 'Банк',
      value: view.bankName,
      display: view.bankName,
      mono: false,
    })
  }

  const missing = []
  if (!cardDigits(view.cardNumber)) missing.push('номер картки')
  if (!String(view.recipientName || '').trim()) missing.push('отримувач')

  return {
    open: true,
    serviceName: view.serviceName,
    notice: '',
    rows,
    steps: view.instructionLines,
    missing,
  }
}

// ── The journal, said in a table ───────────────────────────────────────────

/** Who made the change: the account's name, and its id when it is not the shared door. */
export function historyWho(entry) {
  const name = String(entry?.adminName || '').trim()
  const login = String(entry?.adminLogin || '').trim()
  if (name && login && login !== 'admin' && login !== name) return `${name} · ${login}`
  return name || login || 'Адміністратор'
}

/** «Номер картки: •••• 1005 → •••• 7712» — the one line the table prints. */
export const historySummary = (entry) => bannerPaymentChangeSummary(entry)

/** Every value that moved, one row each — the expanded line of the table. */
export function historyDetails(entry) {
  const fields = Array.isArray(entry?.changedFields) ? entry.changedFields : []
  const labels = Array.isArray(entry?.labels) ? entry.labels : []
  return fields.map((field, index) => ({
    field,
    label: labels[index] || field,
    before: entry?.before?.[field],
    after: entry?.after?.[field],
  }))
}

/** A value as the expanded journal prints it — an empty old value reads «не було». */
export function historyValue(field, value) {
  const text = String(value ?? '').trim()
  if (text) return text
  return field === 'paymentsEnabled' ? '—' : 'не було'
}
