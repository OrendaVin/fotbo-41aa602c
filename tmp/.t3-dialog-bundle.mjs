// ../tmp/t3-dialog-cEJD1T/entry.jsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

// src/features/admin/bannerAds/BannerHistoryDialog.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

// src/services/api.js
var token = null;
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
var apiRequest = request;
var authHeader = () => headers(false);

// src/services/bannerFormApi.js
var BASE = "/banner-form";
function normalizeError(error) {
  const raw = String(error?.message || "");
  const statusMatch = raw.match(/\((\d{3})\)/);
  const status = Number(statusMatch?.[1] || 0);
  const jsonStart = raw.indexOf("{");
  let payload = null;
  if (jsonStart >= 0) {
    try {
      payload = JSON.parse(raw.slice(jsonStart));
    } catch {
      payload = null;
    }
  }
  const wrapped = new Error(
    payload?.error || (status === 401 ? "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u043F\u0430\u043D\u0435\u043B\u044C \u0449\u0435 \u0440\u0430\u0437." : /Failed to fetch|NetworkError/i.test(raw) ? "\u041D\u0435\u043C\u0430\u0454 \u0437\u0432\u2019\u044F\u0437\u043A\u0443 \u0456\u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C. \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0437\u2019\u0454\u0434\u043D\u0430\u043D\u043D\u044F \u0439 \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437." : "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0438\u043A\u043E\u043D\u0430\u0442\u0438 \u0437\u0430\u043F\u0438\u0442. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.")
  );
  wrapped.status = status;
  wrapped.fields = payload?.errors || {};
  wrapped.payload = payload;
  return wrapped;
}
async function call(path, options = {}) {
  try {
    return await apiRequest(`${BASE}${path}`, options);
  } catch (error) {
    throw normalizeError(error);
  }
}
var loadBannerHistory = (id) => call(`/banners/${encodeURIComponent(id)}/history`, { headers: authHeader() });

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

// src/lib/bannerSize.js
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
function pageTypeLabel(type) {
  return TYPE_BY_ID[String(type || "")]?.label || String(type || "\u2014");
}
var AD_AVAILABILITY = [
  { id: "open", label: "\u0414\u043E\u0441\u0442\u0443\u043F\u043D\u0430 \u0434\u043B\u044F \u0440\u0435\u043A\u043B\u0430\u043C\u0438", short: "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u0430", tone: "open" },
  { id: "hidden", label: "\u041F\u0440\u0438\u0445\u043E\u0432\u0430\u043D\u0430 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456", short: "\u041F\u0440\u0438\u0445\u043E\u0432\u0430\u043D\u0430", tone: "warn" },
  { id: "removed", label: "\u0412\u0438\u0434\u0430\u043B\u0435\u043D\u0430 \u0437 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443", short: "\u0412\u0438\u0434\u0430\u043B\u0435\u043D\u0430", tone: "closed" },
  { id: "closed", label: "\u0420\u0435\u043A\u043B\u0430\u043C\u0438 \u043D\u0435\u043C\u0430\u0454", short: "\u0417\u0430\u043A\u0440\u0438\u0442\u0430", tone: "closed" }
];
var AVAILABILITY_BY_ID = Object.fromEntries(AD_AVAILABILITY.map((item) => [item.id, item]));

// src/lib/bannerImageRules.js
var text = (value) => value == null ? "" : String(value).trim();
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
  const mime = text(value).toLowerCase();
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
function bannerStatusLabel(status, settings = null) {
  const key = String(status || "").trim();
  const override = settings?.statusLabels?.[key];
  if (String(override || "").trim()) return String(override).trim();
  if (key === ARCHIVED_STATUS) return BANNER_ARCHIVE_META.label;
  return STATUS_META[key]?.label || "\u041D\u0435\u0432\u0456\u0434\u043E\u043C\u043E";
}
function bannerStatusTone(status) {
  const key = String(status || "").trim();
  if (key === ARCHIVED_STATUS) return BANNER_ARCHIVE_META.tone;
  return STATUS_META[key]?.tone || "neutral";
}
function bannerStatusHint(status) {
  const key = String(status || "").trim();
  if (key === ARCHIVED_STATUS) return BANNER_ARCHIVE_META.hint;
  return STATUS_META[key]?.hint || "";
}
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
function bannerIntent(raw = {}) {
  const row = raw || {};
  const stored = text2(row.status).toLowerCase();
  if (INTENT_BY_STORED_STATUS[stored]) {
    if (row.enabled === false && INTENT_BY_STORED_STATUS[stored] === BANNER_INTENT.PUBLISHED) {
      return BANNER_INTENT.PAUSED;
    }
    return INTENT_BY_STORED_STATUS[stored];
  }
  if (row.enabled === false) return BANNER_INTENT.PAUSED;
  return BANNER_INTENT.PUBLISHED;
}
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
function bannerTimeLeft(row = {}, now = Date.now()) {
  const start = parseMoment(row.startsAt);
  const end = parseMoment(row.endsAt, { end: true });
  if (Number.isFinite(start) && now < start) {
    const ms = start - now;
    return { phase: "before", ms, days: Math.ceil(ms / DAY_MS), label: daysLabel(ms, "\u0434\u043E \u043F\u043E\u0447\u0430\u0442\u043A\u0443") };
  }
  if (Number.isFinite(end)) {
    const ms = Math.max(0, end - now);
    return {
      phase: ms > 0 ? "running" : "over",
      ms,
      days: Math.ceil(ms / DAY_MS),
      label: ms > 0 ? daysLabel(ms, "\u0434\u043E \u043A\u0456\u043D\u0446\u044F") : "\u0441\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432"
    };
  }
  return { phase: "open", ms: Infinity, days: 0, label: "\u0431\u0435\u0437 \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u043D\u044F \u0441\u0442\u0440\u043E\u043A\u0443" };
}
function daysLabel(ms, suffix) {
  const days = Math.ceil(ms / DAY_MS);
  if (days <= 0) {
    const hours = Math.max(1, Math.ceil(ms / (60 * 60 * 1e3)));
    return `${hours} \u0433\u043E\u0434 ${suffix}`;
  }
  const mod10 = days % 10;
  const mod100 = days % 100;
  const word = mod10 === 1 && mod100 !== 11 ? "\u0434\u0435\u043D\u044C" : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? "\u0434\u043D\u0456" : "\u0434\u043D\u0456\u0432";
  return `${days} ${word} ${suffix}`;
}
var FAMILY_PAGE_PREFIX = "type:";
var isFamilyPageId = (pageId) => text2(pageId).startsWith(FAMILY_PAGE_PREFIX);
function familyPageType(pageId) {
  return isFamilyPageId(pageId) ? text2(pageId).slice(FAMILY_PAGE_PREFIX.length) : "";
}
var PAGE_TYPE_IDS = new Set(PAGE_TYPES.map((type) => type.id));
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
var BANNER_ACTIONS = [
  {
    id: "prepare",
    label: "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0433\u043E\u0442\u043E\u0432\u043D\u0456\u0441\u0442\u044C",
    tone: "neutral",
    hint: "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u044F\u0454 \u0432\u0441\u0456 \u0443\u043C\u043E\u0432\u0438 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u0439 \u0437\u0430\u043F\u0438\u0441\u0443\u0454 \u0441\u0442\u0430\u043D \xAB\u0413\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457\xBB. \u041D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0431\u0430\u043D\u0435\u0440 \u0449\u0435 \u043D\u0435 \u0437\u2019\u044F\u0432\u043B\u044F\u0454\u0442\u044C\u0441\u044F."
  },
  {
    id: "publish",
    label: "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438",
    tone: "gold",
    hint: "\u0411\u0430\u043D\u0435\u0440 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u2014 \u043E\u0434\u0440\u0430\u0437\u0443 \u0430\u0431\u043E \u0437 \u0434\u0430\u0442\u0438 \u043F\u043E\u0447\u0430\u0442\u043A\u0443, \u044F\u043A\u0449\u043E \u0432\u043E\u043D\u0430 \u0432 \u043C\u0430\u0439\u0431\u0443\u0442\u043D\u044C\u043E\u043C\u0443."
  },
  { id: "pause", label: "\u041F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0438\u0442\u0438", tone: "warn", hint: "\u0417\u043D\u044F\u0442\u0438 \u0437 \u043F\u043E\u043A\u0430\u0437\u0443, \u043D\u0435 \u0432\u0442\u0440\u0430\u0447\u0430\u044E\u0447\u0438 \u043D\u0456\u0447\u043E\u0433\u043E." },
  { id: "resume", label: "\u0412\u0456\u0434\u043D\u043E\u0432\u0438\u0442\u0438", tone: "buy", hint: "\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u0431\u0430\u043D\u0435\u0440 \u043D\u0430 \u0441\u0430\u0439\u0442 \u0443 \u043C\u0435\u0436\u0430\u0445 \u0439\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0443." },
  {
    id: "unpublish",
    label: "\u0417\u043D\u044F\u0442\u0438 \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457",
    tone: "danger",
    hint: "\u0411\u0430\u043D\u0435\u0440 \u0431\u0456\u043B\u044C\u0448\u0435 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F. \u0414\u0430\u043D\u0456 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u043B\u0438\u0448\u0430\u044E\u0442\u044C\u0441\u044F."
  }
];
var bannerActionLabel = (action) => BANNER_ACTIONS.find((item) => item.id === text2(action))?.label || text2(action);
var ARCHIVED_STATUS = "archived";
function bannerIsArchived(raw = {}) {
  return Boolean(text2(raw?.archivedAt));
}
var BANNER_ARCHIVE_META = {
  id: ARCHIVED_STATUS,
  label: "\u0412 \u0430\u0440\u0445\u0456\u0432\u0456",
  tone: "neutral",
  hint: "\u041F\u0440\u0438\u0431\u0440\u0430\u043D\u043E \u0437\u0456 \u0441\u043F\u0438\u0441\u043A\u0443 \u0439 \u0437 \u0441\u0430\u0439\u0442\u0443. \u0414\u0430\u043D\u0456, \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F, \u043E\u043F\u043B\u0430\u0442\u0438 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456."
};
function text2(value) {
  return value == null ? "" : String(value).trim();
}

