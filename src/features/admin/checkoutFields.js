// The admin form of the checkout page («Оформлення замовлення»).
//
// One screen edits everything the buyer sees on /checkout: the texts of the
// page (the `checkoutSettings` record) and the delivery / payment methods
// (their own collections, edited as repeatable rows). The definitions live
// here, not in the screen, so the panel and the page can never drift apart —
// the keys are the same ones src/data/checkoutDefaults.js seeds and
// src/services/checkoutApi.js reads.
//
// Nothing in this file renders: it is the shape of the form, so the screen
// stays a layout and the wording stays in one readable list.

/** The text blocks of the page, in the order the owner reads them. */
export const CHECKOUT_TEXT_GROUPS = [
  {
    id: 'heading',
    label: 'Заголовок і вступ',
    hint: 'Перше, що бачить покупець, коли натиснув «Купити».',
    fields: [
      { name: 'badge', label: 'Напис над заголовком', type: 'text', hint: 'Маленький напис над назвою сторінки.' },
      { name: 'title', label: 'Заголовок сторінки', type: 'text', required: true },
      { name: 'intro', label: 'Вступ під заголовком', type: 'textarea', hint: '1–2 речення: що робити покупцю на цій сторінці.' },
    ],
  },
  {
    id: 'fields',
    label: 'Поля форми',
    hint: 'Підписи та підказки в полях, які заповнює покупець.',
    fields: [
      { name: 'nameLabel', label: 'Поле «Ім’я» — підпис', type: 'text' },
      { name: 'namePlaceholder', label: 'Поле «Ім’я» — підказка', type: 'text' },
      { name: 'phoneLabel', label: 'Поле «Телефон» — підпис', type: 'text' },
      { name: 'phonePlaceholder', label: 'Поле «Телефон» — підказка', type: 'text' },
      { name: 'phoneHint', label: 'Поле «Телефон» — пояснення', type: 'text' },
      { name: 'emailLabel', label: 'Поле «Пошта» — підпис', type: 'text' },
      { name: 'emailPlaceholder', label: 'Поле «Пошта» — підказка', type: 'text' },
      { name: 'emailHint', label: 'Поле «Пошта» — пояснення', type: 'text' },
      { name: 'cityLabel', label: 'Поле «Місто» — підпис', type: 'text' },
      { name: 'cityPlaceholder', label: 'Поле «Місто» — підказка', type: 'text' },
      { name: 'commentLabel', label: 'Поле «Коментар» — підпис', type: 'text' },
      { name: 'commentPlaceholder', label: 'Поле «Коментар» — підказка', type: 'text' },
      {
        name: 'companyLabel',
        label: 'Поле «Компанія» — підпис',
        type: 'text',
        hint: 'Показується, коли покупець обирає безготівкову оплату.',
      },
      { name: 'companyPlaceholder', label: 'Поле «Компанія» — підказка', type: 'text' },
      { name: 'taxIdLabel', label: 'Поле «Код ЄДРПОУ» — підпис', type: 'text' },
      { name: 'taxIdPlaceholder', label: 'Поле «Код ЄДРПОУ» — підказка', type: 'text' },
    ],
  },
  {
    id: 'pickup',
    label: 'Самовивіз',
    hint: 'Що покупець бачить, коли обрав самовивіз зі складу.',
    fields: [
      { name: 'pickupTitle', label: 'Заголовок самовивозу', type: 'text' },
      { name: 'pickupAddress', label: 'Адреса складу', type: 'text' },
      { name: 'pickupHours', label: 'Години роботи', type: 'text' },
      { name: 'pickupNote', label: 'Примітка про самовивіз', type: 'textarea' },
    ],
  },
  {
    id: 'confirm',
    label: 'Кнопка та підтвердження',
    hint: 'Зелена кнопка та дрібний текст під нею. Повідомлення після замовлення — у блоці «Оплата карткою».',
    fields: [
      { name: 'submitLabel', label: 'Напис на зеленій кнопці', type: 'text', required: true },
      { name: 'sendingLabel', label: 'Напис, поки замовлення надсилається', type: 'text' },
      {
        name: 'errorSend',
        label: 'Помилка надсилання',
        type: 'textarea',
        hint: 'Що покупець побачить, якщо замовлення не вдалося надіслати.',
      },
      { name: 'trust1', label: 'Перевага 1', type: 'text' },
      { name: 'trust2', label: 'Перевага 2', type: 'text' },
      { name: 'trust3', label: 'Перевага 3', type: 'text' },
      { name: 'legal', label: 'Дрібний текст під кнопкою', type: 'textarea' },
    ],
  },
  {
    id: 'payment',
    label: 'Оплата карткою',
    hint: 'Сторінка, яку покупець бачить після підтвердження замовлення: номер картки, сума та інструкція.',
    fields: [
      { name: 'paymentBadge', label: 'Напис над заголовком', type: 'text' },
      { name: 'paymentTitle', label: 'Заголовок сторінки оплати', type: 'text', required: true },
      {
        name: 'paymentIntro',
        label: 'Вступ під заголовком',
        type: 'textarea',
        hint: '1–2 речення: що покупцю зробити далі.',
      },
      { name: 'paymentOrderLabel', label: 'Підпис «Номер замовлення»', type: 'text' },
      { name: 'paymentAmountLabel', label: 'Підпис «До сплати»', type: 'text' },
      {
        name: 'paymentCardNumber',
        label: 'Номер картки',
        type: 'text',
        required: true,
        hint: 'Можна з пробілами: 5355 5714 1684 1005. Показуємо великим шрифтом.',
      },
      { name: 'paymentCardLabel', label: 'Підпис над номером картки', type: 'text' },
      {
        name: 'paymentCardHolder',
        label: 'Отримувач (ім’я на картці)',
        type: 'text',
        hint: 'Так, як у застосунку банку — покупець звіряє перед переказом.',
      },
      { name: 'paymentCardHolderLabel', label: 'Підпис «Отримувач»', type: 'text' },
      { name: 'paymentCopyLabel', label: 'Кнопка «Скопіювати номер»', type: 'text' },
      { name: 'paymentCopiedLabel', label: 'Напис після копіювання', type: 'text' },
      {
        name: 'paymentInstructions',
        label: 'Інструкція з оплати',
        type: 'textarea',
        hint: 'Кожен рядок — окремий пункт. Нумерацію можна писати вручну: «1. …».',
      },
      { name: 'paymentConfirmLabel', label: 'Кнопка «Я оплатив(ла)»', type: 'text', required: true },
      {
        name: 'paymentNote',
        label: 'Дрібна примітка під кнопкою',
        type: 'textarea',
        hint: 'Наприклад: скільки йде переказ і куди писати, якщо не вийшло.',
      },
      { name: 'paymentThanksTitle', label: 'Заголовок після підтвердження оплати', type: 'text' },
      { name: 'paymentThanksText', label: 'Текст після підтвердження оплати', type: 'textarea' },
      { name: 'paymentBackLabel', label: 'Кнопка «Повернутися до каталогу»', type: 'text' },
    ],
  },
  {
    id: 'empty',
    label: 'Порожня покладна',
    hint: 'Сторінка, яку покупець побачить, якщо кошик порожній.',
    fields: [
      { name: 'emptyTitle', label: 'Заголовок', type: 'text' },
      { name: 'emptyText', label: 'Текст', type: 'textarea' },
      { name: 'emptyButton', label: 'Напис на кнопці', type: 'text' },
    ],
  },
]

