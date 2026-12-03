// ../tmp/banner-slot-page-gCMYld/entry.jsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";

// src/features/admin/bannerAds/BannerSlotPicker.jsx
import { useEffect, useId, useMemo, useState } from "react";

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
  // «Пошук» — the magnifier of the panel's filter rows.
  search: ["M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "M21 21l-4.3-4.3"],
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

// src/features/admin/bannerAds/bannerAdsUi.js
var PANEL = "rounded-xl border border-line-dark bg-dark text-white";
var PANEL_HEAD = "flex flex-wrap items-start justify-between gap-2 border-b border-line-dark bg-gradient-to-r from-graphite via-graphite/60 to-dark px-3 py-2";
var EYEBROW = "text-[10px] font-extrabold uppercase tracking-[0.16em] text-gold";
var HEAD_TITLE = "mt-0.5 font-serif text-[13.5px] font-extrabold tracking-tight text-white";
var HEAD_HINT = "mt-0.5 max-w-prose text-[10.5px] leading-snug text-pewter";
var PANEL_BODY = "px-3 py-2.5";
var LABEL = "mb-0.5 block text-[10px] font-extrabold uppercase tracking-[0.14em] text-pewter";
var FIELD = "w-full rounded-lg border border-line-dark bg-graphite px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-pewter/70 outline-none transition focus:border-gold/60 focus:ring-2 focus:ring-gold/20 disabled:opacity-60";
var HINT = "mt-1 text-[10px] leading-snug text-pewter";
var ERROR_TEXT = "mt-1 rounded-md border border-danger/40 bg-danger/15 px-2 py-1 text-[10.5px] font-semibold leading-snug text-white";
var WARN_TEXT = "mt-1 rounded-md border border-warn/40 bg-warn/10 px-2 py-1 text-[10.5px] font-semibold leading-snug text-champagne";
var NOTE_TEXT = "mt-1 rounded-md border border-line-dark bg-graphite/60 px-2 py-1 text-[10px] leading-snug text-pewter";
var CHIP = "inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-[2px] text-[9.5px] font-bold uppercase tracking-[0.08em]";
var CHIP_GOLD = `${CHIP} border-gold/50 bg-gold/10 text-gold`;
var CHIP_QUIET = `${CHIP} border-line-dark bg-graphite text-pewter`;
var CHIP_OFF = `${CHIP} border-line-dark bg-graphite/60 text-pewter/70`;
var TAB = "inline-flex items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition";
var TAB_ON = `${TAB} border-gold/60 bg-gold/15 text-gold`;
var TAB_OFF = `${TAB} border-line-dark bg-dark text-pewter hover:border-gold/40 hover:text-champagne`;
var ROW = "relative w-full border-b border-line-dark/70 px-2.5 py-1.5 text-left transition-colors last:border-b-0";
var ROW_ON = `${ROW} bg-gold/[0.09]`;
var ROW_OFF = `${ROW} hover:bg-graphite/70`;
var ROW_CLOSED = `${ROW} cursor-not-allowed opacity-55`;

// src/lib/bannerSize.js
var text = (value) => value == null ? "" : String(value).trim();
var SIZE_LIMITS = {
  width: { min: 64, max: 4e3 },
  height: { min: 16, max: 3e3 },
  /** A display cap below ~96px could not carry a legible advertisement. */
  display: { min: 96, max: 4e3 },
  /** `minHeight` is how tall the strip may be at most, when the owner caps it. */
  maxHeight: { min: 40, max: 3e3 }
};
var FIT_MODES = [
  {
    id: "contain",
    label: "\u0412\u043F\u0438\u0441\u0443\u0432\u0430\u0442\u0438 \u043F\u043E\u0432\u043D\u0456\u0441\u0442\u044E",
    hint: "\u0411\u0430\u043D\u0435\u0440 \u0437\u0430\u0432\u0436\u0434\u0438 \u0432\u0438\u0434\u043D\u043E \u0446\u0456\u043B\u043A\u043E\u043C: \u044F\u043A\u0449\u043E \u0432\u0456\u043D \u0432\u0438\u0449\u0438\u0439 \u0437\u0430 \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u043D\u044F, \u0441\u043C\u0443\u0433\u0430 \u0441\u0442\u0430\u043D\u0435 \u0432\u0443\u0436\u0447\u043E\u044E."
  },
  {
    id: "fill-width",
    label: "\u0417\u0430\u043F\u043E\u0432\u043D\u044E\u0432\u0430\u0442\u0438 \u0448\u0438\u0440\u0438\u043D\u0443",
    hint: "\u0421\u043C\u0443\u0433\u0430 \u0437\u0430\u0432\u0436\u0434\u0438 \u043D\u0430 \u0432\u0441\u044E \u0448\u0438\u0440\u0438\u043D\u0443 \u043C\u0456\u0441\u0446\u044F, \u0430 \u0432\u0438\u0441\u043E\u0442\u0430 \u0439\u0434\u0435 \u0437\u0430 \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u0454\u044E \u0431\u0430\u043D\u0435\u0440\u0430."
  }
];
var FIT_MODE_IDS = new Set(FIT_MODES.map((mode) => mode.id));
var DEVICE_KEYS = ["desktop", "tablet", "mobile"];
var DEVICE_LABELS = { desktop: "Desktop", tablet: "Tablet", mobile: "Mobile" };
var DEVICE_REFERENCE_WIDTH = { desktop: 1240, tablet: 768, mobile: 360 };
function sizeLabel(box) {
  const width = Math.round(Number(box?.width) || 0);
  const height = Math.round(Number(box?.height) || 0);
  return width && height ? `${width} \xD7 ${height} px` : "\u2014";
}
function toNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const raw = text(value).replace(/\s+/g, "").replace(",", ".");
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}
var roundInt = (value) => Math.round(Number(value) || 0);
function within(value, { min, max }) {
  return Math.min(max, Math.max(min, roundInt(value)));
}
function parseRatioText(ratio) {
  const [width, height] = text(ratio).split("/").map((part) => Number(text(part)));
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  return { width, height };
}
function proportionLabel(width, height) {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  if (!w || !h) return "\u2014";
  const target = w / h;
  let best = null;
  for (let denominator = 1; denominator <= 12; denominator += 1) {
    const numerator = Math.round(target * denominator);
    if (numerator < 1 || numerator > 40) continue;
    const error = Math.abs(numerator / denominator - target) / target;
    if (error > 0.02) continue;
    const score = error + denominator / 1e3;
    if (!best || score < best.score) best = { numerator, denominator, score };
  }
  if (best) return `${best.numerator}:${best.denominator}`;
  return `${Math.round(w)}:${Math.round(h)}`;
}
function sizeFromTemplate(template = {}) {
  const maxWidth = toNumber(template.maxWidth) || 1240;
  const ratio = parseRatioText(template.ratio) || { width: 8, height: 1 };
  const width = toNumber(template.width) || maxWidth;
  const height = toNumber(template.height) || Math.max(1, Math.round(width * ratio.height / ratio.width));
  return { width, height, maxWidth };
}
function resolveSlotSize(input, template = {}) {
  const source = input && typeof input === "object" ? input : {};
  const layout = sizeFromTemplate(template);
  const containerWidth = layout.maxWidth;
  const width = within(toNumber(source.width) ?? layout.width, SIZE_LIMITS.width);
  const height = within(toNumber(source.height) ?? layout.height, SIZE_LIMITS.height);
  const displayCeiling = Math.min(SIZE_LIMITS.display.max, Math.max(containerWidth, SIZE_LIMITS.display.min));
  const maxWidth = Math.min(
    within(toNumber(source.maxWidth) ?? layout.maxWidth, { min: SIZE_LIMITS.display.min, max: displayCeiling }),
    containerWidth
  );
  const capOf = (value, reference) => Math.min(
    within(toNumber(value) ?? Math.min(maxWidth, reference), {
      min: SIZE_LIMITS.display.min,
      max: maxWidth
    }),
    maxWidth
  );
  const tabletMaxWidth = capOf(source.tabletMaxWidth, DEVICE_REFERENCE_WIDTH.tablet);
  const mobileMaxWidth = capOf(source.mobileMaxWidth, DEVICE_REFERENCE_WIDTH.mobile);
  const rawMaxHeight = toNumber(source.maxHeight);
  const maxHeight = rawMaxHeight && rawMaxHeight > 0 ? within(rawMaxHeight, SIZE_LIMITS.maxHeight) : 0;
  const fitMode = FIT_MODE_IDS.has(text(source.fitMode)) ? text(source.fitMode) : FIT_MODES[0].id;
  const storedWidth = toNumber(source.width);
  const storedHeight = toNumber(source.height);
  return {
    width,
    height,
    maxWidth,
    tabletMaxWidth,
    mobileMaxWidth,
    maxHeight,
    fitMode,
    // Where the ceiling came from — the page's own column, in pixels.
    containerWidth,
    // The proportion in the three forms the app needs: a ratio string (legacy
    // readers), a CSS value, and the words an advertiser understands.
    ratio: `${width}/${height}`,
    ratioCss: `${width} / ${height}`,
    proportion: proportionLabel(width, height),
    /** Did the owner choose this picture size, or is it the layout's own? */
    custom: storedWidth !== null && storedHeight !== null && (storedWidth !== layout.width || storedHeight !== layout.height)
  };
}
function slotSizeOf(slot) {
  const source = slot && typeof slot === "object" ? slot : {};
  const nested = source.size && typeof source.size === "object" ? source.size : null;
  const merged = nested ? { ...source, ...nested } : source;
  return resolveSlotSize(merged, merged);
}
function displayBox(size, device = "desktop") {
  const width = Number(size?.width) || 0;
  const height = Number(size?.height) || 0;
  if (!width || !height) return null;
  const cap = device === "mobile" ? Number(size?.mobileMaxWidth) : device === "tablet" ? Number(size?.tabletMaxWidth) : Number(size?.maxWidth);
  const boxWidth = Math.max(1, Math.round(cap > 0 ? Math.min(width, cap) : width));
  let boxHeight = Math.max(1, Math.round(boxWidth * height / width));
  const ceiling = Number(size?.maxHeight) || 0;
  if (ceiling > 0 && size?.fitMode !== "fill-width" && boxHeight > ceiling) {
    boxHeight = Math.round(ceiling);
    return { width: Math.max(1, Math.round(boxHeight * width / height)), height: boxHeight };
  }
  return { width: boxWidth, height: boxHeight };
}
function displaySizes(size) {
  return {
    desktop: displayBox(size, "desktop"),
    tablet: displayBox(size, "tablet"),
    mobile: displayBox(size, "mobile")
  };
}

