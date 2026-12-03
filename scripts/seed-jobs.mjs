// Seed script: the «Робота та вакансії» section.
// Run once: node scripts/seed-jobs.mjs
//
// It adds three things to db.json:
//   • `jobs`            — the vacancies shown on /jobs
//   • `jobApplications` — the replies a candidate sends from a vacancy page
//   • the «Робота» tile in `categories` and the editable texts of the section
//
// The script is idempotent: running it twice does not duplicate anything.
import { readFileSync, writeFileSync } from 'fs'

const db = JSON.parse(readFileSync('db.json', 'utf8'))

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()

const jobs = [
  {
    id: 'job-1',
    title: 'Комірник на склад електроніки',
    slug: 'komirnyk-sklad-elektroniky',
    company: 'BoxAmazon',
    category: 'Логістика',
    employmentType: 'full-time',
    salaryFrom: 25000,
    salaryTo: 32000,
    salaryPeriod: 'month',
    region: 'Київська',
    city: 'Київ',
    remote: false,
    description:
      'Шукаємо комірника на склад електроніки в Києві. Ви приймаєте поставки з США та Європи, перевіряєте комплектацію, розкладаєте товар за комірками й готуєте замовлення до відправки. Склад теплий, зміни по 8 годин, з 9:00 до 18:00.',
    responsibilities: [
      'Приймання та перевірка поставок за накладними',
      'Розміщення товару за комірками та адресним зберіганням',
      'Комплектація замовлень за листами відправки',
      'Інвентаризація раз на місяць',
      'Підтримка порядку на складі',
    ],
    requirements: [
      'Досвід роботи на складі від 6 місяців — бажано',
      'Уважність до деталей: серійні номери, комплектація',
      'Впевнене користування сканером штрихкодів',
      'Готовність піднімати до 20 кг',
    ],
    conditions: [
      'Офіційне працевлаштування з першого дня',
      'Зарплата двічі на місяць на картку',
      'Безкоштовний обід на складі',
      'Знижка 15% на товари магазину',
    ],
    contactName: 'Олена, HR',
    featured: true,
    moderationStatus: 'approved',
    publishedAt: daysAgo(2),
    createdAt: daysAgo(2),
  },
  {
    id: 'job-2',
    title: 'Менеджер з продажу на маркетплейсі',
    slug: 'menedzher-z-prodazhu-marketplace',
    company: 'BoxAmazon',
    category: 'Продажі',
    employmentType: 'full-time',
    salaryFrom: 20000,
    salaryTo: 45000,
    salaryPeriod: 'month',
    region: 'Київська',
    city: 'Київ',
    remote: true,
    description:
      'Продаєте бокси та палети електроніки: відповідаєте на запити покупців у чаті й Telegram, готуєте комерційні пропозиції, супроводжуєте замовлення до відправки. Два дні на тиждень можна працювати віддалено.',
    responsibilities: [
      'Обробка вхідних запитів у чаті та Telegram',
      'Підготовка пропозицій для оптових покупців',
      'Ведення замовлення від оплати до відправки',
      'Робота з постійними клієнтами та повторними продажами',
    ],
    requirements: [
      'Досвід у продажах від 1 року',
      'Грамотна українська мова, чітке письмо',
      'Впевнене користування CRM або готовність швидко навчитися',
      'Розуміння електроніки — буде плюсом',
    ],
    conditions: [
      'Оклад 20 000 ₴ + бонус від продажів',
      'Гнучкий графік, 2 дні на тиждень віддалено',
      'Навчання продукту за рахунок компанії',
      'Ріст до керівника напрямку',
    ],
    contactName: 'Андрій, керівник продажів',
    featured: true,
    moderationStatus: 'approved',
    publishedAt: daysAgo(4),
    createdAt: daysAgo(4),
  },
  {
    id: 'job-3',
    title: 'Контент-менеджер маркетплейсу',
    slug: 'kontent-menedzher-marketplace',
    company: 'BoxAmazon',
    category: 'Маркетинг',
    employmentType: 'remote',
    salaryFrom: 18000,
    salaryTo: 24000,
    salaryPeriod: 'month',
    region: 'Київська',
    city: 'Київ',
    remote: true,
    description:
      'Наповнюєте картки товарів: описи, характеристики, фото, ціни. Стежите, щоб у каталозі не було дублів і помилок, готуєте тексти для сторінок сайту та статей.',
    responsibilities: [
      'Створення та редагування карток товарів',
      'Перевірка фото й описів перед публікацією',
      'Написання текстів для сторінок і статей',
      'Робота з адмінпанеллю сайту',
    ],
    requirements: [
      'Грамотна українська мова',
      'Уважність до деталей',
      'Базові навички роботи з фото: обрізка, розмір',
      'Досвід із контентом — бажано',
    ],
    conditions: [
      'Повністю віддалена робота',
      'Гнучкий графік: 20–40 годин на тиждень',
      'Оплата двічі на місяць',
      'Чіткі задачі без мікроменеджменту',
    ],
    contactName: 'Ірина, контент-відділ',
    featured: false,
    moderationStatus: 'approved',
    publishedAt: daysAgo(6),
    createdAt: daysAgo(6),
  },
  {
    id: 'job-4',
    title: 'Водій-експедитор (категорія B)',
    slug: 'vodii-ekspedytor-lviv',
    company: 'BoxAmazon',
    category: 'Логістика',
    employmentType: 'full-time',
    salaryFrom: 28000,
    salaryTo: 35000,
    salaryPeriod: 'month',
    region: 'Львівська',
    city: 'Львів',
    remote: false,
    description:
      'Доставляєте замовлення по Львову та області, забираєте поставки з відділень перевізників. Автомобіль компанії, пальне та ремонт — за наш рахунок.',
    responsibilities: [
      'Доставка замовлень покупцям за маршрутом',
      'Забір поставок з відділень перевізників',
      'Оформлення документів на відправку',
      'Догляд за автомобілем компанії',
    ],
    requirements: [
      'Права категорії B, стаж від 2 років',
      'Досвід роботи на доставці — бажано',
      'Охайність і пунктуальність',
      'Знання Львова та області',
    ],
    conditions: [
      'Автомобіль, пальне та ремонт — за рахунок компанії',
      'Офіційне працевлаштування',
      'Понеділок–п’ятниця, з 9:00 до 18:00',
      'Премія за відсутність запізнень',
    ],
    contactName: 'Микола, логістика',
    featured: false,
    moderationStatus: 'approved',
    publishedAt: daysAgo(8),
    createdAt: daysAgo(8),
  },
  {
    id: 'job-5',
    title: 'Пакувальник замовлень',
    slug: 'pakuvalnyk-zamovlen-odesa',
    company: 'BoxAmazon',
    category: 'Логістика',
    employmentType: 'part-time',
    salaryFrom: 180,
    salaryTo: 220,
    salaryPeriod: 'hour',
    region: 'Одеська',
    city: 'Одеса',
    remote: false,
    description:
      'Пакуєте замовлення перед відправкою: перевіряєте комплектацію, обгортаєте техніку, клеїте етикетки. Підійде як підробіток — графік складаємо разом.',
    responsibilities: [
      'Пакування товару за стандартами магазину',
      'Перевірка комплектації перед відправкою',
      'Наклеювання етикеток і маркування',
      'Підтримка порядку на ділянці пакування',
    ],
    requirements: [
      'Акуратність і швидкість',
      'Готовність працювати стоячи',
      'Без досвіду — навчимо',
    ],
    conditions: [
      'Оплата 180–220 ₴ за годину',
      'Гнучкий графік: 4–6 годин на день',
      'Виплати щотижня',
      'Робота поруч із центром Одеси',
    ],
    contactName: 'Сергій, склад',
    featured: false,
    moderationStatus: 'approved',
    publishedAt: daysAgo(11),
    createdAt: daysAgo(11),
  },
  {
    id: 'job-6',
    title: 'Майстер з ремонту техніки',
    slug: 'maister-z-remontu-tekhniky-dnipro',
    company: 'BoxAmazon',
    category: 'Сервіс',
    employmentType: 'full-time',
    salaryFrom: 30000,
    salaryTo: 0,
    salaryPeriod: 'month',
    region: 'Дніпропетровська',
    city: 'Дніпро',
    remote: false,
    description:
      'Діагностуєте та ремонтуєте електроніку з наших поставок: смартфони, ноутбуки, навушники, розумні годинники. Частину техніки відновлюємо перед продажем.',
    responsibilities: [
      'Діагностика несправностей',
      'Ремонт і заміна комплектуючих',
      'Відновлення техніки перед продажем',
      'Ведення обліку ремонтів',
    ],
    requirements: [
      'Досвід ремонту електроніки від 1 року',
      'Базове розуміння схемотехніки',
      'Акуратність у роботі з інструментом',
      'Готовність працювати з паяльною станцією',
    ],
    conditions: [
      'Зарплата від 30 000 ₴ за результатами співбесіди',
      'Обладнане робоче місце та інструмент',
      'Офіційне працевлаштування',
      'Знижка на товари магазину',
    ],
    contactName: 'Віталій, сервісний центр',
    featured: false,
    moderationStatus: 'approved',
    publishedAt: daysAgo(14),
    createdAt: daysAgo(14),
  },
]

