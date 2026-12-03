// Category-specific listing fields & template catalog schema.
//
// Every catalog section asks for what actually matters in it: a car needs its
// make, year and mileage, a dress needs a size, a flat needs rooms and area.
// ONE schema drives all three places that care:
//   • the seller form (src/features/seller/SellerProductForm.jsx) renders the
//     category, subcategories, condition, price units and fields of the chosen
//     section,
//   • the product page and the catalog card print the filled values,
//   • the admin panel edits the very same keys (declared in admin.config.json).
//
// Values are stored FLAT on the product as `attr_<key>` — the generic admin form
// reads and writes top-level keys only, so a nested `attributes` object would be
// invisible there. `attrKey()` is the single place that naming rule lives.

export const attrKey = (key) => `attr_${key}`

// The condition of the item — values match server.js CONDITION_VALUES,
// labels align with the listing form template.
export const CONDITION_OPTIONS = [
  { value: 'new', label: 'Нове' },
  { value: 'openbox', label: 'Як нове / відкрита упаковка' },
  { value: 'used', label: 'Вживане — відмінний / хороший стан' },
  { value: 'refurbished', label: 'Відновлене' },
  { value: 'damaged', label: 'Потребує ремонту / з дефектом' },
]

export function conditionLabel(value) {
  const found = CONDITION_OPTIONS.find((opt) => opt.value === String(value || ''))
  return found ? found.label : ''
}

// The 11 marketplace collections stored in db.json and accepted by server.js.
export const LISTING_CATEGORIES = [
  { value: 'boxes', label: 'Бокси', hint: 'Збірні набори електроніки', defaultDealType: 'Продам' },
  { value: 'pallets', label: 'Палети', hint: 'Оптові палети для бізнесу', defaultDealType: 'Продам' },
  { value: 'electronics', label: 'Електроніка', hint: 'Смартфони, ноутбуки, техніка', defaultDealType: 'Продам' },
  { value: 'clothing', label: 'Одяг', hint: 'Чоловічий, жіночий, аксесуари', defaultDealType: 'Продам' },
  { value: 'shoes', label: 'Взуття', hint: 'Кросівки, черевики, туфлі', defaultDealType: 'Продам' },
  { value: 'furniture', label: 'Меблі', hint: 'Для дому, інтер’єру та офісу', defaultDealType: 'Продам' },
  { value: 'cars', label: 'Автомобілі', hint: 'Авто, мото, запчастини, шини', defaultDealType: 'Продам' },
  { value: 'realestate', label: 'Нерухомість', hint: 'Квартири, будинки, ділянки', defaultDealType: 'Продаж' },
  { value: 'services', label: 'Послуги', hint: 'Ремонт, перевезення, сервіс', defaultDealType: 'Пропоную послугу' },
  { value: 'kids', label: 'Дитяче', hint: 'Іграшки, одяг, коляски', defaultDealType: 'Продам' },
  { value: 'other', label: 'Інше', hint: 'Дім, сад, хобі, обладнання', defaultDealType: 'Продам' },
]

// Deal types from marketplace_listing_form_template_v2-8.html.
export const LISTING_DEAL_TYPES = [
  'Продам',
  'Куплю',
  'Віддам безкоштовно',
  'Прийму в дар',
  'Обміняю',
  'Шукаю обмін',
  'Здам в оренду',
  'Орендую',
  'Пропоную послугу',
  'Шукаю послугу',
  'Пропоную роботу',
  'Шукаю роботу',
]

export function defaultDealTypeFor(collection) {
  const found = LISTING_CATEGORIES.find((item) => item.value === collection)
  return found?.defaultDealType || 'Продам'
}

