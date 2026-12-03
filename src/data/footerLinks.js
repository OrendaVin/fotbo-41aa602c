// ── Підвал як дані, а не як розмітка ───────────────────────────────────────
//
// Підвал — це мапа сайту для того, хто вже догортав сторінку донизу. Три
// колонки, і кожна відповідає на своє питання:
//
//   ІНФОРМАЦІЯ    хто ми, як з нами зв'язатися і три правові сторінки;
//   КОРИСТУВАЧАМ  як подати оголошення, як купити, як продати, доставка,
//                 повернення, тарифи й реклама;
//   РОЗДІЛИ       каталог, магазини, робота, статті, питання.
//
// ЧОМУ ОКРЕМИЙ ФАЙЛ. Посилання підвалу — це налаштування, а не розмітка:
// власник може перейменувати пункт, змінити порядок, вимкнути його або додати
// свій рядок у колонку через колекцію `footerLinks` (db.json). Код тут тримає
// ЛИШЕ типові значення — робочий підвал, який видно навіть тоді, коли в базі
// ще немає жодного рядка.
//
// ТРИ ПРАВИЛА, ЯКІ НЕ ДАЮТЬ ЦЬОМУ ЗЛАМАТИСЯ.
//
// 1. КОЖНА АДРЕСА ІСНУЄ. Типові посилання ведуть лише на сторінки, які справді
//    відкриваються: довідкові сторінки живуть у колекції `pages` (db.json) і
//    відкриваються через /info/:slug, тарифи — /tariffs, реклама — той самий
//    /tariffs із секцією послуг просування (#services), «Як розмістити
//    оголошення» йде тими самими дверима, що й кнопка в шапці
//    (src/lib/listingEntry.js). Пункт, який веде в порожнечу, — це не пункт.
//
// 2. ЗАЧИНЕНІ ДВЕРІ НЕ ПОКАЗУЮТЬСЯ. Пункт із `requires: 'accounts'` або
//    `'seller'` зникає, коли власник вимкнув відповідний бік сайту в панелі:
//    посилання на зачинені двері гірше за його відсутність.
//
// 3. РЯДОК ВЛАСНИКА ПЕРЕМАГАЄ. Рядок із колекції `footerLinks` не може
//    приховати неіснуючий пункт і не може підставити довільну адресу — тільки
//    «/…», «https://…», «mailto:» або «tel:». Тому «вимкнути» не означає
//    «зламати», а «додати свій пункт» не означає «повести на чужий сайт».

/** Мітка «сюди підставляється адреса форми подачі» (вона рахується в Footer). */
export const POST_LISTING_HREF = '@postListing'

/** Порядок колонок у підвалі. */
export const FOOTER_GROUP_ORDER = ['info', 'users', 'sections']

/**
 * Типовий підвал. `labelKey` — ключ у «Текстах сайту» (панель → «Тексти
 * сайту»), тому підпис редагується без розробника; `label` — запасний текст,
 * який видно, якщо ключа ще немає.
 */