// src/lib/adBanners.js
var DAY = 24 * 60 * 60 * 1e3;
var STOREFRONT_STATUS = {
  [BANNER_STATUS.ACTIVE]: "active",
  [BANNER_STATUS.SCHEDULED]: "scheduled",
  [BANNER_STATUS.EXPIRED]: "expired"
};

// src/lib/format.js
var ONLINE_WINDOW_MS = 2 * 60 * 1e3;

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

// src/lib/productBanner.js
var DAY2 = 24 * 60 * 60 * 1e3;

// src/lib/bannerOrder.js
var DAY3 = 24 * 60 * 60 * 1e3;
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
function bannerOrderPaymentState(order) {
  const record = order || {};
  if (record.paidAt) return "paid";
  if (record.status === "rejected") return "rejected";
  if (record.claim?.at) return "review";
  return "unpaid";
}

// src/lib/bannerPayment.js
var text3 = (value) => value == null ? "" : String(value).trim();
var BANNER_PAYMENT_STATE = {
  PAID: "paid",
  REVIEW: "review",
  UNPAID: "unpaid",
  REJECTED: "rejected",
  UNKNOWN: "unknown",
  NO_RECORD: "no-record"
};
var PAYMENT_LABELS = {
  [BANNER_PAYMENT_STATE.PAID]: "\u041E\u043F\u043B\u0430\u0442\u0443 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E",
  [BANNER_PAYMENT_STATE.REVIEW]: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0449\u0435 \u043D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0446\u0456",
  [BANNER_PAYMENT_STATE.UNPAID]: "\u041E\u043F\u043B\u0430\u0442\u0443 \u043D\u0435 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E",
  [BANNER_PAYMENT_STATE.REJECTED]: "\u041E\u043F\u043B\u0430\u0442\u0443 \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E",
  [BANNER_PAYMENT_STATE.UNKNOWN]: "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u043E\u043F\u043B\u0430\u0442\u0438 \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E",
  [BANNER_PAYMENT_STATE.NO_RECORD]: "\u041E\u043F\u043B\u0430\u0442\u0443 \u043D\u0435 \u0437\u0430\u0444\u0456\u043A\u0441\u043E\u0432\u0430\u043D\u043E \u0432 \u0437\u0430\u043F\u0438\u0441\u0456 \u0431\u0430\u043D\u0435\u0440\u0430"
};
var PAYMENT_REASONS = {
  [BANNER_PAYMENT_STATE.REVIEW]: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0449\u0435 \u043D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0446\u0456 \u2014 \u0431\u0430\u043D\u0435\u0440 \u0432\u0438\u0439\u0434\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442 \u043F\u0456\u0441\u043B\u044F \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043D\u044F \u043E\u043F\u043B\u0430\u0442\u0438.",
  [BANNER_PAYMENT_STATE.UNPAID]: "\u041E\u043F\u043B\u0430\u0442\u0443 \u043D\u0435 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E \u2014 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F, \u043F\u043E\u043A\u0438 \u043D\u0435 \u043D\u0430\u0434\u0456\u0439\u0434\u0443\u0442\u044C \u0433\u0440\u043E\u0448\u0456.",
  [BANNER_PAYMENT_STATE.REJECTED]: "\u041E\u043F\u043B\u0430\u0442\u0443 \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043E \u2014 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F.",
  [BANNER_PAYMENT_STATE.UNKNOWN]: "\u0423 \u0431\u0430\u043D\u0435\u0440\u0456 \u0432\u043A\u0430\u0437\u0430\u043D\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u043E\u043F\u043B\u0430\u0442\u0438, \u044F\u043A\u043E\u0433\u043E \u043D\u0435\u043C\u0430\u0454 \u0432 \u0431\u0430\u0437\u0456 \u2014 \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0439\u043E\u0433\u043E \u043D\u0435 \u043C\u043E\u0436\u043D\u0430, \u043F\u043E\u043A\u0438 \u043E\u043F\u043B\u0430\u0442\u0430 \u043D\u0435 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u0430."
};
var PAID_STORED = /* @__PURE__ */ new Set(["paid", "confirmed", "success", "succeeded", "completed"]);
var REVIEW_STORED = /* @__PURE__ */ new Set(["review", "pending", "checking", "claimed", "on_review"]);
var REJECTED_STORED = /* @__PURE__ */ new Set(["rejected", "cancelled", "canceled", "failed", "refunded", "declined"]);
var UNPAID_STORED = /* @__PURE__ */ new Set(["unpaid", "new", "created", "awaiting_payment", "pending_payment"]);
function paymentStateOfWord(value) {
  const word = text3(value).toLowerCase();
  if (!word) return "";
  if (PAID_STORED.has(word)) return BANNER_PAYMENT_STATE.PAID;
  if (REVIEW_STORED.has(word)) return BANNER_PAYMENT_STATE.REVIEW;
  if (REJECTED_STORED.has(word)) return BANNER_PAYMENT_STATE.REJECTED;
  if (UNPAID_STORED.has(word)) return BANNER_PAYMENT_STATE.UNPAID;
  return "";
}
function orderOfBanner(row = {}, { orders = [], adOrders = [] } = {}) {
  const ref = text3(row.orderId || row.bannerOrderId || row.paymentId);
  const bannerId = text3(row.id);
  const pools = [
    { list: Array.isArray(orders) ? orders : [], kind: "banner" },
    { list: Array.isArray(adOrders) ? adOrders : [], kind: "ad" }
  ];
  for (const pool of pools) {
    const found = pool.list.find((order) => {
      if (!order || typeof order !== "object") return false;
      if (ref) {
        const keys = [order.id, order.orderNumber, order.number];
        if (keys.some((key) => text3(key) && text3(key) === ref)) return true;
      }
      return Boolean(bannerId) && text3(order.bannerId) === bannerId;
    });
    if (found) return { order: found, kind: pool.kind };
  }
  return null;
}
function bannerPaymentVerdict(row = {}, { orders = [], adOrders = [] } = {}) {
  const banner = row && typeof row === "object" ? row : {};
  const linked = orderOfBanner(banner, { orders, adOrders });
  const orderRef = text3(banner.orderId || banner.bannerOrderId || banner.paymentId);
  let state = "";
  let order = null;
  if (linked) {
    order = linked.order;
    state = linked.kind === "banner" ? bannerOrderPaymentState(linked.order) : paymentStateOfWord(linked.order?.paymentStatus) || (text3(linked.order?.paidAt) ? BANNER_PAYMENT_STATE.PAID : BANNER_PAYMENT_STATE.UNPAID);
    if (linked.kind === "banner" && text3(linked.order?.status) === "cancelled") {
      state = BANNER_PAYMENT_STATE.REJECTED;
    }
  } else {
    const stored = paymentStateOfWord(banner.paymentStatus);
    if (stored) state = stored;
    else if (banner.paid === true || text3(banner.paidAt)) state = BANNER_PAYMENT_STATE.PAID;
    else if (banner.paid === false) state = BANNER_PAYMENT_STATE.UNPAID;
    else if (orderRef) state = BANNER_PAYMENT_STATE.UNKNOWN;
    else state = BANNER_PAYMENT_STATE.NO_RECORD;
  }
  const blocked = state !== BANNER_PAYMENT_STATE.PAID && state !== BANNER_PAYMENT_STATE.NO_RECORD;
  return {
    state,
    blocked,
    label: PAYMENT_LABELS[state] || "",
    reason: PAYMENT_REASONS[state] || "",
    orderId: text3(order?.id) || orderRef,
    order: order || null
  };
}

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

