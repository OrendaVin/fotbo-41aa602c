// tmp/.banner-ads-entry.jsx
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// src/features/admin/BannerAdsSectionPage.jsx
import { Link as Link9, Navigate, NavLink as NavLink5, useParams as useParams2 } from "react-router-dom";

// src/features/admin/adminNav.js
import { createElement } from "react";
var ICONS = {
  dashboard: ["M3 3h7v7H3z", "M14 3h7v7h-7z", "M14 14h7v7h-7z", "M3 14h7v7H3z"],
  box: [
    "M21 8v8a2 2 0 0 1-1 1.73l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 16V8a2 2 0 0 1 1-1.73l7-4a2 2 0 0 1 2 0l7 4A2 2 0 0 1 21 8z",
    "M3.3 7 12 12l8.7-5",
    "M12 22V12"
  ],
  pallet: ["M12 2 2 7l10 5 10-5-10-5z", "M2 17l10 5 10-5", "M2 12l10 5 10-5"],
  category: ["M3 3h7v7H3z", "M14 3h7v7h-7z", "M14 14h7v7h-7z", "M3 14h7v7H3z"],
  orders: [
    "M9 2h6a1 1 0 0 1 1 1v1H8V3a1 1 0 0 1 1-1z",
    "M6 4h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z",
    "M9 10h6",
    "M9 14h6",
    "M9 18h3"
  ],
  users: [
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    "M22 21v-2a4 4 0 0 0-3-3.87",
    "M16 3.13a4 4 0 0 1 0 7.75"
  ],
  article: ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6", "M8 13h8", "M8 17h5"],
  faq: [
    "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z",
    "M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4",
    "M12 17h.01"
  ],
  pages: ["M4 4h11l5 5v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z", "M15 4v5h5", "M8 13h8", "M8 17h5"],
  banners: ["M3 5h18v14H3z", "M3 15l5-5 4 4 3-3 6 6", "M8.5 9.5h.01"],
  // «Блоки головної» — the front page read as a stack of bands, in order.
  layout: ["M3 4h18v5H3z", "M3 12h18v3H3z", "M3 18h18v2H3z"],
  texts: ["M4 7V5h16v2", "M12 5v14", "M9 19h6"],
  shield: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z", "M9 12l2 2 4-4"],
  // «Захист сайту» — the overview of every protection, not the settings screen.
  protection: [
    "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
    "M8.5 11.5l2.5 2.5 4.5-4.5",
    "M12 2v3"
  ],
  // «Доступ і реєстрація» — the doors of the site (sign-in, registration,
  // shops, chat).
  lock: ["M5 11h14v10H5z", "M8 11V7a4 4 0 0 1 8 0v4", "M12 15v2"],
  // The live preview of the storefront on the same screen.
  eye: ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
  chat: [
    "M21 11.5a8.4 8.4 0 0 1-9 8.4 9.9 9.9 0 0 1-4.2-.9L3 21l1.9-4.7A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z"
  ],
  // «Робота та вакансії» — a briefcase.
  briefcase: [
    "M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z",
    "M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2",
    "M3 12h18"
  ],
  // «Міста та регіони» — a map pin.
  pin: ["M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z", "M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
  // «Просування» — an arrow rising out of a bar.
  promote: ["M12 19V5", "M5 12l7-7 7 7", "M4 21h16"],
  // «Тарифи та просування» — a price tag.
  tariff: [
    "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0l-7.4-7.4a2 2 0 0 1-.6-1.4V4a1 1 0 0 1 1-1h7.8a2 2 0 0 1 1.4.6l7.2 7.2a2 2 0 0 1 0 2.6z",
    "M7.8 7.8h.01"
  ],
  // «Підтвердження оплат» — a bank card.
  card: ["M3 6h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z", "M2 10h20", "M6 15h4"],
  // «Квитанція» — a payment slip: a sheet with a torn edge and a total.
  receipt: [
    "M5 3h14a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-3-2V4a1 1 0 0 1 1-1z",
    "M9 8h6",
    "M9 12h6",
    "M9 16h3"
  ],
  // «Telegram-бот» — the paper plane.
  telegram: ["M22 2 11 13", "M22 2 15 22l-4-9-9-4z"],
  // «Журнал і повідомлення» — an open ledger.
  journal: [
    "M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2z",
    "M8 3v18",
    "M12 8h4",
    "M12 12h4"
  ],
  // «Обрані товари» — a heart.
  heart: [
    "M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21l8.8-8.3a5 5 0 0 0 0-7.1z"
  ],
  // «Відгуки про продавців» — a star.
  star: ["M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9z"],
  // «РЕКЛАМА» — the megaphone of the advertising section.
  megaphone: [
    "M3 11v2a1 1 0 0 0 1 1h3l9 5V5L7 10H4a1 1 0 0 0-1 1z",
    "M17 9a3.5 3.5 0 0 1 0 6",
    "M7 14v4a1 1 0 0 0 1 1h1.4a1 1 0 0 0 1-1v-2.2"
  ],
  // «Статистика реклами» — three bars on a baseline.
  chart: ["M3 21h18", "M6 21V12", "M12 21V5", "M18 21v-6"],
  // «Акції та знижки» — a gift box.
  gift: [
    "M20 12v9H4v-9",
    "M2 7h20v5H2z",
    "M12 22V7",
    "M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z",
    "M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"
  ],
  // «Виділення оголошень» — the sparkle a highlighted card wears.
  sparkle: [
    "M11 3l1.8 4.7L17.5 9.5l-4.7 1.8L11 16l-1.8-4.7L4.5 9.5l4.7-1.8z",
    "M18.5 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"
  ],
  // «Підняття оголошень» — an arrow leaving two lines behind it.
  bump: ["M12 21V8", "M7 13l5-5 5 5", "M5 4h14"],
  // «Тов-баннер» — a wide strip above a page.
  topBanner: ["M2 4h20v7H2z", "M6 15h12", "M6 19h7"],
  settings: [
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.14.35.4.65.73.85.33.2.71.3 1.09.3H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
  ],
  default: ["M4 4h16v16H4z", "M4 10h16", "M10 10v10"]
};
var ICON_BY_RESOURCE = {
  boxes: "box",
  pallets: "pallet",
  categories: "category",
  locations: "pin",
  carts: "orders",
  orders: "orders",
  users: "users",
  boxArticles: "article",
  palletArticles: "article",
  articles: "article",
  faq: "faq",
  pages: "pages",
  banners: "banners",
  siteTexts: "texts",
  settings: "settings",
  sellers: "shield",
  sellerReviews: "star",
  conversations: "chat",
  messages: "chat",
  jobs: "briefcase",
  jobApplications: "briefcase",
  promotions: "promote",
  tariffPlans: "tariff",
  promotionServices: "promote",
  tariffPurchases: "card",
  // The invoice engine's own collections: the orders the buyer pays, the
  // subscriptions a confirmed order credits, the receipts attached to them and
  // the journal of every decision.
  tariffOrders: "card",
  tariffSubscriptions: "tariff",
  orderReceipts: "receipt",
  auditLog: "journal",
  adminNotifications: "journal",
  userNotifications: "journal",
  paymentSettings: "card",
  telegramSettings: "telegram",
  listingQuota: "tariff",
  paymentClaims: "card",
  paymentRequests: "card",
  favorites: "heart",
  moderationLog: "shield",
  blocks: "lock",
  checkoutSettings: "settings",
  deliveryMethods: "settings",
  paymentMethods: "settings"
};
var ICON_BY_GROUP = {
  moderation: "shield",
  users: "users",
  catalog: "box",
  promotion: "promote",
  // The tariff packages and the paid services: «Тарифи та просування».
  tariffs: "tariff",
  communication: "chat",
  sales: "orders",
  settings: "settings"
};
function iconFor(name, group) {
  return ICONS[ICON_BY_RESOURCE[name] || ICON_BY_GROUP[group] || "default"];
}
var TARIFF_GROUP_ID = "tariffs";
var TARIFF_OVERVIEW_PATH = "/admin/tariffs";
var TARIFF_ORDERS_PATH = "/admin/tariffs/orders";
var TARIFF_REQUISITES_PATH = "/admin/tariffs/requisites";
var TARIFF_TELEGRAM_PATH = "/admin/tariffs/telegram";
var TARIFF_JOURNAL_PATH = "/admin/tariffs/journal";
var HOME_HERO_PATH = "/admin/home-hero";
var HOME_BLOCKS_PATH = "/admin/home-blocks";
var HOME_CATEGORIES_PATH = "/admin/home-categories";
var HOME_CONTROL_TABS = [
  { id: "hero", path: HOME_HERO_PATH, label: "\u0411\u0430\u043D\u0435\u0440", hint: "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A, \u043A\u043D\u043E\u043F\u043A\u0438, \u0444\u043E\u0442\u043E", icon: "banners" },
  { id: "blocks", path: HOME_BLOCKS_PATH, label: "\u0411\u043B\u043E\u043A\u0438", hint: "\u041F\u043E\u0440\u044F\u0434\u043E\u043A \u0456 \u0432\u0438\u0434\u0438\u043C\u0456\u0441\u0442\u044C", icon: "layout" },
  { id: "categories", path: HOME_CATEGORIES_PATH, label: "\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0457", hint: "\u041F\u043B\u0438\u0442\u043A\u0438 \u0439 \u043F\u0456\u0434\u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0457", icon: "category" }
];
var TARIFF_SPOTLIGHT = {
  eyebrow: "\u041F\u0440\u043E\u0434\u0430\u0436\u0456 \u0441\u0430\u0439\u0442\u0443",
  // The owner's words from the brief: «Тарифы и оплаты». The block really is
  // both — the packages and prices are set here, and every receipt waiting for
  // a decision is confirmed here — so the heading names the money and not just
  // the price list.
  label: "\u0422\u0430\u0440\u0438\u0444\u0438 \u0442\u0430 \u043E\u043F\u043B\u0430\u0442\u0438",
  hint: "\u041F\u0430\u043A\u0435\u0442\u0438, \u0446\u0456\u043D\u0438, \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457",
  icon: ICONS.tariff
};
var CUSTOM_LINKS = [
  {
    // The tariff screen itself: the packages, their prices and the promotion
    // services in one place, editable in a few seconds (see TariffsPanel.jsx).
    // It leads the pinned «Тарифи та просування» block in the sidebar.
    id: "tariffsOverview",
    to: TARIFF_OVERVIEW_PATH,
    label: "\u0422\u0430\u0440\u0438\u0444\u0438 \u0442\u0430 \u043F\u0440\u043E\u0441\u0443\u0432\u0430\u043D\u043D\u044F",
    description: "\u041F\u0430\u043A\u0435\u0442\u0438, \u0446\u0456\u043D\u0438, \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \u043F\u0440\u043E\u0441\u0443\u0432\u0430\u043D\u043D\u044F",
    icon: ICONS.tariff,
    group: TARIFF_GROUP_ID,
    order: 0,
    requires: ["tariffPlans"]
  },
  {
    // «Оплати тарифів» — the queue of receipts waiting for a decision. It is the
    // screen the owner opens every day: a buyer transferred the money and sent
    // the bank's slip, and until somebody confirms it the package is not active.
    // `badge` counts the orders on review, so the pinned block shows how many
    // people are waiting (see TariffOrdersPanel.jsx).
    id: "tariffOrders",
    to: TARIFF_ORDERS_PATH,
    label: "\u041E\u043F\u043B\u0430\u0442\u0438 \u0442\u0430\u0440\u0438\u0444\u0456\u0432",
    description: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457, \u0434\u0456\u044E\u0447\u0456 \u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0456 \u0442\u0430\u0440\u0438\u0444\u0438",
    icon: ICONS.receipt,
    group: TARIFF_GROUP_ID,
    order: 1,
    requires: [],
    badge: "pendingTariffOrders"
  },
  {
    // Where the money goes: the card, the recipient and the IBAN the invoice
    // prints. One settings row, edited in place — no collection behind it.
    id: "tariffRequisites",
    to: TARIFF_REQUISITES_PATH,
    label: "\u0420\u0435\u043A\u0432\u0456\u0437\u0438\u0442\u0438 \u043E\u043F\u043B\u0430\u0442\u0438",
    description: "\u041A\u0430\u0440\u0442\u043A\u0430, \u043E\u0442\u0440\u0438\u043C\u0443\u0432\u0430\u0447, IBAN",
    icon: ICONS.card,
    group: TARIFF_GROUP_ID,
    order: 2,
    requires: []
  },
  {
    // The bot that says «надійшла квитанція» on the phone. Its token stays on
    // the server; this screen only ever sees the last four characters.
    id: "tariffTelegram",
    to: TARIFF_TELEGRAM_PATH,
    label: "Telegram-\u0431\u043E\u0442",
    description: "\u0421\u043F\u043E\u0432\u0456\u0449\u0435\u043D\u043D\u044F \u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D",
    icon: ICONS.telegram,
    group: TARIFF_GROUP_ID,
    order: 3,
    requires: []
  },
  {
    // Every decision about money in one ledger: packages priced, receipts
    // confirmed or refused, requisites changed, the bot reconfigured — plus the
    // notices that also went to Telegram.
    id: "tariffJournal",
    to: TARIFF_JOURNAL_PATH,
    label: "\u0416\u0443\u0440\u043D\u0430\u043B \u0456 \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u043D\u044F",
    description: "\u0425\u0442\u043E \u0449\u043E \u0437\u0440\u043E\u0431\u0438\u0432 \u0456 \u043A\u043E\u043B\u0438",
    icon: ICONS.journal,
    group: TARIFF_GROUP_ID,
    order: 4,
    requires: [],
    badge: "unreadTariffNotices"
  },
  {
    // The automatic check's own queue: listings it did not dare publish, with
    // the reasons it found. Approve or reject — see ModerationQueue.jsx.
    id: "moderationQueue",
    to: "/admin/moderation/queue",
    label: "\u0427\u0435\u0440\u0433\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u043A\u0438",
    description: "\u041E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u044F, \u044F\u043A\u0456 \u043D\u0435 \u043F\u0440\u043E\u0439\u0448\u043B\u0438 \u0430\u0432\u0442\u043E\u043F\u0435\u0440\u0435\u0432\u0456\u0440\u043A\u0443",
    icon: ICONS.shield,
    group: "moderation",
    order: 1,
    requires: ["boxes"],
    badge: "pendingReview"
  },
  {
    id: "productModeration",
    to: "/admin/moderation/products",
    label: "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u043A\u0430 \u0442\u043E\u0432\u0430\u0440\u0456\u0432",
    description: "\u0422\u043E\u0432\u0430\u0440\u0438 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0456\u0432",
    icon: ICONS.box,
    group: "moderation",
    order: 2,
    requires: ["boxes"],
    badge: "pendingProducts"
  },
  {
    id: "sellerModeration",
    to: "/admin/moderation/sellers",
    label: "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u043A\u0430 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0456\u0432",
    description: "\u0417\u0430\u044F\u0432\u043A\u0438 \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0456\u0432",
    icon: ICONS.users,
    group: "moderation",
    order: 3,
    requires: ["sellers"],
    badge: "pendingSellers"
  },
  {
    // «Банер головної» — the first screen of the shop, written by the owner:
    // the headline in two lines, the subtitle, the two buttons and the photo
    // (see HomeHeroPanel.jsx). It needs no collection list of its own — one row,
    // one screen — and it leads the catalog section because it is the shop
    // window above everything a visitor sees in it.
    id: "homeHero",
    to: HOME_HERO_PATH,
    label: "\u0411\u0430\u043D\u0435\u0440 \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0457",
    description: "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A, \u043A\u043D\u043E\u043F\u043A\u0438, \u0444\u043E\u0442\u043E \u043F\u0435\u0440\u0448\u043E\u0433\u043E \u0435\u043A\u0440\u0430\u043D\u0430",
    icon: ICONS.banners,
    group: "catalog",
    // The four front-page screens lead «Каталог і контент»: they are what a
    // buyer meets before the catalogue, and fractional orders keep them together
    // above the section's own resources (which start at 1).
    order: 0.1,
    requires: []
  },
  {
    // «Блоки головної» — the skeleton of the page: which sections exist, in what
    // order, switched on or off, and how many listings each one holds
    // (see HomeBlocksPanel.jsx). It replaces the generic list of the same rows:
    // that list can edit a row but cannot show the page in reading order or move
    // one band above another in a single press.
    id: "homeBlocks",
    to: HOME_BLOCKS_PATH,
    label: "\u0411\u043B\u043E\u043A\u0438 \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0457",
    description: "\u041F\u043E\u0440\u044F\u0434\u043E\u043A, \u0432\u0438\u0434\u0438\u043C\u0456\u0441\u0442\u044C, \u0440\u043E\u0437\u043C\u0456\u0440 \u0441\u043C\u0443\u0433",
    icon: ICONS.layout,
    group: "catalog",
    order: 0.2,
    requires: [],
    replaces: "homepageBlocks"
  },
  {
    // «Категорії головної» — the tiles under the banner and their chips: rename,
    // reorder, hide, re-aim at another slice of the catalogue
    // (see HomeCategoriesPanel.jsx). Also replaces its generic list.
    id: "homeCategories",
    to: HOME_CATEGORIES_PATH,
    label: "\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0457 \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0457",
    description: "\u041F\u043B\u0438\u0442\u043A\u0438, \u043F\u0456\u0434\u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0457, \u0430\u0434\u0440\u0435\u0441\u0438",
    icon: ICONS.category,
    group: "catalog",
    order: 0.3,
    requires: [],
    replaces: "homeCategories"
  },
  {
    // The ONE switch over everything visitors publish: every user listing off
    // the storefront at once, with only the owner's own catalogue left — and the
    // same button to bring them all back (see ListingVisibilityPanel.jsx). It
    // leads the catalog section, because it decides what shoppers see in it.
    // Needs no collection of its own: the state is derived from the listings
    // themselves, so it shows up wherever a catalog exists.
    id: "listingVisibility",
    to: "/admin/visibility",
    label: "\u0412\u0438\u0434\u0438\u043C\u0456\u0441\u0442\u044C \u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u044C",
    description: "\u041F\u0440\u0438\u0445\u043E\u0432\u0430\u0442\u0438 \u0432\u0441\u0435, \u0449\u043E \u0434\u043E\u0434\u0430\u043B\u0438 \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447\u0456",
    icon: ICONS.eye,
    group: "catalog",
    order: 0.4,
    requires: ["boxes"],
    // How many listings the switch has taken off the site right now — the
    // sidebar keeps showing the number until the switch is off again.
    badge: "hiddenListings"
  },
  {
    // «Просування» — the prices and the length of the two paid tiers (VIP and
    // ТОП), the bonus on a top-up, and the promotions running right now with a
    // «Зняти» button. One row in db.json `promotionSettings`, read by the home
    // page, the seller's dialog and the top-up form alike (see
    // PromotionSettingsPanel.jsx). It takes the place of the generic
    // `promotions` list in the sidebar — the same rows are listed on the screen,
    // with the action the generic list cannot offer.
    id: "promotionSettings",
    to: "/admin/promotions/settings",
    label: "\u0420\u0435\u043A\u043B\u0430\u043C\u0430",
    description: "\u0426\u0456\u043D\u0438 VIP \u0456 \u0422\u041E\u041F, \u0442\u0435\u0440\u043C\u0456\u043D\u0438, \u0431\u043E\u043D\u0443\u0441 \u043F\u043E\u043F\u043E\u0432\u043D\u0435\u043D\u043D\u044F",
    icon: ICONS.promote,
    group: "promotion",
    order: 1,
    requires: [],
    replaces: "promotions"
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
    id: "topupRequests",
    to: "/admin/payments/topup",
    label: "\u0417\u0430\u044F\u0432\u043A\u0438 \u043D\u0430 \u043F\u043E\u043F\u043E\u0432\u043D\u0435\u043D\u043D\u044F",
    description: "\u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0438 \u043F\u0435\u0440\u0435\u043A\u0430\u0437\u0438 \u043D\u0430 \u0431\u0430\u043B\u0430\u043D\u0441",
    icon: ICONS.card,
    group: "sales",
    order: 2,
    requires: [],
    badge: "pendingTopups"
  },
  {
    // The money that comes in for ORDERS and PROMOTIONS: a purchase the buyer's
    // balance could not cover, paid by a transfer to the shop's card. Confirming
    // here is the only way such a payment becomes real (see
    // PaymentRequestsPanel.jsx).
    id: "paymentRequests",
    to: "/admin/payments/card",
    label: "\u041E\u043F\u043B\u0430\u0442\u0438 \u043A\u0430\u0440\u0442\u043A\u043E\u044E",
    description: "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0439 \u0440\u0435\u043A\u043B\u0430\u043C\u0430 \u0437\u0430 \u043F\u0435\u0440\u0435\u043A\u0430\u0437\u043E\u043C",
    icon: ICONS.card,
    group: "sales",
    order: 3,
    requires: [],
    badge: "pendingCardPayments",
    // The collection is also declared in admin.config.json, which would put a
    // second, generic list of the same rows in the sidebar. This screen is the
    // better one (it confirms and rejects), so it takes the place.
    replaces: "paymentRequests"
  },
  {
    // The two doors of the site: the owner can close the sign-in form and/or the
    // registration form completely. Needs no collection — the switches live in
    // db.json `authSettings` and are enforced by the server.
    id: "authAccess",
    to: "/admin/access",
    label: "\u0414\u043E\u0441\u0442\u0443\u043F \u0456 \u0440\u0435\u0454\u0441\u0442\u0440\u0430\u0446\u0456\u044F",
    description: "\u0412\u0438\u043C\u043A\u043D\u0443\u0442\u0438 \u0432\u0445\u0456\u0434, \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0456\u0432 \u0456 \u0447\u0430\u0442",
    icon: ICONS.lock,
    group: "users",
    order: 5,
    requires: []
  },
  {
    // The owner's own list of people who may not use the site — by e-mail,
    // phone, IP or account. Enforced by the server at every door.
    id: "blocklist",
    to: "/admin/blocks",
    label: "\u0428\u0432\u0438\u0434\u043A\u0435 \u0431\u043B\u043E\u043A\u0443\u0432\u0430\u043D\u043D\u044F",
    description: "\u0417\u0430\u0431\u043B\u043E\u043A\u0443\u0432\u0430\u0442\u0438 \u0437\u0430 \u043F\u043E\u0448\u0442\u043E\u044E, \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u043E\u043C, \u043F\u0440\u0438\u0441\u0442\u0440\u043E\u0454\u043C",
    icon: ICONS.lock,
    group: "users",
    order: 6,
    requires: [],
    badge: "activeBlocks"
  },
  {
    id: "chatViewer",
    to: "/admin/chats",
    label: "\u0427\u0430\u0442\u0438 \u043F\u043E\u043A\u0443\u043F\u0446\u0456\u0432",
    description: "\u041B\u0438\u0441\u0442\u0443\u0432\u0430\u043D\u043D\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u0456\u0432 \u0456 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0456\u0432",
    icon: ICONS.chat,
    group: "communication",
    order: 1,
    requires: ["conversations"],
    badge: "unreadChats"
  },
  {
    // The overview of every protection that is switched on right now. Read-only:
    // it explains, it never changes a setting — the links lead to the screens
    // that do. Needs no collection, so it shows up in every project.
    id: "protection",
    to: "/admin/protection",
    label: "\u0417\u0430\u0445\u0438\u0441\u0442 \u0441\u0430\u0439\u0442\u0443",
    description: "\u0429\u043E \u0437\u0430\u0440\u0430\u0437 \u043E\u0445\u043E\u0440\u043E\u043D\u044F\u0454 \u043C\u0430\u0433\u0430\u0437\u0438\u043D",
    icon: ICONS.protection,
    group: "settings",
    order: 5,
    requires: [],
    tone: "protection"
  },
  {
    // Always present: the panel's own door, password and log. It needs no
    // collection, so it shows up in every project.
    id: "security",
    to: "/admin/security",
    label: "\u0411\u0435\u0437\u043F\u0435\u043A\u0430 \u043F\u0430\u043D\u0435\u043B\u0456",
    description: "\u041F\u0430\u0440\u043E\u043B\u044C, \u0441\u0435\u0441\u0456\u0457, \u0436\u0443\u0440\u043D\u0430\u043B \u0432\u0445\u043E\u0434\u0456\u0432",
    icon: ICONS.shield,
    group: "settings",
    order: 6,
    requires: []
  }
];
function sectionOf(resources, groups, name) {
  const spec = resources?.[name];
  if (!spec) return null;
  const groupId = spec.group || "other";
  const group = (groups || []).find((g) => g.id === groupId);
  return { id: groupId, label: group?.label || "\u0406\u043D\u0448\u0435" };
}
var STATUS_TONES = {
  new: "new",
  awaiting_payment: "new",
  pending: "new",
  draft: "new",
  confirmed: "progress",
  processing: "progress",
  shipped: "progress",
  paid: "progress",
  done: "done",
  completed: "done",
  delivered: "done",
  active: "done",
  cancelled: "danger",
  canceled: "danger",
  rejected: "danger",
  blocked: "danger"
};
var TONE_CLASSES = {
  neutral: "bg-text-muted/10 text-text-muted border-text-muted/20",
  new: "bg-primary/10 text-primary border-primary/25",
  progress: "bg-secondary/10 text-secondary border-secondary/25",
  done: "bg-buy/10 text-buy border-buy/25",
  danger: "bg-danger/10 text-danger border-danger/30",
  muted: "bg-text-muted/5 text-text-muted border-line"
};
var CHIP_TONES = {
  neutral: "neutral",
  new: "gold",
  progress: "info",
  done: "buy",
  danger: "danger",
  muted: "neutral"
};
function chipTone(tone) {
  return CHIP_TONES[tone] || "neutral";
}
var PUBLISH_NAMES = ["published", "enabled", "isPublished", "isActive", "active", "visible"];
function publishField(spec) {
  const fields = spec?.fields || [];
  for (const name of PUBLISH_NAMES) {
    const field = fields.find((f) => f.name === name && f.type === "boolean");
    if (field) return field;
  }
  return null;
}
function thumbField(spec) {
  const fields = spec?.fields || [];
  return fields.find((f) => f.type === "image") || fields.find((f) => f.type === "files") || null;
}
function recordThumb(record, spec) {
  const field = thumbField(spec);
  if (!field || !record) return "";
  const value = record[field.name];
  const first = Array.isArray(value) ? value[0] : value;
  if (!first) return "";
  if (typeof first === "string") return first;
  if (typeof first === "object") return first.url || first.src || "";
  return "";
}
function plural(count, one, few, many) {
  const n = Math.abs(Number(count) || 0);
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
function money(value) {
  return `${new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }).format(Number(value) || 0)} \u20B4`;
}
function dateTime(value) {
  if (!value) return "\u2014";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}
function dateOnly(value) {
  if (!value) return "\u2014";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function AdminIcon({ name, resource, group, paths, className = "h-4 w-4" }) {
  const shape = paths || (resource ? iconFor(resource, group) : ICONS[name] || ICONS.default);
  return createElement(
    "svg",
    {
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.7,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      className
    },
    shape.map((d, index) => createElement("path", { key: index, d }))
  );
}

// src/features/admin/AdsStatsPanel.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

// src/lib/cn.js
function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

// src/components/ui/StatusChip.jsx
import { jsx, jsxs } from "react/jsx-runtime";
var TONES = {
  neutral: "border-line bg-bg text-text-muted",
  gold: "border-primary/25 bg-primary/10 text-primary",
  buy: "border-buy/25 bg-buy/10 text-buy",
  danger: "border-danger/30 bg-danger/10 text-danger",
  warn: "border-warn/30 bg-warn/10 text-warn",
  info: "border-secondary/25 bg-secondary/10 text-secondary",
  dark: "border-white/15 bg-white/10 text-white"
};
var ALIASES = {
  muted: "neutral",
  primary: "gold",
  green: "buy",
  red: "danger",
  amber: "warn",
  secondary: "info",
  slate: "info",
  white: "dark"
};
var SIZES = {
  xs: "px-2 py-0.5 font-sans text-[9.5px] font-bold uppercase tracking-[0.08em]",
  sm: "px-2.5 py-1 font-sans text-[10.5px] font-bold uppercase tracking-[0.07em]",
  text: "px-2.5 py-1 font-sans text-[11px] font-semibold tracking-normal"
};
function resolveTone(tone) {
  const key = ALIASES[tone] || tone;
  return TONES[key] ? key : "neutral";
}
function StatusChip({
  as: Tag = "span",
  tone = "neutral",
  size = "xs",
  dot = false,
  plain = false,
  className = "",
  children,
  ...rest
}) {
  const key = resolveTone(tone);
  const recipe = plain ? SIZES.text : SIZES[size] || SIZES.xs;
  return /* @__PURE__ */ jsxs(
    Tag,
    {
      className: cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border align-middle",
        recipe,
        TONES[key],
        className
      ),
      ...rest,
      children: [
        dot ? /* @__PURE__ */ jsx("span", { "aria-hidden": "true", className: "h-1.5 w-1.5 shrink-0 rounded-full bg-current" }) : null,
        children
      ]
    }
  );
}

// src/components/ui/ScrollTable.jsx
import { jsx as jsx2 } from "react/jsx-runtime";
var MIN_WIDTH_CLASS = {
  none: "",
  sm: "min-w-[26rem]",
  md: "min-w-[36rem]",
  lg: "min-w-[48rem]",
  xl: "min-w-[60rem]"
};
var RADIUS_CLASS = {
  panel: "rounded-2xl",
  page: "rounded-xl"
};
function ScrollTable({
  label,
  minWidth = "md",
  pinFirst = true,
  radius = "panel",
  className = "",
  tableClassName = "",
  children
}) {
  return /* @__PURE__ */ jsx2(
    "div",
    {
      className: cn(
        "overflow-hidden border border-line bg-surface",
        RADIUS_CLASS[radius] || RADIUS_CLASS.panel,
        className
      ),
      children: /* @__PURE__ */ jsx2("div", { className: "table-scroll", role: "region", "aria-label": label, tabIndex: 0, children: /* @__PURE__ */ jsx2(
        "table",
        {
          className: cn(
            "w-full border-collapse text-left text-[12.5px] text-text",
            MIN_WIDTH_CLASS[minWidth] ?? MIN_WIDTH_CLASS.md,
            pinFirst && "table-pin",
            tableClassName
          ),
          children
        }
      ) })
    }
  );
}
function Th({ align = "left", className = "", children, ...rest }) {
  return /* @__PURE__ */ jsx2(
    "th",
    {
      scope: "col",
      className: cn(
        "whitespace-nowrap border-b border-line bg-bg px-3 py-2 font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-text-muted",
        align === "right" && "text-right",
        align === "center" && "text-center",
        className
      ),
      ...rest,
      children
    }
  );
}
function Td({ align = "left", numeric = false, className = "", children, ...rest }) {
  return /* @__PURE__ */ jsx2(
    "td",
    {
      className: cn(
        "border-b border-line/70 px-3 py-2.5 align-middle",
        align === "right" && "text-right",
        align === "center" && "text-center",
        numeric && "tabular-nums",
        className
      ),
      ...rest,
      children
    }
  );
}

// src/features/admin/bannerAdsNav.js
var BANNER_ADS_ROOT_PATH = "/admin/banner-ads";
var BANNER_ADS_ICON = ICONS.banners;
var BANNER_ADS_HUB = {
  eyebrow: "\u041F\u043B\u0430\u0442\u043D\u0456 \u0441\u043C\u0443\u0433\u0438 \u0441\u0430\u0439\u0442\u0443",
  label: "\u0411\u0430\u043D\u0435\u0440\u043D\u0430 \u0440\u0435\u043A\u043B\u0430\u043C\u0430",
  hint: "\u0411\u0430\u043D\u0435\u0440\u0438, \u043C\u0456\u0441\u0446\u044F, \u0446\u0456\u043D\u0438 \u0442\u0430 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430",
  icon: ICONS.banners
};
var BANNER_ADS_TABS = [
  {
    id: "banners",
    label: "\u0423\u0441\u0456 \u0431\u0430\u043D\u0435\u0440\u0438",
    hint: "\u0421\u043C\u0443\u0433\u0438 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439, \u0431\u0430\u043D\u0435\u0440 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F, \u0437\u0430\u044F\u0432\u043A\u0438 \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447\u0456\u0432",
    icon: ICONS.banners
  },
  {
    id: "slots",
    label: "\u041C\u0456\u0441\u0446\u044F \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F",
    hint: "\u0414\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0441\u0442\u043E\u0457\u0442\u044C \u0431\u0430\u043D\u0435\u0440, \u044F\u043A\u043E\u0433\u043E \u0440\u043E\u0437\u043C\u0456\u0440\u0443 \u0439 \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u0457",
    icon: ICONS.topBanner
  },
  {
    id: "pricing",
    label: "\u0426\u0456\u043D\u0438 \u0442\u0430 \u0437\u043D\u0438\u0436\u043A\u0438",
    hint: "\u041F\u0440\u0430\u0439\u0441 \u043F\u043E\u0441\u043B\u0443\u0433, \u0430\u043A\u0446\u0456\u0457, \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0439 \u043E\u043F\u043B\u0430\u0442\u0438",
    icon: ICONS.tariff
  },
  {
    id: "stats",
    label: "\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430",
    hint: "\u041F\u043E\u043A\u0430\u0437\u0438, \u0434\u043E\u0445\u0456\u0434 \u0456 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F",
    icon: ICONS.chart
  }
];
var BANNER_TAB_VIEWS = {
  banners: [
    {
      id: "home",
      label: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438",
      hint: "\u041F\u043B\u0430\u0442\u043D\u0456 \u0441\u043C\u0443\u0433\u0438 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439 \u0456 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456",
      icon: ICONS.card
    },
    {
      id: "listing",
      label: "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
      hint: "\u0411\u0430\u043D\u0435\u0440 \u043D\u0430\u0434 \xAB\u0406\u043D\u0448\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044F\xBB",
      icon: ICONS.topBanner
    },
    {
      id: "requests",
      label: "\u0417\u0430\u044F\u0432\u043A\u0438 \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447\u0456\u0432",
      hint: "\u041A\u0430\u043C\u043F\u0430\u043D\u0456\u0457, \u044F\u043A\u0456 \u043D\u0430\u0434\u0456\u0441\u043B\u0430\u043B\u0438 \u0437 \u043E\u0441\u043E\u0431\u0438\u0441\u0442\u043E\u0433\u043E \u043A\u0430\u0431\u0456\u043D\u0435\u0442\u0443",
      icon: ICONS.journal
    },
    {
      // The narrow strips in the page rails and above the footer — the `banners`
      // collection, which used to be a sidebar row of its own («Банери»). It is
      // a banner like any other, so it is edited here: the view mounts the
      // generic list of that collection unchanged, and its edit form is the same
      // form as before.
      id: "rails",
      label: "\u041F\u043E\u043B\u044F \u0439 \u043F\u0456\u0434\u0432\u0430\u043B",
      hint: "\u0412\u0443\u0437\u044C\u043A\u0456 \u0431\u0430\u043D\u0435\u0440\u0438 \u0437\u043B\u0456\u0432\u0430, \u0441\u043F\u0440\u0430\u0432\u0430 \u0439 \u043D\u0430\u0434 \u043F\u0456\u0434\u0432\u0430\u043B\u043E\u043C",
      icon: ICONS.topBanner
    }
  ],
  // The money side of one purchase, in the order an owner reads it: what a place
  // costs, what is discounted, who ordered, who paid.
  pricing: [
    { id: "prices", label: "\u0426\u0456\u043D\u0438", hint: "\u041F\u0440\u0430\u0439\u0441 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0445 \u043F\u043E\u0441\u043B\u0443\u0433", icon: ICONS.tariff },
    { id: "promotions", label: "\u0417\u043D\u0438\u0436\u043A\u0438", hint: "\u0410\u043A\u0446\u0456\u0457 \u043D\u0430 \u043F\u043E\u0441\u043B\u0443\u0433\u0438", icon: ICONS.gift },
    { id: "orders", label: "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", hint: "\u0427\u0435\u0440\u0433\u0430 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u0440\u0435\u043A\u043B\u0430\u043C\u0438", icon: ICONS.orders },
    { id: "payments", label: "\u041E\u043F\u043B\u0430\u0442\u0438", hint: "\u0413\u0440\u043E\u0448\u0456, \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457, \u0456\u0441\u0442\u043E\u0440\u0456\u044F", icon: ICONS.receipt }
  ]
};
var bannerTabById = (id) => BANNER_ADS_TABS.find((tab) => tab.id === String(id || "")) || null;
var bannerViewsOf = (tabId) => BANNER_TAB_VIEWS[String(tabId || "")] || [];
var bannerViewById = (tabId, viewId) => bannerViewsOf(tabId).find((view) => view.id === String(viewId || "")) || null;
function bannerAdsScreen(tabSegment = "", viewSegment = "") {
  const tab = bannerTabById(tabSegment);
  if (!tab) return null;
  const views = bannerViewsOf(tab.id);
  const wanted = String(viewSegment || "").trim();
  if (!wanted) return { tab, view: views[0] || null };
  const view = bannerViewById(tab.id, wanted);
  return view ? { tab, view } : null;
}
function bannerAdsPath(tabId, viewId = "") {
  const tab = bannerTabById(tabId) || BANNER_ADS_TABS[0];
  const views = bannerViewsOf(tab.id);
  const first = views[0]?.id || "";
  const view = views.some((one) => one.id === String(viewId || "")) ? String(viewId) : first;
  return view && view !== first ? `${BANNER_ADS_ROOT_PATH}/${tab.id}/${view}` : `${BANNER_ADS_ROOT_PATH}/${tab.id}`;
}
function bannerAdsScreenLabel(screen) {
  if (!screen?.tab) return "";
  return screen.view ? `${screen.tab.label} \xB7 ${screen.view.label}` : screen.tab.label;
}
var LEGACY_ADDRESSES = {
  stats: { tab: "stats", view: "" },
  overview: { tab: "stats", view: "" },
  vip: { tab: "stats", view: "" },
  top: { tab: "stats", view: "" },
  bumps: { tab: "stats", view: "" },
  highlight: { tab: "stats", view: "" },
  prices: { tab: "pricing", view: "prices" },
  pricing: { tab: "pricing", view: "prices" },
  promotions: { tab: "pricing", view: "promotions" },
  promotion: { tab: "pricing", view: "promotions" },
  orders: { tab: "pricing", view: "orders" },
  payments: { tab: "pricing", view: "payments" },
  banner: { tab: "banners", view: "listing" },
  "top-banner": { tab: "banners", view: "listing" },
  banners: { tab: "banners", view: "listing" },
  "home-banners": { tab: "banners", view: "home" },
  slots: { tab: "slots", view: "" },
  "ad-slots": { tab: "slots", view: "" },
  requests: { tab: "banners", view: "requests" }
};
function legacyBannerPath(segment = "") {
  const target = LEGACY_ADDRESSES[String(segment || "").trim()];
  if (!target) return bannerAdsPath(BANNER_ADS_TABS[0].id);
  return bannerAdsPath(target.tab, target.view);
}

// src/features/admin/adsNav.js
function adsPath(segment = "") {
  return legacyBannerPath(segment);
}
var ADS_LANDING_PATH = bannerAdsPath("stats");

// src/lib/listingTiers.js
var DAY_MS = 24 * 60 * 60 * 1e3;

// src/lib/promotions.js
var DAY_MS2 = 24 * 60 * 60 * 1e3;
function durationLabel(days) {
  const value = Math.max(0, Math.round(Number(days) || 0));
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return `${value} \u0434\u0435\u043D\u044C`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${value} \u0434\u043D\u0456`;
  return `${value} \u0434\u043D\u0456\u0432`;
}

// src/lib/adBanners.js
function safeHref(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith("/") || raw.startsWith("mailto:") || raw.startsWith("tel:")) {
    return raw;
  }
  return `https://${raw}`;
}
function timeOf(value) {
  if (value == null || value === "") return NaN;
  if (typeof value === "number") return value;
  const text = String(value).trim();
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(text) ? (/* @__PURE__ */ new Date(`${text}T00:00:00`)).getTime() : new Date(text).getTime();
  return Number.isFinite(parsed) ? parsed : NaN;
}
var DAY = 24 * 60 * 60 * 1e3;
function adBannerStatus(banner, now = Date.now()) {
  const record = banner || {};
  if (record.enabled === false) return "disabled";
  const start = timeOf(record.startsAt);
  const end = timeOf(record.endsAt);
  if (Number.isFinite(start) && now < start) return "scheduled";
  if (Number.isFinite(end)) {
    const lastMoment = String(record.endsAt).length === 10 ? end + DAY - 1 : end;
    if (now > lastMoment) return "expired";
  }
  return "active";
}

// src/features/admin/panels.js
function homeControlSummary({ blocks = [], banners = [] } = {}, now = Date.now()) {
  const list2 = (Array.isArray(blocks) ? blocks : []).filter(Boolean);
  const hidden = list2.filter((block) => block.visible === false);
  const paidBlocks = list2.filter(
    (block) => String(block?.settings?.slotKey || block?.slotKey || "")
  );
  const states = (Array.isArray(banners) ? banners : []).filter(Boolean).map((banner) => String(banner.state || adBannerStatus(banner, now) || ""));
  const count = (state) => states.filter((value) => value === state).length;
  const shown = Math.max(0, list2.length - hidden.length);
  return {
    blocksTotal: list2.length,
    blocksShown: shown,
    blocksHidden: hidden.length,
    hiddenLabels: hidden.map((block) => String(block.label || block.key || "")),
    adBlocks: paidBlocks.length,
    bannersTotal: states.length,
    live: count("active"),
    scheduled: count("scheduled"),
    expired: count("expired"),
    disabled: count("disabled"),
    label: list2.length ? `\u041D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439 ${shown} ${plural(shown, "\u0431\u043B\u043E\u043A", "\u0431\u043B\u043E\u043A\u0438", "\u0431\u043B\u043E\u043A\u0456\u0432")} \u0437 ${list2.length}` : "\u0411\u043B\u043E\u043A\u0438 \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0457 \u0449\u0435 \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u0456",
    hint: hidden.length ? `\u041F\u0440\u0438\u0445\u043E\u0432\u0430\u043D\u043E: ${hidden.map((block) => block.label || block.key).join(" \xB7 ")}` : "\u0423\u0441\u0456 \u0431\u043B\u043E\u043A\u0438 \u043F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C\u0441\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u044F\u043C",
    tone: hidden.length ? "new" : "done",
    bannersHint: states.length ? `\u041F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C\u0441\u044F \u0437\u0430\u0440\u0430\u0437: ${count("active")} \xB7 \u0437\u0430 \u0440\u043E\u0437\u043A\u043B\u0430\u0434\u043E\u043C: ${count("scheduled")} \xB7 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0456: ${count("expired")}` : "\u041F\u043B\u0430\u0442\u043D\u0438\u0445 \u0431\u0430\u043D\u0435\u0440\u0456\u0432 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u0441\u043C\u0443\u0433\u0438 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439 \u043F\u043E\u0440\u043E\u0436\u043D\u0456"
  };
}
function adStatsRangeLabel(period = {}) {
  if (!period || period.preset === "all") return "\u0417\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441";
  const from = String(period.fromLabel || "");
  const to = String(period.toLabel || "");
  if (from && to) return from === to ? from : `${from} \u2013 ${to}`;
  if (from) return `\u0437 ${from}`;
  if (to) return `\u0434\u043E ${to}`;
  return "\u0417\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441";
}
function adStatsHeadline(payload) {
  const empty = {
    range: "\u0417\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441",
    text: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0445 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0446\u0438\u0444\u0440\u0438 \u0437\u2019\u044F\u0432\u043B\u044F\u0442\u044C\u0441\u044F \u043F\u0456\u0441\u043B\u044F \u043F\u0435\u0440\u0448\u043E\u0433\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F.",
    tone: "plain",
    liveText: ""
  };
  if (!payload || typeof payload !== "object") return empty;
  const summary = payload.summary || {};
  const live = payload.live || {};
  const range = adStatsRangeLabel(payload.period);
  const paid = Number(summary.paidOrders) || 0;
  const orders = Number(summary.orders) || 0;
  const revenue = summary.revenueLabel || money(summary.revenue);
  const active = Number(summary.activePlacements) || 0;
  const finished = Number(summary.finishedPlacements) || 0;
  const liveText = Number(live.activePlacements) || Number(live.scheduledPlacements) || Number(live.pausedPlacements) ? `\u0417\u0430\u0440\u0430\u0437 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456: ${Number(live.activePlacements) || 0} \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \xB7 ${Number(live.scheduledPlacements) || 0} \u0437\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u043E \xB7 ${Number(live.pausedPlacements) || 0} \u043D\u0430 \u043F\u0430\u0443\u0437\u0456` : "";
  if (!payload.hasOrders) return empty;
  if (payload.empty || orders === 0) {
    const allPaid = Number(live.paidOrders) || 0;
    return {
      range,
      text: `\u0417\u0430 \u0446\u0435\u0439 \u043F\u0435\u0440\u0456\u043E\u0434 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0445 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u043D\u0435\u043C\u0430\u0454. \u0417\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441: ${live.revenueLabel || money(live.revenue)} \u0456 ${allPaid} ${plural(allPaid, "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0435 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0445 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C")}.`,
      tone: "plain",
      liveText
    };
  }
  return {
    range,
    text: `${range}: ${revenue} \xB7 ${paid} ${plural(paid, "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0435 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0445 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C")} \xB7 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F ${active} \xB7 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E ${finished}.`,
    tone: paid > 0 ? "done" : "plain",
    liveText
  };
}

// src/services/api.js
var token = null;
function getToken() {
  return token;
}
var headers = (body) => ({
  ...body ? { "Content-Type": "application/json" } : {},
  ...token ? { Authorization: `Bearer ${token}` } : {}
});
async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, options);
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`${options.method || "GET"} /api${path} failed (${response.status}) ${detail}`);
  }
  return response.status === 204 ? null : response.json();
}
var list = (collection) => request(`/${collection}`, { headers: headers(false) });
var patch = (collection, id, changes) => request(`/${collection}/${id}`, { method: "PATCH", headers: headers(true), body: JSON.stringify(changes) });
var remove = (collection, id) => request(`/${collection}/${id}`, { method: "DELETE", headers: headers(false) });
var apiRequest = request;
var authHeader = () => headers(false);

// src/services/adStatsApi.js
function getAdStats(filters = {}) {
  const search = new URLSearchParams();
  const period = filters.period ? String(filters.period).trim() : "";
  if (period) search.set("period", period);
  for (const key of ["from", "to"]) {
    const value = filters[key] ? String(filters[key]).trim() : "";
    if (value) search.set(key, value);
  }
  const tail = search.toString();
  return apiRequest(`/admin/ads-stats${tail ? `?${tail}` : ""}`, { headers: authHeader() });
}

// src/features/admin/AdsStatsPanel.jsx
import { Fragment, jsx as jsx3, jsxs as jsxs2 } from "react/jsx-runtime";
var CARD = "rounded-2xl border border-line bg-surface";
var CONTROL = "rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] font-semibold text-text outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15";
var LABEL = "block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted";
var CHIP = "shrink-0 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors";
var CHIP_ON = "border-primary bg-gradient-to-r from-primary to-brass-deep text-white shadow-sm shadow-primary/25";
var CHIP_OFF = "border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary";
var FILTER_ICON = ["M4 6h16", "M7 12h10", "M10 18h4"];
var REFRESH_ICON = ["M21 12a9 9 0 1 1-3-6.7", "M21 3v6h-6"];
var PERIODS = [
  { id: "today", label: "\u0421\u044C\u043E\u0433\u043E\u0434\u043D\u0456" },
  { id: "7d", label: "7 \u0434\u043D\u0456\u0432" },
  { id: "30d", label: "30 \u0434\u043D\u0456\u0432" },
  { id: "month", label: "\u0426\u0435\u0439 \u043C\u0456\u0441\u044F\u0446\u044C" },
  { id: "year", label: "\u0426\u0435\u0439 \u0440\u0456\u043A" },
  { id: "all", label: "\u0417\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441" },
  { id: "custom", label: "\u0421\u0432\u0456\u0439 \u043F\u0435\u0440\u0456\u043E\u0434" }
];
var DEFAULT_FILTERS = { period: "30d", from: "", to: "" };
var SERVICE_ICONS = {
  vip: ICONS.star,
  top: ICONS.promote,
  bump: ICONS.bump,
  highlight: ICONS.sparkle,
  site_banner: ICONS.banners,
  product_banner: ICONS.topBanner
};
var emptyRow = { orders: 0, paidOrders: 0, pendingOrders: 0, revenue: 0, revenueLabel: "0 \u20B4", discountTotal: 0, discountTotalLabel: "0 \u20B4", promoUsageCount: 0, activePlacements: 0, finishedPlacements: 0, packagePlacements: 0 };
function Tile({ label, value, hint, tone = "plain", icon }) {
  const ink = tone === "gold" ? "text-primary" : tone === "money" ? "text-buy" : tone === "warn" ? "text-warn" : "text-text";
  return /* @__PURE__ */ jsxs2("div", { className: "min-w-0 bg-surface px-3 py-2.5", children: [
    /* @__PURE__ */ jsxs2("p", { className: "flex items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: [
      icon ? /* @__PURE__ */ jsx3(AdminIcon, { paths: icon, className: "h-3 w-3 shrink-0 text-primary/70" }) : null,
      /* @__PURE__ */ jsx3("span", { className: "min-w-0 truncate", children: label })
    ] }),
    /* @__PURE__ */ jsx3(
      "p",
      {
        className: `mt-0.5 truncate font-serif text-lg font-extrabold leading-tight tracking-tight tabular-nums ${ink}`,
        children: value
      }
    ),
    hint ? /* @__PURE__ */ jsx3("p", { className: "mt-0.5 truncate text-[10.5px] leading-snug text-text-muted", children: hint }) : null
  ] });
}
function ServiceCard({ row }) {
  return /* @__PURE__ */ jsxs2("li", { className: "min-w-0 px-3 py-2.5", children: [
    /* @__PURE__ */ jsxs2("div", { className: "flex items-start justify-between gap-2", children: [
      /* @__PURE__ */ jsxs2("span", { className: "flex min-w-0 items-center gap-1.5", children: [
        /* @__PURE__ */ jsx3(
          AdminIcon,
          {
            paths: SERVICE_ICONS[row.key],
            className: "h-3.5 w-3.5 shrink-0 text-primary/70"
          }
        ),
        /* @__PURE__ */ jsx3("span", { className: "min-w-0 truncate text-[12.5px] font-bold text-text", children: row.label })
      ] }),
      /* @__PURE__ */ jsx3("span", { className: "shrink-0 whitespace-nowrap font-serif text-[13px] font-extrabold tabular-nums text-text", children: row.revenueLabel })
    ] }),
    /* @__PURE__ */ jsxs2("p", { className: "mt-1 text-[11px] leading-snug text-text-muted", children: [
      row.orders === 0 ? "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u0449\u0435 \u043D\u0435 \u0431\u0443\u043B\u043E" : `${row.orders} ${plural(row.orders, "\u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C")} \xB7 ${row.paidOrders} ${plural(row.paidOrders, "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0435", "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0456", "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0445")} \xB7 ${row.discountTotal > 0 ? `\u0437\u043D\u0438\u0436\u043A\u0430 ${row.discountTotalLabel}` : "\u0431\u0435\u0437 \u0437\u043D\u0438\u0436\u043A\u0438"}`,
      row.promoUsageCount > 0 ? ` \xB7 \u0430\u043A\u0446\u0456\u0439 ${row.promoUsageCount}` : ""
    ] }),
    row.orders === 0 ? null : /* @__PURE__ */ jsxs2("p", { className: "mt-0.5 text-[11px] leading-snug text-text-muted", children: [
      "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F: ",
      row.activePlacements,
      " \xB7 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E: ",
      row.finishedPlacements,
      row.pendingOrders > 0 ? ` \xB7 \u0447\u0435\u043A\u0430\u044E\u0442\u044C \u043E\u043F\u043B\u0430\u0442\u0438: ${row.pendingOrders}` : ""
    ] })
  ] });
}
function AdsStatsPanel({ initialData = null }) {
  const [data, setData] = useState(initialData);
  const [filters, setFilters] = useState(() => {
    const preset = initialData?.period?.preset;
    if (!preset) return DEFAULT_FILTERS;
    return {
      period: preset,
      from: initialData.period.from || "",
      to: initialData.period.to || ""
    };
  });
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState("");
  const firstLoad = useRef(Boolean(initialData));
  const load = useCallback((params) => {
    setLoading(true);
    return getAdStats(params).then((answer) => {
      setData(answer);
      setError("");
      return answer;
    }).catch((err) => {
      setError(
        err?.message?.includes("(401)") ? "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0437\u043D\u043E\u0432\u0443, \u0449\u043E\u0431 \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u0438 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0443." : "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043E\u0442\u0440\u0438\u043C\u0430\u0442\u0438 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0443 \u0440\u0435\u043A\u043B\u0430\u043C\u0438. \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0437\u2019\u0454\u0434\u043D\u0430\u043D\u043D\u044F \u0439 \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437."
      );
      return null;
    }).finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return void 0;
    }
    const timer = setTimeout(() => load(filters), 260);
    return () => clearTimeout(timer);
  }, [filters, load]);
  const pick = (period2) => {
    if (period2 === "custom") {
      const current = data?.period || {};
      setFilters({
        period: "custom",
        from: current.from || "",
        to: current.to || ""
      });
      return;
    }
    setFilters({ ...DEFAULT_FILTERS, period: period2 });
  };
  const patchRange = (patch2) => setFilters((prev) => ({ ...prev, ...patch2 }));
  const payload = data || {};
  const summary = payload.summary || emptyRow;
  const live = payload.live || emptyRow;
  const period = payload.period || {};
  const perService = useMemo(
    () => Array.isArray(payload.perService) ? payload.perService : [],
    [payload.perService]
  );
  const promotions = useMemo(
    () => Array.isArray(payload.promotions) ? payload.promotions : [],
    [payload.promotions]
  );
  const impressions = payload.impressions || { tracked: false, note: "" };
  const channels = payload.channels || {};
  const channelBanners = channels.banners || { site: 0, paid: 0, strip: 0, live: 0 };
  const channelListings = channels.listings || { published: 0, ordinary: 0, vip: 0, top: 0 };
  const headline = adStatsHeadline(data);
  const periodOptions = Array.isArray(payload.periods) && payload.periods.length ? payload.periods : PERIODS;
  const activePreset = filters.period;
  const hasOrders = payload.hasOrders !== false;
  const isEmptyPeriod = Boolean(payload.empty);
  return /* @__PURE__ */ jsxs2("div", { className: "min-w-0 space-y-3", children: [
    /* @__PURE__ */ jsxs2("section", { className: CARD, children: [
      /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-start justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4", children: [
        /* @__PURE__ */ jsxs2("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx3("h2", { className: "font-serif text-base font-bold leading-tight text-text", children: "\u041F\u0435\u0440\u0456\u043E\u0434" }),
          /* @__PURE__ */ jsxs2("p", { className: "mt-0.5 text-[11.5px] leading-snug text-text-muted", children: [
            adStatsRangeLabel(period),
            " \xB7 \u0434\u043D\u0456 \u0437\u0430 \u043A\u0438\u0457\u0432\u0441\u044C\u043A\u0438\u043C \u0447\u0430\u0441\u043E\u043C",
            period.timezone ? ` (${period.timezone})` : ""
          ] })
        ] }),
        /* @__PURE__ */ jsxs2(
          "button",
          {
            type: "button",
            onClick: () => load(filters),
            disabled: loading,
            className: "inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60",
            children: [
              /* @__PURE__ */ jsx3(AdminIcon, { paths: REFRESH_ICON, className: "h-3.5 w-3.5" }),
              loading ? "\u041E\u043D\u043E\u0432\u043B\u044E\u044E\u2026" : "\u041E\u043D\u043E\u0432\u0438\u0442\u0438"
            ]
          }
        )
      ] }),
      /* @__PURE__ */ jsx3("div", { className: "flex flex-wrap items-center gap-1.5 px-3 py-2.5 sm:px-4", children: periodOptions.map((option) => {
        const on = activePreset === option.id;
        return /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            onClick: () => pick(option.id),
            "aria-pressed": on,
            className: `${CHIP} ${on ? CHIP_ON : CHIP_OFF}`,
            children: option.label
          },
          option.id
        );
      }) }),
      activePreset === "custom" ? /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-end gap-2 border-t border-line px-3 py-2.5 sm:px-4", children: [
        /* @__PURE__ */ jsxs2("label", { className: "min-w-0 flex-1 sm:max-w-[10rem]", children: [
          /* @__PURE__ */ jsx3("span", { className: LABEL, children: "\u0412\u0456\u0434" }),
          /* @__PURE__ */ jsx3(
            "input",
            {
              type: "date",
              value: filters.from,
              onChange: (event) => patchRange({ from: event.target.value }),
              className: `mt-1 w-full ${CONTROL}`,
              "aria-label": "\u041F\u043E\u0447\u0430\u0442\u043E\u043A \u043F\u0435\u0440\u0456\u043E\u0434\u0443"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs2("label", { className: "min-w-0 flex-1 sm:max-w-[10rem]", children: [
          /* @__PURE__ */ jsx3("span", { className: LABEL, children: "\u0414\u043E" }),
          /* @__PURE__ */ jsx3(
            "input",
            {
              type: "date",
              value: filters.to,
              onChange: (event) => patchRange({ to: event.target.value }),
              className: `mt-1 w-full ${CONTROL}`,
              "aria-label": "\u041A\u0456\u043D\u0435\u0446\u044C \u043F\u0435\u0440\u0456\u043E\u0434\u0443"
            }
          )
        ] }),
        /* @__PURE__ */ jsx3("p", { className: "min-w-0 pb-1 text-[11px] leading-snug text-text-muted", children: "\u041F\u043E\u0440\u043E\u0436\u043D\u0454 \u043F\u043E\u043B\u0435 \u043E\u0437\u043D\u0430\u0447\u0430\u0454 \xAB\u0431\u0435\u0437 \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u043D\u044F\xBB \u2014 \u0432\u0456\u0434 \u0446\u0456\u0454\u0457 \u0434\u0430\u0442\u0438 \u0430\u0431\u043E \u0434\u043E \u043D\u0435\u0457." })
      ] }) : null
    ] }),
    error ? /* @__PURE__ */ jsxs2("p", { className: "rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-[12.5px] text-danger", children: [
      error,
      " ",
      /* @__PURE__ */ jsx3(
        "button",
        {
          type: "button",
          onClick: () => load(filters),
          className: "font-bold underline decoration-danger/40 underline-offset-2",
          children: "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437"
        }
      )
    ] }) : null,
    loading && !data ? /* @__PURE__ */ jsx3("div", { className: "space-y-2", children: [0, 1, 2].map((index) => /* @__PURE__ */ jsx3("div", { className: "h-16 animate-pulse rounded-2xl border border-line bg-surface" }, index)) }) : !hasOrders ? (
      // ── Реклами ще ніхто не купував: нулі тут були б схожі на «продажів
      //    немає», тому екран каже прямо, що замовлень іще не було.
      /* @__PURE__ */ jsxs2("section", { className: `${CARD} px-4 py-9 text-center`, children: [
        /* @__PURE__ */ jsx3("span", { className: "mx-auto grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary", children: /* @__PURE__ */ jsx3(AdminIcon, { paths: ICONS.chart, className: "h-5 w-5" }) }),
        /* @__PURE__ */ jsx3("p", { className: "mt-3 font-serif text-base font-bold text-text", children: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0445 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u0449\u0435 \u043D\u0435\u043C\u0430\u0454" }),
        /* @__PURE__ */ jsx3("p", { className: "mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-text-muted", children: "\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430 \u0437\u02BC\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u0430 \u043F\u0456\u0441\u043B\u044F \u043F\u0435\u0440\u0448\u043E\u0433\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u043E\u0457 \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \u2014 VIP, \u0422\u041E\u041F, \u043F\u0456\u0434\u043D\u044F\u0442\u0442\u044F, \u0432\u0438\u0434\u0456\u043B\u0435\u043D\u043D\u044F, \u0431\u0430\u043D\u0435\u0440 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0447\u0438 \u0442\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440. \u0426\u0438\u0444\u0440\u0438 \u043D\u0435 \u0432\u0438\u0433\u0430\u0434\u0443\u044E\u0442\u044C\u0441\u044F: \u043F\u043E\u043A\u0438 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u043D\u0435\u043C\u0430\u0454, \u0442\u0443\u0442 \u043D\u0435\u043C\u0430\u0454 \u0439 \u043F\u043E\u043A\u0430\u0437\u043D\u0438\u043A\u0456\u0432." }),
        /* @__PURE__ */ jsxs2(
          Link,
          {
            to: adsPath("prices"),
            className: "mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
            children: [
              /* @__PURE__ */ jsx3(AdminIcon, { paths: ICONS.tariff, className: "h-3.5 w-3.5" }),
              "\u0426\u0456\u043D\u0438 \u0442\u0430 \u0442\u0430\u0440\u0438\u0444\u0438"
            ]
          }
        )
      ] })
    ) : isEmptyPeriod ? (
      // ── Період порожній. Нулі над порожньою таблицею читались би як
      //    «нічого не заробили», тому тут — числа ЗА ВЕСЬ ЧАС і чесна назва:
      //    замовлення нікуди не зникли, вони просто поза обраним проміжком.
      /* @__PURE__ */ jsxs2("section", { className: CARD, children: [
        /* @__PURE__ */ jsxs2("div", { className: "border-b border-line px-3 py-2.5 sm:px-4", children: [
          /* @__PURE__ */ jsx3("h2", { className: "font-serif text-base font-bold leading-tight text-text", children: "\u0417\u0430 \u043E\u0431\u0440\u0430\u043D\u0438\u0439 \u043F\u0435\u0440\u0456\u043E\u0434 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u043D\u0435\u043C\u0430\u0454" }),
          /* @__PURE__ */ jsx3("p", { className: "mt-0.5 text-[11.5px] leading-snug text-text-muted", children: headline.text })
        ] }),
        /* @__PURE__ */ jsxs2("div", { className: "grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-5", children: [
          /* @__PURE__ */ jsx3(
            Tile,
            {
              label: "\u0414\u043E\u0445\u0456\u0434 \u0437\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441",
              value: live.revenueLabel,
              hint: `${live.paidOrders || 0} ${plural(live.paidOrders || 0, "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0435 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0445 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C")}`,
              tone: "gold",
              icon: ICONS.chart
            }
          ),
          /* @__PURE__ */ jsx3(
            Tile,
            {
              label: "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F",
              value: String(live.paidOrders || 0),
              hint: `\u0437 ${live.orders || 0} \u0437\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441`,
              tone: "money",
              icon: ICONS.receipt
            }
          ),
          /* @__PURE__ */ jsx3(
            Tile,
            {
              label: "\u0410\u043A\u0442\u0438\u0432\u043D\u0456 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F",
              value: String(live.activePlacements || 0),
              hint: "\u041F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456",
              icon: ICONS.banners
            }
          ),
          /* @__PURE__ */ jsx3(
            Tile,
            {
              label: "\u041E\u0447\u0456\u043A\u0443\u044E\u0442\u044C \u043E\u043F\u043B\u0430\u0442\u0438",
              value: String(live.pendingOrders || 0),
              hint: live.pendingOrders ? "\u0413\u0440\u043E\u0448\u0435\u0439 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454" : "\u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0447\u0435\u043A\u0430\u0454",
              tone: live.pendingOrders ? "warn" : "plain",
              icon: ICONS.orders
            }
          ),
          /* @__PURE__ */ jsx3(
            Tile,
            {
              label: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0456 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F",
              value: String(live.finishedPlacements || 0),
              hint: "\u0421\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432",
              icon: ICONS.bump
            }
          )
        ] }),
        /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 sm:px-4", children: [
          /* @__PURE__ */ jsx3("p", { className: "min-w-0 text-[11px] leading-snug text-text-muted", children: "\u0426\u0438\u0444\u0440\u0438 \u0432\u0438\u0449\u0435 \u2014 \u0437\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441. \u0414\u043B\u044F \u043E\u0431\u0440\u0430\u043D\u043E\u0433\u043E \u043F\u0440\u043E\u043C\u0456\u0436\u043A\u0443 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u043D\u0435\u043C\u0430\u0454." }),
          /* @__PURE__ */ jsxs2(
            "button",
            {
              type: "button",
              onClick: () => pick("all"),
              className: "inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11.5px] font-bold text-white transition-all hover:brightness-110 active:scale-[.98]",
              children: [
                /* @__PURE__ */ jsx3(AdminIcon, { paths: FILTER_ICON, className: "h-3.5 w-3.5" }),
                "\u0417\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441"
              ]
            }
          )
        ] })
      ] })
    ) : /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsxs2("section", { className: CARD, children: [
        /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-start justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4", children: [
          /* @__PURE__ */ jsxs2("div", { className: "min-w-0", children: [
            /* @__PURE__ */ jsx3("h2", { className: "font-serif text-base font-bold leading-tight text-text", children: "\u041F\u0456\u0434\u0441\u0443\u043C\u043E\u043A \u0437\u0430 \u043F\u0435\u0440\u0456\u043E\u0434" }),
            /* @__PURE__ */ jsx3("p", { className: "mt-0.5 text-[11.5px] leading-snug text-text-muted", children: headline.text })
          ] }),
          /* @__PURE__ */ jsx3(StatusChip, { tone: "gold", children: "\u0414\u0430\u043D\u0456 \u0437 \u0431\u0430\u0437\u0438" })
        ] }),
        /* @__PURE__ */ jsxs2("div", { className: "grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-5", children: [
          /* @__PURE__ */ jsx3(
            Tile,
            {
              label: "\u0414\u043E\u0445\u0456\u0434 \u0432\u0456\u0434 \u0440\u0435\u043A\u043B\u0430\u043C\u0438",
              value: summary.revenueLabel,
              hint: summary.paidOrders ? `${summary.paidOrders} ${plural(summary.paidOrders, "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0435 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0445 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C")}` : "\u041E\u043F\u043B\u0430\u0442 \u043D\u0435 \u0431\u0443\u043B\u043E",
              tone: "gold",
              icon: ICONS.chart
            }
          ),
          /* @__PURE__ */ jsx3(
            Tile,
            {
              label: "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F",
              value: String(summary.paidOrders || 0),
              hint: `\u0437 ${summary.orders || 0} \u0437\u0430 \u043F\u0435\u0440\u0456\u043E\u0434`,
              tone: "money",
              icon: ICONS.receipt
            }
          ),
          /* @__PURE__ */ jsx3(
            Tile,
            {
              label: "\u0410\u043A\u0442\u0438\u0432\u043D\u0456 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F",
              value: String(summary.activePlacements || 0),
              hint: summary.scheduledPlacements ? `+ ${summary.scheduledPlacements} \u0437\u0430 \u0440\u043E\u0437\u043A\u043B\u0430\u0434\u043E\u043C` : "\u041F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456",
              icon: ICONS.banners
            }
          ),
          /* @__PURE__ */ jsx3(
            Tile,
            {
              label: "\u041E\u0447\u0456\u043A\u0443\u044E\u0442\u044C \u043E\u043F\u043B\u0430\u0442\u0438",
              value: String(summary.pendingOrders || 0),
              hint: summary.pendingOrders ? "\u0413\u0440\u043E\u0448\u0435\u0439 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454" : "\u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0447\u0435\u043A\u0430\u0454",
              tone: summary.pendingOrders ? "warn" : "plain",
              icon: ICONS.orders
            }
          ),
          /* @__PURE__ */ jsx3(
            Tile,
            {
              label: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0456 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F",
              value: String(summary.finishedPlacements || 0),
              hint: "\u0421\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432",
              icon: ICONS.bump
            }
          )
        ] }),
        /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-3 py-2 text-[11px] text-text-muted sm:px-4", children: [
          /* @__PURE__ */ jsxs2("span", { children: [
            "\u0417\u043D\u0438\u0436\u043A\u0438 \u043D\u0430\u0434\u0430\u043D\u043E:",
            " ",
            /* @__PURE__ */ jsx3("strong", { className: "font-bold tabular-nums text-text", children: summary.discountTotalLabel }),
            summary.discountOffered > summary.discountTotal ? /* @__PURE__ */ jsxs2("span", { className: "text-text-muted", children: [
              " ",
              "(\u0443 \u043D\u0435\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0445 \u0449\u0435 ",
              summary.discountOfferedLabel,
              ")"
            ] }) : null
          ] }),
          /* @__PURE__ */ jsxs2("span", { children: [
            "\u0410\u043A\u0446\u0456\u0439 \u0432\u0438\u043A\u043E\u0440\u0438\u0441\u0442\u0430\u043D\u043E:",
            " ",
            /* @__PURE__ */ jsx3("strong", { className: "font-bold tabular-nums text-text", children: summary.promoUsageCount || 0 })
          ] }),
          summary.packagePlacements ? /* @__PURE__ */ jsxs2("span", { children: [
            "\u041C\u0456\u0441\u0446\u044C \u0456\u0437 \u043F\u0430\u043A\u0435\u0442\u0456\u0432:",
            " ",
            /* @__PURE__ */ jsx3("strong", { className: "font-bold tabular-nums text-text", children: summary.packagePlacements })
          ] }) : null,
          headline.liveText ? /* @__PURE__ */ jsx3("span", { className: "basis-full", children: headline.liveText }) : null,
          /* @__PURE__ */ jsxs2(
            Link,
            {
              to: adsPath("orders"),
              className: "ml-auto inline-flex items-center gap-1 font-bold text-primary transition-colors hover:underline",
              children: [
                "\u0423\u0441\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F",
                /* @__PURE__ */ jsx3(AdminIcon, { paths: ["M9 18l6-6-6-6"], className: "h-3 w-3" })
              ]
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsxs2("section", { className: CARD, children: [
        /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4", children: [
          /* @__PURE__ */ jsxs2("div", { className: "min-w-0", children: [
            /* @__PURE__ */ jsx3("h2", { className: "font-serif text-base font-bold leading-tight text-text", children: "\u0417\u0430 \u043F\u043E\u0441\u043B\u0443\u0433\u0430\u043C\u0438" }),
            /* @__PURE__ */ jsx3("p", { className: "mt-0.5 text-[11.5px] leading-snug text-text-muted", children: "\u041A\u043E\u0436\u043D\u0430 \u043F\u043E\u0441\u043B\u0443\u0433\u0430 \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u043E\u043A\u0440\u0435\u043C\u043E: \u0437\u043D\u0438\u0436\u043A\u0430 \u043D\u0430 VIP \u043D\u0435 \u043F\u043E\u0442\u0440\u0430\u043F\u043B\u044F\u0454 \u0432 \u0422\u041E\u041F." })
          ] }),
          /* @__PURE__ */ jsxs2(StatusChip, { tone: "neutral", size: "xs", className: "shrink-0", children: [
            perService.length,
            " \u043F\u043E\u0441\u043B\u0443\u0433"
          ] })
        ] }),
        /* @__PURE__ */ jsx3("div", { className: "hidden lg:block", children: /* @__PURE__ */ jsxs2(ScrollTable, { label: "\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430 \u0437\u0430 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u043C\u0438 \u043F\u043E\u0441\u043B\u0443\u0433\u0430\u043C\u0438", minWidth: "xl", children: [
          /* @__PURE__ */ jsx3("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
            /* @__PURE__ */ jsx3(Th, { children: "\u041F\u043E\u0441\u043B\u0443\u0433\u0430" }),
            /* @__PURE__ */ jsx3(Th, { align: "right", children: "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C" }),
            /* @__PURE__ */ jsx3(Th, { align: "right", children: "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E" }),
            /* @__PURE__ */ jsx3(Th, { align: "right", children: "\u0414\u043E\u0445\u0456\u0434" }),
            /* @__PURE__ */ jsx3(Th, { align: "right", children: "\u0417\u043D\u0438\u0436\u043A\u0430" }),
            /* @__PURE__ */ jsx3(Th, { align: "right", children: "\u0410\u043A\u0446\u0456\u0439" }),
            /* @__PURE__ */ jsx3(Th, { align: "right", children: "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F" }),
            /* @__PURE__ */ jsx3(Th, { align: "right", children: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E" })
          ] }) }),
          /* @__PURE__ */ jsxs2("tbody", { children: [
            perService.map((row) => /* @__PURE__ */ jsxs2("tr", { className: "transition-colors hover:bg-bg/60", children: [
              /* @__PURE__ */ jsx3(Td, { children: /* @__PURE__ */ jsxs2("span", { className: "flex items-center gap-1.5", children: [
                /* @__PURE__ */ jsx3(
                  AdminIcon,
                  {
                    paths: SERVICE_ICONS[row.key],
                    className: "h-3.5 w-3.5 shrink-0 text-primary/70"
                  }
                ),
                /* @__PURE__ */ jsx3("span", { className: "whitespace-nowrap text-[12px] font-semibold text-text", children: row.short || row.label })
              ] }) }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, children: row.orders }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "font-semibold", children: row.paidOrders }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "whitespace-nowrap font-bold", children: row.revenueLabel }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "whitespace-nowrap text-text-muted", children: row.discountTotal > 0 ? row.discountTotalLabel : "\u2014" }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "text-text-muted", children: row.promoUsageCount || "\u2014" }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "font-semibold text-buy", children: row.activePlacements || 0 }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "text-text-muted", children: row.finishedPlacements || 0 })
            ] }, row.key)),
            /* @__PURE__ */ jsxs2("tr", { className: "bg-bg/60", children: [
              /* @__PURE__ */ jsx3(Td, { className: "text-[11px] font-extrabold uppercase tracking-[0.08em] text-text-muted", children: "\u0420\u0430\u0437\u043E\u043C" }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "font-bold", children: summary.orders || 0 }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "font-bold text-buy", children: summary.paidOrders || 0 }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "whitespace-nowrap font-extrabold", children: summary.revenueLabel }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "whitespace-nowrap font-bold", children: summary.discountTotalLabel }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "font-bold", children: summary.promoUsageCount || 0 }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "font-bold text-buy", children: summary.activePlacements || 0 }),
              /* @__PURE__ */ jsx3(Td, { align: "right", numeric: true, className: "font-bold", children: summary.finishedPlacements || 0 })
            ] })
          ] })
        ] }) }),
        /* @__PURE__ */ jsxs2("ul", { className: "divide-y divide-line lg:hidden", children: [
          perService.map((row) => /* @__PURE__ */ jsx3(ServiceCard, { row }, row.key)),
          /* @__PURE__ */ jsxs2("li", { className: "flex items-center justify-between gap-2 bg-bg/60 px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-text-muted", children: [
            /* @__PURE__ */ jsx3("span", { children: "\u0420\u0430\u0437\u043E\u043C" }),
            /* @__PURE__ */ jsx3("span", { className: "whitespace-nowrap font-serif text-[12.5px] tabular-nums text-text", children: summary.revenueLabel })
          ] })
        ] }),
        payload.integrity && payload.integrity.balanced === false ? /* @__PURE__ */ jsx3("p", { className: "border-t border-line px-3 py-2 text-[11px] leading-relaxed text-warn sm:px-4", children: "\u0427\u0430\u0441\u0442\u0438\u043D\u0430 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u043D\u0435 \u043D\u0430\u043B\u0435\u0436\u0438\u0442\u044C \u0436\u043E\u0434\u043D\u0456\u0439 \u0456\u0437 \u0448\u0435\u0441\u0442\u0438 \u043F\u043E\u0441\u043B\u0443\u0433 \u2014 \u0441\u0430\u043C\u0435 \u0442\u043E\u043C\u0443 \u0441\u0443\u043C\u0430 \u0440\u044F\u0434\u043A\u0456\u0432 \u043C\u0435\u043D\u0448\u0430 \u0437\u0430 \u043F\u0456\u0434\u0441\u0443\u043C\u043E\u043A. \u0426\u0435 \u0432\u0438\u0434\u043D\u043E \u0442\u0443\u0442, \u0430 \u043D\u0435 \u043F\u0440\u0438\u0445\u043E\u0432\u0430\u043D\u043E." }) : null
      ] }),
      /* @__PURE__ */ jsxs2("section", { className: CARD, children: [
        /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4", children: [
          /* @__PURE__ */ jsxs2("div", { className: "min-w-0", children: [
            /* @__PURE__ */ jsx3("h2", { className: "font-serif text-base font-bold leading-tight text-text", children: "\u0410\u043A\u0446\u0456\u0457 \u0442\u0430 \u0437\u043D\u0438\u0436\u043A\u0438" }),
            /* @__PURE__ */ jsx3("p", { className: "mt-0.5 text-[11.5px] leading-snug text-text-muted", children: "\u0417\u043D\u0438\u0436\u043A\u0430 \u0439 \u043D\u0430\u0437\u0432\u0430 \u043A\u0430\u043C\u043F\u0430\u043D\u0456\u0457 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456 \u0432 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u0456 \u2014 \u0446\u0435 \u0442\u0435, \u0449\u043E \u0441\u043F\u0440\u0430\u0432\u0434\u0456 \u0432\u0456\u0434\u0434\u0430\u043B\u0438." })
          ] }),
          /* @__PURE__ */ jsxs2(
            Link,
            {
              to: adsPath("promotions"),
              className: "inline-flex shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
              children: [
                /* @__PURE__ */ jsx3(AdminIcon, { paths: ICONS.gift, className: "h-3.5 w-3.5" }),
                "\u041A\u0435\u0440\u0443\u0432\u0430\u0442\u0438 \u0430\u043A\u0446\u0456\u044F\u043C\u0438"
              ]
            }
          )
        ] }),
        promotions.length ? /* @__PURE__ */ jsx3("ul", { className: "divide-y divide-line", children: promotions.map((row) => /* @__PURE__ */ jsxs2(
          "li",
          {
            className: "flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2 sm:px-4",
            children: [
              /* @__PURE__ */ jsx3("span", { className: "min-w-0 flex-1 truncate text-[12px] font-semibold text-text", children: row.title }),
              /* @__PURE__ */ jsxs2("span", { className: "whitespace-nowrap text-[11px] text-text-muted", children: [
                row.uses,
                " ",
                plural(row.uses, "\u043F\u0440\u043E\u0434\u0430\u0436", "\u043F\u0440\u043E\u0434\u0430\u0436\u0456", "\u043F\u0440\u043E\u0434\u0430\u0436\u0456\u0432")
              ] }),
              /* @__PURE__ */ jsxs2("span", { className: "whitespace-nowrap text-[11px] font-bold tabular-nums text-primary", children: [
                "\u2212",
                row.discountTotalLabel
              ] }),
              /* @__PURE__ */ jsx3("span", { className: "whitespace-nowrap font-serif text-[12px] font-extrabold tabular-nums text-text", children: row.revenueLabel }),
              /* @__PURE__ */ jsx3("span", { className: "whitespace-nowrap text-[10.5px] text-text-muted", children: row.lastUsedAtLabel || "\u2014" })
            ]
          },
          row.title
        )) }) : /* @__PURE__ */ jsx3("p", { className: "px-3 py-3 text-[11.5px] leading-relaxed text-text-muted sm:px-4", children: "\u0417\u0430 \u0446\u0435\u0439 \u043F\u0435\u0440\u0456\u043E\u0434 \u0437\u043D\u0438\u0436\u043E\u043A \u043D\u0435 \u0437\u0430\u0441\u0442\u043E\u0441\u043E\u0432\u0443\u0432\u0430\u043B\u0438 \u2014 \u0443\u0441\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0456 \u0437\u0430 \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0438\u043C \u043F\u0440\u0430\u0439\u0441\u043E\u043C." })
      ] })
    ] }),
    /* @__PURE__ */ jsxs2("section", { className: CARD, children: [
      /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-start justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4", children: [
        /* @__PURE__ */ jsxs2("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx3("h2", { className: "font-serif text-base font-bold leading-tight text-text", children: "\u0429\u043E \u0440\u0435\u043A\u043B\u0430\u043C\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456" }),
          /* @__PURE__ */ jsx3("p", { className: "mt-0.5 text-[11.5px] leading-snug text-text-muted", children: "\u0421\u0442\u0430\u043D\u043E\u043C \u043D\u0430 \u0437\u0430\u0440\u0430\u0437, \u043D\u0435\u0437\u0430\u043B\u0435\u0436\u043D\u043E \u0432\u0456\u0434 \u043E\u0431\u0440\u0430\u043D\u043E\u0433\u043E \u043F\u0435\u0440\u0456\u043E\u0434\u0443: \u043A\u043E\u0436\u0435\u043D \u043A\u0430\u043D\u0430\u043B \u043E\u043A\u0440\u0435\u043C\u043E, \u0431\u0435\u0437 \u043F\u043E\u0434\u0432\u0456\u0439\u043D\u043E\u0433\u043E \u0440\u0430\u0445\u0443\u043D\u043A\u0443 \u2014 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0437 \u0447\u0438\u043D\u043D\u0438\u043C VIP \u0430\u0431\u043E \u0422\u041E\u041F \u043D\u0435 \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0449\u0435 \u0439 \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0438\u043C." })
        ] }),
        /* @__PURE__ */ jsx3(StatusChip, { tone: "neutral", children: "\u0417\u0430\u0440\u0430\u0437" })
      ] }),
      /* @__PURE__ */ jsxs2("div", { className: "grid grid-cols-2 gap-px bg-line sm:grid-cols-4", children: [
        /* @__PURE__ */ jsx3(
          Tile,
          {
            label: "\u0411\u0430\u043D\u0435\u0440\u0438",
            value: String(channelBanners.live || 0),
            hint: channelBanners.live ? `\u0441\u0430\u0439\u0442 ${channelBanners.site} \xB7 \u0442\u043E\u0432-\u0431\u0430\u043D\u0435\u0440 ${channelBanners.strip}` : "\u041D\u0435\u043C\u0430\u0454 \u0447\u0438\u043D\u043D\u0438\u0445 \u0431\u0430\u043D\u0435\u0440\u0456\u0432",
            icon: ICONS.banners
          }
        ),
        /* @__PURE__ */ jsx3(
          Tile,
          {
            label: "\u0417\u0432\u0438\u0447\u0430\u0439\u043D\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
            value: String(channelListings.ordinary || 0),
            hint: `\u0437 ${channelListings.published || 0} \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u0438\u0445`,
            icon: ICONS.box
          }
        ),
        /* @__PURE__ */ jsx3(
          Tile,
          {
            label: "VIP",
            value: String(channelListings.vip || 0),
            hint: "\u0420\u044F\u0434\u043E\u043A \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439",
            tone: "gold",
            icon: ICONS.star
          }
        ),
        /* @__PURE__ */ jsx3(
          Tile,
          {
            label: "\u0422\u041E\u041F",
            value: String(channelListings.top || 0),
            hint: "\u041F\u0435\u0440\u0448\u0456 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456",
            tone: "gold",
            icon: ICONS.promote
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ jsxs2("section", { className: CARD, children: [
      /* @__PURE__ */ jsxs2("div", { className: "flex items-start gap-2 px-3 py-2.5 sm:px-4", children: [
        /* @__PURE__ */ jsx3("span", { className: "grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary", children: /* @__PURE__ */ jsx3(AdminIcon, { paths: ICONS.chart, className: "h-4 w-4" }) }),
        /* @__PURE__ */ jsxs2("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx3("h2", { className: "font-serif text-base font-bold leading-tight text-text", children: "\u041F\u043E\u043A\u0430\u0437\u0438 \u0439 \u043F\u0435\u0440\u0435\u0445\u043E\u0434\u0438 \u0431\u0430\u043D\u0435\u0440\u0456\u0432" }),
          /* @__PURE__ */ jsx3("p", { className: "mt-0.5 text-[11.5px] leading-relaxed text-text-muted", children: impressions.tracked ? "\u0420\u0430\u0445\u0443\u044E\u0442\u044C\u0441\u044F \u0437 \u0440\u0435\u0430\u043B\u044C\u043D\u0438\u0445 \u043F\u043E\u0434\u0456\u0439 \u0441\u0430\u0439\u0442\u0443 \u2014 \u043F\u043E \u043E\u0434\u043D\u043E\u043C\u0443 \u0440\u044F\u0434\u043A\u0443 \u043D\u0430 \u043A\u043E\u0436\u0435\u043D \u043F\u043E\u043A\u0430\u0437 \u0456 \u043F\u0435\u0440\u0435\u0445\u0456\u0434." : impressions.note || "\u041E\u0431\u043B\u0456\u043A\u0443 \u043F\u043E\u043A\u0430\u0437\u0456\u0432 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435\u043C\u0430\u0454, \u0442\u043E\u043C\u0443 \u0442\u0443\u0442 \u043D\u0435\u043C\u0430\u0454 \u0436\u043E\u0434\u043D\u043E\u0457 \u0432\u0438\u0433\u0430\u0434\u0430\u043D\u043E\u0457 \u0446\u0438\u0444\u0440\u0438." })
        ] })
      ] }),
      impressions.tracked ? /* @__PURE__ */ jsxs2("div", { className: "grid grid-cols-3 gap-px border-t border-line bg-line", children: [
        /* @__PURE__ */ jsx3(Tile, { label: "\u041F\u043E\u043A\u0430\u0437\u0456\u0432", value: String(impressions.impressions || 0) }),
        /* @__PURE__ */ jsx3(Tile, { label: "\u041F\u0435\u0440\u0435\u0445\u043E\u0434\u0456\u0432", value: String(impressions.clicks || 0), tone: "money" }),
        /* @__PURE__ */ jsx3(Tile, { label: "CTR", value: impressions.ctrLabel || "\u2014" })
      ] }) : /* @__PURE__ */ jsx3("p", { className: "border-t border-line px-3 py-2 text-[11px] leading-relaxed text-text-muted sm:px-4", children: "\u0414\u043E\u0445\u0456\u0434, \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0439 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u0432\u0438\u0449\u0435 \u2014 \u0441\u043F\u0440\u0430\u0432\u0436\u043D\u0456: \u0432\u043E\u043D\u0438 \u0437 \u0442\u0438\u0445 \u0441\u0430\u043C\u0438\u0445 \u0440\u044F\u0434\u043A\u0456\u0432, \u0449\u043E \u0439 \u0443 \u0447\u0435\u0440\u0433\u0430\u0445 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u0456 \u043E\u043F\u043B\u0430\u0442. \u041E\u0431\u0456\u0446\u044F\u0442\u0438 \u043F\u043E\u043A\u0430\u0437\u0438, \u044F\u043A\u0438\u0445 \u043D\u0456\u0445\u0442\u043E \u043D\u0435 \u043C\u0456\u0440\u044F\u0432, \u0441\u0430\u0439\u0442 \u043D\u0435 \u0431\u0443\u0434\u0435." })
    ] }),
    /* @__PURE__ */ jsxs2("p", { className: "rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-text-muted", children: [
      "\u0415\u043A\u0440\u0430\u043D \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043C\u0456\u043D\u044E\u0454: \u0446\u0435 \u0434\u0437\u0435\u0440\u043A\u0430\u043B\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u0456 \u043E\u043F\u043B\u0430\u0442. \u0420\u0456\u0448\u0435\u043D\u043D\u044F \u0443\u0445\u0432\u0430\u043B\u044E\u044E\u0442\u044C\u0441\u044F \u0442\u0430\u043C, \u0434\u0435 \u0436\u0438\u0432\u0435 \u043F\u043E\u043A\u0443\u043F\u043A\u0430 \u2014 \u0443",
      " ",
      /* @__PURE__ */ jsx3(Link, { to: adsPath("orders"), className: "font-semibold text-primary hover:underline", children: "\u0447\u0435\u0440\u0437\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C" }),
      " ",
      "\u0456 \u0432",
      " ",
      /* @__PURE__ */ jsx3(Link, { to: adsPath("payments"), className: "font-semibold text-primary hover:underline", children: "\u0447\u0435\u0440\u0437\u0456 \u043E\u043F\u043B\u0430\u0442" }),
      "."
    ] })
  ] });
}

// src/features/admin/bannerBannersTab.jsx
import { useCallback as useCallback5, useEffect as useEffect8, useMemo as useMemo5, useState as useState9 } from "react";
import { NavLink as NavLink2 } from "react-router-dom";

// src/features/admin/HomeBannersPanel.jsx
import { useCallback as useCallback2, useEffect as useEffect2, useMemo as useMemo2, useRef as useRef2, useState as useState3 } from "react";
import { Link as Link2 } from "react-router-dom";

// src/services/homepageApi.js
var HOME_FEED_PATH = "/home";
function serverMessage(error, fallback = "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.") {
  const raw = String(error?.message || "");
  const start = raw.indexOf("{");
  if (start !== -1) {
    try {
      const body = JSON.parse(raw.slice(start));
      if (body?.error) return String(body.error);
    } catch {
    }
  }
  return fallback;
}
async function read(path) {
  try {
    const data = await apiRequest(path, { headers: authHeader() });
    return data ?? null;
  } catch {
    return null;
  }
}
async function write(path, method, body) {
  if (!getToken()) throw new Error("\u041F\u043E\u0442\u0440\u0456\u0431\u0435\u043D \u0432\u0445\u0456\u0434 \u0430\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u0430.");
  try {
    return await apiRequest(path, {
      method,
      headers: { ...authHeader(), ...body == null ? {} : { "Content-Type": "application/json" } },
      body: body == null ? void 0 : JSON.stringify(body)
    });
  } catch (error) {
    throw new Error(serverMessage(error));
  }
}
async function fetchAdminHomeBanners() {
  const data = await read(`${HOME_FEED_PATH}/admin/banners`);
  return data || { banners: [], slots: [], live: {} };
}
async function createHomeBanner(payload) {
  return write(`${HOME_FEED_PATH}/admin/banners`, "POST", payload);
}
async function updateHomeBanner(id, changes) {
  return write(`${HOME_FEED_PATH}/admin/banners/${encodeURIComponent(id)}`, "PATCH", changes);
}
async function removeHomeBanner(id) {
  return write(`${HOME_FEED_PATH}/admin/banners/${encodeURIComponent(id)}`, "DELETE");
}

// src/features/admin/fields.jsx
import { useState as useState2 } from "react";

// src/lib/photoLimit.js
var MAX_PHOTOS = 8;

// src/features/admin/fields.jsx
import { jsx as jsx4, jsxs as jsxs3 } from "react/jsx-runtime";
function formatDateTime(value) {
  if (!value) return "\u2014";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}
function humanize(field) {
  if (field.label) return field.label;
  const spaced = field.name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
function labelPart(value) {
  if (value == null || value === "") return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric" });
    }
  }
  return String(value);
}
function labelOf(record, labelKey) {
  if (!record) return "";
  if (Array.isArray(labelKey)) {
    const parts = labelKey.map((key) => labelPart(record[key])).filter(Boolean);
    if (parts.length) return parts.join(" \xB7 ");
  }
  if (labelKey && !Array.isArray(labelKey) && record[labelKey] != null) {
    return String(record[labelKey]);
  }
  for (const key of ["name", "title", "label", "email"]) {
    if (record[key] != null) return String(record[key]);
  }
  return String(record.id ?? "");
}
function formatValue(value, field, options) {
  if (value == null || value === "") return "\u2014";
  switch (field.type) {
    case "money":
      return new Intl.NumberFormat(void 0, {
        style: "currency",
        currency: field.currency || "USD"
      }).format(Number(value) || 0);
    case "boolean":
      return value ? "\u0422\u0430\u043A" : "\u041D\u0456";
    case "date":
      return new Date(value).toLocaleDateString("uk-UA");
    case "select": {
      if (Array.isArray(field.options)) {
        const match2 = field.options.find((o) => String(o.value ?? o.id) === String(value));
        return match2 ? String(match2.label ?? match2.value ?? value) : String(value);
      }
      const match = (options || []).find((o) => String(o.id) === String(value));
      return match ? labelOf(match, field.labelKey) : String(value);
    }
    case "textarea":
      return String(value).length > 80 ? `${String(value).slice(0, 80)}\u2026` : String(value);
    case "files": {
      const arr = Array.isArray(value) ? value : [];
      return `${arr.length} \u0444\u0430\u0439\u043B(\u0456\u0432)`;
    }
    case "list": {
      const arr = (Array.isArray(value) ? value : []).filter((item) => String(item).trim());
      if (!arr.length) return "\u2014";
      return arr.length === 1 ? String(arr[0]) : `${arr[0]} (+${arr.length - 1})`;
    }
    case "rows": {
      const arr = Array.isArray(value) ? value : [];
      if (!arr.length) return "\u2014";
      return `${arr.length} ${arr.length === 1 ? "\u0440\u044F\u0434\u043E\u043A" : "\u0440\u044F\u0434\u043A\u0456\u0432"}`;
    }
    case "rating": {
      const stars = Math.max(0, Math.min(5, Number(value) || 0));
      const filled = Math.round(stars);
      return `${"\u2605".repeat(filled)}${"\u2606".repeat(5 - filled)} ${stars.toFixed(1)}`;
    }
    case "readonly":
      return formatDateTime(value);
    case "note":
      return "";
    default:
      return String(value);
  }
}
var inputClass = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15";
async function uploadFile(file) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/upload", {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}` },
    body: form
  });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  return res.json();
}
function ImageField({ field, value, onChange }) {
  const [uploading, setUploading] = useState2(false);
  const [error, setError] = useState2("");
  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const result = await uploadFile(file);
      onChange(result.url);
    } catch (err) {
      setError(String(err.message || err));
    }
    setUploading(false);
    e.target.value = "";
  };
  return /* @__PURE__ */ jsxs3("div", { className: "space-y-3", children: [
    /* @__PURE__ */ jsxs3("div", { className: "flex flex-wrap items-center gap-3", children: [
      /* @__PURE__ */ jsxs3("label", { className: "inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition hover:brightness-110", children: [
        uploading ? "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F\u2026" : value ? "\u0417\u0430\u043C\u0456\u043D\u0438\u0442\u0438 \u0444\u043E\u0442\u043E" : "+ \u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u0444\u043E\u0442\u043E",
        /* @__PURE__ */ jsx4(
          "input",
          {
            type: "file",
            accept: field.accept || "image/*",
            onChange: handleUpload,
            disabled: uploading,
            className: "hidden"
          }
        )
      ] }),
      value ? /* @__PURE__ */ jsx4(
        "button",
        {
          type: "button",
          onClick: () => onChange(""),
          className: "text-sm text-danger transition hover:underline",
          children: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0444\u043E\u0442\u043E"
        }
      ) : null
    ] }),
    error && /* @__PURE__ */ jsx4("p", { className: "text-sm text-danger", children: error }),
    /* @__PURE__ */ jsx4(
      "input",
      {
        id: field.name,
        className: inputClass,
        value: value ?? "",
        onChange: (e) => onChange(e.target.value),
        placeholder: "\u0430\u0431\u043E \u0432\u0441\u0442\u0430\u0432\u0442\u0435 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u043D\u0430 \u0444\u043E\u0442\u043E: https://\u2026"
      }
    ),
    value ? /* @__PURE__ */ jsx4(
      "img",
      {
        src: value,
        alt: "",
        className: "h-28 w-28 rounded-lg border border-text-muted/20 object-cover"
      }
    ) : null
  ] });
}
function ListField({ field, value, onChange }) {
  const items = Array.isArray(value) ? value : [];
  const update = (index, text) => onChange(items.map((item, i) => i === index ? text : item));
  const add = () => onChange([...items, ""]);
  const removeAt = (index) => onChange(items.filter((_, i) => i !== index));
  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  return /* @__PURE__ */ jsxs3("div", { className: "space-y-2", children: [
    items.length === 0 ? /* @__PURE__ */ jsx4("p", { className: "rounded-lg border border-dashed border-text-muted/30 bg-bg/60 px-3 py-3 text-sm text-text-muted", children: "\u041F\u043E\u043A\u0438 \u0449\u043E \u043F\u043E\u0440\u043E\u0436\u043D\u044C\u043E. \u041D\u0430\u0442\u0438\u0441\u043D\u0456\u0442\u044C \xAB\u0414\u043E\u0434\u0430\u0442\u0438 \u0440\u044F\u0434\u043E\u043A\xBB \u2014 \u043D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434, \xAB\u0412\u0430\u0433\u0430: ~4 \u043A\u0433\xBB." }) : null,
    items.map((item, index) => /* @__PURE__ */ jsxs3("div", { className: "flex items-center gap-2", children: [
      /* @__PURE__ */ jsx4("span", { className: "w-5 shrink-0 text-right text-xs font-semibold text-text-muted/70", children: index + 1 }),
      /* @__PURE__ */ jsx4(
        "input",
        {
          className: inputClass,
          value: item ?? "",
          onChange: (e) => update(index, e.target.value),
          placeholder: field.placeholder || "\u041D\u0430\u0437\u0432\u0430: \u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F",
          "aria-label": `${humanize(field)} \u2014 \u0440\u044F\u0434\u043E\u043A ${index + 1}`
        }
      ),
      /* @__PURE__ */ jsxs3("div", { className: "flex shrink-0 items-center gap-1", children: [
        /* @__PURE__ */ jsx4(
          "button",
          {
            type: "button",
            onClick: () => move(index, -1),
            disabled: index === 0,
            "aria-label": "\u041F\u0456\u0434\u043D\u044F\u0442\u0438 \u0432\u0438\u0449\u0435",
            className: "grid h-8 w-8 place-items-center rounded-lg border border-line text-text-muted transition hover:border-primary/40 hover:text-primary disabled:opacity-30",
            children: "\u2191"
          }
        ),
        /* @__PURE__ */ jsx4(
          "button",
          {
            type: "button",
            onClick: () => move(index, 1),
            disabled: index === items.length - 1,
            "aria-label": "\u041E\u043F\u0443\u0441\u0442\u0438\u0442\u0438 \u043D\u0438\u0436\u0447\u0435",
            className: "grid h-8 w-8 place-items-center rounded-lg border border-line text-text-muted transition hover:border-primary/40 hover:text-primary disabled:opacity-30",
            children: "\u2193"
          }
        ),
        /* @__PURE__ */ jsx4(
          "button",
          {
            type: "button",
            onClick: () => removeAt(index),
            "aria-label": "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0440\u044F\u0434\u043E\u043A",
            className: "grid h-8 w-8 place-items-center rounded-lg border border-danger/30 bg-danger/10 text-danger transition hover:bg-danger/15",
            children: "\u2715"
          }
        )
      ] })
    ] }, index)),
    /* @__PURE__ */ jsx4(
      "button",
      {
        type: "button",
        onClick: add,
        className: "inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-text transition hover:border-primary/40 hover:text-primary",
        children: "+ \u0414\u043E\u0434\u0430\u0442\u0438 \u0440\u044F\u0434\u043E\u043A"
      }
    )
  ] });
}
function RowsField({ field, value, onChange }) {
  const items = Array.isArray(value) ? value : [];
  const subFields = field.fields || [];
  const titleKey = field.titleKey || "name";
  const update = (index, name, next) => onChange(items.map((item, i) => i === index ? { ...item, [name]: next } : item));
  const add = () => onChange([...items, field.create ? field.create(items.length) : {}]);
  const removeAt = (index) => onChange(items.filter((_, i) => i !== index));
  const move = (index, delta) => {
    const to = index + delta;
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    [next[index], next[to]] = [next[to], next[index]];
    onChange(next);
  };
  return /* @__PURE__ */ jsxs3("div", { className: "space-y-3", children: [
    items.length === 0 ? /* @__PURE__ */ jsx4("p", { className: "rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-text-muted", children: field.emptyLabel || "\u0420\u044F\u0434\u043A\u0456\u0432 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0434\u043E\u0434\u0430\u0439\u0442\u0435 \u043F\u0435\u0440\u0448\u0438\u0439." }) : null,
    items.map((item, index) => /* @__PURE__ */ jsxs3("div", { className: "rounded-xl border border-line bg-bg/40", children: [
      /* @__PURE__ */ jsxs3("header", { className: "flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5", children: [
        /* @__PURE__ */ jsx4("span", { className: "grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-bold text-primary", children: index + 1 }),
        /* @__PURE__ */ jsx4("span", { className: "min-w-0 flex-1 truncate text-sm font-semibold text-text", children: item[titleKey] || field.rowFallback || "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0438" }),
        item.enabled === false ? /* @__PURE__ */ jsx4("span", { className: "rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold text-text-muted", children: "\u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E" }) : null,
        /* @__PURE__ */ jsxs3("div", { className: "flex items-center gap-1", children: [
          /* @__PURE__ */ jsx4(
            "button",
            {
              type: "button",
              onClick: () => move(index, -1),
              disabled: index === 0,
              "aria-label": "\u041F\u0456\u0434\u043D\u044F\u0442\u0438 \u0432\u0438\u0449\u0435",
              className: "grid h-8 w-8 place-items-center rounded-lg border border-line text-text-muted transition hover:border-primary/40 hover:text-primary disabled:opacity-30",
              children: "\u2191"
            }
          ),
          /* @__PURE__ */ jsx4(
            "button",
            {
              type: "button",
              onClick: () => move(index, 1),
              disabled: index === items.length - 1,
              "aria-label": "\u041E\u043F\u0443\u0441\u0442\u0438\u0442\u0438 \u043D\u0438\u0436\u0447\u0435",
              className: "grid h-8 w-8 place-items-center rounded-lg border border-line text-text-muted transition hover:border-primary/40 hover:text-primary disabled:opacity-30",
              children: "\u2193"
            }
          ),
          /* @__PURE__ */ jsx4(
            "button",
            {
              type: "button",
              onClick: () => removeAt(index),
              "aria-label": "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0440\u044F\u0434\u043E\u043A",
              className: "grid h-8 w-8 place-items-center rounded-lg border border-danger/30 bg-danger/10 text-danger transition hover:bg-danger/15",
              children: "\u2715"
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsx4("div", { className: "grid gap-4 px-4 py-4 sm:grid-cols-2", children: subFields.map((sub) => /* @__PURE__ */ jsx4(
        "div",
        {
          className: sub.type === "textarea" ? "sm:col-span-2" : "",
          children: /* @__PURE__ */ jsx4(
            FieldRow,
            {
              field: { ...sub, name: `${field.name}-${index}-${sub.name}` },
              value: item[sub.name],
              onChange: (next) => update(index, sub.name, next)
            }
          )
        },
        sub.name
      )) })
    ] }, item.id || index)),
    /* @__PURE__ */ jsx4(
      "button",
      {
        type: "button",
        onClick: add,
        className: "inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-text transition hover:border-primary/40 hover:text-primary",
        children: field.addLabel || "+ \u0414\u043E\u0434\u0430\u0442\u0438 \u0440\u044F\u0434\u043E\u043A"
      }
    )
  ] });
}
function FieldInput({ field, value, options, onChange }) {
  const common = { id: field.name, className: inputClass };
  if (field.type === "textarea") {
    return /* @__PURE__ */ jsx4("textarea", { ...common, rows: 4, value: value ?? "", onChange: (e) => onChange(e.target.value) });
  }
  if (field.type === "boolean") {
    return /* @__PURE__ */ jsxs3("label", { htmlFor: field.name, className: "inline-flex cursor-pointer select-none items-center gap-3", children: [
      /* @__PURE__ */ jsx4(
        "span",
        {
          className: `relative h-6 w-11 shrink-0 rounded-full transition-colors ${value ? "bg-primary" : "bg-text-muted/30"}`,
          children: /* @__PURE__ */ jsx4(
            "span",
            {
              className: `absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${value ? "translate-x-5" : "translate-x-0"}`
            }
          )
        }
      ),
      /* @__PURE__ */ jsx4(
        "input",
        {
          id: field.name,
          type: "checkbox",
          checked: Boolean(value),
          onChange: (e) => onChange(e.target.checked),
          className: "sr-only"
        }
      ),
      /* @__PURE__ */ jsx4("span", { className: "text-sm text-text-muted", children: value ? field.onLabel || "\u0422\u0430\u043A" : field.offLabel || "\u041D\u0456" })
    ] });
  }
  if (field.type === "select") {
    if (Array.isArray(field.options)) {
      return /* @__PURE__ */ jsxs3("select", { ...common, value: value ?? "", onChange: (e) => onChange(e.target.value), children: [
        !field.required && /* @__PURE__ */ jsx4("option", { value: "", children: "\u2014" }),
        field.options.map((o) => {
          const optionValue = o.value ?? o.id;
          return /* @__PURE__ */ jsx4("option", { value: optionValue, children: o.label ?? optionValue }, optionValue);
        })
      ] });
    }
    return /* @__PURE__ */ jsxs3("select", { ...common, value: value ?? "", onChange: (e) => onChange(e.target.value), children: [
      /* @__PURE__ */ jsx4("option", { value: "", children: "\u2014" }),
      (options || []).map((o) => /* @__PURE__ */ jsx4("option", { value: o.id, children: labelOf(o, field.labelKey) }, o.id))
    ] });
  }
  if (field.type === "rating") {
    const current = Math.max(0, Math.min(5, Number(value) || 0));
    return /* @__PURE__ */ jsxs3("div", { className: "flex items-center gap-1", children: [
      [1, 2, 3, 4, 5].map((star) => /* @__PURE__ */ jsx4(
        "button",
        {
          type: "button",
          onClick: () => onChange(current === star ? 0 : star),
          "aria-label": `${star} \u0437 5`,
          "aria-pressed": star <= current,
          className: `text-2xl leading-none transition ${star <= current ? "text-accent" : "text-text-muted/40 hover:text-accent/60"}`,
          children: "\u2605"
        },
        star
      )),
      /* @__PURE__ */ jsx4("span", { className: "ml-2 text-sm text-text-muted", children: current ? `${current} / 5` : "\u0431\u0435\u0437 \u043E\u0446\u0456\u043D\u043A\u0438" })
    ] });
  }
  if (field.type === "readonly") {
    return /* @__PURE__ */ jsx4("div", { className: "rounded-lg border border-text-muted/15 bg-bg/60 px-3 py-2 text-text-muted", children: formatValue(value, { type: "readonly" }) });
  }
  if (field.type === "note") {
    return /* @__PURE__ */ jsx4("p", { className: "rounded-lg border border-accent/25 bg-accent/5 px-3 py-2 text-sm leading-relaxed text-text-muted", children: field.text || "" });
  }
  if (field.type === "image") {
    return /* @__PURE__ */ jsx4(ImageField, { field, value, onChange });
  }
  if (field.type === "list") {
    return /* @__PURE__ */ jsx4(ListField, { field, value, onChange });
  }
  if (field.type === "rows") {
    return /* @__PURE__ */ jsx4(RowsField, { field, value, onChange });
  }
  if (field.type === "files") {
    const items = Array.isArray(value) ? value : [];
    const [uploading, setUploading] = useState2(false);
    const [uploadError, setUploadError] = useState2("");
    const limit = Number(field.max) || MAX_PHOTOS;
    const full = items.length >= limit;
    const handleUpload = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (full) {
        setUploadError(`\u041C\u043E\u0436\u043D\u0430 \u0434\u043E\u0434\u0430\u0442\u0438 \u043D\u0435 \u0431\u0456\u043B\u044C\u0448\u0435 ${limit} \u0444\u0430\u0439\u043B\u0456\u0432`);
        e.target.value = "";
        return;
      }
      setUploading(true);
      setUploadError("");
      try {
        const result = await uploadFile(file);
        onChange([...items, result.url]);
      } catch (err) {
        setUploadError(String(err.message || err));
      }
      setUploading(false);
      e.target.value = "";
    };
    const removeItem = (index) => {
      onChange(items.filter((_, i) => i !== index));
    };
    return /* @__PURE__ */ jsxs3("div", { className: "space-y-3", children: [
      /* @__PURE__ */ jsxs3("div", { className: "flex flex-wrap items-center gap-3", children: [
        /* @__PURE__ */ jsxs3(
          "label",
          {
            className: `inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition ${full || uploading ? "cursor-not-allowed bg-primary/40" : "cursor-pointer bg-primary hover:brightness-110"}`,
            children: [
              uploading ? "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F\u2026" : "+ \u0414\u043E\u0434\u0430\u0442\u0438 \u0444\u0430\u0439\u043B",
              /* @__PURE__ */ jsx4(
                "input",
                {
                  type: "file",
                  accept: field.accept || "image/*,video/*",
                  onChange: handleUpload,
                  disabled: uploading || full,
                  className: "hidden"
                }
              )
            ]
          }
        ),
        /* @__PURE__ */ jsxs3("span", { className: "text-xs font-semibold tabular-nums text-text-muted", children: [
          items.length,
          " \u0437 ",
          limit
        ] })
      ] }),
      full && /* @__PURE__ */ jsxs3("p", { className: "rounded-lg border border-accent/25 bg-accent/5 px-3 py-2 text-xs leading-relaxed text-text-muted", children: [
        "\u041B\u0456\u043C\u0456\u0442 \u0432\u0438\u0447\u0435\u0440\u043F\u0430\u043D\u043E \u2014 \u0432 \u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u0456 \u043C\u043E\u0436\u0435 \u0431\u0443\u0442\u0438 \u043D\u0435 \u0431\u0456\u043B\u044C\u0448\u0435 ",
        limit,
        " \u0444\u0430\u0439\u043B\u0456\u0432. \u0412\u0438\u0434\u0430\u043B\u0456\u0442\u044C \u0437\u0430\u0439\u0432\u0435, \u0449\u043E\u0431 \u0434\u043E\u0434\u0430\u0442\u0438 \u043D\u043E\u0432\u0435."
      ] }),
      uploadError && /* @__PURE__ */ jsx4("p", { className: "text-sm text-danger", children: uploadError }),
      items.length > 0 && /* @__PURE__ */ jsx4("div", { className: "flex flex-wrap gap-3", children: items.map((url, i) => {
        const isVideo = /\.(mp4|mov|avi|webm)$/i.test(url);
        return /* @__PURE__ */ jsxs3("div", { className: "relative group", children: [
          isVideo ? /* @__PURE__ */ jsx4("video", { src: url, className: "h-24 w-24 rounded-lg object-cover bg-black" }) : /* @__PURE__ */ jsx4("img", { src: url, alt: "", className: "h-24 w-24 rounded-lg object-cover" }),
          i === 0 && /* @__PURE__ */ jsx4("span", { className: "absolute inset-x-0 bottom-0 rounded-b-lg bg-primary/90 py-0.5 text-center text-[9px] font-bold uppercase tracking-[0.08em] text-white", children: "\u0413\u043E\u043B\u043E\u0432\u043D\u0435" }),
          /* @__PURE__ */ jsx4(
            "button",
            {
              type: "button",
              onClick: () => removeItem(i),
              className: "absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-danger text-white text-xs opacity-0 group-hover:opacity-100 transition shadow-md",
              children: "\u2715"
            }
          )
        ] }, i);
      }) })
    ] });
  }
  const type = field.type === "number" || field.type === "money" ? "number" : field.type === "date" ? "date" : "text";
  return /* @__PURE__ */ jsx4(
    "input",
    {
      ...common,
      type,
      step: field.type === "money" ? "0.01" : void 0,
      value: value ?? "",
      onChange: (e) => onChange(type === "number" ? e.target.value === "" ? "" : Number(e.target.value) : e.target.value)
    }
  );
}
function FieldRow({ field, value, options, onChange, error }) {
  return /* @__PURE__ */ jsxs3("div", { "data-error": error ? "true" : void 0, children: [
    /* @__PURE__ */ jsxs3(
      "label",
      {
        htmlFor: field.name,
        className: "mb-1.5 flex items-baseline gap-1 text-sm font-semibold text-text",
        children: [
          humanize(field),
          field.required ? /* @__PURE__ */ jsx4("span", { className: "text-primary", children: "*" }) : null
        ]
      }
    ),
    /* @__PURE__ */ jsx4(FieldInput, { field, value, options, onChange }),
    field.hint ? /* @__PURE__ */ jsx4("p", { className: "mt-1.5 text-xs leading-relaxed text-text-muted", children: field.hint }) : null,
    error ? /* @__PURE__ */ jsx4("p", { className: "mt-1.5 text-xs font-semibold text-danger", children: error }) : null
  ] });
}

// src/features/admin/HomeControlNav.jsx
import { NavLink } from "react-router-dom";
import { jsx as jsx5, jsxs as jsxs4 } from "react/jsx-runtime";
function HomeControlNav({ className = "" }) {
  return /* @__PURE__ */ jsx5("nav", { "aria-label": "\u041A\u0435\u0440\u0443\u0432\u0430\u043D\u043D\u044F \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u044E \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u043E\u044E", className: `flex flex-wrap gap-1.5 ${className}`, children: HOME_CONTROL_TABS.map((tab) => /* @__PURE__ */ jsxs4(
    NavLink,
    {
      to: tab.path,
      title: tab.hint,
      className: ({ isActive }) => `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${isActive ? "border-primary bg-primary text-white shadow-sm shadow-primary/25" : "border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary"}`,
      children: [
        /* @__PURE__ */ jsx5(AdminIcon, { name: tab.icon, className: "h-3.5 w-3.5" }),
        tab.label
      ]
    },
    tab.id
  )) });
}

// src/features/admin/HomeBannersPanel.jsx
import { jsx as jsx6, jsxs as jsxs5 } from "react/jsx-runtime";
var inputClass2 = "w-full rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs font-medium text-text outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/15";
var STATUS_META = {
  active: { label: "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F", tone: "done" },
  scheduled: { label: "\u0417\u0430 \u0440\u043E\u0437\u043A\u043B\u0430\u0434\u043E\u043C", tone: "new" },
  expired: { label: "\u0421\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432", tone: "muted" },
  disabled: { label: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u0438\u0439", tone: "neutral" }
};
var IMAGE_FIELD = { name: "bannerImage", type: "image", accept: "image/*" };
var ENABLED_FIELD = {
  name: "bannerEnabled",
  type: "boolean",
  onLabel: "\u0423\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u0438\u0439 \u2014 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0443 \u0441\u0432\u043E\u0457 \u0434\u0430\u0442\u0438",
  offLabel: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u0438\u0439 \u2014 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0456\u043A\u043E\u043B\u0438"
};
var emptyDraft = (slotKey = "home_top") => ({
  id: "",
  slotKey,
  title: "",
  imageUrl: "",
  href: "",
  startsAt: "",
  endsAt: "",
  enabled: true,
  sortOrder: 0,
  orderId: ""
});
var dayOf = (value) => {
  const text = String(value || "");
  if (!text) return "";
  return text.length > 10 ? text.slice(0, 10) : text;
};
function HomeBannersPanel({ showHomeControl = true }) {
  const [banners, setBanners] = useState3([]);
  const [slots, setSlots] = useState3([]);
  const [loading, setLoading] = useState3(true);
  const [error, setError] = useState3("");
  const [notice, setNotice] = useState3("");
  const [draft, setDraft] = useState3(null);
  const [saving, setSaving] = useState3(false);
  const [busy, setBusy] = useState3("");
  const [confirmId, setConfirmId] = useState3("");
  const editorRef = useRef2(null);
  const refresh = useCallback2(async () => {
    const data = await fetchAdminHomeBanners();
    if (!data) {
      setError("\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u0438 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u0431\u0430\u043D\u0435\u0440\u0438. \u041E\u043D\u043E\u0432\u0456\u0442\u044C \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443.");
      setLoading(false);
      return;
    }
    setBanners(Array.isArray(data.banners) ? data.banners : []);
    setSlots(Array.isArray(data.slots) ? data.slots : []);
    setLoading(false);
  }, []);
  useEffect2(() => {
    refresh();
  }, [refresh]);
  const slotOf = useMemo2(() => {
    const map = {};
    slots.forEach((slot) => {
      map[slot.key] = slot;
    });
    return map;
  }, [slots]);
  const summary = useMemo2(() => homeControlSummary({ banners }), [banners]);
  const ordered = useMemo2(() => {
    const slotOrder = (key) => Number(slotOf[key]?.sortOrder) || 999;
    return [...banners].sort(
      (a, b) => slotOrder(a.slotKey) - slotOrder(b.slotKey) || (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || String(a.id).localeCompare(String(b.id))
    );
  }, [banners, slotOf]);
  const live = useMemo2(() => banners.filter((banner) => banner.state === "active"), [banners]);
  const openEditor = (banner = null) => {
    setError("");
    setNotice("");
    setConfirmId("");
    setDraft(
      banner ? {
        ...emptyDraft(banner.slotKey || "home_top"),
        ...banner,
        startsAt: dayOf(banner.startsAt),
        endsAt: dayOf(banner.endsAt)
      } : emptyDraft(slots.find((slot) => slot.key === "home_top")?.key || slots[0]?.key || "home_top")
    );
    window.setTimeout(() => {
      editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  };
  const setField = (name, value) => {
    setNotice("");
    setDraft((prev) => prev ? { ...prev, [name]: value } : prev);
  };
  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        slotKey: draft.slotKey,
        title: draft.title,
        imageUrl: draft.imageUrl,
        href: draft.href,
        startsAt: dayOf(draft.startsAt),
        endsAt: dayOf(draft.endsAt),
        enabled: draft.enabled !== false,
        sortOrder: Number(draft.sortOrder) || 0
      };
      if (draft.id) await updateHomeBanner(draft.id, payload);
      else await createHomeBanner(payload);
      await refresh();
      setDraft(null);
      setNotice(
        draft.id ? "\u0411\u0430\u043D\u0435\u0440 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E." : "\u0411\u0430\u043D\u0435\u0440 \u0434\u043E\u0434\u0430\u043D\u043E. \u0412\u0456\u043D \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0443 \u0441\u0432\u043E\u0457 \u0434\u0430\u0442\u0438, \u044F\u043A\u0449\u043E \u0432\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u0438\u0439."
      );
    } catch (err) {
      setError(String(err.message || err));
    }
    setSaving(false);
  };
  const toggleEnabled = async (banner) => {
    setBusy(banner.id);
    setError("");
    setNotice("");
    try {
      await updateHomeBanner(banner.id, { enabled: !banner.enabled });
      await refresh();
      setNotice(banner.enabled ? "\u0411\u0430\u043D\u0435\u0440 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E." : "\u0411\u0430\u043D\u0435\u0440 \u0443\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u043E.");
    } catch (err) {
      setError(String(err.message || err));
    }
    setBusy("");
  };
  const handleDelete = async (banner) => {
    if (confirmId !== banner.id) {
      setConfirmId(banner.id);
      setNotice("");
      return;
    }
    setConfirmId("");
    setBusy(banner.id);
    setError("");
    try {
      await removeHomeBanner(banner.id);
      await refresh();
      setNotice("\u0411\u0430\u043D\u0435\u0440 \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E.");
    } catch (err) {
      setError(String(err.message || err));
    }
    setBusy("");
  };
  if (loading) {
    return /* @__PURE__ */ jsx6("div", { className: "rounded-xl border border-line bg-surface p-5 text-xs text-text-muted", children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u0431\u0430\u043D\u0435\u0440\u0438\u2026" });
  }
  const slotLabel = (key) => slotOf[key]?.label || key || "\u2014 \u0431\u0435\u0437 \u043C\u0456\u0441\u0446\u044F \u2014";
  const ratio = (key) => slotOf[key]?.ratio || "6/1";
  return /* @__PURE__ */ jsxs5("div", { className: "space-y-4", children: [
    /* @__PURE__ */ jsxs5("header", { className: "space-y-3", children: [
      /* @__PURE__ */ jsxs5("div", { className: "flex flex-wrap items-start justify-between gap-3", children: [
        /* @__PURE__ */ jsxs5("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsxs5("div", { className: "flex items-center gap-2", children: [
            /* @__PURE__ */ jsx6("span", { className: "grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary", children: /* @__PURE__ */ jsx6(AdminIcon, { name: "card", className: "h-4 w-4" }) }),
            /* @__PURE__ */ jsx6("h2", { className: "font-serif text-lg font-bold text-text", children: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u0431\u0430\u043D\u0435\u0440\u0438" })
          ] }),
          /* @__PURE__ */ jsx6("p", { className: "mt-1 max-w-2xl text-xs leading-snug text-text-muted", children: "\u041F\u043B\u0430\u0442\u043D\u0456 \u0441\u043C\u0443\u0433\u0438 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439: \u043A\u0430\u0440\u0442\u0438\u043D\u043A\u0430, \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u0439 \u0441\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443. \u0411\u0430\u043D\u0435\u0440 \u0437\u043D\u0438\u043A\u0430\u0454 \u0437 \u0441\u0430\u0439\u0442\u0443 \u0441\u0430\u043C, \u0449\u043E\u0439\u043D\u043E \u043C\u0438\u043D\u0430\u0454 \u043E\u0441\u0442\u0430\u043D\u043D\u0456\u0439 \u0434\u0435\u043D\u044C \u0441\u0442\u0440\u043E\u043A\u0443 \u2014 \u043F\u0440\u0438\u0431\u0438\u0440\u0430\u0442\u0438 \u0432\u0440\u0443\u0447\u043D\u0443 \u043D\u0435 \u0442\u0440\u0435\u0431\u0430." })
        ] }),
        /* @__PURE__ */ jsxs5("div", { className: "flex flex-wrap items-center gap-2", children: [
          /* @__PURE__ */ jsx6(
            Link2,
            {
              to: "/",
              target: "_blank",
              rel: "noreferrer",
              className: "inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
              children: "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u0433\u043E\u043B\u043E\u0432\u043D\u0443"
            }
          ),
          /* @__PURE__ */ jsx6(
            "button",
            {
              type: "button",
              onClick: () => openEditor(),
              className: "inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110",
              children: "+ \u0414\u043E\u0434\u0430\u0442\u0438 \u0431\u0430\u043D\u0435\u0440"
            }
          )
        ] })
      ] }),
      showHomeControl ? /* @__PURE__ */ jsx6(HomeControlNav, {}) : null
    ] }),
    error ? /* @__PURE__ */ jsx6("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger", children: error }) : null,
    notice ? /* @__PURE__ */ jsx6("p", { className: "rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-xs font-semibold text-buy", children: notice }) : null,
    /* @__PURE__ */ jsxs5("div", { className: "flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-surface px-3 py-2", children: [
      /* @__PURE__ */ jsxs5("span", { className: `rounded-full border px-2.5 py-1 text-[11px] font-semibold ${TONE_CLASSES.done}`, children: [
        "\u041F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C\u0441\u044F \u0437\u0430\u0440\u0430\u0437: ",
        summary.live
      ] }),
      summary.scheduled ? /* @__PURE__ */ jsxs5("span", { className: `rounded-full border px-2.5 py-1 text-[11px] font-semibold ${TONE_CLASSES.new}`, children: [
        "\u0417\u0430 \u0440\u043E\u0437\u043A\u043B\u0430\u0434\u043E\u043C: ",
        summary.scheduled
      ] }) : null,
      summary.expired ? /* @__PURE__ */ jsxs5("span", { className: `rounded-full border px-2.5 py-1 text-[11px] font-semibold ${TONE_CLASSES.muted}`, children: [
        "\u0421\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432: ",
        summary.expired
      ] }) : null,
      /* @__PURE__ */ jsx6("span", { className: "text-[11px] text-text-muted", children: banners.length ? `\u0423\u0441\u044C\u043E\u0433\u043E \u0431\u0430\u043D\u0435\u0440\u0456\u0432: ${banners.length}` : "\u041F\u043B\u0430\u0442\u043D\u0438\u0445 \u0431\u0430\u043D\u0435\u0440\u0456\u0432 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454" })
    ] }),
    /* @__PURE__ */ jsxs5("div", { className: "grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,23rem)]", children: [
      /* @__PURE__ */ jsxs5("section", { className: "space-y-2", children: [
        ordered.length ? /* @__PURE__ */ jsx6("ul", { className: "space-y-2", children: ordered.map((banner) => {
          const meta = STATUS_META[banner.state] || STATUS_META.disabled;
          return /* @__PURE__ */ jsx6(
            "li",
            {
              className: `rounded-xl border bg-surface ${draft?.id === banner.id ? "border-primary/50" : "border-line"}`,
              children: /* @__PURE__ */ jsxs5("div", { className: "flex items-start gap-2 p-2.5", children: [
                /* @__PURE__ */ jsx6(
                  "div",
                  {
                    className: "grid h-14 w-24 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-bg",
                    style: { backgroundColor: banner.avgColor || void 0 },
                    children: banner.imageUrl ? /* @__PURE__ */ jsx6(
                      "img",
                      {
                        src: banner.imageUrl,
                        alt: banner.title || slotLabel(banner.slotKey),
                        loading: "lazy",
                        className: "h-full w-full object-cover"
                      }
                    ) : /* @__PURE__ */ jsx6(AdminIcon, { name: "banners", className: "h-4 w-4 text-text-muted" })
                  }
                ),
                /* @__PURE__ */ jsxs5("div", { className: "min-w-0 flex-1", children: [
                  /* @__PURE__ */ jsxs5("div", { className: "flex flex-wrap items-center gap-1.5", children: [
                    /* @__PURE__ */ jsx6("span", { className: "truncate text-xs font-bold text-text", children: banner.title || "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0438" }),
                    /* @__PURE__ */ jsx6(
                      "span",
                      {
                        className: `rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${TONE_CLASSES[meta.tone]}`,
                        children: meta.label
                      }
                    ),
                    banner.state === "active" && banner.daysLeft ? /* @__PURE__ */ jsxs5("span", { className: "text-[10px] text-text-muted", children: [
                      "\u0449\u0435 ",
                      banner.daysLeft,
                      " \u0434\u043D."
                    ] }) : null
                  ] }),
                  /* @__PURE__ */ jsxs5("p", { className: "mt-0.5 text-[11px] text-text-muted", children: [
                    slotLabel(banner.slotKey),
                    " \xB7 ",
                    dateOnly(banner.startsAt),
                    " \u2014 ",
                    dateOnly(banner.endsAt)
                  ] }),
                  banner.href ? /* @__PURE__ */ jsx6("p", { className: "mt-0.5 truncate font-mono text-[10px] text-primary", children: banner.href }) : /* @__PURE__ */ jsx6("p", { className: "mt-0.5 text-[10px] text-text-muted", children: "\u0411\u0435\u0437 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u2014 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043A\u043B\u0456\u043A\u0430\u0454\u0442\u044C\u0441\u044F" }),
                  /* @__PURE__ */ jsxs5("div", { className: "mt-1.5 flex flex-wrap items-center gap-1.5", children: [
                    /* @__PURE__ */ jsx6(
                      "button",
                      {
                        type: "button",
                        onClick: () => openEditor(banner),
                        className: "rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                        children: "\u0420\u0435\u0434\u0430\u0433\u0443\u0432\u0430\u0442\u0438"
                      }
                    ),
                    /* @__PURE__ */ jsx6(
                      "button",
                      {
                        type: "button",
                        onClick: () => toggleEnabled(banner),
                        disabled: busy === banner.id,
                        className: "rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50",
                        children: banner.enabled ? "\u0412\u0438\u043C\u043A\u043D\u0443\u0442\u0438" : "\u0423\u0432\u0456\u043C\u043A\u043D\u0443\u0442\u0438"
                      }
                    ),
                    /* @__PURE__ */ jsx6(
                      "button",
                      {
                        type: "button",
                        onClick: () => handleDelete(banner),
                        disabled: busy === banner.id,
                        className: "rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-text-muted transition-colors hover:border-danger/40 hover:text-danger disabled:opacity-50",
                        children: confirmId === banner.id ? "\u0422\u043E\u0447\u043D\u043E \u0432\u0438\u0434\u0430\u043B\u0438\u0442\u0438?" : "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438"
                      }
                    ),
                    banner.orderId ? /* @__PURE__ */ jsxs5("span", { className: "text-[10px] text-text-muted", children: [
                      "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ",
                      banner.orderId
                    ] }) : null
                  ] })
                ] })
              ] })
            },
            banner.id
          );
        }) }) : /* @__PURE__ */ jsxs5("div", { className: "rounded-xl border border-dashed border-line bg-surface p-4", children: [
          /* @__PURE__ */ jsx6("p", { className: "text-xs font-semibold text-text", children: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0445 \u0431\u0430\u043D\u0435\u0440\u0456\u0432 \u043D\u0435\u043C\u0430\u0454" }),
          /* @__PURE__ */ jsx6("p", { className: "mt-1 text-[11px] leading-relaxed text-text-muted", children: "\u041C\u0456\u0441\u0446\u044F \u043F\u0456\u0434 \u0431\u0430\u043D\u0435\u0440 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439 \u0443\u0436\u0435 \u0454 \u2014 \xAB\u043F\u0456\u0434 \u0431\u0430\u043D\u0435\u0440\u043E\u043C\xBB \u0456 \xAB\u0432\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438\xBB. \u0414\u043E\u0434\u0430\u0439\u0442\u0435 \u043F\u0435\u0440\u0448\u0438\u0439 \u0431\u0430\u043D\u0435\u0440, \u0456 \u0441\u043C\u0443\u0433\u0430 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0443 \u0441\u0432\u043E\u0457 \u0434\u0430\u0442\u0438. \u041F\u043E\u0440\u043E\u0436\u043D\u0454 \u043C\u0456\u0441\u0446\u0435 \u043F\u043E\u043A\u0443\u043F\u0446\u044E \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F: \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u043F\u0440\u043E\u0441\u0442\u043E \u0439\u0434\u0435 \u0434\u0430\u043B\u0456." }),
          /* @__PURE__ */ jsx6(
            "button",
            {
              type: "button",
              onClick: () => openEditor(),
              className: "mt-2 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:brightness-110",
              children: "+ \u0414\u043E\u0434\u0430\u0442\u0438 \u0431\u0430\u043D\u0435\u0440"
            }
          )
        ] }),
        live.length ? /* @__PURE__ */ jsxs5("div", { className: "rounded-xl border border-line bg-surface p-2.5", children: [
          /* @__PURE__ */ jsx6("p", { className: "text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u0429\u043E \u0437\u0430\u0440\u0430\u0437 \u0431\u0430\u0447\u0438\u0442\u044C \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C" }),
          /* @__PURE__ */ jsx6("div", { className: "mt-1.5 space-y-1.5", children: live.map((banner) => /* @__PURE__ */ jsxs5("div", { className: "space-y-1", children: [
            /* @__PURE__ */ jsx6("span", { className: "text-[10px] font-semibold text-text-muted", children: slotLabel(banner.slotKey) }),
            /* @__PURE__ */ jsx6(
              "div",
              {
                className: "overflow-hidden rounded-lg border border-line bg-bg",
                style: { aspectRatio: ratio(banner.slotKey) },
                children: /* @__PURE__ */ jsx6(
                  "img",
                  {
                    src: banner.imageUrl,
                    alt: banner.title || "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0439 \u0431\u0430\u043D\u0435\u0440",
                    loading: "lazy",
                    className: "h-full w-full object-cover"
                  }
                )
              }
            )
          ] }, `live-${banner.id}`)) })
        ] }) : null
      ] }),
      /* @__PURE__ */ jsx6("section", { ref: editorRef, className: "space-y-2", children: draft ? /* @__PURE__ */ jsxs5("div", { className: "rounded-xl border border-primary/40 bg-surface p-3", children: [
        /* @__PURE__ */ jsxs5("div", { className: "flex items-center justify-between gap-2", children: [
          /* @__PURE__ */ jsx6("h2", { className: "text-xs font-bold text-text", children: draft.id ? "\u0420\u0435\u0434\u0430\u0433\u0443\u0432\u0430\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440\u0430" : "\u041D\u043E\u0432\u0438\u0439 \u0431\u0430\u043D\u0435\u0440" }),
          /* @__PURE__ */ jsx6(
            "button",
            {
              type: "button",
              onClick: () => setDraft(null),
              className: "text-[11px] font-semibold text-text-muted transition-colors hover:text-primary",
              children: "\u0417\u0430\u043A\u0440\u0438\u0442\u0438"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs5("div", { className: "mt-2 space-y-2.5", children: [
          /* @__PURE__ */ jsxs5("label", { className: "block", children: [
            /* @__PURE__ */ jsx6("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435" }),
            /* @__PURE__ */ jsx6(
              "select",
              {
                className: inputClass2,
                value: draft.slotKey,
                onChange: (event) => setField("slotKey", event.target.value),
                children: (slots.length ? slots : [{ key: "home_top", label: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u2014 \u043F\u0456\u0434 \u0431\u0430\u043D\u0435\u0440\u043E\u043C" }]).map(
                  (slot) => /* @__PURE__ */ jsxs5("option", { value: slot.key, children: [
                    slot.label,
                    slot.ratio ? ` \xB7 ${slot.ratio}` : ""
                  ] }, slot.key)
                )
              }
            ),
            /* @__PURE__ */ jsx6("span", { className: "mt-0.5 block text-[10px] leading-snug text-text-muted", children: slotOf[draft.slotKey]?.description || "\u0421\u043C\u0443\u0433\u0430 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456." })
          ] }),
          /* @__PURE__ */ jsxs5("label", { className: "block", children: [
            /* @__PURE__ */ jsx6("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u041D\u0430\u0437\u0432\u0430 \u0434\u043B\u044F \u043F\u0430\u043D\u0435\u043B\u0456" }),
            /* @__PURE__ */ jsx6(
              "input",
              {
                className: inputClass2,
                value: draft.title,
                onChange: (event) => setField("title", event.target.value),
                placeholder: "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434, \u0422\u0438\u0436\u0434\u0435\u043D\u044C \u0437\u043D\u0438\u0436\u043E\u043A \u043D\u0430 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0443"
              }
            )
          ] }),
          /* @__PURE__ */ jsxs5("div", { children: [
            /* @__PURE__ */ jsx6("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F" }),
            /* @__PURE__ */ jsx6(
              FieldInput,
              {
                field: IMAGE_FIELD,
                value: draft.imageUrl,
                onChange: (value) => setField("imageUrl", value)
              }
            ),
            /* @__PURE__ */ jsx6("span", { className: "mt-0.5 block text-[10px] leading-snug text-text-muted", children: "\u0413\u043E\u0440\u0438\u0437\u043E\u043D\u0442\u0430\u043B\u044C\u043D\u0435 \u0444\u043E\u0442\u043E \u043F\u0456\u0434 \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044E \u043C\u0456\u0441\u0446\u044F (\u0434\u043B\u044F \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0457 \u2014 \u0448\u0438\u0440\u043E\u043A\u0435, \u043F\u0440\u0438\u0431\u043B\u0438\u0437\u043D\u043E 6:1). \u0411\u0435\u0437 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u0437\u0431\u0435\u0440\u0456\u0433\u0430\u0454\u0442\u044C\u0441\u044F: \u043F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u0442\u0438 \u0431\u0443\u043B\u043E \u0431 \u043D\u0456\u0447\u043E\u0433\u043E." })
          ] }),
          /* @__PURE__ */ jsxs5("label", { className: "block", children: [
            /* @__PURE__ */ jsx6("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F" }),
            /* @__PURE__ */ jsx6(
              "input",
              {
                className: inputClass2,
                value: draft.href,
                onChange: (event) => setField("href", event.target.value),
                placeholder: "/catalog?category=electronics \u0430\u0431\u043E https://\u2026"
              }
            ),
            /* @__PURE__ */ jsx6("span", { className: "mt-0.5 block text-[10px] text-text-muted", children: "\u0410\u0434\u0440\u0435\u0441\u0430 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0430\u0431\u043E \u043F\u043E\u0432\u043D\u0435 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F. \u041F\u043E\u0440\u043E\u0436\u043D\u044C\u043E \u2014 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043A\u043B\u0456\u043A\u0430\u0454\u0442\u044C\u0441\u044F." })
          ] }),
          /* @__PURE__ */ jsxs5("div", { className: "grid grid-cols-2 gap-2", children: [
            /* @__PURE__ */ jsxs5("label", { className: "block", children: [
              /* @__PURE__ */ jsx6("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u0442\u0438 \u0437" }),
              /* @__PURE__ */ jsx6(
                "input",
                {
                  type: "date",
                  className: inputClass2,
                  value: dayOf(draft.startsAt),
                  onChange: (event) => setField("startsAt", event.target.value)
                }
              )
            ] }),
            /* @__PURE__ */ jsxs5("label", { className: "block", children: [
              /* @__PURE__ */ jsx6("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u0442\u0438 \u043F\u043E" }),
              /* @__PURE__ */ jsx6(
                "input",
                {
                  type: "date",
                  className: inputClass2,
                  value: dayOf(draft.endsAt),
                  onChange: (event) => setField("endsAt", event.target.value)
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ jsx6("span", { className: "block text-[10px] leading-snug text-text-muted", children: "\xAB\u041F\u043E\xBB \u0432\u043A\u043B\u044E\u0447\u0430\u0454 \u043E\u0441\u0442\u0430\u043D\u043D\u0456\u0439 \u0434\u0435\u043D\u044C: \u0431\u0430\u043D\u0435\u0440 \u0437\u043D\u0438\u043A\u043D\u0435 \u0437 \u0441\u0430\u0439\u0442\u0443 \u043D\u0430\u0441\u0442\u0443\u043F\u043D\u043E\u0433\u043E \u0440\u0430\u043D\u043A\u0443 \u043F\u0456\u0441\u043B\u044F \u0446\u0456\u0454\u0457 \u0434\u0430\u0442\u0438. \u041F\u043E\u0440\u043E\u0436\u043D\u0456 \u0434\u0430\u0442\u0438 \u2014 \u043F\u043E\u043A\u0430\u0437 \u0431\u0435\u0437 \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u043D\u044F \u0432 \u0447\u0430\u0441\u0456, \u0434\u043E\u043A\u0438 \u0431\u0430\u043D\u0435\u0440 \u0443\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u0438\u0439." }),
          /* @__PURE__ */ jsxs5("div", { children: [
            /* @__PURE__ */ jsx6("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u043A\u0430\u0437" }),
            /* @__PURE__ */ jsx6(
              FieldInput,
              {
                field: ENABLED_FIELD,
                value: draft.enabled,
                onChange: (value) => setField("enabled", value)
              }
            )
          ] }),
          /* @__PURE__ */ jsxs5("label", { className: "block", children: [
            /* @__PURE__ */ jsx6("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u0440\u044F\u0434\u043E\u043A \u0443 \u043C\u0456\u0441\u0446\u0456" }),
            /* @__PURE__ */ jsx6(
              "input",
              {
                type: "number",
                inputMode: "numeric",
                className: inputClass2,
                value: draft.sortOrder ?? 0,
                onChange: (event) => setField("sortOrder", Number(event.target.value) || 0)
              }
            ),
            /* @__PURE__ */ jsx6("span", { className: "mt-0.5 block text-[10px] text-text-muted", children: "\u041C\u0456\u0441\u0446\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454 \u043E\u0434\u0438\u043D \u0431\u0430\u043D\u0435\u0440 \u0437\u0430 \u0440\u0430\u0437 \u2014 \u043F\u0435\u0440\u0448\u0438\u0439 \u0437\u0430 \u043F\u043E\u0440\u044F\u0434\u043A\u043E\u043C. \u0420\u0435\u0448\u0442\u0430 \u0447\u0435\u043A\u0430\u044E\u0442\u044C \u0441\u0432\u043E\u0454\u0457 \u0447\u0435\u0440\u0433\u0438." })
          ] })
        ] }),
        /* @__PURE__ */ jsxs5("div", { className: "mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-2.5", children: [
          /* @__PURE__ */ jsx6(
            "button",
            {
              type: "button",
              onClick: save,
              disabled: saving,
              className: "rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50",
              children: saving ? "\u0417\u0431\u0435\u0440\u0456\u0433\u0430\u0454\u043C\u043E\u2026" : draft.id ? "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0431\u0430\u043D\u0435\u0440" : "\u0414\u043E\u0434\u0430\u0442\u0438 \u0431\u0430\u043D\u0435\u0440"
            }
          ),
          /* @__PURE__ */ jsx6(
            "button",
            {
              type: "button",
              onClick: () => setDraft(null),
              className: "rounded-lg border border-line px-3 py-1.5 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
              children: "\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438"
            }
          )
        ] })
      ] }) : /* @__PURE__ */ jsxs5("div", { className: "rounded-xl border border-line bg-surface p-3", children: [
        /* @__PURE__ */ jsx6("h2", { className: "text-xs font-bold text-text", children: "\u042F\u043A \u0446\u0435 \u043F\u0440\u0430\u0446\u044E\u0454" }),
        /* @__PURE__ */ jsxs5("ol", { className: "mt-1.5 space-y-1 text-[11px] leading-relaxed text-text-muted", children: [
          /* @__PURE__ */ jsx6("li", { children: "1. \u0412\u0438\u0431\u0435\u0440\u0456\u0442\u044C \u043C\u0456\u0441\u0446\u0435: \u0441\u043C\u0443\u0433\u0430 \u043F\u0456\u0434 \u0431\u0430\u043D\u0435\u0440\u043E\u043C \u0447\u0438 \u0432\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438." }),
          /* @__PURE__ */ jsx6("li", { children: "2. \u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0442\u0435 \u0448\u0438\u0440\u043E\u043A\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0439 \u0434\u043E\u0434\u0430\u0439\u0442\u0435 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F." }),
          /* @__PURE__ */ jsx6("li", { children: "3. \u041F\u043E\u0441\u0442\u0430\u0432\u0442\u0435 \u0434\u0430\u0442\u0438 \u2014 \u0431\u0430\u043D\u0435\u0440 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0440\u0456\u0432\u043D\u043E \u0432 \u0446\u0435\u0439 \u0441\u0442\u0440\u043E\u043A." }),
          /* @__PURE__ */ jsx6("li", { children: "4. \u0423\u0432\u0456\u043C\u043A\u043D\u0456\u0442\u044C \u0439\u043E\u0433\u043E. \u0412\u0438\u043C\u043A\u043D\u0435\u043D\u0438\u0439 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430\u0432\u0456\u0442\u044C \u0443 \u0441\u0432\u043E\u0457 \u0434\u0430\u0442\u0438." })
        ] }),
        /* @__PURE__ */ jsxs5("p", { className: "mt-2 text-[11px] leading-relaxed text-text-muted", children: [
          "\u0421\u043C\u0443\u0433\u0430 \u043D\u0435 \u0437\u2019\u044F\u0432\u043B\u044F\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439, \u044F\u043A\u0449\u043E \u0432 \u043D\u0456\u0439 \u043D\u0435\u043C\u0430\u0454 \u0447\u0438\u043D\u043D\u043E\u0433\u043E \u0431\u0430\u043D\u0435\u0440\u0430: \u043F\u043E\u0440\u043E\u0436\u043D\u044C\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043D\u0435 \u0431\u0430\u0447\u0438\u0442\u044C. \u0421\u0430\u043C\u0430 \u0441\u043C\u0443\u0433\u0430 \u0432\u043C\u0438\u043A\u0430\u0454\u0442\u044C\u0441\u044F \u0439 \u0432\u0438\u043C\u0438\u043A\u0430\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0435\u043A\u0440\u0430\u043D\u0456",
          /* @__PURE__ */ jsx6(Link2, { to: "/admin/home-blocks", className: "mx-1 font-semibold text-primary hover:underline", children: "\xAB\u0411\u043B\u043E\u043A\u0438 \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0457\xBB" }),
          "\u2014 \u0442\u0430\u043C \u0436\u0435 \u0439 \u043C\u0456\u0441\u0446\u044F, \u0434\u043E \u044F\u043A\u0438\u0445 \u043F\u0440\u0438\u0432\u2019\u044F\u0437\u0430\u043D\u0456 \u0431\u0430\u043D\u0435\u0440\u0438."
        ] }),
        /* @__PURE__ */ jsx6(
          "button",
          {
            type: "button",
            onClick: () => openEditor(),
            className: "mt-2 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:brightness-110",
            children: "+ \u0414\u043E\u0434\u0430\u0442\u0438 \u0431\u0430\u043D\u0435\u0440"
          }
        )
      ] }) })
    ] })
  ] });
}

// src/features/admin/ProductBannerPanel.jsx
import { useCallback as useCallback3, useEffect as useEffect3, useMemo as useMemo3, useState as useState4 } from "react";
import { Link as Link3 } from "react-router-dom";

// src/lib/productBanner.js
var PRODUCT_BANNER_SIZES = {
  desktop: { width: 1200, height: 200 },
  mobile: { width: 600, height: 300 }
};
var PRODUCT_BANNER_TIMEZONE = "Europe/Kyiv";
var PRODUCT_BANNER_STATUS_LABELS = {
  active: "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F",
  scheduled: "\u0417\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u043E",
  disabled: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E",
  expired: "\u0422\u0435\u0440\u043C\u0456\u043D \u043C\u0438\u043D\u0443\u0432"
};
var DAY2 = 24 * 60 * 60 * 1e3;
var str = (value, fallback = "") => value == null ? fallback : String(value).trim() || fallback;
var bool = (value, fallback) => {
  if (value === true || value === "true" || value === 1 || value === "1") return true;
  if (value === false || value === "false" || value === 0 || value === "0") return false;
  return fallback;
};
var money2 = (value) => {
  const parsed = Math.round(Number(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};
var whole = (value, fallback = 0) => {
  const parsed = Math.round(Number(value));
  return Number.isFinite(parsed) ? parsed : fallback;
};
function timeOf2(value) {
  if (value == null || value === "") return NaN;
  if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
  const text = String(value).trim();
  if (!text) return NaN;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(text) ? (/* @__PURE__ */ new Date(`${text}T00:00:00`)).getTime() : new Date(text).getTime();
  return Number.isFinite(parsed) ? parsed : NaN;
}
function mediaUrl(value) {
  const raw = str(value);
  if (!raw) return "";
  if (/^\/uploads\/[\w.-]+$/i.test(raw)) return raw;
  if (/^https:\/\/[^\s]+$/i.test(raw)) return raw;
  return "";
}
function normalizeProductBanner(raw = {}) {
  const record = raw || {};
  const desktop = record.imageDesktopUrl ?? record.imageUrl ?? record.image;
  const mobile = record.imageMobileUrl ?? record.imageMobile;
  return {
    id: record.id != null && record.id !== "" ? String(record.id) : "",
    name: str(record.name, str(record.title)),
    imageDesktopUrl: mediaUrl(Array.isArray(desktop) ? desktop.find(Boolean) : desktop?.url || desktop),
    imageMobileUrl: mediaUrl(Array.isArray(mobile) ? mobile.find(Boolean) : mobile?.url || mobile),
    linkUrl: safeHref(record.linkUrl || record.href),
    enabled: bool(record.enabled, true),
    startsAt: str(record.startsAt),
    endsAt: str(record.endsAt),
    status: str(record.status),
    tariffDays: Math.max(0, whole(record.tariffDays, 0)),
    pricePaid: money2(record.pricePaid),
    orderId: str(record.orderId),
    createdAt: str(record.createdAt),
    updatedAt: str(record.updatedAt)
  };
}
function productBannerStatus(banner, now = Date.now()) {
  const record = banner || {};
  if (record.enabled === false) return "disabled";
  const start = timeOf2(record.startsAt);
  if (Number.isFinite(start) && now < start) return "scheduled";
  const end = timeOf2(record.endsAt);
  if (Number.isFinite(end)) {
    const lastMoment = String(record.endsAt).length === 10 ? end + DAY2 - 1 : end;
    if (now > lastMoment) return "expired";
  }
  return "active";
}
function productBannerDaysLeft(banner, now = Date.now()) {
  const end = timeOf2(banner?.endsAt);
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, Math.ceil((end - now) / DAY2));
}
function formatKyivDateTime(value) {
  const time = timeOf2(value);
  if (!Number.isFinite(time)) return "";
  const parts = new Intl.DateTimeFormat("uk-UA", {
    timeZone: PRODUCT_BANNER_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).formatToParts(new Date(time));
  const get2 = (type) => parts.find((part) => part.type === type)?.value || "";
  return `${get2("day")}.${get2("month")}.${get2("year")}, ${get2("hour")}:${get2("minute")}`;
}

// src/features/admin/ProductBannerPreview.jsx
import { jsx as jsx7, jsxs as jsxs6 } from "react/jsx-runtime";
var STATUS_TONE = {
  active: "buy",
  scheduled: "gold",
  disabled: "neutral",
  expired: "danger"
};
var sizeLabel = (shape) => `${PRODUCT_BANNER_SIZES[shape].width} \xD7 ${PRODUCT_BANNER_SIZES[shape].height} px`;
function PreviewShape({ title, shape, url, fallbackNote }) {
  const width = PRODUCT_BANNER_SIZES[shape].width;
  const height = PRODUCT_BANNER_SIZES[shape].height;
  return /* @__PURE__ */ jsxs6("figure", { className: "min-w-0", children: [
    /* @__PURE__ */ jsxs6("figcaption", { className: "mb-1.5 flex items-baseline justify-between gap-2", children: [
      /* @__PURE__ */ jsx7("span", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: title }),
      /* @__PURE__ */ jsx7("span", { className: "shrink-0 text-[10px] font-semibold tabular-nums text-text-muted", children: sizeLabel(shape) })
    ] }),
    /* @__PURE__ */ jsx7(
      "div",
      {
        className: "overflow-hidden rounded-lg border border-primary/25 bg-bg",
        style: { aspectRatio: `${width} / ${height}` },
        children: url ? /* @__PURE__ */ jsx7(
          "img",
          {
            src: url,
            alt: "",
            width,
            height,
            loading: "lazy",
            className: "h-full w-full object-cover"
          }
        ) : /* @__PURE__ */ jsxs6("div", { className: "flex h-full w-full flex-col items-center justify-center gap-1 border border-dashed border-primary/30 bg-primary/[0.04] px-3 text-center", children: [
          /* @__PURE__ */ jsx7("span", { className: "text-[11px] font-bold text-primary", children: "\u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0449\u0435 \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043E" }),
          /* @__PURE__ */ jsx7("span", { className: "text-[10px] text-text-muted", children: sizeLabel(shape) })
        ] })
      }
    ),
    fallbackNote ? /* @__PURE__ */ jsx7("p", { className: "mt-1 text-[10px] leading-snug text-text-muted", children: fallbackNote }) : null
  ] });
}
function ProductBannerPreview({ banner, status, statusLabel, daysLeft = 0, endsAtLabel = "" }) {
  const record = banner || {};
  const desktop = record.imageDesktopUrl || "";
  const mobile = record.imageMobileUrl || "";
  const tone = resolveTone(STATUS_TONE[status] || STATUS_TONE.disabled);
  const label = statusLabel || PRODUCT_BANNER_STATUS_LABELS[status] || "";
  return /* @__PURE__ */ jsxs6("section", { className: "rounded-2xl border border-line bg-surface", children: [
    /* @__PURE__ */ jsxs6("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3", children: [
      /* @__PURE__ */ jsxs6("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx7("h3", { className: "font-serif text-sm font-bold text-text", children: "\u041F\u043E\u043F\u0435\u0440\u0435\u0434\u043D\u0456\u0439 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434" }),
        /* @__PURE__ */ jsx7("p", { className: "mt-0.5 text-[11px] leading-snug text-text-muted", children: "\u0422\u0430\u043A \u0431\u0430\u043D\u0435\u0440 \u0441\u0442\u043E\u044F\u0442\u0438\u043C\u0435 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u2014 \u043F\u0435\u0440\u0435\u0434 \u0431\u043B\u043E\u043A\u043E\u043C \xAB\u0406\u043D\u0448\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044F\xBB." })
      ] }),
      label ? /* @__PURE__ */ jsx7(StatusChip, { tone, size: "xs", className: "shrink-0", children: label }) : null
    ] }),
    /* @__PURE__ */ jsxs6("div", { className: "space-y-4 p-4", children: [
      /* @__PURE__ */ jsx7(PreviewShape, { title: "\u041A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440", shape: "desktop", url: desktop }),
      /* @__PURE__ */ jsx7(
        PreviewShape,
        {
          title: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D",
          shape: "mobile",
          url: mobile || desktop,
          fallbackNote: mobile ? "" : desktop ? "\u041E\u043A\u0440\u0435\u043C\u043E\u0433\u043E \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0434\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 \u043D\u0435\u043C\u0430\u0454 \u2014 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0448\u0438\u0440\u043E\u043A\u0435, \u043E\u0431\u0440\u0456\u0437\u0430\u043D\u0435 \u043F\u043E \u0446\u0435\u043D\u0442\u0440\u0443." : ""
        }
      ),
      /* @__PURE__ */ jsxs6("div", { className: "rounded-lg border border-line bg-bg px-3 py-2", children: [
        /* @__PURE__ */ jsx7("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F" }),
        /* @__PURE__ */ jsx7("p", { className: "mt-0.5 break-all text-[11px] font-semibold text-text", children: record.linkUrl || "\u2014 \u0449\u0435 \u043D\u0435 \u0432\u043A\u0430\u0437\u0430\u043D\u043E" })
      ] }),
      status === "active" && Number.isFinite(Number(daysLeft)) && daysLeft > 0 ? /* @__PURE__ */ jsxs6("p", { className: "text-[11px] leading-snug text-text-muted", children: [
        "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0434\u043E ",
        endsAtLabel || "\u043A\u0456\u043D\u0446\u044F \u0441\u0442\u0440\u043E\u043A\u0443",
        " \u2014 \u043B\u0438\u0448\u0438\u043B\u043E\u0441\u044C ",
        daysLeft,
        " \u0434\u043D."
      ] }) : null
    ] })
  ] });
}

// src/lib/promotionPricing.js
var PRICING_CURRENCY = "UAH";
var PRICING_MIN_DAYS = 1;
var PRICING_MAX_DAYS = 365;
var PRICING_MAX_PRICE = 1e6;
var PRICING_SERVICES = [
  {
    code: "vip",
    label: "VIP-\u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u044F",
    shortLabel: "VIP",
    hint: "\u041F\u0435\u0440\u0448\u0438\u0439 \u0440\u044F\u0434 \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0457 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438",
    lockedDays: null,
    defaults: [
      { days: 3, price: 79 },
      { days: 7, price: 149 },
      { days: 14, price: 249 },
      { days: 30, price: 449 }
    ]
  },
  {
    code: "top",
    label: "\u0422\u041E\u041F-\u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u044F",
    shortLabel: "\u0422\u041E\u041F",
    hint: "\u041F\u0435\u0440\u0448\u0456 \u043F\u043E\u0437\u0438\u0446\u0456\u0457 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443 \u0442\u0430 \u0440\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0430\u0446\u0456\u0439",
    lockedDays: null,
    defaults: [
      { days: 3, price: 49 },
      { days: 7, price: 79 },
      { days: 14, price: 149 },
      { days: 30, price: 249 }
    ]
  },
  {
    code: "bump",
    label: "\u041F\u0456\u0434\u043D\u044F\u0442\u0442\u044F \u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u044F",
    shortLabel: "\u041F\u0456\u0434\u043D\u044F\u0442\u0442\u044F",
    hint: "\u0420\u0430\u0437\u043E\u0432\u0430 \u043F\u043E\u0441\u043B\u0443\u0433\u0430: \u043F\u0456\u0434\u043D\u044F\u0442\u0438 \u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u044F \u0443 \u0432\u0438\u0434\u0430\u0447\u0456",
    lockedDays: null,
    defaults: [
      { days: 1, price: 25 },
      { days: 3, price: 49 },
      { days: 7, price: 99 },
      { days: 14, price: 169 },
      { days: 30, price: 299 }
    ]
  },
  {
    code: "highlight",
    label: "\u0412\u0438\u0434\u0456\u043B\u0435\u043D\u043D\u044F \u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u044F",
    shortLabel: "\u0412\u0438\u0434\u0456\u043B\u0435\u043D\u043D\u044F",
    hint: "\u041A\u043E\u043B\u044C\u043E\u0440\u043E\u0432\u0435 \u0432\u0438\u0434\u0456\u043B\u0435\u043D\u043D\u044F \u043A\u0430\u0440\u0442\u043A\u0438 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456",
    lockedDays: null,
    defaults: [
      { days: 3, price: 39 },
      { days: 7, price: 59 },
      { days: 14, price: 99 },
      { days: 30, price: 179 }
    ]
  },
  {
    code: "site_banner",
    label: "\u0411\u0430\u043D\u0435\u0440\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456",
    shortLabel: "\u0411\u0430\u043D\u0435\u0440\u0438",
    hint: "\u041F\u043B\u0430\u0442\u043D\u0456 \u0441\u043C\u0443\u0433\u0438 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430\u0445 \u0441\u0430\u0439\u0442\u0443",
    lockedDays: null,
    defaults: [
      { days: 7, price: 900 },
      { days: 14, price: 1800 },
      { days: 30, price: 3600 }
    ]
  },
  {
    code: "tv_banner",
    label: "\u0422\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440",
    shortLabel: "\u0422\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440",
    hint: "\u0412\u0435\u0440\u0445\u043D\u044F \u0441\u043C\u0443\u0433\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0457 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438",
    // Sold ONLY in these seven lengths, each with its own price.
    lockedDays: [1, 2, 3, 4, 5, 15, 30],
    defaults: [
      { days: 1, price: 150 },
      { days: 2, price: 280 },
      { days: 3, price: 400 },
      { days: 4, price: 520 },
      { days: 5, price: 640 },
      { days: 15, price: 1700 },
      { days: 30, price: 3200 }
    ]
  }
];
var PRICING_SERVICE_CODES = PRICING_SERVICES.map((service) => service.code);
var pricingServiceDef = (code) => PRICING_SERVICES.find((service) => service.code === String(code ?? "").trim()) || null;
var tariffId = (serviceCode, days) => `${String(serviceCode).trim()}-${Math.round(Number(days) || 0)}`;
var clean = (value) => String(value ?? "").trim();
function wholeNumber(value, fallback, min, max) {
  if (value === null || value === "" || value === void 0) return fallback;
  const parsed = Math.round(Number(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}
var normalizeDays = (value) => wholeNumber(value, 0, 0, PRICING_MAX_DAYS) > 0 ? wholeNumber(value, 0, 0, PRICING_MAX_DAYS) : 0;
var normalizePrice = (value) => wholeNumber(value, 0, 0, PRICING_MAX_PRICE);
var dayLabel = (days) => durationLabel(normalizeDays(days));
var priceLabel = (price) => `${normalizePrice(price).toLocaleString("uk-UA")} \u20B4`;
function normalizePricingService(row = {}) {
  const def = pricingServiceDef(row.code ?? row.id ?? row.slug);
  if (!def) return null;
  return {
    id: def.code,
    code: def.code,
    label: clean(row.label) || def.label,
    shortLabel: def.shortLabel,
    hint: def.hint,
    currency: PRICING_CURRENCY,
    // A service is on sale unless it was explicitly switched off.
    enabled: row.enabled !== false,
    sortOrder: wholeNumber(row.sortOrder, 0, 0, 9999),
    lockedDays: def.lockedDays ? [...def.lockedDays] : null,
    updatedAt: row.updatedAt || null
  };
}
function normalizePricingTariff(row = {}, serviceCode = "") {
  const code = clean(serviceCode || row.serviceCode || row.code);
  const def = pricingServiceDef(code);
  if (!def) return null;
  const days = normalizeDays(row.days ?? row.durationDays);
  if (!days) return null;
  return {
    id: tariffId(def.code, days),
    serviceCode: def.code,
    days,
    price: normalizePrice(row.price),
    label: dayLabel(days),
    active: row.active !== false,
    sortOrder: days,
    updatedAt: row.updatedAt || null
  };
}
function normalizePricingState(input, { fillDefaults = false } = {}) {
  const rawServices = Array.isArray(input?.services) ? input.services : [];
  const rawTariffs = Array.isArray(input?.tariffs) ? input.tariffs : [];
  const storedServices = /* @__PURE__ */ new Map();
  for (const row of rawServices) {
    const service = normalizePricingService(row);
    if (service) storedServices.set(service.code, service);
  }
  const services = PRICING_SERVICES.map((def, index) => {
    const stored = storedServices.get(def.code);
    return {
      ...stored || normalizePricingService({ code: def.code }),
      // The name and the hint belong to the code, not to a stored copy: a panel
      // that renames a service would otherwise rename it on the buyer's screen.
      label: def.label,
      shortLabel: def.shortLabel,
      hint: def.hint,
      sortOrder: index + 1,
      lockedDays: def.lockedDays ? [...def.lockedDays] : null,
      updatedAt: stored?.updatedAt || null
    };
  });
  const byKey = /* @__PURE__ */ new Map();
  for (const row of rawTariffs) {
    const tariff = normalizePricingTariff(row, row?.serviceCode ?? row?.code);
    if (tariff) byKey.set(`${tariff.serviceCode}|${tariff.days}`, tariff);
  }
  const tariffs = [];
  for (const def of PRICING_SERVICES) {
    const own = [...byKey.values()].filter((tariff) => tariff.serviceCode === def.code).sort((a, b) => a.days - b.days);
    if (def.lockedDays) {
      for (const days of def.lockedDays) {
        const found = own.find((tariff) => tariff.days === days);
        const fallback = def.defaults.find((row) => row.days === days);
        tariffs.push(
          found || normalizePricingTariff(
            { days, price: fallback?.price || 0 },
            def.code
          )
        );
      }
      continue;
    }
    if (own.length) {
      tariffs.push(...own);
      continue;
    }
    if (fillDefaults) {
      tariffs.push(
        ...def.defaults.map((row) => normalizePricingTariff(row, def.code))
      );
    }
  }
  tariffs.sort(
    (a, b) => PRICING_SERVICE_CODES.indexOf(a.serviceCode) - PRICING_SERVICE_CODES.indexOf(b.serviceCode) || a.days - b.days
  );
  return { services, tariffs };
}

// src/features/admin/PromotionTariffRow.jsx
import { jsx as jsx8, jsxs as jsxs7 } from "react/jsx-runtime";
var INPUT = "rounded-lg border bg-bg px-2.5 py-2 text-sm font-semibold tabular-nums text-text outline-none transition-colors placeholder:font-normal focus:bg-surface";
function ToggleSwitch({
  checked,
  onChange,
  label,
  onText = "\u0423\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u043E",
  offText = "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E",
  disabled = false,
  size = "md"
}) {
  const compact = size === "sm";
  return /* @__PURE__ */ jsxs7(
    "button",
    {
      type: "button",
      role: "switch",
      "aria-checked": checked,
      "aria-label": label,
      title: label,
      disabled,
      onClick: () => onChange(!checked),
      className: `inline-flex shrink-0 items-center gap-2 rounded-lg border font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1.5 text-xs"} ${checked ? "border-buy/30 bg-buy/10 text-buy hover:bg-buy/15" : "border-line bg-bg text-text-muted hover:border-text/25 hover:text-text"}`,
      children: [
        /* @__PURE__ */ jsx8(
          "span",
          {
            "aria-hidden": "true",
            className: `relative h-3.5 w-6 shrink-0 rounded-full transition-colors ${checked ? "bg-buy" : "bg-text-muted/35"}`,
            children: /* @__PURE__ */ jsx8(
              "span",
              {
                className: `absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white shadow-sm transition-all duration-200 ${checked ? "left-3" : "left-0.5"}`
              }
            )
          }
        ),
        /* @__PURE__ */ jsx8("span", { className: "whitespace-nowrap", children: checked ? onText : offText })
      ]
    }
  );
}
function PromotionTariffRow({
  row,
  errors = null,
  locked = false,
  saving = false,
  canRemove = true,
  savedPrice = null,
  onChange,
  onRemove
}) {
  const days = Number(String(row.days).trim()) || 0;
  const priceValue = String(row.price ?? "");
  const priceNumber = Number(priceValue.replace(/[^\d.-]/g, ""));
  const free = row.active && priceValue !== "" && Number.isFinite(priceNumber) && Math.round(priceNumber) === 0;
  const invalid = Boolean(errors && (errors.days || errors.price));
  const wasPrice = savedPrice !== null && savedPrice !== void 0 && Number.isFinite(priceNumber) ? Math.round(priceNumber) : null;
  const priceMoved = wasPrice !== null && wasPrice !== savedPrice;
  return /* @__PURE__ */ jsxs7(
    "li",
    {
      className: `rounded-xl border px-3 py-2.5 transition-colors ${invalid ? "border-danger/40 bg-danger/10" : row.active ? "border-line bg-surface hover:border-primary/25" : "border-line bg-bg/50"}`,
      children: [
        /* @__PURE__ */ jsxs7("div", { className: "flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-nowrap", children: [
          /* @__PURE__ */ jsx8("div", { className: "flex min-w-0 items-center gap-1.5", children: locked ? /* @__PURE__ */ jsx8(
            "span",
            {
              className: `inline-flex min-w-[4.5rem] items-center justify-center rounded-lg border px-2 py-2 text-sm font-bold tabular-nums ${row.active ? "border-primary/25 bg-primary/5 text-primary" : "border-line bg-bg text-text-muted"}`,
              children: dayLabel(days)
            }
          ) : /* @__PURE__ */ jsxs7("label", { className: "flex items-center gap-1.5", children: [
            /* @__PURE__ */ jsx8("span", { className: "sr-only", children: "\u0421\u0442\u0440\u043E\u043A \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F, \u0434\u043D\u0456\u0432" }),
            /* @__PURE__ */ jsx8(
              "input",
              {
                type: "number",
                inputMode: "numeric",
                min: 1,
                max: 365,
                step: 1,
                value: row.days,
                disabled: saving,
                onChange: (event) => onChange({ days: event.target.value }),
                className: `${INPUT} w-[4.5rem] text-center disabled:opacity-60 ${errors?.days ? "border-danger/40" : "border-line focus:border-primary"}`
              }
            ),
            /* @__PURE__ */ jsx8("span", { className: "whitespace-nowrap text-xs text-text-muted", children: days === 1 ? "\u0434\u0435\u043D\u044C" : days >= 2 && days <= 4 ? "\u0434\u043D\u0456" : "\u0434\u043D\u0456\u0432" })
          ] }) }),
          /* @__PURE__ */ jsxs7("label", { className: "flex items-center gap-1", children: [
            /* @__PURE__ */ jsx8("span", { className: "sr-only", children: `\u0426\u0456\u043D\u0430 \u0437\u0430 ${dayLabel(days)}` }),
            /* @__PURE__ */ jsx8(
              "input",
              {
                type: "number",
                inputMode: "numeric",
                min: 0,
                max: 1e6,
                step: 1,
                value: priceValue,
                disabled: saving,
                onChange: (event) => onChange({ price: event.target.value }),
                className: `${INPUT} w-[6.5rem] text-right disabled:opacity-60 ${errors?.price ? "border-danger/40" : "border-line focus:border-primary"}`
              }
            ),
            /* @__PURE__ */ jsx8("span", { className: "text-sm font-semibold text-text-muted", children: "\u20B4" })
          ] }),
          priceMoved && /* @__PURE__ */ jsxs7(
            "span",
            {
              className: "inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-line bg-bg px-2 py-0.5 text-[10px] font-bold tabular-nums text-text-muted",
              title: `\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0430 \u0446\u0456\u043D\u0430 \u2014 ${savedPrice} \u20B4`,
              children: [
                /* @__PURE__ */ jsx8("span", { "aria-hidden": "true", className: "font-normal", children: "\u0431\u0443\u043B\u043E" }),
                savedPrice,
                " \u20B4"
              ]
            }
          ),
          /* @__PURE__ */ jsxs7("div", { className: "ml-auto flex items-center gap-2", children: [
            locked && /* @__PURE__ */ jsxs7(
              "span",
              {
                className: "hidden items-center gap-1 rounded-full border border-line bg-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-text-muted lg:inline-flex",
                title: "\u0421\u0442\u0440\u043E\u043A \xAB\u0442\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440\u0430\xBB \u0444\u0456\u043A\u0441\u043E\u0432\u0430\u043D\u0438\u0439 \u2014 \u0437\u043C\u0456\u043D\u044E\u0454\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u0446\u0456\u043D\u0430",
                children: [
                  /* @__PURE__ */ jsx8(AdminIcon, { paths: ["M5 11h14v10H5z", "M8 11V7a4 4 0 0 1 8 0v4"], className: "h-3 w-3" }),
                  "\u0444\u0456\u043A\u0441\u043E\u0432\u0430\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A"
                ]
              }
            ),
            /* @__PURE__ */ jsx8(
              ToggleSwitch,
              {
                size: "sm",
                checked: row.active,
                disabled: saving,
                label: `\u0422\u0430\u0440\u0438\u0444 ${dayLabel(days)} \u043D\u0430 \u0441\u0430\u0439\u0442\u0456`,
                onText: "\u0423 \u043F\u0440\u043E\u0434\u0430\u0436\u0443",
                offText: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E",
                onChange: (next) => onChange({ active: next })
              }
            ),
            !locked && /* @__PURE__ */ jsx8(
              "button",
              {
                type: "button",
                onClick: onRemove,
                disabled: saving || !canRemove,
                "aria-label": `\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0442\u0430\u0440\u0438\u0444 ${dayLabel(days)}`,
                title: canRemove ? "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0442\u0430\u0440\u0438\u0444" : "\u0423 \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \u043C\u0430\u0454 \u043B\u0438\u0448\u0438\u0442\u0438\u0441\u044F \u0445\u043E\u0447\u0430 \u0431 \u043E\u0434\u0438\u043D \u0442\u0430\u0440\u0438\u0444",
                className: "grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-danger/30 hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40",
                children: /* @__PURE__ */ jsx8(
                  AdminIcon,
                  {
                    paths: ["M3 6h18", "M8 6V4h8v2", "M6 6l1 14h10l1-14", "M10 10v7", "M14 10v7"],
                    className: "h-3.5 w-3.5"
                  }
                )
              }
            )
          ] })
        ] }),
        errors?.days || errors?.price ? /* @__PURE__ */ jsxs7("p", { className: "mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-danger", children: [
          errors.days && /* @__PURE__ */ jsx8("span", { children: errors.days }),
          errors.price && /* @__PURE__ */ jsx8("span", { children: errors.price })
        ] }) : free ? /* @__PURE__ */ jsx8("p", { className: "mt-1.5 text-[11px] text-text-muted", children: "\u0426\u0456\u043D\u0430 0 \u20B4 \u2014 \u0442\u0430\u0440\u0438\u0444 \u0431\u0435\u0437\u043A\u043E\u0448\u0442\u043E\u0432\u043D\u0438\u0439. \u0429\u043E\u0431 \u043F\u0440\u0438\u0431\u0440\u0430\u0442\u0438 \u0439\u043E\u0433\u043E \u0437 \u043F\u0440\u043E\u0434\u0430\u0436\u0443, \u0432\u0438\u043C\u043A\u043D\u0456\u0442\u044C \u043F\u0435\u0440\u0435\u043C\u0438\u043A\u0430\u0447." }) : !row.active ? /* @__PURE__ */ jsx8("p", { className: "mt-1.5 text-[11px] text-text-muted", children: "\u0422\u0430\u0440\u0438\u0444 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E: \u0446\u0435\u0439 \u0441\u0442\u0440\u043E\u043A \u043D\u0435 \u043F\u0440\u043E\u043F\u043E\u043D\u0443\u0454\u0442\u044C\u0441\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u044F\u043C, \u0446\u0456\u043D\u0430 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0430." }) : null
      ]
    }
  );
}

// src/services/productBannerApi.js
function readMeta(data) {
  return {
    now: data?.now || null,
    timezone: data?.timezone || "Europe/Kyiv",
    sizes: data?.sizes || PRODUCT_BANNER_SIZES
  };
}
function write2(method, path, body) {
  return apiRequest(path, {
    method,
    headers: { ...authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {})
  });
}
async function getAdminProductBanners() {
  const data = await apiRequest("/admin/product-banners", { headers: authHeader() });
  return {
    ...readMeta(data),
    banners: (Array.isArray(data?.banners) ? data.banners : []).map(normalizeProductBanner),
    counts: data?.counts || { active: 0, scheduled: 0, disabled: 0, expired: 0 },
    liveBannerId: data?.liveBannerId || null,
    terms: Array.isArray(data?.terms) ? data.terms : [],
    updatedAt: data?.updatedAt || null
  };
}
async function createProductBanner(input) {
  const data = await write2("POST", "/admin/product-banners", input);
  return getAdminProductBannersAfter(data);
}
async function updateProductBanner(id, changes) {
  const data = await write2("PATCH", `/admin/product-banners/${encodeURIComponent(id)}`, changes);
  return getAdminProductBannersAfter(data);
}
async function setProductBannerEnabled(id, enabled) {
  return updateProductBanner(id, { enabled: Boolean(enabled) });
}
async function deleteProductBanner(id) {
  const data = await write2("DELETE", `/admin/product-banners/${encodeURIComponent(id)}`);
  return getAdminProductBannersAfter(data);
}
function getAdminProductBannersAfter(data) {
  if (!Array.isArray(data?.banners)) return getAdminProductBanners();
  return {
    ...readMeta(data),
    banners: data.banners.map(normalizeProductBanner),
    counts: data?.counts || { active: 0, scheduled: 0, disabled: 0, expired: 0 },
    liveBannerId: data?.liveBannerId || null,
    terms: Array.isArray(data?.terms) ? data.terms : [],
    updatedAt: data?.updatedAt || null
  };
}

// src/features/admin/ProductBannerPanel.jsx
import { jsx as jsx9, jsxs as jsxs8 } from "react/jsx-runtime";
var CARD2 = "rounded-2xl border border-line bg-surface";
var DAY3 = 24 * 60 * 60 * 1e3;
var INPUT2 = "w-full rounded-lg border border-text-muted/25 bg-bg px-3 py-2 text-sm text-text outline-none transition-colors focus:border-accent focus:bg-surface";
var COUNTERS = [
  { key: "active", label: "\u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F", tone: "text-buy" },
  { key: "scheduled", label: "\u0437\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u043E", tone: "text-primary" },
  { key: "disabled", label: "\u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E", tone: "text-text-muted" },
  { key: "expired", label: "\u0442\u0435\u0440\u043C\u0456\u043D \u043C\u0438\u043D\u0443\u0432", tone: "text-danger" }
];
function Chip({ children, tone = "neutral" }) {
  return /* @__PURE__ */ jsx9(StatusChip, { tone, size: "xs", children });
}
function friendlyError(err) {
  const message = String(err?.message || "");
  const match = message.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/);
  if (match) return match[1];
  if (/\(401\)|Unauthorized/i.test(message)) {
    return "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u043F\u0430\u043D\u0435\u043B\u044C \u0449\u0435 \u0440\u0430\u0437, \u0449\u043E\u0431 \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0431\u0430\u043D\u0435\u0440.";
  }
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return "\u041D\u0435\u043C\u0430\u0454 \u0437\u0432\u2019\u044F\u0437\u043A\u0443 \u0456\u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C. \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0437\u2019\u0454\u0434\u043D\u0430\u043D\u043D\u044F \u0439 \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
  }
  return "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0431\u0430\u043D\u0435\u0440. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
}
function toLocalInput(value) {
  const time = timeOf2(value);
  const date = new Date(Number.isFinite(time) ? time : Date.now());
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
var localInputAfter = (days) => toLocalInput(Date.now() + Math.max(1, Number(days) || 1) * DAY3);
function toIsoMoment(value) {
  const time = timeOf2(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : value;
}
function draftFromBanner(banner) {
  return {
    id: banner.id,
    name: banner.name,
    imageDesktopUrl: banner.imageDesktopUrl,
    imageMobileUrl: banner.imageMobileUrl,
    linkUrl: banner.linkUrl,
    startsAt: toLocalInput(banner.startsAt),
    endsAt: toLocalInput(banner.endsAt),
    tariffDays: Number(banner.tariffDays) || 0,
    enabled: banner.enabled !== false,
    hasOrder: Boolean(banner.orderId),
    pricePaid: Number(banner.pricePaid) || 0
  };
}
function emptyDraft2(terms) {
  const offered = terms.length ? terms : [];
  const preferred = offered.find((term) => Number(term.days) === 7) || offered[0];
  const days = Number(preferred?.days) || 7;
  return {
    id: "",
    name: "",
    imageDesktopUrl: "",
    imageMobileUrl: "",
    linkUrl: "",
    startsAt: toLocalInput(Date.now()),
    endsAt: localInputAfter(days),
    tariffDays: days,
    enabled: true,
    hasOrder: false,
    pricePaid: 0
  };
}
function draftProblem(draft) {
  if (String(draft.name).trim().length < 2) return "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043D\u0430\u0437\u0432\u0443 \u0431\u0430\u043D\u0435\u0440\u0430 \u2014 \u0449\u043E\u043D\u0430\u0439\u043C\u0435\u043D\u0448\u0435 2 \u0441\u0438\u043C\u0432\u043E\u043B\u0438.";
  if (!draft.imageDesktopUrl) return "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0442\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0434\u043B\u044F \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0430 \u2014 1200 \xD7 200 px.";
  if (!String(draft.linkUrl).trim()) return "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F, \u043D\u0430 \u044F\u043A\u0435 \u0432\u0435\u0434\u0435 \u0431\u0430\u043D\u0435\u0440.";
  const end = timeOf2(draft.endsAt);
  if (!Number.isFinite(end)) return "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0434\u0430\u0442\u0443 \u0439 \u0447\u0430\u0441 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u043F\u043E\u043A\u0430\u0437\u0443.";
  const start = timeOf2(draft.startsAt);
  if (Number.isFinite(start) && end <= start) return "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u043F\u043E\u043A\u0430\u0437\u0443 \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u043F\u0456\u0437\u043D\u0456\u0448\u0435 \u0437\u0430 \u043F\u043E\u0447\u0430\u0442\u043E\u043A.";
  return "";
}
function ImageUpload({ label, shape, hint, value, onChange }) {
  const [uploading, setUploading] = useState4(false);
  const [error, setError] = useState4("");
  const size = PRODUCT_BANNER_SIZES[shape];
  const pick = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}` },
        body: form
      });
      if (!response.ok) throw new Error(`upload ${response.status}`);
      const data = await response.json();
      if (!data?.url) throw new Error("no url");
      onChange(data.url);
    } catch (err) {
      const message = String(err?.message || err);
      setError(
        /401|Unauthorized/.test(message) ? "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0449\u0435 \u0440\u0430\u0437, \u0449\u043E\u0431 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u0444\u0430\u0439\u043B." : "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u0444\u0430\u0439\u043B. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437."
      );
    }
    setUploading(false);
    event.target.value = "";
  };
  return /* @__PURE__ */ jsxs8("div", { className: "min-w-0", children: [
    /* @__PURE__ */ jsxs8("div", { className: "mb-1.5 flex items-baseline justify-between gap-2", children: [
      /* @__PURE__ */ jsx9("span", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: label }),
      /* @__PURE__ */ jsxs8("span", { className: "shrink-0 text-[10px] font-semibold tabular-nums text-text-muted", children: [
        size.width,
        " \xD7 ",
        size.height,
        " px"
      ] })
    ] }),
    /* @__PURE__ */ jsx9(
      "div",
      {
        className: "overflow-hidden rounded-lg border border-line bg-bg",
        style: { aspectRatio: `${size.width} / ${size.height}` },
        children: value ? /* @__PURE__ */ jsx9(
          "img",
          {
            src: value,
            alt: "",
            width: size.width,
            height: size.height,
            className: "h-full w-full object-cover"
          }
        ) : /* @__PURE__ */ jsx9("div", { className: "flex h-full w-full items-center justify-center border border-dashed border-primary/30 bg-primary/[0.04] px-3 text-center text-[11px] font-semibold text-primary", children: "\u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u043D\u0435 \u0432\u0438\u0431\u0440\u0430\u043D\u043E" })
      }
    ),
    /* @__PURE__ */ jsxs8("div", { className: "mt-2 flex flex-wrap items-center gap-2", children: [
      /* @__PURE__ */ jsxs8(
        "label",
        {
          className: `inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary/35 bg-primary/5 px-2.5 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-primary/10 ${uploading ? "cursor-wait opacity-60" : ""}`,
          children: [
            uploading ? "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F\u2026" : value ? "\u0417\u0430\u043C\u0456\u043D\u0438\u0442\u0438" : "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438",
            /* @__PURE__ */ jsx9(
              "input",
              {
                type: "file",
                accept: "image/*",
                onChange: pick,
                disabled: uploading,
                className: "hidden"
              }
            )
          ]
        }
      ),
      value ? /* @__PURE__ */ jsx9(
        "button",
        {
          type: "button",
          onClick: () => onChange(""),
          className: "text-xs font-semibold text-text-muted transition-colors hover:text-danger",
          children: "\u041F\u0440\u0438\u0431\u0440\u0430\u0442\u0438"
        }
      ) : null
    ] }),
    /* @__PURE__ */ jsx9(
      "input",
      {
        value: value || "",
        onChange: (event) => onChange(event.target.value),
        placeholder: "\u0430\u0431\u043E \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F https://\u2026",
        className: `${INPUT2} mt-2 text-xs`
      }
    ),
    error ? /* @__PURE__ */ jsx9("p", { className: "mt-1 text-[11px] font-semibold text-danger", children: error }) : null,
    hint ? /* @__PURE__ */ jsx9("p", { className: "mt-1 text-[10px] leading-snug text-text-muted", children: hint }) : null
  ] });
}
function ProductBannerPanel({ initialStore = null, initialDraft = null }) {
  const [store, setStore] = useState4(initialStore);
  const [loading, setLoading] = useState4(!initialStore);
  const [loadError, setLoadError] = useState4("");
  const [draft, setDraft] = useState4(
    () => initialDraft ? { ...emptyDraft2(initialStore?.terms || []), ...initialDraft } : null
  );
  const [saving, setSaving] = useState4(false);
  const [formError, setFormError] = useState4("");
  const [busyId, setBusyId] = useState4("");
  const [notice, setNotice] = useState4("");
  const [confirmId, setConfirmId] = useState4("");
  const terms = useMemo3(() => Array.isArray(store?.terms) ? store.terms : [], [store]);
  const load = useCallback3(async () => {
    setLoadError("");
    try {
      setStore(await getAdminProductBanners());
    } catch (err) {
      setLoadError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect3(() => {
    load();
  }, [load]);
  const banners = store?.banners || [];
  const counts = store?.counts || { active: 0, scheduled: 0, disabled: 0, expired: 0 };
  const liveId = store?.liveBannerId || null;
  const startNew = () => {
    setDraft(emptyDraft2(terms));
    setFormError("");
    setNotice("");
    setConfirmId("");
  };
  const startEdit = (banner) => {
    setDraft(draftFromBanner(banner));
    setFormError("");
    setNotice("");
    setConfirmId("");
  };
  const patchDraft = (changes) => setDraft((current) => ({ ...current, ...changes }));
  const applyTerm = (days) => {
    const whole2 = Math.max(0, Math.round(Number(days) || 0));
    if (!whole2) {
      patchDraft({ tariffDays: 0 });
      return;
    }
    patchDraft({ tariffDays: whole2, endsAt: localInputAfter(whole2) });
  };
  const save = async () => {
    if (!draft) return;
    const problem = draftProblem(draft);
    if (problem) {
      setFormError(problem);
      return;
    }
    setSaving(true);
    setFormError("");
    setNotice("");
    const payload = {
      name: String(draft.name).trim(),
      imageDesktopUrl: draft.imageDesktopUrl,
      imageMobileUrl: draft.imageMobileUrl,
      linkUrl: String(draft.linkUrl).trim(),
      startsAt: toIsoMoment(draft.startsAt),
      endsAt: toIsoMoment(draft.endsAt),
      tariffDays: Number(draft.tariffDays) || 0,
      pricePaid: Number(draft.pricePaid) || 0,
      enabled: Boolean(draft.enabled)
    };
    try {
      const next = draft.id ? await updateProductBanner(draft.id, payload) : await createProductBanner(payload);
      setStore(next);
      setNotice(draft.id ? "\u0417\u043C\u0456\u043D\u0438 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E." : "\u0411\u0430\u043D\u0435\u0440 \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u043E.");
      setDraft(null);
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  };
  const toggle = async (banner) => {
    setBusyId(banner.id);
    setNotice("");
    try {
      setStore(await setProductBannerEnabled(banner.id, !banner.enabled));
      setNotice(banner.enabled ? "\u041F\u043E\u043A\u0430\u0437 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u2014 \u0441\u0442\u0440\u043E\u043A \u0431\u0430\u043D\u0435\u0440\u0430 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E." : "\u041F\u043E\u043A\u0430\u0437 \u0443\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u043E.");
    } catch (err) {
      setNotice(friendlyError(err));
    } finally {
      setBusyId("");
    }
  };
  const remove2 = async (banner) => {
    setBusyId(banner.id);
    setNotice("");
    try {
      setStore(await deleteProductBanner(banner.id));
      setNotice("\u0411\u0430\u043D\u0435\u0440 \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E.");
      setConfirmId("");
      if (draft?.id === banner.id) setDraft(null);
    } catch (err) {
      setNotice(friendlyError(err));
    } finally {
      setBusyId("");
    }
  };
  const previewStatus = draft ? productBannerStatus(draft) : "disabled";
  const previewDaysLeft = draft ? productBannerDaysLeft(draft) : 0;
  return /* @__PURE__ */ jsxs8("div", { className: "space-y-4", children: [
    notice ? /* @__PURE__ */ jsxs8("div", { className: "flex items-start justify-between gap-3 rounded-xl border border-buy/25 bg-buy/[0.07] px-3.5 py-2.5", children: [
      /* @__PURE__ */ jsx9("p", { className: "text-xs font-semibold leading-snug text-buy", children: notice }),
      /* @__PURE__ */ jsx9(
        "button",
        {
          type: "button",
          onClick: () => setNotice(""),
          className: "shrink-0 text-xs font-bold text-buy/70 transition-colors hover:text-buy",
          "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438 \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u043D\u044F",
          children: "\u2715"
        }
      )
    ] }) : null,
    loadError ? /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5", children: [
      /* @__PURE__ */ jsx9("p", { className: "text-xs font-semibold leading-snug text-danger", children: loadError }),
      /* @__PURE__ */ jsx9(
        "button",
        {
          type: "button",
          onClick: load,
          className: "shrink-0 rounded-lg border border-danger/30 bg-surface px-2.5 py-1 text-xs font-bold text-danger transition-colors hover:bg-danger/15",
          children: "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437"
        }
      )
    ] }) : null,
    /* @__PURE__ */ jsxs8("section", { className: CARD2, children: [
      /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5", children: [
        /* @__PURE__ */ jsxs8("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx9("h2", { className: "font-serif text-base font-bold text-text", children: "\u041C\u0456\u0441\u0446\u0435 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F" }),
          /* @__PURE__ */ jsx9("p", { className: "mt-0.5 max-w-2xl text-xs leading-relaxed text-text-muted", children: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0430 \u0441\u043C\u0443\u0433\u0430 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u2014 \u043F\u0435\u0440\u0435\u0434 \u0431\u043B\u043E\u043A\u043E\u043C \xAB\u0406\u043D\u0448\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044F\xBB. 1200 \xD7 200 px \u043D\u0430 \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0456, 600 \xD7 300 px \u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456. \u041A\u043E\u043B\u0438 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0431\u0430\u043D\u0435\u0440\u0430 \u043D\u0435\u043C\u0430\u0454, \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0456\u0447\u043E\u0433\u043E." })
        ] }),
        /* @__PURE__ */ jsxs8(
          "button",
          {
            type: "button",
            onClick: startNew,
            className: "inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary/35 bg-gradient-to-r from-gold to-primary px-3 py-2 text-xs font-extrabold text-white shadow-sm shadow-primary/25 transition-transform hover:-translate-y-0.5 hover:brightness-105",
            children: [
              /* @__PURE__ */ jsx9(AdminIcon, { paths: ICONS.topBanner, className: "h-3.5 w-3.5" }),
              "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0431\u0430\u043D\u0435\u0440"
            ]
          }
        )
      ] }),
      /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 sm:px-5", children: [
        COUNTERS.map((counter) => /* @__PURE__ */ jsxs8("span", { className: "inline-flex items-baseline gap-1.5", children: [
          /* @__PURE__ */ jsx9("span", { className: `text-sm font-extrabold tabular-nums ${counter.tone}`, children: counts[counter.key] || 0 }),
          /* @__PURE__ */ jsx9("span", { className: "text-[11px] text-text-muted", children: counter.label })
        ] }, counter.key)),
        /* @__PURE__ */ jsx9("span", { className: "ml-auto text-[11px] text-text-muted", children: liveId ? "\u0417\u0430\u0440\u0430\u0437 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C \u0434\u0456\u0454 \u043E\u0434\u0438\u043D \u0431\u0430\u043D\u0435\u0440" : "\u0417\u0430\u0440\u0430\u0437 \u043C\u0456\u0441\u0446\u0435 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043F\u043E\u0440\u043E\u0436\u043D\u0454" })
      ] })
    ] }),
    /* @__PURE__ */ jsxs8("section", { className: CARD2, children: [
      /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5", children: [
        /* @__PURE__ */ jsx9("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u0421\u0442\u0440\u043E\u043A\u0438 \u0439 \u0446\u0456\u043D\u0438" }),
        /* @__PURE__ */ jsx9(
          Link3,
          {
            to: adsPath("prices"),
            className: "text-[11px] font-bold text-primary transition-colors hover:underline",
            children: "\u0417\u043C\u0456\u043D\u0438\u0442\u0438 \u0432 \xAB\u0426\u0456\u043D\u0438 \u0442\u0430 \u0442\u0430\u0440\u0438\u0444\u0438\xBB \u2192"
          }
        )
      ] }),
      /* @__PURE__ */ jsx9("div", { className: "flex flex-wrap gap-1.5 px-4 pb-3 sm:px-5", children: terms.length ? terms.map((term) => /* @__PURE__ */ jsxs8(
        "span",
        {
          className: "inline-flex items-center gap-1.5 rounded-lg border border-line bg-bg px-2 py-1 text-[11px] font-semibold text-text",
          children: [
            dayLabel(term.days),
            /* @__PURE__ */ jsx9("span", { className: "tabular-nums text-primary", children: money(term.price) })
          ]
        },
        term.days
      )) : /* @__PURE__ */ jsx9("p", { className: "text-[11px] leading-snug text-text-muted", children: "\u0423 \u0446\u0456\u043D\u043D\u0438\u043A\u0443 \u043D\u0435\u043C\u0430\u0454 \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u0432\u0456\u0434\u043A\u0440\u0438\u0442\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0443 \u0434\u043B\u044F \xAB\u0442\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440\u0430\xBB \u2014 \u0432\u0456\u0434\u043A\u0440\u0438\u0439\u0442\u0435 \xAB\u0426\u0456\u043D\u0438 \u0442\u0430 \u0442\u0430\u0440\u0438\u0444\u0438\xBB, \u0449\u043E\u0431 \u0457\u0445 \u043F\u0440\u043E\u0434\u0430\u0432\u0430\u0442\u0438." }) })
    ] }),
    draft ? /* @__PURE__ */ jsxs8("section", { className: CARD2, children: [
      /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5", children: [
        /* @__PURE__ */ jsxs8("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx9("h2", { className: "font-serif text-base font-bold text-text", children: draft.id ? "\u0420\u0435\u0434\u0430\u0433\u0443\u0432\u0430\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440\u0430" : "\u041D\u043E\u0432\u0438\u0439 \u0431\u0430\u043D\u0435\u0440" }),
          /* @__PURE__ */ jsx9("p", { className: "mt-0.5 text-xs text-text-muted", children: "\u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0434\u043B\u044F \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0430 \u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u0435. \u0414\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 \u2014 \u043E\u043A\u0440\u0435\u043C\u0435, \u0437\u0430 \u0431\u0430\u0436\u0430\u043D\u043D\u044F\u043C." })
        ] }),
        /* @__PURE__ */ jsx9(
          "button",
          {
            type: "button",
            onClick: () => {
              setDraft(null);
              setFormError("");
            },
            className: "shrink-0 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-text-muted transition-colors hover:border-text/25 hover:text-text",
            children: "\u0417\u0430\u043A\u0440\u0438\u0442\u0438"
          }
        )
      ] }),
      /* @__PURE__ */ jsxs8("div", { className: "grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]", children: [
        /* @__PURE__ */ jsxs8("div", { className: "min-w-0 space-y-4", children: [
          /* @__PURE__ */ jsxs8("div", { children: [
            /* @__PURE__ */ jsx9("label", { className: "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u041D\u0430\u0437\u0432\u0430 \u0431\u0430\u043D\u0435\u0440\u0430" }),
            /* @__PURE__ */ jsx9(
              "input",
              {
                value: draft.name,
                onChange: (event) => patchDraft({ name: event.target.value }),
                placeholder: "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434: \u0417\u043D\u0438\u0436\u043A\u0430 \u043D\u0430 \u043F\u0430\u043B\u0435\u0442\u0438 \u0434\u043E \u043A\u0456\u043D\u0446\u044F \u0442\u0438\u0436\u043D\u044F",
                className: INPUT2
              }
            )
          ] }),
          /* @__PURE__ */ jsxs8("div", { className: "grid gap-4 sm:grid-cols-2", children: [
            /* @__PURE__ */ jsx9(
              ImageUpload,
              {
                label: "\u041A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440",
                shape: "desktop",
                hint: "\u041E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u0435. \u0428\u0438\u0440\u043E\u043A\u0430 \u0441\u043C\u0443\u0433\u0430 \u2014 \u0432\u0438\u0434\u043D\u043E \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F.",
                value: draft.imageDesktopUrl,
                onChange: (url) => patchDraft({ imageDesktopUrl: url })
              }
            ),
            /* @__PURE__ */ jsx9(
              ImageUpload,
              {
                label: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D",
                shape: "mobile",
                hint: "\u0417\u0430 \u0431\u0430\u0436\u0430\u043D\u043D\u044F\u043C. \u0411\u0435\u0437 \u043D\u044C\u043E\u0433\u043E \u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0448\u0438\u0440\u043E\u043A\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F.",
                value: draft.imageMobileUrl,
                onChange: (url) => patchDraft({ imageMobileUrl: url })
              }
            )
          ] }),
          /* @__PURE__ */ jsxs8("div", { children: [
            /* @__PURE__ */ jsx9("label", { className: "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u043F\u0435\u0440\u0435\u0445\u043E\u0434\u0443" }),
            /* @__PURE__ */ jsx9(
              "input",
              {
                value: draft.linkUrl,
                onChange: (event) => patchDraft({ linkUrl: event.target.value }),
                placeholder: "https://\u2026 \u0430\u0431\u043E /catalog/electronics",
                className: INPUT2
              }
            )
          ] }),
          /* @__PURE__ */ jsxs8("div", { className: "grid gap-3 sm:grid-cols-2", children: [
            /* @__PURE__ */ jsxs8("div", { children: [
              /* @__PURE__ */ jsx9("label", { className: "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u0447\u0430\u0442\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443" }),
              /* @__PURE__ */ jsx9(
                "input",
                {
                  type: "datetime-local",
                  value: draft.startsAt,
                  onChange: (event) => patchDraft({ startsAt: event.target.value }),
                  className: INPUT2
                }
              )
            ] }),
            /* @__PURE__ */ jsxs8("div", { children: [
              /* @__PURE__ */ jsx9("label", { className: "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u043F\u043E\u043A\u0430\u0437\u0443" }),
              /* @__PURE__ */ jsx9(
                "input",
                {
                  type: "datetime-local",
                  value: draft.endsAt,
                  onChange: (event) => patchDraft({ endsAt: event.target.value }),
                  className: INPUT2
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ jsxs8("div", { children: [
            /* @__PURE__ */ jsx9("label", { className: "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u0421\u0442\u0440\u043E\u043A \u0437\u0430 \u0446\u0456\u043D\u043D\u0438\u043A\u043E\u043C" }),
            /* @__PURE__ */ jsxs8(
              "select",
              {
                value: String(draft.tariffDays || 0),
                onChange: (event) => applyTerm(event.target.value),
                className: INPUT2,
                children: [
                  /* @__PURE__ */ jsx9("option", { value: "0", children: "\u0421\u0432\u0456\u0439 \u0441\u0442\u0440\u043E\u043A (\u043D\u0435 \u0437 \u0446\u0456\u043D\u043D\u0438\u043A\u0430)" }),
                  terms.map((term) => /* @__PURE__ */ jsxs8("option", { value: String(term.days), children: [
                    dayLabel(term.days),
                    " \u2014 ",
                    money(term.price)
                  ] }, term.days))
                ]
              }
            ),
            /* @__PURE__ */ jsx9("p", { className: "mt-1 text-[10px] leading-snug text-text-muted", children: "\u0412\u0438\u0431\u0456\u0440 \u0441\u0442\u0440\u043E\u043A\u0443 \u043F\u0456\u0434\u0441\u0442\u0430\u0432\u043B\u044F\u0454 \u0434\u0430\u0442\u0443 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F. \u0426\u0456\u043D\u0438 \u0442\u0443\u0442 \u043B\u0438\u0448\u0435 \u0447\u0438\u0442\u0430\u044E\u0442\u044C\u0441\u044F \u2014 \u0437\u043C\u0456\u043D\u044E\u044E\u0442\u044C\u0441\u044F \u0432\u043E\u043D\u0438 \u0432 \xAB\u0426\u0456\u043D\u0438 \u0442\u0430 \u0442\u0430\u0440\u0438\u0444\u0438\xBB." })
          ] }),
          /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center gap-3 rounded-xl border border-line bg-bg px-3 py-2.5", children: [
            /* @__PURE__ */ jsx9(
              ToggleSwitch,
              {
                checked: draft.enabled,
                onChange: (next) => patchDraft({ enabled: next }),
                label: "\u041F\u043E\u043A\u0430\u0437 \u0431\u0430\u043D\u0435\u0440\u0430",
                onText: "\u041F\u043E\u043A\u0430\u0437 \u0443\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u043E",
                offText: "\u041F\u043E\u043A\u0430\u0437 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E"
              }
            ),
            /* @__PURE__ */ jsx9("p", { className: "min-w-0 flex-1 text-[11px] leading-snug text-text-muted", children: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u0438\u0439 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430\u0432\u0456\u0442\u044C \u0443 \u043C\u0435\u0436\u0430\u0445 \u0441\u0442\u0440\u043E\u043A\u0443. \u0421\u0442\u0440\u043E\u043A \u043F\u0440\u0438 \u0446\u044C\u043E\u043C\u0443 \u043D\u0435 \u0432\u0442\u0440\u0430\u0447\u0430\u0454\u0442\u044C\u0441\u044F." })
          ] }),
          formError ? /* @__PURE__ */ jsx9("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold leading-snug text-danger", children: formError }) : null,
          /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center gap-2", children: [
            /* @__PURE__ */ jsx9(
              "button",
              {
                type: "button",
                onClick: save,
                disabled: saving,
                className: "inline-flex items-center gap-1.5 rounded-lg border border-primary/35 bg-gradient-to-r from-gold to-primary px-3.5 py-2 text-xs font-extrabold text-white shadow-sm shadow-primary/25 transition-transform hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60",
                children: saving ? "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043D\u044F\u2026" : draft.id ? "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438" : "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0431\u0430\u043D\u0435\u0440"
              }
            ),
            /* @__PURE__ */ jsx9(
              "button",
              {
                type: "button",
                onClick: () => {
                  setDraft(null);
                  setFormError("");
                },
                className: "rounded-lg border border-line bg-surface px-3 py-2 text-xs font-bold text-text-muted transition-colors hover:border-text/25 hover:text-text",
                children: "\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438"
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ jsx9("div", { className: "min-w-0", children: /* @__PURE__ */ jsx9(
          ProductBannerPreview,
          {
            banner: draft,
            status: previewStatus,
            statusLabel: PRODUCT_BANNER_STATUS_LABELS[previewStatus],
            daysLeft: previewDaysLeft,
            endsAtLabel: formatKyivDateTime(draft.endsAt)
          }
        ) })
      ] })
    ] }) : null,
    /* @__PURE__ */ jsxs8("section", { className: CARD2, children: [
      /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5", children: [
        /* @__PURE__ */ jsxs8("h2", { className: "font-serif text-base font-bold text-text", children: [
          "\u0411\u0430\u043D\u0435\u0440\u0438",
          " ",
          /* @__PURE__ */ jsxs8("span", { className: "text-text-muted", children: [
            "\xB7 ",
            banners.length,
            " ",
            plural(banners.length, "\u0437\u0430\u043F\u0438\u0441", "\u0437\u0430\u043F\u0438\u0441\u0438", "\u0437\u0430\u043F\u0438\u0441\u0456\u0432")
          ] })
        ] }),
        /* @__PURE__ */ jsx9("p", { className: "text-[11px] text-text-muted", children: store?.now ? `\u0421\u0442\u0430\u043D \u043D\u0430 ${formatKyivDateTime(store.now)}` : "\u0421\u0442\u0430\u043D \u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043E" })
      ] }),
      loading ? /* @__PURE__ */ jsx9("p", { className: "px-4 py-6 text-sm text-text-muted sm:px-5", children: "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F\u2026" }) : banners.length ? /* @__PURE__ */ jsx9("ul", { className: "divide-y divide-line", children: banners.map((banner) => {
        const status = productBannerStatus(banner);
        const daysLeft = productBannerDaysLeft(banner);
        const busy = busyId === banner.id;
        return /* @__PURE__ */ jsx9("li", { className: "px-4 py-3.5 sm:px-5", children: /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-start gap-3", children: [
          /* @__PURE__ */ jsx9("div", { className: "w-36 shrink-0 overflow-hidden rounded-lg border border-line bg-bg", children: banner.imageDesktopUrl ? /* @__PURE__ */ jsx9(
            "img",
            {
              src: banner.imageDesktopUrl,
              alt: "",
              width: PRODUCT_BANNER_SIZES.desktop.width,
              height: PRODUCT_BANNER_SIZES.desktop.height,
              loading: "lazy",
              className: "aspect-[6/1] h-full w-full object-cover"
            }
          ) : /* @__PURE__ */ jsx9("div", { className: "grid aspect-[6/1] place-items-center text-[10px] font-semibold text-text-muted", children: "\u0431\u0435\u0437 \u0444\u043E\u0442\u043E" }) }),
          /* @__PURE__ */ jsxs8("div", { className: "min-w-0 flex-1", children: [
            /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center gap-1.5", children: [
              /* @__PURE__ */ jsx9("h3", { className: "text-sm font-bold leading-tight text-text", children: banner.name || "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0438" }),
              /* @__PURE__ */ jsx9(
                Chip,
                {
                  tone: status === "active" ? "buy" : status === "expired" ? "danger" : status === "scheduled" ? "gold" : "neutral",
                  children: PRODUCT_BANNER_STATUS_LABELS[status]
                }
              ),
              liveId === banner.id ? /* @__PURE__ */ jsx9(Chip, { tone: "gold", children: "\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456" }) : null
            ] }),
            /* @__PURE__ */ jsxs8("p", { className: "mt-1 text-[11px] leading-snug text-text-muted", children: [
              "\u0421\u0442\u0440\u043E\u043A: ",
              formatKyivDateTime(banner.startsAt) || "\u0437\u0430\u0440\u0430\u0437",
              " \u2014",
              " ",
              formatKyivDateTime(banner.endsAt) || "\u2014",
              status === "active" && daysLeft > 0 ? ` \xB7 \u043B\u0438\u0448\u0438\u043B\u043E\u0441\u044C ${daysLeft} ${plural(daysLeft, "\u0434\u0435\u043D\u044C", "\u0434\u043D\u0456", "\u0434\u043D\u0456\u0432")}` : "",
              status === "expired" ? " \xB7 \u0441\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432" : ""
            ] }),
            /* @__PURE__ */ jsxs8("p", { className: "mt-0.5 break-all text-[11px] text-text-muted", children: [
              "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F: ",
              banner.linkUrl || "\u2014"
            ] }),
            /* @__PURE__ */ jsxs8("div", { className: "mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-text-muted", children: [
              /* @__PURE__ */ jsx9("span", { children: banner.imageMobileUrl ? "\u0454 \u043E\u043A\u0440\u0435\u043C\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0434\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430" : "\u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456 \u2014 \u0448\u0438\u0440\u043E\u043A\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F" }),
              banner.pricePaid > 0 ? /* @__PURE__ */ jsxs8("span", { className: "font-semibold text-primary", children: [
                "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u043E ",
                money(banner.pricePaid)
              ] }) : null,
              banner.orderId ? /* @__PURE__ */ jsxs8("span", { children: [
                "\u0437 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u2116",
                banner.orderId
              ] }) : null
            ] })
          ] }),
          /* @__PURE__ */ jsxs8("div", { className: "flex shrink-0 flex-col items-end gap-2", children: [
            /* @__PURE__ */ jsx9(
              ToggleSwitch,
              {
                checked: banner.enabled,
                onChange: () => toggle(banner),
                label: banner.enabled ? "\u0412\u0438\u043C\u043A\u043D\u0443\u0442\u0438 \u043F\u043E\u043A\u0430\u0437" : "\u0423\u0432\u0456\u043C\u043A\u043D\u0443\u0442\u0438 \u043F\u043E\u043A\u0430\u0437",
                disabled: busy,
                size: "sm"
              }
            ),
            /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center justify-end gap-1.5", children: [
              /* @__PURE__ */ jsx9(
                "button",
                {
                  type: "button",
                  onClick: () => startEdit(banner),
                  className: "rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                  children: "\u0420\u0435\u0434\u0430\u0433\u0443\u0432\u0430\u0442\u0438"
                }
              ),
              banner.orderId ? /* @__PURE__ */ jsx9("span", { className: "rounded-lg border border-line bg-bg px-2 py-1 text-[10px] text-text-muted", children: "\u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u2014 \u043B\u0438\u0448\u0435 \u0432\u0438\u043C\u043A\u043D\u0443\u0442\u0438" }) : confirmId === banner.id ? /* @__PURE__ */ jsxs8("span", { className: "inline-flex items-center gap-1", children: [
                /* @__PURE__ */ jsx9(
                  "button",
                  {
                    type: "button",
                    onClick: () => remove2(banner),
                    disabled: busy,
                    className: "rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1 text-[11px] font-bold text-danger transition-colors hover:bg-danger/15 disabled:opacity-60",
                    children: busy ? "\u2026" : "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438"
                  }
                ),
                /* @__PURE__ */ jsx9(
                  "button",
                  {
                    type: "button",
                    onClick: () => setConfirmId(""),
                    className: "rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text-muted transition-colors hover:text-text",
                    children: "\u041D\u0456"
                  }
                )
              ] }) : /* @__PURE__ */ jsx9(
                "button",
                {
                  type: "button",
                  onClick: () => setConfirmId(banner.id),
                  className: "rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-danger/30 hover:bg-danger/10 hover:text-danger",
                  children: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438"
                }
              )
            ] })
          ] })
        ] }) }, banner.id);
      }) }) : /* @__PURE__ */ jsxs8("div", { className: "px-4 py-8 text-center sm:px-5", children: [
        /* @__PURE__ */ jsx9("span", { className: "mx-auto grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary", children: /* @__PURE__ */ jsx9(AdminIcon, { paths: ICONS.topBanner, className: "h-5 w-5" }) }),
        /* @__PURE__ */ jsx9("p", { className: "mt-2.5 text-sm font-bold text-text", children: "\u0411\u0430\u043D\u0435\u0440\u0456\u0432 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454" }),
        /* @__PURE__ */ jsx9("p", { className: "mx-auto mt-1 max-w-md text-xs leading-relaxed text-text-muted", children: "\u041F\u043E\u043A\u0438 \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u0431\u0430\u043D\u0435\u0440\u0430 \u043D\u0435 \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u043E, \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430\u0445 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u043E\u0433\u043E \u0431\u043B\u043E\u043A\u0443 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0456 \u0446\u0435 \u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u043E: \u043F\u043E\u0440\u043E\u0436\u043D\u044C\u043E\u0457 \u0440\u0430\u043C\u043A\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435 \u0431\u0443\u0434\u0435." }),
        /* @__PURE__ */ jsx9(
          "button",
          {
            type: "button",
            onClick: startNew,
            className: "mt-3 inline-flex items-center gap-1.5 rounded-lg border border-primary/35 bg-primary/5 px-3 py-1.5 text-xs font-extrabold text-primary transition-colors hover:bg-primary/10",
            children: "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u043F\u0435\u0440\u0448\u0438\u0439 \u0431\u0430\u043D\u0435\u0440"
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ jsx9("p", { className: "text-[11px] leading-relaxed text-text-muted", children: "\u0421\u0442\u0440\u043E\u043A \u0431\u0430\u043D\u0435\u0440\u0430 \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0437\u0430 \u0433\u043E\u0434\u0438\u043D\u043D\u0438\u043A\u043E\u043C: \u043A\u043E\u043B\u0438 \u0432\u0456\u043D \u043C\u0438\u043D\u0430\u0454, \u0431\u0430\u043D\u0435\u0440 \u0437\u043D\u0438\u043A\u0430\u0454 \u0437\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043E\u043A \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C \u0441\u0430\u043C. \u041A\u0443\u043F\u0456\u0432\u043B\u044F \u0431\u0430\u043D\u0435\u0440\u0430 \u043F\u043E\u043A\u0443\u043F\u0446\u044F\u043C\u0438 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u043D\u0430\u0441\u0442\u0443\u043F\u043D\u0438\u043C \u043A\u0440\u043E\u043A\u043E\u043C \u2014 \u0442\u0443\u0442 \u0439\u043E\u0433\u043E \u043F\u043E\u043A\u0438 \u0441\u0442\u0432\u043E\u0440\u044E\u0454 \u0432\u043B\u0430\u0441\u043D\u0438\u043A." })
  ] });
}

// src/features/admin/ResourceList.jsx
import { useEffect as useEffect7, useMemo as useMemo4, useState as useState8 } from "react";
import { Link as Link4, useNavigate, useParams } from "react-router-dom";

// src/components/ui/PresenceBadge.jsx
import { useEffect as useEffect4, useState as useState5 } from "react";

// src/lib/format.js
function formatDateTimeUk(value) {
  if (!value) return "\u2014";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}
function formatDateUk(value) {
  if (!value) return "\u2014";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function relativeTimeUk(value) {
  if (!value) return "\u043D\u0456\u043A\u043E\u043B\u0438";
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return String(value);
  const seconds = Math.max(0, Math.round((Date.now() - time) / 1e3));
  if (seconds < 60) return "\u0449\u043E\u0439\u043D\u043E";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} \u0445\u0432 \u0442\u043E\u043C\u0443`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} \u0433\u043E\u0434 \u0442\u043E\u043C\u0443`;
  const days = Math.round(hours / 24);
  if (days === 1) return "\u0443\u0447\u043E\u0440\u0430";
  if (days < 7) return `${days} \u0434\u043D \u0442\u043E\u043C\u0443`;
  return formatDateUk(value);
}
var ONLINE_WINDOW_MS = 2 * 60 * 1e3;
function isOnlineNow(row) {
  const last = row?.lastSeenAt ? new Date(row.lastSeenAt).getTime() : 0;
  if (last) return Date.now() - last < ONLINE_WINDOW_MS;
  return Boolean(row?.isOnline);
}

// src/components/ui/PresenceBadge.jsx
import { jsx as jsx10, jsxs as jsxs9 } from "react/jsx-runtime";
var TICK_MS = 2e4;
function PresenceBadge({
  lastSeenAt,
  isOnline,
  size = "sm",
  showExact = false,
  className = ""
}) {
  const [, setTick] = useState5(0);
  useEffect4(() => {
    const timer = setInterval(() => setTick((value) => value + 1), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  const online = isOnlineNow({ lastSeenAt, isOnline });
  const seen = Boolean(lastSeenAt);
  const label = online ? "\u041D\u0430 \u0441\u0430\u0439\u0442\u0456" : seen ? `\u0411\u0443\u0432(\u043B\u0430) ${relativeTimeUk(lastSeenAt)}` : "\u0429\u0435 \u043D\u0435 \u0437\u0430\u0445\u043E\u0434\u0438\u0432(\u043B\u0430)";
  const sizing = size === "md" ? "px-3 py-1.5 text-xs" : "px-2.5 py-1 text-[11px]";
  const tone = online ? "border-buy/30 bg-buy/10 text-buy" : seen ? "border-line bg-text-muted/5 text-text-muted" : "border-line bg-transparent text-text-muted/70";
  return /* @__PURE__ */ jsxs9(
    "span",
    {
      className: `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold ${sizing} ${tone} ${className}`,
      title: seen ? `\u041E\u0441\u0442\u0430\u043D\u043D\u0456\u0439 \u0440\u0430\u0437 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456: ${formatDateTimeUk(lastSeenAt)}` : "\u0429\u0435 \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u0440\u0430\u0437\u0443 \u043D\u0435 \u0437\u0430\u0445\u043E\u0434\u0438\u0432(\u043B\u0430) \u043D\u0430 \u0441\u0430\u0439\u0442",
      children: [
        /* @__PURE__ */ jsxs9("span", { className: "relative flex h-2 w-2 shrink-0", children: [
          online ? /* @__PURE__ */ jsx10("span", { className: "absolute inline-flex h-full w-full animate-ping rounded-full bg-buy opacity-70" }) : null,
          /* @__PURE__ */ jsx10(
            "span",
            {
              className: `relative inline-flex h-2 w-2 rounded-full ${online ? "bg-buy" : seen ? "bg-text-muted/50" : "bg-text-muted/30"}`
            }
          )
        ] }),
        label,
        showExact && seen ? /* @__PURE__ */ jsxs9("span", { className: "font-normal text-text-muted/80", children: [
          "\xB7 ",
          formatDateTimeUk(lastSeenAt)
        ] }) : null
      ]
    }
  );
}

// src/components/ui/PresenceAvatar.jsx
import { useEffect as useEffect5, useState as useState6 } from "react";

// src/lib/lastSeen.js
function presenceState(row) {
  if (isOnlineNow(row)) return "online";
  return row?.lastSeenAt ? "offline" : "never";
}
function lastSeenLabel(row) {
  const state = presenceState(row);
  if (state === "online") return "\u041D\u0430 \u0441\u0430\u0439\u0442\u0456";
  if (state === "offline") return `\u0411\u0443\u0432(\u043B\u0430) ${relativeTimeUk(row.lastSeenAt)}`;
  return "\u0429\u0435 \u043D\u0435 \u0437\u0430\u0445\u043E\u0434\u0438\u0432(\u043B\u0430)";
}
function initialsOf(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
}

// src/components/ui/PresenceAvatar.jsx
import { jsx as jsx11, jsxs as jsxs10 } from "react/jsx-runtime";
var TICK_MS2 = 2e4;
var SIZES2 = {
  xs: { box: "h-8 w-8", text: "text-[11px]", dot: "h-2.5 w-2.5", ring: "ring-2" },
  sm: { box: "h-10 w-10", text: "text-xs", dot: "h-3 w-3", ring: "ring-2" },
  md: { box: "h-12 w-12", text: "text-sm", dot: "h-3.5 w-3.5", ring: "ring-2" },
  lg: { box: "h-16 w-16", text: "text-lg", dot: "h-4 w-4", ring: "ring-[3px]" },
  xl: { box: "h-24 w-24", text: "text-2xl", dot: "h-5 w-5", ring: "ring-4" }
};
function PresenceAvatar({
  name,
  avatarUrl,
  lastSeenAt,
  isOnline,
  size = "md",
  className = "",
  ringClassName = "ring-surface",
  title
}) {
  const [, setTick] = useState6(0);
  useEffect5(() => {
    const timer = setInterval(() => setTick((value) => value + 1), TICK_MS2);
    return () => clearInterval(timer);
  }, []);
  const person = { name, lastSeenAt, isOnline };
  const state = presenceState(person);
  const sizing = SIZES2[size] || SIZES2.md;
  const dotTone = state === "online" ? "bg-buy shadow-[0_0_0_2px_rgba(27,107,74,0.25),0_0_10px_2px_rgba(27,107,74,0.55)]" : state === "offline" ? "bg-sold shadow-[0_0_0_2px_rgba(198,40,40,0.18)]" : "bg-text-muted/40";
  return /* @__PURE__ */ jsxs10(
    "span",
    {
      className: `relative inline-flex shrink-0 ${sizing.box} ${className}`,
      title: title || `${name || "\u041A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447"} \xB7 ${lastSeenLabel(person)}`,
      children: [
        /* @__PURE__ */ jsx11(
          "span",
          {
            className: `grid h-full w-full place-items-center overflow-hidden rounded-full bg-bg ${sizing.ring} ${ringClassName}`,
            children: avatarUrl ? /* @__PURE__ */ jsx11(
              "img",
              {
                src: avatarUrl,
                alt: name ? `\u0424\u043E\u0442\u043E: ${name}` : "\u0410\u0432\u0430\u0442\u0430\u0440",
                loading: "lazy",
                className: "h-full w-full object-cover"
              }
            ) : /* @__PURE__ */ jsx11("span", { className: `font-serif font-extrabold text-text-muted ${sizing.text}`, children: initialsOf(name) })
          }
        ),
        /* @__PURE__ */ jsxs10(
          "span",
          {
            className: `absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full ${sizing.dot}`,
            "aria-hidden": "true",
            children: [
              state === "online" ? /* @__PURE__ */ jsx11("span", { className: "absolute inline-flex h-full w-full animate-ping rounded-full bg-buy opacity-60" }) : null,
              /* @__PURE__ */ jsx11("span", { className: `relative inline-flex h-full w-full rounded-full border-2 border-surface ${dotTone}` })
            ]
          }
        ),
        /* @__PURE__ */ jsx11("span", { className: "sr-only", children: lastSeenLabel(person) })
      ]
    }
  );
}

// src/features/admin/useResource.js
import { useCallback as useCallback4, useEffect as useEffect6, useState as useState7 } from "react";
function useRelated(fields) {
  const [related, setRelated] = useState7({});
  useEffect6(() => {
    const sources = [...new Set((fields || []).filter((f) => f.type === "select" && f.from).map((f) => f.from))];
    if (!sources.length) return;
    let alive = true;
    Promise.all(sources.map((name) => list(name).catch(() => []))).then((results) => {
      if (!alive) return;
      setRelated(Object.fromEntries(sources.map((name, i) => [name, results[i]])));
    });
    return () => {
      alive = false;
    };
  }, [fields]);
  return related;
}
function useRecords(collection) {
  const [records, setRecords] = useState7([]);
  const [loading, setLoading] = useState7(true);
  const [error, setError] = useState7("");
  const reload = useCallback4(() => {
    setLoading(true);
    list(collection).then((rows) => {
      setRecords(Array.isArray(rows) ? rows : []);
      setError("");
    }).catch((err) => setError(String(err.message || err))).finally(() => setLoading(false));
  }, [collection]);
  useEffect6(reload, [reload]);
  return { records, loading, error, reload };
}

// src/features/admin/ResourceList.jsx
import { Fragment as Fragment2, jsx as jsx12, jsxs as jsxs11 } from "react/jsx-runtime";
var PAGE_SIZE = 20;
var PRESENCE_RESOURCES = /* @__PURE__ */ new Set(["users", "sellers"]);
var PRESENCE_FILTERS = [
  { value: "", label: "\u0423\u0441\u0456: \u043D\u0430 \u0441\u0430\u0439\u0442\u0456" },
  { value: "online", label: "\u0417\u0430\u0440\u0430\u0437 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456" },
  { value: "offline", label: "\u041D\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456" }
];
function Chevron() {
  return /* @__PURE__ */ jsx12(
    "svg",
    {
      width: "12",
      height: "12",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      className: "pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted",
      children: /* @__PURE__ */ jsx12("polyline", { points: "6 9 12 15 18 9" })
    }
  );
}
function Select({ value, onChange, options, label, className = "" }) {
  return /* @__PURE__ */ jsxs11("div", { className: `relative ${className}`, children: [
    /* @__PURE__ */ jsx12(
      "select",
      {
        value,
        onChange: (event) => onChange(event.target.value),
        "aria-label": label,
        className: "w-full cursor-pointer appearance-none rounded-lg border border-line bg-surface py-2 pl-3 pr-8 text-sm font-medium text-text outline-none transition-colors hover:border-primary/40 focus:border-primary focus:ring-2 focus:ring-primary/15",
        children: options.map((option) => /* @__PURE__ */ jsx12("option", { value: option.value, children: option.label }, option.value))
      }
    ),
    /* @__PURE__ */ jsx12(Chevron, {})
  ] });
}
function Chip2({ label, tone = "neutral" }) {
  return /* @__PURE__ */ jsx12(StatusChip, { tone: chipTone(tone), plain: true, children: label });
}
function Cell({ record, field, related }) {
  const value = record[field.name];
  if (field.type === "boolean") {
    const on = Boolean(value);
    return /* @__PURE__ */ jsx12(Chip2, { label: on ? field.onLabel || "\u0422\u0430\u043A" : field.offLabel || "\u041D\u0456", tone: on ? "done" : "muted" });
  }
  if (field.type === "select") {
    if (value == null || value === "") return /* @__PURE__ */ jsx12("span", { className: "text-text-muted", children: "\u2014" });
    if (Array.isArray(field.options)) {
      const match2 = field.options.find((o) => String(o.value ?? o.id) === String(value));
      const label = match2 ? String(match2.label ?? match2.value ?? value) : String(value);
      const tone = match2?.tone || STATUS_TONES[String(value).toLowerCase()] || "neutral";
      return /* @__PURE__ */ jsx12(Chip2, { label, tone });
    }
    const match = (related || []).find((o) => String(o.id) === String(value));
    return /* @__PURE__ */ jsx12("span", { className: "text-text", children: match ? labelOf(match, field.labelKey) : String(value) });
  }
  if (field.type === "rating") {
    const stars = Math.max(0, Math.min(5, Number(value) || 0));
    if (!stars) return /* @__PURE__ */ jsx12("span", { className: "text-text-muted", children: "\u2014" });
    return /* @__PURE__ */ jsxs11("span", { className: "whitespace-nowrap text-primary", title: `${stars} \u0437 5`, children: [
      "\u2605".repeat(Math.round(stars)),
      /* @__PURE__ */ jsx12("span", { className: "text-text-muted/40", children: "\u2605".repeat(5 - Math.round(stars)) })
    ] });
  }
  if (field.type === "image" || field.type === "files") {
    const count = Array.isArray(value) ? value.length : value ? 1 : 0;
    return /* @__PURE__ */ jsx12("span", { className: "text-text-muted", children: count ? `${count} \u0444\u0430\u0439\u043B(\u0456\u0432)` : "\u2014" });
  }
  return /* @__PURE__ */ jsx12("span", { className: "text-text", children: formatValue(value, field, related) });
}
function ResourceList({ resources, groups = [], resource: resourceProp, embedded = false }) {
  const params = useParams();
  const Heading = embedded ? "h2" : "h1";
  const resource = resourceProp || params.resource;
  const navigate = useNavigate();
  const spec = resources?.[resource];
  const fields = useMemo4(() => spec?.fields || [], [spec]);
  const { records, loading, error, reload } = useRecords(resource);
  const related = useRelated(fields);
  const [query2, setQuery] = useState8("");
  const [filterValues, setFilterValues] = useState8({});
  const [presence, setPresence] = useState8("");
  const [sort, setSort] = useState8("default");
  const [page2, setPage] = useState8(1);
  const [selected, setSelected] = useState8([]);
  const [busy, setBusy] = useState8(false);
  const [notice, setNotice] = useState8("");
  useEffect7(() => {
    setQuery("");
    setFilterValues({});
    setPresence("");
    setSort("default");
    setPage(1);
    setSelected([]);
    setNotice("");
  }, [resource]);
  useEffect7(() => {
    setPage(1);
  }, [query2, filterValues, presence, sort]);
  useEffect7(() => {
    if (!spec?.singleton || loading) return;
    if (records.length === 1) navigate(`/admin/${resource}/${records[0].id}`, { replace: true });
  }, [spec, loading, records, resource, navigate]);
  useEffect7(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4e3);
    return () => clearTimeout(timer);
  }, [notice]);
  const labelKeys = useMemo4(() => {
    const key = spec?.labelKey;
    if (Array.isArray(key)) return key;
    return key ? [key] : ["name"];
  }, [spec]);
  const thumb = useMemo4(() => thumbField(spec), [spec]);
  const publish = useMemo4(() => publishField(spec), [spec]);
  const showPresence = PRESENCE_RESOURCES.has(resource);
  const columns = useMemo4(() => {
    const names = spec?.listFields?.length ? spec.listFields : fields.slice(0, 4).map((f) => f.name);
    return names.filter((name) => !labelKeys.includes(name) && name !== thumb?.name).filter((name) => !(showPresence && name === "createdAt")).map((name) => fields.find((f) => f.name === name)).filter(Boolean);
  }, [spec, fields, labelKeys, thumb, showPresence]);
  const filters = useMemo4(() => (spec?.filters || []).filter((f) => f.type === "boolean" || f.type === "select"), [spec]);
  const sortOptions = useMemo4(() => {
    const options = [{ value: "default", label: "\u042F\u043A \u0443 \u0441\u043F\u0438\u0441\u043A\u0443" }];
    options.push({ value: "label-asc", label: "\u041D\u0430\u0437\u0432\u0430: \u0410 \u2192 \u042F" }, { value: "label-desc", label: "\u041D\u0430\u0437\u0432\u0430: \u042F \u2192 \u0410" });
    if (records.some((record) => record.createdAt)) {
      options.push({ value: "newest", label: "\u0421\u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u043D\u043E\u0432\u0456" }, { value: "oldest", label: "\u0421\u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u0441\u0442\u0430\u0440\u0456" });
    }
    const moneyField = fields.find((f) => f.type === "money");
    if (moneyField) {
      const name = moneyField.label || "\u0426\u0456\u043D\u0430";
      options.push({ value: "money-asc", label: `${name}: \u0432\u0456\u0434 \u043C\u0435\u043D\u0448\u043E\u0457` }, { value: "money-desc", label: `${name}: \u0432\u0456\u0434 \u0431\u0456\u043B\u044C\u0448\u043E\u0457` });
    }
    return options;
  }, [records, fields]);
  const filtered = useMemo4(() => {
    const q = query2.trim().toLowerCase();
    const searchFields = spec?.searchFields?.length ? spec.searchFields : null;
    return records.filter((record) => {
      if (q) {
        const haystack = searchFields ? searchFields.map((name) => record[name]).join(" ") : JSON.stringify(record);
        if (!String(haystack).toLowerCase().includes(q)) return false;
      }
      if (presence) {
        const online = isOnlineNow(record);
        if (presence === "online" && !online) return false;
        if (presence === "offline" && online) return false;
      }
      for (const [name, value] of Object.entries(filterValues)) {
        if (value === "" || value == null) continue;
        const actual = record[name];
        if (value === "true" || value === "false") {
          if (Boolean(actual) !== (value === "true")) return false;
        } else if (String(actual ?? "") !== String(value)) {
          return false;
        }
      }
      return true;
    });
  }, [records, query2, filterValues, spec, presence]);
  const sorted = useMemo4(() => {
    const list2 = filtered.slice();
    const label = (record) => labelOf(record, spec?.labelKey).toLowerCase();
    const moneyField = fields.find((f) => f.type === "money");
    const amount = (record) => Number(record[moneyField?.name]) || 0;
    switch (sort) {
      case "label-asc":
        return list2.sort((a, b) => label(a).localeCompare(label(b), "uk"));
      case "label-desc":
        return list2.sort((a, b) => label(b).localeCompare(label(a), "uk"));
      case "newest":
        return list2.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      case "oldest":
        return list2.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
      case "money-asc":
        return list2.sort((a, b) => amount(a) - amount(b));
      case "money-desc":
        return list2.sort((a, b) => amount(b) - amount(a));
      default:
        return list2;
    }
  }, [filtered, sort, spec, fields]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page2, pageCount);
  const pageRows = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pageIds = pageRows.map((record) => String(record.id));
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const hasControls = Boolean(query2) || Boolean(presence) || Object.values(filterValues).some((v) => v !== "" && v != null);
  function toggleAllOnPage() {
    setSelected(
      (prev) => allOnPage ? prev.filter((id) => !pageIds.includes(id)) : [.../* @__PURE__ */ new Set([...prev, ...pageIds])]
    );
  }
  function toggleOne(id) {
    setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  }
  function resetControls() {
    setQuery("");
    setFilterValues({});
    setPresence("");
    setSort("default");
  }
  async function onDelete(record) {
    const name = labelOf(record, spec.labelKey);
    if (!window.confirm(`\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \xAB${name}\xBB? \u0426\u044E \u0434\u0456\u044E \u043D\u0435 \u043C\u043E\u0436\u043D\u0430 \u0441\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438.`)) return;
    setBusy(true);
    try {
      await remove(resource, record.id);
      setSelected((prev) => prev.filter((id) => id !== String(record.id)));
      reload();
      setNotice("\u0417\u0430\u043F\u0438\u0441 \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E");
    } catch (err) {
      setNotice(String(err.message || err));
    }
    setBusy(false);
  }
  async function bulkPublish(value) {
    if (!publish) return;
    setBusy(true);
    try {
      await Promise.all(selected.map((id) => patch(resource, id, { [publish.name]: value })));
      setNotice(value ? "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u043E \u043D\u0430 \u0441\u0430\u0439\u0442\u0456" : "\u0417\u043D\u044F\u0442\u043E \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457");
      setSelected([]);
      reload();
    } catch (err) {
      setNotice(String(err.message || err));
    }
    setBusy(false);
  }
  async function bulkDelete() {
    const count = selected.length;
    if (!count) return;
    if (!window.confirm(`\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 ${count} ${plural(count, "\u0437\u0430\u043F\u0438\u0441", "\u0437\u0430\u043F\u0438\u0441\u0438", "\u0437\u0430\u043F\u0438\u0441\u0456\u0432")}? \u0426\u044E \u0434\u0456\u044E \u043D\u0435 \u043C\u043E\u0436\u043D\u0430 \u0441\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438.`)) return;
    setBusy(true);
    try {
      await Promise.all(selected.map((id) => remove(resource, id)));
      setNotice(`\u0412\u0438\u0434\u0430\u043B\u0435\u043D\u043E: ${count}`);
      setSelected([]);
      reload();
    } catch (err) {
      setNotice(String(err.message || err));
    }
    setBusy(false);
  }
  if (!spec) {
    return /* @__PURE__ */ jsxs11("div", { className: "rounded-2xl border border-line bg-surface p-6 text-center", children: [
      /* @__PURE__ */ jsxs11("p", { className: "text-text-muted", children: [
        "\u0420\u043E\u0437\u0434\u0456\u043B \xAB",
        resource,
        "\xBB \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E \u0432 \u043D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F\u0445 \u043F\u0430\u043D\u0435\u043B\u0456."
      ] }),
      /* @__PURE__ */ jsx12(Link4, { to: "/admin", className: "mt-3 inline-block text-sm font-semibold text-primary hover:underline", children: "\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438\u0441\u044F \u0434\u043E \u043F\u0430\u043D\u0435\u043B\u0456" })
    ] });
  }
  const section = sectionOf(resources, groups, resource);
  const total = records.length;
  return /* @__PURE__ */ jsxs11("div", { className: "space-y-5", children: [
    /* @__PURE__ */ jsxs11("nav", { "aria-label": "\u041D\u0430\u0432\u0456\u0433\u0430\u0446\u0456\u044F", className: "flex flex-wrap items-center gap-1.5 text-xs text-text-muted", children: [
      /* @__PURE__ */ jsx12(Link4, { to: "/admin", className: "transition-colors hover:text-primary", children: "\u041F\u0430\u043D\u0435\u043B\u044C" }),
      /* @__PURE__ */ jsx12("span", { className: "text-text-muted/40", children: "/" }),
      /* @__PURE__ */ jsx12("span", { children: section?.label || "\u0420\u043E\u0437\u0434\u0456\u043B\u0438" }),
      /* @__PURE__ */ jsx12("span", { className: "text-text-muted/40", children: "/" }),
      /* @__PURE__ */ jsx12("span", { className: "font-semibold text-text", children: spec.label || resource })
    ] }),
    /* @__PURE__ */ jsxs11("div", { className: "flex flex-wrap items-start justify-between gap-4", children: [
      /* @__PURE__ */ jsxs11("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx12(Heading, { className: "font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl", children: spec.label || resource }),
        spec.description && /* @__PURE__ */ jsx12("p", { className: "mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted", children: spec.description }),
        /* @__PURE__ */ jsx12("p", { className: "mt-2 text-xs text-text-muted", children: loading ? "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F\u2026" : `${total} ${plural(total, "\u0437\u0430\u043F\u0438\u0441", "\u0437\u0430\u043F\u0438\u0441\u0438", "\u0437\u0430\u043F\u0438\u0441\u0456\u0432")} \u0443 \u0440\u043E\u0437\u0434\u0456\u043B\u0456` })
      ] }),
      spec.singleton ? null : /* @__PURE__ */ jsxs11(
        Link4,
        {
          to: `/admin/${resource}/new`,
          className: "inline-flex items-center gap-2 rounded-lg bg-buy px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-buy/20 transition-all hover:brightness-110 active:scale-[0.99]",
          children: [
            /* @__PURE__ */ jsx12(AdminIcon, { paths: ["M12 5v14", "M5 12h14"], className: "h-4 w-4" }),
            "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438"
          ]
        }
      )
    ] }),
    error && /* @__PURE__ */ jsx12("p", { className: "rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger", children: error }),
    notice && /* @__PURE__ */ jsx12("p", { className: "rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-primary", children: notice }),
    /* @__PURE__ */ jsx12("div", { className: "rounded-2xl border border-line bg-surface p-3 sm:p-4", children: /* @__PURE__ */ jsxs11("div", { className: "flex flex-col gap-3 lg:flex-row lg:items-center", children: [
      /* @__PURE__ */ jsxs11("div", { className: "relative flex-1", children: [
        /* @__PURE__ */ jsx12("span", { className: "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted", children: /* @__PURE__ */ jsx12(AdminIcon, { paths: ["M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "M21 21l-4.3-4.3"], className: "h-4 w-4" }) }),
        /* @__PURE__ */ jsx12(
          "input",
          {
            value: query2,
            onChange: (event) => setQuery(event.target.value),
            placeholder: "\u041F\u043E\u0448\u0443\u043A \u0437\u0430 \u043D\u0430\u0437\u0432\u043E\u044E, \u043E\u043F\u0438\u0441\u043E\u043C, \u043F\u043E\u0448\u0442\u043E\u044E\u2026",
            className: "w-full rounded-lg border border-line bg-bg/60 py-2 pl-9 pr-3 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
          }
        )
      ] }),
      /* @__PURE__ */ jsxs11("div", { className: "flex flex-wrap items-center gap-2", children: [
        showPresence && /* @__PURE__ */ jsx12(
          Select,
          {
            label: "\u0425\u0442\u043E \u043D\u0430 \u0441\u0430\u0439\u0442\u0456",
            value: presence,
            options: PRESENCE_FILTERS,
            onChange: setPresence,
            className: "min-w-[170px]"
          }
        ),
        filters.map((filter) => {
          const value = filterValues[filter.name] ?? "";
          const options = filter.type === "boolean" ? [
            { value: "", label: `\u0423\u0441\u0456: ${filter.label.toLowerCase()}` },
            { value: "true", label: "\u0422\u0430\u043A" },
            { value: "false", label: "\u041D\u0456" }
          ] : [
            { value: "", label: `\u0423\u0441\u0456: ${filter.label.toLowerCase()}` },
            ...(filter.options || []).map((option) => ({
              value: String(option.value ?? option.id),
              label: String(option.label ?? option.value)
            }))
          ];
          return /* @__PURE__ */ jsx12(
            Select,
            {
              label: filter.label,
              value,
              options,
              onChange: (next) => setFilterValues((prev) => ({ ...prev, [filter.name]: next })),
              className: "min-w-[150px]"
            },
            filter.name
          );
        }),
        /* @__PURE__ */ jsx12(
          Select,
          {
            label: "\u0421\u043E\u0440\u0442\u0443\u0432\u0430\u043D\u043D\u044F",
            value: sort,
            options: sortOptions,
            onChange: setSort,
            className: "min-w-[170px]"
          }
        ),
        hasControls && /* @__PURE__ */ jsx12(
          "button",
          {
            type: "button",
            onClick: resetControls,
            className: "rounded-lg px-3 py-2 text-sm font-medium text-text-muted transition-colors hover:text-primary",
            children: "\u0421\u043A\u0438\u043D\u0443\u0442\u0438"
          }
        )
      ] })
    ] }) }),
    selected.length > 0 && /* @__PURE__ */ jsxs11("div", { className: "flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3", children: [
      /* @__PURE__ */ jsxs11("span", { className: "mr-1 text-sm font-semibold text-text", children: [
        "\u041E\u0431\u0440\u0430\u043D\u043E: ",
        selected.length
      ] }),
      publish && /* @__PURE__ */ jsxs11(Fragment2, { children: [
        /* @__PURE__ */ jsx12(
          "button",
          {
            type: "button",
            disabled: busy,
            onClick: () => bulkPublish(true),
            className: "rounded-lg bg-buy px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50",
            children: "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438"
          }
        ),
        /* @__PURE__ */ jsx12(
          "button",
          {
            type: "button",
            disabled: busy,
            onClick: () => bulkPublish(false),
            className: "rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text transition hover:border-primary/40 hover:text-primary disabled:opacity-50",
            children: "\u0417\u043D\u044F\u0442\u0438 \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457"
          }
        )
      ] }),
      /* @__PURE__ */ jsx12(
        "button",
        {
          type: "button",
          disabled: busy,
          onClick: bulkDelete,
          className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50",
          children: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438"
        }
      ),
      /* @__PURE__ */ jsx12(
        "button",
        {
          type: "button",
          onClick: () => setSelected([]),
          className: "ml-auto text-xs font-medium text-text-muted transition-colors hover:text-primary",
          children: "\u0417\u043D\u044F\u0442\u0438 \u0432\u0438\u0431\u0456\u0440"
        }
      )
    ] }),
    loading ? /* @__PURE__ */ jsx12("div", { className: "space-y-2 rounded-2xl border border-line bg-surface p-4", children: [0, 1, 2, 3, 4].map((i) => /* @__PURE__ */ jsx12("div", { className: "h-12 animate-pulse rounded-lg bg-text-muted/5" }, i)) }) : !sorted.length ? /* @__PURE__ */ jsxs11("div", { className: "rounded-2xl border border-line bg-surface px-5 py-10 text-center", children: [
      /* @__PURE__ */ jsx12("span", { className: "mx-auto grid h-12 w-12 place-items-center rounded-full bg-text-muted/8 text-text-muted", children: /* @__PURE__ */ jsx12(AdminIcon, { resource, group: spec.group, className: "h-5 w-5" }) }),
      /* @__PURE__ */ jsx12("p", { className: "mt-4 font-serif text-lg font-bold text-text", children: total ? "\u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E" : "\u0422\u0443\u0442 \u0449\u0435 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435\u043C\u0430\u0454" }),
      /* @__PURE__ */ jsx12("p", { className: "mx-auto mt-1 max-w-md text-sm text-text-muted", children: total ? "\u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0456\u043D\u0448\u0438\u0439 \u0437\u0430\u043F\u0438\u0442 \u0430\u0431\u043E \u0441\u043A\u0438\u043D\u044C\u0442\u0435 \u0444\u0456\u043B\u044C\u0442\u0440\u0438." : `\u0421\u0442\u0432\u043E\u0440\u0456\u0442\u044C \u043F\u0435\u0440\u0448\u0438\u0439 \u0437\u0430\u043F\u0438\u0441 \u0443 \u0440\u043E\u0437\u0434\u0456\u043B\u0456 \xAB${spec.label || resource}\xBB \u2014 \u0432\u0456\u043D \u043E\u0434\u0440\u0430\u0437\u0443 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456.` }),
      /* @__PURE__ */ jsx12("div", { className: "mt-5 flex flex-wrap items-center justify-center gap-2", children: total ? /* @__PURE__ */ jsx12(
        "button",
        {
          type: "button",
          onClick: resetControls,
          className: "rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-text transition hover:border-primary/40 hover:text-primary",
          children: "\u0421\u043A\u0438\u043D\u0443\u0442\u0438 \u0444\u0456\u043B\u044C\u0442\u0440\u0438"
        }
      ) : /* @__PURE__ */ jsx12(
        Link4,
        {
          to: `/admin/${resource}/new`,
          className: "rounded-lg bg-buy px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110",
          children: "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438"
        }
      ) })
    ] }) : /* @__PURE__ */ jsxs11("div", { className: "overflow-hidden rounded-2xl border border-line bg-surface", children: [
      /* @__PURE__ */ jsx12(
        "div",
        {
          className: "table-scroll",
          role: "region",
          "aria-label": `${spec.label || resource} \u2014 \u0442\u0430\u0431\u043B\u0438\u0446\u044F \u0437\u0430\u043F\u0438\u0441\u0456\u0432`,
          tabIndex: 0,
          children: /* @__PURE__ */ jsxs11("table", { className: "w-full min-w-[46rem] text-left text-[12.5px]", children: [
            /* @__PURE__ */ jsx12("thead", { className: "bg-bg/60", children: /* @__PURE__ */ jsxs11("tr", { className: "text-[10px] uppercase tracking-[0.1em] text-text-muted", children: [
              /* @__PURE__ */ jsx12("th", { className: "w-10 px-3 py-2", children: /* @__PURE__ */ jsx12(
                "input",
                {
                  type: "checkbox",
                  checked: allOnPage,
                  onChange: toggleAllOnPage,
                  "aria-label": "\u041E\u0431\u0440\u0430\u0442\u0438 \u0432\u0441\u0456 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456",
                  className: "h-4 w-4 cursor-pointer rounded border-line accent-primary"
                }
              ) }),
              /* @__PURE__ */ jsx12("th", { className: "px-3 py-2 font-bold", children: spec.labelSingular || "\u041D\u0430\u0437\u0432\u0430" }),
              columns.map((field) => /* @__PURE__ */ jsx12("th", { className: "whitespace-nowrap px-3 py-2 font-bold", children: humanize(field) }, field.name)),
              showPresence && /* @__PURE__ */ jsxs11(Fragment2, { children: [
                /* @__PURE__ */ jsx12("th", { className: "whitespace-nowrap px-3 py-2 font-bold", children: "\u0420\u0435\u0454\u0441\u0442\u0440\u0430\u0446\u0456\u044F" }),
                /* @__PURE__ */ jsx12("th", { className: "whitespace-nowrap px-3 py-2 font-bold", children: "\u041D\u0430 \u0441\u0430\u0439\u0442\u0456" })
              ] }),
              /* @__PURE__ */ jsx12("th", { className: "px-3 py-2 text-right font-bold", children: "\u0414\u0456\u0457" })
            ] }) }),
            /* @__PURE__ */ jsx12("tbody", { children: pageRows.map((record) => {
              const id = String(record.id);
              const isSelected = selected.includes(id);
              const image = recordThumb(record, spec);
              return /* @__PURE__ */ jsxs11(
                "tr",
                {
                  className: `border-t border-line/70 transition-colors ${isSelected ? "bg-primary/5" : "hover:bg-bg/60"}`,
                  children: [
                    /* @__PURE__ */ jsx12("td", { className: "px-3 py-2.5", children: /* @__PURE__ */ jsx12(
                      "input",
                      {
                        type: "checkbox",
                        checked: isSelected,
                        onChange: () => toggleOne(id),
                        "aria-label": "\u041E\u0431\u0440\u0430\u0442\u0438 \u0437\u0430\u043F\u0438\u0441",
                        className: "h-4 w-4 cursor-pointer rounded border-line accent-primary"
                      }
                    ) }),
                    /* @__PURE__ */ jsx12("td", { className: "px-3 py-2.5", children: /* @__PURE__ */ jsxs11("div", { className: "flex items-center gap-3", children: [
                      showPresence ? /* @__PURE__ */ jsx12(
                        PresenceAvatar,
                        {
                          name: labelOf(record, spec.labelKey),
                          avatarUrl: record.avatarUrl,
                          lastSeenAt: record.lastSeenAt,
                          isOnline: record.isOnline,
                          size: "sm"
                        }
                      ) : thumb && /* @__PURE__ */ jsx12("span", { className: "grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-bg", children: image ? /* @__PURE__ */ jsx12("img", { src: image, alt: "", loading: "lazy", className: "h-full w-full object-cover" }) : /* @__PURE__ */ jsx12(AdminIcon, { resource, group: spec.group, className: "h-4 w-4 text-text-muted/50" }) }),
                      /* @__PURE__ */ jsx12(
                        Link4,
                        {
                          to: `/admin/${resource}/${id}`,
                          className: "block max-w-[22rem] truncate font-semibold text-text transition-colors hover:text-primary",
                          title: labelOf(record, spec.labelKey),
                          children: labelOf(record, spec.labelKey) || "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0438"
                        }
                      )
                    ] }) }),
                    columns.map((field) => /* @__PURE__ */ jsx12("td", { className: "px-3 py-2.5 align-middle", children: /* @__PURE__ */ jsx12(Cell, { record, field, related: related[field.from] }) }, field.name)),
                    showPresence && /* @__PURE__ */ jsxs11(Fragment2, { children: [
                      /* @__PURE__ */ jsx12("td", { className: "whitespace-nowrap px-3 py-2.5 align-middle text-xs text-text-muted", children: record.createdAt ? formatDateTimeUk(record.createdAt) : "\u2014" }),
                      /* @__PURE__ */ jsx12("td", { className: "whitespace-nowrap px-3 py-2.5 align-middle", children: /* @__PURE__ */ jsx12(PresenceBadge, { lastSeenAt: record.lastSeenAt, isOnline: record.isOnline }) })
                    ] }),
                    /* @__PURE__ */ jsxs11("td", { className: "whitespace-nowrap px-3 py-2.5 text-right", children: [
                      /* @__PURE__ */ jsx12(
                        Link4,
                        {
                          to: `/admin/${resource}/${id}`,
                          className: "rounded-md px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10",
                          children: "\u0420\u0435\u0434\u0430\u0433\u0443\u0432\u0430\u0442\u0438"
                        }
                      ),
                      /* @__PURE__ */ jsx12(
                        "button",
                        {
                          type: "button",
                          disabled: busy,
                          onClick: () => onDelete(record),
                          className: "ml-1 rounded-md px-2 py-1 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50",
                          children: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438"
                        }
                      )
                    ] })
                  ]
                },
                id
              );
            }) })
          ] })
        }
      ),
      /* @__PURE__ */ jsxs11("div", { className: "flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3", children: [
        /* @__PURE__ */ jsxs11("p", { className: "text-xs text-text-muted", children: [
          "\u041F\u043E\u043A\u0430\u0437\u0430\u043D\u043E ",
          (currentPage - 1) * PAGE_SIZE + 1,
          "\u2013",
          Math.min(currentPage * PAGE_SIZE, sorted.length),
          " \u0437",
          " ",
          sorted.length
        ] }),
        pageCount > 1 && /* @__PURE__ */ jsxs11("div", { className: "flex items-center gap-1", children: [
          /* @__PURE__ */ jsx12(
            "button",
            {
              type: "button",
              onClick: () => setPage(Math.max(1, currentPage - 1)),
              disabled: currentPage === 1,
              className: "rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-text transition hover:border-primary/40 hover:text-primary disabled:opacity-40",
              children: "\u041D\u0430\u0437\u0430\u0434"
            }
          ),
          Array.from({ length: pageCount }, (_, index) => index + 1).filter((number) => Math.abs(number - currentPage) < 3 || number === 1 || number === pageCount).map((number, index, list2) => /* @__PURE__ */ jsxs11("span", { className: "flex items-center gap-1", children: [
            index > 0 && number - list2[index - 1] > 1 && /* @__PURE__ */ jsx12("span", { className: "px-1 text-xs text-text-muted", children: "\u2026" }),
            /* @__PURE__ */ jsx12(
              "button",
              {
                type: "button",
                onClick: () => setPage(number),
                "aria-current": number === currentPage ? "page" : void 0,
                className: `min-w-[30px] rounded-lg px-2 py-1.5 text-xs font-semibold transition ${number === currentPage ? "bg-primary text-white" : "border border-line text-text hover:border-primary/40 hover:text-primary"}`,
                children: number
              }
            )
          ] }, number)),
          /* @__PURE__ */ jsx12(
            "button",
            {
              type: "button",
              onClick: () => setPage(Math.min(pageCount, currentPage + 1)),
              disabled: currentPage === pageCount,
              className: "rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-text transition hover:border-primary/40 hover:text-primary disabled:opacity-40",
              children: "\u0414\u0430\u043B\u0456"
            }
          )
        ] })
      ] })
    ] })
  ] });
}

// src/features/admin/bannerBannersTab.jsx
import { jsx as jsx13, jsxs as jsxs12 } from "react/jsx-runtime";
var CHIP2 = "flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors";
var CHIP_ON2 = "border-primary bg-gradient-to-r from-primary to-brass-deep text-white shadow-sm shadow-primary/25";
var CHIP_OFF2 = "border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary";
var STATUS = {
  pending: { label: "\u041D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0446\u0456", tone: "gold" },
  approved: { label: "\u0421\u0445\u0432\u0430\u043B\u0435\u043D\u043E", tone: "buy" },
  rejected: { label: "\u0412\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E", tone: "danger" }
};
function ViewRail({ activeId }) {
  const views = BANNER_TAB_VIEWS.banners;
  return /* @__PURE__ */ jsx13("nav", { "aria-label": "\u0412\u0438\u0434\u0438 \u0431\u0430\u043D\u0435\u0440\u0456\u0432", className: "rounded-xl border border-line bg-surface p-1.5", children: /* @__PURE__ */ jsx13("div", { className: "table-scroll", tabIndex: 0, children: /* @__PURE__ */ jsx13("div", { className: "flex w-max gap-1.5 sm:w-auto sm:flex-wrap", children: views.map((view) => {
    const active = view.id === activeId;
    return /* @__PURE__ */ jsxs12(
      NavLink2,
      {
        to: bannerAdsPath("banners", view.id),
        title: view.hint,
        "aria-current": active ? "page" : void 0,
        className: `${CHIP2} ${active ? CHIP_ON2 : CHIP_OFF2}`,
        children: [
          /* @__PURE__ */ jsx13(AdminIcon, { paths: view.icon, className: "h-3.5 w-3.5 shrink-0" }),
          view.label
        ]
      },
      view.id
    );
  }) }) }) });
}
function friendlyError2(error) {
  const raw = String(error?.message || "");
  const match = raw.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/);
  if (match) return match[1];
  if (/\(401\)|Unauthorized/i.test(raw)) {
    return "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u043F\u0430\u043D\u0435\u043B\u044C \u0449\u0435 \u0440\u0430\u0437, \u0449\u043E\u0431 \u0437\u043C\u0456\u043D\u0438\u0442\u0438 \u0437\u0430\u044F\u0432\u043A\u0443.";
  }
  if (/Failed to fetch|NetworkError/i.test(raw)) {
    return "\u041D\u0435\u043C\u0430\u0454 \u0437\u0432\u2019\u044F\u0437\u043A\u0443 \u0456\u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C. \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0437\u2019\u0454\u0434\u043D\u0430\u043D\u043D\u044F \u0439 \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
  }
  return "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u043C\u0456\u043D\u0438\u0442\u0438 \u0437\u0430\u044F\u0432\u043A\u0443. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
}
function BannerRequestsList() {
  const [rows, setRows] = useState9([]);
  const [loading, setLoading] = useState9(true);
  const [error, setError] = useState9("");
  const [notice, setNotice] = useState9("");
  const [busyId, setBusyId] = useState9("");
  const [filter, setFilter] = useState9("pending");
  const load = useCallback5(async () => {
    setError("");
    try {
      const data = await list("bannerRequests");
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(friendlyError2(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect8(() => {
    load();
  }, [load]);
  const sorted = useMemo5(
    () => [...rows].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    ),
    [rows]
  );
  const pending = useMemo5(
    () => sorted.filter((row) => String(row.status || "pending") === "pending"),
    [sorted]
  );
  const shown = filter === "pending" ? pending : sorted;
  const decide = async (row, status) => {
    setBusyId(row.id);
    setError("");
    setNotice("");
    try {
      await patch("bannerRequests", row.id, { status });
      setRows(
        (list_) => list_.map((one) => String(one.id) === String(row.id) ? { ...one, status } : one)
      );
      setNotice(
        status === "approved" ? "\u0417\u0430\u044F\u0432\u043A\u0443 \u0441\u0445\u0432\u0430\u043B\u0435\u043D\u043E. \u0411\u0430\u043D\u0435\u0440 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456, \u043A\u043E\u043B\u0438 \u0432\u0438 \u0441\u0442\u0432\u043E\u0440\u0438\u0442\u0435 \u0439\u043E\u0433\u043E \u0432 \u0440\u043E\u0437\u0434\u0456\u043B\u0456 \xAB\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438\xBB." : status === "rejected" ? "\u0417\u0430\u044F\u0432\u043A\u0443 \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E." : "\u0417\u0430\u044F\u0432\u043A\u0443 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u043E \u043D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u043A\u0443."
      );
    } catch (err) {
      setError(friendlyError2(err));
    } finally {
      setBusyId("");
    }
  };
  if (loading) {
    return /* @__PURE__ */ jsx13("div", { className: "rounded-xl border border-line bg-surface p-5 text-xs text-text-muted", children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0437\u0430\u044F\u0432\u043A\u0438\u2026" });
  }
  return /* @__PURE__ */ jsxs12("div", { className: "space-y-3", children: [
    error ? /* @__PURE__ */ jsx13("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger", children: error }) : null,
    notice ? /* @__PURE__ */ jsx13("p", { className: "rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-xs font-semibold leading-snug text-buy", children: notice }) : null,
    /* @__PURE__ */ jsxs12("div", { className: "flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-line bg-surface px-3 py-2", children: [
      /* @__PURE__ */ jsxs12("span", { className: "inline-flex items-baseline gap-1.5", children: [
        /* @__PURE__ */ jsx13("span", { className: "text-sm font-extrabold tabular-nums text-primary", children: pending.length }),
        /* @__PURE__ */ jsxs12("span", { className: "text-[11px] text-text-muted", children: [
          plural(pending.length, "\u0437\u0430\u044F\u0432\u043A\u0430 \u0447\u0435\u043A\u0430\u0454", "\u0437\u0430\u044F\u0432\u043A\u0438 \u0447\u0435\u043A\u0430\u044E\u0442\u044C", "\u0437\u0430\u044F\u0432\u043E\u043A \u0447\u0435\u043A\u0430\u044E\u0442\u044C"),
          " \u0440\u0456\u0448\u0435\u043D\u043D\u044F"
        ] })
      ] }),
      /* @__PURE__ */ jsxs12("span", { className: "text-[11px] text-text-muted", children: [
        "\u0423\u0441\u044C\u043E\u0433\u043E \u0437\u0430\u044F\u0432\u043E\u043A: ",
        sorted.length
      ] }),
      /* @__PURE__ */ jsx13("div", { className: "ml-auto flex items-center gap-1.5", children: [
        { id: "pending", label: "\u041D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0446\u0456" },
        { id: "all", label: "\u0423\u0441\u0456" }
      ].map((tab) => /* @__PURE__ */ jsx13(
        "button",
        {
          type: "button",
          onClick: () => setFilter(tab.id),
          "aria-pressed": filter === tab.id,
          className: `rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${filter === tab.id ? CHIP_ON2 : CHIP_OFF2}`,
          children: tab.label
        },
        tab.id
      )) })
    ] }),
    shown.length ? /* @__PURE__ */ jsx13("ul", { className: "space-y-2", children: shown.map((row) => {
      const status = String(row.status || "pending");
      const meta = STATUS[status] || STATUS.pending;
      const busy = busyId === row.id;
      return /* @__PURE__ */ jsx13("li", { className: "rounded-xl border border-line bg-surface p-2.5", children: /* @__PURE__ */ jsxs12("div", { className: "flex flex-wrap items-start gap-2.5", children: [
        /* @__PURE__ */ jsx13("div", { className: "grid h-16 w-28 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-bg", children: row.imageUrl ? /* @__PURE__ */ jsx13(
          "img",
          {
            src: row.imageUrl,
            alt: row.campaignTitle || "\u041A\u0440\u0435\u0430\u0442\u0438\u0432 \u0437\u0430\u044F\u0432\u043A\u0438",
            loading: "lazy",
            className: "h-full w-full object-cover"
          }
        ) : /* @__PURE__ */ jsx13(AdminIcon, { paths: ICONS.banners, className: "h-4 w-4 text-text-muted" }) }),
        /* @__PURE__ */ jsxs12("div", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsxs12("div", { className: "flex flex-wrap items-center gap-1.5", children: [
            /* @__PURE__ */ jsx13("span", { className: "truncate text-xs font-bold text-text", children: row.campaignTitle || "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0438" }),
            /* @__PURE__ */ jsx13(StatusChip, { tone: meta.tone, children: meta.label })
          ] }),
          /* @__PURE__ */ jsxs12("p", { className: "mt-0.5 text-[11px] text-text-muted", children: [
            row.bannerType || "\u041C\u0456\u0441\u0446\u0435 \u043D\u0435 \u0432\u043A\u0430\u0437\u0430\u043D\u043E",
            row.duration ? ` \xB7 ${row.duration}` : "",
            Number(row.price) ? ` \xB7 ${money(row.price)}` : "",
            row.createdAt ? ` \xB7 ${dateTime(row.createdAt)}` : ""
          ] }),
          row.linkUrl ? /* @__PURE__ */ jsx13(
            "a",
            {
              href: row.linkUrl,
              target: "_blank",
              rel: "noreferrer",
              className: "mt-0.5 block truncate font-mono text-[10px] text-primary hover:underline",
              children: row.linkUrl
            }
          ) : null,
          row.userName || row.userEmail ? /* @__PURE__ */ jsx13("p", { className: "mt-0.5 truncate text-[10px] text-text-muted", children: [row.userName, row.userEmail].filter(Boolean).join(" \xB7 ") }) : null,
          row.comment ? /* @__PURE__ */ jsx13("p", { className: "mt-1 text-[11px] leading-snug text-text-muted", children: row.comment }) : null
        ] }),
        /* @__PURE__ */ jsxs12("div", { className: "flex shrink-0 flex-wrap items-center gap-1.5", children: [
          status !== "approved" ? /* @__PURE__ */ jsx13(
            "button",
            {
              type: "button",
              onClick: () => decide(row, "approved"),
              disabled: busy,
              className: "rounded-lg border border-buy/30 bg-buy/10 px-2.5 py-1 text-[11px] font-bold text-buy transition-colors hover:bg-buy/15 disabled:opacity-50",
              children: "\u0421\u0445\u0432\u0430\u043B\u0438\u0442\u0438"
            }
          ) : null,
          status !== "rejected" ? /* @__PURE__ */ jsx13(
            "button",
            {
              type: "button",
              onClick: () => decide(row, "rejected"),
              disabled: busy,
              className: "rounded-lg border border-line px-2.5 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-danger/40 hover:text-danger disabled:opacity-50",
              children: "\u0412\u0456\u0434\u0445\u0438\u043B\u0438\u0442\u0438"
            }
          ) : null,
          status !== "pending" ? /* @__PURE__ */ jsx13(
            "button",
            {
              type: "button",
              onClick: () => decide(row, "pending"),
              disabled: busy,
              className: "rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50",
              children: "\u041D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u043A\u0443"
            }
          ) : null
        ] })
      ] }) }, row.id);
    }) }) : /* @__PURE__ */ jsxs12("div", { className: "rounded-xl border border-dashed border-line bg-surface p-5 text-center", children: [
      /* @__PURE__ */ jsx13("span", { className: "mx-auto grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary", children: /* @__PURE__ */ jsx13(AdminIcon, { paths: ICONS.journal, className: "h-4 w-4" }) }),
      /* @__PURE__ */ jsx13("p", { className: "mt-2 text-xs font-bold text-text", children: filter === "pending" ? "\u041D\u043E\u0432\u0438\u0445 \u0437\u0430\u044F\u0432\u043E\u043A \u043D\u0435\u043C\u0430\u0454" : "\u0417\u0430\u044F\u0432\u043E\u043A \u0449\u0435 \u043D\u0435 \u0431\u0443\u043B\u043E" }),
      /* @__PURE__ */ jsx13("p", { className: "mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-text-muted", children: "\u0417\u0430\u044F\u0432\u043A\u0443 \u043D\u0430\u0434\u0441\u0438\u043B\u0430\u0454 \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447 \u0456\u0437 \u043E\u0441\u043E\u0431\u0438\u0441\u0442\u043E\u0433\u043E \u043A\u0430\u0431\u0456\u043D\u0435\u0442\u0443: \u0432\u0456\u043D \u0432\u0438\u0431\u0438\u0440\u0430\u0454 \u043C\u0456\u0441\u0446\u0435, \u0441\u0442\u0440\u043E\u043A \u0456 \u043A\u0440\u0435\u0430\u0442\u0438\u0432. \u0429\u043E\u0439\u043D\u043E \u0437\u0430\u044F\u0432\u043A\u0430 \u043D\u0430\u0434\u0456\u0439\u0434\u0435, \u0432\u043E\u043D\u0430 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u0442\u0443\u0442 \u0456\u0437 \u043F\u043E\u0437\u043D\u0430\u0447\u043A\u043E\u044E \xAB\u041D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0446\u0456\xBB." })
    ] }),
    /* @__PURE__ */ jsxs12("p", { className: "rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-text-muted", children: [
      "\u0421\u0445\u0432\u0430\u043B\u0435\u043D\u043D\u044F \u0437\u043C\u0456\u043D\u044E\u0454 \u043B\u0438\u0448\u0435 \u0441\u0442\u0430\u043D \u0437\u0430\u044F\u0432\u043A\u0438 \u2014 \u0431\u0430\u043D\u0435\u0440 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435 \u0441\u0442\u0432\u043E\u0440\u044E\u0454\u0442\u044C\u0441\u044F \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E: \u0439\u043E\u043C\u0443 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0456 \u043A\u0430\u0440\u0442\u0438\u043D\u043A\u0430 \u043F\u0456\u0434 \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044E \u043C\u0456\u0441\u0446\u044F, \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u0439 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A. \u0421\u0442\u0432\u043E\u0440\u0456\u0442\u044C \u0439\u043E\u0433\u043E \u043D\u0430 \u0432\u043A\u043B\u0430\u0434\u0446\u0456",
      " ",
      /* @__PURE__ */ jsx13(
        NavLink2,
        {
          to: bannerAdsPath("banners", "home"),
          className: "font-semibold text-primary hover:underline",
          children: "\xAB\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438\xBB"
        }
      ),
      ", \u0430 \u043C\u0456\u0441\u0446\u0435 \u0439 \u0440\u043E\u0437\u043C\u0456\u0440\u0438 \u043F\u043E\u0434\u0438\u0432\u0456\u0442\u044C\u0441\u044F \u043D\u0430 \u0432\u043A\u043B\u0430\u0434\u0446\u0456",
      " ",
      /* @__PURE__ */ jsx13(NavLink2, { to: bannerAdsPath("slots"), className: "font-semibold text-primary hover:underline", children: "\xAB\u041C\u0456\u0441\u0446\u044F \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F\xBB" }),
      "."
    ] })
  ] });
}
function BannerBannersTab({ view = "", resources = {}, groups = [] }) {
  const active = BANNER_TAB_VIEWS.banners.find((one) => one.id === view) || BANNER_TAB_VIEWS.banners[0];
  return /* @__PURE__ */ jsxs12("div", { className: "space-y-3", children: [
    /* @__PURE__ */ jsx13(ViewRail, { activeId: active.id }),
    active.id === "home" ? /* @__PURE__ */ jsx13(HomeBannersPanel, { showHomeControl: false }) : null,
    active.id === "listing" ? /* @__PURE__ */ jsx13(ProductBannerPanel, {}) : null,
    active.id === "requests" ? /* @__PURE__ */ jsx13(BannerRequestsList, {}) : null,
    active.id === "rails" ? /* @__PURE__ */ jsx13(ResourceList, { resources, groups, resource: "banners", embedded: true }) : null
  ] });
}

// src/features/admin/bannerSlotsTab.jsx
import { useCallback as useCallback6, useEffect as useEffect9, useMemo as useMemo6, useState as useState10 } from "react";
import { NavLink as NavLink3 } from "react-router-dom";

// src/data/adSlots.js
var AD_SLOTS = [
  {
    key: "home_top",
    label: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u2014 \u043F\u0456\u0434 \u0431\u0430\u043D\u0435\u0440\u043E\u043C",
    description: "\u0428\u0438\u0440\u043E\u043A\u0430 \u0441\u043C\u0443\u0433\u0430 \u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0434 \u043F\u0435\u0440\u0448\u0438\u043C \u0435\u043A\u0440\u0430\u043D\u043E\u043C, \u043D\u0430\u0434 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u044F\u043C\u0438. \u041D\u0430\u0439\u043F\u043E\u043C\u0456\u0442\u043D\u0456\u0448\u0435 \u043C\u0456\u0441\u0446\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456.",
    placement: "home",
    maxWidth: 1240,
    ratio: "6/1",
    minHeight: 64,
    visible: true,
    sortOrder: 10
  },
  {
    key: "home_mid",
    label: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u2014 \u0443\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438",
    description: "\u0414\u0440\u0443\u0433\u0430 \u0441\u043C\u0443\u0433\u0430 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439: \u043C\u0456\u0436 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u043E\u043C \u0456 \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430\u043C\u0438. \u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043F\u0456\u0441\u043B\u044F \u0442\u043E\u0433\u043E, \u044F\u043A \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447 \u043F\u043E\u0431\u0430\u0447\u0438\u0432 \u0442\u043E\u0432\u0430\u0440\u0438.",
    placement: "home",
    maxWidth: 1240,
    ratio: "6/1",
    minHeight: 64,
    visible: true,
    sortOrder: 20
  },
  {
    key: "catalog",
    label: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u2014 \u043D\u0430\u0434 \u0442\u043E\u0432\u0430\u0440\u0430\u043C\u0438",
    description: "\u0421\u043C\u0443\u0433\u0430 \u043D\u0430\u0434 \u0441\u0456\u0442\u043A\u043E\u044E \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443. \u0407\u0457 \u0431\u0430\u0447\u0430\u0442\u044C \u0442\u0456, \u0445\u0442\u043E \u0432\u0436\u0435 \u0448\u0443\u043A\u0430\u0454 \u043A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u0443 \u0440\u0456\u0447.",
    placement: "catalog",
    maxWidth: 1240,
    ratio: "8/1",
    minHeight: 56,
    visible: true,
    sortOrder: 30
  },
  {
    key: "sidebar",
    label: "\u041F\u043E\u043B\u044F \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u2014 \u0432\u0443\u0437\u044C\u043A\u0430 \u0440\u0435\u0439\u043A\u0430",
    description: "\u0412\u0435\u0440\u0442\u0438\u043A\u0430\u043B\u044C\u043D\u0438\u0439 \u0431\u0430\u043D\u0435\u0440 \u0443 \u043F\u043E\u043B\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438. \u0417\u2019\u044F\u0432\u043B\u044F\u0454\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u043D\u0430 \u0448\u0438\u0440\u043E\u043A\u0438\u0445 \u0435\u043A\u0440\u0430\u043D\u0430\u0445 (\u0432\u0456\u0434 1560px), \u0442\u043E\u043C\u0443 \u043D\u0435 \u0442\u0438\u0441\u043D\u0435 \u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0438.",
    placement: "rails",
    maxWidth: 240,
    ratio: "1/3",
    minHeight: 400,
    visible: true,
    sortOrder: 40
  }
];
var AD_SLOT_KEYS = AD_SLOTS.map((slot) => slot.key);
var str2 = (value, fallback = "") => value == null ? fallback : String(value).trim() || fallback;
var bool2 = (value, fallback) => {
  if (value === true || value === "true" || value === 1 || value === "1") return true;
  if (value === false || value === "false" || value === 0 || value === "0") return false;
  return fallback;
};
function normalizeAdSlot(raw = {}, fallback = {}) {
  const record = raw || {};
  const key = str2(record.key, str2(fallback.key));
  if (!key) return null;
  const base = fallback.key === key ? fallback : AD_SLOTS.find((slot) => slot.key === key) || {};
  const order = Number(record.sortOrder);
  return {
    key,
    id: record.id != null && record.id !== "" ? String(record.id) : key,
    label: str2(record.label, str2(base.label, key)),
    description: str2(record.description, str2(base.description)),
    placement: str2(record.placement, str2(base.placement, "home")),
    maxWidth: Number(record.maxWidth) || Number(base.maxWidth) || 1240,
    ratio: str2(record.ratio, str2(base.ratio, "6/1")),
    minHeight: Number(record.minHeight) || Number(base.minHeight) || 64,
    visible: bool2(record.visible, bool2(base.visible, true)),
    sortOrder: Number.isFinite(order) ? order : Number(base.sortOrder) || 0
  };
}
function normalizeAdSlots(rows = []) {
  const byKey = new Map(AD_SLOTS.map((slot) => [slot.key, slot]));
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    const key = str2(row?.key);
    if (byKey.has(key)) byKey.set(key, row);
  });
  return AD_SLOTS.map(
    (slot, index) => normalizeAdSlot(byKey.get(slot.key), { ...slot, sortOrder: (index + 1) * 10 })
  ).sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key));
}
var AD_SLOT_DEFAULTS = AD_SLOTS.map(
  (slot, index) => normalizeAdSlot({ ...slot, sortOrder: (index + 1) * 10 })
);

// src/features/admin/bannerSlotsTab.jsx
import { jsx as jsx14, jsxs as jsxs13 } from "react/jsx-runtime";
var CARD3 = "rounded-2xl border border-line bg-surface";
var INPUT3 = "w-full rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs font-medium text-text outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/15";
var PLACEMENT = {
  home: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430",
  catalog: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433",
  rails: "\u041F\u043E\u043B\u044F \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438"
};
var STATE = {
  active: { label: "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F", tone: "buy" },
  scheduled: { label: "\u0417\u0430 \u0440\u043E\u0437\u043A\u043B\u0430\u0434\u043E\u043C", tone: "gold" },
  expired: { label: "\u0421\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432", tone: "neutral" },
  disabled: { label: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u0438\u0439", tone: "neutral" }
};
function friendlyError3(error) {
  const raw = String(error?.message || "");
  const match = raw.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/);
  if (match) return match[1];
  if (/\(401\)|Unauthorized/i.test(raw)) {
    return "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u043F\u0430\u043D\u0435\u043B\u044C \u0449\u0435 \u0440\u0430\u0437, \u0449\u043E\u0431 \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u043C\u0456\u0441\u0446\u0435.";
  }
  if (/Failed to fetch|NetworkError/i.test(raw)) {
    return "\u041D\u0435\u043C\u0430\u0454 \u0437\u0432\u2019\u044F\u0437\u043A\u0443 \u0456\u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C. \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0437\u2019\u0454\u0434\u043D\u0430\u043D\u043D\u044F \u0439 \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
  }
  return "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u043C\u0456\u0441\u0446\u0435. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
}
var rowIdOf = (slot, rows) => rows.find((row) => String(row.key) === String(slot.key))?.id || slot.key;
function BannerSlotsTab() {
  const [rows, setRows] = useState10([]);
  const [banners, setBanners] = useState10([]);
  const [loading, setLoading] = useState10(true);
  const [error, setError] = useState10("");
  const [notice, setNotice] = useState10("");
  const [editing, setEditing] = useState10("");
  const [draft, setDraft] = useState10(null);
  const [saving, setSaving] = useState10(false);
  const [busy, setBusy] = useState10("");
  const load = useCallback6(async () => {
    setError("");
    try {
      const slots2 = await list("adSlots");
      setRows(Array.isArray(slots2) ? slots2 : []);
      const data = await fetchAdminHomeBanners();
      setBanners(Array.isArray(data?.banners) ? data.banners : []);
    } catch (err) {
      setError(friendlyError3(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect9(() => {
    load();
  }, [load]);
  const slots = useMemo6(() => normalizeAdSlots(rows), [rows]);
  const bySlot = useMemo6(() => {
    const map = {};
    banners.forEach((banner) => {
      const key = String(banner.slotKey || "");
      if (!key) return;
      if (!map[key]) map[key] = [];
      map[key].push(banner);
    });
    return map;
  }, [banners]);
  const live = useMemo6(() => banners.filter((banner) => banner.state === "active"), [banners]);
  const open = useMemo6(() => slots.filter((slot) => slot.visible), [slots]);
  const startEdit = (slot) => {
    setEditing(slot.key);
    setError("");
    setNotice("");
    setDraft({
      label: slot.label,
      description: slot.description,
      visible: slot.visible !== false,
      sortOrder: Number(slot.sortOrder) || 0
    });
  };
  const setField = (name, value) => setDraft((prev) => prev ? { ...prev, [name]: value } : prev);
  const save = async (slot) => {
    if (!draft) return;
    if (String(draft.label).trim().length < 2) {
      setError("\u041D\u0430\u0437\u0432\u0430 \u043C\u0456\u0441\u0446\u044F \u2014 \u0449\u043E\u043D\u0430\u0439\u043C\u0435\u043D\u0448\u0435 2 \u0441\u0438\u043C\u0432\u043E\u043B\u0438.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await patch("adSlots", rowIdOf(slot, rows), {
        label: String(draft.label).trim(),
        description: String(draft.description).trim(),
        visible: Boolean(draft.visible),
        sortOrder: Number(draft.sortOrder) || 0
      });
      setRows(await list("adSlots"));
      setEditing("");
      setDraft(null);
      setNotice("\u041C\u0456\u0441\u0446\u0435 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E \u2014 \u0441\u0430\u0439\u0442 \u043F\u043E\u043A\u0430\u0436\u0435 \u0437\u043C\u0456\u043D\u0438 \u043E\u0434\u0440\u0430\u0437\u0443.");
    } catch (err) {
      setError(friendlyError3(err));
    } finally {
      setSaving(false);
    }
  };
  const toggleVisible = async (slot) => {
    setBusy(slot.key);
    setError("");
    setNotice("");
    try {
      await patch("adSlots", rowIdOf(slot, rows), { visible: slot.visible !== true });
      setRows(await list("adSlots"));
      setNotice(slot.visible ? "\u041C\u0456\u0441\u0446\u0435 \u0437\u0430\u043A\u0440\u0438\u0442\u043E \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C." : "\u041C\u0456\u0441\u0446\u0435 \u0432\u0456\u0434\u043A\u0440\u0438\u0442\u043E.");
    } catch (err) {
      setError(friendlyError3(err));
    } finally {
      setBusy("");
    }
  };
  if (loading) {
    return /* @__PURE__ */ jsx14("div", { className: "rounded-xl border border-line bg-surface p-5 text-xs text-text-muted", children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u043C\u0456\u0441\u0446\u044F\u2026" });
  }
  return /* @__PURE__ */ jsxs13("div", { className: "space-y-3", children: [
    error ? /* @__PURE__ */ jsx14("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger", children: error }) : null,
    notice ? /* @__PURE__ */ jsx14("p", { className: "rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-xs font-semibold text-buy", children: notice }) : null,
    /* @__PURE__ */ jsxs13("div", { className: "flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-line bg-surface px-3 py-2", children: [
      /* @__PURE__ */ jsxs13("span", { className: "inline-flex items-baseline gap-1.5", children: [
        /* @__PURE__ */ jsx14("span", { className: "text-sm font-extrabold tabular-nums text-text", children: slots.length }),
        /* @__PURE__ */ jsxs13("span", { className: "text-[11px] text-text-muted", children: [
          plural(slots.length, "\u043C\u0456\u0441\u0446\u0435", "\u043C\u0456\u0441\u0446\u044F", "\u043C\u0456\u0441\u0446\u044C"),
          " \u043D\u0430 \u0441\u0430\u0439\u0442\u0456"
        ] })
      ] }),
      /* @__PURE__ */ jsxs13("span", { className: "inline-flex items-baseline gap-1.5", children: [
        /* @__PURE__ */ jsx14("span", { className: "text-sm font-extrabold tabular-nums text-primary", children: open.length }),
        /* @__PURE__ */ jsx14("span", { className: "text-[11px] text-text-muted", children: "\u0432\u0456\u0434\u043A\u0440\u0438\u0442\u043E \u0434\u043B\u044F \u043F\u0440\u043E\u0434\u0430\u0436\u0443" })
      ] }),
      /* @__PURE__ */ jsxs13("span", { className: "inline-flex items-baseline gap-1.5", children: [
        /* @__PURE__ */ jsx14("span", { className: "text-sm font-extrabold tabular-nums text-buy", children: live.length }),
        /* @__PURE__ */ jsxs13("span", { className: "text-[11px] text-text-muted", children: [
          plural(live.length, "\u0431\u0430\u043D\u0435\u0440 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F", "\u0431\u0430\u043D\u0435\u0440\u0438 \u043F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C\u0441\u044F", "\u0431\u0430\u043D\u0435\u0440\u0456\u0432 \u043F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C\u0441\u044F"),
          " ",
          "\u0437\u0430\u0440\u0430\u0437"
        ] })
      ] }),
      /* @__PURE__ */ jsx14(
        NavLink3,
        {
          to: bannerAdsPath("banners", "home"),
          className: "ml-auto text-[11px] font-bold text-primary transition-colors hover:underline",
          children: "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0431\u0430\u043D\u0435\u0440 \u2192"
        }
      )
    ] }),
    /* @__PURE__ */ jsx14("ul", { className: "space-y-2.5", children: slots.map((slot) => {
      const inSlot = bySlot[slot.key] || [];
      const shown = inSlot.find((banner) => banner.state === "active") || null;
      const isEditing = editing === slot.key;
      const isBusy = busy === slot.key;
      return /* @__PURE__ */ jsxs13("li", { className: CARD3, children: [
        /* @__PURE__ */ jsxs13("div", { className: "flex flex-wrap items-start gap-3 p-3", children: [
          /* @__PURE__ */ jsxs13("div", { className: "w-40 shrink-0", children: [
            /* @__PURE__ */ jsx14(
              "div",
              {
                className: "grid place-items-center overflow-hidden rounded-lg border border-line bg-bg",
                style: { aspectRatio: slot.ratio.replace("/", " / ") },
                children: shown?.imageUrl ? /* @__PURE__ */ jsx14(
                  "img",
                  {
                    src: shown.imageUrl,
                    alt: shown.title || slot.label,
                    loading: "lazy",
                    className: "h-full w-full object-cover",
                    style: { backgroundColor: shown.avgColor || void 0 }
                  }
                ) : /* @__PURE__ */ jsx14("span", { className: "px-2 text-center text-[10px] font-semibold leading-tight text-text-muted", children: "\u041F\u043E\u0440\u043E\u0436\u043D\u044C\u043E \u2014 \u043F\u043E\u043A\u0443\u043F\u0446\u044E \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C" })
              }
            ),
            /* @__PURE__ */ jsxs13("p", { className: "mt-1 text-[10px] leading-snug text-text-muted", children: [
              slot.maxWidth,
              " px \xB7 \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044F ",
              slot.ratio,
              " \xB7 \u043C\u0456\u043D. \u0432\u0438\u0441\u043E\u0442\u0430 ",
              slot.minHeight,
              " px"
            ] })
          ] }),
          /* @__PURE__ */ jsxs13("div", { className: "min-w-0 flex-1", children: [
            /* @__PURE__ */ jsxs13("div", { className: "flex flex-wrap items-center gap-1.5", children: [
              /* @__PURE__ */ jsx14("span", { className: "truncate text-xs font-bold text-text", children: slot.label }),
              /* @__PURE__ */ jsx14(StatusChip, { tone: slot.visible ? "buy" : "neutral", children: slot.visible ? "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u043E" : "\u0417\u0430\u043A\u0440\u0438\u0442\u043E" }),
              /* @__PURE__ */ jsx14("span", { className: "rounded border border-line bg-bg px-1.5 py-0.5 font-mono text-[10px] text-text-muted", children: slot.key })
            ] }),
            /* @__PURE__ */ jsx14("p", { className: "mt-0.5 text-[11px] leading-snug text-text-muted", children: slot.description }),
            /* @__PURE__ */ jsxs13("p", { className: "mt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-text-muted", children: [
              PLACEMENT[slot.placement] || slot.placement,
              " \xB7 \u0443 \u043C\u0456\u0441\u0446\u0456",
              " ",
              inSlot.length ? `${inSlot.length} ${plural(inSlot.length, "\u0431\u0430\u043D\u0435\u0440", "\u0431\u0430\u043D\u0435\u0440\u0438", "\u0431\u0430\u043D\u0435\u0440\u0456\u0432")}` : "\u0436\u043E\u0434\u043D\u043E\u0433\u043E \u0431\u0430\u043D\u0435\u0440\u0430"
            ] }),
            inSlot.length ? /* @__PURE__ */ jsx14("ul", { className: "mt-1 space-y-0.5", children: inSlot.slice(0, 3).map((banner) => {
              const meta = STATE[banner.state] || STATE.disabled;
              return /* @__PURE__ */ jsxs13("li", { className: "flex flex-wrap items-center gap-1.5", children: [
                /* @__PURE__ */ jsx14("span", { className: "truncate text-[11px] font-semibold text-text", children: banner.title || "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0438" }),
                /* @__PURE__ */ jsx14(StatusChip, { tone: meta.tone, children: meta.label }),
                banner.state === "active" && banner.daysLeft ? /* @__PURE__ */ jsxs13("span", { className: "text-[10px] text-text-muted", children: [
                  "\u0449\u0435 ",
                  banner.daysLeft,
                  " \u0434\u043D."
                ] }) : null
              ] }, banner.id);
            }) }) : null,
            /* @__PURE__ */ jsxs13("div", { className: "mt-1.5 flex flex-wrap items-center gap-1.5", children: [
              /* @__PURE__ */ jsx14(
                "button",
                {
                  type: "button",
                  onClick: () => isEditing ? setEditing("") : startEdit(slot),
                  className: "rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                  children: isEditing ? "\u0417\u0430\u043A\u0440\u0438\u0442\u0438" : "\u041D\u0430\u0437\u0432\u0430 \u0439 \u043E\u043F\u0438\u0441"
                }
              ),
              /* @__PURE__ */ jsx14(
                "button",
                {
                  type: "button",
                  onClick: () => toggleVisible(slot),
                  disabled: isBusy,
                  className: "rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50",
                  children: slot.visible ? "\u0417\u0430\u043A\u0440\u0438\u0442\u0438 \u0434\u043B\u044F \u043F\u0440\u043E\u0434\u0430\u0436\u0443" : "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u0434\u043B\u044F \u043F\u0440\u043E\u0434\u0430\u0436\u0443"
                }
              ),
              /* @__PURE__ */ jsx14(
                NavLink3,
                {
                  to: bannerAdsPath("banners", "home"),
                  className: "rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                  children: "\u041A\u0435\u0440\u0443\u0432\u0430\u0442\u0438 \u0431\u0430\u043D\u0435\u0440\u0430\u043C\u0438"
                }
              )
            ] })
          ] })
        ] }),
        isEditing && draft ? /* @__PURE__ */ jsxs13("div", { className: "border-t border-line p-3", children: [
          /* @__PURE__ */ jsxs13("div", { className: "grid gap-2.5 sm:grid-cols-2", children: [
            /* @__PURE__ */ jsxs13("label", { className: "block", children: [
              /* @__PURE__ */ jsx14("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u041D\u0430\u0437\u0432\u0430 \u043C\u0456\u0441\u0446\u044F" }),
              /* @__PURE__ */ jsx14(
                "input",
                {
                  className: INPUT3,
                  value: draft.label,
                  onChange: (event) => setField("label", event.target.value),
                  placeholder: "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434, \u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u2014 \u043F\u0456\u0434 \u0431\u0430\u043D\u0435\u0440\u043E\u043C"
                }
              )
            ] }),
            /* @__PURE__ */ jsxs13("label", { className: "block", children: [
              /* @__PURE__ */ jsx14("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u0440\u044F\u0434\u043E\u043A \u0443 \u0441\u043F\u0438\u0441\u043A\u0443" }),
              /* @__PURE__ */ jsx14(
                "input",
                {
                  type: "number",
                  inputMode: "numeric",
                  className: INPUT3,
                  value: draft.sortOrder,
                  onChange: (event) => setField("sortOrder", Number(event.target.value) || 0)
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ jsxs13("label", { className: "mt-2.5 block", children: [
            /* @__PURE__ */ jsx14("span", { className: "mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u044F\u0441\u043D\u0435\u043D\u043D\u044F \u0434\u043B\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u044F" }),
            /* @__PURE__ */ jsx14(
              "textarea",
              {
                rows: 2,
                className: INPUT3,
                value: draft.description,
                onChange: (event) => setField("description", event.target.value),
                placeholder: "\u0414\u0435 \u0441\u0442\u043E\u0457\u0442\u044C \u0441\u043C\u0443\u0433\u0430 \u0456 \u0445\u0442\u043E \u0457\u0457 \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u044C"
              }
            )
          ] }),
          /* @__PURE__ */ jsxs13("label", { className: "mt-2.5 flex items-start gap-2 rounded-lg border border-line bg-bg px-2.5 py-2", children: [
            /* @__PURE__ */ jsx14(
              "input",
              {
                type: "checkbox",
                checked: draft.visible !== false,
                onChange: (event) => setField("visible", event.target.checked),
                className: "mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--color-primary)]"
              }
            ),
            /* @__PURE__ */ jsx14("span", { className: "text-[11px] leading-snug text-text-muted", children: "\u041C\u0456\u0441\u0446\u0435 \u0432\u0456\u0434\u043A\u0440\u0438\u0442\u0435 \u0434\u043B\u044F \u043F\u0440\u043E\u0434\u0430\u0436\u0443. \u0417\u0430\u043A\u0440\u0438\u0442\u0435 \u043C\u0456\u0441\u0446\u0435 \u043D\u0435 \u043F\u0440\u043E\u043F\u043E\u043D\u0443\u0454\u0442\u044C\u0441\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u044F\u043C, \u0430 \u0432\u0436\u0435 \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u0456 \u0431\u0430\u043D\u0435\u0440\u0438 \u043B\u0438\u0448\u0430\u044E\u0442\u044C\u0441\u044F \u0432 \u043F\u0430\u043D\u0435\u043B\u0456 \u2014 \u0457\u0445 \u043C\u043E\u0436\u043D\u0430 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u043E\u0434\u043D\u0456\u0454\u044E \u043A\u043D\u043E\u043F\u043A\u043E\u044E." })
          ] }),
          /* @__PURE__ */ jsxs13("div", { className: "mt-2.5 flex flex-wrap items-center gap-2 border-t border-line pt-2.5", children: [
            /* @__PURE__ */ jsx14(
              "button",
              {
                type: "button",
                onClick: () => save(slot),
                disabled: saving,
                className: "rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50",
                children: saving ? "\u0417\u0431\u0435\u0440\u0456\u0433\u0430\u0454\u043C\u043E\u2026" : "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u043C\u0456\u0441\u0446\u0435"
              }
            ),
            /* @__PURE__ */ jsx14(
              "button",
              {
                type: "button",
                onClick: () => {
                  setEditing("");
                  setDraft(null);
                },
                className: "rounded-lg border border-line px-3 py-1.5 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                children: "\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438"
              }
            )
          ] })
        ] }) : null
      ] }, slot.key);
    }) }),
    /* @__PURE__ */ jsxs13("p", { className: "flex items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-text-muted", children: [
      /* @__PURE__ */ jsx14(AdminIcon, { paths: ICONS.eye, className: "mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" }),
      /* @__PURE__ */ jsx14("span", { children: "\u0428\u0438\u0440\u0438\u043D\u0443, \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044E \u0439 \u043C\u0456\u043D\u0456\u043C\u0430\u043B\u044C\u043D\u0443 \u0432\u0438\u0441\u043E\u0442\u0443 \u0437\u0430\u0434\u0430\u0454 \u0432\u0435\u0440\u0441\u0442\u043A\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u2014 \u0442\u0443\u0442 \u0432\u043E\u043D\u0438 \u043B\u0438\u0448\u0435 \u043F\u043E\u043A\u0430\u0437\u0430\u043D\u0456, \u0449\u043E\u0431 \u0432\u0438 \u0442\u043E\u0447\u043D\u043E \u0437\u043D\u0430\u043B\u0438, \u044F\u043A\u0435 \u0444\u043E\u0442\u043E \u043F\u0440\u043E\u0441\u0438\u0442\u0438 \u0432 \u0440\u0435\u043A\u043B\u0430\u043C\u043E\u0434\u0430\u0432\u0446\u044F. \u041E\u0434\u043D\u0430 \u043A\u0430\u0440\u0442\u0438\u043D\u043A\u0430 \u043D\u0435 \u043F\u0456\u0434\u0445\u043E\u0434\u0438\u0442\u044C \u0434\u043B\u044F \u0440\u0456\u0437\u043D\u0438\u0445 \u043C\u0456\u0441\u0446\u044C: \u0441\u043C\u0443\u0433\u0430 6:1 \u0456 \u0432\u0435\u0440\u0442\u0438\u043A\u0430\u043B\u044C\u043D\u0430 \u0440\u0435\u0439\u043A\u0430 1:3 \u2014 \u0446\u0435 \u0440\u0456\u0437\u043D\u0456 \u0444\u043E\u0442\u043E." })
    ] })
  ] });
}

// src/features/admin/bannerPricingTab.jsx
import { NavLink as NavLink4 } from "react-router-dom";

// src/features/admin/AdsPricingPanel.jsx
import { useCallback as useCallback7, useEffect as useEffect10, useMemo as useMemo7, useState as useState11 } from "react";
import { Link as Link5 } from "react-router-dom";

// src/features/admin/adsPricingDraft.js
var rowSeed = 0;
var newRowUid = () => `tariff-row-${rowSeed += 1}`;
function draftOf(state, code) {
  const service = (state?.services || []).find((row) => row.code === code);
  const tariffs = (state?.tariffs || []).filter((row) => row.serviceCode === code).slice().sort((a, b) => a.days - b.days);
  return {
    enabled: service ? service.enabled !== false : true,
    rows: tariffs.map((row) => ({
      uid: newRowUid(),
      days: String(row.days),
      price: String(row.price),
      active: row.active !== false
    }))
  };
}
function draftsOf(state) {
  const drafts = {};
  for (const def of PRICING_SERVICES) drafts[def.code] = draftOf(state, def.code);
  return drafts;
}
function parsePrice(value) {
  const raw = String(value ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (raw === "") return null;
  const number = Number(raw);
  return Number.isFinite(number) ? Math.round(number) : NaN;
}
var savedRows = (state, code) => (state?.tariffs || []).filter((row) => row.serviceCode === code).map((row) => ({ days: row.days, price: row.price, active: row.active !== false })).sort((a, b) => a.days - b.days);
var draftRows = (draft) => (draft?.rows || []).map((row) => ({
  days: normalizeDays(row.days),
  price: parsePrice(row.price),
  active: row.active !== false
})).sort((a, b) => a.days - b.days);
var sameRows = (a, b) => a.length === b.length && a.every((row, i) => row.days === b[i].days && row.price === b[i].price && row.active === b[i].active);
function savedTariffOf(state, code, days) {
  const wanted = normalizeDays(days);
  if (!wanted) return null;
  return savedRows(state, code).find((row) => row.days === wanted) || null;
}
function isDirty(state, code, draft) {
  if (!state || !draft) return false;
  const service = (state.services || []).find((row) => row.code === code);
  const enabled = service ? service.enabled !== false : true;
  return draft.enabled !== enabled || !sameRows(savedRows(state, code), draftRows(draft));
}
function validateDraft(draft, def) {
  const rowErrors = {};
  let error = "";
  if (!def) return { rowErrors, error: "" };
  if (!draft || !draft.rows.length) {
    return { rowErrors, error: "\u0414\u043E\u0434\u0430\u0439\u0442\u0435 \u0445\u043E\u0447\u0430 \u0431 \u043E\u0434\u0438\u043D \u0442\u0430\u0440\u0438\u0444 \u2014 \u0456\u043D\u0430\u043A\u0448\u0435 \u043F\u043E\u0441\u043B\u0443\u0433\u0443 \u043D\u0435\u043C\u0430 \u0437\u0430 \u0449\u043E \u043F\u0440\u043E\u0434\u0430\u0432\u0430\u0442\u0438" };
  }
  const seen = /* @__PURE__ */ new Map();
  for (const row of draft.rows) {
    const errors = {};
    const days = normalizeDays(row.days);
    if (!days) {
      errors.days = `\u0421\u0442\u0440\u043E\u043A \u2014 \u0446\u0456\u043B\u0435 \u0447\u0438\u0441\u043B\u043E \u0432\u0456\u0434 ${PRICING_MIN_DAYS} \u0434\u043E ${PRICING_MAX_DAYS} \u0434\u043D\u0456\u0432`;
    } else if (def.lockedDays && !def.lockedDays.includes(days)) {
      errors.days = `\xAB${def.shortLabel}\xBB \u043F\u0440\u043E\u0434\u0430\u0454\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u043D\u0430 ${def.lockedDays.join(", ")} \u0434\u043D\u0456\u0432`;
    } else if (seen.has(days)) {
      errors.days = `\u0422\u0430\u0440\u0438\u0444 \u043D\u0430 ${dayLabel(days)} \u0443\u0436\u0435 \u0454 \u2014 \u0434\u0443\u0431\u043B\u044E\u0432\u0430\u0442\u0438 \u043D\u0435 \u043C\u043E\u0436\u043D\u0430`;
    }
    const price = parsePrice(row.price);
    if (price === null) {
      errors.price = "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0446\u0456\u043D\u0443";
    } else if (!Number.isFinite(price) || price < 0 || price > PRICING_MAX_PRICE) {
      errors.price = `\u0426\u0456\u043D\u0430 \u2014 \u0432\u0456\u0434 0 \u0434\u043E ${PRICING_MAX_PRICE.toLocaleString("uk-UA")} \u20B4`;
    }
    if (days && !errors.days) seen.set(days, row.uid);
    if (Object.keys(errors).length) {
      rowErrors[row.uid] = errors;
      if (!error) error = errors.days || errors.price;
    }
  }
  return { rowErrors, error };
}
function toPayload(draft) {
  return {
    enabled: draft.enabled !== false,
    tariffs: (draft.rows || []).map((row) => ({
      days: normalizeDays(row.days),
      price: parsePrice(row.price),
      active: row.active !== false
    }))
  };
}
function draftChanges(state, code, draft) {
  const saved = savedRows(state, code);
  const next = draftRows(draft);
  const savedByDay = new Map(saved.map((row) => [row.days, row]));
  const nextByDay = new Map(next.filter((row) => row.days).map((row) => [row.days, row]));
  const price = [];
  const added = [];
  const removed = [];
  const off = [];
  const on = [];
  for (const [days, row] of nextByDay) {
    const before = savedByDay.get(days);
    if (!before) {
      added.push({ days, price: row.price, active: row.active });
      continue;
    }
    if (Number.isFinite(row.price) && row.price !== before.price) {
      price.push({ days, from: before.price, to: row.price });
    }
    if (before.active && !row.active) off.push(days);
    if (!before.active && row.active) on.push(days);
  }
  for (const row of saved) {
    if (!nextByDay.has(row.days)) removed.push({ days: row.days, price: row.price });
  }
  const service = (state?.services || []).find((row) => row.code === code);
  const wasEnabled = service ? service.enabled !== false : true;
  const isEnabled = draft?.enabled !== false;
  price.sort((a, b) => a.days - b.days);
  added.sort((a, b) => a.days - b.days);
  removed.sort((a, b) => a.days - b.days);
  const total = price.length + added.length + removed.length + off.length + on.length + (wasEnabled !== isEnabled ? 1 : 0);
  return {
    price,
    added,
    removed,
    off: off.sort((a, b) => a - b),
    on: on.sort((a, b) => a - b),
    serviceOff: wasEnabled && !isEnabled,
    serviceOn: !wasEnabled && isEnabled,
    total
  };
}
function changesSummary(changes) {
  if (!changes || !changes.total) return "";
  const parts = [];
  if (changes.price.length) {
    const first = changes.price.slice(0, 3).map((row) => `${dayLabel(row.days)} ${row.from} \u20B4 \u2192 ${row.to} \u20B4`);
    const rest = changes.price.length - first.length;
    parts.push(`\u0446\u0456\u043D\u0430: ${first.join(", ")}${rest > 0 ? ` \u0442\u0430 \u0449\u0435 ${rest}` : ""}`);
  }
  if (changes.added.length) parts.push(`\u0434\u043E\u0434\u0430\u043D\u043E \u0442\u0430\u0440\u0438\u0444\u0456\u0432: ${changes.added.length}`);
  if (changes.removed.length) parts.push(`\u043F\u0440\u0438\u0431\u0440\u0430\u043D\u043E \u0442\u0430\u0440\u0438\u0444\u0456\u0432: ${changes.removed.length}`);
  if (changes.off.length) parts.push(`\u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E: ${changes.off.map(dayLabel).join(", ")}`);
  if (changes.on.length) parts.push(`\u0443\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u043E: ${changes.on.map(dayLabel).join(", ")}`);
  if (changes.serviceOff) parts.push("\u043F\u043E\u0441\u043B\u0443\u0433\u0443 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u0434\u043B\u044F \u043F\u0440\u043E\u0434\u0430\u0436\u0443");
  if (changes.serviceOn) parts.push("\u043F\u043E\u0441\u043B\u0443\u0433\u0443 \u0432\u0456\u0434\u043A\u0440\u0438\u0442\u043E \u0434\u043B\u044F \u043F\u0440\u043E\u0434\u0430\u0436\u0443");
  return parts.join(" \xB7 ");
}

// src/services/promotionPricingApi.js
var adminRead = (path) => apiRequest(path, { headers: authHeader() });
var adminWrite = (method, path, body) => apiRequest(path, {
  method,
  headers: { ...authHeader(), "Content-Type": "application/json" },
  body: JSON.stringify(body ?? {})
});
function readState(data) {
  const state = normalizePricingState(
    { services: data?.services || [], tariffs: data?.tariffs || [] },
    { fillDefaults: false }
  );
  return {
    ...state,
    currency: data?.currency || "UAH",
    updatedAt: data?.updatedAt || null,
    history: Array.isArray(data?.history) ? data.history : []
  };
}
async function getAdminPromotionPricing() {
  const data = await adminRead("/admin/promotion-pricing");
  return readState(data);
}
async function savePromotionService(code, { enabled, tariffs }) {
  const body = {};
  if (enabled !== void 0) body.enabled = enabled !== false;
  if (Array.isArray(tariffs)) {
    body.tariffs = tariffs.map((row) => ({
      days: row.days,
      price: row.price,
      active: row.active !== false
    }));
  }
  const data = await adminWrite(
    "PATCH",
    `/admin/promotion-pricing/${encodeURIComponent(code)}`,
    body
  );
  return readState(data);
}

// src/features/admin/AdsPricingPanel.jsx
import { jsx as jsx15, jsxs as jsxs14 } from "react/jsx-runtime";
var CARD4 = "rounded-2xl border border-line bg-surface";
var ICON_BY_SERVICE = {
  vip: ICONS.star,
  top: ICONS.promote,
  bump: ICONS.bump,
  highlight: ICONS.sparkle,
  site_banner: ICONS.banners,
  tv_banner: ICONS.topBanner
};
var iconOf = (code) => ICON_BY_SERVICE[code] || ICONS.tariff;
function friendlyError4(err) {
  const message = String(err?.message || "");
  const match = message.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/);
  if (match) return match[1];
  if (/\(401\)|Unauthorized/i.test(message)) {
    return "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u043F\u0430\u043D\u0435\u043B\u044C \u0449\u0435 \u0440\u0430\u0437, \u0449\u043E\u0431 \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0446\u0456\u043D\u0438.";
  }
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return "\u041D\u0435\u043C\u0430\u0454 \u0437\u0432\u2019\u044F\u0437\u043A\u0443 \u0456\u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C. \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0437\u2019\u0454\u0434\u043D\u0430\u043D\u043D\u044F \u0439 \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
  }
  return "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0446\u0456\u043D\u0438. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
}
function Chip3({ children, tone = "neutral" }) {
  return /* @__PURE__ */ jsx15(StatusChip, { tone, size: "xs", children });
}
function summaryOf(state, code) {
  const service = (state?.services || []).find((row) => row.code === code);
  const tariffs = (state?.tariffs || []).filter((row) => row.serviceCode === code);
  const active = tariffs.filter((row) => row.active);
  return {
    enabled: service ? service.enabled !== false : true,
    total: tariffs.length,
    active: active.length,
    from: active.length ? Math.min(...active.map((row) => row.price)) : null
  };
}
function PricingSaveBar({
  dirty = false,
  saving = false,
  saveError = "",
  validationError = "",
  changeLine = "",
  savedAt = null,
  hasTariffs = true,
  onSave,
  onReset
}) {
  const blocked = !dirty || saving || Boolean(validationError);
  return /* @__PURE__ */ jsxs14(
    "div",
    {
      className: `flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-line px-4 py-3.5 sm:px-5 ${dirty ? "sticky bottom-0 z-20 bg-surface/95 shadow-[0_-10px_24px_-18px_rgba(0,0,0,.45)] backdrop-blur" : "bg-bg/60"}`,
      children: [
        /* @__PURE__ */ jsx15("div", { className: "min-w-0 flex-1", children: saveError ? /* @__PURE__ */ jsxs14("p", { className: "flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-danger", children: [
          /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M12 9v4", "M12 17h.01"], className: "mt-0.5 h-3.5 w-3.5 shrink-0" }),
          saveError
        ] }) : validationError && dirty ? /* @__PURE__ */ jsxs14("p", { className: "flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-danger", children: [
          /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M12 9v4", "M12 17h.01"], className: "mt-0.5 h-3.5 w-3.5 shrink-0" }),
          validationError
        ] }) : dirty ? /* @__PURE__ */ jsxs14("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsxs14("p", { className: "flex items-center gap-1.5 text-xs font-semibold text-primary", children: [
            /* @__PURE__ */ jsx15("span", { className: "h-1.5 w-1.5 rounded-full bg-gold" }),
            "\u041D\u0435\u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456 \u0437\u043C\u0456\u043D\u0438 \u2014 \u043D\u0430\u0442\u0438\u0441\u043D\u0456\u0442\u044C \xAB\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438\xBB"
          ] }),
          changeLine && /* @__PURE__ */ jsx15("p", { className: "mt-0.5 truncate text-[11px] leading-relaxed text-text-muted", title: changeLine, children: changeLine })
        ] }) : savedAt ? /* @__PURE__ */ jsxs14("p", { className: "flex items-center gap-1.5 text-xs font-semibold text-buy", children: [
          /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M20 6 9 17l-5-5"], className: "h-3.5 w-3.5" }),
          "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E ",
          dateTime(savedAt)
        ] }) : /* @__PURE__ */ jsxs14("p", { className: "flex items-center gap-1.5 text-xs text-text-muted", children: [
          /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M20 6 9 17l-5-5"], className: "h-3.5 w-3.5" }),
          hasTariffs ? "\u0426\u0456\u043D\u0438 \u0446\u0456\u0454\u0457 \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456" : "\u0423 \u0446\u0456\u0454\u0457 \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u0442\u0430\u0440\u0438\u0444\u0456\u0432"
        ] }) }),
        /* @__PURE__ */ jsxs14("div", { className: "flex shrink-0 items-center gap-2", children: [
          /* @__PURE__ */ jsx15(
            "button",
            {
              type: "button",
              onClick: onReset,
              disabled: !dirty || saving,
              className: "rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-text/25 hover:text-text disabled:cursor-not-allowed disabled:opacity-50",
              children: "\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438"
            }
          ),
          /* @__PURE__ */ jsxs14(
            "button",
            {
              type: "button",
              onClick: onSave,
              disabled: blocked,
              title: validationError && dirty ? validationError : void 0,
              className: "inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-brass-deep px-4 py-2 text-xs font-bold text-white shadow-sm shadow-primary/25 transition-all hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50",
              children: [
                saving ? /* @__PURE__ */ jsx15("span", { className: "h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" }) : /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z", "M17 21v-8H7v8", "M7 3v5h8"], className: "h-3.5 w-3.5" }),
                "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438"
              ]
            }
          )
        ] })
      ]
    }
  );
}
function AdsPricingPanel({ initialState = null }) {
  const [state, setState] = useState11(initialState);
  const [drafts, setDrafts] = useState11(() => initialState ? draftsOf(initialState) : {});
  const [activeCode, setActiveCode] = useState11(PRICING_SERVICES[0].code);
  const [loading, setLoading] = useState11(!initialState);
  const [loadError, setLoadError] = useState11("");
  const [saving, setSaving] = useState11(false);
  const [saveError, setSaveError] = useState11("");
  const [savedNote, setSavedNote] = useState11(null);
  const load = useCallback7(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await getAdminPromotionPricing();
      setState(data);
      setDrafts(draftsOf(data));
      setSaveError("");
    } catch (err) {
      setLoadError(friendlyError4(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect10(() => {
    if (initialState) return;
    load();
  }, [load, initialState]);
  useEffect10(() => {
    setSaveError("");
  }, [activeCode]);
  const def = pricingServiceDef(activeCode);
  const draft = drafts[activeCode];
  const history = Array.isArray(state?.history) ? state.history : [];
  const validation = useMemo7(() => validateDraft(draft, def), [draft, def]);
  const dirty = useMemo7(() => isDirty(state, activeCode, draft), [state, activeCode, draft]);
  const changes = useMemo7(
    () => dirty ? draftChanges(state, activeCode, draft) : null,
    [dirty, state, activeCode, draft]
  );
  const dirtyCodes = useMemo7(() => {
    const codes = /* @__PURE__ */ new Set();
    for (const serviceDef of PRICING_SERVICES) {
      if (drafts[serviceDef.code] && isDirty(state, serviceDef.code, drafts[serviceDef.code])) {
        codes.add(serviceDef.code);
      }
    }
    return codes;
  }, [drafts, state]);
  const patchDraft = useCallback7(
    (updater) => {
      setSaveError("");
      setSavedNote(null);
      setDrafts((prev) => ({ ...prev, [activeCode]: updater(prev[activeCode]) }));
    },
    [activeCode]
  );
  function updateRow(uid, patch2) {
    patchDraft((current) => ({
      ...current,
      rows: current.rows.map((row) => row.uid === uid ? { ...row, ...patch2 } : row)
    }));
  }
  function removeRow(uid) {
    patchDraft((current) => ({ ...current, rows: current.rows.filter((row) => row.uid !== uid) }));
  }
  function addRow() {
    patchDraft((current) => {
      const used = new Set(current.rows.map((row) => normalizeDays(row.days)).filter(Boolean));
      const longest = Math.max(0, ...used);
      let days = longest ? longest + 7 : 7;
      if (days > PRICING_MAX_DAYS) days = PRICING_MAX_DAYS;
      while (used.has(days) && days < PRICING_MAX_DAYS) days += 1;
      if (used.has(days)) {
        days = 1;
        while (used.has(days) && days <= PRICING_MAX_DAYS) days += 1;
      }
      const lastPrice = current.rows.length ? current.rows[current.rows.length - 1].price : "99";
      const rows = [...current.rows, { uid: newRowUid(), days: String(days), price: lastPrice, active: true }];
      rows.sort((a, b) => normalizeDays(a.days) - normalizeDays(b.days));
      return { ...current, rows };
    });
  }
  function resetDraft() {
    setSaveError("");
    setSavedNote(null);
    setDrafts((prev) => ({ ...prev, [activeCode]: draftOf(state, activeCode) }));
  }
  async function handleSave() {
    if (!draft || !def) return;
    const check = validateDraft(draft, def);
    if (check.error) {
      setSaveError(check.error);
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const data = await savePromotionService(activeCode, toPayload(draft));
      setState(data);
      setDrafts((prev) => ({ ...prev, [activeCode]: draftOf(data, activeCode) }));
      setSavedNote({ code: activeCode, at: (/* @__PURE__ */ new Date()).toISOString() });
    } catch (err) {
      setSaveError(friendlyError4(err));
    } finally {
      setSaving(false);
    }
  }
  if (loading) {
    return /* @__PURE__ */ jsxs14("div", { className: "space-y-4", children: [
      /* @__PURE__ */ jsx15("div", { className: "h-24 animate-pulse rounded-2xl border border-line bg-surface" }),
      /* @__PURE__ */ jsx15("div", { className: "h-64 animate-pulse rounded-2xl border border-line bg-surface" })
    ] });
  }
  if (loadError) {
    return /* @__PURE__ */ jsx15("section", { className: `${CARD4} px-5 py-6`, children: /* @__PURE__ */ jsxs14("div", { className: "flex items-start gap-3", children: [
      /* @__PURE__ */ jsx15("span", { className: "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-danger/10 text-danger", children: /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M12 9v4", "M12 17h.01", "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"], className: "h-5 w-5" }) }),
      /* @__PURE__ */ jsxs14("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx15("h2", { className: "font-serif text-lg font-bold text-text", children: "\u0426\u0456\u043D\u0438 \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u043B\u0438\u0441\u044F" }),
        /* @__PURE__ */ jsx15("p", { className: "mt-1 text-sm leading-relaxed text-text-muted", children: loadError }),
        /* @__PURE__ */ jsxs14(
          "button",
          {
            type: "button",
            onClick: load,
            className: "mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-[.99]",
            children: [
              /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M21 12a9 9 0 1 1-3-6.7", "M21 3v6h-6"], className: "h-4 w-4" }),
              "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437"
            ]
          }
        )
      ] })
    ] }) });
  }
  const activeSummary = summaryOf(state, activeCode);
  const draftActive = (draft?.rows || []).filter((row) => row.active !== false);
  const draftPrices = draftActive.map((row) => parsePrice(row.price)).filter((v) => Number.isFinite(v));
  const changeLine = changesSummary(changes);
  return /* @__PURE__ */ jsxs14("div", { className: "space-y-4", children: [
    /* @__PURE__ */ jsx15("section", { className: `${CARD4} px-4 py-3.5 sm:px-5`, children: /* @__PURE__ */ jsxs14("div", { className: "flex flex-wrap items-start justify-between gap-3", children: [
      /* @__PURE__ */ jsxs14("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx15("h2", { className: "font-serif text-base font-bold text-text", children: "\u041F\u0440\u0430\u0439\u0441 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0445 \u043F\u043E\u0441\u043B\u0443\u0433" }),
        /* @__PURE__ */ jsx15("p", { className: "mt-0.5 max-w-2xl text-xs leading-relaxed text-text-muted", children: "\u0428\u0456\u0441\u0442\u044C \u043F\u043E\u0441\u043B\u0443\u0433 \u2014 \u0448\u0456\u0441\u0442\u044C \u043E\u043A\u0440\u0435\u043C\u0438\u0445 \u043F\u0440\u0430\u0439\u0441\u0456\u0432. \u0412\u0438\u0431\u0435\u0440\u0456\u0442\u044C \u043F\u043E\u0441\u043B\u0443\u0433\u0443, \u0437\u043C\u0456\u043D\u0456\u0442\u044C \u0446\u0456\u043D\u0443 \u0447\u0438 \u0441\u0442\u0440\u043E\u043A \u0456 \u0437\u0431\u0435\u0440\u0435\u0436\u0456\u0442\u044C: \u0456\u043D\u0448\u0456 \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \u0432\u0456\u0434 \u0446\u044C\u043E\u0433\u043E \u043D\u0435 \u0437\u043C\u0456\u043D\u044F\u0442\u044C\u0441\u044F." })
      ] }),
      /* @__PURE__ */ jsxs14("div", { className: "flex shrink-0 items-center gap-2", children: [
        /* @__PURE__ */ jsxs14("span", { className: "text-[11px] leading-tight text-text-muted", children: [
          state?.updatedAt ? `\u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043E ${dateTime(state.updatedAt)}` : "\u0446\u0456\u043D\u0438 \u0449\u0435 \u043D\u0435 \u0437\u043C\u0456\u043D\u044E\u0432\u0430\u043B\u0438\u0441\u044F",
          /* @__PURE__ */ jsx15("br", {}),
          /* @__PURE__ */ jsx15("span", { className: "text-text-muted/80", children: "\u0432\u0430\u043B\u044E\u0442\u0430 \u2014 \u0433\u0440\u0438\u0432\u043D\u044F (\u20B4)" })
        ] }),
        /* @__PURE__ */ jsxs14(
          "button",
          {
            type: "button",
            onClick: load,
            disabled: dirtyCodes.size > 0,
            title: dirtyCodes.size > 0 ? "\u0421\u043F\u0435\u0440\u0448\u0443 \u0437\u0431\u0435\u0440\u0435\u0436\u0456\u0442\u044C \u0430\u0431\u043E \u0441\u043A\u0430\u0441\u0443\u0439\u0442\u0435 \u043D\u0435\u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456 \u0437\u043C\u0456\u043D\u0438" : "\u041F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u0438 \u0446\u0456\u043D\u0438 \u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u0430 \u0449\u0435 \u0440\u0430\u0437",
            className: "inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50",
            children: [
              /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M21 12a9 9 0 1 1-3-6.7", "M21 3v6h-6"], className: "h-3.5 w-3.5" }),
              "\u041E\u043D\u043E\u0432\u0438\u0442\u0438"
            ]
          }
        )
      ] })
    ] }) }),
    /* @__PURE__ */ jsx15("section", { className: CARD4, children: /* @__PURE__ */ jsx15("div", { className: "-mx-1 px-1 table-scroll sm:mx-0 sm:px-0", children: /* @__PURE__ */ jsx15(
      "div",
      {
        role: "group",
        "aria-label": "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u043F\u043E\u0441\u043B\u0443\u0433\u0438",
        className: "flex w-max gap-2 p-2.5 sm:w-auto sm:flex-wrap",
        children: PRICING_SERVICES.map((serviceDef) => {
          const summary = summaryOf(state, serviceDef.code);
          const isActive = serviceDef.code === activeCode;
          const unsaved = dirtyCodes.has(serviceDef.code);
          return /* @__PURE__ */ jsxs14(
            "button",
            {
              type: "button",
              "aria-pressed": isActive,
              onClick: () => setActiveCode(serviceDef.code),
              className: `flex min-w-[10.5rem] shrink-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all ${isActive ? "border-primary bg-gradient-to-br from-primary to-brass-deep text-white shadow-md shadow-primary/25" : "border-line bg-surface text-text hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm"}`,
              children: [
                /* @__PURE__ */ jsx15(
                  "span",
                  {
                    className: `grid h-8 w-8 shrink-0 place-items-center rounded-lg ${isActive ? "bg-white/20 text-white" : "bg-primary/10 text-primary"}`,
                    children: /* @__PURE__ */ jsx15(AdminIcon, { paths: iconOf(serviceDef.code), className: "h-4 w-4" })
                  }
                ),
                /* @__PURE__ */ jsxs14("span", { className: "min-w-0 flex-1", children: [
                  /* @__PURE__ */ jsxs14("span", { className: "flex items-center gap-1.5", children: [
                    /* @__PURE__ */ jsx15("span", { className: "truncate text-xs font-bold leading-tight", children: serviceDef.label }),
                    unsaved && /* @__PURE__ */ jsx15(
                      "span",
                      {
                        "aria-label": "\u0404 \u043D\u0435\u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456 \u0437\u043C\u0456\u043D\u0438",
                        title: "\u0404 \u043D\u0435\u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456 \u0437\u043C\u0456\u043D\u0438",
                        className: `h-1.5 w-1.5 shrink-0 rounded-full ${isActive ? "bg-white" : "bg-gold"}`
                      }
                    )
                  ] }),
                  /* @__PURE__ */ jsx15(
                    "span",
                    {
                      className: `mt-0.5 block truncate text-[10px] leading-tight ${isActive ? "text-white/80" : "text-text-muted"}`,
                      children: !summary.enabled ? "\u043F\u043E\u0441\u043B\u0443\u0433\u0443 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E" : summary.from === null ? "\u043D\u0435\u043C\u0430\u0454 \u0442\u0430\u0440\u0438\u0444\u0456\u0432" : `\u0432\u0456\u0434 ${money(summary.from)} \xB7 ${summary.active} ${plural(
                        summary.active,
                        "\u0442\u0430\u0440\u0438\u0444",
                        "\u0442\u0430\u0440\u0438\u0444\u0438",
                        "\u0442\u0430\u0440\u0438\u0444\u0456\u0432"
                      )}`
                    }
                  )
                ] })
              ]
            },
            serviceDef.code
          );
        })
      }
    ) }) }),
    draft && def ? /* @__PURE__ */ jsxs14("section", { id: "pricing-service-editor", className: CARD4, children: [
      /* @__PURE__ */ jsxs14("header", { className: "flex flex-wrap items-start gap-3 border-b border-line px-4 py-4 sm:px-5", children: [
        /* @__PURE__ */ jsx15("span", { className: "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold to-primary text-dark shadow-sm shadow-primary/25", children: /* @__PURE__ */ jsx15(AdminIcon, { paths: iconOf(def.code), className: "h-5 w-5" }) }),
        /* @__PURE__ */ jsxs14("div", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsx15("h2", { className: "font-serif text-lg font-bold leading-tight text-text", children: def.label }),
          /* @__PURE__ */ jsx15("p", { className: "mt-0.5 text-xs leading-relaxed text-text-muted", children: def.hint }),
          /* @__PURE__ */ jsxs14("div", { className: "mt-2 flex flex-wrap items-center gap-1.5", children: [
            /* @__PURE__ */ jsx15(Chip3, { tone: draft.enabled ? "green" : "red", children: draft.enabled ? "\u043F\u0440\u043E\u0434\u0430\u0454\u0442\u044C\u0441\u044F" : "\u043D\u0435 \u043F\u0440\u043E\u0434\u0430\u0454\u0442\u044C\u0441\u044F" }),
            /* @__PURE__ */ jsxs14(Chip3, { children: [
              draft.rows.length,
              " ",
              plural(draft.rows.length, "\u0442\u0430\u0440\u0438\u0444", "\u0442\u0430\u0440\u0438\u0444\u0438", "\u0442\u0430\u0440\u0438\u0444\u0456\u0432")
            ] }),
            draftActive.length < draft.rows.length && /* @__PURE__ */ jsxs14(Chip3, { tone: "gold", children: [
              draft.rows.length - draftActive.length,
              " \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E"
            ] }),
            draftPrices.length > 0 && /* @__PURE__ */ jsxs14(Chip3, { children: [
              "\u0432\u0456\u0434 ",
              money(Math.min(...draftPrices))
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs14("div", { className: "flex shrink-0 flex-col items-start gap-1 sm:items-end", children: [
          /* @__PURE__ */ jsx15("span", { className: "text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u0441\u043B\u0443\u0433\u0430 \u043F\u0440\u043E\u0434\u0430\u0454\u0442\u044C\u0441\u044F" }),
          /* @__PURE__ */ jsx15(
            ToggleSwitch,
            {
              checked: draft.enabled,
              disabled: saving,
              label: `\u041F\u043E\u0441\u043B\u0443\u0433\u0430 \xAB${def.label}\xBB \u043F\u0440\u043E\u0434\u0430\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456`,
              onText: "\u041F\u0440\u043E\u0434\u0430\u0454\u0442\u044C\u0441\u044F",
              offText: "\u041D\u0435 \u043F\u0440\u043E\u0434\u0430\u0454\u0442\u044C\u0441\u044F",
              onChange: (next) => patchDraft((current) => ({ ...current, enabled: next }))
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsx15("ul", { className: "space-y-2 px-4 py-3 sm:px-5", children: draft.rows.map((row) => {
        const saved = savedTariffOf(state, activeCode, row.days);
        return /* @__PURE__ */ jsx15(
          PromotionTariffRow,
          {
            row,
            locked: Boolean(def.lockedDays),
            saving,
            errors: validation.rowErrors[row.uid],
            canRemove: draft.rows.length > 1,
            savedPrice: saved ? saved.price : null,
            onChange: (patch2) => updateRow(row.uid, patch2),
            onRemove: () => removeRow(row.uid)
          },
          row.uid
        );
      }) }),
      /* @__PURE__ */ jsx15("div", { className: "border-t border-line px-4 py-3 sm:px-5", children: def.lockedDays ? /* @__PURE__ */ jsxs14("p", { className: "flex flex-wrap items-center gap-2 text-xs leading-relaxed text-text-muted", children: [
        /* @__PURE__ */ jsxs14("span", { className: "inline-flex items-center gap-1 font-semibold text-text", children: [
          /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M5 11h14v10H5z", "M8 11V7a4 4 0 0 1 8 0v4"], className: "h-3.5 w-3.5" }),
          "\u0424\u0456\u043A\u0441\u043E\u0432\u0430\u043D\u0438\u0439 \u043D\u0430\u0431\u0456\u0440 \u0441\u0442\u0440\u043E\u043A\u0456\u0432:"
        ] }),
        def.lockedDays.map((days) => /* @__PURE__ */ jsx15(
          "span",
          {
            className: "rounded-lg border border-line bg-bg px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-text",
            children: dayLabel(days)
          },
          days
        )),
        /* @__PURE__ */ jsx15("span", { className: "text-text-muted", children: "\u2014 \u0446\u0456\u043D\u0443 \u043A\u043E\u0436\u043D\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0443 \u043C\u043E\u0436\u043D\u0430 \u0437\u043C\u0456\u043D\u0438\u0442\u0438, \u0430 \u0441\u0430\u043C \u0441\u0442\u0440\u043E\u043A \u043F\u0440\u0438\u0431\u0440\u0430\u0442\u0438 \u0447\u0438 \u0434\u043E\u0434\u0430\u0442\u0438 \u043D\u0435 \u043C\u043E\u0436\u043D\u0430." })
      ] }) : /* @__PURE__ */ jsxs14("div", { className: "flex flex-wrap items-center gap-3", children: [
        /* @__PURE__ */ jsxs14(
          "button",
          {
            type: "button",
            onClick: addRow,
            disabled: saving,
            className: "inline-flex items-center gap-1.5 rounded-lg border border-primary/35 bg-primary/5 px-3 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/10 disabled:opacity-50",
            children: [
              /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M12 5v14", "M5 12h14"], className: "h-3.5 w-3.5" }),
              "\u0414\u043E\u0434\u0430\u0442\u0438 \u0442\u0430\u0440\u0438\u0444"
            ]
          }
        ),
        /* @__PURE__ */ jsx15("p", { className: "text-xs leading-relaxed text-text-muted", children: "\u041D\u043E\u0432\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u0434\u043E\u0434\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u0446\u0456\u043D\u043E\u044E \u043F\u043E\u043F\u0435\u0440\u0435\u0434\u043D\u044C\u043E\u0433\u043E \u2014 \u0432\u043F\u0438\u0448\u0456\u0442\u044C \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0443. \u041E\u0434\u0438\u043D \u0441\u0442\u0440\u043E\u043A \u2014 \u043E\u0434\u0438\u043D \u0442\u0430\u0440\u0438\u0444, \u0434\u0443\u0431\u043B\u0456\u0432 \u043D\u0435 \u0431\u0443\u0434\u0435." })
      ] }) }),
      /* @__PURE__ */ jsx15(
        PricingSaveBar,
        {
          dirty,
          saving,
          saveError,
          validationError: validation.error,
          changeLine,
          savedAt: savedNote?.code === activeCode ? savedNote.at : null,
          hasTariffs: activeSummary.total > 0,
          onSave: handleSave,
          onReset: resetDraft
        }
      )
    ] }) : null,
    history.length > 0 && /* @__PURE__ */ jsxs14("section", { className: CARD4, children: [
      /* @__PURE__ */ jsxs14("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5", children: [
        /* @__PURE__ */ jsxs14("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx15("h2", { className: "font-serif text-base font-bold text-text", children: "\u041E\u0441\u0442\u0430\u043D\u043D\u0456 \u0437\u043C\u0456\u043D\u0438 \u0446\u0456\u043D" }),
          /* @__PURE__ */ jsx15("p", { className: "mt-0.5 text-xs text-text-muted", children: "\u041A\u043E\u0436\u043D\u0430 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0430 \u0446\u0456\u043D\u0430 \u043B\u0438\u0448\u0430\u0454 \u0442\u0443\u0442 \u0441\u043B\u0456\u0434 \u2014 \u0432\u0438\u0434\u043D\u043E, \u0449\u043E \u0431\u0443\u043B\u043E \u0456 \u0449\u043E \u0441\u0442\u0430\u043B\u043E." })
        ] }),
        /* @__PURE__ */ jsx15(Chip3, { children: history.length })
      ] }),
      /* @__PURE__ */ jsx15("ul", { className: "divide-y divide-line", children: history.slice(0, 8).map((row) => {
        const serviceDef = pricingServiceDef(row.serviceCode);
        const up = Number(row.newPrice) > Number(row.oldPrice);
        return /* @__PURE__ */ jsxs14(
          "li",
          {
            className: "flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5",
            children: [
              /* @__PURE__ */ jsxs14("span", { className: "min-w-0 text-xs font-semibold text-text", children: [
                serviceDef?.shortLabel || row.serviceCode,
                " \xB7 ",
                dayLabel(row.days)
              ] }),
              /* @__PURE__ */ jsxs14("span", { className: "flex items-center gap-2 text-xs tabular-nums", children: [
                /* @__PURE__ */ jsx15("span", { className: "text-text-muted line-through", children: money(row.oldPrice) }),
                /* @__PURE__ */ jsx15(
                  AdminIcon,
                  {
                    paths: ["M5 12h14", "M13 6l6 6-6 6"],
                    className: "h-3 w-3 text-text-muted/60"
                  }
                ),
                /* @__PURE__ */ jsx15("span", { className: `font-bold ${up ? "text-price" : "text-buy"}`, children: money(row.newPrice) }),
                /* @__PURE__ */ jsx15("span", { className: "text-[11px] text-text-muted", children: dateTime(row.createdAt) })
              ] })
            ]
          },
          row.id || `${row.serviceCode}-${row.days}-${row.createdAt}`
        );
      }) })
    ] }),
    /* @__PURE__ */ jsxs14("section", { className: "rounded-2xl border border-dashed border-primary/30 bg-primary/[0.04] px-4 py-3.5 sm:px-5", children: [
      /* @__PURE__ */ jsx15("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary", children: "\u042F\u043A \u0446\u0435 \u043F\u0440\u0430\u0446\u044E\u0454" }),
      /* @__PURE__ */ jsx15("p", { className: "mt-1.5 max-w-3xl text-xs leading-relaxed text-text-muted", children: "\u041A\u043E\u0436\u043D\u0430 \u043F\u043E\u0441\u043B\u0443\u0433\u0430 \u043C\u0430\u0454 \u0432\u043B\u0430\u0441\u043D\u0438\u0439 \u0441\u043F\u0438\u0441\u043E\u043A \u0441\u0442\u0440\u043E\u043A\u0456\u0432 \u0456 \u0446\u0456\u043D, \u0456 \u0437\u0431\u0435\u0440\u0456\u0433\u0430\u0454\u0442\u044C\u0441\u044F \u043E\u043A\u0440\u0435\u043C\u043E \u2014 \u0437\u043C\u0456\u043D\u0430 \u0446\u0456\u043D\u0438 VIP \u043D\u0435 \u0447\u0456\u043F\u0430\u0454 \u0422\u041E\u041F, \u043F\u0456\u0434\u043D\u044F\u0442\u0442\u044F, \u0432\u0438\u0434\u0456\u043B\u0435\u043D\u043D\u044F \u0447\u0438 \u0431\u0430\u043D\u0435\u0440\u0438. \u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0430 \u0446\u0456\u043D\u0430 \u0434\u0456\u0454 \u0434\u043B\u044F \u043D\u043E\u0432\u0438\u0445 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C. \u041D\u0430\u044F\u0432\u043D\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F, \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457, \u043F\u043B\u0430\u0442\u0435\u0436\u0456, \u0444\u043E\u0440\u043C\u0430 \u043F\u043E\u0434\u0430\u043D\u043D\u044F \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0442\u0430 \u043F\u0440\u0430\u0432\u0438\u043B\u0430 \u043F\u043E\u043A\u0430\u0437\u0443 VIP \u0456 \u0422\u041E\u041F \u0437\u0430\u043B\u0438\u0448\u0430\u044E\u0442\u044C\u0441\u044F \u0431\u0435\u0437 \u0437\u043C\u0456\u043D. \u0410\u043A\u0446\u0456\u0457 \u0442\u0430 \u0437\u043D\u0438\u0436\u043A\u0438 \u0436\u0438\u0432\u0443\u0442\u044C \u043D\u0430 \u0432\u043A\u043B\u0430\u0434\u0446\u0456 \xAB\u0417\u043D\u0438\u0436\u043A\u0438\xBB: \u0432\u043E\u043D\u0438 \u0434\u0456\u044E\u0442\u044C \u043F\u043E\u0432\u0435\u0440\u0445 \u0446\u044C\u043E\u0433\u043E \u043F\u0440\u0430\u0439\u0441\u0443 \u0439 \u043D\u0435 \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u0443\u044E\u0442\u044C \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456 \u0446\u0456\u043D\u0438." }),
      /* @__PURE__ */ jsxs14(
        Link5,
        {
          to: bannerAdsPath("stats"),
          className: "mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-brass-deep",
          children: [
            /* @__PURE__ */ jsx15(AdminIcon, { paths: ["M15 18l-6-6 6-6"], className: "h-3.5 w-3.5" }),
            "\u0423\u0441\u0456 \u0432\u043A\u043B\u0430\u0434\u043A\u0438 \u0440\u0435\u043A\u043B\u0430\u043C\u0438"
          ]
        }
      )
    ] })
  ] });
}

// src/features/admin/AdsPromotionsPanel.jsx
import { useCallback as useCallback8, useEffect as useEffect12, useMemo as useMemo9, useState as useState13 } from "react";
import { Link as Link6 } from "react-router-dom";

// src/features/admin/AdPromotionDialog.jsx
import { useEffect as useEffect11, useMemo as useMemo8, useState as useState12 } from "react";

// src/lib/adPromotions.js
var AD_PROMOTION_TIMEZONE = "Europe/Kyiv";
var AD_DISCOUNT_TYPES = {
  percent: "\u0412\u0456\u0434\u0441\u043E\u0442\u043E\u043A",
  fixed: "\u0424\u0456\u043A\u0441\u043E\u0432\u0430\u043D\u0430 \u0441\u0443\u043C\u0430"
};
var AD_PROMOTION_STATUS = {
  scheduled: "\u0417\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u0430",
  active: "\u0414\u0456\u0454",
  paused: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u0430",
  ended: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0430"
};
var AD_PROMOTION_EVENT_LABELS = {
  created: "\u0421\u0442\u0432\u043E\u0440\u0435\u043D\u043E",
  updated: "\u0417\u043C\u0456\u043D\u0435\u043D\u043E",
  paused: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E",
  resumed: "\u0423\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u043E",
  ended_early: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E \u0434\u043E\u0441\u0442\u0440\u043E\u043A\u043E\u0432\u043E",
  extended: "\u041F\u0440\u043E\u0434\u043E\u0432\u0436\u0435\u043D\u043E"
};
var AD_PROMOTION_MAX_PERCENT = 100;
var AD_PROMOTION_MAX_FIXED = 1e5;
var clean2 = (value) => String(value ?? "").trim();
var kyivFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: AD_PROMOTION_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
});
function kyivParts(value = Date.now()) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const out = {};
  for (const part of kyivFormatter.formatToParts(date)) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  if (out.hour === 24) out.hour = 0;
  return out;
}
function kyivOffsetMs(value = Date.now()) {
  const parts = kyivParts(value);
  if (!parts) return 0;
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  const date = value instanceof Date ? value : new Date(value);
  return asUtc - (date.getTime() - date.getMilliseconds());
}
function kyivLocalToIso(local) {
  const raw = clean2(local);
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(raw);
  if (!match) return "";
  const [, year, month, day, hour, minute, second = "0"] = match;
  const asUtc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second)
  );
  if (!Number.isFinite(asUtc)) return "";
  let instant = asUtc - kyivOffsetMs(new Date(asUtc));
  instant = asUtc - kyivOffsetMs(new Date(instant));
  const date = new Date(instant);
  return Number.isFinite(date.getTime()) ? date.toISOString() : "";
}
function toIsoMoment2(value) {
  const raw = clean2(value);
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(raw)) return kyivLocalToIso(raw);
  const date = new Date(raw);
  return Number.isFinite(date.getTime()) ? date.toISOString() : "";
}
function isoToKyivLocal(value) {
  const parts = kyivParts(value);
  if (!parts) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}
var KYIV_MONTHS = [
  "\u0441\u0456\u0447.",
  "\u043B\u044E\u0442.",
  "\u0431\u0435\u0440.",
  "\u043A\u0432\u0456\u0442.",
  "\u0442\u0440\u0430\u0432.",
  "\u0447\u0435\u0440\u0432.",
  "\u043B\u0438\u043F.",
  "\u0441\u0435\u0440\u043F.",
  "\u0432\u0435\u0440.",
  "\u0436\u043E\u0432\u0442.",
  "\u043B\u0438\u0441\u0442.",
  "\u0433\u0440\u0443\u0434."
];
function formatKyivDateTime2(value) {
  const parts = kyivParts(value);
  if (!parts) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${parts.day} ${KYIV_MONTHS[parts.month - 1]} ${parts.year}, ${pad(parts.hour)}:${pad(parts.minute)}`;
}
function formatKyivStamp(value) {
  const parts = kyivParts(value);
  if (!parts) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${pad(parts.day)}.${pad(parts.month)}.${parts.year}, ${pad(parts.hour)}:${pad(parts.minute)}`;
}
var promoEndsLabel = (value) => {
  const label = formatKyivDateTime2(value);
  return label ? `\u0434\u043E ${label}` : "";
};
var uniqueStrings = (values) => {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const value of Array.isArray(values) ? values : []) {
    const text = clean2(value);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }
  return out;
};
var uniqueDays = (values) => {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const value of Array.isArray(values) ? values : []) {
    const days = normalizeDays(value);
    if (!days || seen.has(days)) continue;
    seen.add(days);
    out.push(days);
  }
  return out.sort((a, b) => a - b);
};
function liveAdStatus(promotion, now = Date.now()) {
  if (!promotion) return "ended";
  if (promotion.status === "paused") return "paused";
  if (promotion.status === "ended") return "ended";
  const at = now instanceof Date ? now.getTime() : Number(now) || Date.now();
  const start = new Date(promotion.startsAt).getTime();
  const end = new Date(promotion.endsAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "ended";
  if (at < start) return "scheduled";
  if (at > end) return "ended";
  return "active";
}
function promotionCovers(promotion, { serviceKey, planId = "", days = 0 } = {}) {
  if (!promotion) return false;
  if (promotion.serviceKey !== clean2(serviceKey)) return false;
  const wantedDays = normalizeDays(days);
  const plans = promotion.planIds || [];
  if (plans.length) {
    const id = clean2(planId);
    if (id) {
      if (!plans.includes(id)) return false;
    } else {
      const planDays = plans.map((plan) => normalizeDays(String(plan).split("-").pop())).filter(Boolean);
      if (wantedDays && !planDays.includes(wantedDays)) return false;
    }
  }
  const scopeDays = promotion.days || [];
  if (scopeDays.length && wantedDays && !scopeDays.includes(wantedDays)) return false;
  return true;
}
function discountFor(basePrice, promotion) {
  const base = Math.max(0, Math.round(Number(basePrice) || 0));
  if (!promotion || base <= 0) return 0;
  const value = Math.max(0, Number(promotion.discountValue) || 0);
  if (value <= 0) return 0;
  if (promotion.discountType === "fixed") return Math.min(base, Math.round(value));
  const percent = Math.min(AD_PROMOTION_MAX_PERCENT, value);
  return Math.min(base, Math.round(base * percent / 100));
}
function publicAdPromotion(promotion, now = Date.now()) {
  if (!promotion) return null;
  const status = liveAdStatus(promotion, now);
  return {
    id: promotion.id,
    serviceKey: promotion.serviceKey,
    serviceLabel: promotion.serviceLabel,
    serviceShortLabel: promotion.serviceShortLabel,
    title: promotion.title,
    discountType: promotion.discountType,
    discountValue: promotion.discountValue,
    planIds: promotion.planIds,
    days: promotion.days,
    startsAt: promotion.startsAt,
    endsAt: promotion.endsAt,
    endLabel: formatKyivDateTime2(promotion.endsAt),
    status,
    statusLabel: AD_PROMOTION_STATUS[status] || ""
  };
}
function discountBadge(promotion) {
  if (!promotion) return "";
  return promotion.discountType === "fixed" ? `\u2212${Math.round(promotion.discountValue).toLocaleString("uk-UA")} \u20B4` : `\u2212${Math.round(promotion.discountValue)} %`;
}
function resolveAdPrice({
  basePrice = 0,
  serviceKey = "",
  planId = "",
  days = 0,
  promotions = [],
  now = Date.now()
} = {}) {
  const base = Math.max(0, Math.round(Number(basePrice) || 0));
  const wantedDays = normalizeDays(days);
  const id = clean2(planId) || (serviceKey && wantedDays ? tariffId(serviceKey, wantedDays) : "");
  const candidates = [];
  for (const promotion of Array.isArray(promotions) ? promotions : []) {
    if (!promotion) continue;
    if (liveAdStatus(promotion, now) !== "active") continue;
    if (!promotionCovers(promotion, { serviceKey, planId: id, days: wantedDays })) continue;
    const discount = discountFor(base, promotion);
    if (discount <= 0) continue;
    candidates.push({ promotion, discount });
  }
  candidates.sort(
    (a, b) => b.discount - a.discount || new Date(a.promotion.endsAt).getTime() - new Date(b.promotion.endsAt).getTime() || String(a.promotion.id).localeCompare(String(b.promotion.id))
  );
  const best = candidates[0] || null;
  const discountAmount = best ? best.discount : 0;
  const finalPrice = Math.max(0, base - discountAmount);
  return {
    serviceKey: clean2(serviceKey),
    planId: id,
    days: wantedDays,
    basePrice: base,
    basePriceLabel: priceLabel(base),
    finalPrice,
    finalPriceLabel: priceLabel(finalPrice),
    discountAmount,
    discountLabel: priceLabel(discountAmount),
    hasDiscount: discountAmount > 0,
    promotionId: best?.promotion.id || "",
    promotionTitle: best?.promotion.title || "",
    promotion: best ? publicAdPromotion(best.promotion, now) : null,
    discountType: best?.promotion.discountType || "",
    discountValue: best?.promotion.discountValue || 0,
    badge: best ? discountBadge(best.promotion) : "",
    endsAt: best?.promotion.endsAt || "",
    endsAtLabel: best ? formatKyivDateTime2(best.promotion.endsAt) : "",
    endsLabel: best ? promoEndsLabel(best.promotion.endsAt) : ""
  };
}
function snapshotLine(snapshot) {
  if (!snapshot) return "";
  const def = pricingServiceDef(snapshot.serviceKey);
  const name = def?.shortLabel || snapshot.serviceKey || "\u041F\u043E\u0441\u043B\u0443\u0433\u0430";
  const term = snapshot.days ? `, ${dayLabel(snapshot.days)}` : "";
  const head = `${name}${term}: ${priceLabel(snapshot.basePrice)}`;
  if (!snapshot.discountAmount) return `${head} (\u0431\u0435\u0437 \u0430\u043A\u0446\u0456\u0457)`;
  return `${head} \u2192 ${priceLabel(snapshot.finalPrice)} (\u2212${priceLabel(snapshot.discountAmount)})`;
}
function validateAdPromotionInput(input = {}, { tariffs = null } = {}) {
  const def = pricingServiceDef(input.serviceKey);
  if (!def) return { ok: false, error: "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0443 \u043F\u043E\u0441\u043B\u0443\u0433\u0443" };
  const title = clean2(input.title);
  if (title.length < 3) return { ok: false, error: "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043D\u0430\u0437\u0432\u0443 \u0430\u043A\u0446\u0456\u0457 (\u043C\u0456\u043D\u0456\u043C\u0443\u043C 3 \u0441\u0438\u043C\u0432\u043E\u043B\u0438)" };
  if (title.length > 90) return { ok: false, error: "\u041D\u0430\u0437\u0432\u0430 \u0430\u043A\u0446\u0456\u0457 \u0437\u0430\u0434\u043E\u0432\u0433\u0430 \u2014 \u0434\u043E 90 \u0441\u0438\u043C\u0432\u043E\u043B\u0456\u0432" };
  const discountType = input.discountType === "fixed" ? "fixed" : "percent";
  const discountValue = Math.round(Number(input.discountValue));
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return {
      ok: false,
      error: discountType === "percent" ? "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0432\u0456\u0434\u0441\u043E\u0442\u043E\u043A \u0437\u043D\u0438\u0436\u043A\u0438 (\u0432\u0456\u0434 1 \u0434\u043E 100)" : "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0441\u0443\u043C\u0443 \u0437\u043D\u0438\u0436\u043A\u0438 \u0432 \u0433\u0440\u0438\u0432\u043D\u044F\u0445"
    };
  }
  if (discountType === "percent" && discountValue > AD_PROMOTION_MAX_PERCENT) {
    return { ok: false, error: "\u0412\u0456\u0434\u0441\u043E\u0442\u043E\u043A \u0437\u043D\u0438\u0436\u043A\u0438 \u043D\u0435 \u043C\u043E\u0436\u0435 \u0431\u0443\u0442\u0438 \u0431\u0456\u043B\u044C\u0448\u0438\u043C \u0437\u0430 100" };
  }
  if (discountType === "fixed" && discountValue > AD_PROMOTION_MAX_FIXED) {
    return { ok: false, error: `\u0421\u0443\u043C\u0430 \u0437\u043D\u0438\u0436\u043A\u0438 \u0437\u0430\u0432\u0435\u043B\u0438\u043A\u0430 \u2014 \u043C\u0430\u043A\u0441\u0438\u043C\u0443\u043C ${AD_PROMOTION_MAX_FIXED} \u20B4` };
  }
  const startsAt = toIsoMoment2(input.startsAt);
  if (!startsAt) return { ok: false, error: "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0434\u0430\u0442\u0443 \u0439 \u0447\u0430\u0441 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u0430\u043A\u0446\u0456\u0457" };
  const endsAt = toIsoMoment2(input.endsAt);
  if (!endsAt) return { ok: false, error: "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0434\u0430\u0442\u0443 \u0439 \u0447\u0430\u0441 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0430\u043A\u0446\u0456\u0457" };
  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    return { ok: false, error: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0430\u043A\u0446\u0456\u0457 \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u043F\u0456\u0437\u043D\u0456\u0448\u0435 \u0437\u0430 \u0457\u0457 \u043F\u043E\u0447\u0430\u0442\u043E\u043A" };
  }
  const planIds = uniqueStrings(input.planIds).filter((id) => {
    const [code, days2] = String(id).split("-");
    return code === def.code && normalizeDays(days2) > 0 && normalizeDays(days2) <= PRICING_MAX_DAYS;
  });
  if (uniqueStrings(input.planIds).length !== planIds.length) {
    return {
      ok: false,
      error: `\u0423\u0441\u0456 \u0441\u0442\u0440\u043E\u043A\u0438 \u0430\u043A\u0446\u0456\u0457 \u043C\u0430\u044E\u0442\u044C \u043D\u0430\u043B\u0435\u0436\u0430\u0442\u0438 \u043F\u043E\u0441\u043B\u0443\u0437\u0456 \xAB${def.label}\xBB`
    };
  }
  if (Array.isArray(tariffs) && planIds.length) {
    const known = new Set(
      tariffs.filter((row) => row.serviceCode === def.code).map((row) => tariffId(def.code, row.days))
    );
    const unknown = planIds.filter((id) => !known.has(id));
    if (unknown.length) {
      return {
        ok: false,
        error: `\u0426\u0438\u0445 \u0441\u0442\u0440\u043E\u043A\u0456\u0432 \u043D\u0435\u043C\u0430\u0454 \u0432 \u043F\u0440\u0430\u0439\u0441\u0456 \xAB${def.shortLabel}\xBB: ${unknown.map((id) => dayLabel(String(id).split("-").pop())).join(", ")}`
      };
    }
  }
  const days = uniqueDays(planIds.map((id) => Number(String(id).split("-").pop())));
  return {
    ok: true,
    promotion: {
      serviceKey: def.code,
      title,
      discountType,
      discountValue,
      planIds,
      days,
      startsAt,
      endsAt,
      timezone: AD_PROMOTION_TIMEZONE,
      note: clean2(input.note).slice(0, 300)
    }
  };
}

// src/features/admin/adPromotionDraft.js
var clean3 = (value) => String(value ?? "").trim();
var DAY4 = 24 * 60 * 60 * 1e3;
function defaultWindow(now = Date.now(), days = 7) {
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + days * DAY4);
  return { startsAt: isoToKyivLocal(start), endsAt: isoToKyivLocal(end) };
}
function newDraft(serviceKey, now = Date.now()) {
  const def = pricingServiceDef(serviceKey);
  const window2 = defaultWindow(now);
  return {
    id: "",
    serviceKey: def ? def.code : "",
    title: def ? `\u0417\u043D\u0438\u0436\u043A\u0430 \u043D\u0430 ${def.shortLabel}` : "",
    discountType: "percent",
    discountValue: "20",
    planIds: [],
    startsAt: window2.startsAt,
    endsAt: window2.endsAt,
    note: ""
  };
}
function draftFromPromotion(promotion) {
  if (!promotion) return newDraft("");
  return {
    id: clean3(promotion.id),
    serviceKey: promotion.serviceKey,
    title: promotion.title || "",
    discountType: promotion.discountType === "fixed" ? "fixed" : "percent",
    discountValue: String(promotion.discountValue ?? ""),
    planIds: Array.isArray(promotion.planIds) ? [...promotion.planIds] : [],
    startsAt: isoToKyivLocal(promotion.startsAt) || "",
    endsAt: isoToKyivLocal(promotion.endsAt) || "",
    note: promotion.note || ""
  };
}
function termsOf(services, serviceKey) {
  const service = (Array.isArray(services) ? services : []).find(
    (row) => row.code === clean3(serviceKey)
  );
  if (!service) return [];
  return (service.tariffs || []).map((tariff) => ({
    planId: tariff.planId || tariffId(service.code, tariff.days),
    days: normalizeDays(tariff.days),
    price: Math.max(0, Math.round(Number(tariff.price) || 0))
  })).filter((term) => term.days > 0).sort((a, b) => a.days - b.days);
}
function selectedTerms(draft, terms) {
  const wanted = Array.isArray(draft?.planIds) ? draft.planIds : [];
  if (!wanted.length) return terms;
  return terms.filter((term) => wanted.includes(term.planId));
}
function toggleTerm(planIds, planId) {
  const list2 = Array.isArray(planIds) ? planIds : [];
  return list2.includes(planId) ? list2.filter((id) => id !== planId) : [...list2, planId];
}
function isSellableTerm(services, serviceKey, planId) {
  return termsOf(services, serviceKey).some((term) => term.planId === planId);
}
function parseDiscount(value) {
  const raw = String(value ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (raw === "") return NaN;
  const number = Number(raw);
  return Number.isFinite(number) ? Math.round(number) : NaN;
}
function validateDraft2(draft, { services = [] } = {}) {
  const fieldErrors = {};
  if (!draft) return { fieldErrors, error: "\u041D\u0435\u043C\u0430\u0454 \u0434\u0430\u043D\u0438\u0445 \u0430\u043A\u0446\u0456\u0457", ok: false };
  const def = pricingServiceDef(draft.serviceKey);
  if (!def) return { fieldErrors, error: "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0443 \u043F\u043E\u0441\u043B\u0443\u0433\u0443", ok: false };
  const title = clean3(draft.title);
  if (title.length < 3) fieldErrors.title = "\u041D\u0430\u0437\u0432\u0430 \u2014 \u043C\u0456\u043D\u0456\u043C\u0443\u043C 3 \u0441\u0438\u043C\u0432\u043E\u043B\u0438";
  else if (title.length > 90) fieldErrors.title = "\u041D\u0430\u0437\u0432\u0430 \u2014 \u0434\u043E 90 \u0441\u0438\u043C\u0432\u043E\u043B\u0456\u0432";
  const value = parseDiscount(draft.discountValue);
  if (!Number.isFinite(value) || value <= 0) {
    fieldErrors.discountValue = draft.discountType === "fixed" ? "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0441\u0443\u043C\u0443 \u0437\u043D\u0438\u0436\u043A\u0438 \u0432 \u0433\u0440\u0438\u0432\u043D\u044F\u0445" : "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0432\u0456\u0434\u0441\u043E\u0442\u043E\u043A \u0437\u043D\u0438\u0436\u043A\u0438";
  } else if (draft.discountType === "percent" && value > 100) {
    fieldErrors.discountValue = "\u0412\u0456\u0434\u0441\u043E\u0442\u043E\u043A \u043D\u0435 \u043C\u043E\u0436\u0435 \u0431\u0443\u0442\u0438 \u0431\u0456\u043B\u044C\u0448\u0438\u043C \u0437\u0430 100";
  } else if (draft.discountType === "fixed" && value > 1e5) {
    fieldErrors.discountValue = "\u0421\u0443\u043C\u0430 \u0437\u043D\u0438\u0436\u043A\u0438 \u0437\u0430\u0432\u0435\u043B\u0438\u043A\u0430 \u2014 \u043C\u0430\u043A\u0441\u0438\u043C\u0443\u043C 100 000 \u20B4";
  }
  const startsAt = toIsoMoment2(draft.startsAt);
  const endsAt = toIsoMoment2(draft.endsAt);
  if (!startsAt) fieldErrors.startsAt = "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0434\u0430\u0442\u0443 \u0439 \u0447\u0430\u0441 \u043F\u043E\u0447\u0430\u0442\u043A\u0443";
  if (!endsAt) fieldErrors.endsAt = "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0434\u0430\u0442\u0443 \u0439 \u0447\u0430\u0441 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F";
  if (startsAt && endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    fieldErrors.endsAt = "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u043F\u0456\u0437\u043D\u0456\u0448\u0435 \u0437\u0430 \u043F\u043E\u0447\u0430\u0442\u043E\u043A";
  }
  const stale = (Array.isArray(draft.planIds) ? draft.planIds : []).filter(
    (planId) => !isSellableTerm(services, def.code, planId)
  );
  if (stale.length) {
    fieldErrors.planIds = `\u0426\u0438\u0445 \u0441\u0442\u0440\u043E\u043A\u0456\u0432 \u0443\u0436\u0435 \u043D\u0435\u043C\u0430\u0454 \u0432 \u043F\u0440\u0430\u0439\u0441\u0456 \xAB${def.shortLabel}\xBB: ${stale.map((planId) => dayLabel(String(planId).split("-").pop())).join(", ")}`;
  }
  const check = validateAdPromotionInput(
    { ...draft, discountValue: Number.isFinite(value) ? value : 0 },
    { tariffs: pricingTariffs(services) }
  );
  return {
    fieldErrors,
    error: check.ok ? "" : check.error,
    ok: check.ok && Object.keys(fieldErrors).length === 0
  };
}
function pricingTariffs(services) {
  return (Array.isArray(services) ? services : []).flatMap(
    (service) => (service.tariffs || []).map((tariff) => ({
      serviceCode: service.code,
      days: tariff.days,
      price: tariff.price,
      active: true
    }))
  );
}
function toPayload2(draft) {
  const value = parseDiscount(draft?.discountValue);
  return {
    serviceKey: pricingServiceDef(draft?.serviceKey)?.code || "",
    title: clean3(draft?.title),
    discountType: draft?.discountType === "fixed" ? "fixed" : "percent",
    discountValue: Number.isFinite(value) ? value : 0,
    planIds: (Array.isArray(draft?.planIds) ? draft.planIds : []).filter(Boolean),
    startsAt: clean3(draft?.startsAt),
    endsAt: clean3(draft?.endsAt),
    note: clean3(draft?.note).slice(0, 300)
  };
}
function candidateOf(draft) {
  const def = pricingServiceDef(draft?.serviceKey);
  if (!def) return null;
  const value = parseDiscount(draft?.discountValue);
  if (!Number.isFinite(value) || value <= 0) return null;
  const startsAt = toIsoMoment2(draft?.startsAt);
  const endsAt = toIsoMoment2(draft?.endsAt);
  if (!startsAt || !endsAt) return null;
  return {
    id: clean3(draft?.id) || "draft",
    serviceKey: def.code,
    serviceLabel: def.label,
    serviceShortLabel: def.shortLabel,
    title: clean3(draft?.title) || "\u0410\u043A\u0446\u0456\u044F",
    discountType: draft?.discountType === "fixed" ? "fixed" : "percent",
    discountValue: Math.min(draft?.discountType === "fixed" ? 1e5 : 100, value),
    planIds: (Array.isArray(draft?.planIds) ? draft.planIds : []).filter(Boolean),
    days: [],
    startsAt,
    endsAt,
    status: "scheduled",
    endedEarly: false,
    endedAt: ""
  };
}
function insideWindow(promotion) {
  const start = new Date(promotion?.startsAt || Date.now()).getTime();
  return Number.isFinite(start) ? start + 1e3 : Date.now();
}
function promotionTerms(promotion, services) {
  if (!promotion) return [];
  const terms = termsOf(services, promotion.serviceKey);
  const scoped = (promotion.planIds || []).length ? terms.filter((term) => promotion.planIds.includes(term.planId)) : terms;
  return scoped.map((term) => {
    const savings = discountFor(term.price, promotion);
    return {
      planId: term.planId,
      days: term.days,
      daysLabel: dayLabel(term.days),
      basePrice: term.price,
      finalPrice: Math.max(0, term.price - savings),
      savings
    };
  });
}
function previewRows(draft, { services = [], promotions = [], now = Date.now() } = {}) {
  const def = pricingServiceDef(draft?.serviceKey);
  const terms = termsOf(services, draft?.serviceKey);
  const scoped = selectedTerms(draft, terms);
  const candidate = candidateOf(draft);
  if (!def) return { rows: [], totals: emptyTotals(), candidate: null };
  if (!candidate) {
    return {
      rows: scoped.map((term) => ({
        planId: term.planId,
        days: term.days,
        daysLabel: dayLabel(term.days),
        basePrice: term.price,
        finalPrice: term.price,
        savings: 0,
        betterElsewhere: false,
        betterTitle: ""
      })),
      totals: emptyTotals(scoped),
      candidate: null
    };
  }
  const start = new Date(candidate.startsAt).getTime();
  const end = new Date(candidate.endsAt).getTime();
  const current = Number(now) || Date.now();
  const at = current >= start && current <= end ? current : insideWindow(candidate);
  const others = (Array.isArray(promotions) ? promotions : []).filter(
    (promotion) => promotion && promotion.serviceKey === def.code && promotion.id !== candidate.id && liveAdStatus(promotion, at) === "active"
  );
  const rows = scoped.map((term) => {
    const own = resolveAdPrice({
      basePrice: term.price,
      serviceKey: def.code,
      planId: term.planId,
      days: term.days,
      promotions: [candidate],
      now: at
    });
    const mixed = others.length ? resolveAdPrice({
      basePrice: term.price,
      serviceKey: def.code,
      planId: term.planId,
      days: term.days,
      promotions: [...others, candidate],
      now: at
    }) : own;
    return {
      planId: term.planId,
      days: term.days,
      daysLabel: dayLabel(term.days),
      basePrice: term.price,
      finalPrice: own.finalPrice,
      savings: own.discountAmount,
      // Another running campaign takes more off this term — the buyer gets that
      // one, never both, so the dialog says so instead of promising the sum.
      betterElsewhere: mixed.finalPrice < own.finalPrice,
      betterTitle: mixed.finalPrice < own.finalPrice ? mixed.promotionTitle : "",
      effectivePrice: mixed.finalPrice
    };
  });
  return { rows, totals: totalsOf(rows), candidate };
}
function emptyTotals(terms = []) {
  const base = terms.reduce((sum, term) => sum + (Number(term.price) || 0), 0);
  return { base, final: base, savings: 0, discounted: 0, terms: terms.length };
}
function totalsOf(rows) {
  return rows.reduce(
    (acc, row) => ({
      base: acc.base + row.basePrice,
      final: acc.final + row.finalPrice,
      savings: acc.savings + row.savings,
      discounted: acc.discounted + (row.savings > 0 ? 1 : 0),
      terms: acc.terms + 1
    }),
    { base: 0, final: 0, savings: 0, discounted: 0, terms: 0 }
  );
}
var STATUS_ORDER = { active: 0, scheduled: 1, paused: 2, ended: 3 };
function statusOf(promotion, now = Date.now()) {
  const status = liveAdStatus(promotion, now);
  return { status, label: AD_PROMOTION_STATUS[status] || status };
}
function promotionsOf(promotions, serviceKey, now = Date.now()) {
  return (Array.isArray(promotions) ? promotions : []).filter((promotion) => promotion && promotion.serviceKey === clean3(serviceKey)).map((promotion) => ({ ...promotion, ...statusOf(promotion, now) })).sort(
    (a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) || new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime() || String(a.id).localeCompare(String(b.id))
  );
}
function serviceCounts(promotions, serviceKey, now = Date.now()) {
  const counts = { active: 0, scheduled: 0, paused: 0, ended: 0 };
  for (const promotion of Array.isArray(promotions) ? promotions : []) {
    if (promotion?.serviceKey !== clean3(serviceKey)) continue;
    const { status } = statusOf(promotion, now);
    counts[status] = (counts[status] || 0) + 1;
  }
  return counts;
}
function eventsForService(events, promotions, serviceKey) {
  const def = pricingServiceDef(serviceKey);
  if (!def) return [];
  const ids = new Set(
    (Array.isArray(promotions) ? promotions : []).filter((promotion) => promotion?.serviceKey === def.code).map((promotion) => String(promotion.id))
  );
  return (Array.isArray(events) ? events : []).filter((event) => {
    if (ids.has(String(event?.promotionId))) return true;
    const line = String(event?.payload?.promotion || "");
    return line.startsWith(def.label) || line.startsWith(def.shortLabel);
  });
}
function campaignError(err) {
  const message = String(err?.message || err || "");
  const match = message.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/);
  if (match) return match[1];
  if (/\(401\)|Unauthorized/i.test(message)) {
    return "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u043F\u0430\u043D\u0435\u043B\u044C \u0449\u0435 \u0440\u0430\u0437.";
  }
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return "\u041D\u0435\u043C\u0430\u0454 \u0437\u0432\u2019\u044F\u0437\u043A\u0443 \u0456\u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C. \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0437\u2019\u0454\u0434\u043D\u0430\u043D\u043D\u044F \u0439 \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
  }
  return "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0443. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
}
function scopeLabel(promotion) {
  const days = (promotion?.days || []).map((value) => normalizeDays(value)).filter((value) => value > 0 && value <= PRICING_MAX_DAYS).sort((a, b) => a - b);
  if (!days.length) return "\u0443\u0441\u0456 \u0441\u0442\u0440\u043E\u043A\u0438";
  return days.map((value) => dayLabel(value)).join(", ");
}

// src/features/admin/AdPromotionDialog.jsx
import { Fragment as Fragment3, jsx as jsx16, jsxs as jsxs15 } from "react/jsx-runtime";
var inputClass3 = "w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:ring-2 focus:ring-primary/15";
var INPUT_ERROR = "border-danger/40 focus:border-danger/60 focus:ring-danger/15";
function FieldError({ children }) {
  if (!children) return null;
  return /* @__PURE__ */ jsxs15("p", { className: "mt-1 flex items-start gap-1 text-[11px] font-semibold leading-snug text-danger", children: [
    /* @__PURE__ */ jsx16(AdminIcon, { paths: ["M12 9v4", "M12 17h.01"], className: "mt-0.5 h-3 w-3 shrink-0" }),
    children
  ] });
}
function FieldLabel({ htmlFor, children, hint }) {
  return /* @__PURE__ */ jsxs15("div", { className: "mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2", children: [
    /* @__PURE__ */ jsx16(
      "label",
      {
        htmlFor,
        className: "block text-xs font-bold uppercase tracking-[0.12em] text-text-muted",
        children
      }
    ),
    hint ? /* @__PURE__ */ jsx16("span", { className: "text-[11px] text-text-muted/80", children: hint }) : null
  ] });
}
function AdPromotionDialog({
  open = false,
  mode = "create",
  initialDraft = null,
  serviceLabel = "",
  terms = [],
  services = [],
  promotions = [],
  now = Date.now(),
  onClose,
  onSubmit
}) {
  const [draft, setDraft] = useState12(initialDraft);
  const [error, setError] = useState12("");
  const [saving, setSaving] = useState12(false);
  useEffect11(() => {
    if (!open) return;
    setDraft(initialDraft);
    setError("");
    setSaving(false);
  }, [open, initialDraft]);
  useEffect11(() => {
    if (!open) return;
    const handler = (event) => {
      if (event.key === "Escape" && !saving) onClose?.();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, saving, onClose]);
  const validation = useMemo8(() => validateDraft2(draft, { services }), [draft, services]);
  const preview = useMemo8(
    () => previewRows(draft, { services, promotions, now }),
    [draft, services, promotions, now]
  );
  if (!open || !draft) return null;
  const patch2 = (next) => {
    setError("");
    setDraft((current) => ({ ...current, ...next }));
  };
  const windowLabel = toIsoMoment2(draft.startsAt) && toIsoMoment2(draft.endsAt) ? `${formatKyivDateTime2(toIsoMoment2(draft.startsAt))} \u2014 ${formatKyivDateTime2(toIsoMoment2(draft.endsAt))}` : "";
  const candidate = candidateOf(draft);
  const allTermsChosen = !(draft.planIds || []).length;
  const better = preview.rows.filter((row) => row.betterElsewhere);
  const typedDiscount = Number.isFinite(parseDiscount(draft.discountValue));
  const hint = error || (typedDiscount ? validation.error : "");
  async function submit() {
    if (saving) return;
    if (!validation.ok) {
      setError(validation.error || "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0437\u0430\u043F\u043E\u0432\u043D\u0435\u043D\u0456 \u043F\u043E\u043B\u044F");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSubmit(draft);
      onClose?.();
    } catch (err) {
      setError(campaignError(err));
      setSaving(false);
    }
  }
  return /* @__PURE__ */ jsxs15("div", { className: "fixed inset-0 z-50 flex items-end justify-center bg-text/40 backdrop-blur-sm sm:items-center sm:p-6", children: [
    /* @__PURE__ */ jsx16(
      "button",
      {
        type: "button",
        "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438",
        onClick: () => !saving && onClose?.(),
        className: "absolute inset-0 cursor-default"
      }
    ),
    /* @__PURE__ */ jsxs15(
      "div",
      {
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "ad-promotion-dialog-title",
        className: "relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-lift shadow-text/20 sm:rounded-2xl",
        children: [
          /* @__PURE__ */ jsxs15("header", { className: "flex items-start gap-3 border-b border-line px-5 py-4", children: [
            /* @__PURE__ */ jsx16("span", { className: "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold to-primary text-dark shadow-sm shadow-primary/25", children: /* @__PURE__ */ jsx16(AdminIcon, { paths: ICONS.gift, className: "h-5 w-5" }) }),
            /* @__PURE__ */ jsxs15("div", { className: "min-w-0 flex-1", children: [
              /* @__PURE__ */ jsx16(
                "h2",
                {
                  id: "ad-promotion-dialog-title",
                  className: "font-serif text-lg font-extrabold leading-tight tracking-tight text-text",
                  children: mode === "edit" ? "\u0417\u043C\u0456\u043D\u0438\u0442\u0438 \u0430\u043A\u0446\u0456\u044E" : "\u041D\u043E\u0432\u0430 \u0430\u043A\u0446\u0456\u044F"
                }
              ),
              /* @__PURE__ */ jsxs15("p", { className: "mt-0.5 text-xs leading-relaxed text-text-muted", children: [
                "\u0410\u043A\u0446\u0456\u044F \u0434\u0456\u0454 \u043B\u0438\u0448\u0435 \u0434\u043B\u044F \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \xAB",
                serviceLabel || "\u2014",
                "\xBB \u2014 \u0446\u0456\u043D\u0438 \u0456\u043D\u0448\u0438\u0445 \u043F\u043E\u0441\u043B\u0443\u0433 \u0432\u043E\u043D\u0430 \u043D\u0435 \u0437\u043C\u0456\u043D\u044E\u0454."
              ] })
            ] }),
            /* @__PURE__ */ jsx16(
              "button",
              {
                type: "button",
                onClick: () => !saving && onClose?.(),
                "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438",
                className: "grid h-8 w-8 shrink-0 place-items-center rounded-lg text-text-muted transition-colors hover:bg-bg hover:text-text",
                children: /* @__PURE__ */ jsx16(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-4 w-4" })
              }
            )
          ] }),
          /* @__PURE__ */ jsxs15("div", { className: "min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4", children: [
            /* @__PURE__ */ jsxs15("div", { children: [
              /* @__PURE__ */ jsx16(FieldLabel, { htmlFor: "promo-title", hint: "\u0434\u043E 90 \u0441\u0438\u043C\u0432\u043E\u043B\u0456\u0432", children: "\u041D\u0430\u0437\u0432\u0430 \u0430\u043A\u0446\u0456\u0457" }),
              /* @__PURE__ */ jsx16(
                "input",
                {
                  id: "promo-title",
                  value: draft.title,
                  disabled: saving,
                  onChange: (event) => patch2({ title: event.target.value }),
                  placeholder: "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434: \u0417\u043D\u0438\u0436\u043A\u0430 \u043D\u0430 VIP \u0434\u043E \u043A\u0456\u043D\u0446\u044F \u043B\u0438\u0441\u0442\u043E\u043F\u0430\u0434\u0430",
                  className: `${inputClass3} ${validation.fieldErrors.title ? INPUT_ERROR : ""}`
                }
              ),
              /* @__PURE__ */ jsx16(FieldError, { children: validation.fieldErrors.title }),
              /* @__PURE__ */ jsx16("p", { className: "mt-1 text-[11px] leading-relaxed text-text-muted", children: "\u041D\u0430\u0437\u0432\u0443 \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u044C \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u0443 \u0432\u0456\u043A\u043D\u0456 \u043F\u043E\u043A\u0443\u043F\u043A\u0438 \u2014 \u043F\u0438\u0448\u0456\u0442\u044C \u043A\u043E\u0440\u043E\u0442\u043A\u043E \u0439 \u043F\u043E \u0441\u0443\u0442\u0456." })
            ] }),
            /* @__PURE__ */ jsxs15("div", { className: "rounded-xl border border-line bg-bg/40 p-3", children: [
              /* @__PURE__ */ jsxs15(
                "div",
                {
                  role: "group",
                  "aria-label": "\u0422\u0438\u043F \u0437\u043D\u0438\u0436\u043A\u0438",
                  className: "flex flex-wrap items-center gap-2",
                  children: [
                    ["percent", "fixed"].map((type) => {
                      const active = draft.discountType === type;
                      return /* @__PURE__ */ jsx16(
                        "button",
                        {
                          type: "button",
                          "aria-pressed": active,
                          disabled: saving,
                          onClick: () => patch2({ discountType: type }),
                          className: `rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${active ? "border-primary bg-gradient-to-r from-primary to-brass-deep text-white shadow-sm shadow-primary/25" : "border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary"}`,
                          children: AD_DISCOUNT_TYPES[type]
                        },
                        type
                      );
                    }),
                    /* @__PURE__ */ jsxs15("label", { className: "ml-auto flex items-center gap-1.5", children: [
                      /* @__PURE__ */ jsx16("span", { className: "sr-only", children: "\u0420\u043E\u0437\u043C\u0456\u0440 \u0437\u043D\u0438\u0436\u043A\u0438" }),
                      /* @__PURE__ */ jsx16(
                        "input",
                        {
                          type: "number",
                          inputMode: "numeric",
                          min: 1,
                          max: draft.discountType === "percent" ? 100 : 1e5,
                          step: 1,
                          value: draft.discountValue,
                          disabled: saving,
                          onChange: (event) => patch2({ discountValue: event.target.value }),
                          className: `w-24 rounded-lg border bg-surface px-2.5 py-1.5 text-right text-sm font-bold tabular-nums text-text outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15 ${validation.fieldErrors.discountValue ? "border-danger/40" : "border-line"}`
                        }
                      ),
                      /* @__PURE__ */ jsx16("span", { className: "text-sm font-bold text-text-muted", children: draft.discountType === "fixed" ? "\u20B4" : "%" })
                    ] })
                  ]
                }
              ),
              /* @__PURE__ */ jsx16(FieldError, { children: validation.fieldErrors.discountValue }),
              /* @__PURE__ */ jsx16("p", { className: "mt-1.5 text-[11px] leading-relaxed text-text-muted", children: draft.discountType === "fixed" ? "\u0424\u0456\u043A\u0441\u043E\u0432\u0430\u043D\u0430 \u0441\u0443\u043C\u0430 \u0437\u043D\u0456\u043C\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u0446\u0456\u043D\u0438 \u043A\u043E\u0436\u043D\u043E\u0433\u043E \u043E\u0431\u0440\u0430\u043D\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0443, \u0430\u043B\u0435 \u043D\u0435 \u0431\u0456\u043B\u044C\u0448\u0435 \u0437\u0430 \u0441\u0430\u043C\u0443 \u0446\u0456\u043D\u0443." : "\u0412\u0456\u0434\u0441\u043E\u0442\u043E\u043A \u0437\u043D\u0456\u043C\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u0446\u0456\u043D\u0438 \u043A\u043E\u0436\u043D\u043E\u0433\u043E \u043E\u0431\u0440\u0430\u043D\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0443; \u0446\u0456\u043D\u0430 \u043D\u0435 \u0441\u0442\u0430\u0454 \u0432\u0456\u0434\u2019\u0454\u043C\u043D\u043E\u044E." })
            ] }),
            /* @__PURE__ */ jsxs15("div", { children: [
              /* @__PURE__ */ jsx16(FieldLabel, { hint: allTermsChosen ? "\u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u043E \u2014 \u0443\u0441\u0456 \u0441\u0442\u0440\u043E\u043A\u0438" : `\u043E\u0431\u0440\u0430\u043D\u043E ${draft.planIds.length}`, children: "\u0421\u0442\u0440\u043E\u043A\u0438, \u043D\u0430 \u044F\u043A\u0456 \u0434\u0456\u0454 \u0437\u043D\u0438\u0436\u043A\u0430" }),
              terms.length ? /* @__PURE__ */ jsx16("div", { className: "flex flex-wrap gap-1.5", children: terms.map((term) => {
                const active = (draft.planIds || []).includes(term.planId);
                return /* @__PURE__ */ jsxs15(
                  "button",
                  {
                    type: "button",
                    "aria-pressed": active,
                    disabled: saving,
                    onClick: () => patch2({ planIds: toggleTerm(draft.planIds, term.planId) }),
                    className: `flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${active ? "border-primary bg-primary/10 text-primary" : "border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary"}`,
                    children: [
                      /* @__PURE__ */ jsx16(
                        "span",
                        {
                          "aria-hidden": "true",
                          className: `grid h-3.5 w-3.5 shrink-0 place-items-center rounded border ${active ? "border-primary bg-primary text-white" : "border-text-muted/40"}`,
                          children: active ? /* @__PURE__ */ jsx16(AdminIcon, { paths: ["M20 6 9 17l-5-5"], className: "h-2.5 w-2.5" }) : null
                        }
                      ),
                      dayLabel(term.days),
                      /* @__PURE__ */ jsx16("span", { className: "tabular-nums text-[11px] font-bold opacity-70", children: money(term.price) })
                    ]
                  },
                  term.planId
                );
              }) }) : /* @__PURE__ */ jsxs15("p", { className: "rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn", children: [
                "\u0423 \u043F\u0440\u0430\u0439\u0441\u0456 \xAB",
                serviceLabel,
                "\xBB \u043D\u0435\u043C\u0430\u0454 \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0443 \u0432 \u043F\u0440\u043E\u0434\u0430\u0436\u0443 \u2014 \u0441\u043F\u0435\u0440\u0448\u0443 \u0434\u043E\u0434\u0430\u0439\u0442\u0435 \u0442\u0430\u0440\u0438\u0444 \u0443 \xAB\u0426\u0456\u043D\u0430\u0445 \u0456 \u0442\u0430\u0440\u0438\u0444\u0430\u0445\xBB."
              ] }),
              /* @__PURE__ */ jsx16(FieldError, { children: validation.fieldErrors.planIds }),
              /* @__PURE__ */ jsx16("p", { className: "mt-1.5 text-[11px] leading-relaxed text-text-muted", children: allTermsChosen ? "\u0417\u043D\u0438\u0436\u043A\u0430 \u0434\u0456\u0454 \u043D\u0430 \u0432\u0441\u0456 \u0441\u0442\u0440\u043E\u043A\u0438 \u043F\u043E\u0441\u043B\u0443\u0433\u0438, \u0437\u043E\u043A\u0440\u0435\u043C\u0430 \u043D\u0430 \u0442\u0456, \u0449\u043E \u0432\u0438 \u0434\u043E\u0434\u0430\u0441\u0442\u0435 \u043F\u0456\u0437\u043D\u0456\u0448\u0435." : "\u0417\u043D\u0438\u0436\u043A\u0430 \u0434\u0456\u0454 \u043B\u0438\u0448\u0435 \u043D\u0430 \u043E\u0431\u0440\u0430\u043D\u0456 \u0441\u0442\u0440\u043E\u043A\u0438 \u2014 \u0456\u043D\u0448\u0456 \u043F\u0440\u043E\u0434\u0430\u044E\u0442\u044C\u0441\u044F \u0437\u0430 \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u043E\u044E \u0446\u0456\u043D\u043E\u044E." })
            ] }),
            /* @__PURE__ */ jsxs15("div", { className: "grid gap-3 sm:grid-cols-2", children: [
              /* @__PURE__ */ jsxs15("div", { children: [
                /* @__PURE__ */ jsx16(FieldLabel, { htmlFor: "promo-start", hint: "\u0447\u0430\u0441 \u041A\u0438\u0454\u0432\u0430", children: "\u041F\u043E\u0447\u0430\u0442\u043E\u043A \u0430\u043A\u0446\u0456\u0457" }),
                /* @__PURE__ */ jsx16(
                  "input",
                  {
                    id: "promo-start",
                    type: "datetime-local",
                    value: draft.startsAt,
                    disabled: saving,
                    onChange: (event) => patch2({ startsAt: event.target.value }),
                    className: `${inputClass3} tabular-nums ${validation.fieldErrors.startsAt ? INPUT_ERROR : ""}`
                  }
                ),
                /* @__PURE__ */ jsx16(FieldError, { children: validation.fieldErrors.startsAt })
              ] }),
              /* @__PURE__ */ jsxs15("div", { children: [
                /* @__PURE__ */ jsx16(FieldLabel, { htmlFor: "promo-end", hint: "\u0447\u0430\u0441 \u041A\u0438\u0454\u0432\u0430", children: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0430\u043A\u0446\u0456\u0457" }),
                /* @__PURE__ */ jsx16(
                  "input",
                  {
                    id: "promo-end",
                    type: "datetime-local",
                    value: draft.endsAt,
                    disabled: saving,
                    onChange: (event) => patch2({ endsAt: event.target.value }),
                    className: `${inputClass3} tabular-nums ${validation.fieldErrors.endsAt ? INPUT_ERROR : ""}`
                  }
                ),
                /* @__PURE__ */ jsx16(FieldError, { children: validation.fieldErrors.endsAt })
              ] })
            ] }),
            windowLabel ? /* @__PURE__ */ jsxs15("p", { className: "flex items-center gap-1.5 text-[11px] leading-relaxed text-text-muted", children: [
              /* @__PURE__ */ jsx16(AdminIcon, { paths: ["M12 7v5l3 2", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"], className: "h-3 w-3 shrink-0" }),
              "\u0410\u043A\u0446\u0456\u044F \u0434\u0456\u0454 \u0437 ",
              windowLabel,
              " \u0437\u0430 \u043A\u0438\u0457\u0432\u0441\u044C\u043A\u0438\u043C \u0447\u0430\u0441\u043E\u043C. \u041F\u0456\u0441\u043B\u044F \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0446\u0456\u043D\u0430 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E \u0441\u0442\u0430\u0454 \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u043E\u044E."
            ] }) : null,
            /* @__PURE__ */ jsxs15("div", { className: "rounded-xl border border-primary/25 bg-primary/[0.04] p-3", children: [
              /* @__PURE__ */ jsxs15("div", { className: "flex flex-wrap items-center justify-between gap-2", children: [
                /* @__PURE__ */ jsx16("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary", children: "\u0429\u043E \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u044C \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C" }),
                candidate ? /* @__PURE__ */ jsx16("span", { className: "rounded-full border border-primary/30 bg-surface px-2 py-0.5 text-[10px] font-bold text-primary", children: draft.discountType === "fixed" ? `\u2212${money(candidate.discountValue)}` : `\u2212${candidate.discountValue} %` }) : /* @__PURE__ */ jsx16("span", { className: "text-[10px] font-bold text-text-muted", children: "\u0437\u0430\u043F\u043E\u0432\u043D\u0456\u0442\u044C \u0437\u043D\u0438\u0436\u043A\u0443 \u0439 \u0434\u0430\u0442\u0438" })
              ] }),
              preview.rows.length ? /* @__PURE__ */ jsx16("ul", { className: "mt-2 space-y-1", children: preview.rows.slice(0, 8).map((row) => /* @__PURE__ */ jsxs15(
                "li",
                {
                  className: "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-surface px-2.5 py-1.5",
                  children: [
                    /* @__PURE__ */ jsx16("span", { className: "text-xs font-semibold text-text", children: row.daysLabel }),
                    /* @__PURE__ */ jsx16("span", { className: "flex items-center gap-2 text-xs tabular-nums", children: row.savings > 0 ? /* @__PURE__ */ jsxs15(Fragment3, { children: [
                      /* @__PURE__ */ jsx16("span", { className: "text-text-muted line-through", children: money(row.basePrice) }),
                      /* @__PURE__ */ jsx16("span", { className: "font-bold text-price", children: money(row.finalPrice) }),
                      /* @__PURE__ */ jsxs15("span", { className: "rounded-full bg-buy/10 px-1.5 py-0.5 text-[10px] font-bold text-buy", children: [
                        "\u2212",
                        money(row.savings)
                      ] })
                    ] }) : /* @__PURE__ */ jsxs15("span", { className: "text-text-muted", children: [
                      money(row.basePrice),
                      " \u2014 \u0431\u0435\u0437 \u0437\u043C\u0456\u043D\u0438"
                    ] }) })
                  ]
                },
                row.planId
              )) }) : /* @__PURE__ */ jsx16("p", { className: "mt-2 text-xs leading-relaxed text-text-muted", children: "\u0423 \u0446\u0456\u0454\u0457 \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \u043D\u0435\u043C\u0430\u0454 \u0441\u0442\u0440\u043E\u043A\u0456\u0432 \u0443 \u043F\u0440\u043E\u0434\u0430\u0436\u0443 \u2014 \u0430\u043A\u0446\u0456\u044E \u043D\u0435\u043C\u0430 \u043D\u0430 \u0449\u043E \u043F\u043E\u0448\u0438\u0440\u0438\u0442\u0438." }),
              preview.totals.savings > 0 ? /* @__PURE__ */ jsxs15("p", { className: "mt-2 text-[11px] leading-relaxed text-text-muted", children: [
                "\u0415\u043A\u043E\u043D\u043E\u043C\u0456\u044F \u043D\u0430 \u043E\u0431\u0440\u0430\u043D\u0438\u0445 \u0441\u0442\u0440\u043E\u043A\u0430\u0445:",
                " ",
                /* @__PURE__ */ jsx16("span", { className: "font-bold text-buy", children: money(preview.totals.savings) }),
                " \u2014 \u0446\u0435 \u0441\u0443\u043C\u0430 \u0437\u043D\u0438\u0436\u043E\u043A \u0437\u0430 \u0432\u0441\u0456 \u0441\u0442\u0440\u043E\u043A\u0438, \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043F\u043B\u0430\u0442\u0438\u0442\u044C \u0437\u0430 \u043E\u0434\u0438\u043D."
              ] }) : null,
              better.length ? /* @__PURE__ */ jsxs15("p", { className: "mt-2 flex items-start gap-1.5 rounded-lg border border-warn/40 bg-warn/10 px-2.5 py-2 text-[11px] leading-relaxed text-warn", children: [
                /* @__PURE__ */ jsx16(AdminIcon, { paths: ["M12 9v4", "M12 17h.01"], className: "mt-0.5 h-3 w-3 shrink-0" }),
                /* @__PURE__ */ jsxs15("span", { children: [
                  "\u041D\u0430 ",
                  better.map((row) => row.daysLabel).join(", "),
                  " \u0443\u0436\u0435 \u0434\u0456\u0454 \u0430\u043A\u0446\u0456\u044F \xAB",
                  better[0].betterTitle,
                  "\xBB \u0437 \u0431\u0456\u043B\u044C\u0448\u043E\u044E \u0437\u043D\u0438\u0436\u043A\u043E\u044E. \u041F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043E\u0442\u0440\u0438\u043C\u0430\u0454 \u043A\u0440\u0430\u0449\u0443 \u0437 \u0434\u0432\u043E\u0445 \u2014 \u0437\u043D\u0438\u0436\u043A\u0438 \u043D\u0435 \u0434\u043E\u0434\u0430\u044E\u0442\u044C\u0441\u044F."
                ] })
              ] }) : null
            ] }),
            /* @__PURE__ */ jsxs15("div", { children: [
              /* @__PURE__ */ jsx16(FieldLabel, { htmlFor: "promo-note", hint: "\u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u044F\u043C", children: "\u041D\u043E\u0442\u0430\u0442\u043A\u0430 \u0434\u043B\u044F \u0441\u0435\u0431\u0435" }),
              /* @__PURE__ */ jsx16(
                "textarea",
                {
                  id: "promo-note",
                  rows: 2,
                  value: draft.note,
                  disabled: saving,
                  onChange: (event) => patch2({ note: event.target.value }),
                  placeholder: "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434: \u0434\u043E\u043C\u043E\u0432\u0438\u043B\u0438\u0441\u044C \u0456\u0437 \u043F\u043E\u0441\u0442\u0430\u0447\u0430\u043B\u044C\u043D\u0438\u043A\u043E\u043C \u043F\u0440\u043E \u0432\u0435\u0441\u043D\u044F\u043D\u0443 \u0446\u0456\u043D\u0443",
                  className: inputClass3
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ jsxs15("footer", { className: "flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg/60 px-5 py-3", children: [
            /* @__PURE__ */ jsx16("div", { className: "min-w-0 flex-1", children: hint ? /* @__PURE__ */ jsxs15("p", { className: "flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-danger", children: [
              /* @__PURE__ */ jsx16(AdminIcon, { paths: ["M12 9v4", "M12 17h.01"], className: "mt-0.5 h-3.5 w-3.5 shrink-0" }),
              hint
            ] }) : /* @__PURE__ */ jsx16("p", { className: "text-[11px] leading-relaxed text-text-muted", children: "\u0426\u0456\u043D\u0438 \u0432 \u043F\u0440\u0430\u0439\u0441\u0456 \u043D\u0435 \u0437\u043C\u0456\u043D\u044E\u044E\u0442\u044C\u0441\u044F: \u0430\u043A\u0446\u0456\u044F \u2014 \u0446\u0435 \u0448\u0430\u0440 \u043D\u0430\u0434 \u043D\u0438\u043C\u0438, \u0456 \u043F\u0456\u0441\u043B\u044F \u0457\u0457 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0434\u0456\u0454 \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0430 \u0446\u0456\u043D\u0430." }) }),
            /* @__PURE__ */ jsxs15("div", { className: "flex shrink-0 items-center gap-2", children: [
              /* @__PURE__ */ jsx16(
                "button",
                {
                  type: "button",
                  onClick: () => !saving && onClose?.(),
                  className: "rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-text/25 hover:text-text",
                  children: "\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438"
                }
              ),
              /* @__PURE__ */ jsxs15(
                "button",
                {
                  type: "button",
                  onClick: submit,
                  disabled: saving,
                  className: "inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-brass-deep px-4 py-2 text-xs font-bold text-white shadow-sm shadow-primary/25 transition-all hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50",
                  children: [
                    saving ? /* @__PURE__ */ jsx16("span", { className: "h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" }) : /* @__PURE__ */ jsx16(AdminIcon, { paths: ["M20 6 9 17l-5-5"], className: "h-3.5 w-3.5" }),
                    mode === "edit" ? "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438" : "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0430\u043A\u0446\u0456\u044E"
                  ]
                }
              )
            ] })
          ] })
        ]
      }
    )
  ] });
}

// src/services/adPromotionsApi.js
var adminRead2 = (path) => apiRequest(path, { headers: authHeader() });
var adminWrite2 = (method, path, body) => apiRequest(path, {
  method,
  headers: { ...authHeader(), "Content-Type": "application/json" },
  body: JSON.stringify(body ?? {})
});
function readAdminPayload(data) {
  return {
    timezone: data?.timezone || AD_PROMOTION_TIMEZONE,
    currency: data?.currency || "UAH",
    now: data?.now || (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: data?.updatedAt || null,
    promotions: Array.isArray(data?.promotions) ? data.promotions : [],
    counts: data?.counts || { active: 0, scheduled: 0, paused: 0, ended: 0 },
    services: Array.isArray(data?.services) ? data.services : [],
    events: Array.isArray(data?.events) ? data.events : [],
    snapshots: Array.isArray(data?.snapshots) ? data.snapshots : []
  };
}
async function getAdminAdPromotions() {
  return readAdminPayload(await adminRead2("/admin/ad-promotions"));
}
var createAdPromotion = (payload) => adminWrite2("POST", "/admin/ad-promotions", payload);
var updateAdPromotion = (id, payload) => adminWrite2("PATCH", `/admin/ad-promotions/${encodeURIComponent(id)}`, payload);
var pauseAdPromotion = (id) => adminWrite2("POST", `/admin/ad-promotions/${encodeURIComponent(id)}/pause`, {});
var resumeAdPromotion = (id) => adminWrite2("POST", `/admin/ad-promotions/${encodeURIComponent(id)}/resume`, {});
var endAdPromotion = (id) => adminWrite2("POST", `/admin/ad-promotions/${encodeURIComponent(id)}/end`, {});
var extendAdPromotion = (id, payload) => adminWrite2("POST", `/admin/ad-promotions/${encodeURIComponent(id)}/extend`, payload);
var deleteAdPromotion = (id) => adminWrite2("DELETE", `/admin/ad-promotions/${encodeURIComponent(id)}`, {});

// src/features/admin/AdsPromotionsPanel.jsx
import { Fragment as Fragment4, jsx as jsx17, jsxs as jsxs16 } from "react/jsx-runtime";
var CARD5 = "rounded-2xl border border-line bg-surface";
var ICON_BY_SERVICE2 = {
  vip: ICONS.star,
  top: ICONS.promote,
  bump: ICONS.bump,
  highlight: ICONS.sparkle,
  site_banner: ICONS.banners,
  tv_banner: ICONS.topBanner
};
var iconOf2 = (code) => ICON_BY_SERVICE2[code] || ICONS.tariff;
var PROMOTION_TONE = {
  active: "buy",
  scheduled: "gold",
  paused: "neutral",
  ended: "neutral"
};
var EXTEND_DAYS = [3, 7, 14, 30];
function discountLabel(promotion) {
  return promotion.discountType === "fixed" ? `\u2212${money(promotion.discountValue)}` : `\u2212${Math.round(Number(promotion.discountValue) || 0)} %`;
}
function Chip4({ children, tone = "neutral" }) {
  return /* @__PURE__ */ jsx17(StatusChip, { tone, size: "xs", children });
}
function RowAction({ icon, label, onClick, disabled = false, tone = "default", busy = false }) {
  const tones = {
    default: "border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary",
    danger: "border-line bg-surface text-text-muted hover:border-danger/30 hover:bg-danger/10 hover:text-danger",
    primary: "border-primary/35 bg-primary/5 text-primary hover:bg-primary/10"
  };
  return /* @__PURE__ */ jsxs16(
    "button",
    {
      type: "button",
      onClick,
      disabled: disabled || busy,
      title: label,
      "aria-label": label,
      className: `inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${tones[tone]}`,
      children: [
        busy ? /* @__PURE__ */ jsx17("span", { className: "h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent opacity-70" }) : /* @__PURE__ */ jsx17(AdminIcon, { paths: icon, className: "h-3 w-3" }),
        /* @__PURE__ */ jsx17("span", { className: "hidden sm:inline", children: label })
      ]
    }
  );
}
function PromotionRow({ promotion, services, busy, error, actions }) {
  const [inline, setInline] = useState13("");
  const [days, setDays] = useState13("7");
  const prices = promotionTerms(promotion, services);
  const shown = prices.slice(0, 3);
  const rest = prices.length - shown.length;
  const ended = promotion.status === "ended";
  return /* @__PURE__ */ jsxs16("li", { className: "px-4 py-3 sm:px-5", children: [
    /* @__PURE__ */ jsxs16("div", { className: "flex flex-wrap items-start justify-between gap-2", children: [
      /* @__PURE__ */ jsxs16("div", { className: "min-w-0 flex-1", children: [
        /* @__PURE__ */ jsxs16("div", { className: "flex flex-wrap items-center gap-1.5", children: [
          /* @__PURE__ */ jsx17("h3", { className: "text-sm font-bold leading-tight text-text", children: promotion.title }),
          /* @__PURE__ */ jsx17(Chip4, { tone: PROMOTION_TONE[promotion.status] || "neutral", children: promotion.label }),
          promotion.endedEarly ? /* @__PURE__ */ jsx17(Chip4, { children: "\u0434\u043E\u0441\u0442\u0440\u043E\u043A\u043E\u0432\u043E" }) : null,
          /* @__PURE__ */ jsx17(Chip4, { tone: "gold", children: discountLabel(promotion) })
        ] }),
        /* @__PURE__ */ jsxs16("p", { className: "mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-relaxed text-text-muted", children: [
          /* @__PURE__ */ jsx17("span", { className: "font-semibold text-text", children: scopeLabel(promotion) }),
          /* @__PURE__ */ jsx17("span", { "aria-hidden": "true", className: "text-text-muted/40", children: "\xB7" }),
          /* @__PURE__ */ jsxs16("span", { className: "tabular-nums", children: [
            formatKyivStamp(promotion.startsAt),
            " \u2013 ",
            formatKyivStamp(promotion.endsAt)
          ] }),
          /* @__PURE__ */ jsx17("span", { className: "font-semibold text-text-muted/80", title: "\u0427\u0430\u0441 Europe/Kyiv", children: "\u041A\u0438\u0457\u0432" }),
          promotion.note ? /* @__PURE__ */ jsxs16(Fragment4, { children: [
            /* @__PURE__ */ jsx17("span", { "aria-hidden": "true", className: "text-text-muted/40", children: "\xB7" }),
            /* @__PURE__ */ jsx17("span", { className: "truncate italic", children: promotion.note })
          ] }) : null
        ] }),
        shown.length ? /* @__PURE__ */ jsxs16("ul", { className: "mt-1.5 flex flex-wrap items-center gap-1.5", children: [
          shown.map((term) => /* @__PURE__ */ jsxs16(
            "li",
            {
              className: "flex items-center gap-1.5 rounded-lg border border-line bg-bg/60 px-2 py-1 text-[11px] tabular-nums",
              children: [
                /* @__PURE__ */ jsx17("span", { className: "font-semibold text-text-muted", children: term.daysLabel }),
                term.savings > 0 ? /* @__PURE__ */ jsxs16(Fragment4, { children: [
                  /* @__PURE__ */ jsx17("span", { className: "text-text-muted line-through", children: money(term.basePrice) }),
                  /* @__PURE__ */ jsx17("span", { className: "font-bold text-price", children: money(term.finalPrice) }),
                  /* @__PURE__ */ jsxs16("span", { className: "text-[10px] font-bold text-buy", children: [
                    "\u2212",
                    money(term.savings)
                  ] })
                ] }) : /* @__PURE__ */ jsx17("span", { className: "text-text-muted", children: money(term.basePrice) })
              ]
            },
            term.planId
          )),
          rest > 0 ? /* @__PURE__ */ jsxs16("li", { className: "text-[11px] text-text-muted", children: [
            "\u0442\u0430 \u0449\u0435 ",
            rest,
            " ",
            plural(rest, "\u0441\u0442\u0440\u043E\u043A", "\u0441\u0442\u0440\u043E\u043A\u0438", "\u0441\u0442\u0440\u043E\u043A\u0456\u0432")
          ] }) : null
        ] }) : /* @__PURE__ */ jsx17("p", { className: "mt-1.5 text-[11px] text-warn", children: "\u0423 \u043F\u0440\u0430\u0439\u0441\u0456 \u0446\u0456\u0454\u0457 \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \u043D\u0435\u043C\u0430\u0454 \u0441\u0442\u0440\u043E\u043A\u0456\u0432 \u2014 \u0430\u043A\u0446\u0456\u044F \u043D\u0435 \u0434\u0456\u0454 \u043D\u0456 \u043D\u0430 \u0449\u043E." }),
        ended ? /* @__PURE__ */ jsxs16("p", { className: "mt-1.5 text-[11px] leading-relaxed text-text-muted", children: [
          promotion.endedEarly ? "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0430 \u0434\u043E\u0441\u0442\u0440\u043E\u043A\u043E\u0432\u043E" : "\u0421\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432",
          " ",
          promotion.endedAt ? dateTime(promotion.endedAt) : "",
          " \u2014 \u043F\u043E\u043A\u0443\u043F\u0446\u0456 \u043F\u043B\u0430\u0442\u044F\u0442\u044C \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0443 \u0446\u0456\u043D\u0443. \u041F\u0440\u043E\u0434\u043E\u0432\u0436\u0456\u0442\u044C \u0430\u043A\u0446\u0456\u044E, \u0449\u043E\u0431 \u0432\u043E\u043D\u0430 \u0437\u043D\u043E\u0432\u0443 \u0434\u0456\u044F\u043B\u0430."
        ] }) : null
      ] }),
      /* @__PURE__ */ jsxs16("div", { className: "flex shrink-0 flex-wrap items-center gap-1.5", children: [
        /* @__PURE__ */ jsx17(
          RowAction,
          {
            icon: ["M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7", "M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"],
            label: "\u0417\u043C\u0456\u043D\u0438\u0442\u0438",
            onClick: () => actions.onEdit(promotion),
            disabled: busy
          }
        ),
        promotion.status === "paused" ? /* @__PURE__ */ jsx17(
          RowAction,
          {
            icon: ["M5 3l14 9-14 9V3z"],
            label: "\u0423\u0432\u0456\u043C\u043A\u043D\u0443\u0442\u0438",
            busy,
            onClick: () => actions.onResume(promotion)
          }
        ) : /* @__PURE__ */ jsx17(
          RowAction,
          {
            icon: ["M10 4v16", "M14 4v16"],
            label: "\u0412\u0438\u043C\u043A\u043D\u0443\u0442\u0438",
            onClick: () => actions.onPause(promotion),
            disabled: busy || promotion.status === "ended"
          }
        ),
        /* @__PURE__ */ jsx17(
          RowAction,
          {
            icon: ["M12 5v14", "M5 12h14"],
            label: "\u041F\u0440\u043E\u0434\u043E\u0432\u0436\u0438\u0442\u0438",
            onClick: () => setInline(inline === "extend" ? "" : "extend"),
            disabled: busy
          }
        ),
        promotion.status !== "ended" ? /* @__PURE__ */ jsx17(
          RowAction,
          {
            icon: ["M18 6 6 18", "M6 6l12 12"],
            label: "\u0417\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u0438",
            onClick: () => setInline(inline === "end" ? "" : "end"),
            disabled: busy
          }
        ) : null,
        promotion.status !== "active" ? /* @__PURE__ */ jsx17(
          RowAction,
          {
            icon: ["M3 6h18", "M8 6V4h8v2", "M6 6l1 14h10l1-14", "M10 10v7", "M14 10v7"],
            label: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438",
            tone: "danger",
            onClick: () => setInline(inline === "delete" ? "" : "delete"),
            disabled: busy
          }
        ) : null
      ] })
    ] }),
    inline === "extend" ? /* @__PURE__ */ jsxs16("div", { className: "mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-primary/25 bg-primary/[0.04] px-3 py-2", children: [
      /* @__PURE__ */ jsx17("span", { className: "text-[11px] font-bold text-primary", children: "\u041F\u0440\u043E\u0434\u043E\u0432\u0436\u0438\u0442\u0438 \u043D\u0430:" }),
      EXTEND_DAYS.map((value) => /* @__PURE__ */ jsx17(
        "button",
        {
          type: "button",
          "aria-pressed": Number(days) === value,
          onClick: () => setDays(String(value)),
          className: `rounded-lg border px-2 py-1 text-[11px] font-bold tabular-nums transition-colors ${Number(days) === value ? "border-primary bg-primary text-white" : "border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary"}`,
          children: dayLabel(value)
        },
        value
      )),
      /* @__PURE__ */ jsxs16("label", { className: "flex items-center gap-1", children: [
        /* @__PURE__ */ jsx17("span", { className: "sr-only", children: "\u0421\u043A\u0456\u043B\u044C\u043A\u0438 \u0434\u043D\u0456\u0432 \u0434\u043E\u0434\u0430\u0442\u0438" }),
        /* @__PURE__ */ jsx17(
          "input",
          {
            type: "number",
            min: 1,
            max: 365,
            step: 1,
            value: days,
            onChange: (event) => setDays(event.target.value),
            className: "w-16 rounded-lg border border-line bg-surface px-2 py-1 text-right text-[11px] font-bold tabular-nums text-text outline-none focus:border-primary"
          }
        ),
        /* @__PURE__ */ jsx17("span", { className: "text-[11px] text-text-muted", children: "\u0434\u043D\u0456\u0432" })
      ] }),
      /* @__PURE__ */ jsx17(
        "button",
        {
          type: "button",
          disabled: busy,
          onClick: () => {
            const value = Math.round(Number(days) || 0);
            if (value <= 0) return;
            actions.onExtend(promotion, value);
            setInline("");
          },
          className: "inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-primary to-brass-deep px-2.5 py-1 text-[11px] font-bold text-white transition-all hover:brightness-110 disabled:opacity-50",
          children: "\u041F\u0440\u043E\u0434\u043E\u0432\u0436\u0438\u0442\u0438"
        }
      ),
      /* @__PURE__ */ jsx17(
        "button",
        {
          type: "button",
          onClick: () => setInline(""),
          className: "text-[11px] font-semibold text-text-muted transition-colors hover:text-text",
          children: "\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438"
        }
      ),
      /* @__PURE__ */ jsxs16("p", { className: "w-full text-[10px] leading-relaxed text-text-muted", children: [
        "\u0414\u043D\u0456 \u0434\u043E\u0434\u0430\u044E\u0442\u044C\u0441\u044F \u0434\u043E \u043F\u043E\u0442\u043E\u0447\u043D\u043E\u0433\u043E \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F (",
        formatKyivStamp(promotion.endsAt),
        "). \u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0430 \u0430\u043A\u0446\u0456\u044F \u0432\u0456\u0434 \u0446\u044C\u043E\u0433\u043E \u0437\u043D\u043E\u0432\u0443 \u0441\u0442\u0430\u0454 \u0447\u0438\u043D\u043D\u043E\u044E."
      ] })
    ] }) : null,
    inline === "end" ? /* @__PURE__ */ jsxs16("div", { className: "mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2", children: [
      /* @__PURE__ */ jsx17("span", { className: "text-[11px] font-bold text-danger", children: "\u0417\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u0438 \u0437\u0430\u0440\u0430\u0437? \u0417\u043D\u0438\u0436\u043A\u0430 \u043F\u0435\u0440\u0435\u0441\u0442\u0430\u043D\u0435 \u0434\u0456\u044F\u0442\u0438 \u043D\u0435\u0433\u0430\u0439\u043D\u043E." }),
      /* @__PURE__ */ jsx17(
        "button",
        {
          type: "button",
          disabled: busy,
          onClick: () => {
            actions.onEnd(promotion);
            setInline("");
          },
          className: "rounded-lg bg-danger px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-danger disabled:opacity-50",
          children: "\u0417\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u0438"
        }
      ),
      /* @__PURE__ */ jsx17(
        "button",
        {
          type: "button",
          onClick: () => setInline(""),
          className: "text-[11px] font-semibold text-danger transition-colors hover:text-danger",
          children: "\u041D\u0456"
        }
      )
    ] }) : null,
    inline === "delete" ? /* @__PURE__ */ jsxs16("div", { className: "mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-bg px-3 py-2", children: [
      /* @__PURE__ */ jsx17("span", { className: "text-[11px] font-bold text-text", children: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0430\u043A\u0446\u0456\u044E \u0437\u043E\u0432\u0441\u0456\u043C? \u0426\u0435 \u043D\u0435\u0437\u0432\u043E\u0440\u043E\u0442\u043D\u043E." }),
      /* @__PURE__ */ jsx17(
        "button",
        {
          type: "button",
          disabled: busy,
          onClick: () => {
            actions.onDelete(promotion);
            setInline("");
          },
          className: "rounded-lg border border-danger/30 bg-white px-2.5 py-1 text-[11px] font-bold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50",
          children: "\u0422\u0430\u043A, \u0432\u0438\u0434\u0430\u043B\u0438\u0442\u0438"
        }
      ),
      /* @__PURE__ */ jsx17(
        "button",
        {
          type: "button",
          onClick: () => setInline(""),
          className: "text-[11px] font-semibold text-text-muted transition-colors hover:text-text",
          children: "\u041D\u0456"
        }
      )
    ] }) : null,
    error ? /* @__PURE__ */ jsxs16("p", { className: "mt-2 flex items-start gap-1.5 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-[11px] font-semibold leading-relaxed text-danger", children: [
      /* @__PURE__ */ jsx17(AdminIcon, { paths: ["M12 9v4", "M12 17h.01"], className: "mt-0.5 h-3 w-3 shrink-0" }),
      error
    ] }) : null
  ] });
}
function AdsPromotionsPanel({ initialState = null }) {
  const [data, setData] = useState13(initialState);
  const [activeCode, setActiveCode] = useState13(PRICING_SERVICES[0].code);
  const [loading, setLoading] = useState13(!initialState);
  const [loadError, setLoadError] = useState13("");
  const [busyId, setBusyId] = useState13("");
  const [rowError, setRowError] = useState13({ id: "", message: "" });
  const [notice, setNotice] = useState13("");
  const [dialog, setDialog] = useState13({ open: false, mode: "create", draft: null });
  const load = useCallback8(async () => {
    setLoading(true);
    setLoadError("");
    try {
      setData(await getAdminAdPromotions());
      setRowError({ id: "", message: "" });
    } catch (err) {
      setLoadError(campaignError(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect12(() => {
    if (initialState) return;
    load();
  }, [load, initialState]);
  useEffect12(() => {
    setRowError({ id: "", message: "" });
    setNotice("");
  }, [activeCode]);
  const nowMs = useMemo9(() => Date.parse(data?.now || "") || Date.now(), [data]);
  const services = useMemo9(() => data?.services || [], [data]);
  const promotions = useMemo9(() => data?.promotions || [], [data]);
  const def = pricingServiceDef(activeCode);
  const terms = useMemo9(() => termsOf(services, activeCode), [services, activeCode]);
  const rows = useMemo9(() => promotionsOf(promotions, activeCode, nowMs), [promotions, activeCode, nowMs]);
  const counts = useMemo9(() => serviceCounts(promotions, activeCode, nowMs), [promotions, activeCode, nowMs]);
  const journal = useMemo9(
    () => eventsForService(data?.events, promotions, activeCode).slice(0, 8),
    [data, promotions, activeCode]
  );
  const snapshots = useMemo9(() => (data?.snapshots || []).slice(0, 6), [data]);
  async function run(id, request2, doneMessage) {
    if (busyId) return;
    setBusyId(id);
    setRowError({ id: "", message: "" });
    setNotice("");
    try {
      const answer = await request2();
      setData(readAdminPayload(answer));
      setNotice(doneMessage);
    } catch (err) {
      setRowError({ id, message: campaignError(err) });
    } finally {
      setBusyId("");
    }
  }
  const actions = {
    onEdit: (promotion) => setDialog({ open: true, mode: "edit", draft: draftFromPromotion(promotion) }),
    onPause: (promotion) => run(promotion.id, () => pauseAdPromotion(promotion.id), "\u0410\u043A\u0446\u0456\u044E \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u2014 \u0437\u043D\u0438\u0436\u043A\u0430 \u0431\u0456\u043B\u044C\u0448\u0435 \u043D\u0435 \u0434\u0456\u0454."),
    onResume: (promotion) => run(promotion.id, () => resumeAdPromotion(promotion.id), "\u0410\u043A\u0446\u0456\u044E \u0437\u043D\u043E\u0432\u0443 \u0443\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u043E."),
    onEnd: (promotion) => run(promotion.id, () => endAdPromotion(promotion.id), "\u0410\u043A\u0446\u0456\u044E \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E \u0434\u043E\u0441\u0442\u0440\u043E\u043A\u043E\u0432\u043E \u2014 \u0434\u0456\u0454 \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0430 \u0446\u0456\u043D\u0430."),
    onExtend: (promotion, days) => run(
      promotion.id,
      () => extendAdPromotion(promotion.id, { days }),
      `\u0410\u043A\u0446\u0456\u044E \u043F\u0440\u043E\u0434\u043E\u0432\u0436\u0435\u043D\u043E \u043D\u0430 ${dayLabel(days)}.`
    ),
    onDelete: (promotion) => run(promotion.id, () => deleteAdPromotion(promotion.id), "\u0410\u043A\u0446\u0456\u044E \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E.")
  };
  async function submitDialog(draft) {
    const payload = toPayload2(draft);
    const editing = Boolean(draft.id);
    const answer = editing ? await updateAdPromotion(draft.id, payload) : await createAdPromotion(payload);
    setData(readAdminPayload(answer));
    setNotice(
      editing ? "\u0410\u043A\u0446\u0456\u044E \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E \u2014 \u043F\u043E\u043A\u0443\u043F\u0446\u0456 \u0431\u0430\u0447\u0430\u0442\u044C \u043D\u043E\u0432\u0456 \u0446\u0456\u043D\u0438 \u043E\u0434\u0440\u0430\u0437\u0443." : "\u0410\u043A\u0446\u0456\u044E \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u043E. \u0412\u043E\u043D\u0430 \u0434\u0456\u0454 \u043B\u0438\u0448\u0435 \u0443 \u0432\u043A\u0430\u0437\u0430\u043D\u043E\u043C\u0443 \u0432\u0456\u043A\u043D\u0456 \u0439 \u043B\u0438\u0448\u0435 \u0434\u043B\u044F \u0446\u0456\u0454\u0457 \u043F\u043E\u0441\u043B\u0443\u0433\u0438."
    );
  }
  if (loading) {
    return /* @__PURE__ */ jsxs16("div", { className: "space-y-4", children: [
      /* @__PURE__ */ jsx17("div", { className: "h-24 animate-pulse rounded-2xl border border-line bg-surface" }),
      /* @__PURE__ */ jsx17("div", { className: "h-56 animate-pulse rounded-2xl border border-line bg-surface" })
    ] });
  }
  if (loadError) {
    return /* @__PURE__ */ jsx17("section", { className: `${CARD5} px-5 py-6`, children: /* @__PURE__ */ jsxs16("div", { className: "flex items-start gap-3", children: [
      /* @__PURE__ */ jsx17("span", { className: "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-danger/10 text-danger", children: /* @__PURE__ */ jsx17(
        AdminIcon,
        {
          paths: ["M12 9v4", "M12 17h.01", "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"],
          className: "h-5 w-5"
        }
      ) }),
      /* @__PURE__ */ jsxs16("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx17("h2", { className: "font-serif text-lg font-bold text-text", children: "\u0410\u043A\u0446\u0456\u0457 \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u043B\u0438\u0441\u044F" }),
        /* @__PURE__ */ jsx17("p", { className: "mt-1 text-sm leading-relaxed text-text-muted", children: loadError }),
        /* @__PURE__ */ jsxs16(
          "button",
          {
            type: "button",
            onClick: load,
            className: "mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-[.99]",
            children: [
              /* @__PURE__ */ jsx17(AdminIcon, { paths: ["M21 12a9 9 0 1 1-3-6.7", "M21 3v6h-6"], className: "h-4 w-4" }),
              "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437"
            ]
          }
        )
      ] })
    ] }) });
  }
  return /* @__PURE__ */ jsxs16("div", { className: "space-y-4", children: [
    /* @__PURE__ */ jsx17("section", { className: `${CARD5} px-4 py-3.5 sm:px-5`, children: /* @__PURE__ */ jsxs16("div", { className: "flex flex-wrap items-start justify-between gap-3", children: [
      /* @__PURE__ */ jsxs16("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx17("h2", { className: "font-serif text-base font-bold text-text", children: "\u042F\u043A \u0434\u0456\u044E\u0442\u044C \u0437\u043D\u0438\u0436\u043A\u0438" }),
        /* @__PURE__ */ jsx17("p", { className: "mt-0.5 max-w-2xl text-xs leading-relaxed text-text-muted", children: "\u0428\u0456\u0441\u0442\u044C \u043F\u043E\u0441\u043B\u0443\u0433 \u2014 \u0448\u0456\u0441\u0442\u044C \u043D\u0435\u0437\u0430\u043B\u0435\u0436\u043D\u0438\u0445 \u043D\u0430\u0431\u043E\u0440\u0456\u0432 \u0430\u043A\u0446\u0456\u0439. \u0417\u043D\u0438\u0436\u043A\u0430 \u0434\u0456\u0454 \u043B\u0438\u0448\u0435 \u0432 \u0443\u043A\u0430\u0437\u0430\u043D\u043E\u043C\u0443 \u0432\u0456\u043A\u043D\u0456 \u0439 \u043B\u0438\u0448\u0435 \u043D\u0430 \u043E\u0431\u0440\u0430\u043D\u0456 \u0441\u0442\u0440\u043E\u043A\u0438 \u0441\u0432\u043E\u0454\u0457 \u043F\u043E\u0441\u043B\u0443\u0433\u0438; \u043D\u0430 \u043E\u0434\u043D\u0443 \u043F\u043E\u043A\u0443\u043F\u043A\u0443 \u0437\u0430\u0432\u0436\u0434\u0438 \u0434\u0456\u0454 \u043E\u0434\u043D\u0430 \u0437\u043D\u0438\u0436\u043A\u0430 \u2014 \u0431\u0456\u043B\u044C\u0448\u0430." })
      ] }),
      /* @__PURE__ */ jsxs16("div", { className: "flex shrink-0 items-center gap-2", children: [
        /* @__PURE__ */ jsxs16("span", { className: "text-[11px] leading-tight text-text-muted", children: [
          data?.updatedAt ? `\u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043E ${dateTime(data.updatedAt)}` : "\u0430\u043A\u0446\u0456\u0439 \u0449\u0435 \u043D\u0435 \u0441\u0442\u0432\u043E\u0440\u044E\u0432\u0430\u043B\u0438",
          /* @__PURE__ */ jsx17("br", {}),
          /* @__PURE__ */ jsx17("span", { className: "text-text-muted/80", children: "\u0447\u0430\u0441 \u2014 \u041A\u0438\u0457\u0432 (Europe/Kyiv)" })
        ] }),
        /* @__PURE__ */ jsxs16(
          "button",
          {
            type: "button",
            onClick: load,
            disabled: Boolean(busyId),
            title: "\u041F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u0438 \u0430\u043A\u0446\u0456\u0457 \u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u0430 \u0449\u0435 \u0440\u0430\u0437",
            className: "inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50",
            children: [
              /* @__PURE__ */ jsx17(AdminIcon, { paths: ["M21 12a9 9 0 1 1-3-6.7", "M21 3v6h-6"], className: "h-3.5 w-3.5" }),
              "\u041E\u043D\u043E\u0432\u0438\u0442\u0438"
            ]
          }
        ),
        /* @__PURE__ */ jsxs16(
          "button",
          {
            type: "button",
            disabled: !terms.length,
            title: terms.length ? "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0430\u043A\u0446\u0456\u044E \u0434\u043B\u044F \u0446\u0456\u0454\u0457 \u043F\u043E\u0441\u043B\u0443\u0433\u0438" : "\u0421\u043F\u0435\u0440\u0448\u0443 \u0434\u043E\u0434\u0430\u0439\u0442\u0435 \u0442\u0430\u0440\u0438\u0444\u0438 \u0432 \xAB\u0426\u0456\u043D\u0430\u0445 \u0456 \u0442\u0430\u0440\u0438\u0444\u0430\u0445\xBB",
            onClick: () => setDialog({ open: true, mode: "create", draft: newDraft(activeCode, nowMs) }),
            className: "inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-brass-deep px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-primary/25 transition-all hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50",
            children: [
              /* @__PURE__ */ jsx17(AdminIcon, { paths: ["M12 5v14", "M5 12h14"], className: "h-3.5 w-3.5" }),
              "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0430\u043A\u0446\u0456\u044E"
            ]
          }
        )
      ] })
    ] }) }),
    /* @__PURE__ */ jsx17("section", { className: CARD5, children: /* @__PURE__ */ jsx17("div", { className: "-mx-1 px-1 table-scroll sm:mx-0 sm:px-0", children: /* @__PURE__ */ jsx17(
      "div",
      {
        role: "group",
        "aria-label": "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u043F\u043E\u0441\u043B\u0443\u0433\u0438",
        className: "flex w-max gap-2 p-2.5 sm:w-auto sm:flex-wrap",
        children: PRICING_SERVICES.map((serviceDef) => {
          const own = serviceCounts(promotions, serviceDef.code, nowMs);
          const isActive = serviceDef.code === activeCode;
          const total = own.active + own.scheduled + own.paused + own.ended;
          return /* @__PURE__ */ jsxs16(
            "button",
            {
              type: "button",
              "aria-pressed": isActive,
              onClick: () => setActiveCode(serviceDef.code),
              className: `flex min-w-[10.5rem] shrink-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all ${isActive ? "border-primary bg-gradient-to-br from-primary to-brass-deep text-white shadow-md shadow-primary/25" : "border-line bg-surface text-text hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm"}`,
              children: [
                /* @__PURE__ */ jsx17(
                  "span",
                  {
                    className: `grid h-8 w-8 shrink-0 place-items-center rounded-lg ${isActive ? "bg-white/20 text-white" : "bg-primary/10 text-primary"}`,
                    children: /* @__PURE__ */ jsx17(AdminIcon, { paths: iconOf2(serviceDef.code), className: "h-4 w-4" })
                  }
                ),
                /* @__PURE__ */ jsxs16("span", { className: "min-w-0 flex-1", children: [
                  /* @__PURE__ */ jsxs16("span", { className: "flex items-center gap-1.5", children: [
                    /* @__PURE__ */ jsx17("span", { className: "truncate text-xs font-bold leading-tight", children: serviceDef.label }),
                    own.active > 0 ? /* @__PURE__ */ jsx17(
                      "span",
                      {
                        title: `${own.active} ${plural(own.active, "\u0430\u043A\u0446\u0456\u044F \u0434\u0456\u0454", "\u0430\u043A\u0446\u0456\u0457 \u0434\u0456\u044E\u0442\u044C", "\u0430\u043A\u0446\u0456\u0439 \u0434\u0456\u044E\u0442\u044C")}`,
                        className: `shrink-0 rounded-full px-1 text-[9px] font-extrabold leading-tight ${isActive ? "bg-white text-primary" : "bg-buy text-white"}`,
                        children: own.active
                      }
                    ) : null
                  ] }),
                  /* @__PURE__ */ jsx17(
                    "span",
                    {
                      className: `mt-0.5 block truncate text-[10px] leading-tight ${isActive ? "text-white/80" : "text-text-muted"}`,
                      children: total ? `${total} ${plural(total, "\u0430\u043A\u0446\u0456\u044F", "\u0430\u043A\u0446\u0456\u0457", "\u0430\u043A\u0446\u0456\u0439")}${own.active ? " \xB7 \u0434\u0456\u0454" : ""}` : "\u043D\u0435\u043C\u0430\u0454 \u0430\u043A\u0446\u0456\u0439"
                    }
                  )
                ] })
              ]
            },
            serviceDef.code
          );
        })
      }
    ) }) }),
    def ? /* @__PURE__ */ jsxs16("section", { className: CARD5, children: [
      /* @__PURE__ */ jsxs16("header", { className: "flex flex-wrap items-start gap-3 border-b border-line px-4 py-4 sm:px-5", children: [
        /* @__PURE__ */ jsx17("span", { className: "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold to-primary text-dark shadow-sm shadow-primary/25", children: /* @__PURE__ */ jsx17(AdminIcon, { paths: iconOf2(def.code), className: "h-5 w-5" }) }),
        /* @__PURE__ */ jsxs16("div", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsxs16("h2", { className: "font-serif text-lg font-bold leading-tight text-text", children: [
            "\u0410\u043A\u0446\u0456\u0457 \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \xAB",
            def.label,
            "\xBB"
          ] }),
          /* @__PURE__ */ jsx17("p", { className: "mt-0.5 text-xs leading-relaxed text-text-muted", children: def.hint }),
          /* @__PURE__ */ jsxs16("div", { className: "mt-2 flex flex-wrap items-center gap-1.5", children: [
            /* @__PURE__ */ jsxs16(Chip4, { tone: counts.active ? "green" : "muted", children: [
              counts.active,
              " ",
              plural(counts.active, "\u0434\u0456\u0454", "\u0434\u0456\u044E\u0442\u044C", "\u0434\u0456\u044E\u0442\u044C")
            ] }),
            counts.scheduled > 0 ? /* @__PURE__ */ jsxs16(Chip4, { tone: "gold", children: [
              counts.scheduled,
              " \u0437\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u043E"
            ] }) : null,
            counts.paused > 0 ? /* @__PURE__ */ jsxs16(Chip4, { children: [
              counts.paused,
              " \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E"
            ] }) : null,
            counts.ended > 0 ? /* @__PURE__ */ jsxs16(Chip4, { children: [
              counts.ended,
              " \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E"
            ] }) : null,
            /* @__PURE__ */ jsx17(Chip4, { children: terms.length ? `\u0441\u0442\u0440\u043E\u043A\u0456\u0432 \u0443 \u043F\u0440\u0430\u0439\u0441\u0456: ${terms.length}` : "\u043D\u0435\u043C\u0430\u0454 \u0441\u0442\u0440\u043E\u043A\u0456\u0432 \u0443 \u043F\u0440\u0430\u0439\u0441\u0456" })
          ] })
        ] })
      ] }),
      notice ? /* @__PURE__ */ jsxs16("p", { className: "flex items-center gap-1.5 border-b border-line bg-buy/[0.06] px-4 py-2 text-xs font-semibold text-buy sm:px-5", children: [
        /* @__PURE__ */ jsx17(AdminIcon, { paths: ["M20 6 9 17l-5-5"], className: "h-3.5 w-3.5 shrink-0" }),
        notice
      ] }) : null,
      rows.length ? /* @__PURE__ */ jsx17("ul", { className: "divide-y divide-line", children: rows.map((promotion) => /* @__PURE__ */ jsx17(
        PromotionRow,
        {
          promotion,
          services,
          busy: busyId === promotion.id,
          error: rowError.id === promotion.id ? rowError.message : "",
          actions
        },
        promotion.id
      )) }) : /* @__PURE__ */ jsxs16("div", { className: "px-4 py-8 text-center sm:px-5", children: [
        /* @__PURE__ */ jsx17("span", { className: "mx-auto grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary", children: /* @__PURE__ */ jsx17(AdminIcon, { paths: ICONS.gift, className: "h-6 w-6" }) }),
        /* @__PURE__ */ jsxs16("h3", { className: "mt-3 font-serif text-base font-bold text-text", children: [
          "\u0423 \xAB",
          def.shortLabel,
          "\xBB \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u0430\u043A\u0446\u0456\u0439"
        ] }),
        /* @__PURE__ */ jsx17("p", { className: "mx-auto mt-1 max-w-md text-xs leading-relaxed text-text-muted", children: "\u0417\u0432\u0438\u0447\u0430\u0439\u043D\u0456 \u0446\u0456\u043D\u0438 \u0434\u0456\u044E\u0442\u044C \u0431\u0435\u0437 \u0437\u043C\u0456\u043D. \u0421\u0442\u0432\u043E\u0440\u0456\u0442\u044C \u0430\u043A\u0446\u0456\u044E, \u0449\u043E\u0431 \u0442\u0438\u043C\u0447\u0430\u0441\u043E\u0432\u043E \u0437\u043D\u0438\u0437\u0438\u0442\u0438 \u0446\u0456\u043D\u0443 \u043E\u0431\u0440\u0430\u043D\u0438\u0445 \u0441\u0442\u0440\u043E\u043A\u0456\u0432 \u2014 \u043F\u0456\u0441\u043B\u044F \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0446\u0456\u043D\u0430 \u043F\u043E\u0432\u0435\u0440\u043D\u0435\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u0430." }),
        /* @__PURE__ */ jsxs16(
          "button",
          {
            type: "button",
            disabled: !terms.length,
            onClick: () => setDialog({ open: true, mode: "create", draft: newDraft(activeCode, nowMs) }),
            className: "mt-3 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-brass-deep px-3.5 py-2 text-xs font-bold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50",
            children: [
              /* @__PURE__ */ jsx17(AdminIcon, { paths: ["M12 5v14", "M5 12h14"], className: "h-3.5 w-3.5" }),
              "\u0421\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0430\u043A\u0446\u0456\u044E"
            ]
          }
        ),
        !terms.length ? /* @__PURE__ */ jsx17("p", { className: "mt-2 text-[11px] text-warn", children: "\u0421\u043F\u0435\u0440\u0448\u0443 \u0434\u043E\u0434\u0430\u0439\u0442\u0435 \u0445\u043E\u0447\u0430 \u0431 \u043E\u0434\u0438\u043D \u0442\u0430\u0440\u0438\u0444 \u0443 \xAB\u0426\u0456\u043D\u0430\u0445 \u0456 \u0442\u0430\u0440\u0438\u0444\u0430\u0445\xBB \u2014 \u0437\u043D\u0438\u0436\u0446\u0456 \u043D\u0435\u043C\u0430 \u043D\u0430 \u0449\u043E \u0434\u0456\u044F\u0442\u0438." }) : null
      ] }),
      /* @__PURE__ */ jsx17("p", { className: "border-t border-line px-4 py-3 text-[11px] leading-relaxed text-text-muted sm:px-5", children: "\u0410\u043A\u0446\u0456\u0457 \u0446\u0456\u0454\u0457 \u043F\u043E\u0441\u043B\u0443\u0433\u0438 \u043D\u0435 \u0437\u043C\u0456\u043D\u044E\u044E\u0442\u044C \u0446\u0456\u043D \u0456\u043D\u0448\u0438\u0445 \u043F\u043E\u0441\u043B\u0443\u0433 \u0456 \u043D\u0435 \u0437\u043C\u0456\u043D\u044E\u044E\u0442\u044C \u043F\u0440\u0430\u0439\u0441: \u0443 \xAB\u0426\u0456\u043D\u0430\u0445 \u0456 \u0442\u0430\u0440\u0438\u0444\u0430\u0445\xBB \u0437\u0430\u043B\u0438\u0448\u0430\u044E\u0442\u044C\u0441\u044F \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0456 \u0446\u0456\u043D\u0438, \u0430 \u0437\u043D\u0438\u0436\u043A\u0430 \u0434\u0456\u0454 \u043F\u043E\u0432\u0435\u0440\u0445 \u043D\u0438\u0445 \u043B\u0438\u0448\u0435 \u0443 \u0441\u0432\u043E\u0454\u043C\u0443 \u0432\u0456\u043A\u043D\u0456." })
    ] }) : null,
    journal.length ? /* @__PURE__ */ jsxs16("section", { className: CARD5, children: [
      /* @__PURE__ */ jsxs16("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5", children: [
        /* @__PURE__ */ jsxs16("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx17("h2", { className: "font-serif text-base font-bold text-text", children: "\u0416\u0443\u0440\u043D\u0430\u043B \u0430\u043A\u0446\u0456\u0439 \u043F\u043E\u0441\u043B\u0443\u0433\u0438" }),
          /* @__PURE__ */ jsx17("p", { className: "mt-0.5 text-xs text-text-muted", children: "\u0421\u0442\u0432\u043E\u0440\u0435\u043D\u043D\u044F, \u0437\u043C\u0456\u043D\u0438, \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043D\u044F, \u0434\u043E\u0441\u0442\u0440\u043E\u043A\u043E\u0432\u0435 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0439 \u043F\u0440\u043E\u0434\u043E\u0432\u0436\u0435\u043D\u043D\u044F \u2014 \u043A\u043E\u0436\u0435\u043D \u043A\u0440\u043E\u043A \u043B\u0438\u0448\u0430\u0454 \u0441\u043B\u0456\u0434." })
        ] }),
        /* @__PURE__ */ jsx17(Chip4, { children: journal.length })
      ] }),
      /* @__PURE__ */ jsx17("ul", { className: "divide-y divide-line", children: journal.map((event) => /* @__PURE__ */ jsxs16(
        "li",
        {
          className: "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 py-2 sm:px-5",
          children: [
            /* @__PURE__ */ jsxs16("span", { className: "min-w-0 text-[11px] leading-relaxed text-text-muted", children: [
              /* @__PURE__ */ jsx17("span", { className: "font-bold text-text", children: AD_PROMOTION_EVENT_LABELS[event.type] || event.label || event.type }),
              event.payload?.promotion ? ` \xB7 ${event.payload.promotion}` : ""
            ] }),
            /* @__PURE__ */ jsx17("span", { className: "shrink-0 text-[11px] tabular-nums text-text-muted", children: dateTime(event.at) })
          ]
        },
        event.id || `${event.promotionId}-${event.at}`
      )) })
    ] }) : null,
    snapshots.length ? /* @__PURE__ */ jsxs16("section", { className: CARD5, children: [
      /* @__PURE__ */ jsxs16("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5", children: [
        /* @__PURE__ */ jsxs16("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx17("h2", { className: "font-serif text-base font-bold text-text", children: "\u0426\u0456\u043D\u0438, \u044F\u043A\u0456 \u0432\u0436\u0435 \u0441\u043F\u043B\u0430\u0442\u0438\u043B\u0438" }),
          /* @__PURE__ */ jsx17("p", { className: "mt-0.5 text-xs text-text-muted", children: "\u041A\u043E\u0436\u043D\u0435 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0437\u0431\u0435\u0440\u0456\u0433\u0430\u0454 \u0446\u0456\u043D\u0443, \u044F\u043A\u0430 \u0434\u0456\u044F\u043B\u0430 \u043D\u0430 \u043C\u043E\u043C\u0435\u043D\u0442 \u043E\u043F\u043B\u0430\u0442\u0438 \u2014 \u043D\u0430\u0432\u0456\u0442\u044C \u044F\u043A\u0449\u043E \u0430\u043A\u0446\u0456\u044F \u0432\u0436\u0435 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F." })
        ] }),
        /* @__PURE__ */ jsx17(Chip4, { children: snapshots.length })
      ] }),
      /* @__PURE__ */ jsx17("ul", { className: "divide-y divide-line", children: snapshots.map((snapshot) => /* @__PURE__ */ jsxs16(
        "li",
        {
          className: "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 py-2 sm:px-5",
          children: [
            /* @__PURE__ */ jsxs16("span", { className: "min-w-0 text-[11px] text-text", children: [
              snapshotLine(snapshot),
              snapshot.promotionTitle ? /* @__PURE__ */ jsxs16("span", { className: "text-text-muted", children: [
                " \xB7 \xAB",
                snapshot.promotionTitle,
                "\xBB"
              ] }) : null
            ] }),
            /* @__PURE__ */ jsx17("span", { className: "shrink-0 text-[11px] tabular-nums text-text-muted", children: dateTime(snapshot.appliedAt) })
          ]
        },
        snapshot.id || `${snapshot.orderId}-${snapshot.serviceKey}`
      )) })
    ] }) : null,
    /* @__PURE__ */ jsxs16("section", { className: "rounded-2xl border border-dashed border-primary/30 bg-primary/[0.04] px-4 py-3.5 sm:px-5", children: [
      /* @__PURE__ */ jsx17("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary", children: "\u042F\u043A \u0446\u0435 \u043F\u0440\u0430\u0446\u044E\u0454" }),
      /* @__PURE__ */ jsx17("p", { className: "mt-1.5 max-w-3xl text-xs leading-relaxed text-text-muted", children: "\u0410\u043A\u0446\u0456\u044F \u2014 \u0446\u0435 \u0448\u0430\u0440 \u043D\u0430\u0434 \u043F\u0440\u0430\u0439\u0441\u043E\u043C: \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0456 \u0446\u0456\u043D\u0438 \u0432 \xAB\u0426\u0456\u043D\u0430\u0445 \u0456 \u0442\u0430\u0440\u0438\u0444\u0430\u0445\xBB \u043D\u0435 \u0437\u043C\u0456\u043D\u044E\u044E\u0442\u044C\u0441\u044F, \u0430 \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u0431\u0430\u0447\u0438\u0442\u044C \u0437\u0430\u043A\u0440\u0435\u0441\u043B\u0435\u043D\u0443 \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0443 \u0446\u0456\u043D\u0443, \u0430\u043A\u0446\u0456\u0439\u043D\u0443 \u0446\u0456\u043D\u0443, \u0440\u043E\u0437\u043C\u0456\u0440 \u0435\u043A\u043E\u043D\u043E\u043C\u0456\u0457 \u0442\u0430 \u0434\u0430\u0442\u0443 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F. \u041A\u043E\u043B\u0438 \u0432\u0456\u043A\u043D\u043E \u043C\u0438\u043D\u0430\u0454, \u0437\u043D\u0438\u0436\u043A\u0430 \u0437\u043D\u0438\u043A\u0430\u0454 \u0441\u0430\u043C\u0430. \u041D\u0430 \u043E\u0434\u043D\u0443 \u043F\u043E\u043A\u0443\u043F\u043A\u0443 \u0437\u0430\u0432\u0436\u0434\u0438 \u0434\u0456\u0454 \u043B\u0438\u0448\u0435 \u043E\u0434\u043D\u0430 \u0437\u043D\u0438\u0436\u043A\u0430 \u2014 \u0431\u0456\u043B\u044C\u0448\u0430 \u0437 \u0447\u0438\u043D\u043D\u0438\u0445. \u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F, \u043F\u043B\u0430\u0442\u0435\u0436\u0456, \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457, \u0444\u043E\u0440\u043C\u0430 \u043F\u043E\u0434\u0430\u043D\u043D\u044F \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0442\u0430 \u043F\u0440\u0430\u0432\u0438\u043B\u0430 \u043F\u043E\u043A\u0430\u0437\u0443 VIP \u0456 \u0422\u041E\u041F \u0437\u0430\u043B\u0438\u0448\u0430\u044E\u0442\u044C\u0441\u044F \u0431\u0435\u0437 \u0437\u043C\u0456\u043D." }),
      /* @__PURE__ */ jsxs16(
        Link6,
        {
          to: bannerAdsPath("pricing", "prices"),
          className: "mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-brass-deep",
          children: [
            /* @__PURE__ */ jsx17(AdminIcon, { paths: ICONS.tariff, className: "h-3.5 w-3.5" }),
            "\u0417\u0432\u0438\u0447\u0430\u0439\u043D\u0456 \u0446\u0456\u043D\u0438 \u2014 \u0443 \xAB\u0426\u0456\u043D\u0430\u0445 \u0456 \u0442\u0430\u0440\u0438\u0444\u0430\u0445\xBB"
          ]
        }
      )
    ] }),
    /* @__PURE__ */ jsx17(
      AdPromotionDialog,
      {
        open: dialog.open,
        mode: dialog.mode,
        initialDraft: dialog.draft,
        serviceKey: activeCode,
        serviceLabel: def?.label || "",
        terms,
        services,
        promotions,
        now: nowMs,
        onClose: () => setDialog({ open: false, mode: "create", draft: null }),
        onSubmit: submitDialog
      }
    )
  ] });
}

// src/features/admin/AdsOrdersPanel.jsx
import { useCallback as useCallback10, useEffect as useEffect14, useMemo as useMemo11, useRef as useRef3, useState as useState15 } from "react";
import { Link as Link7 } from "react-router-dom";

// src/features/admin/AdOrderDetailDialog.jsx
import { useCallback as useCallback9, useEffect as useEffect13, useMemo as useMemo10, useState as useState14 } from "react";

// src/services/bannerOrdersApi.js
var adminRequest = (path, options = {}) => apiRequest(path, {
  ...options,
  headers: {
    ...authHeader(),
    ...options.body ? { "Content-Type": "application/json" } : {}
  }
});
function adOrderQuery(filters = {}) {
  const params = new URLSearchParams();
  const put = (key, value, fallback = "") => {
    const raw = value == null ? "" : String(value).trim();
    if (raw && raw !== fallback) params.set(key, raw);
  };
  put("q", filters.q);
  put("service", filters.service, "all");
  put("payment", filters.payment, "all");
  put("placement", filters.placement, "all");
  put("from", filters.from);
  put("to", filters.to);
  put("sort", filters.sort, "newest");
  put("page", filters.page > 1 ? filters.page : "");
  return params.toString();
}
function fetchAdOrders(filters = {}) {
  const query2 = adOrderQuery(filters);
  return adminRequest(`/admin/ad-orders${query2 ? `?${query2}` : ""}`);
}
var fetchAdOrder = (id) => adminRequest(`/admin/ad-orders/${encodeURIComponent(id)}`);
var runAdOrderAction = (id, action, { note = "", filters = {} } = {}) => adminRequest(`/admin/ad-orders/${encodeURIComponent(id)}/action`, {
  method: "POST",
  body: JSON.stringify({ action, note, filters })
});
async function fetchBannerReceiptBlob(orderNumber) {
  const response = await fetch(
    `/api/product-banner/orders/${encodeURIComponent(orderNumber)}/receipt`,
    { headers: authHeader() }
  );
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error || `\u0444\u0430\u0439\u043B \u043D\u0435 \u0432\u0456\u0434\u043A\u0440\u0438\u0432\u0441\u044F (${response.status})`);
  }
  return response.blob();
}

// src/features/admin/AdOrderDetailDialog.jsx
import { Fragment as Fragment5, jsx as jsx18, jsxs as jsxs17 } from "react/jsx-runtime";
function friendlyError5(err) {
  const message = String(err?.message || "");
  const match = message.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/);
  if (match) return match[1];
  if (/\(401\)|Unauthorized/i.test(message)) {
    return "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u043F\u0430\u043D\u0435\u043B\u044C \u0449\u0435 \u0440\u0430\u0437, \u0449\u043E\u0431 \u043A\u0435\u0440\u0443\u0432\u0430\u0442\u0438 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F\u043C\u0438.";
  }
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return "\u041D\u0435\u043C\u0430\u0454 \u0437\u0432\u2019\u044F\u0437\u043A\u0443 \u0456\u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C. \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0437\u2019\u0454\u0434\u043D\u0430\u043D\u043D\u044F \u0439 \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
  }
  return "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0438\u043A\u043E\u043D\u0430\u0442\u0438 \u0434\u0456\u044E \u0456\u0437 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F\u043C. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
}
var ACTION_BUTTON = {
  buy: "bg-primary text-white hover:brightness-110",
  danger: "border border-danger/30 bg-surface text-danger hover:bg-danger/10",
  warn: "border border-warn/30 bg-surface text-warn hover:bg-warn/10",
  neutral: "border border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary"
};
var ACTION_ICON = {
  confirm_payment: ["M20 6 9 17l-5-5"],
  reject: ["M18 6 6 18", "M6 6l12 12"],
  pause: ["M10 4v16", "M14 4v16"],
  resume: ["M6 4l14 8-14 8z"],
  disable: ["M18.4 5.6 5.6 18.4", "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z"]
};
var CARD6 = "rounded-xl border border-line bg-surface";
var PREVIEW_STATUS = {
  none: "disabled",
  scheduled: "scheduled",
  active: "active",
  paused: "disabled",
  disabled: "disabled",
  expired: "expired",
  cancelled: "disabled"
};
function placementSentence(order) {
  switch (order?.placementStatus) {
    case "active":
      return order.endsAtLabel ? `\u0411\u0430\u043D\u0435\u0440 \u0441\u0442\u043E\u0457\u0442\u044C \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430\u0445 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C \u0434\u043E ${order.endsAtLabel}. \u041A\u043E\u043B\u0438 \u0441\u0442\u0440\u043E\u043A \u0437\u0430\u043A\u0456\u043D\u0447\u0438\u0442\u044C\u0441\u044F, \u0432\u0456\u043D \u0437\u043D\u0438\u043A\u043D\u0435 \u0441\u0430\u043C.` : "\u0411\u0430\u043D\u0435\u0440 \u0441\u0442\u043E\u0457\u0442\u044C \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430\u0445 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C. \u041A\u043E\u043B\u0438 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u0437\u0430\u043A\u0456\u043D\u0447\u0438\u0442\u044C\u0441\u044F, \u0432\u0456\u043D \u0437\u043D\u0438\u043A\u043D\u0435 \u0441\u0430\u043C.";
    case "scheduled":
      return order.startsAtLabel ? `\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E \u2014 \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F ${order.startsAtLabel}.` : "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E \u2014 \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0437\u0430 \u0440\u043E\u0437\u043A\u043B\u0430\u0434\u043E\u043C.";
    case "paused":
      return "\u041F\u043E\u043A\u0430\u0437 \u043F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E: \u0431\u0430\u043D\u0435\u0440\u0430 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435\u043C\u0430\u0454, \u0430 \u043A\u0443\u043F\u043B\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u0456\u0434\u0435.";
    case "disabled":
      return "\u0420\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E: \u0431\u0430\u043D\u0435\u0440\u0430 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435\u043C\u0430\u0454 \u0434\u043E \u043A\u0456\u043D\u0446\u044F \u043A\u0443\u043F\u043B\u0435\u043D\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0443.";
    case "expired":
      return "\u0422\u0435\u0440\u043C\u0456\u043D \u043F\u043E\u043A\u0430\u0437\u0443 \u043C\u0438\u043D\u0443\u0432 \u2014 \u0431\u0430\u043D\u0435\u0440\u0430 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0432\u0436\u0435 \u043D\u0435\u043C\u0430\u0454.";
    case "cancelled":
      return "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0437\u0430\u043A\u0440\u0438\u0442\u043E \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u043B\u043E\u0441\u044C.";
    default:
      return "\u0426\u0435 \u0442\u0435, \u0449\u043E \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0432 \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C. \u041D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F, \u0434\u043E\u043A\u0438 \u0432\u0438 \u043D\u0435 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435 \u043E\u043F\u043B\u0430\u0442\u0443.";
  }
}
function Fact({ label, children }) {
  return /* @__PURE__ */ jsxs17("div", { className: "flex items-baseline justify-between gap-3 border-b border-line/70 px-2.5 py-1.5 last:border-b-0", children: [
    /* @__PURE__ */ jsx18("dt", { className: "shrink-0 text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: label }),
    /* @__PURE__ */ jsx18("dd", { className: "min-w-0 break-words text-right text-[12px] font-semibold leading-snug text-text", children })
  ] });
}
function ReceiptSheet({ order, onClose, onAskConfirm }) {
  const [url, setUrl] = useState14("");
  const [error, setError] = useState14("");
  const number = order?.orderNumber || "";
  const receipt = order?.receipt || null;
  const isImage = receipt?.isImage ?? /^image\//i.test(receipt?.mimeType || "");
  useEffect13(() => {
    if (!number) return void 0;
    let alive = true;
    let created = "";
    setUrl("");
    setError("");
    fetchBannerReceiptBlob(number).then((blob) => {
      if (!alive) return;
      created = URL.createObjectURL(blob);
      setUrl(created);
    }).catch((err) => {
      if (alive) setError(String(err.message || err));
    });
    return () => {
      alive = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [number]);
  useEffect13(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const name = receipt?.originalName || "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F";
  return /* @__PURE__ */ jsxs17(
    "div",
    {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": `\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0434\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ${number}`,
      className: "fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-dark/75 p-3 backdrop-blur-sm sm:items-center sm:p-6",
      children: [
        /* @__PURE__ */ jsx18(
          "button",
          {
            type: "button",
            "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457",
            onClick: onClose,
            className: "absolute inset-0 cursor-default"
          }
        ),
        /* @__PURE__ */ jsxs17("div", { className: "relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift", children: [
          /* @__PURE__ */ jsxs17("div", { className: "flex items-start gap-2 border-b border-line px-3 py-2.5 sm:px-4", children: [
            /* @__PURE__ */ jsxs17("div", { className: "min-w-0 flex-1", children: [
              /* @__PURE__ */ jsx18("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.14em] text-text-muted", children: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u044F" }),
              /* @__PURE__ */ jsxs17("p", { className: "truncate text-[13px] font-bold text-text", children: [
                "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ",
                number,
                " \xB7 ",
                order?.customerName || "\u0431\u0435\u0437 \u0456\u043C\u0435\u043D\u0456"
              ] })
            ] }),
            /* @__PURE__ */ jsx18(
              "button",
              {
                type: "button",
                onClick: onClose,
                "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438",
                className: "grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                children: /* @__PURE__ */ jsx18(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-4 w-4" })
              }
            )
          ] }),
          /* @__PURE__ */ jsx18("div", { className: "bg-bg/60 p-2 sm:p-3", children: error ? /* @__PURE__ */ jsxs17("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger", children: [
            "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u0444\u0430\u0439\u043B: ",
            error,
            ". \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437."
          ] }) : !url ? /* @__PURE__ */ jsx18("div", { className: "grid h-48 place-items-center", children: /* @__PURE__ */ jsxs17("span", { className: "flex items-center gap-2 text-[12px] text-text-muted", children: [
            /* @__PURE__ */ jsx18("span", { className: "h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" }),
            "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u0454\u043C\u043E \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E\u2026"
          ] }) }) : isImage ? /* @__PURE__ */ jsx18(
            "img",
            {
              src: url,
              alt: `\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0434\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ${number}`,
              className: "mx-auto block max-h-[62vh] w-auto max-w-full rounded-lg border border-line bg-surface object-contain"
            }
          ) : /* @__PURE__ */ jsx18(
            "iframe",
            {
              src: url,
              title: `\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0434\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ${number}`,
              className: "h-[62vh] w-full rounded-lg border border-line bg-surface"
            }
          ) }),
          /* @__PURE__ */ jsxs17("div", { className: "flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5 sm:px-4", children: [
            /* @__PURE__ */ jsxs17("span", { className: "min-w-0 flex-1", children: [
              /* @__PURE__ */ jsx18("span", { className: "block truncate text-[11px] font-semibold text-text", children: name }),
              /* @__PURE__ */ jsx18("span", { className: "block text-[10px] text-text-muted", children: receipt?.uploadedAtLabel || "" })
            ] }),
            onAskConfirm ? /* @__PURE__ */ jsxs17(
              "button",
              {
                type: "button",
                onClick: onAskConfirm,
                className: "inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-white transition-all hover:brightness-110",
                children: [
                  /* @__PURE__ */ jsx18(AdminIcon, { paths: ACTION_ICON.confirm_payment, className: "h-3.5 w-3.5" }),
                  "\u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0438 \u043E\u043F\u043B\u0430\u0442\u0443"
                ]
              }
            ) : null,
            url ? /* @__PURE__ */ jsxs17(
              "a",
              {
                href: url,
                download: name,
                className: "inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
                children: [
                  /* @__PURE__ */ jsx18(AdminIcon, { paths: ["M12 3v12", "M7 11l5 5 5-5", "M5 21h14"], className: "h-3.5 w-3.5" }),
                  "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438"
                ]
              }
            ) : null,
            /* @__PURE__ */ jsx18(
              "button",
              {
                type: "button",
                onClick: onClose,
                className: "rounded-lg border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
                children: "\u0413\u043E\u0442\u043E\u0432\u043E"
              }
            )
          ] })
        ] })
      ]
    }
  );
}
function History({ events }) {
  if (!events.length) {
    return /* @__PURE__ */ jsx18("p", { className: "px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted", children: "\u0417\u0430\u043F\u0438\u0441\u0456\u0432 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0436\u0443\u0440\u043D\u0430\u043B \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0437 \u043F\u0435\u0440\u0448\u043E\u0457 \u0434\u0456\u0457." });
  }
  return /* @__PURE__ */ jsx18("ol", { className: "max-h-52 space-y-1 overflow-y-auto px-1.5 py-1.5", children: events.map((event, index) => /* @__PURE__ */ jsxs17(
    "li",
    {
      className: "rounded-lg px-1.5 py-1 transition-colors hover:bg-bg/70",
      children: [
        /* @__PURE__ */ jsxs17("p", { className: "flex flex-wrap items-baseline gap-x-1.5 text-[11.5px] leading-snug text-text", children: [
          /* @__PURE__ */ jsx18("span", { className: "font-bold", children: event.actionLabel }),
          /* @__PURE__ */ jsxs17("span", { className: "text-[10.5px] text-text-muted", children: [
            "(",
            event.actorLabel,
            ")"
          ] })
        ] }),
        /* @__PURE__ */ jsxs17("p", { className: "mt-0.5 text-[10.5px] leading-snug text-text-muted", children: [
          event.atLabel,
          event.fromLabel || event.toLabel ? /* @__PURE__ */ jsxs17(Fragment5, { children: [
            " \xB7 ",
            event.fromLabel || "\u2014",
            " \u2192 ",
            event.toLabel || "\u2014"
          ] }) : null
        ] }),
        event.note ? /* @__PURE__ */ jsxs17("p", { className: "mt-0.5 break-words text-[10.5px] italic leading-snug text-text-muted", children: [
          "\xAB",
          event.note,
          "\xBB"
        ] }) : null
      ]
    },
    event.id || `${event.at}-${index}`
  )) });
}
function AdOrderDetailDialog({
  orderId,
  row = null,
  filters = {},
  initialDetail = null,
  onClose,
  onChanged
}) {
  const [detail, setDetail] = useState14(initialDetail);
  const [loading, setLoading] = useState14(!initialDetail);
  const [error, setError] = useState14("");
  const [actionError, setActionError] = useState14("");
  const [pendingId, setPendingId] = useState14("");
  const [note, setNote] = useState14("");
  const [busy, setBusy] = useState14(false);
  const [receiptOpen, setReceiptOpen] = useState14(false);
  const order = detail?.order || row || null;
  const events = detail?.events || [];
  const actions = detail?.actions || [];
  const load = useCallback9(() => {
    if (!orderId) return void 0;
    let alive = true;
    setLoading(true);
    setError("");
    fetchAdOrder(orderId).then((answer) => {
      if (alive) setDetail(answer);
    }).catch((err) => {
      if (alive) setError(friendlyError5(err));
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [orderId]);
  useEffect13(() => {
    if (initialDetail) {
      setLoading(false);
      return;
    }
    load();
  }, [load, initialDetail]);
  useEffect13(() => {
    const onKey = (event) => {
      if (event.key === "Escape" && !receiptOpen) onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, receiptOpen]);
  const pending = useMemo10(
    () => actions.find((action) => action.id === pendingId) || null,
    [actions, pendingId]
  );
  const canConfirm = actions.some((action) => action.id === "confirm_payment");
  async function submit() {
    if (!pending) return;
    setBusy(true);
    setActionError("");
    try {
      const answer = await runAdOrderAction(orderId, pending.id, { note, filters });
      const moved = answer?.moved;
      if (moved?.order) {
        setDetail((prev) => ({
          ...prev || {},
          order: moved.order,
          events: moved.events || [],
          actions: moved.actions || []
        }));
      }
      setPendingId("");
      setNote("");
      if (moved) onChanged?.(answer, moved);
    } catch (err) {
      setActionError(friendlyError5(err));
    } finally {
      setBusy(false);
    }
  }
  const number = order?.orderNumber || "";
  return /* @__PURE__ */ jsxs17(
    "div",
    {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": `\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ${number || "\u0440\u0435\u043A\u043B\u0430\u043C\u0438"}`,
      className: "fixed inset-0 z-[60] overflow-y-auto bg-dark/70 p-2 backdrop-blur-sm sm:p-5",
      children: [
        /* @__PURE__ */ jsx18(
          "button",
          {
            type: "button",
            "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438 \u043A\u0430\u0440\u0442\u043A\u0443 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F",
            onClick: onClose,
            className: "absolute inset-0 cursor-default"
          }
        ),
        /* @__PURE__ */ jsxs17("div", { className: "relative z-10 mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift", children: [
          /* @__PURE__ */ jsxs17("header", { className: "flex flex-wrap items-start justify-between gap-2 border-b border-line bg-bg/50 px-3 py-2.5 sm:px-4", children: [
            /* @__PURE__ */ jsxs17("div", { className: "min-w-0", children: [
              /* @__PURE__ */ jsxs17("p", { className: "flex flex-wrap items-center gap-1.5", children: [
                /* @__PURE__ */ jsx18("span", { className: "rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.04em] text-text", children: number || "\u2014" }),
                order?.paymentLabel ? /* @__PURE__ */ jsx18(StatusChip, { tone: order.paymentTone, dot: true, children: order.paymentLabel }) : null,
                order?.placementLabel ? /* @__PURE__ */ jsx18(StatusChip, { tone: order.placementTone, children: order.placementLabel }) : null,
                /* @__PURE__ */ jsx18(StatusChip, { tone: "info", children: order?.isGuest ? "\u0413\u0456\u0441\u0442\u044C" : "\u0417\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u043E\u0432\u0430\u043D\u0438\u0439" })
              ] }),
              /* @__PURE__ */ jsx18("p", { className: "mt-1 truncate text-[13px] font-bold text-text", children: order?.customerName || "\u0411\u0435\u0437 \u0456\u043C\u0435\u043D\u0456" }),
              /* @__PURE__ */ jsx18("p", { className: "truncate text-[11px] text-text-muted", children: [order?.serviceLabel, order?.termLabel, order?.createdAtLabel].filter(Boolean).join(" \xB7 ") || "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0440\u0435\u043A\u043B\u0430\u043C\u0438" })
            ] }),
            /* @__PURE__ */ jsx18(
              "button",
              {
                type: "button",
                onClick: onClose,
                "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438",
                className: "grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                children: /* @__PURE__ */ jsx18(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-4 w-4" })
              }
            )
          ] }),
          error ? /* @__PURE__ */ jsx18("div", { className: "px-3 py-3 sm:px-4", children: /* @__PURE__ */ jsxs17("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger", children: [
            error,
            " ",
            /* @__PURE__ */ jsx18(
              "button",
              {
                type: "button",
                onClick: load,
                className: "font-bold underline decoration-danger/40 underline-offset-2",
                children: "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437"
              }
            )
          ] }) }) : null,
          /* @__PURE__ */ jsxs17("div", { className: "grid gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]", children: [
            /* @__PURE__ */ jsxs17("div", { className: "min-w-0 space-y-2", children: [
              /* @__PURE__ */ jsx18(
                ProductBannerPreview,
                {
                  banner: {
                    imageDesktopUrl: order?.desktopImageUrl,
                    imageMobileUrl: order?.mobileImageUrl,
                    linkUrl: order?.targetUrl
                  },
                  status: PREVIEW_STATUS[order?.placementStatus] || "disabled",
                  statusLabel: order?.placementLabel || "",
                  daysLeft: order?.daysLeft || 0,
                  endsAtLabel: order?.endsAtLabel || ""
                }
              ),
              /* @__PURE__ */ jsx18("p", { className: "text-[11px] leading-relaxed text-text-muted", children: placementSentence(order) }),
              /* @__PURE__ */ jsxs17("div", { className: `${CARD6} px-3 py-2.5`, children: [
                /* @__PURE__ */ jsx18("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u044F" }),
                order?.hasReceipt ? /* @__PURE__ */ jsxs17(Fragment5, { children: [
                  /* @__PURE__ */ jsx18("p", { className: "mt-0.5 truncate text-[12px] font-semibold text-text", children: order?.receiptFileName || "\u0424\u0430\u0439\u043B \u043F\u0440\u0438\u043A\u0440\u0456\u043F\u043B\u0435\u043D\u043E" }),
                  /* @__PURE__ */ jsx18("p", { className: "text-[10.5px] text-text-muted", children: order?.receiptUploadedAtLabel || "" }),
                  /* @__PURE__ */ jsxs17(
                    "button",
                    {
                      type: "button",
                      onClick: () => setReceiptOpen(true),
                      className: "mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
                      children: [
                        /* @__PURE__ */ jsx18(AdminIcon, { paths: ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"], className: "h-3.5 w-3.5" }),
                        "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E"
                      ]
                    }
                  )
                ] }) : /* @__PURE__ */ jsx18("p", { className: "mt-0.5 text-[11.5px] leading-relaxed text-text-muted", children: "\u041F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u0449\u0435 \u043D\u0435 \u043F\u0440\u0438\u043A\u0440\u0456\u043F\u0438\u0432 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E. \u0413\u0440\u043E\u0448\u0456 \u043C\u043E\u0433\u043B\u0438 \u043D\u0430\u0434\u0456\u0439\u0442\u0438 \u0431\u0435\u0437 \u043D\u0435\u0457 \u2014 \u0432\u0438\u0440\u0456\u0448\u0443\u0439\u0442\u0435 \u0437\u0430 \u0432\u0438\u043F\u0438\u0441\u043A\u043E\u044E \u0431\u0430\u043D\u043A\u0443." }),
                order?.claimAtLabel ? /* @__PURE__ */ jsxs17("p", { className: "mt-1 text-[10.5px] leading-snug text-text-muted", children: [
                  "\u041F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043F\u043E\u0437\u043D\u0430\u0447\u0438\u0432 \u043E\u043F\u043B\u0430\u0442\u0443 ",
                  order.claimAtLabel
                ] }) : null
              ] })
            ] }),
            /* @__PURE__ */ jsxs17("div", { className: "min-w-0 space-y-2.5", children: [
              /* @__PURE__ */ jsxs17("dl", { className: CARD6, children: [
                /* @__PURE__ */ jsx18(Fact, { label: "\u041F\u043E\u0441\u043B\u0443\u0433\u0430", children: order?.serviceLabel || "\u0420\u0435\u043A\u043B\u0430\u043C\u0430" }),
                /* @__PURE__ */ jsx18(Fact, { label: "\u0425\u0442\u043E \u0437\u0430\u043C\u043E\u0432\u0438\u0432", children: order?.isGuest ? "\u0413\u0456\u0441\u0442\u044C \u0431\u0435\u0437 \u0430\u043A\u0430\u0443\u043D\u0442\u0430" : "\u0417\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u043E\u0432\u0430\u043D\u0438\u0439 \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C" }),
                /* @__PURE__ */ jsx18(Fact, { label: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D", children: order?.phone ? /* @__PURE__ */ jsx18(
                  "a",
                  {
                    href: `tel:${String(order.phone).replace(/[^\d+]/g, "")}`,
                    className: "hover:text-primary",
                    children: order.phone
                  }
                ) : "\u2014" }),
                /* @__PURE__ */ jsx18(Fact, { label: "\u041F\u043E\u0448\u0442\u0430", children: order?.email ? /* @__PURE__ */ jsx18("a", { href: `mailto:${order.email}`, className: "break-all hover:text-primary", children: order.email }) : "\u2014" }),
                /* @__PURE__ */ jsx18(Fact, { label: "\u0421\u0442\u0440\u043E\u043A", children: order?.termLabel || "\u2014" }),
                /* @__PURE__ */ jsx18(Fact, { label: "\u0426\u0456\u043D\u0430 \u0437\u0430 \u043F\u0440\u0430\u0439\u0441\u043E\u043C", children: order?.basePriceLabel || "\u2014" }),
                /* @__PURE__ */ jsx18(Fact, { label: "\u0417\u043D\u0438\u0436\u043A\u0430", children: order?.hasDiscount ? /* @__PURE__ */ jsxs17("span", { className: "text-primary", children: [
                  "\u2212",
                  order.discountLabel,
                  order.promotionTitle ? ` \xB7 \xAB${order.promotionTitle}\xBB` : ""
                ] }) : "\u0411\u0435\u0437 \u0437\u043D\u0438\u0436\u043A\u0438" }),
                /* @__PURE__ */ jsx18(Fact, { label: "\u0414\u043E \u0441\u043F\u043B\u0430\u0442\u0438", children: /* @__PURE__ */ jsx18("span", { className: "font-serif text-[13px] font-extrabold text-text", children: order?.totalPriceLabel || "\u2014" }) }),
                /* @__PURE__ */ jsx18(Fact, { label: "\u041E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E", children: order?.createdAtLabel || "\u2014" }),
                /* @__PURE__ */ jsx18(Fact, { label: "\u041F\u043E\u043A\u0430\u0437 \u0432\u0456\u0434", children: order?.startsAtLabel || "\u2014" }),
                /* @__PURE__ */ jsx18(Fact, { label: "\u041F\u043E\u043A\u0430\u0437 \u0434\u043E", children: order?.endsAtLabel ? `${order.endsAtLabel}${order.placementStatus === "active" && order.daysLeft ? ` \xB7 ${order.daysLeft} ${plural(order.daysLeft, "\u0434\u0435\u043D\u044C", "\u0434\u043D\u0456", "\u0434\u043D\u0456\u0432")}` : ""}` : "\u2014" }),
                order?.pausedAtLabel ? /* @__PURE__ */ jsx18(Fact, { label: "\u041F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E", children: order.pausedAtLabel }) : null,
                order?.disabledAtLabel ? /* @__PURE__ */ jsx18(Fact, { label: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E", children: order.disabledAtLabel }) : null
              ] }),
              order?.rejectReason ? /* @__PURE__ */ jsxs17("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-danger", children: [
                /* @__PURE__ */ jsx18("span", { className: "font-bold", children: "\u041F\u0440\u0438\u0447\u0438\u043D\u0430 \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043D\u044F." }),
                " ",
                order.rejectReason
              ] }) : null,
              order?.adminNote && order.adminNote !== order.rejectReason ? /* @__PURE__ */ jsxs17("p", { className: "rounded-lg border border-line bg-bg px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted", children: [
                /* @__PURE__ */ jsx18("span", { className: "font-bold text-text", children: "\u041D\u043E\u0442\u0430\u0442\u043A\u0430." }),
                " ",
                order.adminNote
              ] }) : null,
              /* @__PURE__ */ jsxs17("div", { className: CARD6, children: [
                /* @__PURE__ */ jsx18("p", { className: "border-b border-line px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u0429\u043E \u0437 \u043D\u0438\u043C \u0431\u0443\u043B\u043E" }),
                loading && !detail ? /* @__PURE__ */ jsx18("p", { className: "px-2.5 py-2 text-[11.5px] text-text-muted", children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0436\u0443\u0440\u043D\u0430\u043B\u2026" }) : /* @__PURE__ */ jsx18(History, { events })
              ] })
            ] })
          ] }),
          /* @__PURE__ */ jsxs17("footer", { className: "border-t border-line bg-bg/50 px-3 py-2.5 sm:px-4", children: [
            actionError ? /* @__PURE__ */ jsx18("p", { className: "mb-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-danger", children: actionError }) : null,
            !actions.length ? /* @__PURE__ */ jsx18("p", { className: "text-[11.5px] leading-relaxed text-text-muted", children: order?.placementStatus === "expired" ? "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u0437\u0430\u043A\u0456\u043D\u0447\u0438\u0432\u0441\u044F. \u041D\u043E\u0432\u0438\u0439 \u043F\u043E\u043A\u0430\u0437 \u2014 \u0446\u0435 \u043D\u043E\u0432\u0435 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0437\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0431\u0430\u043D\u0435\u0440\u0430." : order?.placementStatus === "cancelled" ? "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0437\u0430\u043A\u0440\u0438\u0442\u043E \u2014 \u0440\u0456\u0448\u0435\u043D\u043D\u044F \u0449\u043E\u0434\u043E \u043E\u043F\u043B\u0430\u0442\u0438 \u0432\u0436\u0435 \u043D\u0435 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0435." : loading && !detail ? "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F\u2026" : "\u0414\u0456\u0439 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0437\u0430 \u0446\u0438\u043C \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F\u043C \u0443\u0441\u0435 \u0432\u0438\u0440\u0456\u0448\u0435\u043D\u043E." }) : pending ? /* @__PURE__ */ jsxs17("div", { className: "space-y-2", children: [
              /* @__PURE__ */ jsx18("p", { className: "text-[12px] font-semibold leading-relaxed text-text", children: pending.hint || pending.label }),
              /* @__PURE__ */ jsxs17("label", { className: "block", children: [
                /* @__PURE__ */ jsxs17("span", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: [
                  pending.noteLabel || "\u041A\u043E\u043C\u0435\u043D\u0442\u0430\u0440",
                  pending.needsNote ? " \u2014 \u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u043E" : " \u2014 \u043D\u0435\u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u043E"
                ] }),
                /* @__PURE__ */ jsx18(
                  "textarea",
                  {
                    rows: 2,
                    value: note,
                    onChange: (event) => setNote(event.target.value),
                    placeholder: pending.needsNote ? "\u041F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u044C \u0446\u044E \u043F\u0440\u0438\u0447\u0438\u043D\u0443 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F" : "\u041A\u043E\u0440\u043E\u0442\u043A\u0430 \u043D\u043E\u0442\u0430\u0442\u043A\u0430 \u0434\u043E \u0434\u0456\u0457",
                    className: "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
                  }
                )
              ] }),
              /* @__PURE__ */ jsxs17("div", { className: "flex flex-wrap gap-2", children: [
                /* @__PURE__ */ jsxs17(
                  "button",
                  {
                    type: "button",
                    onClick: submit,
                    disabled: busy || pending.needsNote && !note.trim(),
                    className: `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition-all active:scale-[.98] disabled:opacity-50 ${ACTION_BUTTON[pending.tone] || ACTION_BUTTON.neutral}`,
                    children: [
                      busy ? /* @__PURE__ */ jsx18("span", { className: "h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" }) : /* @__PURE__ */ jsx18(
                        AdminIcon,
                        {
                          paths: ACTION_ICON[pending.id] || ACTION_ICON.confirm_payment,
                          className: "h-3.5 w-3.5"
                        }
                      ),
                      "\u0422\u0430\u043A, ",
                      pending.label.toLowerCase()
                    ]
                  }
                ),
                /* @__PURE__ */ jsx18(
                  "button",
                  {
                    type: "button",
                    onClick: () => {
                      setPendingId("");
                      setNote("");
                    },
                    disabled: busy,
                    className: "rounded-lg border border-line bg-surface px-3 py-2 text-[12px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60",
                    children: "\u041D\u0430\u0437\u0430\u0434"
                  }
                )
              ] })
            ] }) : /* @__PURE__ */ jsxs17("div", { className: "flex flex-wrap items-center gap-2", children: [
              actions.map((action) => /* @__PURE__ */ jsxs17(
                "button",
                {
                  type: "button",
                  onClick: () => {
                    setPendingId(action.id);
                    setNote("");
                    setActionError("");
                  },
                  disabled: busy,
                  className: `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition-all active:scale-[.98] disabled:opacity-60 ${ACTION_BUTTON[action.tone] || ACTION_BUTTON.neutral}`,
                  children: [
                    /* @__PURE__ */ jsx18(
                      AdminIcon,
                      {
                        paths: ACTION_ICON[action.id] || ACTION_ICON.confirm_payment,
                        className: "h-3.5 w-3.5"
                      }
                    ),
                    action.label
                  ]
                },
                action.id
              )),
              /* @__PURE__ */ jsx18("span", { className: "ml-auto text-[10.5px] leading-snug text-text-muted", children: "\u0421\u0443\u043C\u0443 \u043D\u0435 \u0440\u0435\u0434\u0430\u0433\u0443\u044E\u0442\u044C: \u0432\u043E\u043D\u0430 \u0437 \u043F\u0440\u0430\u0439\u0441\u0443 \u043D\u0430 \u043C\u043E\u043C\u0435\u043D\u0442 \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043D\u044F." })
            ] })
          ] })
        ] }),
        receiptOpen ? /* @__PURE__ */ jsx18(
          ReceiptSheet,
          {
            order: { ...order, receipt: detail?.receipt || null },
            onClose: () => setReceiptOpen(false),
            onAskConfirm: canConfirm ? () => {
              setReceiptOpen(false);
              setPendingId("confirm_payment");
              setNote("");
              setActionError("");
            } : null
          }
        ) : null
      ]
    }
  );
}

// src/lib/bannerOrder.js
var DAY5 = 24 * 60 * 60 * 1e3;
var BANNER_ORDER_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
var BANNER_ORDER_STATUS_LABELS = {
  pending_payment: "\u041E\u0447\u0456\u043A\u0443\u0454 \u043E\u043F\u043B\u0430\u0442\u0438",
  paid: "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E, \u043F\u043E\u043A\u0430\u0437 \u0437\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u043E",
  active: "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F",
  // The owner's two switches: a paid campaign he stopped, and one he took off
  // for good. Both keep the bought window — only the display changes.
  paused: "\u041F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E",
  disabled: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E",
  expired: "\u0422\u0435\u0440\u043C\u0456\u043D \u043C\u0438\u043D\u0443\u0432",
  rejected: "\u0412\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E",
  cancelled: "\u0421\u043A\u0430\u0441\u043E\u0432\u0430\u043D\u043E"
};
var BANNER_ORDER_STATUSES = Object.keys(BANNER_ORDER_STATUS_LABELS);

// src/lib/adOrderStatus.js
var DAY6 = 24 * 60 * 60 * 1e3;
var AD_SERVICE_LABELS = {
  tv_banner: "\u0422\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440"
};
var AD_PAYMENT_STATES = ["unpaid", "review", "paid", "rejected", "cancelled"];
var AD_PAYMENT_LABELS = {
  unpaid: "\u041D\u0435 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u043E",
  review: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u043D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0446\u0456",
  paid: "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E",
  rejected: "\u041E\u043F\u043B\u0430\u0442\u0443 \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E",
  cancelled: "\u0421\u043A\u0430\u0441\u043E\u0432\u0430\u043D\u043E"
};
var AD_PLACEMENT_STATES = [
  "none",
  "scheduled",
  "active",
  "paused",
  "disabled",
  "expired",
  "cancelled"
];
var AD_PLACEMENT_LABELS = {
  none: "\u0429\u0435 \u043D\u0435 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043E",
  scheduled: "\u0417\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u043E",
  active: "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F",
  paused: "\u041F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E",
  disabled: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E",
  expired: "\u0422\u0435\u0440\u043C\u0456\u043D \u043C\u0438\u043D\u0443\u0432",
  cancelled: "\u0421\u043A\u0430\u0441\u043E\u0432\u0430\u043D\u043E"
};
var AD_ORDER_SORTS = [
  { id: "newest", label: "\u0421\u043F\u0435\u0440\u0448\u0443 \u043D\u043E\u0432\u0456" },
  { id: "oldest", label: "\u0421\u043F\u0435\u0440\u0448\u0443 \u0434\u0430\u0432\u043D\u0456" },
  { id: "amount", label: "\u0417\u0430 \u0441\u0443\u043C\u043E\u044E" }
];

// src/features/admin/AdsOrdersPanel.jsx
import { Fragment as Fragment6, jsx as jsx19, jsxs as jsxs18 } from "react/jsx-runtime";
var CARD7 = "rounded-2xl border border-line bg-surface";
var CONTROL2 = "w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] font-semibold text-text outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15";
var LABEL2 = "block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted";
var EMPTY_FILTERS = {
  q: "",
  service: "all",
  payment: "all",
  placement: "all",
  from: "",
  to: "",
  sort: "newest"
};
var isDirty2 = (filters) => filters.q !== "" || filters.service !== "all" || filters.payment !== "all" || filters.placement !== "all" || filters.from !== "" || filters.to !== "" || filters.sort !== "newest";
function moveNotice(moved) {
  const order = moved?.order || {};
  const number = order.orderNumber || "";
  const until = order.endsAtLabel ? ` \u041F\u043E\u043A\u0430\u0437 \u0434\u043E ${order.endsAtLabel}.` : "";
  switch (moved?.action) {
    case "confirm_payment":
      return `\u041E\u043F\u043B\u0430\u0442\u0443 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ${number} \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E \u2014 \u0431\u0430\u043D\u0435\u0440 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F ${order.termLabel || ""}.${until}`;
    case "reject":
      return `\u041E\u043F\u043B\u0430\u0442\u0443 ${number} \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E \u2014 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0430\u043A\u0442\u0438\u0432\u043E\u0432\u0430\u043D\u043E, \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u0431\u0430\u0447\u0438\u0442\u044C \u043F\u0440\u0438\u0447\u0438\u043D\u0443.`;
    case "pause":
      return `\u041F\u043E\u043A\u0430\u0437 ${number} \u043F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E \u2014 \u0431\u0430\u043D\u0435\u0440\u0430 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435\u043C\u0430\u0454, \u043A\u0443\u043F\u043B\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u043D\u0435 \u0437\u043C\u0456\u043D\u0438\u0432\u0441\u044F.`;
    case "resume":
      return `\u041F\u043E\u043A\u0430\u0437 ${number} \u0432\u0456\u0434\u043D\u043E\u0432\u043B\u0435\u043D\u043E \u2014 \u0431\u0430\u043D\u0435\u0440 \u0437\u043D\u043E\u0432\u0443 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430\u0445 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C.${until}`;
    case "disable":
      return `\u0420\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F ${number} \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u0434\u043E \u043A\u0456\u043D\u0446\u044F \u0441\u0442\u0440\u043E\u043A\u0443 \u2014 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0430.`;
    default:
      return `\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ${number} \u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043E.`;
  }
}
function StatCell({ label, value, hint, tone = "plain", active = false, onSelect }) {
  const Tag = onSelect ? "button" : "div";
  return /* @__PURE__ */ jsxs18(
    Tag,
    {
      ...onSelect ? { type: "button", onClick: onSelect, "aria-pressed": active } : {},
      className: `min-w-0 bg-surface px-3 py-2.5 text-left transition-colors ${onSelect ? "hover:bg-bg/70" : ""} ${active ? "ring-1 ring-inset ring-primary/40" : ""}`,
      children: [
        /* @__PURE__ */ jsxs18("span", { className: "flex items-center gap-1", children: [
          /* @__PURE__ */ jsx19("span", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: label }),
          onSelect ? /* @__PURE__ */ jsx19(
            AdminIcon,
            {
              paths: ["M4 6h16", "M7 12h10", "M10 18h4"],
              className: `h-3 w-3 ${active ? "text-primary" : "text-text-muted/60"}`
            }
          ) : null
        ] }),
        /* @__PURE__ */ jsx19(
          "span",
          {
            className: `mt-0.5 block font-serif text-lg font-extrabold leading-tight tracking-tight ${tone === "wait" ? "text-primary" : tone === "money" ? "text-buy" : "text-text"}`,
            children: value
          }
        ),
        hint ? /* @__PURE__ */ jsx19("span", { className: "mt-0.5 block text-[10.5px] leading-snug text-text-muted", children: hint }) : null
      ]
    }
  );
}
function Amount({ order }) {
  return /* @__PURE__ */ jsxs18("span", { className: "block whitespace-nowrap", children: [
    order.hasDiscount ? /* @__PURE__ */ jsx19("s", { className: "block text-[10.5px] tabular-nums text-text-muted", children: order.basePriceLabel }) : null,
    /* @__PURE__ */ jsx19("span", { className: "font-serif text-[13px] font-extrabold tabular-nums text-text", children: order.totalPriceLabel }),
    order.hasDiscount ? /* @__PURE__ */ jsxs18("span", { className: "block text-[10px] font-semibold text-primary", children: [
      "\u2212",
      order.discountLabel
    ] }) : null
  ] });
}
function Customer({ order }) {
  return /* @__PURE__ */ jsxs18("span", { className: "block min-w-0", children: [
    /* @__PURE__ */ jsxs18("span", { className: "flex items-center gap-1.5", children: [
      /* @__PURE__ */ jsx19("span", { className: "truncate text-[12.5px] font-bold text-text", children: order.customerName || "\u0411\u0435\u0437 \u0456\u043C\u0435\u043D\u0456" }),
      order.isGuest ? /* @__PURE__ */ jsx19(StatusChip, { tone: "info", children: "\u0413\u0456\u0441\u0442\u044C" }) : /* @__PURE__ */ jsx19(StatusChip, { tone: "buy", children: "\u0410\u043A\u0430\u0443\u043D\u0442" })
    ] }),
    /* @__PURE__ */ jsx19("span", { className: "mt-0.5 block truncate text-[11px] text-text-muted", children: [order.phone, order.email].filter(Boolean).join(" \xB7 ") || "\u041A\u043E\u043D\u0442\u0430\u043A\u0442\u0438 \u043D\u0435 \u0432\u043A\u0430\u0437\u0430\u043D\u0456" })
  ] });
}
function Window({ order }) {
  if (!order.startsAtLabel && !order.endsAtLabel) {
    return /* @__PURE__ */ jsx19("span", { className: "text-[11px] text-text-muted", children: "\u0429\u0435 \u043D\u0435 \u0437\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u043E" });
  }
  return /* @__PURE__ */ jsxs18("span", { className: "block whitespace-nowrap text-[11px] leading-snug text-text-muted", children: [
    /* @__PURE__ */ jsx19("span", { className: "block tabular-nums text-text", children: order.endsAtLabel || "\u2014" }),
    order.startsAtLabel ? /* @__PURE__ */ jsxs18("span", { className: "block", children: [
      "\u0437 ",
      order.startsAtLabel
    ] }) : null,
    order.placementStatus === "active" && order.daysLeft ? /* @__PURE__ */ jsxs18("span", { className: "block font-semibold text-buy", children: [
      order.daysLeft,
      " ",
      plural(order.daysLeft, "\u0434\u0435\u043D\u044C", "\u0434\u043D\u0456", "\u0434\u043D\u0456\u0432")
    ] }) : null
  ] });
}
function AdsOrdersPanel({ initialStore = null }) {
  const [data, setData] = useState15(initialStore);
  const [filters, setFilters] = useState15(EMPTY_FILTERS);
  const [search, setSearch] = useState15("");
  const [page2, setPage] = useState15(1);
  const [loading, setLoading] = useState15(!initialStore);
  const [error, setError] = useState15("");
  const [notice, setNotice] = useState15("");
  const [openId, setOpenId] = useState15("");
  const [openRow, setOpenRow] = useState15(null);
  const firstLoad = useRef3(Boolean(initialStore));
  const orders = useMemo11(() => Array.isArray(data?.orders) ? data.orders : [], [data]);
  const counts = data?.counts || {};
  const facets = useMemo11(() => {
    const whole2 = (value, fallback) => {
      if (value === null || value === void 0 || value === "") return fallback;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    };
    const count = (test) => orders.filter(test).length;
    return {
      needsDecision: whole2(
        counts.needsDecision ?? counts.review,
        count((order) => order.paymentStatus === "review")
      ),
      unpaid: whole2(counts.payment?.unpaid, count((order) => order.paymentStatus === "unpaid")),
      active: whole2(
        counts.placement?.active,
        count((order) => order.placementStatus === "active")
      ),
      revenue: whole2(counts.revenue ?? data?.paidTotal, 0),
      total: whole2(counts.total, orders.length)
    };
  }, [counts, data, orders]);
  const reload = useCallback10(
    (nextFilters = filters, nextPage = page2, silent = false) => {
      if (!silent) setLoading(true);
      return fetchAdOrders({ ...nextFilters, page: nextPage }).then((answer) => {
        setData(answer);
        setError("");
        return answer;
      }).catch((err) => {
        setError(friendlyError5(err));
        return null;
      }).finally(() => setLoading(false));
    },
    [filters, page2]
  );
  useEffect14(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    reload(filters, page2);
  }, [filters, page2, reload]);
  useEffect14(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setFilters((prev) => prev.q === search ? prev : { ...prev, q: search });
    }, 260);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect14(() => {
    if (!notice) return void 0;
    const timer = setTimeout(() => setNotice(""), 9e3);
    return () => clearTimeout(timer);
  }, [notice]);
  const patchFilters = (patch2) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, ...patch2 }));
  };
  const reset = () => {
    setSearch("");
    setPage(1);
    setFilters(EMPTY_FILTERS);
  };
  const openOrder = (order) => {
    setOpenId(order.id);
    setOpenRow(order);
  };
  const onChanged = (answer, moved) => {
    if (answer && Array.isArray(answer.orders)) {
      setData((prev) => ({ ...prev || {}, ...answer }));
    }
    if (moved?.order) setOpenRow(moved.order);
    setNotice(moveNotice(moved));
  };
  const serviceOptions = useMemo11(() => {
    const fromServer = Array.isArray(counts.services) ? counts.services : [];
    if (fromServer.length) {
      return fromServer.map((entry) => ({
        key: entry.key,
        label: entry.label || AD_SERVICE_LABELS[entry.key] || "\u0420\u0435\u043A\u043B\u0430\u043C\u0430",
        count: entry.count
      }));
    }
    return Object.entries(AD_SERVICE_LABELS).map(([key, label]) => ({ key, label, count: 0 }));
  }, [counts]);
  const sorts = Array.isArray(data?.sorts) && data.sorts.length ? data.sorts : AD_ORDER_SORTS;
  const pages2 = Number(data?.pages) || 1;
  const shownPage = Number(data?.page) || page2;
  const filteredTotal = Number(data?.filtered ?? orders.length);
  return /* @__PURE__ */ jsxs18("div", { className: "space-y-3", children: [
    /* @__PURE__ */ jsxs18("section", { className: CARD7, children: [
      /* @__PURE__ */ jsxs18("div", { className: "flex flex-wrap items-start justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4", children: [
        /* @__PURE__ */ jsxs18("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx19("h2", { className: "font-serif text-base font-bold text-text", children: "\u0427\u0435\u0440\u0433\u0430 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C" }),
          /* @__PURE__ */ jsx19("p", { className: "mt-0.5 max-w-2xl text-[11.5px] leading-relaxed text-text-muted", children: "\u0413\u043E\u0441\u0442\u0456 \u0439 \u0437\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u043E\u0432\u0430\u043D\u0456 \u043F\u043E\u043A\u0443\u043F\u0446\u0456 \u0440\u0430\u0437\u043E\u043C. \u0411\u0435\u0437 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043D\u044F \u043E\u043F\u043B\u0430\u0442\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437'\u044F\u0432\u043B\u044F\u0454\u0442\u044C\u0441\u044F." })
        ] }),
        /* @__PURE__ */ jsxs18("div", { className: "flex flex-wrap gap-1.5", children: [
          /* @__PURE__ */ jsxs18(
            Link7,
            {
              to: adsPath("prices"),
              className: "inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary",
              children: [
                /* @__PURE__ */ jsx19(AdminIcon, { paths: ICONS.tariff, className: "h-3.5 w-3.5" }),
                "\u0426\u0456\u043D\u0438 \u0442\u0430 \u0442\u0430\u0440\u0438\u0444\u0438"
              ]
            }
          ),
          /* @__PURE__ */ jsxs18(
            Link7,
            {
              to: adsPath("top-banner"),
              className: "inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary",
              children: [
                /* @__PURE__ */ jsx19(AdminIcon, { paths: ICONS.topBanner, className: "h-3.5 w-3.5" }),
                "\u0422\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440"
              ]
            }
          ),
          /* @__PURE__ */ jsxs18(
            Link7,
            {
              to: adsPath("payments"),
              className: "inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary",
              children: [
                /* @__PURE__ */ jsx19(AdminIcon, { paths: ICONS.receipt, className: "h-3.5 w-3.5" }),
                "\u041E\u043F\u043B\u0430\u0442\u0438 \u0442\u0430 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457"
              ]
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsxs18("div", { className: "grid grid-cols-2 gap-px bg-line sm:grid-cols-4", children: [
        /* @__PURE__ */ jsx19(
          StatCell,
          {
            label: "\u0427\u0435\u043A\u0430\u044E\u0442\u044C \u0440\u0456\u0448\u0435\u043D\u043D\u044F",
            value: loading && !data ? "\u2026" : String(facets.needsDecision),
            hint: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457 \u043D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0446\u0456",
            tone: "wait",
            active: filters.payment === "review",
            onSelect: () => patchFilters({ payment: filters.payment === "review" ? "all" : "review" })
          }
        ),
        /* @__PURE__ */ jsx19(
          StatCell,
          {
            label: "\u041E\u0447\u0456\u043A\u0443\u044E\u0442\u044C \u043E\u043F\u043B\u0430\u0442\u0438",
            value: loading && !data ? "\u2026" : String(facets.unpaid),
            hint: "\u041E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E, \u0433\u0440\u043E\u0448\u0435\u0439 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454",
            active: filters.payment === "unpaid",
            onSelect: () => patchFilters({ payment: filters.payment === "unpaid" ? "all" : "unpaid" })
          }
        ),
        /* @__PURE__ */ jsx19(
          StatCell,
          {
            label: "\u041F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C\u0441\u044F",
            value: loading && !data ? "\u2026" : String(facets.active),
            hint: facets.active ? `${facets.active} ${plural(facets.active, "\u0431\u0430\u043D\u0435\u0440", "\u0431\u0430\u043D\u0435\u0440\u0438", "\u0431\u0430\u043D\u0435\u0440\u0456\u0432")} \u043D\u0430 \u0441\u0430\u0439\u0442\u0456` : "\u041D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430\u0445 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C \u0440\u0435\u043A\u043B\u0430\u043C\u0438 \u043D\u0435\u043C\u0430\u0454",
            active: filters.placement === "active",
            onSelect: () => patchFilters({ placement: filters.placement === "active" ? "all" : "active" })
          }
        ),
        /* @__PURE__ */ jsx19(
          StatCell,
          {
            label: "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E \u0432\u0441\u044C\u043E\u0433\u043E",
            value: loading && !data ? "\u2026" : money(facets.revenue),
            hint: `${facets.total} ${plural(facets.total, "\u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C")} \u0437\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441`,
            tone: "money"
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ jsxs18("section", { className: CARD7, children: [
      /* @__PURE__ */ jsxs18("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2", children: [
        /* @__PURE__ */ jsx19("p", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-text-muted", children: "\u041F\u043E\u0448\u0443\u043A \u0456 \u0444\u0456\u043B\u044C\u0442\u0440\u0438" }),
        /* @__PURE__ */ jsxs18("div", { className: "flex items-center gap-2", children: [
          /* @__PURE__ */ jsxs18("span", { className: "text-[11px] tabular-nums text-text-muted", children: [
            filteredTotal,
            " \u0456\u0437 ",
            facets.total
          ] }),
          isDirty2(filters) ? /* @__PURE__ */ jsxs18(
            "button",
            {
              type: "button",
              onClick: reset,
              className: "inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
              children: [
                /* @__PURE__ */ jsx19(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-3 w-3" }),
                "\u0421\u043A\u0438\u043D\u0443\u0442\u0438"
              ]
            }
          ) : null
        ] })
      ] }),
      /* @__PURE__ */ jsxs18("div", { className: "grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 lg:grid-cols-6", children: [
        /* @__PURE__ */ jsxs18("label", { className: "col-span-2 min-w-0", children: [
          /* @__PURE__ */ jsx19("span", { className: LABEL2, children: "\u041F\u043E\u0448\u0443\u043A" }),
          /* @__PURE__ */ jsxs18("span", { className: "mt-1 flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15", children: [
            /* @__PURE__ */ jsx19(
              AdminIcon,
              {
                paths: ["M21 21l-4.3-4.3", "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"],
                className: "h-3.5 w-3.5 shrink-0 text-text-muted"
              }
            ),
            /* @__PURE__ */ jsx19(
              "input",
              {
                value: search,
                onChange: (event) => setSearch(event.target.value),
                placeholder: "\u041D\u043E\u043C\u0435\u0440, \u0456\u043C\u2019\u044F, \u0442\u0435\u043B\u0435\u0444\u043E\u043D \u0430\u0431\u043E \u043F\u043E\u0448\u0442\u0430",
                "aria-label": "\u041F\u043E\u0448\u0443\u043A \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F",
                className: "w-full bg-transparent text-[12px] font-semibold text-text outline-none placeholder:font-normal placeholder:text-text-muted/70"
              }
            ),
            search ? /* @__PURE__ */ jsx19(
              "button",
              {
                type: "button",
                onClick: () => setSearch(""),
                "aria-label": "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u0438 \u043F\u043E\u0448\u0443\u043A",
                className: "shrink-0 text-text-muted transition-colors hover:text-primary",
                children: /* @__PURE__ */ jsx19(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-3.5 w-3.5" })
              }
            ) : null
          ] })
        ] }),
        /* @__PURE__ */ jsxs18("label", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx19("span", { className: LABEL2, children: "\u041F\u043E\u0441\u043B\u0443\u0433\u0430" }),
          /* @__PURE__ */ jsxs18(
            "select",
            {
              value: filters.service,
              onChange: (event) => patchFilters({ service: event.target.value }),
              className: `mt-1 ${CONTROL2}`,
              children: [
                /* @__PURE__ */ jsx19("option", { value: "all", children: "\u0423\u0441\u0456 \u043F\u043E\u0441\u043B\u0443\u0433\u0438" }),
                serviceOptions.map((entry) => /* @__PURE__ */ jsxs18("option", { value: entry.key, children: [
                  entry.label,
                  entry.count ? ` (${entry.count})` : ""
                ] }, entry.key))
              ]
            }
          )
        ] }),
        /* @__PURE__ */ jsxs18("label", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx19("span", { className: LABEL2, children: "\u041E\u043F\u043B\u0430\u0442\u0430" }),
          /* @__PURE__ */ jsxs18(
            "select",
            {
              value: filters.payment,
              onChange: (event) => patchFilters({ payment: event.target.value }),
              className: `mt-1 ${CONTROL2}`,
              children: [
                /* @__PURE__ */ jsx19("option", { value: "all", children: "\u0411\u0443\u0434\u044C-\u044F\u043A\u0430" }),
                AD_PAYMENT_STATES.map((state) => /* @__PURE__ */ jsx19("option", { value: state, children: AD_PAYMENT_LABELS[state] }, state))
              ]
            }
          )
        ] }),
        /* @__PURE__ */ jsxs18("label", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx19("span", { className: LABEL2, children: "\u0420\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F" }),
          /* @__PURE__ */ jsxs18(
            "select",
            {
              value: filters.placement,
              onChange: (event) => patchFilters({ placement: event.target.value }),
              className: `mt-1 ${CONTROL2}`,
              children: [
                /* @__PURE__ */ jsx19("option", { value: "all", children: "\u0411\u0443\u0434\u044C-\u044F\u043A\u0435" }),
                AD_PLACEMENT_STATES.map((state) => /* @__PURE__ */ jsx19("option", { value: state, children: AD_PLACEMENT_LABELS[state] }, state))
              ]
            }
          )
        ] }),
        /* @__PURE__ */ jsxs18("label", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx19("span", { className: LABEL2, children: "\u0421\u043E\u0440\u0442\u0443\u0432\u0430\u043D\u043D\u044F" }),
          /* @__PURE__ */ jsx19(
            "select",
            {
              value: filters.sort,
              onChange: (event) => patchFilters({ sort: event.target.value }),
              className: `mt-1 ${CONTROL2}`,
              children: sorts.map((sort) => /* @__PURE__ */ jsx19("option", { value: sort.id, children: sort.label }, sort.id))
            }
          )
        ] }),
        /* @__PURE__ */ jsxs18("label", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx19("span", { className: LABEL2, children: "\u041E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E \u0432\u0456\u0434" }),
          /* @__PURE__ */ jsx19(
            "input",
            {
              type: "date",
              value: filters.from,
              onChange: (event) => patchFilters({ from: event.target.value }),
              className: `mt-1 ${CONTROL2}`
            }
          )
        ] }),
        /* @__PURE__ */ jsxs18("label", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx19("span", { className: LABEL2, children: "\u041E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E \u0434\u043E" }),
          /* @__PURE__ */ jsx19(
            "input",
            {
              type: "date",
              value: filters.to,
              onChange: (event) => patchFilters({ to: event.target.value }),
              className: `mt-1 ${CONTROL2}`
            }
          )
        ] })
      ] })
    ] }),
    error ? /* @__PURE__ */ jsxs18("p", { className: "rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-[12.5px] text-danger", children: [
      error,
      " ",
      /* @__PURE__ */ jsx19(
        "button",
        {
          type: "button",
          onClick: () => reload(filters, page2),
          className: "font-bold underline decoration-danger/40 underline-offset-2",
          children: "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437"
        }
      )
    ] }) : null,
    notice ? /* @__PURE__ */ jsx19(
      "p",
      {
        role: "status",
        className: "rounded-xl border border-buy/25 bg-buy/5 px-3 py-2.5 text-[12.5px] font-medium text-buy",
        children: notice
      }
    ) : null,
    loading && !data ? /* @__PURE__ */ jsx19("div", { className: "space-y-2", children: [0, 1, 2].map((index) => /* @__PURE__ */ jsx19("div", { className: "h-14 animate-pulse rounded-2xl border border-line bg-surface" }, index)) }) : !orders.length ? /* @__PURE__ */ jsxs18("section", { className: `${CARD7} px-4 py-10 text-center`, children: [
      /* @__PURE__ */ jsx19("span", { className: "mx-auto grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary", children: /* @__PURE__ */ jsx19(AdminIcon, { paths: ICONS.topBanner, className: "h-5 w-5" }) }),
      /* @__PURE__ */ jsx19("p", { className: "mt-3 font-serif text-base font-bold text-text", children: isDirty2(filters) ? "\u0417\u0430 \u0446\u0438\u043C \u0444\u0456\u043B\u044C\u0442\u0440\u043E\u043C \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u043D\u0435\u043C\u0430\u0454" : "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u043F\u043E\u043A\u0438 \u043D\u0435\u043C\u0430\u0454" }),
      /* @__PURE__ */ jsx19("p", { className: "mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-text-muted", children: isDirty2(filters) ? "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u043D\u0456\u043A\u0443\u0434\u0438 \u043D\u0435 \u0437\u043D\u0438\u043A\u043B\u043E \u2014 \u0437\u043C\u0456\u043D\u0456\u0442\u044C \u0432\u0456\u0434\u0431\u0456\u0440 \u0430\u0431\u043E \u0441\u043A\u0438\u043D\u044C\u0442\u0435 \u0444\u0456\u043B\u044C\u0442\u0440\u0438." : "\u0429\u043E\u0439\u043D\u043E \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043E\u0444\u043E\u0440\u043C\u0438\u0442\u044C \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0443 \u0441\u043C\u0443\u0433\u0443 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F, \u0439\u043E\u0433\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u0442\u0443\u0442: \u0433\u043E\u0441\u0442\u0456 \u0439 \u0437\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u043E\u0432\u0430\u043D\u0456 \u043F\u043E\u043A\u0443\u043F\u0446\u0456 \u0440\u0430\u0437\u043E\u043C." }),
      /* @__PURE__ */ jsxs18(
        "button",
        {
          type: "button",
          onClick: isDirty2(filters) ? reset : () => reload(),
          className: "mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
          children: [
            /* @__PURE__ */ jsx19(AdminIcon, { paths: ["M21 21l-4.3-4.3", "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"], className: "h-3.5 w-3.5" }),
            isDirty2(filters) ? "\u0421\u043A\u0438\u043D\u0443\u0442\u0438 \u0444\u0456\u043B\u044C\u0442\u0440\u0438" : "\u041E\u043D\u043E\u0432\u0438\u0442\u0438 \u0447\u0435\u0440\u0433\u0443"
          ]
        }
      )
    ] }) : /* @__PURE__ */ jsxs18(Fragment6, { children: [
      /* @__PURE__ */ jsx19("div", { className: "hidden lg:block", children: /* @__PURE__ */ jsxs18(ScrollTable, { label: "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0440\u0435\u043A\u043B\u0430\u043C\u0438", minWidth: "xl", children: [
        /* @__PURE__ */ jsx19("thead", { children: /* @__PURE__ */ jsxs18("tr", { children: [
          /* @__PURE__ */ jsx19(Th, { children: "\u2116 / \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E" }),
          /* @__PURE__ */ jsx19(Th, { children: "\u0417\u0430\u043C\u043E\u0432\u043D\u0438\u043A" }),
          /* @__PURE__ */ jsx19(Th, { children: "\u041F\u043E\u0441\u043B\u0443\u0433\u0430 \xB7 \u0441\u0442\u0440\u043E\u043A" }),
          /* @__PURE__ */ jsx19(Th, { align: "right", children: "\u0421\u0443\u043C\u0430" }),
          /* @__PURE__ */ jsx19(Th, { children: "\u041E\u043F\u043B\u0430\u0442\u0430" }),
          /* @__PURE__ */ jsx19(Th, { children: "\u0420\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F" }),
          /* @__PURE__ */ jsx19(Th, { children: "\u041F\u043E\u043A\u0430\u0437" }),
          /* @__PURE__ */ jsx19(Th, { align: "right", children: " " })
        ] }) }),
        /* @__PURE__ */ jsx19("tbody", { children: orders.map((order) => /* @__PURE__ */ jsxs18(
          "tr",
          {
            className: "transition-colors hover:bg-bg/60",
            children: [
              /* @__PURE__ */ jsxs18(Td, { className: "whitespace-nowrap", children: [
                /* @__PURE__ */ jsx19("span", { className: "block font-mono text-[11.5px] font-bold tracking-[0.03em] text-text", children: order.orderNumber }),
                /* @__PURE__ */ jsx19("span", { className: "block text-[10.5px] text-text-muted", children: order.createdAtLabel || "\u2014" })
              ] }),
              /* @__PURE__ */ jsx19(Td, { className: "max-w-[220px]", children: /* @__PURE__ */ jsx19(Customer, { order }) }),
              /* @__PURE__ */ jsxs18(Td, { className: "whitespace-nowrap", children: [
                /* @__PURE__ */ jsx19("span", { className: "block text-[11.5px] font-semibold text-text", children: order.serviceLabel }),
                /* @__PURE__ */ jsx19("span", { className: "block text-[10.5px] text-text-muted", children: order.termLabel })
              ] }),
              /* @__PURE__ */ jsxs18(Td, { align: "right", children: [
                /* @__PURE__ */ jsx19(Amount, { order }),
                order.promotionTitle ? /* @__PURE__ */ jsx19("span", { className: "block max-w-[120px] truncate text-[10px] text-primary", children: order.promotionTitle }) : null
              ] }),
              /* @__PURE__ */ jsxs18(Td, { children: [
                /* @__PURE__ */ jsx19(StatusChip, { tone: order.paymentTone, dot: true, children: order.paymentLabel }),
                order.hasReceipt ? /* @__PURE__ */ jsxs18("span", { className: "mt-1 flex items-center gap-1 text-[10px] text-text-muted", children: [
                  /* @__PURE__ */ jsx19(
                    AdminIcon,
                    {
                      paths: ["M5 3h14a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-3-2V4a1 1 0 0 1 1-1z"],
                      className: "h-3 w-3"
                    }
                  ),
                  "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F"
                ] }) : null
              ] }),
              /* @__PURE__ */ jsx19(Td, { children: /* @__PURE__ */ jsx19(StatusChip, { tone: order.placementTone, children: order.placementLabel }) }),
              /* @__PURE__ */ jsx19(Td, { children: /* @__PURE__ */ jsx19(Window, { order }) }),
              /* @__PURE__ */ jsx19(Td, { align: "right", children: /* @__PURE__ */ jsxs18(
                "button",
                {
                  type: "button",
                  onClick: () => openOrder(order),
                  className: "inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
                  children: [
                    "\u0414\u0435\u0442\u0430\u043B\u0456",
                    /* @__PURE__ */ jsx19(AdminIcon, { paths: ["M9 18l6-6-6-6"], className: "h-3 w-3" })
                  ]
                }
              ) })
            ]
          },
          order.id
        )) })
      ] }) }),
      /* @__PURE__ */ jsx19("ul", { className: "space-y-2 lg:hidden", children: orders.map((order) => /* @__PURE__ */ jsx19("li", { className: `${CARD7} overflow-hidden`, children: /* @__PURE__ */ jsxs18(
        "button",
        {
          type: "button",
          onClick: () => openOrder(order),
          className: "block w-full px-3 py-2.5 text-left transition-colors hover:bg-bg/50",
          children: [
            /* @__PURE__ */ jsxs18("span", { className: "flex items-baseline justify-between gap-2", children: [
              /* @__PURE__ */ jsx19("span", { className: "font-mono text-[11.5px] font-bold tracking-[0.03em] text-text", children: order.orderNumber }),
              /* @__PURE__ */ jsx19("span", { className: "shrink-0 text-[10.5px] text-text-muted", children: order.createdAtLabel || "\u2014" })
            ] }),
            /* @__PURE__ */ jsx19("span", { className: "mt-1 block", children: /* @__PURE__ */ jsx19(Customer, { order }) }),
            /* @__PURE__ */ jsxs18("span", { className: "mt-1.5 flex flex-wrap items-center gap-1", children: [
              /* @__PURE__ */ jsx19(StatusChip, { tone: order.paymentTone, dot: true, children: order.paymentLabel }),
              /* @__PURE__ */ jsx19(StatusChip, { tone: order.placementTone, children: order.placementLabel })
            ] }),
            /* @__PURE__ */ jsxs18("span", { className: "mt-1.5 flex items-end justify-between gap-2", children: [
              /* @__PURE__ */ jsxs18("span", { className: "min-w-0", children: [
                /* @__PURE__ */ jsxs18("span", { className: "block truncate text-[11px] font-semibold text-text", children: [
                  order.serviceLabel,
                  " \xB7 ",
                  order.termLabel
                ] }),
                /* @__PURE__ */ jsx19(Window, { order })
              ] }),
              /* @__PURE__ */ jsx19(Amount, { order })
            ] })
          ]
        }
      ) }, order.id)) }),
      pages2 > 1 ? /* @__PURE__ */ jsxs18("div", { className: "flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2", children: [
        /* @__PURE__ */ jsxs18("span", { className: "text-[11.5px] tabular-nums text-text-muted", children: [
          "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430 ",
          shownPage,
          " \u0437 ",
          pages2,
          " \xB7 ",
          filteredTotal,
          " ",
          plural(filteredTotal, "\u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", "\u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C")
        ] }),
        /* @__PURE__ */ jsxs18("div", { className: "flex gap-1.5", children: [
          /* @__PURE__ */ jsxs18(
            "button",
            {
              type: "button",
              onClick: () => setPage(Math.max(1, shownPage - 1)),
              disabled: shownPage <= 1 || loading,
              className: "inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-40",
              children: [
                /* @__PURE__ */ jsx19(AdminIcon, { paths: ["M15 18l-6-6 6-6"], className: "h-3.5 w-3.5" }),
                "\u041D\u0430\u0437\u0430\u0434"
              ]
            }
          ),
          /* @__PURE__ */ jsxs18(
            "button",
            {
              type: "button",
              onClick: () => setPage(Math.min(pages2, shownPage + 1)),
              disabled: shownPage >= pages2 || loading,
              className: "inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-40",
              children: [
                "\u0414\u0430\u043B\u0456",
                /* @__PURE__ */ jsx19(AdminIcon, { paths: ["M9 18l6-6-6-6"], className: "h-3.5 w-3.5" })
              ]
            }
          )
        ] })
      ] }) : null
    ] }),
    /* @__PURE__ */ jsx19("p", { className: "rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-text-muted", children: "\u0421\u0443\u043C\u0438 \u043D\u0435 \u0440\u0435\u0434\u0430\u0433\u0443\u044E\u0442\u044C\u0441\u044F: \u0432\u043E\u043D\u0438 \u043F\u043E\u0440\u0430\u0445\u043E\u0432\u0430\u043D\u0456 \u0437\u0430 \u043F\u0440\u0430\u0439\u0441\u043E\u043C \xAB\u0426\u0456\u043D\u0438 \u0442\u0430 \u0442\u0430\u0440\u0438\u0444\u0438\xBB \u0439 \u0447\u0438\u043D\u043D\u043E\u044E \u0430\u043A\u0446\u0456\u0454\u044E \u043D\u0430 \u043C\u043E\u043C\u0435\u043D\u0442 \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043D\u044F \u0442\u0430 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456 \u0432 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u0456. VIP, \u0422\u041E\u041F, \u043F\u0456\u0434\u043D\u044F\u0442\u0442\u044F, \u0432\u0438\u0434\u0456\u043B\u0435\u043D\u043D\u044F \u0442\u0430 \u0431\u0430\u043D\u0435\u0440\u0438 \u0441\u0430\u0439\u0442\u0443 \u0446\u0438\u043C \u0435\u043A\u0440\u0430\u043D\u043E\u043C \u043D\u0435 \u0437\u043C\u0456\u043D\u044E\u044E\u0442\u044C\u0441\u044F, \u0430 \u043A\u043E\u0436\u043D\u0430 \u0434\u0456\u044F \u043B\u0438\u0448\u0430\u0454\u0442\u044C\u0441\u044F \u0432 \u0436\u0443\u0440\u043D\u0430\u043B\u0456 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F." }),
    openId ? /* @__PURE__ */ jsx19(
      AdOrderDetailDialog,
      {
        orderId: openId,
        row: openRow,
        filters,
        onClose: () => {
          setOpenId("");
          setOpenRow(null);
        },
        onChanged
      }
    ) : null
  ] });
}

// src/features/admin/AdsPaymentsPanel.jsx
import { useCallback as useCallback12, useEffect as useEffect16, useMemo as useMemo12, useRef as useRef4, useState as useState17 } from "react";
import { Link as Link8 } from "react-router-dom";

// src/features/admin/AdPaymentDetailDialog.jsx
import { useCallback as useCallback11, useEffect as useEffect15, useState as useState16 } from "react";

// src/lib/myAds.js
var DAY7 = 24 * 60 * 60 * 1e3;
var PRICING_CODE = { product_banner: "tv_banner" };
var SERVICE_TITLES = {
  vip: "VIP-\u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u044F",
  top: "\u0422\u041E\u041F-\u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u044F",
  bump: "\u041F\u0456\u0434\u043D\u044F\u0442\u0442\u044F \u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u044F",
  highlight: "\u0412\u0438\u0434\u0456\u043B\u0435\u043D\u043D\u044F \u043E\u0431\u2019\u044F\u0432\u043B\u0435\u043D\u043D\u044F",
  site_banner: "\u0411\u0430\u043D\u0435\u0440\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456",
  product_banner: "\u0422\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440"
};
var SERVICE_SHORT = {
  vip: "VIP",
  top: "\u0422\u041E\u041F",
  bump: "\u041F\u0456\u0434\u043D\u044F\u0442\u0442\u044F",
  highlight: "\u0412\u0438\u0434\u0456\u043B\u0435\u043D\u043D\u044F",
  site_banner: "\u0411\u0430\u043D\u0435\u0440\u0438",
  product_banner: "\u0422\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440"
};
var MY_AD_SERVICE_KEYS = [
  "vip",
  "top",
  "bump",
  "highlight",
  "site_banner",
  "product_banner"
];
function serviceTitle(type) {
  const code = PRICING_CODE[type] || type;
  const row = PRICING_SERVICES.find((service) => service.code === code);
  return SERVICE_TITLES[type] || row?.label || "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0430 \u043F\u043E\u0441\u043B\u0443\u0433\u0430";
}
var MY_AD_SERVICES = MY_AD_SERVICE_KEYS.map((key) => ({
  key,
  label: serviceTitle(key),
  short: SERVICE_SHORT[key] || serviceTitle(key)
}));

// src/lib/payments.js
var PAYMENT_STATUSES = {
  pending: {
    label: "\u0427\u0435\u043A\u0430\u0454 \u043F\u0435\u0440\u0435\u043A\u0430\u0437\u0443",
    tone: "new",
    hint: "\u041F\u0435\u0440\u0435\u043A\u0430\u0436\u0456\u0442\u044C \u0441\u0443\u043C\u0443 \u043D\u0430 \u043A\u0430\u0440\u0442\u043A\u0443 \u0439 \u043D\u0430\u0442\u0438\u0441\u043D\u0456\u0442\u044C \xAB\u042F \u043F\u0435\u0440\u0435\u043A\u0430\u0437\u0430\u0432(\u043B\u0430)\xBB."
  },
  claimed: {
    label: "\u041D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0446\u0456",
    tone: "progress",
    hint: "\u041C\u0438 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u044F\u0454\u043C\u043E \u043D\u0430\u0434\u0445\u043E\u0434\u0436\u0435\u043D\u043D\u044F \u2014 \u0437\u0430\u0437\u0432\u0438\u0447\u0430\u0439 \u0446\u0435 \u043A\u0456\u043B\u044C\u043A\u0430 \u0433\u043E\u0434\u0438\u043D \u0443 \u0440\u043E\u0431\u043E\u0447\u0438\u0439 \u0447\u0430\u0441."
  },
  confirmed: {
    label: "\u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E",
    tone: "done",
    hint: "\u041E\u043F\u043B\u0430\u0442\u0443 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E \u2014 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0432 \u0440\u043E\u0431\u043E\u0442\u0456."
  },
  rejected: {
    label: "\u0412\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E",
    tone: "danger",
    hint: "\u041F\u0435\u0440\u0435\u043A\u0430\u0437 \u043D\u0435 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E. \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0441\u0443\u043C\u0443 \u0439 \u043A\u043E\u0434 \u0443 \u043A\u043E\u043C\u0435\u043D\u0442\u0430\u0440\u0456."
  },
  cancelled: {
    label: "\u0421\u043A\u0430\u0441\u043E\u0432\u0430\u043D\u043E",
    tone: "muted",
    hint: "\u041E\u043F\u043B\u0430\u0442\u0443 \u0441\u043A\u0430\u0441\u043E\u0432\u0430\u043D\u043E \u2014 \u0433\u0440\u043E\u0448\u0456 \u043D\u0435 \u0441\u043F\u0438\u0441\u0443\u0432\u0430\u043B\u0438\u0441\u044C."
  }
};
var paymentStatus = (status) => PAYMENT_STATUSES[String(status || "pending")] || PAYMENT_STATUSES.pending;

// src/lib/adsPayments.js
var ADS_PAYMENTS_TIMEZONE = "Europe/Kyiv";
var str3 = (value, fallback = "") => value == null ? fallback : String(value).trim() || fallback;
var SERVICE_BY_KEY = Object.fromEntries(MY_AD_SERVICES.map((service) => [service.key, service]));
var AD_PAYMENT_SERVICES = MY_AD_SERVICES.map((service) => ({
  key: service.key,
  label: service.label,
  short: service.short
}));
var adPaymentServiceLabel = (key) => SERVICE_BY_KEY[str3(key)]?.label || "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0430 \u043F\u043E\u0441\u043B\u0443\u0433\u0430";
var AD_PAYMENT_STATUSES = ["pending", "claimed", "confirmed", "rejected", "cancelled"];
var AD_PAYMENT_STATUS_LABELS = Object.fromEntries(
  AD_PAYMENT_STATUSES.map((status) => [status, PAYMENT_STATUSES[status]?.label || status])
);
var adPaymentStatusLabel = (status) => paymentStatus(status).label;
var adPaymentStatusTone = (status) => paymentStatus(status).tone;
var adPaymentIsOpen = (payment) => ["pending", "claimed"].includes(str3(payment?.status));
var AD_PAYMENT_STATUS_FILTERS = ["pending", "claimed", "confirmed", "rejected", "cancelled"];
var KYIV_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: ADS_PAYMENTS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

// src/features/admin/AdPaymentHistoryList.jsx
import { jsx as jsx20, jsxs as jsxs19 } from "react/jsx-runtime";
var isPaymentStatus = (value) => AD_PAYMENT_STATUSES.includes(String(value || ""));
function AdPaymentHistoryList({
  events = [],
  empty = "\u0417\u0430\u043F\u0438\u0441\u0456\u0432 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0436\u0443\u0440\u043D\u0430\u043B \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0437 \u043F\u0435\u0440\u0448\u043E\u0457 \u0434\u0456\u0457.",
  heightClass = "max-h-64"
}) {
  const list2 = Array.isArray(events) ? events : [];
  if (!list2.length) {
    return /* @__PURE__ */ jsx20("p", { className: "px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted", children: empty });
  }
  return /* @__PURE__ */ jsx20("ol", { className: `${heightClass} space-y-0 overflow-y-auto px-2.5 py-1.5`, children: list2.map((event, index) => /* @__PURE__ */ jsxs19(
    "li",
    {
      className: "relative border-l border-line pb-2 pl-3 last:border-l-transparent last:pb-0",
      children: [
        /* @__PURE__ */ jsx20(
          "span",
          {
            "aria-hidden": "true",
            className: "absolute -left-[3.5px] top-1 h-1.5 w-1.5 rounded-full bg-primary/70"
          }
        ),
        /* @__PURE__ */ jsxs19("p", { className: "flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11.5px] leading-snug text-text", children: [
          /* @__PURE__ */ jsx20("span", { className: "font-bold", children: event.label }),
          isPaymentStatus(event.status) ? /* @__PURE__ */ jsx20(StatusChip, { tone: adPaymentStatusTone(event.status), children: adPaymentStatusLabel(event.status) }) : null,
          /* @__PURE__ */ jsxs19("span", { className: "text-[10px] text-text-muted", children: [
            "(",
            event.actorLabel,
            ")"
          ] })
        ] }),
        /* @__PURE__ */ jsx20("p", { className: "mt-0.5 text-[10.5px] tabular-nums leading-snug text-text-muted", children: event.atLabel || "\u2014" }),
        event.note ? /* @__PURE__ */ jsxs19("p", { className: "mt-0.5 break-words text-[10.5px] italic leading-snug text-text-muted", children: [
          "\xAB",
          event.note,
          "\xBB"
        ] }) : null
      ]
    },
    event.id || `${event.at}-${index}`
  )) });
}

// src/services/adsPaymentsApi.js
var query = (params = {}) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const text = value == null ? "" : String(value).trim();
    if (text && text !== "all") search.set(key, text);
  }
  const tail = search.toString();
  return tail ? `?${tail}` : "";
};
var listAdsPayments = (filters = {}) => apiRequest(`/admin/ads-payments${query(filters)}`, { headers: authHeader() });
var getAdPayment = (id) => apiRequest(`/admin/ads-payments/${encodeURIComponent(id)}`, { headers: authHeader() });
var confirmAdPayment = (id, note = "", filters = {}) => apiRequest(`/admin/ads-payments/${encodeURIComponent(id)}/confirm`, {
  method: "POST",
  headers: { "Content-Type": "application/json", ...authHeader() },
  body: JSON.stringify({ note, filters })
});
var rejectAdPayment = (id, reason, filters = {}) => apiRequest(`/admin/ads-payments/${encodeURIComponent(id)}/reject`, {
  method: "POST",
  headers: { "Content-Type": "application/json", ...authHeader() },
  body: JSON.stringify({ reason, filters })
});
async function fetchAdPaymentReceipt(id) {
  const token2 = getToken();
  const response = await fetch(
    `/api/admin/ads-payments/${encodeURIComponent(id)}/receipt`,
    { headers: token2 ? { Authorization: `Bearer ${token2}` } : {} }
  );
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E");
  }
  const blob = await response.blob();
  return { url: URL.createObjectURL(blob), type: blob.type };
}

// src/features/admin/AdPaymentDetailDialog.jsx
import { Fragment as Fragment7, jsx as jsx21, jsxs as jsxs20 } from "react/jsx-runtime";
var CARD8 = "rounded-xl border border-line bg-surface";
var LABEL3 = "block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted";
var BUTTON = {
  confirm: "bg-primary text-white hover:brightness-110",
  reject: "border border-danger/30 bg-surface text-danger hover:bg-danger/10",
  neutral: "border border-line bg-surface text-text transition-colors hover:border-primary/40 hover:text-primary"
};
var ICON_CONFIRM = ["M20 6 9 17l-5-5"];
var ICON_REJECT = ["M18 6 6 18", "M6 6l12 12"];
var ICON_RECEIPT = [
  "M5 3h14a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-3-2V4a1 1 0 0 1 1-1z",
  "M9 8h6",
  "M9 12h6"
];
var ICON_EYE = [
  "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z",
  "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"
];
function Fact2({ label, children }) {
  return /* @__PURE__ */ jsxs20("div", { className: "flex items-baseline justify-between gap-3 border-b border-line/70 px-2.5 py-1.5 last:border-b-0", children: [
    /* @__PURE__ */ jsx21("dt", { className: "shrink-0 text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: label }),
    /* @__PURE__ */ jsx21("dd", { className: "min-w-0 break-words text-right text-[12px] font-semibold leading-snug text-text", children })
  ] });
}
function useModalChrome(onClose, active = true) {
  useEffect15(() => {
    if (!active) return void 0;
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, active]);
}
function AdPaymentReceiptDialog({ payment = null, paymentId = "", onClose, onConfirm }) {
  const [url, setUrl] = useState16("");
  const [mime, setMime] = useState16("");
  const [error, setError] = useState16("");
  const id = paymentId || payment?.id || "";
  const receipt = payment?.receipt || null;
  const name = receipt?.name || "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F";
  const number = payment?.orderNumber || "";
  useModalChrome(onClose);
  useEffect15(() => {
    if (!id) return void 0;
    let alive = true;
    let created = "";
    setUrl("");
    setMime("");
    setError("");
    fetchAdPaymentReceipt(id).then((answer) => {
      if (!alive) return;
      created = answer.url;
      setUrl(answer.url);
      setMime(String(answer.type || receipt?.mimeType || ""));
    }).catch((err) => {
      if (alive) setError(friendlyError5(err));
    });
    return () => {
      alive = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [id]);
  const isPdf = /pdf/i.test(mime) || receipt?.kind === "pdf";
  return /* @__PURE__ */ jsxs20(
    "div",
    {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": `\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0434\u043E \u043E\u043F\u043B\u0430\u0442\u0438 ${number || "\u0440\u0435\u043A\u043B\u0430\u043C\u0438"}`,
      className: "fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-dark/75 p-3 backdrop-blur-sm sm:items-center sm:p-6",
      children: [
        /* @__PURE__ */ jsx21(
          "button",
          {
            type: "button",
            "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457",
            onClick: onClose,
            className: "absolute inset-0 cursor-default"
          }
        ),
        /* @__PURE__ */ jsxs20("div", { className: "relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift", children: [
          /* @__PURE__ */ jsxs20("div", { className: "flex items-start gap-2 border-b border-line px-3 py-2.5 sm:px-4", children: [
            /* @__PURE__ */ jsxs20("div", { className: "min-w-0 flex-1", children: [
              /* @__PURE__ */ jsx21("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.14em] text-text-muted", children: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u044F" }),
              /* @__PURE__ */ jsxs20("p", { className: "truncate text-[13px] font-bold text-text", children: [
                number ? `\u041E\u043F\u043B\u0430\u0442\u0430 ${number}` : "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F",
                " \xB7 ",
                payment?.customerName || "\u0431\u0435\u0437 \u0456\u043C\u0435\u043D\u0456"
              ] })
            ] }),
            /* @__PURE__ */ jsx21(
              "button",
              {
                type: "button",
                onClick: onClose,
                "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438",
                className: "grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                children: /* @__PURE__ */ jsx21(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-4 w-4" })
              }
            )
          ] }),
          /* @__PURE__ */ jsx21("div", { className: "bg-bg/60 p-2 sm:p-3", children: error ? /* @__PURE__ */ jsxs20("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger", children: [
            "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u0444\u0430\u0439\u043B: ",
            error
          ] }) : !url ? /* @__PURE__ */ jsx21("div", { className: "grid h-48 place-items-center", children: /* @__PURE__ */ jsxs20("span", { className: "flex items-center gap-2 text-[12px] text-text-muted", children: [
            /* @__PURE__ */ jsx21("span", { className: "h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" }),
            "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u0454\u043C\u043E \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E\u2026"
          ] }) }) : isPdf ? /* @__PURE__ */ jsx21(
            "iframe",
            {
              src: url,
              title: `\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0434\u043E \u043E\u043F\u043B\u0430\u0442\u0438 ${number}`,
              className: "h-[62vh] w-full rounded-lg border border-line bg-surface"
            }
          ) : /* @__PURE__ */ jsx21(
            "img",
            {
              src: url,
              alt: `\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0434\u043E \u043E\u043F\u043B\u0430\u0442\u0438 ${number}`,
              className: "mx-auto block max-h-[62vh] w-auto max-w-full rounded-lg border border-line bg-surface object-contain"
            }
          ) }),
          /* @__PURE__ */ jsxs20("div", { className: "flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5 sm:px-4", children: [
            /* @__PURE__ */ jsxs20("span", { className: "min-w-0 flex-1", children: [
              /* @__PURE__ */ jsx21("span", { className: "block truncate text-[11px] font-semibold text-text", children: name }),
              /* @__PURE__ */ jsx21("span", { className: "block text-[10px] text-text-muted", children: receipt?.uploadedAtLabel || "\u0424\u0430\u0439\u043B \u043F\u043E\u043A\u0443\u043F\u0446\u044F" })
            ] }),
            onConfirm ? /* @__PURE__ */ jsxs20(
              "button",
              {
                type: "button",
                onClick: onConfirm,
                className: `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all active:scale-[.98] ${BUTTON.confirm}`,
                children: [
                  /* @__PURE__ */ jsx21(AdminIcon, { paths: ICON_CONFIRM, className: "h-3.5 w-3.5" }),
                  "\u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0438 \u043E\u043F\u043B\u0430\u0442\u0443"
                ]
              }
            ) : null,
            url ? /* @__PURE__ */ jsxs20(
              "a",
              {
                href: url,
                download: name,
                className: `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${BUTTON.neutral}`,
                children: [
                  /* @__PURE__ */ jsx21(AdminIcon, { paths: ["M12 3v12", "M7 11l5 5 5-5", "M5 21h14"], className: "h-3.5 w-3.5" }),
                  "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438"
                ]
              }
            ) : null,
            /* @__PURE__ */ jsx21(
              "button",
              {
                type: "button",
                onClick: onClose,
                className: `rounded-lg px-3 py-1.5 text-[11px] font-bold ${BUTTON.neutral}`,
                children: "\u0413\u043E\u0442\u043E\u0432\u043E"
              }
            )
          ] })
        ] })
      ]
    }
  );
}
function statusSentence(payment) {
  switch (payment?.status) {
    case "claimed":
      return "\u041F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u0441\u043A\u0430\u0437\u0430\u0432, \u0449\u043E \u043F\u0435\u0440\u0435\u043A\u0430\u0437\u0430\u0432. \u0417\u0432\u0456\u0440\u0442\u0435 \u0441\u0443\u043C\u0443 \u0437 \u0432\u0438\u043F\u0438\u0441\u043A\u043E\u044E \u0431\u0430\u043D\u043A\u0443 \u0439 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u044C\u0442\u0435 \u2014 \u043B\u0438\u0448\u0435 \u0442\u043E\u0434\u0456 \u043F\u043E\u0441\u043B\u0443\u0433\u0430 \u0432\u0432\u0456\u043C\u043A\u043D\u0435\u0442\u044C\u0441\u044F.";
    case "pending":
      return "\u0413\u0440\u043E\u0448\u0435\u0439 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454: \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E, \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043E\u0431\u0440\u0430\u0432 \u043F\u0435\u0440\u0435\u043A\u0430\u0437. \u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F, \u0434\u043E\u043A\u0438 \u0432\u0438 \u043D\u0435 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435 \u043E\u043F\u043B\u0430\u0442\u0443.";
    case "confirmed":
      return payment?.endsAtLabel ? `\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E, \u043F\u043E\u0441\u043B\u0443\u0433\u0443 \u0430\u043A\u0442\u0438\u0432\u043E\u0432\u0430\u043D\u043E. \u041E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u2014 \u0434\u043E ${payment.endsAtLabel}.` : "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E, \u043F\u043E\u0441\u043B\u0443\u0433\u0443 \u0430\u043A\u0442\u0438\u0432\u043E\u0432\u0430\u043D\u043E \u043D\u0430 \u043A\u0443\u043F\u043B\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A.";
    case "rejected":
      return "\u041E\u043F\u043B\u0430\u0442\u0443 \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E \u2014 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0430\u043A\u0442\u0438\u0432\u043E\u0432\u0430\u043D\u043E. \u041F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u0431\u0430\u0447\u0438\u0442\u044C \u043F\u0440\u0438\u0447\u0438\u043D\u0443 \u0439 \u043C\u043E\u0436\u0435 \u043D\u0430\u0434\u0456\u0441\u043B\u0430\u0442\u0438 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E \u0449\u0435 \u0440\u0430\u0437.";
    case "cancelled":
      return "\u041F\u043B\u0430\u0442\u0456\u0436 \u0441\u043A\u0430\u0441\u043E\u0432\u0430\u043D\u043E \u2014 \u0433\u0440\u043E\u0448\u0456 \u043D\u0435 \u0441\u043F\u0438\u0441\u0443\u0432\u0430\u043B\u0438\u0441\u044C, \u0440\u0435\u043A\u043B\u0430\u043C\u0430 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u043B\u0430\u0441\u044C.";
    default:
      return "\u0421\u0442\u0430\u043D \u043E\u043F\u043B\u0430\u0442\u0438 \u043D\u0435 \u0432\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043E.";
  }
}
function AdPaymentDetailDialog({
  paymentId,
  row = null,
  filters = {},
  initialDetail = null,
  onClose,
  onChanged
}) {
  const [detail, setDetail] = useState16(initialDetail);
  const [loading, setLoading] = useState16(!initialDetail);
  const [error, setError] = useState16("");
  const [actionError, setActionError] = useState16("");
  const [mode, setMode] = useState16("");
  const [note, setNote] = useState16("");
  const [busy, setBusy] = useState16(false);
  const [receiptOpen, setReceiptOpen] = useState16(false);
  const payment = detail?.payment || row || null;
  const events = detail?.history || [];
  const open = adPaymentIsOpen(payment);
  useModalChrome(onClose, !receiptOpen);
  const load = useCallback11(() => {
    if (!paymentId) return void 0;
    let alive = true;
    setLoading(true);
    setError("");
    getAdPayment(paymentId).then((answer) => {
      if (alive) setDetail(answer);
    }).catch((err) => {
      if (alive) setError(friendlyError5(err));
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [paymentId]);
  useEffect15(() => {
    if (initialDetail) {
      setLoading(false);
      return;
    }
    load();
  }, [load, initialDetail]);
  async function submit() {
    if (!mode) return;
    setBusy(true);
    setActionError("");
    try {
      const answer = mode === "confirm" ? await confirmAdPayment(paymentId, note.trim(), filters) : await rejectAdPayment(paymentId, note.trim(), filters);
      if (answer?.decided?.payment) {
        setDetail({
          payment: answer.decided.payment,
          history: answer.decided.history || []
        });
      }
      setMode("");
      setNote("");
      onChanged?.(answer, answer?.decided || null);
    } catch (err) {
      setActionError(friendlyError5(err));
    } finally {
      setBusy(false);
    }
  }
  const number = payment?.orderNumber || payment?.reference || "\u2014";
  const canDecide = open && !loading;
  const rejectNeedsReason = mode === "reject" && !note.trim();
  return /* @__PURE__ */ jsxs20(
    "div",
    {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": `\u041E\u043F\u043B\u0430\u0442\u0430 \u0440\u0435\u043A\u043B\u0430\u043C\u0438 ${number}`,
      className: "fixed inset-0 z-[60] overflow-y-auto bg-dark/70 p-2 backdrop-blur-sm sm:p-5",
      children: [
        /* @__PURE__ */ jsx21(
          "button",
          {
            type: "button",
            "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438 \u043A\u0430\u0440\u0442\u043A\u0443 \u043E\u043F\u043B\u0430\u0442\u0438",
            onClick: onClose,
            className: "absolute inset-0 cursor-default"
          }
        ),
        /* @__PURE__ */ jsxs20("div", { className: "relative z-10 mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift", children: [
          /* @__PURE__ */ jsxs20("header", { className: "flex flex-wrap items-start justify-between gap-2 border-b border-line bg-bg/50 px-3 py-2.5 sm:px-4", children: [
            /* @__PURE__ */ jsxs20("div", { className: "min-w-0", children: [
              /* @__PURE__ */ jsxs20("p", { className: "flex flex-wrap items-center gap-1.5", children: [
                /* @__PURE__ */ jsx21("span", { className: "rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.04em] text-text", children: number }),
                payment?.statusLabel ? /* @__PURE__ */ jsx21(StatusChip, { tone: payment.statusTone, dot: true, children: payment.statusLabel }) : null,
                payment?.placementLabel ? /* @__PURE__ */ jsx21(StatusChip, { tone: "info", children: payment.placementLabel }) : null,
                /* @__PURE__ */ jsx21(StatusChip, { tone: "info", children: payment?.isGuest ? "\u0413\u0456\u0441\u0442\u044C" : "\u0410\u043A\u0430\u0443\u043D\u0442" })
              ] }),
              /* @__PURE__ */ jsx21("p", { className: "mt-1 truncate text-[13px] font-bold text-text", children: payment?.customerName || payment?.companyName || "\u0411\u0435\u0437 \u0456\u043C\u0435\u043D\u0456" }),
              /* @__PURE__ */ jsx21("p", { className: "truncate text-[11px] text-text-muted", children: [payment?.serviceLabel, payment?.termLabel, payment?.createdAtLabel].filter(Boolean).join(" \xB7 ") || "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0430 \u043F\u043E\u0441\u043B\u0443\u0433\u0430" })
            ] }),
            /* @__PURE__ */ jsx21(
              "button",
              {
                type: "button",
                onClick: onClose,
                "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438",
                className: "grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                children: /* @__PURE__ */ jsx21(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-4 w-4" })
              }
            )
          ] }),
          error ? /* @__PURE__ */ jsx21("div", { className: "px-3 py-3 sm:px-4", children: /* @__PURE__ */ jsxs20("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger", children: [
            error,
            " ",
            /* @__PURE__ */ jsx21(
              "button",
              {
                type: "button",
                onClick: load,
                className: "font-bold underline decoration-danger/40 underline-offset-2",
                children: "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437"
              }
            )
          ] }) }) : null,
          /* @__PURE__ */ jsxs20("div", { className: "grid gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]", children: [
            /* @__PURE__ */ jsxs20("div", { className: "min-w-0 space-y-2", children: [
              /* @__PURE__ */ jsxs20("div", { className: `${CARD8} px-3 py-2.5`, children: [
                /* @__PURE__ */ jsx21("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u0414\u043E \u0441\u043F\u043B\u0430\u0442\u0438" }),
                /* @__PURE__ */ jsx21("p", { className: "mt-0.5 font-serif text-2xl font-extrabold leading-none tracking-tight text-text", children: payment?.amountLabel || "\u2014" }),
                payment?.hasDiscount ? /* @__PURE__ */ jsxs20("p", { className: "mt-1 text-[11px] leading-snug text-text-muted", children: [
                  "\u0437\u0430\u043C\u0456\u0441\u0442\u044C ",
                  /* @__PURE__ */ jsx21("s", { className: "tabular-nums", children: payment.basePriceLabel }),
                  /* @__PURE__ */ jsxs20("span", { className: "ml-1 font-semibold text-primary", children: [
                    "\u0435\u043A\u043E\u043D\u043E\u043C\u0456\u044F ",
                    payment.discountLabel
                  ] })
                ] }) : /* @__PURE__ */ jsx21("p", { className: "mt-1 text-[11px] leading-snug text-text-muted", children: "\u0431\u0435\u0437 \u0437\u043D\u0438\u0436\u043A\u0438 \u2014 \u0446\u0456\u043D\u0430 \u0437 \u043F\u0440\u0430\u0439\u0441\u0443" }),
                /* @__PURE__ */ jsxs20("p", { className: "mt-1.5 border-t border-line pt-1.5 text-[11px] leading-snug text-text-muted", children: [
                  "\u041D\u0430\u0434\u0456\u0439\u0448\u043B\u043E:",
                  " ",
                  /* @__PURE__ */ jsx21("span", { className: "font-bold text-text", children: payment?.status === "confirmed" ? payment.paidAmountLabel : "\u2014" }),
                  payment?.paidAtLabel ? ` \xB7 ${payment.paidAtLabel}` : ""
                ] }),
                /* @__PURE__ */ jsxs20("p", { className: "mt-0.5 text-[11px] leading-snug text-text-muted", children: [
                  "\u0421\u043F\u043E\u0441\u0456\u0431: ",
                  /* @__PURE__ */ jsx21("span", { className: "font-semibold text-text", children: payment?.methodLabel || "\u2014" })
                ] })
              ] }),
              /* @__PURE__ */ jsxs20("div", { className: `${CARD8} px-3 py-2.5`, children: [
                /* @__PURE__ */ jsx21("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F" }),
                payment?.receipt ? /* @__PURE__ */ jsxs20(Fragment7, { children: [
                  /* @__PURE__ */ jsx21("p", { className: "mt-0.5 truncate text-[12px] font-semibold text-text", children: payment.receipt.name }),
                  /* @__PURE__ */ jsx21("p", { className: "text-[10.5px] text-text-muted", children: payment.receipt.uploadedAtLabel || "\u0424\u0430\u0439\u043B \u043F\u043E\u043A\u0443\u043F\u0446\u044F" }),
                  /* @__PURE__ */ jsxs20(
                    "button",
                    {
                      type: "button",
                      onClick: () => setReceiptOpen(true),
                      className: `mt-1.5 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${BUTTON.neutral}`,
                      children: [
                        /* @__PURE__ */ jsx21(AdminIcon, { paths: ICON_EYE, className: "h-3.5 w-3.5" }),
                        "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E"
                      ]
                    }
                  )
                ] }) : /* @__PURE__ */ jsx21("p", { className: "mt-0.5 text-[11.5px] leading-relaxed text-text-muted", children: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0446\u0435\u0439 \u0441\u043F\u043E\u0441\u0456\u0431 \u043E\u043F\u043B\u0430\u0442\u0438 \u0457\u0457 \u043D\u0435 \u043F\u043E\u0442\u0440\u0435\u0431\u0443\u0454, \u0430\u0431\u043E \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u0457\u0457 \u0449\u0435 \u043D\u0435 \u043F\u0440\u0438\u043A\u0440\u0456\u043F\u0438\u0432. \u0413\u0440\u043E\u0448\u0456 \u043C\u043E\u0433\u043B\u0438 \u043D\u0430\u0434\u0456\u0439\u0442\u0438 \u0431\u0435\u0437 \u0444\u0430\u0439\u043B\u0443: \u0432\u0438\u0440\u0456\u0448\u0443\u0439\u0442\u0435 \u0437\u0430 \u0432\u0438\u043F\u0438\u0441\u043A\u043E\u044E \u0431\u0430\u043D\u043A\u0443." }),
                payment?.submittedAtLabel ? /* @__PURE__ */ jsxs20("p", { className: "mt-1 text-[10.5px] leading-snug text-text-muted", children: [
                  "\u041F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043F\u043E\u0437\u043D\u0430\u0447\u0438\u0432 \u043E\u043F\u043B\u0430\u0442\u0443 ",
                  payment.submittedAtLabel
                ] }) : null
              ] }),
              /* @__PURE__ */ jsx21("p", { className: "rounded-lg border border-line bg-bg px-2.5 py-2 text-[11px] leading-relaxed text-text-muted", children: statusSentence(payment) })
            ] }),
            /* @__PURE__ */ jsxs20("div", { className: "min-w-0 space-y-2.5", children: [
              /* @__PURE__ */ jsxs20("dl", { className: CARD8, children: [
                /* @__PURE__ */ jsx21(Fact2, { label: "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F", children: number }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u041F\u043E\u0441\u043B\u0443\u0433\u0430", children: payment?.serviceLabel || adPaymentServiceLabel(payment?.serviceKey) }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u0421\u0442\u0440\u043E\u043A", children: payment?.termLabel || "\u2014" }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u0417\u0430\u043C\u043E\u0432\u043D\u0438\u043A", children: payment?.isGuest ? "\u0413\u0456\u0441\u0442\u044C \u0431\u0435\u0437 \u0430\u043A\u0430\u0443\u043D\u0442\u0430" : "\u0417\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u043E\u0432\u0430\u043D\u0438\u0439 \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C" }),
                payment?.companyName ? /* @__PURE__ */ jsx21(Fact2, { label: "\u041A\u043E\u043C\u043F\u0430\u043D\u0456\u044F", children: payment.companyName }) : null,
                /* @__PURE__ */ jsx21(Fact2, { label: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D", children: payment?.phone ? /* @__PURE__ */ jsx21(
                  "a",
                  {
                    href: `tel:${String(payment.phone).replace(/[^\d+]/g, "")}`,
                    className: "hover:text-primary",
                    children: payment.phone
                  }
                ) : "\u2014" }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u041F\u043E\u0448\u0442\u0430", children: payment?.email ? /* @__PURE__ */ jsx21("a", { href: `mailto:${payment.email}`, className: "break-all hover:text-primary", children: payment.email }) : "\u2014" }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u041E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E", children: payment?.createdAtLabel || "\u2014" }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u0426\u0456\u043D\u0430 \u0437\u0430 \u043F\u0440\u0430\u0439\u0441\u043E\u043C", children: payment?.basePriceLabel || "\u2014" }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u0417\u043D\u0438\u0436\u043A\u0430", children: payment?.hasDiscount ? /* @__PURE__ */ jsxs20("span", { className: "text-primary", children: [
                  "\u2212",
                  payment.discountLabel
                ] }) : "\u0411\u0435\u0437 \u0437\u043D\u0438\u0436\u043A\u0438" }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u0414\u043E \u0441\u043F\u043B\u0430\u0442\u0438", children: /* @__PURE__ */ jsx21("span", { className: "font-serif text-[13px] font-extrabold text-text", children: payment?.amountLabel || "\u2014" }) }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u0421\u043F\u043B\u0430\u0447\u0435\u043D\u043E", children: payment?.status === "confirmed" ? /* @__PURE__ */ jsx21("span", { className: "text-buy", children: payment.paidAmountLabel }) : "\u2014" }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u041F\u043E\u043A\u0430\u0437 \u0432\u0456\u0434", children: payment?.startsAtLabel || "\u2014" }),
                /* @__PURE__ */ jsx21(Fact2, { label: "\u041F\u043E\u043A\u0430\u0437 \u0434\u043E", children: payment?.endsAtLabel || "\u2014" })
              ] }),
              payment?.note ? /* @__PURE__ */ jsxs20("p", { className: "rounded-lg border border-line bg-bg px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted", children: [
                /* @__PURE__ */ jsx21("span", { className: "font-bold text-text", children: "\u041F\u0440\u0438\u0447\u0438\u043D\u0430 \u0430\u0431\u043E \u043D\u043E\u0442\u0430\u0442\u043A\u0430." }),
                " ",
                payment.note
              ] }) : null,
              /* @__PURE__ */ jsxs20("div", { className: CARD8, children: [
                /* @__PURE__ */ jsx21("p", { className: "border-b border-line px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u0406\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u043C\u0456\u043D \u0441\u0442\u0430\u0442\u0443\u0441\u0443" }),
                loading && !detail ? /* @__PURE__ */ jsx21("p", { className: "px-2.5 py-2 text-[11.5px] text-text-muted", children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0436\u0443\u0440\u043D\u0430\u043B\u2026" }) : /* @__PURE__ */ jsx21(
                  AdPaymentHistoryList,
                  {
                    events,
                    heightClass: "max-h-52",
                    empty: "\u0417\u0430\u043F\u0438\u0441\u0456\u0432 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0436\u0443\u0440\u043D\u0430\u043B \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0437 \u043F\u0435\u0440\u0448\u043E\u0433\u043E \u0440\u0456\u0448\u0435\u043D\u043D\u044F."
                  }
                )
              ] })
            ] })
          ] }),
          /* @__PURE__ */ jsxs20("footer", { className: "border-t border-line bg-bg/50 px-3 py-2.5 sm:px-4", children: [
            actionError ? /* @__PURE__ */ jsx21("p", { className: "mb-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-danger", children: actionError }) : null,
            !canDecide ? /* @__PURE__ */ jsx21("p", { className: "text-[11.5px] leading-relaxed text-text-muted", children: loading && !payment ? "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u043F\u043B\u0430\u0442\u0456\u0436\u2026" : payment?.status === "confirmed" ? "\u041E\u043F\u043B\u0430\u0442\u0443 \u0432\u0436\u0435 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E \u2014 \u0440\u0456\u0448\u0435\u043D\u043D\u044F \u043D\u0435 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0435. \u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u043B\u0438\u0448\u0430\u0454\u0442\u044C\u0441\u044F \u0432 \u0436\u0443\u0440\u043D\u0430\u043B\u0456." : payment?.status === "rejected" ? "\u041E\u043F\u043B\u0430\u0442\u0443 \u0432\u0436\u0435 \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E. \u041F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043C\u043E\u0436\u0435 \u043D\u0430\u0434\u0456\u0441\u043B\u0430\u0442\u0438 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E \u0449\u0435 \u0440\u0430\u0437 \u2014 \u0442\u043E\u0434\u0456 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u043D\u043E\u0432\u0438\u0439 \u043F\u043B\u0430\u0442\u0456\u0436." : "\u0426\u0435\u0439 \u043F\u043B\u0430\u0442\u0456\u0436 \u0437\u0430\u043A\u0440\u0438\u0442\u043E \u2014 \u0440\u0456\u0448\u0435\u043D\u044C \u0437\u0430 \u043D\u0438\u043C \u0431\u0456\u043B\u044C\u0448\u0435 \u043D\u0435\u043C\u0430\u0454." }) : mode ? /* @__PURE__ */ jsxs20("div", { className: "space-y-2", children: [
              /* @__PURE__ */ jsx21("p", { className: "text-[12px] font-semibold leading-relaxed text-text", children: mode === "confirm" ? "\u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0443\u0454\u043C\u043E \u043D\u0430\u0434\u0445\u043E\u0434\u0436\u0435\u043D\u043D\u044F \u0433\u0440\u043E\u0448\u0435\u0439. \u041F\u043E\u0441\u043B\u0443\u0433\u0430 \u0432\u0432\u0456\u043C\u043A\u043D\u0435\u0442\u044C\u0441\u044F \u043D\u0430 \u043A\u0443\u043F\u043B\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u2014 \u0441\u0430\u043C\u0435 \u0441\u0442\u0456\u043B\u044C\u043A\u0438, \u0441\u043A\u0456\u043B\u044C\u043A\u0438 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u043E." : "\u0412\u0456\u0434\u0445\u0438\u043B\u044F\u0454\u043C\u043E \u043E\u043F\u043B\u0430\u0442\u0443. \u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0430\u043A\u0442\u0438\u0432\u0443\u0454\u0442\u044C\u0441\u044F, \u0430 \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u044C \u043F\u0440\u0438\u0447\u0438\u043D\u0443 \u0439 \u0437\u043C\u043E\u0436\u0435 \u043D\u0430\u0434\u0456\u0441\u043B\u0430\u0442\u0438 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E \u0449\u0435 \u0440\u0430\u0437." }),
              /* @__PURE__ */ jsxs20("label", { className: "block", children: [
                /* @__PURE__ */ jsxs20("span", { className: LABEL3, children: [
                  mode === "confirm" ? "\u041D\u043E\u0442\u0430\u0442\u043A\u0430 \u0434\u043E \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043D\u044F" : "\u041F\u0440\u0438\u0447\u0438\u043D\u0430 \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043D\u044F",
                  " \u2014",
                  " ",
                  mode === "confirm" ? "\u043D\u0435\u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u043E" : "\u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u043E"
                ] }),
                /* @__PURE__ */ jsx21(
                  "textarea",
                  {
                    rows: 2,
                    value: note,
                    onChange: (event) => setNote(event.target.value),
                    placeholder: mode === "confirm" ? "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434: \xAB\u041F\u0435\u0440\u0435\u043A\u0430\u0437 399 \u20B4 \u0432\u0456\u0434 24.11, \u0432\u0438\u043F\u0438\u0441\u043A\u0430 \u0437\u0431\u0456\u0433\u0430\u0454\u0442\u044C\u0441\u044F\xBB" : "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434: \xAB\u041D\u0430 \u043A\u0430\u0440\u0442\u043A\u0443 \u043D\u0430\u0434\u0456\u0439\u0448\u043B\u043E 149 \u20B4 \u0437\u0430\u043C\u0456\u0441\u0442\u044C 399 \u20B4 \u2014 \u043D\u0430\u0434\u0456\u0448\u043B\u0456\u0442\u044C \u0440\u0435\u0448\u0442\u0443\xBB",
                    className: "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
                  }
                )
              ] }),
              /* @__PURE__ */ jsxs20("div", { className: "flex flex-wrap gap-2", children: [
                /* @__PURE__ */ jsxs20(
                  "button",
                  {
                    type: "button",
                    onClick: submit,
                    disabled: busy || rejectNeedsReason,
                    className: `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition-all active:scale-[.98] disabled:opacity-50 ${mode === "confirm" ? BUTTON.confirm : BUTTON.reject}`,
                    children: [
                      busy ? /* @__PURE__ */ jsx21("span", { className: "h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" }) : /* @__PURE__ */ jsx21(
                        AdminIcon,
                        {
                          paths: mode === "confirm" ? ICON_CONFIRM : ICON_REJECT,
                          className: "h-3.5 w-3.5"
                        }
                      ),
                      mode === "confirm" ? "\u0422\u0430\u043A, \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0438 \u043E\u043F\u043B\u0430\u0442\u0443" : "\u0422\u0430\u043A, \u0432\u0456\u0434\u0445\u0438\u043B\u0438\u0442\u0438 \u043E\u043F\u043B\u0430\u0442\u0443"
                    ]
                  }
                ),
                /* @__PURE__ */ jsx21(
                  "button",
                  {
                    type: "button",
                    onClick: () => {
                      setMode("");
                      setNote("");
                      setActionError("");
                    },
                    disabled: busy,
                    className: `rounded-lg px-3 py-2 text-[12px] font-semibold disabled:opacity-60 ${BUTTON.neutral}`,
                    children: "\u041D\u0430\u0437\u0430\u0434"
                  }
                )
              ] })
            ] }) : /* @__PURE__ */ jsxs20("div", { className: "flex flex-wrap items-center gap-2", children: [
              /* @__PURE__ */ jsxs20(
                "button",
                {
                  type: "button",
                  onClick: () => {
                    setMode("confirm");
                    setNote("");
                    setActionError("");
                  },
                  disabled: busy,
                  className: `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition-all active:scale-[.98] disabled:opacity-60 ${BUTTON.confirm}`,
                  children: [
                    /* @__PURE__ */ jsx21(AdminIcon, { paths: ICON_CONFIRM, className: "h-3.5 w-3.5" }),
                    "\u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0438 \u043E\u043F\u043B\u0430\u0442\u0443"
                  ]
                }
              ),
              /* @__PURE__ */ jsxs20(
                "button",
                {
                  type: "button",
                  onClick: () => {
                    setMode("reject");
                    setNote("");
                    setActionError("");
                  },
                  disabled: busy,
                  className: `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold disabled:opacity-60 ${BUTTON.reject}`,
                  children: [
                    /* @__PURE__ */ jsx21(AdminIcon, { paths: ICON_REJECT, className: "h-3.5 w-3.5" }),
                    "\u0412\u0456\u0434\u0445\u0438\u043B\u0438\u0442\u0438"
                  ]
                }
              ),
              payment?.receipt ? /* @__PURE__ */ jsxs20(
                "button",
                {
                  type: "button",
                  onClick: () => setReceiptOpen(true),
                  className: `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11.5px] font-bold ${BUTTON.neutral}`,
                  children: [
                    /* @__PURE__ */ jsx21(AdminIcon, { paths: ICON_RECEIPT, className: "h-3.5 w-3.5" }),
                    "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F"
                  ]
                }
              ) : null,
              /* @__PURE__ */ jsx21("span", { className: "ml-auto text-[10.5px] leading-snug text-text-muted", children: "\u0421\u0443\u043C\u0443 \u043D\u0435 \u0440\u0435\u0434\u0430\u0433\u0443\u044E\u0442\u044C: \u0432\u043E\u043D\u0430 \u0437 \u043F\u0440\u0430\u0439\u0441\u0443 \u043D\u0430 \u043C\u043E\u043C\u0435\u043D\u0442 \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043D\u044F." })
            ] })
          ] })
        ] }),
        receiptOpen ? /* @__PURE__ */ jsx21(
          AdPaymentReceiptDialog,
          {
            payment,
            paymentId,
            onClose: () => setReceiptOpen(false),
            onConfirm: canDecide ? () => {
              setReceiptOpen(false);
              setMode("confirm");
              setNote("");
              setActionError("");
            } : null
          }
        ) : null
      ]
    }
  );
}

// src/features/admin/AdsPaymentsPanel.jsx
import { Fragment as Fragment8, jsx as jsx22, jsxs as jsxs21 } from "react/jsx-runtime";
var CARD9 = "rounded-2xl border border-line bg-surface";
var CONTROL3 = "w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] font-semibold text-text outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15";
var LABEL4 = "block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted";
var FILTER_ICON2 = ["M4 6h16", "M7 12h10", "M10 18h4"];
var RECEIPT_ICON = [
  "M5 3h14a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-3-2V4a1 1 0 0 1 1-1z",
  "M9 8h6",
  "M9 12h6"
];
var EMPTY_FILTERS2 = { q: "", service: "all", status: "all", from: "", to: "" };
var isDirty3 = (filters) => filters.q !== "" || filters.service !== "all" || filters.status !== "all" || filters.from !== "" || filters.to !== "";
var KPI = [
  {
    id: "claimed",
    label: "\u041D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0446\u0456",
    hint: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0447\u0435\u043A\u0430\u0454 \u0440\u0456\u0448\u0435\u043D\u043D\u044F",
    tone: "wait"
  },
  {
    id: "pending",
    label: "\u0427\u0435\u043A\u0430\u044E\u0442\u044C \u043F\u0435\u0440\u0435\u043A\u0430\u0437\u0443",
    hint: "\u041E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E, \u0433\u0440\u043E\u0448\u0435\u0439 \u043D\u0435\u043C\u0430\u0454",
    tone: "plain"
  },
  {
    id: "confirmed",
    label: "\u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E",
    hint: "\u0413\u0440\u043E\u0448\u0456 \u043D\u0430\u0434\u0456\u0439\u0448\u043B\u0438",
    tone: "money"
  },
  {
    id: "rejected",
    label: "\u0412\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E",
    hint: "\u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0430\u043A\u0442\u0438\u0432\u043E\u0432\u0430\u043D\u043E",
    tone: "danger"
  }
];
function StatCell2({ label, value, hint, tone = "plain", active = false, onSelect }) {
  const Tag = onSelect ? "button" : "div";
  return /* @__PURE__ */ jsxs21(
    Tag,
    {
      ...onSelect ? { type: "button", onClick: onSelect, "aria-pressed": active } : {},
      className: `min-w-0 bg-surface px-3 py-2.5 text-left transition-colors ${onSelect ? "hover:bg-bg/70" : ""} ${active ? "ring-1 ring-inset ring-primary/40" : ""}`,
      children: [
        /* @__PURE__ */ jsxs21("span", { className: "flex items-center gap-1", children: [
          /* @__PURE__ */ jsx22("span", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: label }),
          onSelect ? /* @__PURE__ */ jsx22(
            AdminIcon,
            {
              paths: FILTER_ICON2,
              className: `h-3 w-3 ${active ? "text-primary" : "text-text-muted/60"}`
            }
          ) : null
        ] }),
        /* @__PURE__ */ jsx22(
          "span",
          {
            className: `mt-0.5 block font-serif text-lg font-extrabold leading-tight tracking-tight tabular-nums ${tone === "wait" ? "text-primary" : tone === "money" ? "text-buy" : tone === "danger" ? "text-danger" : "text-text"}`,
            children: value
          }
        ),
        hint ? /* @__PURE__ */ jsx22("span", { className: "mt-0.5 block text-[10.5px] leading-snug text-text-muted", children: hint }) : null
      ]
    }
  );
}
function Customer2({ payment }) {
  return /* @__PURE__ */ jsxs21("span", { className: "block min-w-0", children: [
    /* @__PURE__ */ jsxs21("span", { className: "flex items-center gap-1.5", children: [
      /* @__PURE__ */ jsx22("span", { className: "truncate text-[12.5px] font-bold text-text", children: payment.customerName || payment.companyName || "\u0411\u0435\u0437 \u0456\u043C\u0435\u043D\u0456" }),
      payment.isGuest ? /* @__PURE__ */ jsx22(StatusChip, { tone: "info", children: "\u0413\u0456\u0441\u0442\u044C" }) : /* @__PURE__ */ jsx22(StatusChip, { tone: "buy", children: "\u0410\u043A\u0430\u0443\u043D\u0442" })
    ] }),
    /* @__PURE__ */ jsx22("span", { className: "mt-0.5 block truncate text-[11px] text-text-muted", children: [payment.phone, payment.email].filter(Boolean).join(" \xB7 ") || "\u041A\u043E\u043D\u0442\u0430\u043A\u0442\u0438 \u043D\u0435 \u0432\u043A\u0430\u0437\u0430\u043D\u0456" })
  ] });
}
function Amount2({ payment }) {
  return /* @__PURE__ */ jsxs21("span", { className: "block whitespace-nowrap", children: [
    payment.hasDiscount ? /* @__PURE__ */ jsx22("s", { className: "block text-[10.5px] tabular-nums text-text-muted", children: payment.basePriceLabel }) : null,
    /* @__PURE__ */ jsx22("span", { className: "font-serif text-[13px] font-extrabold tabular-nums text-text", children: payment.amountLabel }),
    payment.hasDiscount ? /* @__PURE__ */ jsxs21("span", { className: "block text-[10px] font-semibold text-primary", children: [
      "\u2212",
      payment.discountLabel
    ] }) : null
  ] });
}
function Paid({ payment }) {
  if (payment.status !== "confirmed") {
    return /* @__PURE__ */ jsxs21("span", { className: "block whitespace-nowrap text-[11px] leading-snug text-text-muted", children: [
      /* @__PURE__ */ jsx22("span", { className: "block font-semibold text-text-muted", children: "\u2014" }),
      /* @__PURE__ */ jsx22("span", { className: "block", children: payment.methodLabel })
    ] });
  }
  return /* @__PURE__ */ jsxs21("span", { className: "block whitespace-nowrap text-[11px] leading-snug text-text-muted", children: [
    /* @__PURE__ */ jsx22("span", { className: "block font-bold tabular-nums text-buy", children: payment.paidAmountLabel }),
    /* @__PURE__ */ jsx22("span", { className: "block", children: payment.paidAtLabel || "\u2014" }),
    /* @__PURE__ */ jsx22("span", { className: "block", children: payment.methodLabel })
  ] });
}
function ReceiptCell({ payment, onOpen }) {
  if (!payment.receipt) {
    return /* @__PURE__ */ jsx22("span", { className: "text-[10.5px] text-text-muted", children: "\u041D\u0435\u043C\u0430\u0454" });
  }
  return /* @__PURE__ */ jsxs21(
    "button",
    {
      type: "button",
      onClick: () => onOpen(payment),
      className: "inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
      children: [
        /* @__PURE__ */ jsx22(AdminIcon, { paths: RECEIPT_ICON, className: "h-3.5 w-3.5" }),
        "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F"
      ]
    }
  );
}
function AdsPaymentsPanel({ initialData = null }) {
  const [data, setData] = useState17(initialData);
  const [filters, setFilters] = useState17(EMPTY_FILTERS2);
  const [search, setSearch] = useState17("");
  const [loading, setLoading] = useState17(!initialData);
  const [error, setError] = useState17("");
  const [notice, setNotice] = useState17("");
  const [openId, setOpenId] = useState17("");
  const [openRow, setOpenRow] = useState17(null);
  const [receiptId, setReceiptId] = useState17("");
  const [receiptRow, setReceiptRow] = useState17(null);
  const firstLoad = useRef4(Boolean(initialData));
  const payments = useMemo12(
    () => Array.isArray(data?.payments) ? data.payments : [],
    [data]
  );
  const totals = data?.totals || null;
  const facetServices = Array.isArray(data?.facets?.services) ? data.facets.services : [];
  const reload = useCallback12(
    (nextFilters = filters, silent = false) => {
      if (!silent) setLoading(true);
      return listAdsPayments(nextFilters).then((answer) => {
        setData(answer);
        setError("");
        return answer;
      }).catch((err) => {
        setError(friendlyError5(err));
        return null;
      }).finally(() => setLoading(false));
    },
    [filters]
  );
  useEffect16(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    reload(filters);
  }, [filters, reload]);
  useEffect16(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => prev.q === search ? prev : { ...prev, q: search });
    }, 260);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect16(() => {
    if (!notice) return void 0;
    const timer = setTimeout(() => setNotice(""), 9e3);
    return () => clearTimeout(timer);
  }, [notice]);
  const patchFilters = (patch2) => setFilters((prev) => ({ ...prev, ...patch2 }));
  const reset = () => {
    setSearch("");
    setFilters(EMPTY_FILTERS2);
  };
  const onChanged = (answer, decided) => {
    if (answer && Array.isArray(answer.payments)) {
      setData((prev) => ({ ...prev || {}, ...answer }));
    }
    const number = decided?.payment?.orderNumber || "";
    const ends = decided?.payment?.endsAtLabel;
    if (answer?.decidedStatus === "confirmed") {
      setNotice(
        `\u041E\u043F\u043B\u0430\u0442\u0443 ${number} \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E \u2014 \u0440\u0435\u043A\u043B\u0430\u043C\u0443 \u0430\u043A\u0442\u0438\u0432\u043E\u0432\u0430\u043D\u043E${ends ? ` \u0434\u043E ${ends}` : ""}.`
      );
    } else if (answer?.decidedStatus === "rejected") {
      setNotice(`\u041E\u043F\u043B\u0430\u0442\u0443 ${number} \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E \u2014 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0430\u043A\u0442\u0438\u0432\u043E\u0432\u0430\u043D\u043E, \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u0431\u0430\u0447\u0438\u0442\u044C \u043F\u0440\u0438\u0447\u0438\u043D\u0443.`);
    } else {
      setNotice(`\u041F\u043B\u0430\u0442\u0456\u0436 ${number} \u043E\u043D\u043E\u0432\u043B\u0435\u043D\u043E.`);
    }
  };
  const serviceOptions = useMemo12(() => {
    const listed = facetServices.map((entry) => ({
      key: entry.key,
      label: entry.label || entry.short,
      count: entry.count
    }));
    if (filters.service !== "all" && !listed.some((entry) => entry.key === filters.service)) {
      const known = AD_PAYMENT_SERVICES.find((service) => service.key === filters.service);
      if (known) listed.unshift({ key: known.key, label: known.label, count: 0 });
    }
    return listed;
  }, [facetServices, filters.service]);
  const statusOptions = useMemo12(
    () => Array.isArray(data?.facets?.statuses) && data.facets.statuses.length ? data.facets.statuses : AD_PAYMENT_STATUS_FILTERS.map((status) => ({ key: status, label: adPaymentStatusLabel(status), count: 0 })),
    [data]
  );
  const counts = totals?.byStatus || {};
  const totalCount = Number(totals?.total) || 0;
  const openPayment = (payment) => {
    setOpenId(payment.id);
    setOpenRow(payment);
  };
  const openReceipt = (payment) => {
    setReceiptId(payment.id);
    setReceiptRow(payment);
  };
  return /* @__PURE__ */ jsxs21("div", { className: "min-w-0 space-y-3", children: [
    /* @__PURE__ */ jsxs21("section", { className: CARD9, children: [
      /* @__PURE__ */ jsxs21("div", { className: "flex flex-wrap items-start justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4", children: [
        /* @__PURE__ */ jsxs21("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx22("h2", { className: "font-serif text-base font-bold text-text", children: "\u0413\u0440\u043E\u0448\u0456 \u0437\u0430 \u0440\u0435\u043A\u043B\u0430\u043C\u0443" }),
          /* @__PURE__ */ jsx22("p", { className: "mt-0.5 max-w-2xl text-[11.5px] leading-relaxed text-text-muted", children: "\u0423\u0441\u0456 \u043E\u043F\u043B\u0430\u0442\u0438 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0445 \u043F\u043E\u0441\u043B\u0443\u0433 \u2014 \u0433\u043E\u0441\u0442\u0435\u0439 \u0456 \u043F\u043E\u043A\u0443\u043F\u0446\u0456\u0432 \u0437 \u0430\u043A\u0430\u0443\u043D\u0442\u043E\u043C. \u0414\u043E\u043A\u0438 \u043E\u043F\u043B\u0430\u0442\u0443 \u043D\u0435 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E, \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F." })
        ] }),
        /* @__PURE__ */ jsxs21("div", { className: "flex flex-wrap gap-1.5", children: [
          /* @__PURE__ */ jsxs21(
            Link8,
            {
              to: adsPath("orders"),
              className: "inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary",
              children: [
                /* @__PURE__ */ jsx22(AdminIcon, { paths: ICONS.orders, className: "h-3.5 w-3.5" }),
                "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0440\u0435\u043A\u043B\u0430\u043C\u0438"
              ]
            }
          ),
          /* @__PURE__ */ jsxs21(
            Link8,
            {
              to: adsPath("prices"),
              className: "inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary",
              children: [
                /* @__PURE__ */ jsx22(AdminIcon, { paths: ICONS.tariff, className: "h-3.5 w-3.5" }),
                "\u0426\u0456\u043D\u0438 \u0442\u0430 \u0442\u0430\u0440\u0438\u0444\u0438"
              ]
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsxs21("div", { className: "grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-5", children: [
        KPI.map((cell) => /* @__PURE__ */ jsx22(
          StatCell2,
          {
            label: cell.label,
            value: totals ? String(counts[cell.id] || 0) : "\u2026",
            hint: cell.hint,
            tone: cell.tone,
            active: filters.status === cell.id,
            onSelect: () => patchFilters({ status: filters.status === cell.id ? "all" : cell.id })
          },
          cell.id
        )),
        /* @__PURE__ */ jsx22(
          StatCell2,
          {
            label: "\u041E\u0442\u0440\u0438\u043C\u0430\u043D\u043E \u0432\u0441\u044C\u043E\u0433\u043E",
            value: totals ? totals.confirmedAmountLabel : "\u2026",
            hint: totals ? `${totalCount} ${plural(totalCount, "\u043F\u043B\u0430\u0442\u0456\u0436", "\u043F\u043B\u0430\u0442\u0435\u0436\u0456", "\u043F\u043B\u0430\u0442\u0435\u0436\u0456\u0432")} \u0437\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441` : "\u0417\u0430 \u0432\u0435\u0441\u044C \u0447\u0430\u0441",
            tone: "money"
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ jsxs21("section", { className: CARD9, children: [
      /* @__PURE__ */ jsxs21("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2", children: [
        /* @__PURE__ */ jsx22("p", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-text-muted", children: "\u041F\u043E\u0448\u0443\u043A \u0456 \u0444\u0456\u043B\u044C\u0442\u0440\u0438" }),
        /* @__PURE__ */ jsxs21("div", { className: "flex items-center gap-2", children: [
          /* @__PURE__ */ jsxs21("span", { className: "text-[11px] tabular-nums text-text-muted", children: [
            payments.length,
            " \u0456\u0437 ",
            totalCount
          ] }),
          isDirty3(filters) ? /* @__PURE__ */ jsxs21(
            "button",
            {
              type: "button",
              onClick: reset,
              className: "inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
              children: [
                /* @__PURE__ */ jsx22(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-3 w-3" }),
                "\u0421\u043A\u0438\u043D\u0443\u0442\u0438"
              ]
            }
          ) : null
        ] })
      ] }),
      /* @__PURE__ */ jsxs21("div", { className: "grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 lg:grid-cols-6", children: [
        /* @__PURE__ */ jsxs21("label", { className: "col-span-2 min-w-0", children: [
          /* @__PURE__ */ jsx22("span", { className: LABEL4, children: "\u041F\u043E\u0448\u0443\u043A" }),
          /* @__PURE__ */ jsxs21("span", { className: "mt-1 flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15", children: [
            /* @__PURE__ */ jsx22(
              AdminIcon,
              {
                paths: ["M21 21l-4.3-4.3", "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"],
                className: "h-3.5 w-3.5 shrink-0 text-text-muted"
              }
            ),
            /* @__PURE__ */ jsx22(
              "input",
              {
                value: search,
                onChange: (event) => setSearch(event.target.value),
                placeholder: "\u041D\u043E\u043C\u0435\u0440 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F, \u0456\u043C\u2019\u044F \u0430\u0431\u043E \u0442\u0435\u043B\u0435\u0444\u043E\u043D",
                "aria-label": "\u041F\u043E\u0448\u0443\u043A \u043F\u043B\u0430\u0442\u0435\u0436\u0443",
                className: "w-full bg-transparent text-[12px] font-semibold text-text outline-none placeholder:font-normal placeholder:text-text-muted/70"
              }
            ),
            search ? /* @__PURE__ */ jsx22(
              "button",
              {
                type: "button",
                onClick: () => setSearch(""),
                "aria-label": "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u0438 \u043F\u043E\u0448\u0443\u043A",
                className: "shrink-0 text-text-muted transition-colors hover:text-primary",
                children: /* @__PURE__ */ jsx22(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-3.5 w-3.5" })
              }
            ) : null
          ] })
        ] }),
        /* @__PURE__ */ jsxs21("label", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx22("span", { className: LABEL4, children: "\u041F\u043E\u0441\u043B\u0443\u0433\u0430" }),
          /* @__PURE__ */ jsxs21(
            "select",
            {
              value: filters.service,
              onChange: (event) => patchFilters({ service: event.target.value }),
              className: `mt-1 ${CONTROL3}`,
              children: [
                /* @__PURE__ */ jsx22("option", { value: "all", children: "\u0423\u0441\u0456 \u043F\u043E\u0441\u043B\u0443\u0433\u0438" }),
                serviceOptions.map((entry) => /* @__PURE__ */ jsxs21("option", { value: entry.key, children: [
                  entry.label,
                  entry.count ? ` (${entry.count})` : ""
                ] }, entry.key))
              ]
            }
          )
        ] }),
        /* @__PURE__ */ jsxs21("label", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx22("span", { className: LABEL4, children: "\u0421\u0442\u0430\u0442\u0443\u0441" }),
          /* @__PURE__ */ jsxs21(
            "select",
            {
              value: filters.status,
              onChange: (event) => patchFilters({ status: event.target.value }),
              className: `mt-1 ${CONTROL3}`,
              children: [
                /* @__PURE__ */ jsx22("option", { value: "all", children: "\u0411\u0443\u0434\u044C-\u044F\u043A\u0438\u0439" }),
                statusOptions.map((entry) => /* @__PURE__ */ jsxs21("option", { value: entry.key, children: [
                  entry.label,
                  entry.count ? ` (${entry.count})` : ""
                ] }, entry.key))
              ]
            }
          )
        ] }),
        /* @__PURE__ */ jsxs21("label", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx22("span", { className: LABEL4, children: "\u0414\u0430\u0442\u0430 \u0432\u0456\u0434" }),
          /* @__PURE__ */ jsx22(
            "input",
            {
              type: "date",
              value: filters.from,
              onChange: (event) => patchFilters({ from: event.target.value }),
              className: `mt-1 ${CONTROL3}`
            }
          )
        ] }),
        /* @__PURE__ */ jsxs21("label", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx22("span", { className: LABEL4, children: "\u0414\u0430\u0442\u0430 \u0434\u043E" }),
          /* @__PURE__ */ jsx22(
            "input",
            {
              type: "date",
              value: filters.to,
              onChange: (event) => patchFilters({ to: event.target.value }),
              className: `mt-1 ${CONTROL3}`
            }
          )
        ] })
      ] })
    ] }),
    error ? /* @__PURE__ */ jsxs21("p", { className: "rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-[12.5px] text-danger", children: [
      error,
      " ",
      /* @__PURE__ */ jsx22(
        "button",
        {
          type: "button",
          onClick: () => reload(filters),
          className: "font-bold underline decoration-danger/40 underline-offset-2",
          children: "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437"
        }
      )
    ] }) : null,
    notice ? /* @__PURE__ */ jsx22(
      "p",
      {
        role: "status",
        className: "rounded-xl border border-buy/25 bg-buy/5 px-3 py-2.5 text-[12.5px] font-medium text-buy",
        children: notice
      }
    ) : null,
    loading && !data ? /* @__PURE__ */ jsx22("div", { className: "space-y-2", children: [0, 1, 2].map((index) => /* @__PURE__ */ jsx22(
      "div",
      {
        className: "h-14 animate-pulse rounded-2xl border border-line bg-surface"
      },
      index
    )) }) : !payments.length ? /* @__PURE__ */ jsxs21("section", { className: `${CARD9} px-4 py-10 text-center`, children: [
      /* @__PURE__ */ jsx22("span", { className: "mx-auto grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary", children: /* @__PURE__ */ jsx22(AdminIcon, { paths: ICONS.receipt, className: "h-5 w-5" }) }),
      /* @__PURE__ */ jsx22("p", { className: "mt-3 font-serif text-base font-bold text-text", children: isDirty3(filters) ? "\u0417\u0430 \u0446\u0438\u043C \u0432\u0456\u0434\u0431\u043E\u0440\u043E\u043C \u043F\u043B\u0430\u0442\u0435\u0436\u0456\u0432 \u043D\u0435\u043C\u0430\u0454" : "\u041F\u043B\u0430\u0442\u0435\u0436\u0456\u0432 \u0437\u0430 \u0440\u0435\u043A\u043B\u0430\u043C\u0443 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454" }),
      /* @__PURE__ */ jsx22("p", { className: "mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-text-muted", children: isDirty3(filters) ? "\u041F\u043B\u0430\u0442\u0456\u0436 \u043D\u0456\u043A\u0443\u0434\u0438 \u043D\u0435 \u0437\u043D\u0438\u043A \u2014 \u0437\u043C\u0456\u043D\u0456\u0442\u044C \u043F\u0435\u0440\u0456\u043E\u0434, \u043F\u043E\u0441\u043B\u0443\u0433\u0443 \u0447\u0438 \u0441\u0442\u0430\u0442\u0443\u0441 \u0430\u0431\u043E \u0441\u043A\u0438\u043D\u044C\u0442\u0435 \u0444\u0456\u043B\u044C\u0442\u0440\u0438." : "\u0429\u043E\u0439\u043D\u043E \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043E\u0444\u043E\u0440\u043C\u0438\u0442\u044C \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0443 \u043F\u043E\u0441\u043B\u0443\u0433\u0443 \u0439 \u043D\u0430\u0434\u0456\u0448\u043B\u0435 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E \u2014 VIP, \u0422\u041E\u041F, \u043F\u0456\u0434\u043D\u044F\u0442\u0442\u044F, \u0432\u0438\u0434\u0456\u043B\u0435\u043D\u043D\u044F, \u0431\u0430\u043D\u0435\u0440 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0447\u0438 \u0442\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440 \u2014 \u0439\u043E\u0433\u043E \u043E\u043F\u043B\u0430\u0442\u0430 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u0442\u0443\u0442." }),
      /* @__PURE__ */ jsxs21(
        "button",
        {
          type: "button",
          onClick: isDirty3(filters) ? reset : () => reload(filters),
          className: "mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
          children: [
            /* @__PURE__ */ jsx22(AdminIcon, { paths: FILTER_ICON2, className: "h-3.5 w-3.5" }),
            isDirty3(filters) ? "\u0421\u043A\u0438\u043D\u0443\u0442\u0438 \u0444\u0456\u043B\u044C\u0442\u0440\u0438" : "\u041E\u043D\u043E\u0432\u0438\u0442\u0438 \u0441\u043F\u0438\u0441\u043E\u043A"
          ]
        }
      )
    ] }) : /* @__PURE__ */ jsxs21(Fragment8, { children: [
      /* @__PURE__ */ jsx22("div", { className: "hidden lg:block", children: /* @__PURE__ */ jsxs21(ScrollTable, { label: "\u041E\u043F\u043B\u0430\u0442\u0438 \u0442\u0430 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457 \u0440\u0435\u043A\u043B\u0430\u043C\u0438", minWidth: "xl", children: [
        /* @__PURE__ */ jsx22("thead", { children: /* @__PURE__ */ jsxs21("tr", { children: [
          /* @__PURE__ */ jsx22(Th, { children: "\u2116 / \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E" }),
          /* @__PURE__ */ jsx22(Th, { children: "\u0417\u0430\u043C\u043E\u0432\u043D\u0438\u043A" }),
          /* @__PURE__ */ jsx22(Th, { children: "\u041F\u043E\u0441\u043B\u0443\u0433\u0430 \xB7 \u0441\u0442\u0440\u043E\u043A" }),
          /* @__PURE__ */ jsx22(Th, { align: "right", children: "\u0421\u0443\u043C\u0430" }),
          /* @__PURE__ */ jsx22(Th, { children: "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E" }),
          /* @__PURE__ */ jsx22(Th, { children: "\u0421\u0442\u0430\u0442\u0443\u0441" }),
          /* @__PURE__ */ jsx22(Th, { children: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F" }),
          /* @__PURE__ */ jsx22(Th, { align: "right", children: " " })
        ] }) }),
        /* @__PURE__ */ jsx22("tbody", { children: payments.map((payment) => /* @__PURE__ */ jsxs21("tr", { className: "transition-colors hover:bg-bg/60", children: [
          /* @__PURE__ */ jsxs21(Td, { className: "whitespace-nowrap", children: [
            /* @__PURE__ */ jsx22("span", { className: "block font-mono text-[11.5px] font-bold tracking-[0.03em] text-text", children: payment.orderNumber || payment.reference || "\u2014" }),
            /* @__PURE__ */ jsx22("span", { className: "block text-[10.5px] text-text-muted", children: payment.createdAtLabel || "\u2014" })
          ] }),
          /* @__PURE__ */ jsx22(Td, { className: "max-w-[220px]", children: /* @__PURE__ */ jsx22(Customer2, { payment }) }),
          /* @__PURE__ */ jsxs21(Td, { className: "whitespace-nowrap", children: [
            /* @__PURE__ */ jsx22("span", { className: "block text-[11.5px] font-semibold text-text", children: payment.serviceShort || payment.serviceLabel }),
            /* @__PURE__ */ jsx22("span", { className: "block text-[10.5px] text-text-muted", children: payment.termLabel || payment.serviceLabel })
          ] }),
          /* @__PURE__ */ jsx22(Td, { align: "right", children: /* @__PURE__ */ jsx22(Amount2, { payment }) }),
          /* @__PURE__ */ jsx22(Td, { children: /* @__PURE__ */ jsx22(Paid, { payment }) }),
          /* @__PURE__ */ jsx22(Td, { children: /* @__PURE__ */ jsx22(StatusChip, { tone: payment.statusTone, dot: true, children: payment.statusLabel }) }),
          /* @__PURE__ */ jsx22(Td, { children: /* @__PURE__ */ jsx22(ReceiptCell, { payment, onOpen: openReceipt }) }),
          /* @__PURE__ */ jsx22(Td, { align: "right", children: /* @__PURE__ */ jsxs21(
            "button",
            {
              type: "button",
              onClick: () => openPayment(payment),
              className: "inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
              children: [
                "\u0414\u0435\u0442\u0430\u043B\u0456",
                /* @__PURE__ */ jsx22(AdminIcon, { paths: ["M9 18l6-6-6-6"], className: "h-3 w-3" })
              ]
            }
          ) })
        ] }, payment.id)) })
      ] }) }),
      /* @__PURE__ */ jsx22("ul", { className: "space-y-2 lg:hidden", children: payments.map((payment) => /* @__PURE__ */ jsxs21("li", { className: `${CARD9} overflow-hidden`, children: [
        /* @__PURE__ */ jsxs21(
          "button",
          {
            type: "button",
            onClick: () => openPayment(payment),
            className: "block w-full px-3 py-2.5 text-left transition-colors hover:bg-bg/50",
            children: [
              /* @__PURE__ */ jsxs21("span", { className: "flex items-baseline justify-between gap-2", children: [
                /* @__PURE__ */ jsx22("span", { className: "min-w-0 truncate font-mono text-[11.5px] font-bold tracking-[0.03em] text-text", children: payment.orderNumber || payment.reference || "\u2014" }),
                /* @__PURE__ */ jsx22("span", { className: "shrink-0 text-[10.5px] text-text-muted", children: payment.createdAtLabel || "\u2014" })
              ] }),
              /* @__PURE__ */ jsx22("span", { className: "mt-1 block", children: /* @__PURE__ */ jsx22(Customer2, { payment }) }),
              /* @__PURE__ */ jsxs21("span", { className: "mt-1.5 flex flex-wrap items-center gap-1", children: [
                /* @__PURE__ */ jsx22(StatusChip, { tone: payment.statusTone, dot: true, children: payment.statusLabel }),
                /* @__PURE__ */ jsx22(StatusChip, { tone: "neutral", children: payment.serviceShort || payment.serviceLabel }),
                payment.termLabel ? /* @__PURE__ */ jsx22(StatusChip, { tone: "neutral", children: payment.termLabel }) : null
              ] }),
              /* @__PURE__ */ jsxs21("span", { className: "mt-1.5 flex items-end justify-between gap-2", children: [
                /* @__PURE__ */ jsxs21("span", { className: "min-w-0 text-[11px] leading-snug text-text-muted", children: [
                  payment.hasDiscount ? /* @__PURE__ */ jsxs21("span", { className: "block", children: [
                    "\u0437\u043D\u0438\u0436\u043A\u0430 ",
                    /* @__PURE__ */ jsx22("span", { className: "font-semibold text-primary", children: payment.discountLabel })
                  ] }) : null,
                  /* @__PURE__ */ jsx22("span", { className: "block truncate", children: payment.status === "confirmed" ? `\u043D\u0430\u0434\u0456\u0439\u0448\u043B\u043E ${payment.paidAmountLabel}` : "\u0433\u0440\u043E\u0448\u0435\u0439 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454" }),
                  /* @__PURE__ */ jsx22("span", { className: "block truncate", children: payment.methodLabel })
                ] }),
                /* @__PURE__ */ jsx22(Amount2, { payment })
              ] })
            ]
          }
        ),
        /* @__PURE__ */ jsxs21("div", { className: "flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-1.5", children: [
          /* @__PURE__ */ jsx22("span", { className: "min-w-0 truncate text-[10.5px] text-text-muted", children: payment.paidAtLabel ? `\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E ${payment.paidAtLabel}` : payment.submittedAtLabel ? `\u041F\u043E\u0437\u043D\u0430\u0447\u0435\u043D\u043E ${payment.submittedAtLabel}` : "\u041E\u043F\u043B\u0430\u0442\u0438 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454" }),
          /* @__PURE__ */ jsxs21("span", { className: "flex items-center gap-1.5", children: [
            payment.receipt ? /* @__PURE__ */ jsxs21(
              "button",
              {
                type: "button",
                onClick: () => openReceipt(payment),
                className: "inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
                children: [
                  /* @__PURE__ */ jsx22(AdminIcon, { paths: RECEIPT_ICON, className: "h-3 w-3" }),
                  "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F"
                ]
              }
            ) : null,
            /* @__PURE__ */ jsxs21(
              "button",
              {
                type: "button",
                onClick: () => openPayment(payment),
                className: "inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-1 text-[11px] font-bold text-white transition-all hover:brightness-110 active:scale-[.98]",
                children: [
                  "\u0414\u0435\u0442\u0430\u043B\u0456",
                  /* @__PURE__ */ jsx22(AdminIcon, { paths: ["M9 18l6-6-6-6"], className: "h-3 w-3" })
                ]
              }
            )
          ] })
        ] })
      ] }, payment.id)) })
    ] }),
    /* @__PURE__ */ jsx22("p", { className: "rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-text-muted", children: "\u041A\u043E\u0436\u0435\u043D \u043F\u043B\u0430\u0442\u0456\u0436 \u043F\u043E\u0432\u2019\u044F\u0437\u0430\u043D\u0438\u0439 \u0437\u0456 \u0441\u0432\u043E\u0457\u043C \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F\u043C, \u0456 \u0434\u0440\u0443\u0433\u043E\u0433\u043E \u0442\u0430\u043A\u043E\u0433\u043E \u0436 \u0442\u0443\u0442 \u043D\u0435 \u0431\u0443\u0434\u0435. \u0421\u0443\u043C\u0430 \u0434\u043E \u0441\u043F\u043B\u0430\u0442\u0438, \u0437\u043D\u0438\u0436\u043A\u0430 \u0439 \u0444\u0430\u043A\u0442\u0438\u0447\u043D\u043E \u043E\u0442\u0440\u0438\u043C\u0430\u043D\u0456 \u0433\u0440\u043E\u0448\u0456 \u043D\u0435 \u0440\u0435\u0434\u0430\u0433\u0443\u044E\u0442\u044C\u0441\u044F: \u0432\u043E\u043D\u0438 \u0437 \u043F\u0440\u0430\u0439\u0441\u0443 \u0442\u0430 \u0430\u043A\u0446\u0456\u0457 \u043D\u0430 \u043C\u043E\u043C\u0435\u043D\u0442 \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043D\u044F. \u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043D\u044F \u0432\u043C\u0438\u043A\u0430\u0454 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0443 \u043F\u043E\u0441\u043B\u0443\u0433\u0443 \u0440\u0456\u0432\u043D\u043E \u043D\u0430 \u043A\u0443\u043F\u043B\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u0456 \u043D\u0430\u0434\u0441\u0438\u043B\u0430\u0454 \u043F\u043E\u043A\u0443\u043F\u0446\u0435\u0432\u0456 \u0442\u0435 \u0441\u0430\u043C\u0435 \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u043D\u044F, \u0449\u043E \u0439 \u0431\u0443\u0434\u044C-\u044F\u043A\u0435 \u0456\u043D\u0448\u0435 \u0440\u0456\u0448\u0435\u043D\u043D\u044F \u0437\u0430 \u043E\u043F\u043B\u0430\u0442\u043E\u044E." }),
    openId ? /* @__PURE__ */ jsx22(
      AdPaymentDetailDialog,
      {
        paymentId: openId,
        row: openRow,
        filters,
        onClose: () => {
          setOpenId("");
          setOpenRow(null);
        },
        onChanged
      }
    ) : null,
    receiptId ? /* @__PURE__ */ jsx22(
      AdPaymentReceiptDialog,
      {
        payment: receiptRow,
        paymentId: receiptId,
        onClose: () => {
          setReceiptId("");
          setReceiptRow(null);
        }
      }
    ) : null
  ] });
}

// src/features/admin/bannerPricingTab.jsx
import { jsx as jsx23, jsxs as jsxs22 } from "react/jsx-runtime";
var CHIP3 = "flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors";
var CHIP_ON3 = "border-primary bg-gradient-to-r from-primary to-brass-deep text-white shadow-sm shadow-primary/25";
var CHIP_OFF3 = "border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary";
function ViewRail2({ activeId }) {
  return /* @__PURE__ */ jsx23("nav", { "aria-label": "\u0426\u0456\u043D\u0438, \u0437\u043D\u0438\u0436\u043A\u0438, \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0439 \u043E\u043F\u043B\u0430\u0442\u0438", className: "rounded-xl border border-line bg-surface p-1.5", children: /* @__PURE__ */ jsx23("div", { className: "table-scroll", tabIndex: 0, children: /* @__PURE__ */ jsx23("div", { className: "flex w-max gap-1.5 sm:w-auto sm:flex-wrap", children: BANNER_TAB_VIEWS.pricing.map((view) => {
    const active = view.id === activeId;
    return /* @__PURE__ */ jsxs22(
      NavLink4,
      {
        to: bannerAdsPath("pricing", view.id),
        title: view.hint,
        "aria-current": active ? "page" : void 0,
        className: `${CHIP3} ${active ? CHIP_ON3 : CHIP_OFF3}`,
        children: [
          /* @__PURE__ */ jsx23(AdminIcon, { paths: view.icon, className: "h-3.5 w-3.5 shrink-0" }),
          view.label
        ]
      },
      view.id
    );
  }) }) }) });
}
function BannerPricingTab({ view = "" }) {
  const active = BANNER_TAB_VIEWS.pricing.find((one) => one.id === view) || BANNER_TAB_VIEWS.pricing[0];
  return /* @__PURE__ */ jsxs22("div", { className: "space-y-3", children: [
    /* @__PURE__ */ jsx23(ViewRail2, { activeId: active.id }),
    active.id === "prices" ? /* @__PURE__ */ jsx23(AdsPricingPanel, {}) : null,
    active.id === "promotions" ? /* @__PURE__ */ jsx23(AdsPromotionsPanel, {}) : null,
    active.id === "orders" ? /* @__PURE__ */ jsx23(AdsOrdersPanel, {}) : null,
    active.id === "payments" ? /* @__PURE__ */ jsx23(AdsPaymentsPanel, {}) : null
  ] });
}

// src/features/admin/BannerAdsSectionPage.jsx
import { jsx as jsx24, jsxs as jsxs23 } from "react/jsx-runtime";
function TabRail({ activeId }) {
  return /* @__PURE__ */ jsx24("nav", { "aria-label": "\u0420\u043E\u0437\u0434\u0456\u043B\u0438 \u0431\u0430\u043D\u0435\u0440\u043D\u043E\u0457 \u0440\u0435\u043A\u043B\u0430\u043C\u0438", className: "overflow-hidden rounded-xl border border-line bg-surface", children: /* @__PURE__ */ jsx24("div", { className: "table-scroll", tabIndex: 0, children: /* @__PURE__ */ jsx24("div", { className: "flex w-max min-w-full items-stretch gap-0.5 px-1", children: BANNER_ADS_TABS.map((tab) => {
    const active = tab.id === activeId;
    return /* @__PURE__ */ jsxs23(
      NavLink5,
      {
        to: bannerAdsPath(tab.id),
        title: tab.hint,
        "aria-current": active ? "page" : void 0,
        className: `relative flex shrink-0 items-center gap-1.5 px-2.5 py-2.5 text-[11.5px] font-bold transition-colors sm:px-3 ${active ? "text-primary" : "text-text-muted hover:text-primary"}`,
        children: [
          /* @__PURE__ */ jsx24(AdminIcon, { paths: tab.icon, className: "h-3.5 w-3.5 shrink-0" }),
          tab.label,
          /* @__PURE__ */ jsx24(
            "span",
            {
              "aria-hidden": "true",
              className: `absolute inset-x-1.5 bottom-0 h-[2px] rounded-full ${active ? "bg-gradient-to-r from-gold via-primary to-brass-deep" : "bg-transparent"}`
            }
          )
        ]
      },
      tab.id
    );
  }) }) }) });
}
function TabContent({ screen, resources, groups }) {
  if (screen.tab.id === "banners") {
    return /* @__PURE__ */ jsx24(BannerBannersTab, { view: screen.view?.id || "", resources, groups });
  }
  if (screen.tab.id === "slots") return /* @__PURE__ */ jsx24(BannerSlotsTab, {});
  if (screen.tab.id === "pricing") return /* @__PURE__ */ jsx24(BannerPricingTab, { view: screen.view?.id || "" });
  return /* @__PURE__ */ jsx24(AdsStatsPanel, {});
}
function BannerAdsSectionPage({ resources = {}, groups = [] }) {
  const { tab, view } = useParams2();
  const screen = bannerAdsScreen(tab || BANNER_ADS_TABS[0].id, view || "");
  if (!screen) return /* @__PURE__ */ jsx24(Navigate, { to: bannerAdsPath(BANNER_ADS_TABS[0].id), replace: true });
  return /* @__PURE__ */ jsxs23("div", { className: "min-w-0 space-y-3", children: [
    /* @__PURE__ */ jsxs23(
      "nav",
      {
        "aria-label": "\u041D\u0430\u0432\u0456\u0433\u0430\u0446\u0456\u044F",
        className: "flex flex-wrap items-center gap-1.5 text-xs text-text-muted",
        children: [
          /* @__PURE__ */ jsx24(Link9, { to: "/admin", className: "transition-colors hover:text-primary", children: "\u041F\u0430\u043D\u0435\u043B\u044C" }),
          /* @__PURE__ */ jsx24("span", { className: "text-text-muted/40", children: "/" }),
          /* @__PURE__ */ jsx24(Link9, { to: BANNER_ADS_ROOT_PATH, className: "transition-colors hover:text-primary", children: BANNER_ADS_HUB.label }),
          /* @__PURE__ */ jsx24("span", { className: "text-text-muted/40", children: "/" }),
          /* @__PURE__ */ jsx24("span", { className: "min-w-0 font-semibold text-text", children: bannerAdsScreenLabel(screen) })
        ]
      }
    ),
    /* @__PURE__ */ jsxs23("header", { className: "relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-primary/10 via-surface to-surface px-4 py-3 pl-5", children: [
      /* @__PURE__ */ jsx24(
        "span",
        {
          "aria-hidden": "true",
          className: "absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-gold via-primary to-brass-deep"
        }
      ),
      /* @__PURE__ */ jsxs23("div", { className: "flex items-center gap-3", children: [
        /* @__PURE__ */ jsx24("span", { className: "grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold to-primary text-dark shadow-md shadow-primary/30", children: /* @__PURE__ */ jsx24(AdminIcon, { paths: BANNER_ADS_ICON, className: "h-4 w-4" }) }),
        /* @__PURE__ */ jsxs23("div", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsx24("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary", children: BANNER_ADS_HUB.eyebrow }),
          /* @__PURE__ */ jsx24("h1", { className: "mt-0.5 font-serif text-lg font-extrabold tracking-tight text-text sm:text-xl", children: BANNER_ADS_HUB.label }),
          /* @__PURE__ */ jsx24("p", { className: "mt-0.5 text-[12px] leading-snug text-text-muted", children: "\u0411\u0430\u043D\u0435\u0440\u0438, \u043C\u0456\u0441\u0446\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456, \u0446\u0456\u043D\u0438, \u0437\u043D\u0438\u0436\u043A\u0438, \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0439 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430 \u2014 \u0432 \u043E\u0434\u043D\u043E\u043C\u0443 \u0440\u043E\u0437\u0434\u0456\u043B\u0456." })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsx24(TabRail, { activeId: screen.tab.id }),
    /* @__PURE__ */ jsx24(TabContent, { screen, resources, groups })
  ] });
}

// tmp/.banner-ads-entry.jsx
import { jsx as jsx25, jsxs as jsxs24 } from "react/jsx-runtime";
globalThis.fetch = async () => new Response("[]", { headers: { "Content-Type": "application/json" } });
var page = (path) => renderToStaticMarkup(
  /* @__PURE__ */ jsx25(MemoryRouter, { initialEntries: [path], children: /* @__PURE__ */ jsxs24(Routes, { children: [
    /* @__PURE__ */ jsx25(Route, { path: "/admin/banner-ads/:tab", element: /* @__PURE__ */ jsx25(BannerAdsSectionPage, {}) }),
    /* @__PURE__ */ jsx25(Route, { path: "/admin/banner-ads/:tab/:view", element: /* @__PURE__ */ jsx25(BannerAdsSectionPage, {}) })
  ] }) })
);
var pages = {
  banners: page("/admin/banner-ads/banners"),
  listing: page("/admin/banner-ads/banners/listing"),
  requests: page("/admin/banner-ads/banners/requests"),
  slots: page("/admin/banner-ads/slots"),
  prices: page("/admin/banner-ads/pricing"),
  promotions: page("/admin/banner-ads/pricing/promotions"),
  orders: page("/admin/banner-ads/pricing/orders"),
  payments: page("/admin/banner-ads/pricing/payments"),
  stats: page("/admin/banner-ads/stats")
};
export {
  pages
};
