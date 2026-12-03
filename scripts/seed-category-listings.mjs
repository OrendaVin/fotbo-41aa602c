// Seed script: demo listings in the sections that were still empty.
//
// The catalog reads eleven collections; only «Бокси» had positions, so every
// other section opened on an empty grid. These listings fill them with realistic
// Ukrainian examples — and, more importantly, they carry the section-specific
// fields (attr_brand, attr_year, attr_size…) so the new characteristics are
// visible on the cards and on the product pages straight away.
//
// Run once: node scripts/seed-category-listings.mjs
// Re-running is safe: a listing whose slug already exists is skipped.
import { readFileSync, writeFileSync } from 'fs'

const DB_PATH = new URL('../db.json', import.meta.url)
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))

const SELLERS = Object.fromEntries((db.sellers || []).map((seller) => [seller.name, seller.id]))

const photo = (url, avgColor) => ({ url, avgColor })

const LISTINGS = {
  electronics: [
    {
      name: 'Смартфон Samsung Galaxy S23, 256 ГБ',
      slug: 'samsung-galaxy-s23-256',
      price: 21500,
      country: 'Україна',
      city: 'Київ',
      condition: 'used',
      quantity: 1,
      delivery: 'Нова пошта, 1–3 дні',
      bargaining: true,
      seller: 'ТехноСвіт',
      description:
        'Смартфон у відмінному стані, використовувався пів року. Екран без подряпин, акумулятор тримає повний день. Повний комплект: телефон, кабель, оригінальна коробка. Огляд можливий у Києві або відправка Новою поштою.',
      specs: ['Стан: ідеальний', 'Комплект: повний', 'Огляд: можливий'],
      attrs: {
        brand: 'Samsung',
        model: 'Galaxy S23',
        storage: '256 ГБ',
        color: 'Чорний',
        warranty: '3 місяці',
      },
      image: photo(
        'https://images.pexels.com/photos/6753223/pexels-photo-6753223.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#1E2E31'
      ),
    },
    {
      name: 'Ноутбук Lenovo IdeaPad 5, 16 ГБ / 512 ГБ',
      slug: 'lenovo-ideapad-5-512',
      price: 18900,
      country: 'Польща',
      city: 'Львів',
      condition: 'new',
      quantity: 3,
      delivery: 'Нова пошта або самовивіз зі Львова',
      bargaining: false,
      seller: 'Digital Box UA',
      description:
        'Новий ноутбук у заводській упаковці. Ryzen 5, 16 ГБ оперативної пам’яті, SSD 512 ГБ, екран 15,6″ IPS. Гарантія магазину 12 місяців. Є кілька одиниць у наявності — ціна за один.',
      specs: ['Процесор: Ryzen 5', 'Екран: 15,6″ IPS', 'Стан: новий, заводська упаковка'],
      attrs: {
        brand: 'Lenovo',
        model: 'IdeaPad 5',
        storage: '512 ГБ',
        color: 'Сірий',
        warranty: '12 місяців',
      },
      image: photo(
        'https://images.pexels.com/photos/7742500/pexels-photo-7742500.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#B3ACB4'
      ),
    },
  ],

  clothing: [
    {
      name: 'Сукня вечірня атласна, розмір M',
      slug: 'suknia-atlasna-m',
      price: 1450,
      country: 'Туреччина',
      city: 'Київ',
      condition: 'new',
      quantity: 2,
      delivery: 'Нова пошта, 1–3 дні',
      bargaining: true,
      description:
        'Нова вечірня сукня з атласу, довжина міді. Одягалася один раз на фотосесію. Тканина приємна, не просвічує, добре тримає форму. Підійде на свято або випускний.',
      specs: ['Довжина: міді', 'Стан: новий, з биркою'],
      attrs: {
        brand: 'Zara',
        gender: 'Жіноче',
        size: 'M',
        color: 'Синій',
        material: 'Атлас',
      },
      image: photo(
        'https://images.pexels.com/photos/8386652/pexels-photo-8386652.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#ABA6A2'
      ),
    },
    {
      name: 'Джинсова куртка унісекс, розмір L',
      slug: 'dzhynsova-kurtka-l',
      price: 980,
      country: 'Україна',
      city: 'Одеса',
      condition: 'used',
      quantity: 1,
      delivery: 'Нова пошта або OLX-доставка',
      bargaining: true,
      description:
        'Класична джинсова куртка, носилася один сезон. Без дефектів, усі ґудзики на місці. Колір насичений блакитний, після прання не полиняв.',
      specs: ['Сезон: демісезон', 'Стан: дуже добрий'],
      attrs: {
        brand: "Levi's",
        gender: 'Унісекс',
        size: 'L',
        color: 'Блакитний',
        material: 'Денім',
      },
      image: photo(
        'https://images.pexels.com/photos/32213168/pexels-photo-32213168.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#4C433C'
      ),
    },
  ],

  shoes: [
    {
      name: 'Кросівки Nike Air Max, 42 розмір',
      slug: 'nike-air-max-42',
      price: 3200,
      country: 'Німеччина',
      city: 'Київ',
      condition: 'new',
      quantity: 1,
      delivery: 'Нова пошта, 1–3 дні',
      bargaining: true,
      description:
        'Оригінальні кросівки, нові, без слідів носіння. Розмір 42 (EU), устілка 27 см. Привезені з Німеччини, коробки немає — є фото оригіналу.',
      specs: ['Устілка: 27 см', 'Стан: нові'],
      attrs: {
        brand: 'Nike',
        gender: 'Чоловіче',
        size: '42',
        color: 'Білий',
        material: 'Текстиль',
      },
      image: photo(
        'https://images.pexels.com/photos/12628400/pexels-photo-12628400.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#2F363E'
      ),
    },
    {
      name: 'Кросівки бігові Adidas, 38 розмір',
      slug: 'adidas-running-38',
      price: 1750,
      country: 'Україна',
      city: 'Харків',
      condition: 'used',
      quantity: 1,
      delivery: 'Нова пошта',
      bargaining: false,
      description:
        'Легкі бігові кросівки, пробіг невеликий — до 100 км. Підошва не стерта, верх без пошкоджень. Розмір 38 (EU).',
      specs: ['Пробіг: до 100 км', 'Стан: добрий'],
      attrs: {
        brand: 'Adidas',
        gender: 'Жіноче',
        size: '38',
        color: 'Синій',
        material: 'Сітка',
      },
      image: photo(
        'https://images.pexels.com/photos/13580587/pexels-photo-13580587.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#6E7A78'
      ),
    },
  ],

  furniture: [
    {
      name: 'Диван-куток оксамитовий, зелений',
      slug: 'dyvan-kutok-zelenyi',
      price: 12400,
      country: 'Україна',
      city: 'Київ',
      condition: 'used',
      quantity: 1,
      delivery: 'Самовивіз або доставка по Києву',
      bargaining: true,
      description:
        'Просторий кутовий диван з оксамитової тканини. Механізм «єврокнижка», є ящик для білизни. Використовувався два роки, без плям і розривів. Самовивіз з Печерська, допоможемо з навантаженням.',
      specs: ['Механізм: єврокнижка', 'Ящик для білизни: є', 'Стан: добрий'],
      attrs: {
        furnitureType: 'Диван',
        material: 'Тканина',
        dimensions: '240×90×95 см',
        color: 'Зелений',
      },
      image: photo(
        'https://images.pexels.com/photos/4846087/pexels-photo-4846087.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#A29F8C'
      ),
    },
    {
      name: 'Софа бежева, 3-місна',
      slug: 'sofa-bezheva-3',
      price: 8900,
      country: 'Україна',
      city: 'Львів',
      condition: 'used',
      quantity: 1,
      delivery: 'Самовивіз зі Львова',
      bargaining: true,
      description:
        'М’яка тримісна софа в бежевій оббивці. Каркас міцний, оббивка без потертостей. Розкладне місце 190×140 см. Продаємо через переїзд.',
      specs: ['Спальне місце: 190×140 см', 'Стан: добрий'],
      attrs: {
        furnitureType: 'Диван',
        material: 'Тканина',
        dimensions: '210×85×90 см',
        color: 'Бежевий',
      },
      image: photo(
        'https://images.pexels.com/photos/13086783/pexels-photo-13086783.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#B8BBB4'
      ),
    },
  ],

  cars: [
    {
      name: 'Volkswagen Passat B8, 2019, дизель',
      slug: 'volkswagen-passat-b8-2019',
      price: 780000,
      country: 'Німеччина',
      city: 'Київ',
      condition: 'used',
      quantity: 1,
      delivery: 'Огляд у Києві, переоформлення на місці',
      bargaining: true,
      description:
        'Пригнаний з Німеччини, один власник в Україні. Обслуговувався офіційно, усі чеки збережені. Кузов без фарбованих елементів, салон не прокурений. Автомат DSG, витрата 5,5 л на трасі.',
      specs: ['Кількість власників: 1 в Україні', 'Сервісна книжка: є', 'Стан: без ДТП'],
      attrs: {
        brand: 'Volkswagen',
        model: 'Passat B8',
        year: '2019',
        mileage: '145',
        fuel: 'Дизель',
        transmission: 'Автомат',
        bodyType: 'Седан',
        engineVolume: '2.0 л',
        drive: 'Передній',
      },
      image: photo(
        'https://images.pexels.com/photos/31631219/pexels-photo-31631219.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#2B2B29'
      ),
    },
    {
      name: 'Toyota Camry 2016, бензин',
      slug: 'toyota-camry-2016',
      price: 620000,
      country: 'США',
      city: 'Одеса',
      condition: 'used',
      quantity: 1,
      delivery: 'Огляд в Одесі',
      bargaining: true,
      description:
        'Надійний седан із атмосферним двигуном 2.5. Обслуговування вчасно, підвіска перебрана минулого року. Гума в комплекті, два комплекти коліс. Без обмежень у реєстрі.',
      specs: ['Обслуговування: вчасне', 'Комплект коліс: 2', 'Стан: добрий'],
      attrs: {
        brand: 'Toyota',
        model: 'Camry',
        year: '2016',
        mileage: '210',
        fuel: 'Бензин',
        transmission: 'Автомат',
        bodyType: 'Седан',
        engineVolume: '2.5 л',
        drive: 'Передній',
      },
      image: photo(
        'https://images.pexels.com/photos/11501940/pexels-photo-11501940.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#7B5950'
      ),
    },
  ],

  realestate: [
    {
      name: '2-кімнатна квартира, 68 м², Печерськ',
      slug: 'kvartyra-2k-pecherek-68',
      price: 6200000,
      country: 'Україна',
      city: 'Київ',
      condition: 'used',
      quantity: 1,
      delivery: 'Показ за домовленістю, документи готові',
      bargaining: true,
      description:
        'Світла двокімнатна квартира після євроремонту в будинку 2015 року. Панорамні вікна, автономне опалення, підземний паркінг. Поруч метро, школа та супермаркет. Один власник, документи готові до угоди.',
      specs: ['Рік будинку: 2015', 'Паркінг: підземний', 'Документи: готові'],
      attrs: {
        dealType: 'Продаж',
        propertyType: 'Квартира',
        rooms: '2',
        area: '68',
        floor: '5',
        floorsTotal: '9',
        repair: 'Євроремонт',
      },
      image: photo(
        'https://images.pexels.com/photos/30386991/pexels-photo-30386991.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#7B746E'
      ),
    },
    {
      name: '1-кімнатна квартира подобово, 42 м²',
      slug: 'kvartyra-1k-lviv-42',
      price: 1800,
      country: 'Україна',
      city: 'Львів',
      condition: 'used',
      quantity: 1,
      delivery: 'Заселення з 14:00, ключі на рецепції',
      bargaining: false,
      description:
        'Затишна однокімнатна квартира в центрі Львова, 10 хвилин пішки до площі Ринок. Ціна вказана за добу. Є все для проживання: посуд, пральна машина, Wi-Fi. Мінімальне замовлення — 2 доби.',
      specs: ['Ціна: за добу', 'Мінімум: 2 доби', 'Wi-Fi: є'],
      attrs: {
        dealType: 'Оренда',
        propertyType: 'Квартира',
        rooms: '1',
        area: '42',
        floor: '3',
        floorsTotal: '5',
        repair: 'Косметичний',
      },
      image: photo(
        'https://images.pexels.com/photos/37252547/pexels-photo-37252547.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#7F7F7F'
      ),
    },
  ],

  services: [
    {
      name: 'Електромонтажні роботи — виклик майстра',
      slug: 'elektromontazh-vyklyk-maistra',
      price: 600,
      country: 'Україна',
      city: 'Київ',
      condition: 'new',
      quantity: 1,
      delivery: 'Виїзд по Києву протягом доби',
      bargaining: true,
      description:
        'Заміна розеток і вимикачів, монтаж люстр, пошук несправностей у проводці, збірка електрощита. Ціна вказана за годину роботи, виїзд по Києву безкоштовний. Працюю з власним інструментом, прибираю за собою.',
      specs: ['Виїзд: безкоштовно по Києву', 'Інструмент: власний', 'Гарантія на роботи: 6 місяців'],
      attrs: {
        serviceType: 'Ремонт',
        priceUnit: 'Годину',
        experience: 'Понад 5 років',
        visitType: 'У клієнта',
      },
      image: photo(
        'https://images.pexels.com/photos/5691588/pexels-photo-5691588.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#666362'
      ),
    },
    {
      name: 'Збірка та ремонт меблів',
      slug: 'zbirka-remont-mebliv',
      price: 450,
      country: 'Україна',
      city: 'Дніпро',
      condition: 'new',
      quantity: 1,
      delivery: 'Виїзд по Дніпру, можлива робота у вихідні',
      bargaining: true,
      description:
        'Збираю шафи, кухні, дитячі меблі, ремонтую механізми та замінюю фурнітуру. Ціна за одну одиницю меблів, точна сума — після фото. Працюю у Дніпрі та передмісті.',
      specs: ['Ціна: за одиницю меблів', 'Вихідні: працюю', 'Оцінка: за фото'],
      attrs: {
        serviceType: 'Ремонт',
        priceUnit: 'Послугу',
        experience: '3–5 років',
        visitType: 'У клієнта',
      },
      image: photo(
        'https://images.pexels.com/photos/5691589/pexels-photo-5691589.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#C9C6C5'
      ),
    },
  ],

  kids: [
    {
      name: 'Дитячий велосипед 12″, 2–4 роки',
      slug: 'dytiachyi-velosyped-12',
      price: 1600,
      country: 'Україна',
      city: 'Київ',
      condition: 'used',
      quantity: 1,
      delivery: 'Самовивіз або Нова пошта',
      bargaining: true,
      description:
        'Легкий дитячий велосипед із додатковими колесами. Дитина виросла — продаємо. Гальма справні, шини в доброму стані, є кошик спереду. Підійде для зросту 90–105 см.',
      specs: ['Зріст дитини: 90–105 см', 'Додаткові колеса: є', 'Стан: добрий'],
      attrs: {
        ageGroup: '1–3 роки',
        gender: 'Унісекс',
        size: '12″',
        brand: 'Comanche',
      },
      image: photo(
        'https://images.pexels.com/photos/29156585/pexels-photo-29156585.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940',
        '#656144'
      ),
    },
  ],
}

const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

let added = 0
let skipped = 0
const now = Date.now()

for (const [collection, listings] of Object.entries(LISTINGS)) {
  const rows = Array.isArray(db[collection]) ? db[collection] : []
  listings.forEach((listing, index) => {
    if (rows.some((row) => row.slug === listing.slug)) {
      skipped += 1
      return
    }
    const { attrs, seller, image, ...rest } = listing
    const record = {
      id: `seed-${collection}-${slugify(listing.slug)}`,
      ...rest,
      slug: listing.slug,
      specs: listing.specs || [],
      images: [image.url],
      imageWidth: 940,
      imageHeight: 650,
      avgColor: image.avgColor,
      inStock: true,
      featured: index === 0,
      sellerId: seller ? SELLERS[seller] || '' : '',
      moderationStatus: 'approved',
      createdAt: new Date(now - (added + 1) * 36e5 * 7).toISOString(),
    }
    for (const [key, value] of Object.entries(attrs || {})) {
      record[`attr_${key}`] = value
    }
    rows.push(record)
    added += 1
  })
  db[collection] = rows
}

writeFileSync(DB_PATH, `${JSON.stringify(db, null, 2)}\n`)
console.log(`Додано оголошень: ${added}, пропущено (уже є): ${skipped}`)
