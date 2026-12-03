// The admin panel's navigation model and the small vocabulary every admin
// screen shares: which icon a resource gets, how its records are grouped in the
// sidebar, how a status value turns into a coloured chip, and which field marks
// a record as published.
//
// Everything here is derived from admin.config.json (served by /api/admin/schema),
// so adding a collection to that file is enough — no screen has to be written.
import { createElement } from 'react'

// ---------------------------------------------------------------------------
// Icons — 24×24 stroke paths (feather-style), rendered by <AdminIcon>.
// ---------------------------------------------------------------------------
export const ICONS = {
  dashboard: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'],
  box: [
    'M21 8v8a2 2 0 0 1-1 1.73l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 16V8a2 2 0 0 1 1-1.73l7-4a2 2 0 0 1 2 0l7 4A2 2 0 0 1 21 8z',
    'M3.3 7 12 12l8.7-5',
    'M12 22V12',
  ],
  pallet: ['M12 2 2 7l10 5 10-5-10-5z', 'M2 17l10 5 10-5', 'M2 12l10 5 10-5'],
  category: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'],
  orders: [
    'M9 2h6a1 1 0 0 1 1 1v1H8V3a1 1 0 0 1 1-1z',
    'M6 4h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
    'M9 10h6',
    'M9 14h6',
    'M9 18h3',
  ],
  users: [
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    'M22 21v-2a4 4 0 0 0-3-3.87',
    'M16 3.13a4 4 0 0 1 0 7.75',
  ],
  article: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M8 13h8', 'M8 17h5'],
  faq: [
    'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
    'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4',
    'M12 17h.01',
  ],
  pages: ['M4 4h11l5 5v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', 'M15 4v5h5', 'M8 13h8', 'M8 17h5'],
  banners: ['M3 5h18v14H3z', 'M3 15l5-5 4 4 3-3 6 6', 'M8.5 9.5h.01'],
  // «Блоки головної» — the front page read as a stack of bands, in order.
  layout: ['M3 4h18v5H3z', 'M3 12h18v3H3z', 'M3 18h18v2H3z'],
  texts: ['M4 7V5h16v2', 'M12 5v14', 'M9 19h6'],
  shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4'],
  // «Захист сайту» — the overview of every protection, not the settings screen.
  protection: [
    'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
    'M8.5 11.5l2.5 2.5 4.5-4.5',
    'M12 2v3',
  ],
  // «Доступ і реєстрація» — the doors of the site (sign-in, registration,
  // shops, chat).
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4', 'M12 15v2'],
  // The live preview of the storefront on the same screen.
  eye: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  // «Пошук» — the magnifier of the panel's filter rows.
  search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3'],
  chat: [
    'M21 11.5a8.4 8.4 0 0 1-9 8.4 9.9 9.9 0 0 1-4.2-.9L3 21l1.9-4.7A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z',
  ],
  // «Робота та вакансії» — a briefcase.
  briefcase: [
    'M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z',
    'M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2',
    'M3 12h18',
  ],
  // «Міста та регіони» — a map pin.
  pin: ['M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z', 'M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  // «Просування» — an arrow rising out of a bar.
  promote: ['M12 19V5', 'M5 12l7-7 7 7', 'M4 21h16'],
  // «Тарифи та просування» — a price tag.
  tariff: [
    'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0l-7.4-7.4a2 2 0 0 1-.6-1.4V4a1 1 0 0 1 1-1h7.8a2 2 0 0 1 1.4.6l7.2 7.2a2 2 0 0 1 0 2.6z',
    'M7.8 7.8h.01',
  ],
  // «Підтвердження оплат» — a bank card.
  card: ['M3 6h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z', 'M2 10h20', 'M6 15h4'],
  // «Квитанція» — a payment slip: a sheet with a torn edge and a total.
  receipt: [
    'M5 3h14a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-3-2V4a1 1 0 0 1 1-1z',
    'M9 8h6',
    'M9 12h6',
    'M9 16h3',
  ],
  // «Telegram-бот» — the paper plane.
  telegram: ['M22 2 11 13', 'M22 2 15 22l-4-9-9-4z'],
  // «Журнал і повідомлення» — an open ledger.
  journal: [
    'M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2z',
    'M8 3v18',
    'M12 8h4',
    'M12 12h4',
  ],
  // «Обрані товари» — a heart.
  heart: [
    'M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21l8.8-8.3a5 5 0 0 0 0-7.1z',
  ],
  // «Відгуки про продавців» — a star.
  star: ['M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9z'],
  // «РЕКЛАМА» — the megaphone of the advertising section.
  megaphone: [
    'M3 11v2a1 1 0 0 0 1 1h3l9 5V5L7 10H4a1 1 0 0 0-1 1z',
    'M17 9a3.5 3.5 0 0 1 0 6',
    'M7 14v4a1 1 0 0 0 1 1h1.4a1 1 0 0 0 1-1v-2.2',
  ],
  // «Статистика реклами» — three bars on a baseline.
  chart: ['M3 21h18', 'M6 21V12', 'M12 21V5', 'M18 21v-6'],
  // «Акції та знижки» — a gift box.
  gift: [
    'M20 12v9H4v-9',
    'M2 7h20v5H2z',
    'M12 22V7',
    'M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z',
    'M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
  ],
  // «Виділення оголошень» — the sparkle a highlighted card wears.
  sparkle: [
    'M11 3l1.8 4.7L17.5 9.5l-4.7 1.8L11 16l-1.8-4.7L4.5 9.5l4.7-1.8z',
    'M18.5 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z',
  ],
  // «Підняття оголошень» — an arrow leaving two lines behind it.
  bump: ['M12 21V8', 'M7 13l5-5 5 5', 'M5 4h14'],
  // «Тов-баннер» — a wide strip above a page.
  topBanner: ['M2 4h20v7H2z', 'M6 15h12', 'M6 19h7'],
  settings: [
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.14.35.4.65.73.85.33.2.71.3 1.09.3H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
  ],
  default: ['M4 4h16v16H4z', 'M4 10h16', 'M10 10v10'],
}

// A resource name wins over its group, so "Статті — Бокси" and "Статті —
// Палети" share the article icon while "Замовлення" and "Покупці" differ.
const ICON_BY_RESOURCE = {
  boxes: 'box',
  pallets: 'pallet',
  categories: 'category',
  locations: 'pin',
  carts: 'orders',
  orders: 'orders',
  users: 'users',
  boxArticles: 'article',
  palletArticles: 'article',
  articles: 'article',
  faq: 'faq',
  pages: 'pages',
  banners: 'banners',
  siteTexts: 'texts',
  settings: 'settings',
  sellers: 'shield',
  sellerReviews: 'star',
  conversations: 'chat',
  messages: 'chat',
  jobs: 'briefcase',
  jobApplications: 'briefcase',
  promotions: 'promote',
  tariffPlans: 'tariff',
  promotionServices: 'promote',
  tariffPurchases: 'card',
  // The invoice engine's own collections: the orders the buyer pays, the
  // subscriptions a confirmed order credits, the receipts attached to them and
  // the journal of every decision.
  tariffOrders: 'card',
  tariffSubscriptions: 'tariff',
  orderReceipts: 'receipt',
  auditLog: 'journal',
  adminNotifications: 'journal',
  userNotifications: 'journal',
  paymentSettings: 'card',
  telegramSettings: 'telegram',
  listingQuota: 'tariff',
  paymentClaims: 'card',
  paymentRequests: 'card',
  favorites: 'heart',
  moderationLog: 'shield',
  blocks: 'lock',
  checkoutSettings: 'settings',
  deliveryMethods: 'settings',
  paymentMethods: 'settings',
}

// One icon per section, so a screen without its own icon still reads as part
// of its group.
const ICON_BY_GROUP = {
  moderation: 'shield',
  users: 'users',
  catalog: 'box',
  promotion: 'promote',
  // The tariff packages and the paid services: «Тарифи та просування».
  tariffs: 'tariff',
  communication: 'chat',
  sales: 'orders',
  settings: 'settings',
}

export function iconFor(name, group) {
  return ICONS[ICON_BY_RESOURCE[name] || ICON_BY_GROUP[group] || 'default']
}

// ---------------------------------------------------------------------------
// The pinned «Тарифи та просування» section
// ---------------------------------------------------------------------------

// These two screens are the money side of the site: the packages a seller buys
// and the paid promotion services, with the log of what was bought. The section
// is not an ordinary group of lists — it is lifted out of the sidebar into a
// highlighted block pinned above everything else, because it is the one place
// the owner sets PRICES, and a price is the first thing a shop owner looks for.
export const TARIFF_GROUP_ID = 'tariffs'
export const TARIFF_OVERVIEW_PATH = '/admin/tariffs'

// The four screens that hang under the pinned block. They are the money side of
// a purchase: the receipt the buyer sends, the card it was sent to, the bot that
// announces it, and the journal that remembers who decided what.
export const TARIFF_ORDERS_PATH = '/admin/tariffs/orders'
export const TARIFF_REQUISITES_PATH = '/admin/tariffs/requisites'
export const TARIFF_TELEGRAM_PATH = '/admin/tariffs/telegram'
export const TARIFF_JOURNAL_PATH = '/admin/tariffs/journal'

// The home page's first screen is a row of db.json `homeHero`, and this is the
// screen that writes it: the headline, the subtitle, the two buttons and the
// photo (see HomeHeroPanel.jsx). Public to read, admin to change.
export const HOME_HERO_PATH = '/admin/home-hero'

// The other screens of the same page. The front page is ONE object the owner
// edits from several sides — words, sections, doors — so each screen carries the
// same tab strip (`HomeControlNav.jsx`) and no screen is buried: a shop owner who
// came to change a headline must see, without asking, that the order of the
// sections is one click away.
//
// THE PAID BANDS ARE NOT ONE OF THEM ANY MORE. They were the fourth face of this
// page until banner advertising became ONE section of its own («Банерна
// реклама», see bannerAdsNav.js). A strip that jumped out of the front-page
// screens into another section was a second door to the same work, and the brief
// asks for exactly one — so the bands are edited only there, and this map keeps
// the three screens that really belong to the page's own layout.
export const HOME_BLOCKS_PATH = '/admin/home-blocks'
export const HOME_CATEGORIES_PATH = '/admin/home-categories'

// Kept for the address the sidebar used to have: /admin/home-banners is a
// redirect into «Банерна реклама» (see AdminApp.jsx), so an old bookmark still
// opens the paid bands.
export const HOME_BANNERS_PATH = '/admin/home-banners'

// `icon` is a key of ICONS above — the strip renders the same marks the sidebar
// uses, so a screen keeps one face wherever it appears.
export const HOME_CONTROL_TABS = [
  { id: 'hero', path: HOME_HERO_PATH, label: 'Банер', hint: 'Заголовок, кнопки, фото', icon: 'banners' },
  { id: 'blocks', path: HOME_BLOCKS_PATH, label: 'Блоки', hint: 'Порядок і видимість', icon: 'layout' },
  { id: 'categories', path: HOME_CATEGORIES_PATH, label: 'Категорії', hint: 'Плитки й підкатегорії', icon: 'category' },
]

export const TARIFF_SPOTLIGHT = {
  eyebrow: 'Продажі сайту',
  // The owner's words from the brief: «Тарифы и оплаты». The block really is
  // both — the packages and prices are set here, and every receipt waiting for
  // a decision is confirmed here — so the heading names the money and not just
  // the price list.
  label: 'Тарифи та оплати',
  hint: 'Пакети, ціни, квитанції',
  icon: ICONS.tariff,
}

/**
 * Take the tariff section out of the ordinary list. The sidebar draws it as the
 * pinned block instead, so it never appears twice; a project without tariff
 * resources simply has nothing pinned.
 */
export function splitTariffSection(sections) {
  const list = Array.isArray(sections) ? sections : []
  const pinned = list.find((section) => section.id === TARIFF_GROUP_ID) || null
  const rest = list.filter((section) => section.id !== TARIFF_GROUP_ID)
  return { pinned, rest }
}

// ---------------------------------------------------------------------------
// Sidebar colours
// ---------------------------------------------------------------------------

// Every sidebar section still owns ONE colour, so the owner finds a screen by
// its colour before reading its name — but the colours now come from the site's
// own palette (bronze, copper, ochre, steel, obsidian), never from the stock
// Tailwind ramps. The panel used to mix violet, sky, pink, teal, emerald and
// slate next to a black-and-brass shop, which is exactly what made the new
// advertising screens look pasted in. See «Колір» in src/design-system.md: the
// only tones a screen may write are tokens.
//
// moderation = ochre (warn), users/communication = steel (secondary),
// catalog/tariffs/dashboard = bronze (primary), promotion/protection = copper
// (accent), sales = the green of money (buy), settings = obsidian (dark).
//
// `tile` paints the icon square, `active` the gradient of the open screen. Both
// a tile and a chip need 4.5:1, so every tone pairs a tint of a token with the
// token's own ink — no colour is ever used as text at full strength on paper.
export const GROUP_TONES = {
  moderation: {
    tile: 'bg-warn/10 text-warn',
    hover: 'hover:bg-warn/10',
    active: 'from-warn to-accent',
    shadow: 'shadow-warn/25',
    dot: 'bg-warn',
  },
  users: {
    tile: 'bg-secondary/10 text-secondary',
    hover: 'hover:bg-secondary/10',
    active: 'from-secondary to-dark',
    shadow: 'shadow-secondary/25',
    dot: 'bg-secondary',
  },
  catalog: {
    tile: 'bg-primary/10 text-primary',
    hover: 'hover:bg-primary/10',
    active: 'from-primary to-brass-deep',
    shadow: 'shadow-primary/25',
    dot: 'bg-primary',
  },
  promotion: {
    tile: 'bg-accent/10 text-accent',
    hover: 'hover:bg-accent/10',
    active: 'from-accent to-brass-deep',
    shadow: 'shadow-accent/25',
    dot: 'bg-accent',
  },
  // «Тарифи та просування» — the owner's shop window of packages, in the
  // brand brass so it reads as a money screen, not a catalogue one.
  tariffs: {
    tile: 'bg-primary/10 text-primary',
    hover: 'hover:bg-primary/10',
    active: 'from-primary to-brass-deep',
    shadow: 'shadow-primary/25',
    dot: 'bg-primary',
  },
  communication: {
    tile: 'bg-secondary/10 text-secondary',
    hover: 'hover:bg-secondary/10',
    active: 'from-secondary to-dark',
    shadow: 'shadow-secondary/25',
    dot: 'bg-secondary',
  },
  sales: {
    tile: 'bg-buy/10 text-buy',
    hover: 'hover:bg-buy/10',
    active: 'from-buy to-buy-dark',
    shadow: 'shadow-buy/25',
    dot: 'bg-buy',
  },
  settings: {
    tile: 'bg-dark/10 text-text',
    hover: 'hover:bg-dark/5',
    active: 'from-secondary to-dark',
    shadow: 'shadow-dark/25',
    dot: 'bg-dark/70',
  },
  // «Захист сайту» — copper, so the overview reads as a separate screen from
  // the obsidian settings next to it.
  protection: {
    tile: 'bg-accent/10 text-accent',
    hover: 'hover:bg-accent/10',
    active: 'from-accent to-brass-deep',
    shadow: 'shadow-accent/25',
    dot: 'bg-accent',
  },
  dashboard: {
    tile: 'bg-primary/10 text-primary',
    hover: 'hover:bg-primary/10',
    active: 'from-primary to-brass-deep',
    shadow: 'shadow-primary/25',
    dot: 'bg-primary',
  },
  other: {
    tile: 'bg-secondary/10 text-secondary',
    hover: 'hover:bg-secondary/10',
    active: 'from-secondary to-dark',
    shadow: 'shadow-secondary/25',
    dot: 'bg-secondary',
  },
}

/** The colour set of a section — falls back to the neutral one. */
export function toneFor(group) {
  return GROUP_TONES[group] || GROUP_TONES.other
}

// ---------------------------------------------------------------------------
// Sidebar sections
// ---------------------------------------------------------------------------

const byOrder = (a, b) => (a.order ?? 99) - (b.order ?? 99)

/**
 * Screens that are not a plain collection list: the two moderation queues and
 * the chat viewer. They sit in the same sidebar section as the collections they
 * belong to, and only appear when those collections exist — so a project without
 * a marketplace never shows a dead link.
 *
 * `badge` names a counter the shell passes in (see moderationCounts in panels.js).
 */
export const CUSTOM_LINKS = [
  {
    // The tariff screen itself: the packages, their prices and the promotion
    // services in one place, editable in a few seconds (see TariffsPanel.jsx).
    // It leads the pinned «Тарифи та просування» block in the sidebar.
    id: 'tariffsOverview',
    to: TARIFF_OVERVIEW_PATH,
    label: 'Тарифи та просування',
    description: 'Пакети, ціни, послуги просування',
    icon: ICONS.tariff,
    group: TARIFF_GROUP_ID,
    order: 0,
    requires: ['tariffPlans'],
  },
  {
    // «Оплати тарифів» — the queue of receipts waiting for a decision. It is the
    // screen the owner opens every day: a buyer transferred the money and sent
    // the bank's slip, and until somebody confirms it the package is not active.
    // `badge` counts the orders on review, so the pinned block shows how many
    // people are waiting (see TariffOrdersPanel.jsx).
    id: 'tariffOrders',
    to: TARIFF_ORDERS_PATH,
    label: 'Оплати тарифів',
    description: 'Квитанції, діючі та завершені тарифи',
    icon: ICONS.receipt,
    group: TARIFF_GROUP_ID,
    order: 1,
    requires: [],
    badge: 'pendingTariffOrders',
  },
  {
    // Where the money goes: the card, the recipient and the IBAN the invoice
    // prints. One settings row, edited in place — no collection behind it.
    id: 'tariffRequisites',
    to: TARIFF_REQUISITES_PATH,
    label: 'Реквізити оплати',
    description: 'Картка, отримувач, IBAN',
    icon: ICONS.card,
    group: TARIFF_GROUP_ID,
    order: 2,
    requires: [],
  },
  {
    // The bot that says «надійшла квитанція» on the phone. Its token stays on
    // the server; this screen only ever sees the last four characters.
    id: 'tariffTelegram',
    to: TARIFF_TELEGRAM_PATH,
    label: 'Telegram-бот',
    description: 'Сповіщення на телефон',
    icon: ICONS.telegram,
    group: TARIFF_GROUP_ID,
    order: 3,
    requires: [],
  },
  {
    // Every decision about money in one ledger: packages priced, receipts
    // confirmed or refused, requisites changed, the bot reconfigured — plus the
    // notices that also went to Telegram.
    id: 'tariffJournal',
    to: TARIFF_JOURNAL_PATH,
    label: 'Журнал і повідомлення',
    description: 'Хто що зробив і коли',
    icon: ICONS.journal,
    group: TARIFF_GROUP_ID,
    order: 4,
    requires: [],
    badge: 'unreadTariffNotices',
  },
  {
    // The automatic check's own queue: listings it did not dare publish, with
    // the reasons it found. Approve or reject — see ModerationQueue.jsx.
    id: 'moderationQueue',
    to: '/admin/moderation/queue',
    label: 'Черга перевірки',
    description: 'Об’явлення, які не пройшли автоперевірку',
    icon: ICONS.shield,
    group: 'moderation',
    order: 1,
    requires: ['boxes'],
    badge: 'pendingReview',
  },
  {
    id: 'productModeration',
    to: '/admin/moderation/products',
    label: 'Перевірка товарів',
    description: 'Товари продавців',
    icon: ICONS.box,
    group: 'moderation',
    order: 2,
    requires: ['boxes'],
    badge: 'pendingProducts',
  },
  {
    id: 'sellerModeration',
    to: '/admin/moderation/sellers',
    label: 'Перевірка продавців',
    description: 'Заявки магазинів',
    icon: ICONS.users,
    group: 'moderation',
    order: 3,
    requires: ['sellers'],
    badge: 'pendingSellers',
  },
  {
    // «Банер головної» — the first screen of the shop, written by the owner:
    // the headline in two lines, the subtitle, the two buttons and the photo
    // (see HomeHeroPanel.jsx). It needs no collection list of its own — one row,
    // one screen — and it leads the catalog section because it is the shop
    // window above everything a visitor sees in it.
    id: 'homeHero',
    to: HOME_HERO_PATH,
    label: 'Банер головної',
    description: 'Заголовок, кнопки, фото першого екрана',
    icon: ICONS.banners,
    group: 'catalog',
    // The four front-page screens lead «Каталог і контент»: they are what a
    // buyer meets before the catalogue, and fractional orders keep them together
    // above the section's own resources (which start at 1).
    order: 0.1,
    requires: [],
  },
  {
    // «Блоки головної» — the skeleton of the page: which sections exist, in what
    // order, switched on or off, and how many listings each one holds
    // (see HomeBlocksPanel.jsx). It replaces the generic list of the same rows:
    // that list can edit a row but cannot show the page in reading order or move
    // one band above another in a single press.
    id: 'homeBlocks',
    to: HOME_BLOCKS_PATH,
    label: 'Блоки головної',
    description: 'Порядок, видимість, розмір смуг',
    icon: ICONS.layout,
    group: 'catalog',
    order: 0.2,
    requires: [],
    replaces: 'homepageBlocks',
  },
  {
    // «Категорії головної» — the tiles under the banner and their chips: rename,
    // reorder, hide, re-aim at another slice of the catalogue
    // (see HomeCategoriesPanel.jsx). Also replaces its generic list.
    id: 'homeCategories',
    to: HOME_CATEGORIES_PATH,
    label: 'Категорії головної',
    description: 'Плитки, підкатегорії, адреси',
    icon: ICONS.category,
    group: 'catalog',
    order: 0.3,
    requires: [],
    replaces: 'homeCategories',
  },
  {
    // The ONE switch over everything visitors publish: every user listing off
    // the storefront at once, with only the owner's own catalogue left — and the
    // same button to bring them all back (see ListingVisibilityPanel.jsx). It
    // leads the catalog section, because it decides what shoppers see in it.
    // Needs no collection of its own: the state is derived from the listings
    // themselves, so it shows up wherever a catalog exists.
    id: 'listingVisibility',
    to: '/admin/visibility',
    label: 'Видимість об’явлень',
    description: 'Приховати все, що додали користувачі',
    icon: ICONS.eye,
    group: 'catalog',
    order: 0.4,
    requires: ['boxes'],
    // How many listings the switch has taken off the site right now — the
    // sidebar keeps showing the number until the switch is off again.
    badge: 'hiddenListings',
  },
  {
    // «Просування» — the prices and the length of the two paid tiers (VIP and
    // ТОП), the bonus on a top-up, and the promotions running right now with a
    // «Зняти» button. One row in db.json `promotionSettings`, read by the home
    // page, the seller's dialog and the top-up form alike (see
    // PromotionSettingsPanel.jsx). It takes the place of the generic
    // `promotions` list in the sidebar — the same rows are listed on the screen,
    // with the action the generic list cannot offer.
    id: 'promotionSettings',
    to: '/admin/promotions/settings',
    label: 'Реклама',
    description: 'Ціни VIP і ТОП, терміни, бонус поповнення',
    icon: ICONS.promote,
    group: 'promotion',
    order: 1,
    requires: [],
    replaces: 'promotions',
  },
  // «Рекламні банери» is NOT a row of its own any more. The paid bands of the
  // front page are one view inside «Банерна реклама» (tab «Усі банери»), because
  // a banner and the place it stands in are one idea and used to be six doors:
  // the bands here, the place on a listing page under РЕКЛАМА, the price list,
  // the campaigns, the orders and the money behind them. The old address still
  // opens the same screen — see bannerAdsNav.js (legacyBannerPath). The gold
  // block of that section is drawn by the shell (AdminApp.jsx).
  // The top-up bonus has no screen of its own any more: it is ONE number
  // («+2 % до поповнення») on the «Просування» screen above, because the site
  // credits exactly that row and nothing else. A second screen switching on a
  // campaign the server never reads would be a switch that does nothing, so the
  // old «Акції для поповнення» address now redirects to «Просування».
  {
    // The money that comes IN: the queue of top-up transfers the owner has to
    // confirm, and the card they are transferred to. Approving here is the only
    // way a balance grows (see TopupRequestsPanel.jsx).
    id: 'topupRequests',
    to: '/admin/payments/topup',
    label: 'Заявки на поповнення',
    description: 'Підтвердити перекази на баланс',
    icon: ICONS.card,
    group: 'sales',
    order: 2,
    requires: [],
    badge: 'pendingTopups',
  },
  {
    // The money that comes in for ORDERS and PROMOTIONS: a purchase the buyer's
    // balance could not cover, paid by a transfer to the shop's card. Confirming
    // here is the only way such a payment becomes real (see
    // PaymentRequestsPanel.jsx).
    id: 'paymentRequests',
    to: '/admin/payments/card',
    label: 'Оплати карткою',
    description: 'Замовлення й реклама за переказом',
    icon: ICONS.card,
    group: 'sales',
    order: 3,
    requires: [],
    badge: 'pendingCardPayments',
    // The collection is also declared in admin.config.json, which would put a
    // second, generic list of the same rows in the sidebar. This screen is the
    // better one (it confirms and rejects), so it takes the place.
    replaces: 'paymentRequests',
  },
  {
    // The two doors of the site: the owner can close the sign-in form and/or the
    // registration form completely. Needs no collection — the switches live in
    // db.json `authSettings` and are enforced by the server.
    id: 'authAccess',
    to: '/admin/access',
    label: 'Доступ і реєстрація',
    description: 'Вимкнути вхід, продавців і чат',
    icon: ICONS.lock,
    group: 'users',
    order: 5,
    requires: [],
  },
  {
    // The owner's own list of people who may not use the site — by e-mail,
    // phone, IP or account. Enforced by the server at every door.
    id: 'blocklist',
    to: '/admin/blocks',
    label: 'Швидке блокування',
    description: 'Заблокувати за поштою, телефоном, пристроєм',
    icon: ICONS.lock,
    group: 'users',
    order: 6,
    requires: [],
    badge: 'activeBlocks',
  },
  {
    id: 'chatViewer',
    to: '/admin/chats',
    label: 'Чати покупців',
    description: 'Листування покупців і продавців',
    icon: ICONS.chat,
    group: 'communication',
    order: 1,
    requires: ['conversations'],
    badge: 'unreadChats',
  },
  {
    // The overview of every protection that is switched on right now. Read-only:
    // it explains, it never changes a setting — the links lead to the screens
    // that do. Needs no collection, so it shows up in every project.
    id: 'protection',
    to: '/admin/protection',
    label: 'Захист сайту',
    description: 'Що зараз охороняє магазин',
    icon: ICONS.protection,
    group: 'settings',
    order: 5,
    requires: [],
    tone: 'protection',
  },
  {
    // Always present: the panel's own door, password and log. It needs no
    // collection, so it shows up in every project.
    id: 'security',
    to: '/admin/security',
    label: 'Безпека панелі',
    description: 'Пароль, сесії, журнал входів',
    icon: ICONS.shield,
    group: 'settings',
    order: 6,
    requires: [],
  },
]

/**
 * The collections the ONE «Банерна реклама» section owns.
 *
 * They stay declared in admin.config.json — their forms, their columns and their
 * data are untouched — but they must not appear as rows of their own in the
 * sidebar: the section already holds every one of them, grouped in four tabs
 * (see bannerAdsNav.js). The owner used to find banner advertising in six doors:
 * «Банери», «Заявки на банери», «Рекламні місця», «Рекламні банери головної»,
 * «Рекламні банери» and the whole gold «Реклама» block.
 *
 * `banners` (the narrow rails and the strip above the footer) is here too: it is
 * a banner like any other, and it is edited from the section's «Поля й підвал»
 * view, which mounts the generic list of this very collection.
 *
 * NOTHING IS DELETED. Every row stays in db.json, every screen keeps working,
 * and each old address still opens the tab that holds the same work.
 */
export const BANNER_ADS_REPLACES = ['banners', 'bannerRequests', 'adSlots', 'adBanners']

/**
 * Group the resources into the sidebar's sections.
 * `groups` (from admin.config.json) sets the order and the labels; a resource
 * names its section by id. A resource whose group is not declared still shows
 * up — under "Інше" — so nothing can silently disappear from the panel.
 * `extra` adds the custom screens above; a link whose collections are missing
 * is skipped.
 */
export function buildNav(resources, groups = [], extra = CUSTOM_LINKS) {
  // A custom screen may take the place of a generic collection list — the
  // collection stays in admin.config.json (its form is still reachable by URL),
  // but the sidebar shows the screen that does more.
  const replaced = new Set([
    ...(extra || []).map((link) => link.replaces).filter(Boolean),
    // The collections the banner section owns (see BANNER_ADS_REPLACES): one
    // door for all of them, never a row per collection.
    ...BANNER_ADS_REPLACES,
  ])

  const buckets = new Map()
  for (const [name, spec] of Object.entries(resources || {})) {
    if (replaced.has(name)) continue
    const groupId = spec.group || 'other'
    if (!buckets.has(groupId)) buckets.set(groupId, [])
    buckets.get(groupId).push({
      name,
      label: spec.label || name,
      description: spec.description || '',
      icon: iconFor(name, groupId),
      order: spec.order ?? 99,
    })
  }

  for (const link of extra || []) {
    const needs = link.requires || []
    if (needs.some((name) => !resources?.[name])) continue
    const groupId = link.group || 'other'
    if (!buckets.has(groupId)) buckets.set(groupId, [])
    buckets.get(groupId).push({ ...link, name: link.id })
  }

  const sections = []
  for (const group of [...groups].sort(byOrder)) {
    const items = (buckets.get(group.id) || []).sort(byOrder)
    if (!items.length) continue
    sections.push({ id: group.id, label: group.label || group.id, items })
    buckets.delete(group.id)
  }
  for (const [groupId, items] of buckets) {
    sections.push({ id: groupId, label: 'Інше', items: items.sort(byOrder) })
  }
  return sections
}

/** The section a resource belongs to — used by the breadcrumb and the top bar. */
export function sectionOf(resources, groups, name) {
  const spec = resources?.[name]
  if (!spec) return null
  const groupId = spec.group || 'other'
  const group = (groups || []).find((g) => g.id === groupId)
  return { id: groupId, label: group?.label || 'Інше' }
}

// ---------------------------------------------------------------------------
// Status chips
// ---------------------------------------------------------------------------

// One tone per meaning, so a colour always says the same thing across the panel:
// brass = needs you, steel = in progress, green = finished, red = stopped.
export const STATUS_TONES = {
  new: 'new',
  awaiting_payment: 'new',
  pending: 'new',
  draft: 'new',
  confirmed: 'progress',
  processing: 'progress',
  shipped: 'progress',
  paid: 'progress',
  done: 'done',
  completed: 'done',
  delivered: 'done',
  active: 'done',
  cancelled: 'danger',
  canceled: 'danger',
  rejected: 'danger',
  blocked: 'danger',
}

export const TONE_CLASSES = {
  neutral: 'bg-text-muted/10 text-text-muted border-text-muted/20',
  new: 'bg-primary/10 text-primary border-primary/25',
  progress: 'bg-secondary/10 text-secondary border-secondary/25',
  done: 'bg-buy/10 text-buy border-buy/25',
  danger: 'bg-danger/10 text-danger border-danger/30',
  muted: 'bg-text-muted/5 text-text-muted border-line',
}

// The panel's own status vocabulary («new» / «progress» / «done» / «danger»)
// mapped onto the tones of the ONE status pill (src/components/ui/StatusChip.jsx).
// A record's state in a list and an advertising order's state must be the same
// pill: gold = the owner's move, steel = in progress, green = money arrived,
// red = stopped. Screens that print a status read `chipTone(statusMeta(...))`
// instead of painting their own span.
export const CHIP_TONES = {
  neutral: 'neutral',
  new: 'gold',
  progress: 'info',
  done: 'buy',
  danger: 'danger',
  muted: 'neutral',
}

/** A legacy status tone → a StatusChip tone. */
export function chipTone(tone) {
  return CHIP_TONES[tone] || 'neutral'
}

/** The field that carries a record's status: `statusField` in the config, or a
 *  select field literally named "status". */
export function statusField(spec) {
  if (!spec) return null
  const fields = spec.fields || []
  if (spec.statusField) {
    const field = fields.find((f) => f.name === spec.statusField)
    if (field) return field
    const filter = (spec.filters || []).find((f) => f.name === spec.statusField)
    if (filter) return { ...filter, type: 'select' }
  }
  return fields.find((f) => f.type === 'select' && f.name === 'status') || null
}

/** { label, tone } for a status value, or null when the resource has no status. */
export function statusMeta(spec, value) {
  const field = statusField(spec)
  if (!field || value == null || value === '') return null
  const options = field.options || []
  const match = options.find((o) => String(o.value ?? o.id) === String(value))
  const label = match ? String(match.label ?? match.value ?? value) : String(value)
  const tone = match?.tone || STATUS_TONES[String(value).toLowerCase()] || 'neutral'
  return { label, tone }
}

// ---------------------------------------------------------------------------
// Publish flag, thumbnails
// ---------------------------------------------------------------------------

const PUBLISH_NAMES = ['published', 'enabled', 'isPublished', 'isActive', 'active', 'visible']

/** The boolean that decides whether a record is visible on the site, if any. */
export function publishField(spec) {
  const fields = spec?.fields || []
  for (const name of PUBLISH_NAMES) {
    const field = fields.find((f) => f.name === name && f.type === 'boolean')
    if (field) return field
  }
  return null
}

/** The field holding a record's picture (single image or a list of files). */
export function thumbField(spec) {
  const fields = spec?.fields || []
  return fields.find((f) => f.type === 'image') || fields.find((f) => f.type === 'files') || null
}

/** First picture of a record, or '' — used for the table thumbnails.
 *  A picture may be a plain URL string or an uploaded file object
 *  ({ url, width, height, avgColor }), so both shapes are handled. */
export function recordThumb(record, spec) {
  const field = thumbField(spec)
  if (!field || !record) return ''
  const value = record[field.name]
  const first = Array.isArray(value) ? value[0] : value
  if (!first) return ''
  if (typeof first === 'string') return first
  if (typeof first === 'object') return first.url || first.src || ''
  return ''
}

// ---------------------------------------------------------------------------
// Small shared helpers
// ---------------------------------------------------------------------------

/** Ukrainian plural: plural(3, 'нове', 'нових', 'нових'). */
export function plural(count, one, few, many) {
  const n = Math.abs(Number(count) || 0)
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

/** 42 410 ₴ — the panel never shows a bare number where money is meant. */
export function money(value) {
  return `${new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 }).format(Number(value) || 0)} ₴`
}

/** 13.11.2026, 11:20 — dates in tables and cards. */
export function dateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** 13.11.2026 — dates without the time. */
export function dateOnly(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

// ---------------------------------------------------------------------------
// Icon
// ---------------------------------------------------------------------------

/**
 * One stroke icon from ICONS. Written with createElement so this module stays a
 * plain .js file that both the shell and the screens can import.
 *   <AdminIcon name="orders" />            — by icon key
 *   <AdminIcon resource="carts" group="sales" /> — by resource
 */
export function AdminIcon({ name, resource, group, paths, className = 'h-4 w-4' }) {
  const shape = paths || (resource ? iconFor(resource, group) : ICONS[name] || ICONS.default)
  return createElement(
    'svg',
    {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.7,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      className,
    },
    shape.map((d, index) => createElement('path', { key: index, d })),
  )
}