export const FOOTER_GROUPS = [
  {
    key: 'info',
    titleKey: 'footer.infoTitle',
    title: 'Інформація',
    links: [
      {
        key: 'about',
        labelKey: 'footer.aboutPlatform',
        label: 'Про платформу',
        href: '/info/about',
        order: 10,
      },
      {
        key: 'contacts',
        labelKey: 'footer.contacts',
        label: 'Контакти',
        href: '/info/contacts',
        order: 20,
      },
      {
        key: 'rules',
        labelKey: 'footer.legalRules',
        label: 'Правила користування',
        href: '/info/rules',
        order: 30,
      },
      {
        key: 'privacy',
        labelKey: 'footer.legalPrivacy',
        label: 'Політика конфіденційності',
        href: '/info/privacy',
        order: 40,
      },
      {
        key: 'terms',
        labelKey: 'footer.legalTerms',
        label: 'Угода користувача',
        href: '/info/terms',
        order: 50,
      },
    ],
  },
  {
    key: 'users',
    titleKey: 'footer.usersTitle',
    title: 'Користувачам',
    links: [
      {
        key: 'post',
        labelKey: 'footer.howToPost',
        label: 'Як розмістити оголошення',
        // Адресу рахує Footer: вхід → заявка магазину → форма.
        href: POST_LISTING_HREF,
        requires: 'accounts',
        order: 10,
      },
      {
        key: 'buy',
        labelKey: 'footer.howToBuy',
        label: 'Як купити',
        href: '/info/how-to-buy',
        order: 20,
      },
      {
        key: 'sell',
        labelKey: 'footer.howToSell',
        label: 'Як продати',
        href: '/info/how-to-sell',
        requires: 'seller',
        order: 30,
      },
      {
        key: 'sellerJoin',
        labelKey: 'footer.sellerJoin',
        label: 'Продавати на MARKET',
        href: '/seller/register',
        requires: 'seller',
        order: 40,
      },
      {
        key: 'delivery',
        labelKey: 'footer.delivery',
        label: 'Доставка та оплата',
        href: '/info/delivery',
        order: 50,
      },
      {
        key: 'returns',
        labelKey: 'footer.returns',
        label: 'Повернення та обмін',
        href: '/info/returns',
        order: 60,
      },
      {
        key: 'tariffs',
        labelKey: 'footer.tariffs',
        label: 'Тарифи',
        href: '/tariffs',
        order: 70,
      },
      {
        key: 'ads',
        labelKey: 'footer.ads',
        label: 'Реклама на MARKET',
        // Не окрема сторінка-обіцянка: /tariffs справді показує послуги
        // просування, і пункт одразу веде до їхньої таблиці.
        href: '/tariffs#services',
        order: 80,
      },
    ],
  },
  {
    key: 'sections',
    titleKey: 'footer.sectionsTitle',
    title: 'Розділи',
    links: [
      {
        key: 'catalog',
        labelKey: 'footer.catalog',
        label: 'Каталог',
        href: '/catalog',
        order: 10,
      },
      {
        key: 'sellers',
        labelKey: 'footer.sellers',
        label: 'Магазини',
        href: '/sellers',
        requires: 'seller',
        order: 20,
      },
      {
        key: 'jobs',
        labelKey: 'footer.jobs',
        label: 'Робота та вакансії',
        href: '/jobs',
        order: 30,
      },
      {
        key: 'articles',
        labelKey: 'footer.articles',
        label: 'Статті',
        href: '/articles',
        order: 40,
      },
      {
        key: 'faq',
        labelKey: 'footer.faq',
        label: 'Часті питання',
        href: '/faq',
        order: 50,
      },
    ],
  },
]

// Адреса, яку власник може вписати в рядок підвалу: внутрішня сторінка,
// зовнішній https-сайт, пошта або телефон. Усе інше відкидається.
const SAFE_HREF = /^(\/[^/\s]|https:\/\/|mailto:|tel:)/

const asOrder = (value, fallback) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

const cleanText = (value, max = 80) => String(value ?? '').trim().slice(0, max)

/**
 * Збирає колонки підвалу: типові значення + накладка власника + перемикачі
 * сайту. Повертає готові до рендеру колонки — і жодного порожнього пункту.
 *
 *   resolveFooterColumns({
 *     overrides,                  // рядки колекції `footerLinks` (може не бути)
 *     t,                          // (key, fallback) з useSiteTexts
 *     available: { accounts, seller },
 *     postHref: '/login',         // куди веде «Як розмістити оголошення»
 *   })
 */