// src/lib/bannerFit.js
var text2 = (value) => value == null ? "" : String(value).trim();
var int = (value) => Math.max(0, Math.round(Number(value) || 0));
var px = (value) => `${Math.max(1, Math.round(Number(value) || 0))}px`;
function carriesSize(source) {
  if (!source || typeof source !== "object") return false;
  const nested = source.size && typeof source.size === "object" ? source.size : {};
  if (source.sizes) return true;
  if (text2(source.ratio || nested.ratio).includes("/")) return true;
  return ["width", "height", "maxWidth"].some(
    (field) => Number(source[field] ?? nested[field]) > 0
  );
}
function storedBoxes(source) {
  const sizes = source?.sizes;
  if (!sizes) return null;
  const complete = DEVICE_KEYS.every(
    (device) => int(sizes[device]?.width) > 0 && int(sizes[device]?.height) > 0
  );
  if (!complete) return null;
  const boxes = {};
  DEVICE_KEYS.forEach((device) => {
    boxes[device] = { width: int(sizes[device].width), height: int(sizes[device].height) };
  });
  return boxes;
}
function placeFit(slot) {
  const source = slot && typeof slot === "object" ? slot : {};
  const known = carriesSize(source);
  if (!known) {
    return {
      known: false,
      size: null,
      label: "\u2014",
      proportion: "\u2014",
      aspectRatio: "",
      intrinsic: { width: 0, height: 0 },
      boxes: null,
      caps: { desktop: 0, tablet: 0, mobile: 0 },
      frameMaxWidth: 0,
      ceiling: 0,
      fitMode: "contain",
      styles: {}
    };
  }
  const size = slotSizeOf(source);
  const width = int(size.width);
  const height = int(size.height);
  const boxes = storedBoxes(source) || displaySizes(size);
  const caps = { desktop: 0, tablet: 0, mobile: 0 };
  DEVICE_KEYS.forEach((device) => {
    caps[device] = int(boxes[device]?.width);
  });
  const frameMaxWidth = caps.desktop || width;
  return {
    known: width > 0 && height > 0,
    size,
    label: sizeLabel(size),
    proportion: proportionLabel(width, height),
    aspectRatio: `${width} / ${height}`,
    intrinsic: { width, height },
    boxes,
    caps,
    frameMaxWidth,
    ceiling: int(size.maxHeight),
    fitMode: text2(size.fitMode) || "contain",
    styles: {
      caps: {
        "--ad-w-mobile": px(caps.mobile),
        "--ad-w-tablet": px(caps.tablet),
        "--ad-w-desktop": px(caps.desktop)
      },
      frame: { maxWidth: px(frameMaxWidth) },
      box: { aspectRatio: `${width} / ${height}` }
    }
  };
}