// Grouped subcategories per marketplace collection (<optgroup> structure from template).
export const CATEGORY_SUBCATEGORIES = {
  boxes: {
    'Бокси електроніки': ['Мікс електроніки', 'Аудіо та гаджети', 'Комп’ютерна периферія', 'Розумний дім'],
    'Інші бокси': ['Побутова техніка', 'Аксесуари', 'Одяг та взуття', 'Мікс товарів'],
  },
  pallets: {
    'Оптові палети': [
      'Мікс електроніки',
      'Велика побутова техніка',
      'Дрібна побутова техніка',
      'Інструменти та автотовари',
      'Мікс для перепродажу',
    ],
  },
  electronics: {
    'Телефони та планшети': [
      'Apple iPhone',
      'Samsung',
      'Xiaomi / Redmi',
      'Google Pixel',
      'Планшети та e-book',
      'Аксесуари та зарядки',
    ],
    'Комп’ютери та комплектуючі': [
      'Ноутбуки',
      'Стаціонарні ПК',
      'Монітори',
      'Комплектуючі',
      'Периферія та роутери',
    ],
    'Аудіо та відео': ['Телевізори', 'Акустика та колонки', 'Навушники', 'Мікрофони', 'Проєктори', 'Медіаплеєри'],
    'Побутова техніка': [
      'Холодильники',
      'Пральні машини',
      'Пилососи',
      'Кавомашини',
      'Мікрохвильові печі',
      'Плити та духовки',
      'Кондиціонери',
    ],
    'Фото, відео та інше': ['Фотоапарати й об’єктиви', 'Екшн-камери', 'Ігрові приставки', 'Смарт-годинники', 'Електротранспорт', 'Інше'],
  },
  clothing: {
    'Одяг': ['Жіночий одяг', 'Чоловічий одяг', 'Унісекс', 'Верхній одяг', 'Спортивний одяг'],
    'Аксесуари': ['Сумки та рюкзаки', 'Годинники', 'Прикраси', 'Ремені', 'Окуляри'],
  },
  shoes: {
    'Взуття': ['Жіноче взуття', 'Чоловіче взуття', 'Кросівки та кеди', 'Черевики', 'Дитяче взуття'],
  },
  furniture: {
    'Меблі': ['Дивани та крісла', 'Ліжка', 'Шафи та комоди', 'Столи', 'Стільці', 'Кухонні меблі', 'Офісні меблі'],
    'Інтер’єр та дім': ['Декор', 'Килими', 'Картини та дзеркала', 'Штори й текстиль', 'Освітлення'],
  },
  cars: {
    'Легкові автомобілі': ['Седан', 'Хетчбек', 'Універсал', 'Позашляховик / SUV', 'Кросовер', 'Купе', 'Мінівен', 'Пікап', 'Кабріолет'],
    'Мото та комерційний транспорт': ['Мотоцикл', 'Скутер / мопед', 'Квадроцикл', 'Мікроавтобус', 'Вантажівка', 'Причіп', 'Спецтехніка'],
    'Запчастини, шини та аксесуари': [
      'Запчастини двигуна й КПП',
      'Підвіска та гальма',
      'Кузов, оптика, салон',
      'Шини та диски',
      'Колеса в зборі',
      'Автоелектроніка та килимки',
    ],
  },
  realestate: {
    'Продаж нерухомості': ['Квартири', 'Будинки', 'Частини будинку', 'Земельні ділянки', 'Комерційна нерухомість', 'Гаражі'],
    'Оренда нерухомості': ['Квартири подобово', 'Квартири довгостроково', 'Будинки', 'Офіси', 'Магазини', 'Склади'],
    'Інші запити': ['Кімнати', 'Купівля житла', 'Купівля комерції'],
  },
  services: {
    'Послуги': [
      'Ремонт та будівництво',
      'Автосервіс',
      'Перевезення',
      'Краса та здоров’я',
      'Навчання та репетиторство',
      'Прибирання',
      'Фото та відео',
      'IT та комп’ютери',
      'Юридичні',
      'Інші послуги',
    ],
  },
  kids: {
    'Для малюків': ['Коляски', 'Автокрісла', 'Ліжечка', 'Стільчики для годування', 'Манежі', 'Переноски'],
    'Одяг та взуття': ['Одяг для немовлят', 'Одяг для дівчаток', 'Одяг для хлопчиків', 'Дитяче взуття', 'Верхній одяг'],
    'Іграшки та розвиток': ['Іграшки', 'Конструктори', 'Настільні ігри', 'Книги', 'Товари для творчості'],
    'Школа та спорт': ['Рюкзаки', 'Шкільне приладдя', 'Дитячий транспорт', 'Спортивні товари'],
  },
  other: {
    'Дім, сад і ремонт': ['Інструменти', 'Будматеріали', 'Сантехніка', 'Садова техніка', 'Меблі для саду'],
    'Хобі, спорт і дозвілля': ['Велосипеди', 'Тренажери', 'Туризм та кемпінг', 'Музичні інструменти', 'Книги та колекції'],
    'Обладнання для бізнесу': ['Торгове обладнання', 'Ресторанне обладнання', 'Складська техніка', 'Офісна техніка'],
    'Тварини та інше': ['Зоотовари', 'Інші товари', 'Інші пропозиції'],
  },
}

export function subcategoriesFor(collection) {
  return CATEGORY_SUBCATEGORIES[collection] || {}
}

