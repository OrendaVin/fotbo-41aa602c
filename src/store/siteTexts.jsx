// SiteTexts — global context holding every editable site string.
// The owner edits these in the admin panel ("Тексти сайту"), and every
// visible label/heading/button on the site is rendered from here.
//
// Texts load from the /api/siteTexts collection (seeded in db.json) and are
// exposed through a single `t(key, fallback)` helper. DEFAULTS below mirror
// the seeded db.json copy so the first paint is correct even before the
// fetch resolves — no empty labels, no flash of placeholders.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { list } from '../services/api.js'

// One entry per seeded siteText key (label/value = what's in db.json).
// These are fallbacks only — db.json is the source of truth once loaded.
const DEFAULTS = {
  // Шапка
  'brand.name': 'Market',
  'brand.tagline': 'Опт електроніки',
  // Літера на латунному значку логотипа («Market» → «M»)
  'brand.initials': 'M',
  'nav.home': 'Головна',
  'nav.catalog': 'Каталог',
  'nav.boxes': 'Бокси',
  'nav.pallets': 'Палети',
  'nav.articles': 'Статті',
  'nav.faq': 'Питання',
  // Маркетплейс — продавці, чат, кабінет
  'nav.sellers': 'Продавці',
  'nav.jobs': 'Робота',
  // Тарифи та просування — ціни на публікації й підняття оголошень
  'nav.tariffs': 'Тарифи',
  'nav.messages': 'Повідомлення',
  'nav.sellerCabinet': 'Кабінет продавця',
  'nav.sellerJoin': 'Стати продавцем',
  'nav.logout': 'Вийти',
  'header.accountMenu': 'Мій акаунт',
  'header.countryStrip': 'Товари напряму з топ-країн:',
  'header.countries': 'США · Німеччина · Чехія · Франція',
  'header.telegram': 'Наш Telegram',
  'header.login': 'Увійти',
  'header.account': 'Мій кабінет',
  'header.cart': 'Кошик',
  'header.menu': 'Меню',
  'site.telegramUrl': 'https://t.me/Box_Pallet',
  // Слайдер
  'hero.badge': 'Оптова торгівля електронікою',
  'hero.slide1.title': 'Бокси та палети електроніки',
  'hero.slide1.subtitle':
    'Напряму зі США, Німеччини, Чехії та Франції — за вигідними цінами',
  'hero.slide1.cta': 'Переглянути каталог',
  'hero.slide2.title': 'Бокси з топовою електронікою',
  'hero.slide2.subtitle': 'Збірні набори: годинники, навушники, колонки та аксесуари',
  'hero.slide2.cta': 'До боксів',
  'hero.slide3.title': 'Палети для бізнесу',
  'hero.slide3.subtitle': 'Оптові палети електроніки для магазинів та перепродажу',
  'hero.slide3.cta': 'До палет',
  'hero.telegram': 'Написати в Telegram',
  'hero.slideLabel': 'Слайд',
  'hero.stat1.value': '4',
  'hero.stat1.label': 'країни-постачальники',
  'hero.stat2.value': '80–120',
  'hero.stat2.label': 'одиниць у палеті',
  'hero.stat3.value': '14 днів',
  'hero.stat3.label': 'на обмін і повернення',
  // Головна
  'home.featured.badge': '🔥 Топ тижня',
  'home.featured.title': 'Хіти продажів',
  'home.featured.subtitle': 'Найпопулярніші товари, які обирають наші клієнти',
  'home.catalogLink': 'Весь каталог',
  'home.catalog.badge': 'Каталог',
  'home.catalog.title': 'Усі товари та оголошення',
  'home.catalog.subtitle':
    'Усі розділи в одному місці: шукайте за назвою, обирайте категорію та фільтруйте за ціною — і додавайте в кошик за кілька хвилин.',
  'home.catalog.countLabel': 'позицій у каталозі',
  'home.catalog.queryEmpty':
    'За запитом «{query}» нічого не знайшлося. Спробуйте інший запит або скиньте фільтри.',
  'home.catalog.empty': 'Нічого не знайдено',
  'home.catalog.emptyText':
    'У цьому розділі поки що немає оголошень. Загляньте пізніше або оберіть інший розділ.',
  'home.catalog.reset': 'Скинути фільтри',
  'home.categories.badge': '🎯 Категорії',
  'home.categories.title': 'Обирайте: бокси чи палети',
  'home.categories.subtitle':
    'Електроніка напряму з топ-країн — США, Німеччина, Чехія, Франція',
  'home.categoryView': 'Переглянути',
  'home.cta.badge': "💬 Зв'яжіться з нами",
  'home.cta.title': 'Не знайшли що шукали?',
  'home.cta.text':
    'Напишіть нам у Telegram — підберемо потрібну електроніку під ваш бюджет та відповімо на всі питання',
  'home.cta.telegram': 'Написати в Telegram',
  'home.cta.contactAria': "Зв'язатися з нами",
  'home.cta.footnote':
    '✨ Відповідаємо за хвилину • Допомагаємо з вибором • Консультація безкоштовна',
  // Головна → блоки з оголошеннями. На головній показуються ЛИШЕ VIP-оголошення
  // з чинним оплаченим строком: звичайні та ТОП сюди не потрапляють.
  'home.promoted.kicker': 'VIP на головній',
  'home.promoted.title': 'Рекомендовані оголошення',
  'home.promoted.subtitle':
    'VIP-розміщення — платне підняття на головну. Тільки оголошення з чинним купленим VIP.',
  'home.promoted.all': 'Усі оголошення',
  'home.promoted.empty.title': 'Зараз немає активних VIP-оголошень',
  'home.promoted.empty.text':
    'VIP — це платне розміщення на головній. Щойно продавець оплатить підняття, його оголошення з’явиться тут. Звичайними чи ТОП-оголошеннями цей блок не заповнюється.',
  'home.promoted.empty.cta': 'Подати оголошення',
  'home.newListings.kicker': 'Щойно на Market',
  'home.newListings.title': 'Нові оголошення',
  'home.newListings.subtitle':
    'Свіжі VIP-оголошення — з фото, ціною, містом і датою публікації',
  'home.newListings.all': 'Усі оголошення',
  // Каталог → пояснення платного підняття над першим рядком видачі
  'catalog.topLegend.chip': 'ТОП',
  'catalog.topLegend':
    'ТОП: {count} — оплачене підняття, ці оголошення стоять першими у видачі.',
  'catalog.topLegend.vip':
    'VIP-розміщення показується в блоці на головній і не піднімає оголошення в каталозі.',
  // Каталог
  'catalog.badge': '📦 Market',
  'catalog.title': 'Каталог',
  'catalog.subtitle':
    'Товари напряму з топ-країн — США, Німеччина, Чехія, Франція',
  'catalog.searchPlaceholder': 'Пошук боксів та палет...',
  'catalog.all': 'Всі',
  'catalog.boxes': '📦 Бокси',
  'catalog.pallets': '🚛 Палети',
  'catalog.reset': '✕ Скинути',
  'catalog.boxesTitle': 'Бокси',
  'catalog.boxesSubtitle':
    'Збірні набори електроніки — один бокс, багато корисного для дому та старту власної справи',
  'catalog.palletsTitle': 'Палети',
  'catalog.palletsSubtitle':
    'Оптові палети електроніки для магазинів та вигідного перепродажу',
  'catalog.emptyTitle': 'Поки що порожньо',
  'catalog.emptyText': 'У цьому розділі ще немає позицій',
  'catalog.nothingFoundTitle': 'Нічого не знайдено',
  'catalog.nothingFoundText': 'Спробуйте змінити фільтри або пошуковий запит',
  'catalog.resetFilters': 'Скинути фільтри',
  'catalog.ctaTitle': 'Не знайшли потрібний товар? 🤔',
  'catalog.ctaText':
    'Напишіть нам у Telegram — підберемо те, що вам потрібно, та запропонуємо найкращу ціну',
  'catalog.ctaTelegram': 'Написати в Telegram',
  // Товар
  'breadcrumb.home': 'Головна',
  'breadcrumb.catalog': 'Каталог',
  'product.notFoundTitle': 'Товар не знайдено',
  'product.notFoundText': 'Можливо, він був видалений або більше не доступний',
  'product.backToCatalog': 'Повернутись до каталогу',
  'product.inStock': 'В наявності',
  'product.outOfStock': 'Продано',
  'product.soldHint':
    'Ця позиція вже продана. Підберіть схожий варіант у каталозі — там є схожі товари в наявності.',
  'product.specs': 'Характеристики',
  'product.specsExtra': 'Додаткові характеристики',
  'product.countryLabel': 'Країна походження:',
  'product.loginCta': 'Увійти в акаунт',
  'product.loginHint':
    'Увійдіть, щоб зберегти товар в обране та написати продавцю',
  'product.accountCta': 'Мій кабінет',
  'product.accountHint':
    'Обрані товари, історія замовлень і повідомлення — у вашому кабінеті',
  'product.feature1.title': 'Безкоштовна доставка',
  'product.feature1.desc': 'При замовленні від 2000 ₴',
  'product.feature2.title': 'Гарантія якості',
  'product.feature2.desc': 'Перевірений товар',
  'product.feature3.title': 'Обмін та повернення',
  'product.feature3.desc': 'Протягом 14 днів',
  'product.feature4.title': 'Telegram підтримка',
  'product.feature4.desc': 'Відповімо за хвилину',
  // Доставка власних позицій сайту (бокси та палети)
  'delivery.freeFromPallets': 'Доставка від 2 палет — безкоштовно',
  'delivery.freeFromPalletsShort': 'Від 2 палет — безкоштовно',
  'delivery.freeFromPalletsHint':
    'Замовте дві палети або більше — перевезення Новою Поштою беремо на себе. Менше — за тарифом перевізника.',
  // Статті
  'articles.badge': '📝 Блог Market',
  'articles.title': 'Статті та поради',
  'articles.subtitle':
    'Корисне про бокси, палети та електроніку з топ-країн — США, Німеччина, Чехія, Франція',
  'articles.all': 'Всі статті',
  'articles.emptyText': 'Власник сайту ще не опублікував жодної статті',
  'article.sectionTitle': 'Статті та поради',
  'article.sectionSubtitle': 'Корисне про бокси, палети та електроніку з топ-країн',
  'article.readMore': 'Читати статтю',
  'article.backToSection': 'Назад до розділу',
  'article.notFoundTitle': 'Статтю не знайдено',
  'article.notFoundText': 'Можливо, її видалили або ще не опублікували',
  'article.telegramCta': 'Запитати в Telegram',
  'article.empty': "Статті з'являться незабаром",
  'article.publishedOn': 'Опубліковано',
  'article.countOne': 'стаття',
  'article.countFew': 'статті',
  'article.countMany': 'статей',
  'article.telegramMessage':
    'Привіт! Прочитав статтю «{title}» — хочу дізнатися більше.',
  // Часті питання
  'faq.badge': 'Довідка',
  'faq.title': 'Часті питання',
  'faq.subtitle':
    'Зібрали все, що покупці питають перед замовленням: як купити, скільки йде доставка, як оплатити та що робити, якщо щось не так. Якщо відповіді немає — напишіть нам у Telegram.',
  'faq.search': 'Пошук по питаннях — наприклад, доставка або оплата',
  'faq.topics': 'Теми',
  'faq.all': 'Усі питання',
  'faq.emptyTitle': 'Нічого не знайдено',
  'faq.emptyText':
    'Спробуйте інше слово або оберіть іншу тему — можливо, питання сформульоване інакше.',
  'faq.reset': 'Скинути пошук',
  'faq.clearSearch': 'Очистити пошук',
  'faq.helpTitle': 'Не знайшли відповідь?',
  'faq.helpText': 'Напишіть у Telegram — відповімо протягом 15–30 хвилин.',
  'faq.helpButton': 'Написати в Telegram',
  'faq.usefulTitle': 'Корисні сторінки',
  'faq.ctaTitle': 'Залишилось питання?',
  'faq.ctaText':
    'Напишіть нам у Telegram — підкажемо, який бокс чи палета підійде саме вам, і порахуємо доставку у ваше місто.',
  'faq.ctaButton': 'Написати в Telegram',
  'faq.teaserBadge': 'Питання та відповіді',
  'faq.teaserTitle': 'Часті питання',
  'faq.teaserText':
    'Коротко про замовлення, доставку, оплату та повернення. Повний перелік — на окремій сторінці.',
  'faq.teaserLink': 'Усі питання',
  // Підвал
  'footer.description':
    'Бокси та палети електроніки напряму з топ-країн світу — США, Німеччина, Чехія, Франція. Вигідні ціни для дому та бізнесу.',
  'footer.shopTitle': 'Магазин',
  'footer.infoTitle': 'Інформація',
  'footer.contactsTitle': 'Контакти',
  'footer.catalog': 'Каталог',
  'footer.boxes': 'Бокси',
  'footer.pallets': 'Палети',
  'footer.about': 'Про нас',
  'footer.delivery': 'Доставка та оплата',
  'footer.returns': 'Повернення',
  'footer.contacts': 'Контакти',
  'footer.articles': 'Статті',
  'footer.faq': 'Часті питання',
  'footer.sellers': 'Продавці',
  'footer.tariffs': 'Тарифи та просування',
  'footer.sellerJoin': 'Продавати на Market',
  'footer.jobs': 'Робота та вакансії',
  'footer.telegramHandle': '@Box_Pallet',
  'footer.phone': '+38 (050) 532-45-61',
  'footer.email': 'info@boxamazon.ua',
  'footer.hours': 'Пн–Нд: 9:00 – 16:00',
  'footer.address': 'Київ, вул. Набережно-Лугова, 8',
  'footer.copyright': 'Всі права захищені.',
  'footer.made': 'Зроблено з ❤️ в Україні',
  // Робота та вакансії
  'jobs.badge': 'Робота та вакансії',
  'jobs.title': 'Робота в Україні',
  'jobs.subtitle':
    'Вакансії складу, продажів, логістики та сервісу. Обирайте посаду, читайте умови й відгукуйтеся в один клік.',
  'jobs.searchPlaceholder': 'Посада, компанія або місто',
  'jobs.postCta': 'Розмістити вакансію',
  'jobs.emptyTitle': 'Вакансій не знайдено',
  'jobs.emptyText':
    'Спробуйте інший запит або скиньте фільтри — можливо, підійде інша посада.',
  // Картка товару
  'itemCard.hit': 'Хіт 🔥',
  'itemCard.outOfStock': 'Продано',
  'itemCard.preorder': 'Продано',
  'itemCard.telegram': 'Уточнити ціну',
  // Особистий кабінет
  'account.badge': '👤 Особистий кабінет',
  'account.title': 'Мій кабінет',
  'account.subtitle': 'Ваш профіль, рейтинг та активність на сайті',
  'account.logout': 'Вийти',
  'account.signingOut': 'Вихід…',
  'account.memberSince': 'З нами з',
  'account.lastLogin': 'Останній вхід',
  'account.statusActive': 'Акаунт активний',
  'account.ratingTitle': 'Мій рейтинг',
  'account.ratingHint':
    'Оцінку ставить власник магазину — вона зростає з кожним вдалим замовленням.',
  'account.ratingNone':
    'Оцінки ще немає. Зробіть перше замовлення — і власник поставить вам рейтинг.',
  'account.toCatalog': 'До каталогу',
  'account.activityTitle': 'Активність',
  'account.activityEmpty': 'Тут з’являться ваші дії на сайті',
  'account.guestTitle': 'Спочатку увійдіть',
  'account.guestText':
    'Особистий кабінет доступний після входу. Увійдіть у свій акаунт або створіть новий — це займе хвилину.',
  'account.guestLogin': 'Увійти',
  'account.guestRegister': 'Зареєструватися',
  'account.event.registered': 'Акаунт створено',
  'account.event.registeredText': 'Ви зареєструвалися на сайті Market',
  'account.event.lastLogin': 'Останній вхід',
  'account.event.lastLoginText': 'Ви увійшли у свій кабінет',
  'account.event.rating': 'Отримано рейтинг',
  'account.event.ratingText': 'Власник магазину поставив вам оцінку',
  'account.tabsLabel': 'Розділи кабінету',
  'account.tabOverview': 'Огляд',
  'account.tabSettings': 'Налаштування',
  'account.loginLabel': 'Логін',
  'account.settings.title': 'Налаштування',
  'account.settings.subtitle':
    'Змініть логін, ім’я, телефон або пароль. Пошту змінює лише технічна підтримка.',
  'account.settings.login': 'Логін',
  'account.settings.loginHint': 'Ним можна входити на сайт замість пошти',
  'account.settings.loginPlaceholder': 'my-login',
  'account.settings.name': 'Ім’я',
  'account.settings.namePlaceholder': 'Ваше ім’я',
  'account.settings.phone': 'Телефон',
  'account.settings.phoneHint': 'Щоб ми могли зв’язатися щодо замовлення',
  'account.settings.phonePlaceholder': '+380 67 123 45 67',
  'account.settings.email': 'Електронна пошта',
  'account.settings.emailHint':
    'Пошту змінює лише технічна підтримка — напишіть нам у Telegram',
  'account.settings.passwordTitle': 'Зміна пароля',
  'account.settings.passwordHint':
    'Заповніть, лише якщо хочете змінити пароль. Інакше залиште поля порожніми.',
  'account.settings.currentPassword': 'Поточний пароль',
  'account.settings.newPassword': 'Новий пароль',
  'account.settings.repeatPassword': 'Повторіть пароль',
  'account.settings.passwordPlaceholder': '••••••',
  'account.settings.save': 'Зберегти зміни',
  'account.settings.saving': 'Зберігаємо…',
  'account.settings.saved': 'Зміни збережено',
  'account.settings.saveError': 'Не вдалося зберегти зміни',
  'account.settings.footnote': 'Зміни застосовуються одразу після збереження.',
  'account.settings.loginError':
    '3–32 символи: латинські літери, цифри, крапка, дефіс або підкреслення',
  'account.settings.nameError': 'Вкажіть ім’я (мінімум 2 символи)',
  'account.settings.phoneError': 'Вкажіть номер повністю: +380 XX XXX XX XX',
  'account.settings.passwordError': 'Новий пароль має містити щонайменше 6 символів',
  'account.settings.repeatError': 'Паролі не збігаються',
  'account.settings.currentRequired': 'Введіть поточний пароль, щоб змінити його',
  // Вхід і реєстрація
  'auth.backHome': 'На головну',
  'auth.field.identifier': 'Пошта або логін',
  'auth.field.password': 'Пароль',
  'auth.field.name': "Ім'я",
  'auth.field.email': 'Електронна пошта',
  'auth.field.repeat': 'Повторіть пароль',
  'auth.placeholder.identifier': 'you@example.com',
  'auth.placeholder.password': 'Ваш пароль',
  'auth.placeholder.name': 'Олена Ковальчук',
  'auth.placeholder.email': 'you@example.com',
  'auth.placeholder.passwordNew': 'Мінімум 6 символів',
  'auth.placeholder.passwordRepeat': 'Ще раз пароль',
  'auth.login.badge': 'Вхід',
  'auth.login.title': 'Вхід в акаунт',
  'auth.login.subtitle': 'Увійдіть, щоб бачити свій рейтинг та історію активності.',
  'auth.login.noAccount': 'Ще немає акаунта?',
  'auth.login.registerLink': 'Зареєструватися',
  'auth.login.submit': 'Увійти',
  'auth.login.submitting': 'Входимо…',
  'auth.login.wrong': 'Невірна пошта, логін або пароль',
  'auth.login.blocked': 'Акаунт заблоковано. Зверніться до адміністратора.',
  'auth.login.genericError': 'Не вдалося увійти',
  'auth.login.identifierError': 'Вкажіть пошту або логін',
  'auth.login.passwordRequired': 'Введіть пароль',
  'auth.register.badge': 'Реєстрація',
  'auth.register.title': 'Створіть акаунт',
  'auth.register.subtitle':
    'Акаунт активується одразу — без підтвердження поштою. У ньому ви бачите свій рейтинг та історію.',
  'auth.register.haveAccount': 'Вже маєте акаунт?',
  'auth.register.loginLink': 'Увійти',
  'auth.register.submit': 'Зареєструватися',
  'auth.register.submitting': 'Створюємо акаунт…',
  'auth.register.nameError': 'Вкажіть ім’я (мінімум 2 символи)',
  'auth.register.emailError': 'Вкажіть коректну електронну пошту',
  'auth.register.passwordError': 'Пароль має містити щонайменше 6 символів',
  'auth.register.repeatError': 'Паролі не збігаються',
  'auth.register.genericError': 'Не вдалося створити акаунт',
  // Сторінки сайту
  'page.notFoundTitle': 'Сторінку не знайдено',
  'page.notFoundText': 'Можливо, її перейменували або видалили',
  'page.backHome': 'На головну',
  'page.emptyText': 'Опис цієї сторінки ще не додано',
  'page.ctaTitle': 'Залишились питання?',
  'page.ctaText': 'Напишіть нам у Telegram — відповімо за хвилину',
  'page.otherTitle': 'Інші сторінки',
}