/** Every text field of the page, flattened — used for validation. */
export function checkoutTextFields() {
  return CHECKOUT_TEXT_GROUPS.flatMap((group) => group.fields)
}

/** One delivery method, as the owner edits it. `id` is created once and never
 *  changes: an order stores the id it was placed with, so renaming a method
 *  must not break the order history. */
export const DELIVERY_ROW_FIELDS = [
  { name: 'name', label: 'Назва способу', type: 'text', required: true, hint: 'Так, як побачить покупець: «Нова Пошта — відділення».' },
  { name: 'description', label: 'Опис під назвою', type: 'textarea', hint: 'Один рядок: що саме отримає покупець.' },
  { name: 'price', label: 'Вартість доставки (грн)', type: 'money' },
  { name: 'freeFrom', label: 'Безкоштовно від (грн)', type: 'money', hint: '0 — доставка завжди платна.' },
  { name: 'needsCity', label: 'Питати місто', type: 'boolean', onLabel: 'Питаємо місто', offLabel: 'Місто не потрібне' },
  {
    name: 'needsBranch',
    label: 'Питати відділення або адресу',
    type: 'boolean',
    onLabel: 'Питаємо відділення',
    offLabel: 'Не питаємо',
  },
  { name: 'branchLabel', label: 'Підпис поля адреси', type: 'text', hint: 'Наприклад: «Відділення або поштомат».' },
  { name: 'branchPlaceholder', label: 'Підказка поля адреси', type: 'text' },
  { name: 'enabled', label: 'Показувати на сайті', type: 'boolean', onLabel: 'Показуємо покупцю', offLabel: 'Вимкнено' },
]

/** One payment method. */
export const PAYMENT_ROW_FIELDS = [
  { name: 'name', label: 'Назва способу', type: 'text', required: true, hint: 'Наприклад: «Післяплата».' },
  { name: 'description', label: 'Опис під назвою', type: 'textarea' },
  {
    name: 'requiresInvoice',
    label: 'Питати дані компанії',
    type: 'boolean',
    onLabel: 'Питаємо назву та код ЄДРПОУ',
    offLabel: 'Не питаємо',
  },
  { name: 'enabled', label: 'Показувати на сайті', type: 'boolean', onLabel: 'Показуємо покупцю', offLabel: 'Вимкнено' },
]

const newId = (prefix, index) =>
  `${prefix}-${Date.now().toString(36)}${index.toString(36)}`.toLowerCase()

export function newDeliveryRow(index = 0) {
  return {
    id: newId('delivery', index),
    name: '',
    description: '',
    price: 0,
    freeFrom: 0,
    needsCity: true,
    needsBranch: true,
    branchLabel: '',
    branchPlaceholder: '',
    enabled: true,
    order: index + 1,
  }
}

export function newPaymentRow(index = 0) {
  return {
    id: newId('payment', index),
    name: '',
    description: '',
    requiresInvoice: false,
    enabled: true,
    order: index + 1,
  }
}

/** Rows in the owner's order, with a stable id on every one of them. */
export function sortRows(rows, prefix) {
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => row && typeof row === 'object')
    .map((row, index) => ({
      ...row,
      id: row.id != null && String(row.id).trim() !== '' ? String(row.id) : newId(prefix, index),
      order: Number(row.order) || index + 1,
    }))
    .sort((a, b) => a.order - b.order)
}