// src/lib/adSlotRegistry.js
var SLOT_POSITIONS = [
  {
    id: "under-header",
    label: "\u041F\u0456\u0434 \u0448\u0430\u043F\u043A\u043E\u044E",
    hint: "\u041E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0434 \u0448\u0430\u043F\u043A\u043E\u044E \u0441\u0430\u0439\u0442\u0443, \u043D\u0430\u0434 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u043C \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438."
  },
  {
    id: "after-hero",
    label: "\u041F\u0456\u0434 \u043F\u0435\u0440\u0448\u0438\u043C \u0435\u043A\u0440\u0430\u043D\u043E\u043C",
    hint: "\u041F\u0456\u0441\u043B\u044F \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0433\u043E \u0431\u0430\u043D\u0435\u0440\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u2014 \u043F\u0435\u0440\u0448\u0435, \u0449\u043E \u0431\u0430\u0447\u0438\u0442\u044C \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447, \u043A\u043E\u043B\u0438 \u043F\u0440\u043E\u043A\u0440\u0443\u0442\u0438\u0432 \u0435\u043A\u0440\u0430\u043D."
  },
  {
    id: "above-content",
    label: "\u041D\u0430\u0434 \u0441\u043F\u0438\u0441\u043A\u043E\u043C",
    hint: "\u041C\u0456\u0436 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u043C \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0442\u0430 \u0441\u0456\u0442\u043A\u043E\u044E \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C."
  },
  {
    id: "in-content",
    label: "\u041C\u0456\u0436 \u0431\u043B\u043E\u043A\u0430\u043C\u0438",
    hint: "\u041C\u0456\u0436 \u0434\u0432\u043E\u043C\u0430 \u0441\u043C\u0443\u0433\u0430\u043C\u0438 \u0432\u043C\u0456\u0441\u0442\u0443 \u2014 \u043A\u043E\u043B\u0438 \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447 \u0443\u0436\u0435 \u043F\u043E\u0431\u0430\u0447\u0438\u0432 \u043F\u0435\u0440\u0448\u0456 \u043A\u0430\u0440\u0442\u043A\u0438."
  },
  {
    id: "in-grid",
    label: "\u0423\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0456 \u0441\u0456\u0442\u043A\u0438",
    hint: "\u0421\u043C\u0443\u0433\u0430, \u0432\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u0430 \u043C\u0456\u0436 \u043A\u0430\u0440\u0442\u043A\u0430\u043C\u0438 \u0441\u043F\u0438\u0441\u043A\u0443 \u2014 \u043F\u0456\u0441\u043B\u044F \u043F\u0435\u0440\u0448\u043E\u0433\u043E \u0440\u044F\u0434\u0443."
  },
  {
    id: "inside-listing",
    label: "\u0423\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
    hint: "\u041F\u0456\u0434 \u043E\u043F\u0438\u0441\u043E\u043C \u0442\u043E\u0432\u0430\u0440\u0443, \u043F\u0435\u0440\u0435\u0434 \u0431\u043B\u043E\u043A\u043E\u043C \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044F."
  },
  {
    id: "sidebar",
    label: "\u0411\u0456\u0447\u043D\u0430 \u043A\u043E\u043B\u043E\u043D\u043A\u0430",
    hint: "\u0412\u0443\u0437\u044C\u043A\u0430 \u0440\u0435\u0439\u043A\u0430 \u0432 \u043F\u043E\u043B\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u2014 \u043B\u0438\u0448\u0435 \u043D\u0430 \u0448\u0438\u0440\u043E\u043A\u0438\u0445 \u0435\u043A\u0440\u0430\u043D\u0430\u0445."
  },
  {
    id: "bottom",
    label: "\u041D\u0430\u043F\u0440\u0438\u043A\u0456\u043D\u0446\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438",
    hint: "\u041E\u0441\u0442\u0430\u043D\u043D\u044F \u0441\u043C\u0443\u0433\u0430 \u043F\u0435\u0440\u0435\u0434 \u043F\u0456\u0434\u0432\u0430\u043B\u043E\u043C \u0441\u0430\u0439\u0442\u0443."
  }
];
var POSITION_BY_ID = Object.fromEntries(SLOT_POSITIONS.map((item) => [item.id, item]));
var SLOT_STATUS = [
  { id: "active", label: "\u0410\u043A\u0442\u0438\u0432\u043D\u0435", hint: "\u0411\u0430\u043D\u0435\u0440 \u0446\u044C\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456." },
  {
    id: "disabled",
    label: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u0435",
    hint: "\u041C\u0456\u0441\u0446\u0435 \u043B\u0438\u0448\u0430\u0454\u0442\u044C\u0441\u044F \u0432 \u043F\u0430\u043D\u0435\u043B\u0456 \u0437 \u0443\u0441\u0456\u0454\u044E \u0456\u0441\u0442\u043E\u0440\u0456\u0454\u044E, \u0430\u043B\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u043D\u0435\u043C\u0430\u0454."
  }
];
var STATUS_BY_ID = Object.fromEntries(SLOT_STATUS.map((item) => [item.id, item]));
var GLOBAL_PAGE_TYPE = {
  id: "global",
  label: "\u0423\u0441\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438",
  hint: "\u041C\u0456\u0441\u0446\u0435 \u0436\u0438\u0432\u0435 \u0432 \u043F\u043E\u043B\u0456 \u043A\u043E\u0436\u043D\u043E\u0457 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0441\u0430\u0439\u0442\u0443."
};
var SLOT_PAGE_TYPES = [
  ...PAGE_TYPES.filter((type) => type.ad !== false).map(({ id, label, hint }) => ({
    id,
    label,
    hint
  })),
  GLOBAL_PAGE_TYPE
];
var PAGE_TYPE_BY_ID = Object.fromEntries(SLOT_PAGE_TYPES.map((type) => [type.id, type]));
var SLOT_TEMPLATES = [
  {
    key: "home_top",
    name: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u2014 \u043F\u0456\u0434 \u0431\u0430\u043D\u0435\u0440\u043E\u043C",
    description: "\u0428\u0438\u0440\u043E\u043A\u0430 \u0441\u043C\u0443\u0433\u0430 \u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0434 \u043F\u0435\u0440\u0448\u0438\u043C \u0435\u043A\u0440\u0430\u043D\u043E\u043C, \u043D\u0430\u0434 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u044F\u043C\u0438. \u041D\u0430\u0439\u043F\u043E\u043C\u0456\u0442\u043D\u0456\u0448\u0435 \u043C\u0456\u0441\u0446\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456.",
    pageTypes: ["home"],
    placement: "home",
    position: "after-hero",
    maxWidth: 1240,
    ratio: "6/1",
    minHeight: 64,
    sortOrder: 10
  },
  {
    key: "home_mid",
    name: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u2014 \u0443\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438",
    description: "\u0414\u0440\u0443\u0433\u0430 \u0441\u043C\u0443\u0433\u0430 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439: \u043C\u0456\u0436 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u043E\u043C \u0456 \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430\u043C\u0438. \u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043F\u0456\u0441\u043B\u044F \u0442\u043E\u0433\u043E, \u044F\u043A \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447 \u043F\u043E\u0431\u0430\u0447\u0438\u0432 \u0442\u043E\u0432\u0430\u0440\u0438.",
    pageTypes: ["home"],
    placement: "home",
    position: "in-content",
    maxWidth: 1240,
    ratio: "6/1",
    minHeight: 64,
    sortOrder: 20
  },
  {
    key: "home_bottom",
    name: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u2014 \u043D\u0430\u043F\u0440\u0438\u043A\u0456\u043D\u0446\u0456",
    description: "\u0421\u043C\u0443\u0433\u0430 \u043F\u0435\u0440\u0435\u0434 \u0441\u043C\u0443\u0433\u043E\u044E \u0437\u0432\u2019\u044F\u0437\u043A\u0443 \u0439 \u043F\u0456\u0434\u0432\u0430\u043B\u043E\u043C: \u0457\u0457 \u0431\u0430\u0447\u0438\u0442\u044C \u0442\u043E\u0439, \u0445\u0442\u043E \u0434\u043E\u0447\u0438\u0442\u0430\u0432 \u0433\u043E\u043B\u043E\u0432\u043D\u0443 \u0434\u043E \u043A\u0456\u043D\u0446\u044F.",
    pageTypes: ["home"],
    placement: "home",
    position: "bottom",
    maxWidth: 1240,
    ratio: "8/1",
    minHeight: 56,
    sortOrder: 30
  },
  {
    key: "catalog",
    name: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u2014 \u043D\u0430\u0434 \u0442\u043E\u0432\u0430\u0440\u0430\u043C\u0438",
    description: "\u0421\u043C\u0443\u0433\u0430 \u043D\u0430\u0434 \u0441\u0456\u0442\u043A\u043E\u044E \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443. \u0407\u0457 \u0431\u0430\u0447\u0430\u0442\u044C \u0442\u0456, \u0445\u0442\u043E \u0432\u0436\u0435 \u0448\u0443\u043A\u0430\u0454 \u043A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u0443 \u0440\u0456\u0447 \u2014 \u0456 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456, \u0456 \u0432 \u0440\u043E\u0437\u0434\u0456\u043B\u0456, \u0456 \u0432 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u0430\u0445 \u043F\u043E\u0448\u0443\u043A\u0443.",
    pageTypes: ["catalog", "category", "subcategory", "search"],
    placement: "catalog",
    position: "above-content",
    maxWidth: 1240,
    ratio: "8/1",
    minHeight: 56,
    sortOrder: 40
  },
  {
    key: "catalog_grid",
    name: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u2014 \u0443\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0456 \u0441\u0456\u0442\u043A\u0438",
    description: "\u0421\u043C\u0443\u0433\u0430 \u043C\u0456\u0436 \u043A\u0430\u0440\u0442\u043A\u0430\u043C\u0438: \u0432\u0441\u0442\u0430\u0432\u043B\u044F\u0454\u0442\u044C\u0441\u044F \u043F\u0456\u0441\u043B\u044F \u043F\u0435\u0440\u0448\u043E\u0433\u043E \u0440\u044F\u0434\u0443 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C, \u0442\u043E\u043C\u0443 \u043D\u0435 \u0432\u0456\u0434\u0441\u0443\u0432\u0430\u0454 \u0441\u043F\u0438\u0441\u043E\u043A \u0456 \u043D\u0435 \u0440\u0432\u0435 \u0441\u0456\u0442\u043A\u0443.",
    pageTypes: ["catalog", "category", "subcategory", "search"],
    placement: "catalog",
    position: "in-grid",
    maxWidth: 600,
    ratio: "4/1",
    minHeight: 48,
    sortOrder: 50
  },
  {
    key: "catalog_bottom",
    name: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u2014 \u043D\u0430\u043F\u0440\u0438\u043A\u0456\u043D\u0446\u0456 \u0441\u043F\u0438\u0441\u043A\u0443",
    description: "\u0421\u043C\u0443\u0433\u0430 \u043F\u0456\u0434 \u043E\u0441\u0442\u0430\u043D\u043D\u0456\u043C \u0440\u044F\u0434\u043E\u043C \u043A\u0430\u0440\u0442\u043E\u043A, \u043F\u0435\u0440\u0435\u0434 \u043F\u0456\u0434\u0432\u0430\u043B\u043E\u043C \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443.",
    pageTypes: ["catalog", "category", "subcategory", "search"],
    placement: "catalog",
    position: "bottom",
    maxWidth: 1240,
    ratio: "8/1",
    minHeight: 56,
    sortOrder: 60
  },
  {
    key: "listing_inline",
    name: "\u041E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u2014 \u043F\u0456\u0434 \u043E\u043F\u0438\u0441\u043E\u043C",
    description: "\u0421\u043C\u0443\u0433\u0430 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u0442\u043E\u0432\u0430\u0440\u0443: \u043F\u0456\u0434 \u043E\u043F\u0438\u0441\u043E\u043C \u0456 \u0445\u0430\u0440\u0430\u043A\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043A\u0430\u043C\u0438, \u043F\u0435\u0440\u0435\u0434 \u0431\u043B\u043E\u043A\u043E\u043C \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044F. \u041D\u0435 \u043F\u0435\u0440\u0435\u043A\u0440\u0438\u0432\u0430\u0454 \u043D\u0456 \u0446\u0456\u043D\u0443, \u043D\u0456 \u043A\u043D\u043E\u043F\u043A\u0443 \u043F\u043E\u043A\u0443\u043F\u043A\u0438.",
    pageTypes: ["listing"],
    placement: "listing",
    position: "inside-listing",
    maxWidth: 760,
    ratio: "5/1",
    minHeight: 48,
    sortOrder: 70
  },
  {
    key: "sidebar",
    name: "\u041F\u043E\u043B\u044F \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u2014 \u0432\u0443\u0437\u044C\u043A\u0430 \u0440\u0435\u0439\u043A\u0430",
    description: "\u0412\u0435\u0440\u0442\u0438\u043A\u0430\u043B\u044C\u043D\u0438\u0439 \u0431\u0430\u043D\u0435\u0440 \u0443 \u043F\u043E\u043B\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438. \u0417\u2019\u044F\u0432\u043B\u044F\u0454\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u043D\u0430 \u0448\u0438\u0440\u043E\u043A\u0438\u0445 \u0435\u043A\u0440\u0430\u043D\u0430\u0445 (\u0432\u0456\u0434 1560px), \u0442\u043E\u043C\u0443 \u043D\u0435 \u0442\u0438\u0441\u043D\u0435 \u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0438.",
    pageTypes: ["global"],
    placement: "rails",
    position: "sidebar",
    maxWidth: 240,
    ratio: "1/3",
    minHeight: 400,
    mobile: false,
    sortOrder: 80
  },
  {
    key: "shop_top",
    name: "\u041C\u0430\u0433\u0430\u0437\u0438\u043D\u0438 \u2014 \u043F\u0456\u0434 \u0448\u0430\u043F\u043A\u043E\u044E",
    description: "\u0421\u043C\u0443\u0433\u0430 \u043F\u0456\u0434 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u043C \u0434\u043E\u0432\u0456\u0434\u043D\u0438\u043A\u0430 \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0456\u0432 \u0456 \u043F\u0456\u0434 \u0448\u0430\u043F\u043A\u043E\u044E \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044F \u2014 \u043D\u0430\u0434 \u0439\u043E\u0433\u043E \u0442\u043E\u0432\u0430\u0440\u0430\u043C\u0438.",
    pageTypes: ["seller", "shop"],
    placement: "shop",
    position: "under-header",
    maxWidth: 1240,
    ratio: "8/1",
    minHeight: 56,
    sortOrder: 90
  },
  {
    key: "shop_bottom",
    name: "\u041C\u0430\u0433\u0430\u0437\u0438\u043D\u0438 \u2014 \u043D\u0430\u043F\u0440\u0438\u043A\u0456\u043D\u0446\u0456",
    description: "\u0421\u043C\u0443\u0433\u0430 \u043F\u0456\u0434 \u0442\u043E\u0432\u0430\u0440\u0430\u043C\u0438 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044F, \u043F\u0435\u0440\u0435\u0434 \u043F\u0456\u0434\u0432\u0430\u043B\u043E\u043C \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438.",
    pageTypes: ["seller", "shop"],
    placement: "shop",
    position: "bottom",
    maxWidth: 1240,
    ratio: "8/1",
    minHeight: 56,
    sortOrder: 100
  },
  {
    key: "content_top",
    name: "\u0406\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0456\u0439\u043D\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u2014 \u043F\u0456\u0434 \u0448\u0430\u043F\u043A\u043E\u044E",
    description: "\u0421\u043C\u0443\u0433\u0430 \u043D\u0430\u0434 \u0441\u0442\u0430\u0442\u0442\u0435\u044E, \u0432\u0430\u043A\u0430\u043D\u0441\u0456\u0454\u044E, \u0442\u0430\u0440\u0438\u0444\u043E\u043C \u0447\u0438 \u043F\u0438\u0442\u0430\u043D\u043D\u044F\u043C \u2014 \u043F\u0456\u0434 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u043E\u043C \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438, \u043D\u0430\u0434 \u0442\u0435\u043A\u0441\u0442\u043E\u043C.",
    pageTypes: ["content", "jobs"],
    placement: "content",
    position: "under-header",
    maxWidth: 1240,
    ratio: "8/1",
    minHeight: 56,
    sortOrder: 110
  },
  {
    key: "content_bottom",
    name: "\u0406\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0456\u0439\u043D\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u2014 \u043D\u0430\u043F\u0440\u0438\u043A\u0456\u043D\u0446\u0456",
    description: "\u0421\u043C\u0443\u0433\u0430 \u043F\u0456\u0434 \u0442\u0435\u043A\u0441\u0442\u043E\u043C \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438, \u043F\u0435\u0440\u0435\u0434 \u043F\u0456\u0434\u0432\u0430\u043B\u043E\u043C \u0441\u0430\u0439\u0442\u0443.",
    pageTypes: ["content", "jobs"],
    placement: "content",
    position: "bottom",
    maxWidth: 1240,
    ratio: "8/1",
    minHeight: 56,
    sortOrder: 120
  }
];
var AD_SLOT_KEYS = SLOT_TEMPLATES.map((template) => template.key);
var TEMPLATE_BY_KEY = Object.fromEntries(SLOT_TEMPLATES.map((template) => [template.key, template]));
var SLOT_PLACEMENTS = [
  { id: "home", label: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430" },
  { id: "catalog", label: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433" },
  { id: "listing", label: "\u041E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F" },
  { id: "shop", label: "\u041C\u0430\u0433\u0430\u0437\u0438\u043D\u0438" },
  { id: "content", label: "\u0406\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0456\u0439\u043D\u0456" },
  { id: "rails", label: "\u041F\u043E\u043B\u044F \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438" }
];
var PLACEMENT_BY_ID = Object.fromEntries(SLOT_PLACEMENTS.map((page) => [page.id, page]));

// src/lib/adPromotions.js
var AD_PROMOTION_TIMEZONE = "Europe/Kyiv";
var clean = (value) => String(value ?? "").trim();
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
  const raw = clean(local);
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

// src/lib/bannerLifecycle.js
var text4 = (value) => value == null ? "" : String(value).trim();
var DAY_MS4 = 24 * 60 * 60 * 1e3;
function nextCalendarDay(day) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return "";
  const moved = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1));
  const pad = (number) => String(number).padStart(2, "0");
  return `${moved.getUTCFullYear()}-${pad(moved.getUTCMonth() + 1)}-${pad(moved.getUTCDate())}`;
}
function kyivDayStartMs(day) {
  const iso = kyivLocalToIso(`${day}T00:00`);
  const ms = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(ms) ? ms : NaN;
}
function kyivMomentMs(value, { end = false } = {}) {
  if (value == null || value === "") return NaN;
  if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
  const raw = String(value).trim();
  if (!raw) return NaN;
  const dayOnly = /^(\d{4}-\d{2}-\d{2})$/.exec(raw);
  if (dayOnly) {
    const start = kyivDayStartMs(dayOnly[1]);
    if (!Number.isFinite(start)) return NaN;
    if (!end) return start;
    const after = kyivDayStartMs(nextCalendarDay(dayOnly[1]));
    return Number.isFinite(after) ? after - 1 : start + DAY_MS4 - 1;
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(raw)) {
    const iso = kyivLocalToIso(raw);
    return iso ? Date.parse(iso) : NaN;
  }
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : NaN;
}
function bannerWindow(row = {}) {
  const startsAt = text4(row?.startsAt);
  const endsAt = text4(row?.endsAt);
  const startMs = kyivMomentMs(startsAt);
  const endMs = kyivMomentMs(endsAt, { end: true });
  const hasStart = Number.isFinite(startMs);
  const hasEnd = Number.isFinite(endMs);
  return {
    startsAt,
    endsAt,
    startMs: hasStart ? startMs : NaN,
    endMs: hasEnd ? endMs : NaN,
    hasStart,
    hasEnd,
    startKey: hasStart ? new Date(startMs).toISOString() : "open",
    endKey: hasEnd ? new Date(endMs).toISOString() : "",
    // A date that is PRESENT but unreadable is a broken window, not an open one.
    broken: Boolean(startsAt) && !hasStart || Boolean(endsAt) && !hasEnd,
    inverted: hasStart && hasEnd && endMs <= startMs
  };
}
function bannerPaidWindow(row = {}, { orders = [], adOrders = [] } = {}) {
  const verdict = bannerPaymentVerdict(row, { orders, adOrders });
  const order = verdict.order;
  if (!order) return null;
  const startMs = kyivMomentMs(order.startsAt);
  const endMs = kyivMomentMs(order.endsAt, { end: true });
  if (!Number.isFinite(startMs) && !Number.isFinite(endMs)) return null;
  return {
    orderId: text4(order.id),
    orderNumber: text4(order.orderNumber || order.number),
    paid: verdict.state === "paid",
    startMs: Number.isFinite(startMs) ? startMs : NaN,
    endMs: Number.isFinite(endMs) ? endMs : NaN
  };
}
function effectiveBannerWindow(window, paid = null) {
  const strict = paid && paid.paid === true ? paid : null;
  const startCandidates = [window.hasStart ? window.startMs : NaN, strict && Number.isFinite(strict.startMs) ? strict.startMs : NaN].filter((ms) => Number.isFinite(ms));
  const endCandidates = [window.hasEnd ? window.endMs : NaN, strict && Number.isFinite(strict.endMs) ? strict.endMs : NaN].filter((ms) => Number.isFinite(ms));
  const startMs = startCandidates.length ? Math.max(...startCandidates) : NaN;
  const endMs = endCandidates.length ? Math.min(...endCandidates) : NaN;
  const clampedByPaid = Boolean(strict) && (Number.isFinite(strict.endMs) && window.hasEnd && strict.endMs < window.endMs || !window.hasEnd && Number.isFinite(strict.endMs));
  const clampedStartByPaid = Boolean(strict) && (Number.isFinite(strict.startMs) && window.hasStart && strict.startMs > window.startMs || !window.hasStart && Number.isFinite(strict.startMs));
  return {
    startMs,
    endMs,
    hasStart: Number.isFinite(startMs),
    hasEnd: Number.isFinite(endMs),
    startKey: Number.isFinite(startMs) ? new Date(startMs).toISOString() : "open",
    endKey: Number.isFinite(endMs) ? new Date(endMs).toISOString() : "",
    clampedByPaid,
    clampedStartByPaid
  };
}
function paidWindowOf(row = {}, options = {}) {
  const source = row && typeof row === "object" ? row : {};
  const { orders, adOrders } = options || {};
  if (Array.isArray(orders) || Array.isArray(adOrders)) {
    return bannerPaidWindow(source, { orders: orders || [], adOrders: adOrders || [] });
  }
  const stamped = source?.lifecycle?.paidWindow;
  if (!stamped || typeof stamped !== "object") return null;
  const startMs = Number(stamped.startMs);
  const endMs = Number(stamped.endMs);
  if (!Number.isFinite(startMs) && !Number.isFinite(endMs)) return null;
  return {
    orderId: text4(stamped.orderId),
    orderNumber: text4(stamped.orderNumber),
    paid: stamped.paid === true,
    startMs: Number.isFinite(startMs) ? startMs : NaN,
    endMs: Number.isFinite(endMs) ? endMs : NaN,
    stamped: true
  };
}
function statusOverWindow({ archived, intent, effective, now }) {
  if (archived) return ARCHIVED_STATUS;
  if (intent === BANNER_INTENT.DRAFT) return BANNER_STATUS.DRAFT;
  if (intent === BANNER_INTENT.READY) return BANNER_STATUS.READY;
  if (intent === BANNER_INTENT.PAUSED) return BANNER_STATUS.PAUSED;
  if (intent === BANNER_INTENT.UNPUBLISHED) return BANNER_STATUS.UNPUBLISHED;
  if (effective.hasStart && now < effective.startMs) return BANNER_STATUS.SCHEDULED;
  if (effective.hasEnd && now > effective.endMs) return BANNER_STATUS.EXPIRED;
  return BANNER_STATUS.ACTIVE;
}
function bannerLiveStatus(row = {}, options = {}) {
  const source = row && typeof row === "object" ? row : {};
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  return statusOverWindow({
    archived: bannerIsArchived(source),
    intent: bannerIntent(source),
    effective: effectiveBannerWindow(bannerWindow(source), paidWindowOf(source, options)),
    now
  });
}
function bannerListLiveStatus(row = {}, now = Date.now()) {
  const source = row && typeof row === "object" ? row : {};
  if (bannerIsArchived(source)) return ARCHIVED_STATUS;
  return bannerLiveStatus(source, { now });
}