db.jobs = jobs
db.jobApplications = Array.isArray(db.jobApplications) ? db.jobApplications : []

// The «Робота» tile of the home page category grid.
if (!db.categories.some((c) => c.slug === 'jobs')) {
  db.categories.push({
    id: String(db.categories.length + 1),
    name: 'Робота',
    slug: 'jobs',
    description: 'Вакансії та робота в Україні — склад, продажі, логістика, сервіс',
    imageUrl: '/uploads/1794863420984-b54b7cc3.jpg',
    imageWidth: 768,
    imageHeight: 1024,
    avgColor: '#7a7d72',
    order: 12,
  })
}

// Editable texts of the section — the owner can rename everything in the panel.
const texts = [
  ['nav.jobs', 'Меню: Робота', 'Робота', 'Шапка'],
  ['footer.jobs', 'Підвал: Робота', 'Робота та вакансії', 'Підвал'],
  ['jobs.badge', 'Робота: надзаголовок', 'Робота та вакансії', 'Робота'],
  ['jobs.title', 'Робота: заголовок', 'Робота в Україні', 'Робота'],
  [
    'jobs.subtitle',
    'Робота: підзаголовок',
    'Вакансії складу, продажів, логістики та сервісу. Обирайте посаду, читайте умови й відгукуйтеся в один клік.',
    'Робота',
  ],
  ['jobs.searchPlaceholder', 'Робота: пошук', 'Посада, компанія або місто', 'Робота'],
  ['jobs.postCta', 'Робота: кнопка розміщення', 'Розмістити вакансію', 'Робота'],
  ['jobs.emptyTitle', 'Робота: нічого не знайдено', 'Вакансій не знайдено', 'Робота'],
  [
    'jobs.emptyText',
    'Робота: текст порожнього стану',
    'Спробуйте інший запит або скиньте фільтри — можливо, підійде інша посада.',
    'Робота',
  ],
]

const maxId = db.siteTexts.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0)
let nextId = maxId + 1
for (const [key, label, value, section] of texts) {
  if (db.siteTexts.some((row) => row.key === key)) continue
  db.siteTexts.push({ id: String(nextId), key, label, value, section })
  nextId += 1
}

writeFileSync('db.json', JSON.stringify(db, null, 2))
console.log(`jobs: ${db.jobs.length}, jobApplications: ${db.jobApplications.length}`)