// src/lib/pageTypes.js
var PAGE_TYPES = [
  { id: "home", label: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430", hint: "\u041F\u0435\u0440\u0448\u0438\u0439 \u0435\u043A\u0440\u0430\u043D \u0441\u0430\u0439\u0442\u0443", ad: true, routePattern: "/" },
  {
    id: "catalog",
    label: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433",
    hint: "\u0423\u0441\u0456 \u0442\u043E\u0432\u0430\u0440\u0438 \u043E\u0434\u043D\u0438\u043C \u0441\u043F\u0438\u0441\u043A\u043E\u043C",
    ad: true,
    routePattern: "/catalog"
  },
  {
    id: "category",
    label: "\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0457",
    hint: "\u041E\u0434\u0438\u043D \u0440\u043E\u0437\u0434\u0456\u043B \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443",
    ad: true,
    routePattern: "/catalog?category=\u2026"
  },
  {
    id: "subcategory",
    label: "\u041F\u0456\u0434\u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0457",
    hint: "\u0417\u0432\u0443\u0436\u0435\u043D\u0438\u0439 \u0441\u043F\u0438\u0441\u043E\u043A \u0443\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0456 \u0440\u043E\u0437\u0434\u0456\u043B\u0443",
    ad: true,
    routePattern: "/catalog?category=\u2026&q=\u2026"
  },
  {
    id: "search",
    label: "\u041F\u043E\u0448\u0443\u043A",
    hint: "\u0420\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u0438 \u043F\u043E\u0448\u0443\u043A\u0443 \u0437\u0430 \u0441\u043B\u043E\u0432\u043E\u043C",
    ad: true,
    routePattern: "/catalog?q=\u2026"
  },
  {
    id: "listing",
    label: "\u041E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
    hint: "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u043E\u0434\u043D\u043E\u0433\u043E \u0442\u043E\u0432\u0430\u0440\u0443",
    ad: true,
    routePattern: ""
  },
  {
    id: "seller",
    label: "\u041F\u0440\u043E\u0434\u0430\u0432\u0446\u0456",
    hint: "\u0414\u043E\u0432\u0456\u0434\u043D\u0438\u043A \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0456\u0432",
    ad: true,
    routePattern: "/sellers"
  },
  {
    id: "shop",
    label: "\u041C\u0430\u0433\u0430\u0437\u0438\u043D\u0438",
    hint: "\u041F\u0443\u0431\u043B\u0456\u0447\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044F",
    ad: true,
    routePattern: "/seller/:slug"
  },
  {
    id: "content",
    label: "\u0406\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0456\u0439\u043D\u0456",
    hint: "\u0421\u0442\u0430\u0442\u0442\u0456, \u043F\u0438\u0442\u0430\u043D\u043D\u044F, \u0442\u0430\u0440\u0438\u0444\u0438",
    ad: true,
    routePattern: "/info/:slug \xB7 /faq \xB7 /articles"
  },
  {
    id: "jobs",
    label: "\u0420\u043E\u0431\u043E\u0442\u0430",
    hint: "\u0412\u0430\u043A\u0430\u043D\u0441\u0456\u0457 \u0442\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u0432\u0430\u043A\u0430\u043D\u0441\u0456\u0457",
    ad: true,
    routePattern: "/jobs \xB7 /jobs/:slug"
  },
  {
    id: "service",
    label: "\u0421\u043B\u0443\u0436\u0431\u043E\u0432\u0456",
    hint: "\u041A\u043E\u0448\u0438\u043A, \u043E\u043F\u043B\u0430\u0442\u0430, \u043A\u0430\u0431\u0456\u043D\u0435\u0442 \u2014 \u0440\u0435\u043A\u043B\u0430\u043C\u0438 \u043D\u0435\u043C\u0430\u0454",
    ad: false,
    routePattern: "/cart \xB7 /checkout \xB7 /account"
  }
];
var TYPE_BY_ID = Object.fromEntries(PAGE_TYPES.map((type) => [type.id, type]));
var TYPE_RANK = Object.fromEntries(PAGE_TYPES.map((type, index) => [type.id, index]));
var AD_PAGE_TYPES = PAGE_TYPES.filter((type) => type.ad !== false);
var AD_AVAILABILITY = [
  { id: "open", label: "\u0414\u043E\u0441\u0442\u0443\u043F\u043D\u0430 \u0434\u043B\u044F \u0440\u0435\u043A\u043B\u0430\u043C\u0438", short: "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u0430", tone: "open" },
  { id: "hidden", label: "\u041F\u0440\u0438\u0445\u043E\u0432\u0430\u043D\u0430 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456", short: "\u041F\u0440\u0438\u0445\u043E\u0432\u0430\u043D\u0430", tone: "warn" },
  { id: "removed", label: "\u0412\u0438\u0434\u0430\u043B\u0435\u043D\u0430 \u0437 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443", short: "\u0412\u0438\u0434\u0430\u043B\u0435\u043D\u0430", tone: "closed" },
  { id: "closed", label: "\u0420\u0435\u043A\u043B\u0430\u043C\u0438 \u043D\u0435\u043C\u0430\u0454", short: "\u0417\u0430\u043A\u0440\u0438\u0442\u0430", tone: "closed" }
];
var AVAILABILITY_BY_ID = Object.fromEntries(AD_AVAILABILITY.map((item) => [item.id, item]));

// src/lib/bannerImageRules.js
var text3 = (value) => value == null ? "" : String(value).trim();
var MB = 1024 * 1024;
var BANNER_IMAGE_MAX_MB = 25;
var IMAGE_HEAD_BYTES = 512 * 1024;
var BANNER_IMAGE_FORMATS = [
  { mime: "image/jpeg", extensions: [".jpg", ".jpeg"] },
  { mime: "image/png", extensions: [".png"] },
  { mime: "image/webp", extensions: [".webp"] },
  { mime: "image/gif", extensions: [".gif"] }
];
var BANNER_IMAGE_EXTENSIONS = BANNER_IMAGE_FORMATS.reduce((all, format) => {
  format.extensions.forEach((extension) => {
    all[extension] = format.mime;
  });
  return all;
}, {});
var SUPPORTED_MIME = BANNER_IMAGE_FORMATS.map((format) => format.mime);
function normalizeMime(value) {
  const mime = text3(value).toLowerCase();
  if (mime === "image/jpg" || mime === "image/pjpeg") return "image/jpeg";
  return mime;
}
function imageFormatLabel(mime) {
  const value = normalizeMime(mime);
  if (value === "image/jpeg") return "JPG";
  const subtype = value.split("/")[1] || "";
  return subtype ? subtype.toUpperCase() : "";
}
function bannerImageRules(source = {}) {
  const row = Array.isArray(source) ? source[0] || {} : source && typeof source === "object" ? source : {};
  const requested = Array.isArray(row.allowedMimeTypes) ? row.allowedMimeTypes.map(normalizeMime).filter(Boolean) : [];
  const allowed = requested.length ? requested.filter((mime) => SUPPORTED_MIME.includes(mime)) : [...SUPPORTED_MIME];
  const allowedMimeTypes = allowed.length ? Array.from(new Set(allowed)) : [...SUPPORTED_MIME];
  const requestedMb = Number(row.maxFileSizeMb);
  const maxFileSizeMb = Number.isFinite(requestedMb) && requestedMb > 0 ? Math.min(Math.round(requestedMb * 10) / 10, BANNER_IMAGE_MAX_MB) : 8;
  const requestedMinWidth = Number(row.minImageWidth);
  const minImageWidth = Number.isFinite(requestedMinWidth) && requestedMinWidth > 0 ? Math.round(requestedMinWidth) : 600;
  const formats = allowedMimeTypes.map((mime) => ({
    mime,
    label: imageFormatLabel(mime),
    extensions: BANNER_IMAGE_FORMATS.find((format) => format.mime === mime)?.extensions || []
  }));
  const formatsLabel = formats.map((format) => format.label).join(", ");
  return {
    allowedMimeTypes,
    formats,
    // What `<input accept="…">` is given: the types AND their extensions, so a
    // phone's file picker offers exactly the files the server will take.
    accept: Array.from(/* @__PURE__ */ new Set([...allowedMimeTypes, ...formats.flatMap((format) => format.extensions)])).join(","),
    formatsLabel,
    extensionsLabel: formats.flatMap((format) => format.extensions).join(", "),
    maxFileSizeMb,
    maxBytes: Math.round(maxFileSizeMb * MB),
    hardMaxFileSizeMb: BANNER_IMAGE_MAX_MB,
    minImageWidth,
    formatMessage: `\u0424\u043E\u0440\u043C\u0430\u0442 \u043D\u0435 \u043F\u0456\u0434\u0445\u043E\u0434\u0438\u0442\u044C. \u0414\u043E\u0437\u0432\u043E\u043B\u0435\u043D\u0456: ${formatsLabel || "JPG, PNG, WEBP"}.`,
    sizeMessage: (sizeMb) => `\u0424\u0430\u0439\u043B \u0437\u0430\u0432\u0435\u043B\u0438\u043A\u0438\u0439: ${Number(sizeMb || 0).toFixed(1)} \u041C\u0411. \u041C\u0430\u043A\u0441\u0438\u043C\u0443\u043C \u2014 ${maxFileSizeMb} \u041C\u0411.`,
    brokenMessage: "\u0426\u0435 \u043D\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F: \u0432\u043C\u0456\u0441\u0442 \u0444\u0430\u0439\u043B\u0443 \u043D\u0435 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0430\u0454 \u0436\u043E\u0434\u043D\u043E\u043C\u0443 \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u0443\u0432\u0430\u043D\u043E\u043C\u0443 \u0444\u043E\u0440\u043C\u0430\u0442\u0443.",
    damagedMessage: "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u0438 \u0440\u043E\u0437\u043C\u0456\u0440\u0438 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u2014 \u043C\u043E\u0436\u043B\u0438\u0432\u043E, \u0444\u0430\u0439\u043B \u043F\u043E\u0448\u043A\u043E\u0434\u0436\u0435\u043D\u0438\u0439."
  };
}
var DEFAULT_BANNER_IMAGE_RULES = bannerImageRules({});

// src/lib/bannerSchedule.js
var BANNER_STATUS = {
  DRAFT: "draft",
  // The gate's answer, not the site's: every fact a publication needs is in
  // place, and the only thing left is the owner's own decision to put it out.
  // Written into the row by the «позначити готовим» move (see
  // src/lib/bannerPublishGate.js for the checklist that allows it).
  READY: "ready",
  SCHEDULED: "scheduled",
  ACTIVE: "active",
  PAUSED: "paused",
  EXPIRED: "expired",
  UNPUBLISHED: "unpublished"
};
var BANNER_STATUS_LIST = [
  {
    id: BANNER_STATUS.ACTIVE,
    label: "\u0410\u043A\u0442\u0438\u0432\u043D\u0438\u0439",
    tone: "buy",
    hint: "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043F\u0440\u043E\u0441\u0442\u043E \u0437\u0430\u0440\u0430\u0437."
  },
  {
    id: BANNER_STATUS.SCHEDULED,
    label: "\u0417\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u0438\u0439",
    tone: "gold",
    hint: "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u0438\u0439, \u0430\u043B\u0435 \u0447\u0435\u043A\u0430\u0454 \u043D\u0430 \u0434\u0430\u0442\u0443 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u0449\u0435 \u043D\u0435 \u0432\u0438\u0434\u043D\u043E."
  },
  {
    id: BANNER_STATUS.READY,
    label: "\u0413\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457",
    tone: "gold",
    hint: "\u0423\u0441\u0456 \u0443\u043C\u043E\u0432\u0438 \u0432\u0438\u043A\u043E\u043D\u0430\u043D\u0456 \u2014 \u043D\u0430\u0437\u0432\u0430, \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430, \u043C\u0456\u0441\u0446\u0435, \u0440\u043E\u0437\u043C\u0456\u0440, \u0444\u0430\u0439\u043B, \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F, \u0441\u0442\u0440\u043E\u043A \u0456 \u0432\u0430\u0440\u0442\u0456\u0441\u0442\u044C. \u041D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u0449\u0435 \u043D\u0435\u043C\u0430\u0454: \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u0438\u043D\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u043A\u043D\u043E\u043F\u043A\u0438 \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB."
  },
  {
    id: BANNER_STATUS.PAUSED,
    label: "\u041F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u0438\u0439",
    tone: "warn",
    hint: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u0438\u0439 \u0432\u043B\u0430\u0441\u043D\u0438\u043A\u043E\u043C: \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F, \u0441\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u043D\u0435 \u0432\u0438\u0442\u0440\u0430\u0447\u0430\u0454\u0442\u044C\u0441\u044F."
  },
  {
    id: BANNER_STATUS.DRAFT,
    label: "\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0430",
    tone: "neutral",
    hint: "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0438\u0439, \u0430\u043B\u0435 \u043D\u0435 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u0438\u0439 \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u043D\u0435\u043C\u0430\u0454."
  },
  {
    id: BANNER_STATUS.EXPIRED,
    label: "\u0421\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432",
    tone: "danger",
    hint: "\u0414\u0430\u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0432\u0436\u0435 \u043F\u043E\u0437\u0430\u0434\u0443 \u2014 \u0431\u0430\u043D\u0435\u0440 \u0437\u043D\u0438\u043A \u0456\u0437 \u0441\u0430\u0439\u0442\u0443 \u0441\u0430\u043C."
  },
  {
    id: BANNER_STATUS.UNPUBLISHED,
    label: "\u0417\u043D\u044F\u0442\u043E \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457",
    tone: "danger",
    hint: "\u0412\u043B\u0430\u0441\u043D\u0438\u043A \u0437\u043D\u044F\u0432 \u0431\u0430\u043D\u0435\u0440 \u0456\u0437 \u043F\u043E\u043A\u0430\u0437\u0443. \u0414\u0430\u043D\u0456 \u0439 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u043B\u0438\u0448\u0438\u043B\u0438\u0441\u044F."
  }
];
var STATUS_META = Object.fromEntries(BANNER_STATUS_LIST.map((item) => [item.id, item]));
var BANNER_INTENT = {
  DRAFT: "draft",
  READY: "ready",
  PUBLISHED: "published",
  PAUSED: "paused",
  UNPUBLISHED: "unpublished"
};
var OFF_INTENTS = /* @__PURE__ */ new Set([
  BANNER_INTENT.DRAFT,
  BANNER_INTENT.READY,
  BANNER_INTENT.PAUSED,
  BANNER_INTENT.UNPUBLISHED
]);
var INTENT_BY_STORED_STATUS = {
  draft: BANNER_INTENT.DRAFT,
  ready: BANNER_INTENT.READY,
  paused: BANNER_INTENT.PAUSED,
  unpublished: BANNER_INTENT.UNPUBLISHED,
  // Everything else — «published», a legacy «active»/«scheduled»/«expired», or
  // nothing at all — means «the owner wants this on the site»: the dates then
  // decide whether it is waiting, running or over.
  published: BANNER_INTENT.PUBLISHED,
  active: BANNER_INTENT.PUBLISHED,
  scheduled: BANNER_INTENT.PUBLISHED,
  expired: BANNER_INTENT.PUBLISHED
};
var DAY_MS = 24 * 60 * 60 * 1e3;
function parseMoment(value, { end = false } = {}) {
  if (value == null || value === "") return NaN;
  if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
  const raw = String(value).trim();
  if (!raw) return NaN;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const start = (/* @__PURE__ */ new Date(`${raw}T00:00:00`)).getTime();
    return end ? start + DAY_MS - 1 : start;
  }
  const local = raw.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?$/);
  if (local) {
    const parsed2 = (/* @__PURE__ */ new Date(`${local[1]}T${local[2]}${local[3] || ":00"}`)).getTime();
    return Number.isFinite(parsed2) ? parsed2 : NaN;
  }
  const parsed = new Date(raw).getTime();
  return Number.isFinite(parsed) ? parsed : NaN;
}
function formatMoment(value, { withTime = true } = {}) {
  const ms = parseMoment(value);
  if (!Number.isFinite(ms)) return "\u2014";
  return new Intl.DateTimeFormat("uk-UA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...withTime ? { hour: "2-digit", minute: "2-digit" } : {}
  }).format(new Date(ms));
}
function scheduleLabel(row = {}) {
  const start = parseMoment(row.startsAt);
  const end = parseMoment(row.endsAt, { end: true });
  if (!Number.isFinite(start) && !Number.isFinite(end)) return "\u0411\u0435\u0437 \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u043D\u044F \u0441\u0442\u0440\u043E\u043A\u0443";
  if (Number.isFinite(start) && !Number.isFinite(end)) {
    return `\u0437 ${formatMoment(row.startsAt)} \u2014 \u0431\u0435\u0437 \u0434\u0430\u0442\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F`;
  }
  if (!Number.isFinite(start) && Number.isFinite(end)) {
    return `\u0434\u043E ${formatMoment(row.endsAt)}`;
  }
  return `\u0437 ${formatMoment(row.startsAt)} \u043F\u043E ${formatMoment(row.endsAt)}`;
}
var PAGE_TYPE_IDS = new Set(PAGE_TYPES.map((type) => type.id));
function slotServesPage(slot, target = {}) {
  if (!slot) return false;
  const kinds = Array.isArray(slot.pageTypes) ? slot.pageTypes : [slot.pageType].filter(Boolean);
  if (kinds.includes("global")) return true;
  const wantedType = text4(target.pageType);
  if (!wantedType) return false;
  if (kinds.includes(wantedType)) return true;
  return false;
}
function slotsForPage(slots2 = [], target = {}) {
  return (Array.isArray(slots2) ? slots2 : []).filter((slot) => slotServesPage(slot, target));
}
function placeTakenMessage(holder = {}) {
  const title = text4(holder?.title) || "\u0431\u0435\u0437 \u043D\u0430\u0437\u0432\u0438";
  const schedule = scheduleLabel(holder || {});
  const period = /по |^до /.test(schedule) ? ` (${schedule})` : "";
  return `\u0423 \u0446\u044C\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u0432\u0436\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0431\u0430\u043D\u0435\u0440 \xAB${title}\xBB${period}. \u0412 \u043E\u0434\u043D\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u043E\u0434\u0438\u043D \u0431\u0430\u043D\u0435\u0440 \u2014 \u0446\u0435\u0439 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F, \u043A\u043E\u043B\u0438 \u043F\u0435\u0440\u0448\u0438\u0439 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C\u0441\u044F \u0430\u0431\u043E \u0439\u043E\u0433\u043E \u0437\u043D\u0456\u043C\u0443\u0442\u044C.`;
}
var BANNER_EDITABLE_FIELDS = [
  "title",
  "pageId",
  "pageType",
  "pagePath",
  "pageLabel",
  "parentCategoryLabel",
  "slotKey",
  "imageUrl",
  "imageWidth",
  "imageHeight",
  "avgColor",
  "href",
  "price",
  // The paid period in days — what the price list is asked for (see
  // src/lib/bannerPricing.js). Stored as a number of days, never as a tariff
  // copy: the amount itself is settled by that module on every save.
  "termDays",
  "startsAt",
  "endsAt",
  "sortOrder",
  "note"
];
var BANNER_HISTORY_FIELDS = BANNER_EDITABLE_FIELDS.filter(
  (field) => field !== "pageLabel" && field !== "parentCategoryLabel"
);
function text4(value) {
  return value == null ? "" : String(value).trim();
}

