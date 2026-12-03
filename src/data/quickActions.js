// Швидкі дії головної — шість речей, які на Market можна ЗРОБИТИ.
//
// Market — не лише «продам своє». Той самий кабінет відкриває форму, у якій
// першим питанням стоїть тип оголошення, і саме цей тип задає кожен пункт:
//
//   • `collection` — розділ, з якого форма почнеться;
//   • `deal`       — тип оголошення, вже вибраний у формі
//                    (значення з src/data/categoryFields.js → LISTING_DEAL_TYPES,
//                    для «Нерухомості» — з src/data/dealTypes.js);
//   • `to`         — готова сторінка сайту, коли дія не про подачу оголошення.
//
// Обидва параметри читає панель оголошень кабінету
// (`/account?tab=listings&new=1&collection=…&deal=…`) і передає їх у форму, тому
// людина не вводить тип оголошення вдруге — форма вже відкрита на потрібному
// рядку. Жодного пункту-декорації: у кожного є справжня адреса.
//
// The strip itself is a home-page BLOCK (`homepageBlocks` → `quickActions`): the
// owner chooses which of these handles appear and in what order, through the
// block's `actions` column (`sell,buy,rent,…`). `pickQuickActions()` is the one
// place that turns that column into the chips the page draws — an unknown handle
// is dropped, a hidden action stays off, and an empty column falls back to all
// six, so a half-filled row can never empty the strip.
export const QUICK_ACTIONS = [
  {
    slug: 'sell',
    label: 'Продати',
    hint: 'Форма з типом «Продам»',
    icon: 'tag',
    collection: 'other',
    deal: 'Продам',
    sortOrder: 10,
    visible: true,
  },
  {
    slug: 'buy',
    label: 'Купити',
    hint: 'Усі оголошення каталогу',
    icon: 'search',
    to: '/catalog',
    sortOrder: 20,
    visible: true,
  },
  {
    slug: 'rent',
    label: 'Здати в оренду',
    hint: 'Нерухомість, тип «Оренда»',
    icon: 'house',
    collection: 'realestate',
    deal: 'Оренда',
    sortOrder: 30,
    visible: true,
  },
  {
    slug: 'exchange',
    label: 'Обміняти',
    hint: 'Форма з типом «Обміняю»',
    icon: 'swap',
    collection: 'other',
    deal: 'Обміняю',
    sortOrder: 40,
    visible: true,
  },
  {
    slug: 'give',
    label: 'Віддати безкоштовно',
    hint: 'Форма з типом «Віддам безкоштовно»',
    icon: 'gift',
    collection: 'other',
    deal: 'Віддам безкоштовно',
    sortOrder: 50,
    visible: true,
  },
  {
    slug: 'job',
    label: 'Знайти роботу',
    hint: 'Вакансії Market',
    icon: 'briefcase',
    to: '/jobs',
    sortOrder: 60,
    visible: true,
  },
]

/** Every handle, in the built-in order — the default of the block's column. */
export const QUICK_ACTION_SLUGS = QUICK_ACTIONS.map((action) => action.slug)

/** One action by its handle, or null. */
export const quickActionBySlug = (slug) =>
  QUICK_ACTIONS.find((action) => action.slug === String(slug || '')) || null

/**
 * The chips to draw: handles from the block (or all six), known ones only,
 * switched off ones removed, in the order the owner wrote them.
 */
export function pickQuickActions(slugs) {
  const wanted = Array.isArray(slugs) && slugs.length ? slugs : QUICK_ACTION_SLUGS
  return wanted
    .map((slug) => quickActionBySlug(slug))
    .filter((action) => action && action.visible !== false)
}

/**
 * Адреса форми подачі оголошення з уже вибраним розділом і типом.
 *
 * Параметри ті самі, які читає SellerProductsPanel: `new=1` відкриває форму,
 * `collection` ставить розділ, `deal` — тип оголошення. Панель прибирає їх з
 * адреси після відкриття, тому оновлення сторінки не відкриває форму вдруге.
 */
export function composerPathFor(action) {
  const params = new URLSearchParams({ tab: 'listings', new: '1' })
  if (action?.collection) params.set('collection', action.collection)
  if (action?.deal) params.set('deal', action.deal)
  return `/account?${params.toString()}`
}

/** Дія веде у форму подачі (а не на готову сторінку сайту)? */
export const isListingAction = (action) => !action?.to