export function resolveFooterColumns({
  overrides = [],
  t = null,
  available = {},
  postHref = '/catalog',
} = {}) {
  const label = (key, fallback) => {
    if (!key) return fallback
    if (typeof t === 'function') {
      const text = t(key, fallback)
      return String(text || '').trim() || fallback
    }
    return fallback
  }

  const groupByKey = new Map(FOOTER_GROUPS.map((group) => [group.key, group]))

  // 1. Типові рядки з коду.
  const rows = []
  FOOTER_GROUPS.forEach((group) => {
    ;(group.links || []).forEach((link) => {
      rows.push({
        group: group.key,
        key: link.key,
        labelKey: link.labelKey,
        label: link.label,
        href: link.href,
        requires: link.requires || '',
        order: asOrder(link.order, 100),
        hidden: false,
      })
    })
  })

  // 2. Рядки власника за ключем `group.key`.
  const overrideById = new Map()
  for (const override of Array.isArray(overrides) ? overrides : []) {
    const group = cleanText(override?.group, 40)
    const key = cleanText(override?.key, 40)
    if (!group || !key) continue
    overrideById.set(`${group}.${key}`, { ...override, group, key })
  }

  const codeIds = new Set(rows.map((row) => `${row.group}.${row.key}`))

  for (const row of rows) {
    const override = overrideById.get(`${row.group}.${row.key}`)
    if (!override) continue

    if (override.enabled === false || override.visible === false) row.hidden = true
    row.order = asOrder(override.order, row.order)

    const ownerLabel = cleanText(override.label)
    if (ownerLabel) {
      // Власний підпис замінює підпис із «Текстів сайту»: людина щойно
      // переписала його саме тут, і воно мусить перемогти.
      row.labelKey = ''
      row.label = ownerLabel
    }

    const ownerHref = cleanText(override.href, 200)
    if (ownerHref && SAFE_HREF.test(ownerHref)) row.href = ownerHref
  }

  // 3. Рядки, яких у коді немає: новий пункт у наявну колонку. Тільки з
  //    підписом і безпечною адресою — інакше це не пункт, а порожній рядок.
  for (const [id, override] of overrideById) {
    if (codeIds.has(id)) continue
    if (override.enabled === false || override.visible === false) continue

    const group = groupByKey.get(override.group)
    const ownerLabel = cleanText(override.label)
    const ownerHref = cleanText(override.href, 200)
    if (!group || !ownerLabel || !ownerHref || !SAFE_HREF.test(ownerHref)) continue

    rows.push({
      group: group.key,
      key: override.key,
      labelKey: '',
      label: ownerLabel,
      href: ownerHref,
      requires: '',
      order: asOrder(override.order, 100),
      hidden: false,
    })
  }

  // 4. Фільтри: приховане, зачинені двері, порожні підписи й адреси.
  const visible = rows
    .filter((row) => !row.hidden)
    .filter((row) => !(row.requires && available[row.requires] === false))
    .map((row) => ({
      ...row,
      label: label(row.labelKey, row.label),
      href: row.href === POST_LISTING_HREF ? postHref : row.href,
    }))
    .filter((row) => Boolean(row.label) && Boolean(row.href))

  // 5. Колонки в сталому порядку; порожня колонка не малюється.
  return FOOTER_GROUP_ORDER.map((key) => groupByKey.get(key))
    .filter(Boolean)
    .map((group) => ({
      key: group.key,
      title: label(group.titleKey, group.title),
      links: visible
        .filter((row) => row.group === group.key)
        .sort((a, b) => a.order - b.order)
        .map(({ key: linkKey, label: linkLabel, href }) => ({
          key: linkKey,
          label: linkLabel,
          href,
        })),
    }))
    .filter((group) => group.links.length > 0)
}

/** Плоский список типових адрес підвалу — для перевірок і сіду. */
export function defaultFooterAddresses() {
  return FOOTER_GROUPS.flatMap((group) =>
    (group.links || [])
      .filter((link) => link.href !== POST_LISTING_HREF)
      .map((link) => ({ group: group.key, key: link.key, href: link.href }))
  )
}