// src/lib/listingTiers.js
var DAY_MS2 = 24 * 60 * 60 * 1e3;

// src/lib/promotions.js
var DAY_MS3 = 24 * 60 * 60 * 1e3;

// src/lib/promotionPricing.js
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

// src/lib/adPromotions.js
var AD_PROMOTION_TIMEZONE = "Europe/Kyiv";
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

// src/lib/bannerPricing.js
var BANNER_PRICE_SERVICE = "site_banner";
var BANNER_PRICE_SERVICE_LABEL = pricingServiceDef(BANNER_PRICE_SERVICE)?.label || "\u0411\u0430\u043D\u0435\u0440\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456";
var BANNER_PRICE_SOURCES = {
  LIST: "price-list",
  MANUAL: "manual"
};
var BANNER_PRICE_SOURCE_LABELS = {
  [BANNER_PRICE_SOURCES.LIST]: "\u0417\u0430 \u0442\u0430\u0440\u0438\u0444\u043E\u043C",
  [BANNER_PRICE_SOURCES.MANUAL]: "\u0406\u043D\u0434\u0438\u0432\u0456\u0434\u0443\u0430\u043B\u044C\u043D\u0430 \u0446\u0456\u043D\u0430"
};
var DAY_MS4 = 24 * 60 * 60 * 1e3;
var WINDOW_SLACK_MS = 60 * 1e3;