// src/features/admin/bannerAds/bannerAdsUi.js
var PANEL = "rounded-xl border border-line-dark bg-dark text-white";
var PANEL_HEAD = "flex flex-wrap items-start justify-between gap-2 border-b border-line-dark bg-gradient-to-r from-graphite via-graphite/60 to-dark px-3 py-2";
var EYEBROW = "text-[10px] font-extrabold uppercase tracking-[0.16em] text-gold";
var HEAD_TITLE = "mt-0.5 font-serif text-[13.5px] font-extrabold tracking-tight text-white";
var PANEL_BODY = "px-3 py-2.5";
var CHIP = "inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-[2px] text-[9.5px] font-bold uppercase tracking-[0.08em]";
var CHIP_GOLD = `${CHIP} border-gold/50 bg-gold/10 text-gold`;
var CHIP_QUIET = `${CHIP} border-line-dark bg-graphite text-pewter`;
var CHIP_OFF = `${CHIP} border-line-dark bg-graphite/60 text-pewter/70`;
var TAB = "inline-flex items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition";
var TAB_ON = `${TAB} border-gold/60 bg-gold/15 text-gold`;
var TAB_OFF = `${TAB} border-line-dark bg-dark text-pewter hover:border-gold/40 hover:text-champagne`;
var BTN_GHOST = "inline-flex items-center gap-1 rounded-lg border border-line-dark px-2 py-1 text-[10.5px] font-bold text-pewter transition-colors hover:border-gold/40 hover:text-champagne disabled:cursor-not-allowed disabled:opacity-50";
var ROW = "relative w-full border-b border-line-dark/70 px-2.5 py-1.5 text-left transition-colors last:border-b-0";
var ROW_ON = `${ROW} bg-gold/[0.09]`;
var ROW_OFF = `${ROW} hover:bg-graphite/70`;
var ROW_CLOSED = `${ROW} cursor-not-allowed opacity-55`;

