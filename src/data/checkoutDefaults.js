// Default content of the checkout page («Покладна»).
//
// This file is the single source of truth for what the page says and which
// delivery / payment methods it offers BEFORE the owner edits anything. The
// admin panel stores the owner's version in db.json (`checkoutSettings`,
// `deliveryMethods`, `paymentMethods`); these objects are the fallback the page
// renders when a record is missing, and the seed script writes them into
// db.json on a fresh install.
//
// Ids of the methods are stable on purpose: an order stores the id it was
// placed with, so renaming a method must never change its id.

export const CHECKOUT_SETTINGS_DEFAULTS = {
  id: 'checkout',
  // Заголовок і вступ
  badge: 'Покладна',
  title: 'Оформлення замовлення',
  intro:
    'Заповніть контакти, доставку та оплату — ми підтвердимо замовлення телефоном або в Telegram. Реєстрація не потрібна.',
  // Поля форми
  nameLabel: 'Ім’я та прізвище',
  namePlaceholder: 'Олена Ковальчук',
  phoneLabel: 'Телефон',
  phonePlaceholder: '+380 67 123 45 67',
  phoneHint: 'Формат: +380 XX XXX XX XX',
  emailLabel: 'Електронна пошта',
  emailPlaceholder: 'you@example.com',
  emailHint: 'Необов’язково — надішлемо копію покладної.',
  cityLabel: 'Місто',
  cityPlaceholder: 'Київ',
  commentLabel: 'Коментар до замовлення',
  commentPlaceholder: 'Наприклад: відправити після 18:00',
  companyLabel: 'Назва компанії або ФОП',
  companyPlaceholder: 'ФОП Ковальчук О. І.',
  taxIdLabel: 'Код ЄДРПОУ',
  taxIdPlaceholder: '12345678',
  // Самовивіз
  pickupTitle: 'Самовивіз зі складу',
  pickupAddress: 'Київ — точну адресу надішлемо після підтвердження',
  pickupHours: 'Пн–Сб: 10:00 – 18:00',
  pickupNote:
    'Склад у Києві. Точну адресу та години роботи надішлемо в Telegram після підтвердження замовлення.',
  // Кнопка та підтвердження
  submitLabel: 'Підтвердити замовлення',
  sendingLabel: 'Надсилаємо…',
  successBadge: 'Покладна прийнята',
  successTitle: 'Замовлення оформлено',
  successText:
    'Дякуємо! Ми отримали вашу покладну і зв’яжемося найближчим часом, щоб підтвердити доставку та оплату.',
  successContinue: 'Продовжити покупки',
  successTelegram: 'Написати в Telegram',
  errorSend: 'Не вдалося надіслати замовлення. Спробуйте ще раз або напишіть у Telegram.',
  trust1: 'Підтверджуємо замовлення телефоном',
  trust2: 'Оплата після перевірки товару',
  trust3: 'Обмін і повернення — 14 днів',
  legal:
    'Натискаючи «Підтвердити замовлення», ви погоджуєтесь на обробку даних для виконання замовлення.',
  // Оплата замовлення (сторінка /payment/:orderId)
  paymentBadge: 'Оплата замовлення',
  paymentTitle: 'Оплатіть замовлення карткою',
  paymentIntro:
    'Замовлення прийнято. Залишився один крок — перекажіть суму на картку нижче. Ми підтвердимо оплату та відправимо посилку.',
  paymentOrderLabel: 'Номер замовлення',
  paymentAmountLabel: 'До сплати',
  paymentCardLabel: 'Картка для оплати',
  paymentCardNumber: '5355 5714 1684 1005',
  paymentCardHolder: 'Market',
  paymentCardHolderLabel: 'Отримувач',
  paymentCopyLabel: 'Скопіювати номер',
  paymentCopiedLabel: 'Номер скопійовано',
  paymentInstructions:
    '1. Перекажіть суму на картку вище у застосунку вашого банку.\n2. У коментарі до переказу вкажіть номер замовлення.\n3. Поверніться сюди та натисніть «Я оплатив(ла)» — ми побачимо платіж і підтвердимо його.',
  paymentConfirmLabel: 'Я оплатив(ла)',
  paymentNote:
    'Переказ зазвичай надходить за 1–5 хвилин. Якщо щось пішло не так — напишіть нам у Telegram, допоможемо.',
  paymentThanksTitle: 'Дякуємо, оплату прийнято в обробку',
  paymentThanksText:
    'Ми перевіримо платіж і підтвердимо замовлення в Telegram або телефоном. Посилку відправимо одразу після підтвердження.',
  paymentBackLabel: 'Повернутися до каталогу',
  // Порожній кошик
  emptyTitle: 'Покладна порожня',
  emptyText: 'Додайте бокси чи палети з каталогу — і ми одразу перейдемо до оформлення.',
  emptyButton: 'До каталогу',
}

export const DELIVERY_METHODS_DEFAULTS = [
  {
    id: 'np-branch',
    name: 'Нова Пошта — відділення',
    description: 'Заберете посилку у зручному відділенні або поштоматі',
    price: 70,
    freeFrom: 2000,
    needsCity: true,
    needsBranch: true,
    branchLabel: 'Відділення або поштомат',
    branchPlaceholder: 'Наприклад: № 12, вул. Хрещатик, 22',
    enabled: true,
    order: 1,
  },
  {
    id: 'np-courier',
    name: 'Нова Пошта — кур’єр',
    description: 'Привеземо за вашою адресою, за тарифом перевізника',
    price: 120,
    freeFrom: 2000,
    needsCity: true,
    needsBranch: true,
    branchLabel: 'Адреса доставки',
    branchPlaceholder: 'Вулиця, будинок, квартира',
    enabled: true,
    order: 2,
  },
  {
    id: 'pickup',
    name: 'Самовивіз зі складу',
    description: 'Заберете особисто, безкоштовно — адресу надішлемо після підтвердження',
    price: 0,
    freeFrom: 0,
    needsCity: false,
    needsBranch: false,
    branchLabel: '',
    branchPlaceholder: '',
    enabled: true,
    order: 3,
  },
]

export const PAYMENT_METHODS_DEFAULTS = [
  {
    id: 'cod',
    name: 'Післяплата',
    description: 'Оплата при отриманні у відділенні Нової Пошти',
    requiresInvoice: false,
    enabled: true,
    order: 1,
  },
  {
    id: 'card',
    name: 'Картка онлайн',
    description: 'Надішлемо посилання на оплату в Telegram',
    requiresInvoice: false,
    enabled: true,
    order: 2,
  },
  {
    id: 'invoice',
    name: 'Безготівкова для ФОП',
    description: 'Виставимо рахунок на вашу компанію',
    requiresInvoice: true,
    enabled: true,
    order: 3,
  },
]