// src/lib/bannerPublishGate.js
var GATE_CHECKS = [
  { key: "title", fields: ["title"], label: "\u041D\u0430\u0437\u0432\u0430", genitive: "\u043D\u0430\u0437\u0432\u0438" },
  { key: "page", fields: ["pageId", "pageType"], label: "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430", genitive: "\u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438" },
  { key: "place", fields: ["slotKey"], label: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435", genitive: "\u0440\u0435\u043A\u043B\u0430\u043C\u043D\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F" },
  { key: "size", fields: ["size"], label: "\u0420\u043E\u0437\u043C\u0456\u0440 \u043C\u0456\u0441\u0446\u044F", genitive: "\u0440\u043E\u0437\u043C\u0456\u0440\u0443 \u043C\u0456\u0441\u0446\u044F" },
  { key: "image", fields: ["imageUrl"], label: "\u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F", genitive: "\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F" },
  { key: "link", fields: ["href"], label: "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F", genitive: "\u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F" },
  { key: "period", fields: ["startsAt", "endsAt"], label: "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443", genitive: "\u0441\u0442\u0440\u043E\u043A\u0443 \u043F\u043E\u043A\u0430\u0437\u0443" },
  { key: "price", fields: ["price"], label: "\u0412\u0430\u0440\u0442\u0456\u0441\u0442\u044C", genitive: "\u0432\u0430\u0440\u0442\u043E\u0441\u0442\u0456" }
];
var CHECK_META = Object.fromEntries(GATE_CHECKS.map((check) => [check.key, check]));

// src/features/catalog/catalogSections.js
var CATALOG_SECTIONS = [
  { collection: "boxes", basePath: "/box", kind: "box", label: "\u0411\u043E\u043A\u0441\u0438" },
  { collection: "pallets", basePath: "/pallet", kind: "pallet", label: "\u041F\u0430\u043B\u0435\u0442\u0438" },
  { collection: "electronics", basePath: "/electronics", kind: "electronics", label: "\u0415\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0430" },
  { collection: "clothing", basePath: "/clothing", kind: "clothing", label: "\u041E\u0434\u044F\u0433" },
  { collection: "shoes", basePath: "/shoes", kind: "shoes", label: "\u0412\u0437\u0443\u0442\u0442\u044F" },
  { collection: "furniture", basePath: "/furniture", kind: "furniture", label: "\u041C\u0435\u0431\u043B\u0456" },
  { collection: "cars", basePath: "/cars", kind: "cars", label: "\u0410\u0432\u0442\u043E\u043C\u043E\u0431\u0456\u043B\u0456" },
  { collection: "realestate", basePath: "/realestate", kind: "realestate", label: "\u041D\u0435\u0440\u0443\u0445\u043E\u043C\u0456\u0441\u0442\u044C" },
  { collection: "services", basePath: "/services", kind: "services", label: "\u041F\u043E\u0441\u043B\u0443\u0433\u0438" },
  { collection: "kids", basePath: "/kids", kind: "kids", label: "\u0414\u0438\u0442\u044F\u0447\u0435" },
  { collection: "other", basePath: "/other", kind: "other", label: "\u0406\u043D\u0448\u0435" }
];
var CATALOG_COLLECTIONS = CATALOG_SECTIONS.map((section) => section.collection);

// src/features/admin/bannerAds/bannerFormDraft.js
var text5 = (value) => String(value ?? "").trim();
var DAY_MS5 = 24 * 60 * 60 * 1e3;
var DRAWABLE_SLOT_KEYS = /* @__PURE__ */ new Set([
  "home_top",
  "home_mid",
  "home_bottom",
  "catalog",
  "catalog_grid",
  "catalog_bottom",
  "listing_inline",
  "shop_top",
  "shop_bottom",
  "content_top",
  "content_bottom"
]);
var slotIsDrawn = (slot) => Boolean(slot) && !slot.orphan && DRAWABLE_SLOT_KEYS.has(text5(slot.key));
var slotIsOff = (slot) => text5(slot?.status) === "disabled";
function placesForDraft(slots2 = [], draft = {}) {
  if (!text5(draft?.pageType)) return [];
  return slotsForPage(slots2, {
    pageId: text5(draft.pageId),
    pageType: text5(draft.pageType),
    path: text5(draft.pagePath)
  });
}
function placeGroups(slots2 = [], draft = {}) {
  const all = placesForDraft(slots2, draft);
  return {
    all,
    drawn: all.filter((slot) => slotIsDrawn(slot)),
    undrawn: all.filter((slot) => !slotIsDrawn(slot))
  };
}
function boxesOfSlot(slot) {
  if (!slot) return {};
  return placeFit(slot).boxes || {};
}
function devicesOfSlot(slot) {
  return {
    desktop: slot?.deviceDesktop !== false,
    mobile: slot?.deviceMobile !== false
  };
}

// src/features/admin/bannerAds/BannerSlotPicker.jsx
import { jsx, jsxs } from "react/jsx-runtime";
var text6 = (value) => String(value ?? "").trim();
function SizeChips({ slot }) {
  const boxes = boxesOfSlot(slot);
  const devices = devicesOfSlot(slot);
  return /* @__PURE__ */ jsx("span", { className: "mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0", children: DEVICE_KEYS.map((device) => {
    const on = device === "tablet" ? devices.desktop : devices[device];
    const box = boxes[device];
    return /* @__PURE__ */ jsxs(
      "span",
      {
        className: `font-mono text-[9.5px] ${on ? "text-pewter" : "text-pewter/45 line-through"}`,
        title: on ? "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0446\u044C\u043E\u043C\u0443 \u0435\u043A\u0440\u0430\u043D\u0456" : "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u0432 \u043D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F\u0445 \u043C\u0456\u0441\u0446\u044F",
        children: [
          DEVICE_LABELS[device],
          " ",
          box ? sizeLabel(box) : "\u2014"
        ]
      },
      device
    );
  }) });
}
function matchesQuery(slot, query) {
  const wanted = text6(query).toLowerCase();
  if (!wanted) return true;
  const haystack = [slot?.name, slot?.positionLabel, slot?.position, slot?.key].map((value) => text6(value).toLowerCase()).join(" ");
  return wanted.split(/\s+/).every((word) => haystack.includes(word));
}
function BannerSlotPicker({
  slots: slots2 = [],
  draft = {},
  onSelect,
  error = "",
  warning = "",
  occupied = {},
  disabled = false,
  pageSummary = null
}) {
  const searchId = useId();
  const listId = useId();
  const { drawn, undrawn } = placeGroups(slots2, draft);
  const chosenKey = text6(draft?.slotKey);
  const chosen = drawn.find((slot) => String(slot.key) === chosenKey) || null;
  const hasPage = Boolean(text6(draft?.pageType));
  const pageLine = text6(pageSummary?.label) || text6(draft?.pagePath);
  const [query, setQuery] = useState("");
  const pageKey = `${text6(draft?.pageId)}|${text6(draft?.pageType)}|${text6(draft?.pagePath)}`;
  useEffect(() => {
    setQuery("");
  }, [pageKey]);
  const rows = useMemo(() => drawn.filter((slot) => matchesQuery(slot, query)), [drawn, query]);
  const showSearch = drawn.length >= 3;
  const stale = Boolean(chosenKey) && hasPage && !chosen && drawn.length > 0;
  return /* @__PURE__ */ jsxs("section", { className: PANEL, children: [
    /* @__PURE__ */ jsxs("header", { className: PANEL_HEAD, children: [
      /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 02 \xB7 \u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435" }),
        /* @__PURE__ */ jsx("h3", { className: HEAD_TITLE, children: "\u0422\u043E\u0447\u043A\u0430 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456" }),
        /* @__PURE__ */ jsx("p", { className: HEAD_HINT, children: "\u041C\u0456\u0441\u0446\u044F, \u044F\u043A\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u0441\u043F\u0440\u0430\u0432\u0434\u0456 \u043C\u0430\u043B\u044E\u0454. \u041F\u043E\u043A\u0430\u0437\u0430\u043D\u0456 \u043B\u0438\u0448\u0435 \u0442\u0456, \u0449\u043E \u043D\u0430\u043B\u0435\u0436\u0430\u0442\u044C \u043E\u0431\u0440\u0430\u043D\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456." })
      ] }),
      hasPage ? /* @__PURE__ */ jsxs("p", { className: "shrink-0 text-[10px] tabular-nums text-pewter", children: [
        /* @__PURE__ */ jsx("span", { className: "font-extrabold text-white", children: drawn.length }),
        " \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456"
      ] }) : null
    ] }),
    /* @__PURE__ */ jsxs("div", { className: PANEL_BODY, children: [
      !hasPage ? /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("label", { htmlFor: searchId, className: LABEL, children: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435" }),
        /* @__PURE__ */ jsx(
          "input",
          {
            id: searchId,
            type: "text",
            disabled: true,
            readOnly: true,
            value: "",
            placeholder: "\u0421\u043F\u0435\u0440\u0448\u0443 \u043E\u0431\u0435\u0440\u0456\u0442\u044C \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u0432\u0438\u0449\u0435",
            className: `${FIELD} cursor-not-allowed`
          }
        ),
        /* @__PURE__ */ jsx("p", { className: HINT, children: "\u041C\u0456\u0441\u0446\u0435 \u043D\u0430\u043B\u0435\u0436\u0438\u0442\u044C \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456: \u0443 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456 \u2014 \u0441\u043C\u0443\u0433\u0438 \u043D\u0430\u0434 \u0442\u043E\u0432\u0430\u0440\u0430\u043C\u0438, \u0432 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u0456 \u2014 \u043F\u0456\u0434 \u043E\u043F\u0438\u0441\u043E\u043C. \u0429\u043E\u0439\u043D\u043E \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u043E\u0431\u0440\u0430\u043D\u043E, \u0442\u0443\u0442 \u0437\u2019\u044F\u0432\u043B\u044F\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u0457\u0457 \u043F\u043E\u0437\u0438\u0446\u0456\u0457." })
      ] }) : null,
      hasPage && !drawn.length ? /* @__PURE__ */ jsx("p", { className: NOTE_TEXT, children: "\u041D\u0430 \u0446\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0445 \u043C\u0456\u0441\u0446\u044C. \u041D\u043E\u0432\u0430 \u043F\u043E\u0437\u0438\u0446\u0456\u044F \u0437\u2019\u044F\u0432\u043B\u044F\u0454\u0442\u044C\u0441\u044F \u0442\u0443\u0442 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E, \u043A\u043E\u043B\u0438 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u043F\u043E\u0447\u0438\u043D\u0430\u0454 \u043C\u0430\u043B\u044E\u0432\u0430\u0442\u0438 \u0441\u043C\u0443\u0433\u0443." }) : null,
      drawn.length ? /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-baseline justify-between gap-x-2", children: [
          /* @__PURE__ */ jsx("label", { htmlFor: searchId, className: LABEL, children: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435" }),
          pageLine ? /* @__PURE__ */ jsxs("p", { className: "mb-0.5 min-w-0 truncate text-[10px] text-pewter", title: pageLine, children: [
            "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430: ",
            /* @__PURE__ */ jsx("span", { className: "font-semibold text-champagne", children: pageLine })
          ] }) : null
        ] }),
        showSearch ? /* @__PURE__ */ jsxs("div", { className: "relative", children: [
          /* @__PURE__ */ jsx(
            "span",
            {
              "aria-hidden": "true",
              className: "pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-pewter",
              children: /* @__PURE__ */ jsx(AdminIcon, { paths: ICONS.search, className: "h-3 w-3" })
            }
          ),
          /* @__PURE__ */ jsx(
            "input",
            {
              id: searchId,
              type: "search",
              value: query,
              onChange: (event) => setQuery(event.target.value),
              disabled,
              placeholder: `\u041F\u043E\u0448\u0443\u043A \u0441\u0435\u0440\u0435\u0434 ${drawn.length} \u043C\u0456\u0441\u0446\u044C \u0446\u0456\u0454\u0457 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438`,
              className: `${FIELD} pl-7`,
              "aria-controls": listId
            }
          )
        ] }) : null,
        /* @__PURE__ */ jsx(
          "ul",
          {
            id: listId,
            role: "radiogroup",
            "aria-label": "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u043C\u0456\u0441\u0446\u044F \u043E\u0431\u0440\u0430\u043D\u043E\u0457 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438",
            className: `${showSearch ? "mt-1.5" : ""} overflow-hidden rounded-lg border border-line-dark bg-graphite/30`,
            children: rows.map((slot) => {
              const active = String(slot.key) === chosenKey;
              const off = slotIsOff(slot);
              const holder = occupied[slot.key] || null;
              const where = text6(slot.positionLabel) || text6(slot.position) || "\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456";
              return /* @__PURE__ */ jsx("li", { className: "border-b border-line-dark/50 last:border-b-0", children: /* @__PURE__ */ jsxs(
                "button",
                {
                  type: "button",
                  role: "radio",
                  "aria-checked": active,
                  onClick: () => onSelect?.(slot.key),
                  disabled,
                  className: active ? ROW_ON : ROW_OFF,
                  children: [
                    active ? /* @__PURE__ */ jsx(
                      "span",
                      {
                        "aria-hidden": "true",
                        className: "absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-gold to-primary"
                      }
                    ) : null,
                    /* @__PURE__ */ jsxs("span", { className: "flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5", children: [
                      /* @__PURE__ */ jsx(
                        "span",
                        {
                          className: `min-w-0 flex-1 truncate text-[11.5px] font-semibold ${active ? "text-champagne" : "text-white"}`,
                          children: slot.name
                        }
                      ),
                      off ? /* @__PURE__ */ jsx("span", { className: CHIP_OFF, children: "\u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0435" }) : null,
                      holder ? /* @__PURE__ */ jsx(
                        "span",
                        {
                          className: CHIP_OFF,
                          title: `\u0417\u0430\u0440\u0430\u0437 \u0443 \u0446\u044C\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0431\u0430\u043D\u0435\u0440 \xAB${text6(
                            holder.title
                          ) || "\u0431\u0435\u0437 \u043D\u0430\u0437\u0432\u0438"}\xBB. \u0412 \u043E\u0434\u043D\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u043E\u0434\u0438\u043D \u0431\u0430\u043D\u0435\u0440.`,
                          children: "\u0437\u0430\u0439\u043D\u044F\u0442\u0435"
                        }
                      ) : null,
                      /* @__PURE__ */ jsx("span", { className: CHIP_QUIET, children: where })
                    ] }),
                    /* @__PURE__ */ jsxs("span", { className: "mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-[9.5px] leading-snug text-pewter/80", children: [
                      pageLine ? /* @__PURE__ */ jsx("span", { className: "min-w-0 max-w-[58%] truncate", title: pageLine, children: pageLine }) : null,
                      pageLine ? /* @__PURE__ */ jsx("span", { "aria-hidden": "true", className: "text-gold/60", children: "\xB7" }) : null,
                      /* @__PURE__ */ jsx(SizeChips, { slot })
                    ] }),
                    holder ? /* @__PURE__ */ jsxs("span", { className: "mt-0.5 block truncate text-[9.5px] leading-snug text-pewter/80", children: [
                      "\u0437\u0430\u0440\u0430\u0437 \u0442\u0443\u0442: ",
                      text6(holder.title) || "\u0431\u0430\u043D\u0435\u0440 \u0431\u0435\u0437 \u043D\u0430\u0437\u0432\u0438"
                    ] }) : null
                  ]
                }
              ) }, slot.key);
            })
          }
        ),
        !rows.length ? /* @__PURE__ */ jsxs("p", { className: NOTE_TEXT, children: [
          "\u0417\u0430 \u0437\u0430\u043F\u0438\u0442\u043E\u043C \xAB",
          query,
          "\xBB \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E \u0441\u0435\u0440\u0435\u0434 ",
          drawn.length,
          " \u043C\u0456\u0441\u0446\u044C \u0446\u0456\u0454\u0457 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438."
        ] }) : null,
        showSearch && rows.length && rows.length !== drawn.length ? /* @__PURE__ */ jsxs("p", { className: HINT, children: [
          "\u041F\u043E\u043A\u0430\u0437\u0430\u043D\u043E ",
          rows.length,
          " \u0456\u0437 ",
          drawn.length,
          " \u2014 ",
          query ? "\u0437\u0432\u0443\u0437\u044C\u0442\u0435 \u0430\u0431\u043E \u043E\u0447\u0438\u0441\u0442\u044C\u0442\u0435 \u043F\u043E\u0448\u0443\u043A" : ""
        ] }) : null
      ] }) : null,
      stale ? /* @__PURE__ */ jsxs("p", { className: WARN_TEXT, children: [
        "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0435 \u043C\u0456\u0441\u0446\u0435 \xAB",
        text6(draft?.slotKey),
        "\xBB \u0431\u0456\u043B\u044C\u0448\u0435 \u043D\u0435 \u043F\u0440\u043E\u043F\u043E\u043D\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0446\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456. \u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0456\u043D\u0448\u0435 \u2014 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u0442\u044C\u0441\u044F, \u0434\u043E\u043A\u0438 \u043C\u0456\u0441\u0446\u0435 \u043D\u0435 \u043D\u0430\u043B\u0435\u0436\u0438\u0442\u044C \u043E\u0431\u0440\u0430\u043D\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456."
      ] }) : null,
      error ? /* @__PURE__ */ jsx("p", { className: ERROR_TEXT, children: error }) : null,
      warning ? /* @__PURE__ */ jsx("p", { className: WARN_TEXT, children: warning }) : null,
      chosen && slotIsOff(chosen) ? /* @__PURE__ */ jsx("p", { className: WARN_TEXT, children: "\u0426\u0435 \u043C\u0456\u0441\u0446\u0435 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0435 \u0432 \u043F\u0430\u043D\u0435\u043B\u0456: \u0431\u0430\u043D\u0435\u0440 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u0442\u044C\u0441\u044F, \u0430\u043B\u0435 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043F\u0456\u0441\u043B\u044F \u0442\u043E\u0433\u043E, \u044F\u043A \u0432\u0438 \u0432\u0432\u0456\u043C\u043A\u043D\u0435\u0442\u0435 \u043C\u0456\u0441\u0446\u0435 \u0443 \u0432\u043A\u043B\u0430\u0434\u0446\u0456 \xAB\u041C\u0456\u0441\u0446\u044F \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F\xBB." }) : null,
      chosen && occupied[chosen.key] && !warning ? /* @__PURE__ */ jsx("p", { className: WARN_TEXT, children: placeTakenMessage(occupied[chosen.key]) }) : null,
      chosen ? /* @__PURE__ */ jsxs("p", { className: "mt-1.5 flex flex-wrap items-baseline gap-x-1.5 text-[10px] text-pewter", children: [
        /* @__PURE__ */ jsx("span", { className: CHIP_GOLD, children: "\u043E\u0431\u0440\u0430\u043D\u043E" }),
        /* @__PURE__ */ jsx("span", { className: "font-semibold text-white", children: chosen.name }),
        /* @__PURE__ */ jsxs("span", { children: [
          "\xB7 ",
          text6(chosen.positionLabel) || text6(chosen.position) || "\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456"
        ] }),
        pageLine ? /* @__PURE__ */ jsxs("span", { className: "truncate", children: [
          "\xB7 ",
          pageLine
        ] }) : null
      ] }) : null,
      undrawn.length ? /* @__PURE__ */ jsxs("p", { className: `${NOTE_TEXT} mt-1.5`, children: [
        /* @__PURE__ */ jsx("span", { className: "font-bold text-champagne", children: "\u041D\u0435 \u043F\u043E\u043A\u0430\u0437\u0430\u043D\u043E: " }),
        undrawn.map((slot) => slot.name).join(" \xB7 "),
        " \u2014 \u043C\u0456\u0441\u0446\u0435 \u0454 \u0432 \u0440\u0435\u0454\u0441\u0442\u0440\u0456, \u0430\u043B\u0435 \u0436\u043E\u0434\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u0439\u043E\u0433\u043E \u043F\u043E\u043A\u0438 \u043D\u0435 \u043C\u0430\u043B\u044E\u0454, \u0442\u043E\u0436 \u0431\u0430\u043D\u0435\u0440 \u0442\u0443\u0442 \u043D\u0435 \u0437\u2019\u044F\u0432\u0438\u0432\u0441\u044F \u0431."
      ] }) : null
    ] })
  ] });
}

// ../tmp/banner-slot-page-gCMYld/entry.jsx
import { jsx as jsx2 } from "react/jsx-runtime";
var { slots } = JSON.parse(readFileSync("/tmp/banner-slot-page-gCMYld/slots.json", "utf8"));
var draw = (props) => renderToStaticMarkup(
  /* @__PURE__ */ jsx2(MemoryRouter, { children: /* @__PURE__ */ jsx2(BannerSlotPicker, { slots, ...props }) })
);
export {
  draw,
  matchesQuery
};