const SiteTextsContext = createContext(null)

export function SiteTextsProvider({ children }) {
  // Map of key -> value, filled from the API. Starts empty; DEFAULTS cover
  // first paint, the API copy (possibly edited by the owner) takes over after.
  const [texts, setTexts] = useState({})
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const records = await list('siteTexts')
      const map = {}
      // A failed or unexpected answer must never break the provider — the
      // DEFAULTS below already cover every label on the site.
      ;(Array.isArray(records) ? records : []).forEach((r) => {
        if (r && r.key) map[r.key] = r.value != null ? String(r.value) : ''
      })
      setTexts(map)
    } catch (err) {
      // Keep whatever we already have; fallbacks still cover the UI.
      console.error('Failed to load site texts:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // t(key, fallback) — the single read API for every component.
  // Priority: edited API value → seeded default → caller's fallback.
  const t = useCallback(
    (key, fallback = '') => {
      if (key == null) return fallback
      if (texts[key] !== undefined) return texts[key]
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) return DEFAULTS[key]
      return fallback
    },
    [texts]
  )

  const value = useMemo(
    () => ({ texts, t, loading, refresh: load }),
    [texts, t, loading, load]
  )

  return <SiteTextsContext.Provider value={value}>{children}</SiteTextsContext.Provider>
}

export function useSiteTexts() {
  const ctx = useContext(SiteTextsContext)
  if (!ctx) throw new Error('useSiteTexts must be used inside <SiteTextsProvider>')
  return ctx
}