// src/features/admin/bannerAds/bannerStatusActions.js
function bannerRowState(row, now = Date.now()) {
  const status = bannerListLiveStatus(row, now);
  return {
    status,
    archived: status === ARCHIVED_STATUS,
    label: bannerStatusLabel(status),
    tone: bannerStatusTone(status),
    hint: bannerStatusHint(status),
    schedule: scheduleLabel(row || {}),
    left: bannerTimeLeft(row || {}, now)
  };
}
function bannerPageOf(row) {
  const record = row || {};
  const family = familyPageType(record.pageId);
  const path = String(record.pagePath || "").trim();
  if (family) {
    return { name: `\u0423\u0441\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0442\u0438\u043F\u0443 \xAB${pageTypeLabel(family)}\xBB`, path: "", family: true, label: "", branch: "" };
  }
  const label = String(record.pageLabel || "").trim();
  const branch = String(record.parentCategoryLabel || "").trim();
  if (label || branch) {
    return {
      name: [branch, label].filter(Boolean).join(" \xB7 "),
      path,
      family: false,
      label,
      branch
    };
  }
  if (path) return { name: path, path, family: false, label: "", branch: "" };
  if (record.pageType) {
    return { name: `\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0442\u0438\u043F\u0443 \xAB${pageTypeLabel(record.pageType)}\xBB`, path: "", family: true, label: "", branch: "" };
  }
  return { name: "\u0423\u0432\u0435\u0441\u044C \u0441\u0430\u0439\u0442", path: "", family: true, label: "", branch: "" };
}
function bannerPlaceOf(row) {
  const record = row || {};
  const name = String(record.slotName || record.slotKey || "\u2014").trim();
  const position = String(record.slotPosition || "").trim();
  return position ? `${name} \xB7 ${position}` : name;
}
var STATUS_RANK = Object.fromEntries([
  ...BANNER_STATUS_LIST.map((item, index) => [item.id, index]),
  // The archive is last: what is running, then what waits, then what is over,
  // and only at the end what the owner has already put away.
  [ARCHIVED_STATUS, BANNER_STATUS_LIST.length]
]);
function historyValue(field, value) {
  const raw = value == null ? "" : value;
  const text5 = String(raw).trim();
  const key = String(field || "");
  if (key === "startsAt" || key === "endsAt") {
    const ms = parseMoment(raw, { end: key === "endsAt" });
    return Number.isFinite(ms) ? formatMoment(raw) : "\u0431\u0435\u0437 \u0434\u0430\u0442\u0438";
  }
  if (key === "price") {
    const price = Number(raw) || 0;
    return price > 0 ? `${price.toLocaleString("uk-UA")} \u20B4` : "\u0431\u0435\u0437 \u0432\u0430\u0440\u0442\u043E\u0441\u0442\u0456";
  }
  if (key === "imageUrl") return text5 ? "\u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F" : "\u0431\u0435\u0437 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F";
  if (text5 === "true") return "\u0442\u0430\u043A";
  if (text5 === "false") return "\u043D\u0456";
  return text5 || "\u2014";
}
function historyStatusLine(entry) {
  const from = String(entry?.fromStatus || "").trim();
  const to = String(entry?.toStatus || "").trim();
  if (!from || !to || from === to) return "";
  return `${bannerStatusLabel(from)} \u2192 ${bannerStatusLabel(to)}`;
}
function historyRows(entry) {
  const changes = Array.isArray(entry?.changes) ? entry.changes : [];
  return changes.map((change) => ({
    field: String(change.field || ""),
    label: String(change.label || change.field || ""),
    from: historyValue(change.field, change.from),
    to: historyValue(change.field, change.to)
  }));
}
function historyTitle(entry) {
  const label = String(entry?.label || "").trim();
  if (label) return label;
  const action = String(entry?.action || "").trim();
  if (action) return bannerActionLabel(action);
  return "\u0417\u043C\u0456\u043D\u0435\u043D\u043E";
}
function historyActor(entry) {
  const by = String(entry?.by || "").trim();
  if (!by || by === "admin") return "\u0410\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440";
  if (by === "system") return "\u0421\u0438\u0441\u0442\u0435\u043C\u0430";
  if (by === "buyer" || by === "user") return "\u0417\u0430\u043C\u043E\u0432\u043D\u0438\u043A";
  return by;
}
var historyMoment = (entry) => formatMoment(entry?.at);
function historyTone(entry) {
  const action = String(entry?.action || "").trim();
  if (action === "publish" || action === "resume" || action === "created" || action === "restore") return "buy";
  if (action === "activated") return "buy";
  if (action === "prepare") return "gold";
  if (action === "pause") return "warn";
  if (action === "unpublish" || action === "expired") return "danger";
  return "neutral";
}
var TIMELINE_STEPS = {
  created: { label: "\u0421\u0442\u0432\u043E\u0440\u0435\u043D\u043E", tone: "neutral" },
  prepare: { label: "\u0413\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457", tone: "gold" },
  publish: { label: "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u043E", tone: "buy" },
  resume: { label: "\u0412\u0456\u0434\u043D\u043E\u0432\u043B\u0435\u043D\u043E", tone: "buy" },
  activated: { label: "\u041F\u043E\u043A\u0430\u0437 \u0440\u043E\u0437\u043F\u043E\u0447\u0430\u0442\u043E", tone: "buy" },
  pause: { label: "\u041F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E", tone: "warn" },
  unpublish: { label: "\u0417\u043D\u044F\u0442\u043E \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457", tone: "danger" },
  expired: { label: "\u0421\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432", tone: "danger" },
  archive: { label: "\u041F\u0440\u0438\u0431\u0440\u0430\u043D\u043E \u0432 \u0430\u0440\u0445\u0456\u0432", tone: "neutral" },
  restore: { label: "\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u043E \u0437 \u0430\u0440\u0445\u0456\u0432\u0443", tone: "neutral" }
};
function historyTimeline(entries = [], { banner = null } = {}) {
  const rows = Array.isArray(entries) ? entries : [];
  const seen = /* @__PURE__ */ new Map();
  rows.forEach((entry) => {
    const action = String(entry?.action || "").trim();
    const meta = TIMELINE_STEPS[action];
    if (!meta) return;
    const at = parseMoment(entry?.at);
    const known = seen.get(action);
    if (known && !(Number.isFinite(at) && at < known.at)) return;
    seen.set(action, {
      id: action,
      label: meta.label,
      tone: meta.tone,
      at: Number.isFinite(at) ? at : 0,
      moment: Number.isFinite(at) ? formatMoment(entry?.at) : "",
      done: true,
      pending: false
    });
  });
  const steps = [...seen.values()].sort((a, b) => a.at - b.at);
  const next = banner?.lifecycle?.next || null;
  const nextAt = next?.at ? parseMoment(next.at) : NaN;
  if (next && Number.isFinite(nextAt)) {
    const waiting = String(next.action || "") === "activate";
    steps.push({
      id: waiting ? "scheduled" : "complete",
      label: waiting ? "\u041F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F" : "\u041F\u043E\u043A\u0430\u0437 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C\u0441\u044F",
      tone: waiting ? "gold" : "neutral",
      at: nextAt,
      moment: formatMoment(next.at),
      done: false,
      pending: true
    });
  }
  return steps;
}