// Price, currency, delivery & contact options aligned with the template.
export const CURRENCY_OPTIONS = [
  { value: 'UAH', label: 'грн (UAH)', symbol: '₴' },
  { value: 'USD', label: 'USD ($)', symbol: '$' },
  { value: 'EUR', label: 'EUR (€)', symbol: '€' },
]

export const PRICE_UNIT_OPTIONS = [
  'За весь товар / об’єкт',
  'За одиницю',
  'За годину',
  'За місяць',
  'За комплект',
  'Договірна',
]

export const DELIVERY_OPTIONS = [
  'Самовивіз',
  'Нова пошта',
  'Укрпошта',
  'Кур’єр',
  'Доставка продавцем',
  'За домовленістю',
]

export const CONTACT_METHOD_OPTIONS = [
  'Дзвінок',
  'Повідомлення на сайті',
  'Telegram',
  'Viber',
  'WhatsApp',
]

const YEARS = Array.from({ length: 37 }, (_, index) => String(2026 - index))
const SHOE_SIZES = Array.from({ length: 13 }, (_, index) => String(35 + index))

export const CATEGORY_FIELDS = {
  boxes: [
    {
      key: 'boxType',
      label: 'Тип боксу',
      type: 'select',
      options: ['Мікс електроніки', 'Побутова техніка', 'Аксесуари', 'Одяг та взуття', 'Мікс'],
    },
    { key: 'weight', label: 'Вага', type: 'number', unit: 'кг', placeholder: '12' },
    { key: 'itemsCount', label: 'Кількість одиниць', type: 'number', unit: 'шт.', placeholder: '25' },
  ],

  pallets: [
    {
      key: 'palletType',
      label: 'Тип палети',
      type: 'select',
      options: ['Мікс електроніки', 'Побутова техніка', 'Аксесуари', 'Одяг та взуття', 'Мікс'],
    },
    {
      key: 'palletSize',
      label: 'Розмір палети',
      type: 'select',
      options: ['Європалета 120×80', '120×100', '120×120', 'Інший'],
    },
    { key: 'weight', label: 'Вага', type: 'number', unit: 'кг', placeholder: '450' },
    { key: 'itemsCount', label: 'Кількість одиниць', type: 'number', unit: 'шт.', placeholder: '120' },
  ],

  electronics: [
    { key: 'brand', label: 'Бренд', type: 'text', placeholder: 'Apple' },
    { key: 'model', label: 'Модель', type: 'text', placeholder: 'iPhone 14 Pro' },
    {
      key: 'storage',
      label: 'Пам’ять',
      type: 'select',
      options: ['32 ГБ', '64 ГБ', '128 ГБ', '256 ГБ', '512 ГБ', '1 ТБ', '2 ТБ'],
    },
    { key: 'color', label: 'Колір', type: 'text', placeholder: 'Чорний' },
    {
      key: 'warranty',
      label: 'Гарантія',
      type: 'select',
      options: ['Без гарантії', '14 днів', '1 місяць', '3 місяці', '6 місяців', '12 місяців'],
    },
    {
      key: 'complectation',
      label: 'Комплектація',
      type: 'select',
      options: ['Повна', 'Часткова', 'Без коробки', 'Лише пристрій'],
    },
    {
      key: 'simCards',
      label: 'SIM-картки',
      type: 'select',
      options: ['1 SIM', '2 SIM', 'eSIM', 'SIM + eSIM'],
    },
    {
      key: 'batteryHealth',
      label: 'Стан акумулятора',
      type: 'select',
      options: ['100%', '90–99%', '80–89%', 'Менше 80%', 'Не застосовується'],
    },
  ],

  clothing: [
    { key: 'brand', label: 'Бренд', type: 'text', placeholder: 'Zara' },
    {
      key: 'gender',
      label: 'Для кого',
      type: 'select',
      options: ['Жіноче', 'Чоловіче', 'Унісекс', 'Дитяче'],
    },
    {
      key: 'size',
      label: 'Розмір',
      type: 'select',
      options: ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'],
    },
    { key: 'color', label: 'Колір', type: 'text', placeholder: 'Синій' },
    { key: 'material', label: 'Матеріал', type: 'text', placeholder: 'Бавовна 100%' },
  ],

  shoes: [
    { key: 'brand', label: 'Бренд', type: 'text', placeholder: 'Nike' },
    {
      key: 'gender',
      label: 'Для кого',
      type: 'select',
      options: ['Жіноче', 'Чоловіче', 'Унісекс', 'Дитяче'],
    },
    { key: 'size', label: 'Розмір (EU)', type: 'select', options: SHOE_SIZES },
    { key: 'color', label: 'Колір', type: 'text', placeholder: 'Білий' },
    { key: 'material', label: 'Матеріал', type: 'text', placeholder: 'Шкіра' },
  ],

  furniture: [
    {
      key: 'furnitureType',
      label: 'Тип меблів',
      type: 'select',
      options: [
        'Диван',
        'Ліжко',
        'Шафа',
        'Стіл',
        'Стілець',
        'Комод',
        'Кухня',
        'Офісні меблі',
        'Інше',
      ],
    },
    {
      key: 'material',
      label: 'Матеріал',
      type: 'select',
      options: ['Дерево', 'ДСП', 'МДФ', 'Метал', 'Скло', 'Тканина', 'Шкіра', 'Комбінований'],
    },
    { key: 'dimensions', label: 'Розміри (Ш×В×Г)', type: 'text', placeholder: '200×90×85 см' },
    { key: 'color', label: 'Колір', type: 'text', placeholder: 'Горіх' },
    {
      key: 'assembly',
      label: 'Потрібне складання',
      type: 'select',
      options: ['Так', 'Ні'],
    },
  ],

  cars: [
    {
      key: 'brand',
      label: 'Марка',
      type: 'select',
      options: [
        'Audi',
        'BMW',
        'Chevrolet',
        'Citroën',
        'Dacia',
        'Daewoo',
        'Fiat',
        'Ford',
        'Honda',
        'Hyundai',
        'Jeep',
        'Kia',
        'Land Rover',
        'Lexus',
        'Mazda',
        'Mercedes-Benz',
        'Mitsubishi',
        'Nissan',
        'Opel',
        'Peugeot',
        'Renault',
        'Seat',
        'Skoda',
        'Subaru',
        'Suzuki',
        'Tesla',
        'Toyota',
        'Volkswagen',
        'Volvo',
        'Інша',
      ],
    },
    { key: 'model', label: 'Модель', type: 'text', placeholder: 'Passat B8' },
    { key: 'year', label: 'Рік випуску', type: 'select', options: YEARS },
    { key: 'mileage', label: 'Пробіг', type: 'number', unit: 'тис. км', placeholder: '145' },
    {
      key: 'fuel',
      label: 'Паливо',
      type: 'select',
      options: ['Бензин', 'Дизель', 'Газ (LPG)', 'Газ / бензин', 'Гібрид', 'Плагін-гібрид', 'Електро'],
    },
    {
      key: 'transmission',
      label: 'Коробка передач',
      type: 'select',
      options: ['Механіка', 'Автомат', 'Варіатор', 'Робот'],
    },
    {
      key: 'bodyType',
      label: 'Кузов',
      type: 'select',
      options: [
        'Седан',
        'Хетчбек',
        'Універсал',
        'Кросовер',
        'Позашляховик / SUV',
        'Купе',
        'Мінівен',
        'Пікап',
        'Кабріолет',
        'Ліфтбек',
      ],
    },
    { key: 'engineVolume', label: 'Об’єм двигуна', type: 'text', placeholder: '2.0 л' },
    { key: 'drive', label: 'Привід', type: 'select', options: ['Передній', 'Задній', 'Повний'] },
    {
      key: 'doors',
      label: 'Кількість дверей',
      type: 'select',
      options: ['2', '3', '4', '5'],
    },
    {
      key: 'color',
      label: 'Колір',
      type: 'select',
      options: ['Білий', 'Чорний', 'Сірий', 'Сріблястий', 'Синій', 'Червоний', 'Зелений', 'Інший'],
    },
    { key: 'vin', label: 'VIN-код', type: 'text', placeholder: 'Необов’язково' },
  ],

  realestate: [
    { key: 'dealType', label: 'Тип угоди', type: 'select', options: ['Продаж', 'Оренда', 'Купівля'] },
    {
      key: 'propertyType',
      label: 'Тип нерухомості',
      type: 'select',
      options: [
        'Квартира',
        'Будинок',
        'Кімната',
        'Земельна ділянка',
        'Комерційна',
        'Гараж',
      ],
    },
    { key: 'rooms', label: 'Кількість кімнат', type: 'select', options: ['1', '2', '3', '4', '5+', 'Студія'] },
    { key: 'area', label: 'Площа', type: 'number', unit: 'м²', placeholder: '68' },
    { key: 'livingArea', label: 'Житлова площа', type: 'number', unit: 'м²', placeholder: '42' },
    { key: 'landArea', label: 'Площа ділянки', type: 'number', unit: 'соток', placeholder: '6' },
    { key: 'floor', label: 'Поверх', type: 'text', placeholder: '5' },
    { key: 'floorsTotal', label: 'Поверховість', type: 'number', unit: 'пов.', placeholder: '9' },
    {
      key: 'repair',
      label: 'Стан ремонту',
      type: 'select',
      options: ['Без ремонту', 'Житловий стан', 'Косметичний', 'Євроремонт', 'Дизайнерський'],
    },
  ],

  services: [
    {
      key: 'serviceType',
      label: 'Вид послуги',
      type: 'select',
      options: [
        'Ремонт',
        'Будівництво',
        'Прибирання',
        'Навчання',
        'Краса та здоров’я',
        'Перевезення',
        'IT та дизайн',
        'Інше',
      ],
    },
    {
      key: 'priceUnit',
      label: 'Ціна вказана за',
      type: 'select',
      options: ['Годину', 'Послугу', 'м²', 'Проєкт', 'Договірна'],
    },
    {
      key: 'experience',
      label: 'Досвід роботи',
      type: 'select',
      options: ['До 1 року', '1–3 роки', '3–5 років', 'Понад 5 років'],
    },
    {
      key: 'visitType',
      label: 'Формат роботи',
      type: 'select',
      options: ['На місці', 'У клієнта / з виїздом', 'У майстерні', 'Онлайн'],
    },
    { key: 'serviceDistrict', label: 'Район обслуговування', type: 'text', placeholder: 'Усе місто' },
  ],

  kids: [
    {
      key: 'ageGroup',
      label: 'Вік дитини',
      type: 'select',
      options: ['0–6 міс.', '6–12 міс.', '1–3 роки', '3–6 років', '6–10 років', '10+ років'],
    },
    {
      key: 'gender',
      label: 'Для кого',
      type: 'select',
      options: ['Для дівчинки', 'Для хлопчика', 'Унісекс'],
    },
    { key: 'size', label: 'Розмір / зріст', type: 'text', placeholder: '104 см' },
    { key: 'brand', label: 'Бренд', type: 'text', placeholder: 'Chicco' },
  ],

  other: [
    { key: 'brand', label: 'Бренд / виробник', type: 'text' },
    { key: 'model', label: 'Модель / артикул', type: 'text' },
    { key: 'size', label: 'Розмір', type: 'text' },
    { key: 'color', label: 'Колір', type: 'text' },
  ],
}

