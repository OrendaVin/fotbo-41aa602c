// Delivery & payment vocabulary for the checkout page («Покладна»).
//
// Everything the buyer can choose is declared here once, so the form, the
// validation and the sticky invoice summary all read the same source: a method
// carries its own price, whether it needs a city / a branch, and the label of
// that branch field.
//
// The lists below are the FALLBACK the page uses before the owner's settings
// arrive (and if they never do). The live methods come from the admin panel
// («Оформлення замовлення») through src/hooks/useCheckoutSettings.js, so every
// helper here takes the list it should work with as its last argument.

import { isValidUaPhone } from '../../lib/format.js'

/** Delivery is free from this cart subtotal — used when a method does not set
 *  its own threshold. */
export const FREE_DELIVERY_FROM = 2000

/** Two pallets in the cart and the carrier is on us. */
export const PALLETS_FOR_FREE_DELIVERY = 2

/** From this many units in the cart the order counts as a wholesale purchase
 *  and the manager recalculates the price individually. */
export const WHOLESALE_FROM_QTY = 10

/** How many pallets the cart holds (a line of 2 pallets counts as 2). */
export const palletsInCart = (items = []) =>
  items.reduce(
    (sum, line) => (line?.kind === 'pallet' ? sum + (Number(line.qty) || 0) : sum),
    0
  )

/** How many units the cart holds, all kinds together. */
export const unitsInCart = (items = []) =>
  items.reduce((sum, line) => sum + (Number(line.qty) || 0), 0)

/** True when the cart qualifies for the wholesale (individually priced) order. */
export const isWholesaleCart = (items = []) => unitsInCart(items) >= WHOLESALE_FROM_QTY

export const DELIVERY_METHODS = [
  {
    id: 'np-branch',
    label: 'Нова Пошта — відділення',
    hint: 'Заберете посилку у зручному відділенні або поштоматі',
    price: 70,
    freeFrom: FREE_DELIVERY_FROM,
    city: true,
    branch: true,
    branchLabel: 'Відділення або поштомат',
    branchPlaceholder: 'Наприклад: № 12, вул. Хрещатик, 22',
  },
  {
    id: 'np-courier',
    label: 'Нова Пошта — кур’єр',
    hint: 'Привеземо за вашою адресою, за тарифом перевізника',
    price: 120,
    freeFrom: FREE_DELIVERY_FROM,
    city: true,
    branch: true,
    branchLabel: 'Адреса доставки',
    branchPlaceholder: 'Вулиця, будинок, квартира',
  },
  {
    id: 'pickup',
    label: 'Самовивіз зі складу',
    hint: 'Заберете особисто, безкоштовно — адресу надішлемо після підтвердження',
    price: 0,
    freeFrom: 0,
    city: false,
    branch: false,
  },
]

export const PAYMENT_METHODS = [
  {
    id: 'cod',
    label: 'Післяплата',
    hint: 'Оплата при отриманні у відділенні Нової Пошти',
    requiresInvoice: false,
  },
  {
    id: 'card',
    label: 'Картка онлайн',
    hint: 'Надішлемо посилання на оплату в Telegram',
    requiresInvoice: false,
  },
  {
    id: 'invoice',
    label: 'Безготівкова для ФОП',
    hint: 'Виставимо рахунок на вашу компанію',
    requiresInvoice: true,
  },
]

export const deliveryMethodById = (id, methods = DELIVERY_METHODS) =>
  methods.find((method) => method.id === id) || methods[0] || DELIVERY_METHODS[0]

export const paymentMethodById = (id, methods = PAYMENT_METHODS) =>
  methods.find((method) => method.id === id) || methods[0] || PAYMENT_METHODS[0]

/** What delivery costs for this method and this cart. 0 = free.
 *  A method with its own `freeFrom` threshold wins over the global one, and
 *  two or more pallets always ship free — that is the promise the catalog
 *  makes, so the checkout must honour it. */
export function deliveryPriceFor(methodId, subtotal, methods = DELIVERY_METHODS, pallets = 0) {
  const method = deliveryMethodById(methodId, methods)
  if (!method || !method.price) return 0
  if (Number(pallets) >= PALLETS_FOR_FREE_DELIVERY) return 0
  const threshold = Number(method.freeFrom) || FREE_DELIVERY_FROM
  return Number(subtotal) >= threshold ? 0 : Number(method.price)
}

/** The free-delivery threshold to advertise for this method (0 = none). */
export function freeDeliveryFromFor(methodId, methods = DELIVERY_METHODS) {
  const method = deliveryMethodById(methodId, methods)
  if (!method || !method.price) return 0
  return Number(method.freeFrom) || FREE_DELIVERY_FROM
}

/** "42 410 ₴" — the one money format used across the checkout. */
export const money = (value) => `${Number(value || 0).toLocaleString('uk-UA')} ₴`

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Field-by-field validation. Returns { fieldName: message } — empty when the
 *  invoice can be confirmed. `methods` are the live lists from the admin panel. */
export function validateCheckout(values, { deliveryMethods, paymentMethods } = {}) {
  const errors = {}
  const method = deliveryMethodById(values.deliveryMethod, deliveryMethods)
  const payment = paymentMethodById(values.paymentMethod, paymentMethods)

  if (String(values.name || '').trim().length < 2) {
    errors.name = 'Вкажіть ім’я — щоб ми знали, до кого звертатися'
  }
  if (!isValidUaPhone(values.phone)) {
    errors.phone = 'Вкажіть номер повністю: +380 XX XXX XX XX'
  }
  if (String(values.email || '').trim() && !EMAIL_RE.test(String(values.email).trim())) {
    errors.email = 'Перевірте адресу електронної пошти'
  }
  if (method?.city && String(values.city || '').trim().length < 2) {
    errors.city = 'Вкажіть місто — без нього не порахувати доставку'
  }
  if (method?.branch && String(values.branch || '').trim().length < 2) {
    errors.branch = `Заповніть поле «${method.branchLabel || 'Адреса'}»`
  }
  if (payment?.requiresInvoice) {
    if (String(values.companyName || '').trim().length < 2) {
      errors.companyName = 'Вкажіть назву компанії або ФОП'
    }
    if (String(values.taxId || '').replace(/\D/g, '').length < 8) {
      errors.taxId = 'Вкажіть код ЄДРПОУ — 8 цифр'
    }
  }
  return errors
}