// src/features/admin/bannerAds/BannerHistoryDialog.jsx
import { jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
var CLOSE_ICON = ["M6 6l12 12", "M18 6 6 18"];
function entriesLabel(count) {
  const value = Math.abs(Number(count) || 0);
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return "\u0437\u0430\u043F\u0438\u0441";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "\u0437\u0430\u043F\u0438\u0441\u0438";
  return "\u0437\u0430\u043F\u0438\u0441\u0456\u0432";
}
function friendlyHistoryError(error) {
  if (error?.status === 401) return "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u043F\u0430\u043D\u0435\u043B\u044C \u0449\u0435 \u0440\u0430\u0437.";
  const raw = String(error?.message || "");
  if (/Failed to fetch|NetworkError/i.test(raw)) {
    return "\u041D\u0435\u043C\u0430\u0454 \u0437\u0432\u2019\u044F\u0437\u043A\u0443 \u0456\u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C. \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0437\u2019\u0454\u0434\u043D\u0430\u043D\u043D\u044F \u0439 \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.";
  }
  return raw || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u0438 \u0456\u0441\u0442\u043E\u0440\u0456\u044E \u0431\u0430\u043D\u0435\u0440\u0430.";
}
var STEP_DOT = {
  buy: "bg-buy",
  gold: "bg-gold",
  warn: "bg-warn",
  danger: "bg-danger",
  neutral: "bg-pewter"
};
function BannerTimeline({ steps = [] }) {
  if (!steps.length) return null;
  return /* @__PURE__ */ jsx2(
    "ol",
    {
      "aria-label": "\u0425\u0440\u043E\u043D\u043E\u043B\u043E\u0433\u0456\u044F \u0431\u0430\u043D\u0435\u0440\u0430",
      "data-timeline": steps.length,
      className: "flex flex-wrap items-center gap-x-1 gap-y-1 text-[10px] leading-snug",
      children: steps.map((step, index) => /* @__PURE__ */ jsxs2("li", { className: "flex min-w-0 items-center gap-1", children: [
        index ? /* @__PURE__ */ jsx2("span", { "aria-hidden": "true", className: "h-px w-2.5 shrink-0 bg-line-dark" }) : null,
        /* @__PURE__ */ jsx2(
          "span",
          {
            "aria-hidden": "true",
            className: `h-1.5 w-1.5 shrink-0 rounded-full ${step.pending ? "border border-pewter/60" : STEP_DOT[step.tone] || STEP_DOT.neutral}`
          }
        ),
        /* @__PURE__ */ jsx2(
          "span",
          {
            className: step.pending ? "truncate font-semibold text-pewter" : "truncate font-bold text-white/90",
            children: step.label
          }
        ),
        step.moment ? /* @__PURE__ */ jsx2("span", { className: "shrink-0 tabular-nums text-pewter/70", children: step.moment }) : null
      ] }, step.id))
    }
  );
}
function HistoryEntry({ entry }) {
  const changes = historyRows(entry);
  const statusLine = historyStatusLine(entry);
  return /* @__PURE__ */ jsxs2("li", { className: "border-b border-line-dark/70 px-3 py-2 last:border-b-0", children: [
    /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1", children: [
      /* @__PURE__ */ jsxs2("div", { className: "flex min-w-0 flex-wrap items-center gap-1.5", children: [
        /* @__PURE__ */ jsx2(StatusChip, { tone: historyTone(entry), size: "xs", children: historyTitle(entry) }),
        statusLine ? /* @__PURE__ */ jsx2("span", { className: "text-[10.5px] font-semibold text-pewter", children: statusLine }) : null
      ] }),
      /* @__PURE__ */ jsxs2("p", { className: "shrink-0 text-[10px] tabular-nums text-pewter", children: [
        historyMoment(entry),
        /* @__PURE__ */ jsx2("span", { className: "mx-1 text-pewter/50", children: "\xB7" }),
        historyActor(entry)
      ] })
    ] }),
    changes.length ? /* @__PURE__ */ jsx2("dl", { className: "mt-1 grid gap-x-3 gap-y-0.5 sm:grid-cols-2", children: changes.map((change) => /* @__PURE__ */ jsxs2("div", { className: "flex min-w-0 items-baseline gap-1 text-[10.5px]", children: [
      /* @__PURE__ */ jsxs2("dt", { className: "shrink-0 text-pewter", children: [
        change.label,
        ":"
      ] }),
      /* @__PURE__ */ jsxs2("dd", { className: "min-w-0 truncate text-white", children: [
        /* @__PURE__ */ jsx2("span", { className: "text-pewter/80 line-through decoration-pewter/40", children: change.from }),
        /* @__PURE__ */ jsx2("span", { "aria-hidden": "true", className: "mx-1 text-gold", children: "\u2192" }),
        /* @__PURE__ */ jsx2("span", { className: "font-semibold", children: change.to })
      ] })
    ] }, change.field)) }) : /* @__PURE__ */ jsx2("p", { className: "mt-0.5 text-[10.5px] text-pewter", children: "\u0417\u043D\u0430\u0447\u0435\u043D\u043D\u044F \u043D\u0435 \u0437\u043C\u0456\u043D\u0438\u043B\u0438\u0441\u044F \u2014 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u0441\u0430\u043C \u0444\u0430\u043A\u0442 \u0434\u0456\u0457." }),
    entry?.note && String(entry.note).trim() !== historyTitle(entry) ? /* @__PURE__ */ jsx2("p", { className: "mt-0.5 text-[10px] leading-snug text-pewter/85", children: entry.note }) : null
  ] });
}
function BannerHistoryList({ entries = [] }) {
  return /* @__PURE__ */ jsx2("ul", { children: entries.map((entry) => /* @__PURE__ */ jsx2(HistoryEntry, { entry }, entry.id)) });
}
function BannerHistoryDialog({ banner, onClose }) {
  const closeRef = useRef(null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [onlyMoves, setOnlyMoves] = useState(false);
  const bannerId = String(banner?.id || "");
  const state = useMemo(() => bannerRowState(banner || {}, Date.now()), [banner]);
  const page = useMemo(() => bannerPageOf(banner || {}), [banner]);
  const timeline2 = useMemo(
    () => historyTimeline(entries, { banner: banner || {} }),
    [entries, banner]
  );
  useEffect(() => {
    if (!bannerId) return void 0;
    let alive = true;
    setLoading(true);
    setError("");
    loadBannerHistory(bannerId).then((data) => {
      if (!alive) return;
      setEntries(Array.isArray(data?.history) ? data.history : []);
    }).catch((failure) => {
      if (!alive) return;
      setEntries([]);
      setError(friendlyHistoryError(failure));
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [bannerId, attempt]);
  const close = useCallback(() => onClose?.(), [onClose]);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);
  useEffect(() => {
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  const shown = onlyMoves ? entries.filter((entry) => ["publish", "pause", "resume", "unpublish", "expired"].includes(String(entry.action || ""))) : entries;
  return /* @__PURE__ */ jsx2(
    "div",
    {
      className: "fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4",
      onClick: close,
      role: "presentation",
      children: /* @__PURE__ */ jsxs2(
        "div",
        {
          role: "dialog",
          "aria-modal": "true",
          "aria-labelledby": "banner-history-title",
          onClick: (event) => event.stopPropagation(),
          className: `${PANEL} flex max-h-[92vh] w-full flex-col overflow-hidden rounded-b-none sm:max-w-2xl sm:rounded-xl`,
          children: [
            /* @__PURE__ */ jsxs2("header", { className: PANEL_HEAD, children: [
              /* @__PURE__ */ jsxs2("div", { className: "min-w-0", children: [
                /* @__PURE__ */ jsx2("p", { className: EYEBROW, children: "\u0411\u0430\u043D\u0435\u0440\u043D\u0430 \u0440\u0435\u043A\u043B\u0430\u043C\u0430 \xB7 \u0406\u0441\u0442\u043E\u0440\u0456\u044F" }),
                /* @__PURE__ */ jsx2("h2", { id: "banner-history-title", className: HEAD_TITLE, children: String(banner?.title || "").trim() || "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0438" }),
                /* @__PURE__ */ jsxs2("p", { className: "mt-0.5 text-[10.5px] leading-snug text-pewter", children: [
                  bannerPlaceOf(banner || {}),
                  page.path ? ` \xB7 ${page.name}` : ""
                ] })
              ] }),
              /* @__PURE__ */ jsxs2("div", { className: "flex shrink-0 items-center gap-1.5", children: [
                /* @__PURE__ */ jsx2(StatusChip, { tone: state.tone, size: "xs", dot: true, children: state.label }),
                /* @__PURE__ */ jsxs2(
                  "button",
                  {
                    ref: closeRef,
                    type: "button",
                    onClick: close,
                    "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438 \u0456\u0441\u0442\u043E\u0440\u0456\u044E",
                    className: BTN_GHOST,
                    children: [
                      /* @__PURE__ */ jsx2(AdminIcon, { paths: CLOSE_ICON, className: "h-3.5 w-3.5" }),
                      "\u0417\u0430\u043A\u0440\u0438\u0442\u0438"
                    ]
                  }
                )
              ] })
            ] }),
            /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line-dark px-3 py-1.5 text-[10.5px] text-pewter", children: [
              /* @__PURE__ */ jsxs2("span", { children: [
                "\u0421\u0442\u0440\u043E\u043A: ",
                /* @__PURE__ */ jsx2("span", { className: "text-white", children: state.schedule })
              ] }),
              /* @__PURE__ */ jsx2("span", { className: "text-pewter/50", children: "\xB7" }),
              /* @__PURE__ */ jsx2("span", { children: loading ? "\u0447\u0438\u0442\u0430\u0454\u043C\u043E \u0456\u0441\u0442\u043E\u0440\u0456\u044E\u2026" : `${entries.length} ${entriesLabel(entries.length)} \u0432 \u0456\u0441\u0442\u043E\u0440\u0456\u0457` }),
              /* @__PURE__ */ jsxs2("div", { className: "ml-auto flex items-center gap-1", role: "group", "aria-label": "\u0429\u043E \u043F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u0442\u0438", children: [
                /* @__PURE__ */ jsx2(
                  "button",
                  {
                    type: "button",
                    onClick: () => setOnlyMoves(false),
                    "aria-pressed": !onlyMoves,
                    className: onlyMoves ? TAB_OFF : TAB_ON,
                    children: "\u0423\u0441\u0456"
                  }
                ),
                /* @__PURE__ */ jsx2(
                  "button",
                  {
                    type: "button",
                    onClick: () => setOnlyMoves(true),
                    "aria-pressed": onlyMoves,
                    className: onlyMoves ? TAB_ON : TAB_OFF,
                    children: "\u041B\u0438\u0448\u0435 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457"
                  }
                )
              ] })
            ] }),
            !loading && !error ? timeline2.length ? /* @__PURE__ */ jsx2("div", { className: "border-b border-line-dark bg-graphite/30 px-3 py-1.5", children: /* @__PURE__ */ jsx2(BannerTimeline, { steps: timeline2 }) }) : null : null,
            /* @__PURE__ */ jsxs2("div", { className: `${PANEL_BODY} min-h-0 flex-1 overflow-y-auto px-0 py-0`, children: [
              loading ? /* @__PURE__ */ jsx2("p", { className: "px-3 py-4 text-[11.5px] text-pewter", children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0456\u0441\u0442\u043E\u0440\u0456\u044E \u0431\u0430\u043D\u0435\u0440\u0430\u2026" }) : null,
              error ? /* @__PURE__ */ jsxs2("div", { className: "flex flex-wrap items-center gap-2 px-3 py-3", children: [
                /* @__PURE__ */ jsx2("p", { className: "min-w-0 flex-1 text-[11px] font-semibold leading-snug text-champagne", children: error }),
                /* @__PURE__ */ jsx2(
                  "button",
                  {
                    type: "button",
                    onClick: () => setAttempt((value) => value + 1),
                    className: TAB_ON,
                    children: "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435"
                  }
                )
              ] }) : null,
              !loading && !error && shown.length ? /* @__PURE__ */ jsx2(BannerHistoryList, { entries: shown }) : null,
              !loading && !error && !shown.length ? /* @__PURE__ */ jsxs2("div", { className: "px-3 py-4 text-center", children: [
                /* @__PURE__ */ jsx2("span", { className: "mx-auto grid h-9 w-9 place-items-center rounded-xl bg-gold/10 text-gold", children: /* @__PURE__ */ jsx2(AdminIcon, { paths: ICONS.journal, className: "h-4 w-4" }) }),
                /* @__PURE__ */ jsx2("p", { className: "mt-2 text-[11.5px] font-bold text-white", children: onlyMoves ? "\u041F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0439 \u0449\u0435 \u043D\u0435 \u0431\u0443\u043B\u043E" : "\u0406\u0441\u0442\u043E\u0440\u0456\u044F \u0449\u0435 \u043F\u043E\u0440\u043E\u0436\u043D\u044F" }),
                /* @__PURE__ */ jsx2("p", { className: "mx-auto mt-1 max-w-sm text-[10.5px] leading-relaxed text-pewter", children: onlyMoves ? "\u0426\u0435\u0439 \u0431\u0430\u043D\u0435\u0440 \u0449\u0435 \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u0440\u0430\u0437\u0443 \u043D\u0435 \u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u043B\u0438 \u2014 \u043F\u043E\u043A\u0430\u0436\u0456\u0442\u044C \u0443\u0441\u0456 \u0437\u0430\u043F\u0438\u0441\u0438, \u0449\u043E\u0431 \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u0438 \u0437\u043C\u0456\u043D\u0438." : "\u041A\u043E\u0436\u043D\u0430 \u0434\u0456\u044F \u0437 \u0431\u0430\u043D\u0435\u0440\u043E\u043C \u2014 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043D\u044F, \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u044F, \u043F\u0430\u0443\u0437\u0430, \u0437\u043D\u044F\u0442\u0442\u044F, \u043A\u0456\u043D\u0435\u0446\u044C \u0441\u0442\u0440\u043E\u043A\u0443 \u2014 \u0437\u0430\u043F\u0438\u0441\u0443\u0454\u0442\u044C\u0441\u044F \u0441\u044E\u0434\u0438 \u0441\u0430\u043C\u0430, \u0456\u0437 \u0447\u0430\u0441\u043E\u043C \u0456 \u0442\u0438\u043C, \u0449\u043E \u0441\u0430\u043C\u0435 \u0437\u043C\u0456\u043D\u0438\u043B\u043E\u0441\u044F." })
              ] }) : null
            ] }),
            /* @__PURE__ */ jsx2("footer", { className: "flex flex-wrap items-center justify-between gap-2 border-t border-line-dark bg-graphite/40 px-3 py-1.5", children: /* @__PURE__ */ jsx2("p", { className: "text-[10px] leading-snug text-pewter", children: "\u0417\u0430\u043F\u0438\u0441\u0438 \u043D\u0435 \u0440\u0435\u0434\u0430\u0433\u0443\u044E\u0442\u044C\u0441\u044F \u0439 \u043D\u0435 \u0432\u0438\u0434\u0430\u043B\u044F\u044E\u0442\u044C\u0441\u044F \u2014 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u043B\u0438\u0448\u0430\u0454\u0442\u044C\u0441\u044F \u043D\u0430\u0432\u0456\u0442\u044C \u043F\u0456\u0441\u043B\u044F \u0437\u043D\u044F\u0442\u0442\u044F \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457." }) })
          ]
        }
      )
    }
  );
}

// ../tmp/t3-dialog-cEJD1T/entry.jsx
var dialog = (props) => renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(BannerHistoryDialog, props)));
var timeline = (steps) => renderToStaticMarkup(React.createElement(BannerTimeline, { steps }));
export {
  dialog,
  timeline
};