/** The fields a given catalog section asks for. */
export function fieldsFor(collection) {
  return CATEGORY_FIELDS[collection] || []
}

/**
 * The filled attributes of one product, ready to print:
 * [{ key, label, value }] — empty values are dropped, numbers get their unit.
 */
export function attributeRows(item, collection) {
  if (!item) return []
  const extra = []
  const subcategory = String(item[attrKey('subcategory')] || '').trim()
  if (subcategory) {
    extra.push({ key: 'subcategory', label: 'Підкатегорія', value: subcategory })
  }
  const article = String(item[attrKey('article')] || '').trim()
  if (article) {
    extra.push({ key: 'article', label: 'Артикул', value: article })
  }

  const schemaRows = fieldsFor(collection)
    .map((field) => {
      const raw = item[attrKey(field.key)]
      if (raw === undefined || raw === null || String(raw).trim() === '') return null
      const value =
        field.type === 'number' && field.unit ? `${raw} ${field.unit}` : String(raw).trim()
      return { key: field.key, label: field.label, value }
    })
    .filter(Boolean)

  return [...extra, ...schemaRows]
}

// Which two characteristics a catalog card shows — the ones that actually help
// someone decide while scrolling. Kept here rather than as a flag on each field
// so the per-section choice is readable in one place.
const CARD_KEYS = {
  boxes: ['boxType', 'weight'],
  pallets: ['itemsCount', 'weight'],
  electronics: ['storage', 'warranty'],
  clothing: ['size', 'color'],
  shoes: ['size', 'color'],
  furniture: ['furnitureType', 'dimensions'],
  cars: ['year', 'mileage'],
  realestate: ['area', 'repair'],
  services: ['priceUnit', 'experience'],
  kids: ['ageGroup', 'size'],
  other: ['brand', 'size'],
}

/** The two most telling attributes — what a catalog card shows as chips. */
export function cardAttributes(item, collection) {
  const rows = attributeRows(item, collection)
  const preferred = CARD_KEYS[collection] || []
  const picked = preferred
    .map((key) => rows.find((row) => row.key === key))
    .filter(Boolean)
  return (picked.length ? picked : rows).slice(0, 2)
}
