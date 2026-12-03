// The payment vocabulary — ONE module shared by the server and the interface.
//
// The site has two ways to pay for anything: the money already on the account
// (the balance) and a transfer to the shop's card. The rules that decide which
// one is used, what a card payment is called and how its states read live here,
// so the checkout page, the promotion sheet, the cabinet and the server that
// actually moves the money can never disagree.
//
// Nothing here talks to the API: it is arithmetic and words.

import { MIN_TOPUP } from './wallet.js'

/** Where the money came from. Stored on every order and every promotion. */
export const PAYMENT_METHODS = {
  balance: {
    id: 'balance',
    label: 'Баланс акаунта',
    short: 'Баланс',
    hint: 'Списується одразу — без переказу й очікування',
  },
  card: {
    id: 'card',
    label: 'Переказ на картку',
    short: 'Картка',
    hint: 'Перекажіть суму на картку магазину й підтвердьте',
  },
  // A purchase a campaign covered completely costs 0 ₴: there is no transfer
  // to wait for, so it is settled the moment it is made. Named here rather than
  // in the queue, because «Чим сплачено?» must still have an honest answer.
  promotion: {
    id: 'promotion',
    label: 'Акція — без оплати',
    short: 'Акція',
    hint: 'Повну вартість покрила акція',
  },
}

export const paymentMethodById = (id) =>
  PAYMENT_METHODS[String(id || '')] || PAYMENT_METHODS.balance

// --- What a payment is for --------------------------------------------------
//
// One queue holds every card payment the owner has to check: a top-up, an order
// and a promotion. The `kind` says which one it is, and the words below are the
// only place those three are named — so the panel and the cabinet always say
// the same thing.

export const PAYMENT_KINDS = {
  topup: {
    id: 'topup',
    label: 'Поповнення балансу',
    short: 'Поповнення',
    icon: 'card',
  },
  order: {
    id: 'order',
    label: 'Оплата замовлення',
    short: 'Замовлення',
    icon: 'orders',
  },
  promotion: {
    id: 'promotion',
    label: 'Реклама об’явлення',
    short: 'Реклама',
    icon: 'promote',
  },
  banner: {
    id: 'banner',
    label: 'Банерна реклама',
    short: 'Банер',
    icon: 'banners',
  },
  tariff: {
    id: 'tariff',
    label: 'Тариф або просування',
    short: 'Тариф',
    icon: 'card',
  },
}

export const paymentKind = (kind) =>
  PAYMENT_KINDS[String(kind || '')] || PAYMENT_KINDS.order

// --- The life of a card payment --------------------------------------------
//
// A transfer cannot confirm itself: the site does not see the bank statement.
// So a card payment is created as `pending`, the buyer says they paid
// (`claimed`), and the owner checks the bank and confirms (`confirmed`) or
// refuses (`rejected`). Only a confirmation moves money or finishes an order.

export const PAYMENT_STATUSES = {
  pending: {
    label: 'Чекає переказу',
    tone: 'new',
    hint: 'Перекажіть суму на картку й натисніть «Я переказав(ла)».',
  },
  claimed: {
    label: 'На перевірці',
    tone: 'progress',
    hint: 'Ми перевіряємо надходження — зазвичай це кілька годин у робочий час.',
  },
  confirmed: {
    label: 'Підтверджено',
    tone: 'done',
    hint: 'Оплату підтверджено — замовлення в роботі.',
  },
  rejected: {
    label: 'Відхилено',
    tone: 'danger',
    hint: 'Переказ не підтверджено. Перевірте суму й код у коментарі.',
  },
  cancelled: {
    label: 'Скасовано',
    tone: 'muted',
    hint: 'Оплату скасовано — гроші не списувались.',
  },
}

export const paymentStatus = (status) =>
  PAYMENT_STATUSES[String(status || 'pending')] || PAYMENT_STATUSES.pending

/** A payment that still waits for the money or for the owner's check. */
export const isOpenPayment = (row) => ['pending', 'claimed'].includes(String(row?.status || ''))

/** «BA-7K4M2Q» — the code the buyer writes in the payment comment. */
export const paymentCode = (row) => String(row?.code || '')

// --- The arithmetic ---------------------------------------------------------

/** «1 234 ₴» — every amount on the payment screens. */
export const money = (value) => `${Math.round(Number(value) || 0).toLocaleString('uk-UA')} ₴`

/** Can the balance cover this amount? */
export const coversBalance = (balance, amount) =>
  Math.max(0, Number(balance) || 0) >= Math.max(0, Number(amount) || 0)

/** How much is missing on the balance for this amount. 0 when it is enough. */
export const shortfallFor = (balance, amount) =>
  Math.max(0, Math.round(Number(amount) || 0) - Math.max(0, Number(balance) || 0))

/**
 * Which way a purchase will be paid, decided BEFORE anything is written.
 *
 * The balance always goes first: it is instant, it needs no transfer and no
 * confirmation from the owner. Only when it is empty or short does the flow
 * fall back to a card transfer.
 */
export function choosePaymentMethod(balance, amount) {
  return coversBalance(balance, amount) ? 'balance' : 'card'
}

/**
 * What to offer a buyer whose balance cannot cover the purchase.
 *
 * The site does not push such a buyer straight to a card transfer: it offers to
 * put the missing money ON the balance, so the purchase goes through in one
 * step and whatever is left stays on the account for the next one. `suggested`
 * is never below the smallest top-up the form accepts, otherwise the offer
 * would be refused by the form itself.
 */
export function topUpSuggestion(balance, amount) {
  const shortfall = shortfallFor(balance, amount)
  return {
    shortfall,
    suggested: shortfall > 0 ? Math.max(MIN_TOPUP, shortfall) : 0,
  }
}

/** «Списано з балансу 99 ₴ · залишок 351 ₴» — the receipt line. */
export function balanceReceipt(price, balanceAfter) {
  return `Списано з балансу ${money(price)} · залишок ${money(balanceAfter)}`
}

/** «12 лист. 2026, 14:05» — the date of a payment row. */
export function paymentDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return `${date.toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}, ${date.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`
}
