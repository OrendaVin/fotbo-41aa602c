// ../tmp/market-task2-23pKSy/entry.jsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// src/lib/listingTiers.js
var DAY_MS = 24 * 60 * 60 * 1e3;
var TIER_ALIASES = { vip: "vip", top: "top", none: "none" };
var timeOf = (value) => {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
};
function promotionWindows(listing, now2 = Date.now()) {
  const row = listing || {};
  const raw = String(row.promotionTier ?? row.tier ?? "").trim().toLowerCase();
  const tier = TIER_ALIASES[raw] || "none";
  const shared = timeOf(row.promotionExpiresAt) || timeOf(row.promotedUntil);
  let vipEnd = timeOf(row.vipUntil);
  let topEnd = timeOf(row.topUntil);
  if (tier === "vip") vipEnd = Math.max(vipEnd, shared);
  else if (tier === "top") topEnd = Math.max(topEnd, shared);
  else if (shared) topEnd = Math.max(topEnd, shared);
  const vip2 = vipEnd > now2;
  const top2 = topEnd > now2;
  const endsAt = vip2 ? vipEnd : top2 ? topEnd : 0;
  return {
    vip: vip2,
    top: top2,
    tier: vip2 ? "vip" : top2 ? "top" : "none",
    vipUntil: vip2 ? new Date(vipEnd).toISOString() : "",
    topUntil: top2 ? new Date(topEnd).toISOString() : "",
    endsAt: endsAt ? new Date(endsAt).toISOString() : "",
    vipDaysLeft: vip2 ? Math.ceil((vipEnd - now2) / DAY_MS) : 0,
    topDaysLeft: top2 ? Math.ceil((topEnd - now2) / DAY_MS) : 0
  };
}
function listingTier(listing, now2 = Date.now()) {
  return promotionWindows(listing, now2).tier;
}

// src/components/ui/PromotedBadge.jsx
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
var TIERS = {
  vip: {
    label: "VIP",
    title: "VIP-\u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u2014 \u0431\u043B\u043E\u043A \xAB\u0420\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u043E\u0432\u0430\u043D\u0456\xBB \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439",
    className: "bg-gold text-dark",
    filled: true
  },
  top: {
    label: "\u0422\u041E\u041F",
    title: "\u0422\u041E\u041F-\u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u2014 \u043D\u0430 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443 \u0442\u0430 \u0440\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0430\u0446\u0456\u0439",
    className: "border border-dark/20 border-l-2 border-l-gold bg-surface text-text",
    filled: false
  }
};
var SIZES = {
  sm: { wrap: "gap-1 px-1.5 py-[3px] text-[9px]", glyph: 9 },
  md: { wrap: "gap-1.5 px-2.5 py-1 text-[11px]", glyph: 11 }
};
function TierMark({ tier = "none", size = "sm", className = "" }) {
  const tone = TIERS[tier];
  if (!tone) return null;
  const scale = SIZES[size] || SIZES.sm;
  return /* @__PURE__ */ jsxs(
    "span",
    {
      className: `inline-flex items-center rounded font-sans font-extrabold uppercase leading-none tracking-[0.1em] ${scale.wrap} ${tone.className} ${className}`,
      title: tone.title,
      children: [
        /* @__PURE__ */ jsx(
          "svg",
          {
            width: scale.glyph,
            height: scale.glyph,
            viewBox: "0 0 24 24",
            fill: tone.filled ? "currentColor" : "none",
            stroke: tone.filled ? "none" : "currentColor",
            strokeWidth: "3",
            strokeLinecap: "round",
            strokeLinejoin: "round",
            "aria-hidden": "true",
            children: tone.filled ? /* @__PURE__ */ jsx("path", { d: "M2.6 7.4l4.3 3.2L12 4l5.1 6.6 4.3-3.2-1.9 10.6H4.5L2.6 7.4z" }) : /* @__PURE__ */ jsxs(Fragment, { children: [
              /* @__PURE__ */ jsx("path", { d: "M12 19V5" }),
              /* @__PURE__ */ jsx("path", { d: "M5 12l7-7 7 7" })
            ] })
          }
        ),
        tone.label
      ]
    }
  );
}
function PromotedBadge({ listing, size = "sm", className = "" }) {
  return /* @__PURE__ */ jsx(TierMark, { tier: listingTier(listing), size, className });
}

// src/store/siteTexts.jsx
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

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
var list = (collection) => request(`/${collection}`, { headers: headers(false) });

// src/store/siteTexts.jsx
import { jsx as jsx2 } from "react/jsx-runtime";
var DEFAULTS = {
  // Шапка
  "brand.name": "Market",
  "brand.tagline": "\u041E\u043F\u0442 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0438",
  // Літера на латунному значку логотипа («Market» → «M»)
  "brand.initials": "M",
  "nav.home": "\u0413\u043E\u043B\u043E\u0432\u043D\u0430",
  "nav.catalog": "\u041A\u0430\u0442\u0430\u043B\u043E\u0433",
  "nav.boxes": "\u0411\u043E\u043A\u0441\u0438",
  "nav.pallets": "\u041F\u0430\u043B\u0435\u0442\u0438",
  "nav.articles": "\u0421\u0442\u0430\u0442\u0442\u0456",
  "nav.faq": "\u041F\u0438\u0442\u0430\u043D\u043D\u044F",
  // Маркетплейс — продавці, чат, кабінет
  "nav.sellers": "\u041F\u0440\u043E\u0434\u0430\u0432\u0446\u0456",
  "nav.jobs": "\u0420\u043E\u0431\u043E\u0442\u0430",
  // Тарифи та просування — ціни на публікації й підняття оголошень
  "nav.tariffs": "\u0422\u0430\u0440\u0438\u0444\u0438",
  "nav.messages": "\u041F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u043D\u044F",
  "nav.sellerCabinet": "\u041A\u0430\u0431\u0456\u043D\u0435\u0442 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044F",
  "nav.sellerJoin": "\u0421\u0442\u0430\u0442\u0438 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0435\u043C",
  "nav.logout": "\u0412\u0438\u0439\u0442\u0438",
  "header.accountMenu": "\u041C\u0456\u0439 \u0430\u043A\u0430\u0443\u043D\u0442",
  "header.countryStrip": "\u0422\u043E\u0432\u0430\u0440\u0438 \u043D\u0430\u043F\u0440\u044F\u043C\u0443 \u0437 \u0442\u043E\u043F-\u043A\u0440\u0430\u0457\u043D:",
  "header.countries": "\u0421\u0428\u0410 \xB7 \u041D\u0456\u043C\u0435\u0447\u0447\u0438\u043D\u0430 \xB7 \u0427\u0435\u0445\u0456\u044F \xB7 \u0424\u0440\u0430\u043D\u0446\u0456\u044F",
  "header.telegram": "\u041D\u0430\u0448 Telegram",
  "header.login": "\u0423\u0432\u0456\u0439\u0442\u0438",
  "header.account": "\u041C\u0456\u0439 \u043A\u0430\u0431\u0456\u043D\u0435\u0442",
  "header.cart": "\u041A\u043E\u0448\u0438\u043A",
  "header.menu": "\u041C\u0435\u043D\u044E",
  "site.telegramUrl": "https://t.me/Box_Pallet",
  // Слайдер
  "hero.badge": "\u041E\u043F\u0442\u043E\u0432\u0430 \u0442\u043E\u0440\u0433\u0456\u0432\u043B\u044F \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u043E\u044E",
  "hero.slide1.title": "\u0411\u043E\u043A\u0441\u0438 \u0442\u0430 \u043F\u0430\u043B\u0435\u0442\u0438 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0438",
  "hero.slide1.subtitle": "\u041D\u0430\u043F\u0440\u044F\u043C\u0443 \u0437\u0456 \u0421\u0428\u0410, \u041D\u0456\u043C\u0435\u0447\u0447\u0438\u043D\u0438, \u0427\u0435\u0445\u0456\u0457 \u0442\u0430 \u0424\u0440\u0430\u043D\u0446\u0456\u0457 \u2014 \u0437\u0430 \u0432\u0438\u0433\u0456\u0434\u043D\u0438\u043C\u0438 \u0446\u0456\u043D\u0430\u043C\u0438",
  "hero.slide1.cta": "\u041F\u0435\u0440\u0435\u0433\u043B\u044F\u043D\u0443\u0442\u0438 \u043A\u0430\u0442\u0430\u043B\u043E\u0433",
  "hero.slide2.title": "\u0411\u043E\u043A\u0441\u0438 \u0437 \u0442\u043E\u043F\u043E\u0432\u043E\u044E \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u043E\u044E",
  "hero.slide2.subtitle": "\u0417\u0431\u0456\u0440\u043D\u0456 \u043D\u0430\u0431\u043E\u0440\u0438: \u0433\u043E\u0434\u0438\u043D\u043D\u0438\u043A\u0438, \u043D\u0430\u0432\u0443\u0448\u043D\u0438\u043A\u0438, \u043A\u043E\u043B\u043E\u043D\u043A\u0438 \u0442\u0430 \u0430\u043A\u0441\u0435\u0441\u0443\u0430\u0440\u0438",
  "hero.slide2.cta": "\u0414\u043E \u0431\u043E\u043A\u0441\u0456\u0432",
  "hero.slide3.title": "\u041F\u0430\u043B\u0435\u0442\u0438 \u0434\u043B\u044F \u0431\u0456\u0437\u043D\u0435\u0441\u0443",
  "hero.slide3.subtitle": "\u041E\u043F\u0442\u043E\u0432\u0456 \u043F\u0430\u043B\u0435\u0442\u0438 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0438 \u0434\u043B\u044F \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0456\u0432 \u0442\u0430 \u043F\u0435\u0440\u0435\u043F\u0440\u043E\u0434\u0430\u0436\u0443",
  "hero.slide3.cta": "\u0414\u043E \u043F\u0430\u043B\u0435\u0442",
  "hero.telegram": "\u041D\u0430\u043F\u0438\u0441\u0430\u0442\u0438 \u0432 Telegram",
  "hero.slideLabel": "\u0421\u043B\u0430\u0439\u0434",
  "hero.stat1.value": "4",
  "hero.stat1.label": "\u043A\u0440\u0430\u0457\u043D\u0438-\u043F\u043E\u0441\u0442\u0430\u0447\u0430\u043B\u044C\u043D\u0438\u043A\u0438",
  "hero.stat2.value": "80\u2013120",
  "hero.stat2.label": "\u043E\u0434\u0438\u043D\u0438\u0446\u044C \u0443 \u043F\u0430\u043B\u0435\u0442\u0456",
  "hero.stat3.value": "14 \u0434\u043D\u0456\u0432",
  "hero.stat3.label": "\u043D\u0430 \u043E\u0431\u043C\u0456\u043D \u0456 \u043F\u043E\u0432\u0435\u0440\u043D\u0435\u043D\u043D\u044F",
  // Головна
  "home.featured.badge": "\u{1F525} \u0422\u043E\u043F \u0442\u0438\u0436\u043D\u044F",
  "home.featured.title": "\u0425\u0456\u0442\u0438 \u043F\u0440\u043E\u0434\u0430\u0436\u0456\u0432",
  "home.featured.subtitle": "\u041D\u0430\u0439\u043F\u043E\u043F\u0443\u043B\u044F\u0440\u043D\u0456\u0448\u0456 \u0442\u043E\u0432\u0430\u0440\u0438, \u044F\u043A\u0456 \u043E\u0431\u0438\u0440\u0430\u044E\u0442\u044C \u043D\u0430\u0448\u0456 \u043A\u043B\u0456\u0454\u043D\u0442\u0438",
  "home.catalogLink": "\u0412\u0435\u0441\u044C \u043A\u0430\u0442\u0430\u043B\u043E\u0433",
  "home.catalog.badge": "\u041A\u0430\u0442\u0430\u043B\u043E\u0433",
  "home.catalog.title": "\u0423\u0441\u0456 \u0442\u043E\u0432\u0430\u0440\u0438 \u0442\u0430 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
  "home.catalog.subtitle": "\u0423\u0441\u0456 \u0440\u043E\u0437\u0434\u0456\u043B\u0438 \u0432 \u043E\u0434\u043D\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456: \u0448\u0443\u043A\u0430\u0439\u0442\u0435 \u0437\u0430 \u043D\u0430\u0437\u0432\u043E\u044E, \u043E\u0431\u0438\u0440\u0430\u0439\u0442\u0435 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u044E \u0442\u0430 \u0444\u0456\u043B\u044C\u0442\u0440\u0443\u0439\u0442\u0435 \u0437\u0430 \u0446\u0456\u043D\u043E\u044E \u2014 \u0456 \u0434\u043E\u0434\u0430\u0432\u0430\u0439\u0442\u0435 \u0432 \u043A\u043E\u0448\u0438\u043A \u0437\u0430 \u043A\u0456\u043B\u044C\u043A\u0430 \u0445\u0432\u0438\u043B\u0438\u043D.",
  "home.catalog.countLabel": "\u043F\u043E\u0437\u0438\u0446\u0456\u0439 \u0443 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456",
  "home.catalog.queryEmpty": "\u0417\u0430 \u0437\u0430\u043F\u0438\u0442\u043E\u043C \xAB{query}\xBB \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0430\u0439\u0448\u043B\u043E\u0441\u044F. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0456\u043D\u0448\u0438\u0439 \u0437\u0430\u043F\u0438\u0442 \u0430\u0431\u043E \u0441\u043A\u0438\u043D\u044C\u0442\u0435 \u0444\u0456\u043B\u044C\u0442\u0440\u0438.",
  "home.catalog.empty": "\u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E",
  "home.catalog.emptyText": "\u0423 \u0446\u044C\u043E\u043C\u0443 \u0440\u043E\u0437\u0434\u0456\u043B\u0456 \u043F\u043E\u043A\u0438 \u0449\u043E \u043D\u0435\u043C\u0430\u0454 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C. \u0417\u0430\u0433\u043B\u044F\u043D\u044C\u0442\u0435 \u043F\u0456\u0437\u043D\u0456\u0448\u0435 \u0430\u0431\u043E \u043E\u0431\u0435\u0440\u0456\u0442\u044C \u0456\u043D\u0448\u0438\u0439 \u0440\u043E\u0437\u0434\u0456\u043B.",
  "home.catalog.reset": "\u0421\u043A\u0438\u043D\u0443\u0442\u0438 \u0444\u0456\u043B\u044C\u0442\u0440\u0438",
  "home.categories.badge": "\u{1F3AF} \u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0457",
  "home.categories.title": "\u041E\u0431\u0438\u0440\u0430\u0439\u0442\u0435: \u0431\u043E\u043A\u0441\u0438 \u0447\u0438 \u043F\u0430\u043B\u0435\u0442\u0438",
  "home.categories.subtitle": "\u0415\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0430 \u043D\u0430\u043F\u0440\u044F\u043C\u0443 \u0437 \u0442\u043E\u043F-\u043A\u0440\u0430\u0457\u043D \u2014 \u0421\u0428\u0410, \u041D\u0456\u043C\u0435\u0447\u0447\u0438\u043D\u0430, \u0427\u0435\u0445\u0456\u044F, \u0424\u0440\u0430\u043D\u0446\u0456\u044F",
  "home.categoryView": "\u041F\u0435\u0440\u0435\u0433\u043B\u044F\u043D\u0443\u0442\u0438",
  "home.cta.badge": "\u{1F4AC} \u0417\u0432'\u044F\u0436\u0456\u0442\u044C\u0441\u044F \u0437 \u043D\u0430\u043C\u0438",
  "home.cta.title": "\u041D\u0435 \u0437\u043D\u0430\u0439\u0448\u043B\u0438 \u0449\u043E \u0448\u0443\u043A\u0430\u043B\u0438?",
  "home.cta.text": "\u041D\u0430\u043F\u0438\u0448\u0456\u0442\u044C \u043D\u0430\u043C \u0443 Telegram \u2014 \u043F\u0456\u0434\u0431\u0435\u0440\u0435\u043C\u043E \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0443 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0443 \u043F\u0456\u0434 \u0432\u0430\u0448 \u0431\u044E\u0434\u0436\u0435\u0442 \u0442\u0430 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u043C\u043E \u043D\u0430 \u0432\u0441\u0456 \u043F\u0438\u0442\u0430\u043D\u043D\u044F",
  "home.cta.telegram": "\u041D\u0430\u043F\u0438\u0441\u0430\u0442\u0438 \u0432 Telegram",
  "home.cta.contactAria": "\u0417\u0432'\u044F\u0437\u0430\u0442\u0438\u0441\u044F \u0437 \u043D\u0430\u043C\u0438",
  "home.cta.footnote": "\u2728 \u0412\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0430\u0454\u043C\u043E \u0437\u0430 \u0445\u0432\u0438\u043B\u0438\u043D\u0443 \u2022 \u0414\u043E\u043F\u043E\u043C\u0430\u0433\u0430\u0454\u043C\u043E \u0437 \u0432\u0438\u0431\u043E\u0440\u043E\u043C \u2022 \u041A\u043E\u043D\u0441\u0443\u043B\u044C\u0442\u0430\u0446\u0456\u044F \u0431\u0435\u0437\u043A\u043E\u0448\u0442\u043E\u0432\u043D\u0430",
  // Головна → блоки з оголошеннями. На головній показуються ЛИШЕ VIP-оголошення
  // з чинним оплаченим строком: звичайні та ТОП сюди не потрапляють.
  "home.promoted.kicker": "VIP \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439",
  "home.promoted.title": "\u0420\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u043E\u0432\u0430\u043D\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
  "home.promoted.subtitle": "VIP-\u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u2014 \u043F\u043B\u0430\u0442\u043D\u0435 \u043F\u0456\u0434\u043D\u044F\u0442\u0442\u044F \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0443. \u0422\u0456\u043B\u044C\u043A\u0438 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0437 \u0447\u0438\u043D\u043D\u0438\u043C \u043A\u0443\u043F\u043B\u0435\u043D\u0438\u043C VIP.",
  "home.promoted.all": "\u0423\u0441\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
  "home.promoted.empty.title": "\u0417\u0430\u0440\u0430\u0437 \u043D\u0435\u043C\u0430\u0454 \u0430\u043A\u0442\u0438\u0432\u043D\u0438\u0445 VIP-\u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C",
  "home.promoted.empty.text": "VIP \u2014 \u0446\u0435 \u043F\u043B\u0430\u0442\u043D\u0435 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439. \u0429\u043E\u0439\u043D\u043E \u043F\u0440\u043E\u0434\u0430\u0432\u0435\u0446\u044C \u043E\u043F\u043B\u0430\u0442\u0438\u0442\u044C \u043F\u0456\u0434\u043D\u044F\u0442\u0442\u044F, \u0439\u043E\u0433\u043E \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u0442\u0443\u0442. \u0417\u0432\u0438\u0447\u0430\u0439\u043D\u0438\u043C\u0438 \u0447\u0438 \u0422\u041E\u041F-\u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F\u043C\u0438 \u0446\u0435\u0439 \u0431\u043B\u043E\u043A \u043D\u0435 \u0437\u0430\u043F\u043E\u0432\u043D\u044E\u0454\u0442\u044C\u0441\u044F.",
  "home.promoted.empty.cta": "\u041F\u043E\u0434\u0430\u0442\u0438 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
  "home.newListings.kicker": "\u0429\u043E\u0439\u043D\u043E \u043D\u0430 Market",
  "home.newListings.title": "\u041D\u043E\u0432\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
  "home.newListings.subtitle": "\u0421\u0432\u0456\u0436\u0456 VIP-\u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u2014 \u0437 \u0444\u043E\u0442\u043E, \u0446\u0456\u043D\u043E\u044E, \u043C\u0456\u0441\u0442\u043E\u043C \u0456 \u0434\u0430\u0442\u043E\u044E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457",
  "home.newListings.all": "\u0423\u0441\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
  // Каталог → пояснення платного підняття над першим рядком видачі
  "catalog.topLegend.chip": "\u0422\u041E\u041F",
  "catalog.topLegend": "\u0422\u041E\u041F: {count} \u2014 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0435 \u043F\u0456\u0434\u043D\u044F\u0442\u0442\u044F, \u0446\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0441\u0442\u043E\u044F\u0442\u044C \u043F\u0435\u0440\u0448\u0438\u043C\u0438 \u0443 \u0432\u0438\u0434\u0430\u0447\u0456.",
  "catalog.topLegend.vip": "VIP-\u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0432 \u0431\u043B\u043E\u0446\u0456 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439 \u0456 \u043D\u0435 \u043F\u0456\u0434\u043D\u0456\u043C\u0430\u0454 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456.",
  // Каталог
  "catalog.badge": "\u{1F4E6} Market",
  "catalog.title": "\u041A\u0430\u0442\u0430\u043B\u043E\u0433",
  "catalog.subtitle": "\u0422\u043E\u0432\u0430\u0440\u0438 \u043D\u0430\u043F\u0440\u044F\u043C\u0443 \u0437 \u0442\u043E\u043F-\u043A\u0440\u0430\u0457\u043D \u2014 \u0421\u0428\u0410, \u041D\u0456\u043C\u0435\u0447\u0447\u0438\u043D\u0430, \u0427\u0435\u0445\u0456\u044F, \u0424\u0440\u0430\u043D\u0446\u0456\u044F",
  "catalog.searchPlaceholder": "\u041F\u043E\u0448\u0443\u043A \u0431\u043E\u043A\u0441\u0456\u0432 \u0442\u0430 \u043F\u0430\u043B\u0435\u0442...",
  "catalog.all": "\u0412\u0441\u0456",
  "catalog.boxes": "\u{1F4E6} \u0411\u043E\u043A\u0441\u0438",
  "catalog.pallets": "\u{1F69B} \u041F\u0430\u043B\u0435\u0442\u0438",
  "catalog.reset": "\u2715 \u0421\u043A\u0438\u043D\u0443\u0442\u0438",
  "catalog.boxesTitle": "\u0411\u043E\u043A\u0441\u0438",
  "catalog.boxesSubtitle": "\u0417\u0431\u0456\u0440\u043D\u0456 \u043D\u0430\u0431\u043E\u0440\u0438 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0438 \u2014 \u043E\u0434\u0438\u043D \u0431\u043E\u043A\u0441, \u0431\u0430\u0433\u0430\u0442\u043E \u043A\u043E\u0440\u0438\u0441\u043D\u043E\u0433\u043E \u0434\u043B\u044F \u0434\u043E\u043C\u0443 \u0442\u0430 \u0441\u0442\u0430\u0440\u0442\u0443 \u0432\u043B\u0430\u0441\u043D\u043E\u0457 \u0441\u043F\u0440\u0430\u0432\u0438",
  "catalog.palletsTitle": "\u041F\u0430\u043B\u0435\u0442\u0438",
  "catalog.palletsSubtitle": "\u041E\u043F\u0442\u043E\u0432\u0456 \u043F\u0430\u043B\u0435\u0442\u0438 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0438 \u0434\u043B\u044F \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0456\u0432 \u0442\u0430 \u0432\u0438\u0433\u0456\u0434\u043D\u043E\u0433\u043E \u043F\u0435\u0440\u0435\u043F\u0440\u043E\u0434\u0430\u0436\u0443",
  "catalog.emptyTitle": "\u041F\u043E\u043A\u0438 \u0449\u043E \u043F\u043E\u0440\u043E\u0436\u043D\u044C\u043E",
  "catalog.emptyText": "\u0423 \u0446\u044C\u043E\u043C\u0443 \u0440\u043E\u0437\u0434\u0456\u043B\u0456 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u043F\u043E\u0437\u0438\u0446\u0456\u0439",
  "catalog.nothingFoundTitle": "\u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E",
  "catalog.nothingFoundText": "\u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0437\u043C\u0456\u043D\u0438\u0442\u0438 \u0444\u0456\u043B\u044C\u0442\u0440\u0438 \u0430\u0431\u043E \u043F\u043E\u0448\u0443\u043A\u043E\u0432\u0438\u0439 \u0437\u0430\u043F\u0438\u0442",
  "catalog.resetFilters": "\u0421\u043A\u0438\u043D\u0443\u0442\u0438 \u0444\u0456\u043B\u044C\u0442\u0440\u0438",
  "catalog.ctaTitle": "\u041D\u0435 \u0437\u043D\u0430\u0439\u0448\u043B\u0438 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0438\u0439 \u0442\u043E\u0432\u0430\u0440? \u{1F914}",
  "catalog.ctaText": "\u041D\u0430\u043F\u0438\u0448\u0456\u0442\u044C \u043D\u0430\u043C \u0443 Telegram \u2014 \u043F\u0456\u0434\u0431\u0435\u0440\u0435\u043C\u043E \u0442\u0435, \u0449\u043E \u0432\u0430\u043C \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u043E, \u0442\u0430 \u0437\u0430\u043F\u0440\u043E\u043F\u043E\u043D\u0443\u0454\u043C\u043E \u043D\u0430\u0439\u043A\u0440\u0430\u0449\u0443 \u0446\u0456\u043D\u0443",
  "catalog.ctaTelegram": "\u041D\u0430\u043F\u0438\u0441\u0430\u0442\u0438 \u0432 Telegram",
  // Товар
  "breadcrumb.home": "\u0413\u043E\u043B\u043E\u0432\u043D\u0430",
  "breadcrumb.catalog": "\u041A\u0430\u0442\u0430\u043B\u043E\u0433",
  "product.notFoundTitle": "\u0422\u043E\u0432\u0430\u0440 \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E",
  "product.notFoundText": "\u041C\u043E\u0436\u043B\u0438\u0432\u043E, \u0432\u0456\u043D \u0431\u0443\u0432 \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u0438\u0439 \u0430\u0431\u043E \u0431\u0456\u043B\u044C\u0448\u0435 \u043D\u0435 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439",
  "product.backToCatalog": "\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438\u0441\u044C \u0434\u043E \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443",
  "product.inStock": "\u0412 \u043D\u0430\u044F\u0432\u043D\u043E\u0441\u0442\u0456",
  "product.outOfStock": "\u041F\u0440\u043E\u0434\u0430\u043D\u043E",
  "product.soldHint": "\u0426\u044F \u043F\u043E\u0437\u0438\u0446\u0456\u044F \u0432\u0436\u0435 \u043F\u0440\u043E\u0434\u0430\u043D\u0430. \u041F\u0456\u0434\u0431\u0435\u0440\u0456\u0442\u044C \u0441\u0445\u043E\u0436\u0438\u0439 \u0432\u0430\u0440\u0456\u0430\u043D\u0442 \u0443 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456 \u2014 \u0442\u0430\u043C \u0454 \u0441\u0445\u043E\u0436\u0456 \u0442\u043E\u0432\u0430\u0440\u0438 \u0432 \u043D\u0430\u044F\u0432\u043D\u043E\u0441\u0442\u0456.",
  "product.specs": "\u0425\u0430\u0440\u0430\u043A\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043A\u0438",
  "product.specsExtra": "\u0414\u043E\u0434\u0430\u0442\u043A\u043E\u0432\u0456 \u0445\u0430\u0440\u0430\u043A\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043A\u0438",
  "product.countryLabel": "\u041A\u0440\u0430\u0457\u043D\u0430 \u043F\u043E\u0445\u043E\u0434\u0436\u0435\u043D\u043D\u044F:",
  "product.loginCta": "\u0423\u0432\u0456\u0439\u0442\u0438 \u0432 \u0430\u043A\u0430\u0443\u043D\u0442",
  "product.loginHint": "\u0423\u0432\u0456\u0439\u0434\u0456\u0442\u044C, \u0449\u043E\u0431 \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0442\u043E\u0432\u0430\u0440 \u0432 \u043E\u0431\u0440\u0430\u043D\u0435 \u0442\u0430 \u043D\u0430\u043F\u0438\u0441\u0430\u0442\u0438 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044E",
  "product.accountCta": "\u041C\u0456\u0439 \u043A\u0430\u0431\u0456\u043D\u0435\u0442",
  "product.accountHint": "\u041E\u0431\u0440\u0430\u043D\u0456 \u0442\u043E\u0432\u0430\u0440\u0438, \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u044C \u0456 \u043F\u043E\u0432\u0456\u0434\u043E\u043C\u043B\u0435\u043D\u043D\u044F \u2014 \u0443 \u0432\u0430\u0448\u043E\u043C\u0443 \u043A\u0430\u0431\u0456\u043D\u0435\u0442\u0456",
  "product.feature1.title": "\u0411\u0435\u0437\u043A\u043E\u0448\u0442\u043E\u0432\u043D\u0430 \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u0430",
  "product.feature1.desc": "\u041F\u0440\u0438 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u0456 \u0432\u0456\u0434 2000 \u20B4",
  "product.feature2.title": "\u0413\u0430\u0440\u0430\u043D\u0442\u0456\u044F \u044F\u043A\u043E\u0441\u0442\u0456",
  "product.feature2.desc": "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u0438\u0439 \u0442\u043E\u0432\u0430\u0440",
  "product.feature3.title": "\u041E\u0431\u043C\u0456\u043D \u0442\u0430 \u043F\u043E\u0432\u0435\u0440\u043D\u0435\u043D\u043D\u044F",
  "product.feature3.desc": "\u041F\u0440\u043E\u0442\u044F\u0433\u043E\u043C 14 \u0434\u043D\u0456\u0432",
  "product.feature4.title": "Telegram \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u043A\u0430",
  "product.feature4.desc": "\u0412\u0456\u0434\u043F\u043E\u0432\u0456\u043C\u043E \u0437\u0430 \u0445\u0432\u0438\u043B\u0438\u043D\u0443",
  // Доставка власних позицій сайту (бокси та палети)
  "delivery.freeFromPallets": "\u0414\u043E\u0441\u0442\u0430\u0432\u043A\u0430 \u0432\u0456\u0434 2 \u043F\u0430\u043B\u0435\u0442 \u2014 \u0431\u0435\u0437\u043A\u043E\u0448\u0442\u043E\u0432\u043D\u043E",
  "delivery.freeFromPalletsShort": "\u0412\u0456\u0434 2 \u043F\u0430\u043B\u0435\u0442 \u2014 \u0431\u0435\u0437\u043A\u043E\u0448\u0442\u043E\u0432\u043D\u043E",
  "delivery.freeFromPalletsHint": "\u0417\u0430\u043C\u043E\u0432\u0442\u0435 \u0434\u0432\u0456 \u043F\u0430\u043B\u0435\u0442\u0438 \u0430\u0431\u043E \u0431\u0456\u043B\u044C\u0448\u0435 \u2014 \u043F\u0435\u0440\u0435\u0432\u0435\u0437\u0435\u043D\u043D\u044F \u041D\u043E\u0432\u043E\u044E \u041F\u043E\u0448\u0442\u043E\u044E \u0431\u0435\u0440\u0435\u043C\u043E \u043D\u0430 \u0441\u0435\u0431\u0435. \u041C\u0435\u043D\u0448\u0435 \u2014 \u0437\u0430 \u0442\u0430\u0440\u0438\u0444\u043E\u043C \u043F\u0435\u0440\u0435\u0432\u0456\u0437\u043D\u0438\u043A\u0430.",
  // Статті
  "articles.badge": "\u{1F4DD} \u0411\u043B\u043E\u0433 Market",
  "articles.title": "\u0421\u0442\u0430\u0442\u0442\u0456 \u0442\u0430 \u043F\u043E\u0440\u0430\u0434\u0438",
  "articles.subtitle": "\u041A\u043E\u0440\u0438\u0441\u043D\u0435 \u043F\u0440\u043E \u0431\u043E\u043A\u0441\u0438, \u043F\u0430\u043B\u0435\u0442\u0438 \u0442\u0430 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0443 \u0437 \u0442\u043E\u043F-\u043A\u0440\u0430\u0457\u043D \u2014 \u0421\u0428\u0410, \u041D\u0456\u043C\u0435\u0447\u0447\u0438\u043D\u0430, \u0427\u0435\u0445\u0456\u044F, \u0424\u0440\u0430\u043D\u0446\u0456\u044F",
  "articles.all": "\u0412\u0441\u0456 \u0441\u0442\u0430\u0442\u0442\u0456",
  "articles.emptyText": "\u0412\u043B\u0430\u0441\u043D\u0438\u043A \u0441\u0430\u0439\u0442\u0443 \u0449\u0435 \u043D\u0435 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0432 \u0436\u043E\u0434\u043D\u043E\u0457 \u0441\u0442\u0430\u0442\u0442\u0456",
  "article.sectionTitle": "\u0421\u0442\u0430\u0442\u0442\u0456 \u0442\u0430 \u043F\u043E\u0440\u0430\u0434\u0438",
  "article.sectionSubtitle": "\u041A\u043E\u0440\u0438\u0441\u043D\u0435 \u043F\u0440\u043E \u0431\u043E\u043A\u0441\u0438, \u043F\u0430\u043B\u0435\u0442\u0438 \u0442\u0430 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0443 \u0437 \u0442\u043E\u043F-\u043A\u0440\u0430\u0457\u043D",
  "article.readMore": "\u0427\u0438\u0442\u0430\u0442\u0438 \u0441\u0442\u0430\u0442\u0442\u044E",
  "article.backToSection": "\u041D\u0430\u0437\u0430\u0434 \u0434\u043E \u0440\u043E\u0437\u0434\u0456\u043B\u0443",
  "article.notFoundTitle": "\u0421\u0442\u0430\u0442\u0442\u044E \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E",
  "article.notFoundText": "\u041C\u043E\u0436\u043B\u0438\u0432\u043E, \u0457\u0457 \u0432\u0438\u0434\u0430\u043B\u0438\u043B\u0438 \u0430\u0431\u043E \u0449\u0435 \u043D\u0435 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u043B\u0438",
  "article.telegramCta": "\u0417\u0430\u043F\u0438\u0442\u0430\u0442\u0438 \u0432 Telegram",
  "article.empty": "\u0421\u0442\u0430\u0442\u0442\u0456 \u0437'\u044F\u0432\u043B\u044F\u0442\u044C\u0441\u044F \u043D\u0435\u0437\u0430\u0431\u0430\u0440\u043E\u043C",
  "article.publishedOn": "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u043E",
  "article.countOne": "\u0441\u0442\u0430\u0442\u0442\u044F",
  "article.countFew": "\u0441\u0442\u0430\u0442\u0442\u0456",
  "article.countMany": "\u0441\u0442\u0430\u0442\u0435\u0439",
  "article.telegramMessage": "\u041F\u0440\u0438\u0432\u0456\u0442! \u041F\u0440\u043E\u0447\u0438\u0442\u0430\u0432 \u0441\u0442\u0430\u0442\u0442\u044E \xAB{title}\xBB \u2014 \u0445\u043E\u0447\u0443 \u0434\u0456\u0437\u043D\u0430\u0442\u0438\u0441\u044F \u0431\u0456\u043B\u044C\u0448\u0435.",
  // Часті питання
  "faq.badge": "\u0414\u043E\u0432\u0456\u0434\u043A\u0430",
  "faq.title": "\u0427\u0430\u0441\u0442\u0456 \u043F\u0438\u0442\u0430\u043D\u043D\u044F",
  "faq.subtitle": "\u0417\u0456\u0431\u0440\u0430\u043B\u0438 \u0432\u0441\u0435, \u0449\u043E \u043F\u043E\u043A\u0443\u043F\u0446\u0456 \u043F\u0438\u0442\u0430\u044E\u0442\u044C \u043F\u0435\u0440\u0435\u0434 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F\u043C: \u044F\u043A \u043A\u0443\u043F\u0438\u0442\u0438, \u0441\u043A\u0456\u043B\u044C\u043A\u0438 \u0439\u0434\u0435 \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u0430, \u044F\u043A \u043E\u043F\u043B\u0430\u0442\u0438\u0442\u0438 \u0442\u0430 \u0449\u043E \u0440\u043E\u0431\u0438\u0442\u0438, \u044F\u043A\u0449\u043E \u0449\u043E\u0441\u044C \u043D\u0435 \u0442\u0430\u043A. \u042F\u043A\u0449\u043E \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0456 \u043D\u0435\u043C\u0430\u0454 \u2014 \u043D\u0430\u043F\u0438\u0448\u0456\u0442\u044C \u043D\u0430\u043C \u0443 Telegram.",
  "faq.search": "\u041F\u043E\u0448\u0443\u043A \u043F\u043E \u043F\u0438\u0442\u0430\u043D\u043D\u044F\u0445 \u2014 \u043D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434, \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u0430 \u0430\u0431\u043E \u043E\u043F\u043B\u0430\u0442\u0430",
  "faq.topics": "\u0422\u0435\u043C\u0438",
  "faq.all": "\u0423\u0441\u0456 \u043F\u0438\u0442\u0430\u043D\u043D\u044F",
  "faq.emptyTitle": "\u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E",
  "faq.emptyText": "\u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0456\u043D\u0448\u0435 \u0441\u043B\u043E\u0432\u043E \u0430\u0431\u043E \u043E\u0431\u0435\u0440\u0456\u0442\u044C \u0456\u043D\u0448\u0443 \u0442\u0435\u043C\u0443 \u2014 \u043C\u043E\u0436\u043B\u0438\u0432\u043E, \u043F\u0438\u0442\u0430\u043D\u043D\u044F \u0441\u0444\u043E\u0440\u043C\u0443\u043B\u044C\u043E\u0432\u0430\u043D\u0435 \u0456\u043D\u0430\u043A\u0448\u0435.",
  "faq.reset": "\u0421\u043A\u0438\u043D\u0443\u0442\u0438 \u043F\u043E\u0448\u0443\u043A",
  "faq.clearSearch": "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u0438 \u043F\u043E\u0448\u0443\u043A",
  "faq.helpTitle": "\u041D\u0435 \u0437\u043D\u0430\u0439\u0448\u043B\u0438 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u044C?",
  "faq.helpText": "\u041D\u0430\u043F\u0438\u0448\u0456\u0442\u044C \u0443 Telegram \u2014 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u043C\u043E \u043F\u0440\u043E\u0442\u044F\u0433\u043E\u043C 15\u201330 \u0445\u0432\u0438\u043B\u0438\u043D.",
  "faq.helpButton": "\u041D\u0430\u043F\u0438\u0441\u0430\u0442\u0438 \u0432 Telegram",
  "faq.usefulTitle": "\u041A\u043E\u0440\u0438\u0441\u043D\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438",
  "faq.ctaTitle": "\u0417\u0430\u043B\u0438\u0448\u0438\u043B\u043E\u0441\u044C \u043F\u0438\u0442\u0430\u043D\u043D\u044F?",
  "faq.ctaText": "\u041D\u0430\u043F\u0438\u0448\u0456\u0442\u044C \u043D\u0430\u043C \u0443 Telegram \u2014 \u043F\u0456\u0434\u043A\u0430\u0436\u0435\u043C\u043E, \u044F\u043A\u0438\u0439 \u0431\u043E\u043A\u0441 \u0447\u0438 \u043F\u0430\u043B\u0435\u0442\u0430 \u043F\u0456\u0434\u0456\u0439\u0434\u0435 \u0441\u0430\u043C\u0435 \u0432\u0430\u043C, \u0456 \u043F\u043E\u0440\u0430\u0445\u0443\u0454\u043C\u043E \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u0443 \u0443 \u0432\u0430\u0448\u0435 \u043C\u0456\u0441\u0442\u043E.",
  "faq.ctaButton": "\u041D\u0430\u043F\u0438\u0441\u0430\u0442\u0438 \u0432 Telegram",
  "faq.teaserBadge": "\u041F\u0438\u0442\u0430\u043D\u043D\u044F \u0442\u0430 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0456",
  "faq.teaserTitle": "\u0427\u0430\u0441\u0442\u0456 \u043F\u0438\u0442\u0430\u043D\u043D\u044F",
  "faq.teaserText": "\u041A\u043E\u0440\u043E\u0442\u043A\u043E \u043F\u0440\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F, \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u0443, \u043E\u043F\u043B\u0430\u0442\u0443 \u0442\u0430 \u043F\u043E\u0432\u0435\u0440\u043D\u0435\u043D\u043D\u044F. \u041F\u043E\u0432\u043D\u0438\u0439 \u043F\u0435\u0440\u0435\u043B\u0456\u043A \u2014 \u043D\u0430 \u043E\u043A\u0440\u0435\u043C\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456.",
  "faq.teaserLink": "\u0423\u0441\u0456 \u043F\u0438\u0442\u0430\u043D\u043D\u044F",
  // Підвал
  "footer.description": "\u0411\u043E\u043A\u0441\u0438 \u0442\u0430 \u043F\u0430\u043B\u0435\u0442\u0438 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0438 \u043D\u0430\u043F\u0440\u044F\u043C\u0443 \u0437 \u0442\u043E\u043F-\u043A\u0440\u0430\u0457\u043D \u0441\u0432\u0456\u0442\u0443 \u2014 \u0421\u0428\u0410, \u041D\u0456\u043C\u0435\u0447\u0447\u0438\u043D\u0430, \u0427\u0435\u0445\u0456\u044F, \u0424\u0440\u0430\u043D\u0446\u0456\u044F. \u0412\u0438\u0433\u0456\u0434\u043D\u0456 \u0446\u0456\u043D\u0438 \u0434\u043B\u044F \u0434\u043E\u043C\u0443 \u0442\u0430 \u0431\u0456\u0437\u043D\u0435\u0441\u0443.",
  "footer.shopTitle": "\u041C\u0430\u0433\u0430\u0437\u0438\u043D",
  "footer.infoTitle": "\u0406\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0456\u044F",
  "footer.contactsTitle": "\u041A\u043E\u043D\u0442\u0430\u043A\u0442\u0438",
  "footer.catalog": "\u041A\u0430\u0442\u0430\u043B\u043E\u0433",
  "footer.boxes": "\u0411\u043E\u043A\u0441\u0438",
  "footer.pallets": "\u041F\u0430\u043B\u0435\u0442\u0438",
  "footer.about": "\u041F\u0440\u043E \u043D\u0430\u0441",
  "footer.delivery": "\u0414\u043E\u0441\u0442\u0430\u0432\u043A\u0430 \u0442\u0430 \u043E\u043F\u043B\u0430\u0442\u0430",
  "footer.returns": "\u041F\u043E\u0432\u0435\u0440\u043D\u0435\u043D\u043D\u044F",
  "footer.contacts": "\u041A\u043E\u043D\u0442\u0430\u043A\u0442\u0438",
  "footer.articles": "\u0421\u0442\u0430\u0442\u0442\u0456",
  "footer.faq": "\u0427\u0430\u0441\u0442\u0456 \u043F\u0438\u0442\u0430\u043D\u043D\u044F",
  "footer.sellers": "\u041F\u0440\u043E\u0434\u0430\u0432\u0446\u0456",
  "footer.tariffs": "\u0422\u0430\u0440\u0438\u0444\u0438 \u0442\u0430 \u043F\u0440\u043E\u0441\u0443\u0432\u0430\u043D\u043D\u044F",
  "footer.sellerJoin": "\u041F\u0440\u043E\u0434\u0430\u0432\u0430\u0442\u0438 \u043D\u0430 Market",
  "footer.jobs": "\u0420\u043E\u0431\u043E\u0442\u0430 \u0442\u0430 \u0432\u0430\u043A\u0430\u043D\u0441\u0456\u0457",
  "footer.telegramHandle": "@Box_Pallet",
  "footer.phone": "+38 (050) 532-45-61",
  "footer.email": "info@boxamazon.ua",
  "footer.hours": "\u041F\u043D\u2013\u041D\u0434: 9:00 \u2013 16:00",
  "footer.address": "\u041A\u0438\u0457\u0432, \u0432\u0443\u043B. \u041D\u0430\u0431\u0435\u0440\u0435\u0436\u043D\u043E-\u041B\u0443\u0433\u043E\u0432\u0430, 8",
  "footer.copyright": "\u0412\u0441\u0456 \u043F\u0440\u0430\u0432\u0430 \u0437\u0430\u0445\u0438\u0449\u0435\u043D\u0456.",
  "footer.made": "\u0417\u0440\u043E\u0431\u043B\u0435\u043D\u043E \u0437 \u2764\uFE0F \u0432 \u0423\u043A\u0440\u0430\u0457\u043D\u0456",
  // Робота та вакансії
  "jobs.badge": "\u0420\u043E\u0431\u043E\u0442\u0430 \u0442\u0430 \u0432\u0430\u043A\u0430\u043D\u0441\u0456\u0457",
  "jobs.title": "\u0420\u043E\u0431\u043E\u0442\u0430 \u0432 \u0423\u043A\u0440\u0430\u0457\u043D\u0456",
  "jobs.subtitle": "\u0412\u0430\u043A\u0430\u043D\u0441\u0456\u0457 \u0441\u043A\u043B\u0430\u0434\u0443, \u043F\u0440\u043E\u0434\u0430\u0436\u0456\u0432, \u043B\u043E\u0433\u0456\u0441\u0442\u0438\u043A\u0438 \u0442\u0430 \u0441\u0435\u0440\u0432\u0456\u0441\u0443. \u041E\u0431\u0438\u0440\u0430\u0439\u0442\u0435 \u043F\u043E\u0441\u0430\u0434\u0443, \u0447\u0438\u0442\u0430\u0439\u0442\u0435 \u0443\u043C\u043E\u0432\u0438 \u0439 \u0432\u0456\u0434\u0433\u0443\u043A\u0443\u0439\u0442\u0435\u0441\u044F \u0432 \u043E\u0434\u0438\u043D \u043A\u043B\u0456\u043A.",
  "jobs.searchPlaceholder": "\u041F\u043E\u0441\u0430\u0434\u0430, \u043A\u043E\u043C\u043F\u0430\u043D\u0456\u044F \u0430\u0431\u043E \u043C\u0456\u0441\u0442\u043E",
  "jobs.postCta": "\u0420\u043E\u0437\u043C\u0456\u0441\u0442\u0438\u0442\u0438 \u0432\u0430\u043A\u0430\u043D\u0441\u0456\u044E",
  "jobs.emptyTitle": "\u0412\u0430\u043A\u0430\u043D\u0441\u0456\u0439 \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E",
  "jobs.emptyText": "\u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0456\u043D\u0448\u0438\u0439 \u0437\u0430\u043F\u0438\u0442 \u0430\u0431\u043E \u0441\u043A\u0438\u043D\u044C\u0442\u0435 \u0444\u0456\u043B\u044C\u0442\u0440\u0438 \u2014 \u043C\u043E\u0436\u043B\u0438\u0432\u043E, \u043F\u0456\u0434\u0456\u0439\u0434\u0435 \u0456\u043D\u0448\u0430 \u043F\u043E\u0441\u0430\u0434\u0430.",
  // Картка товару
  "itemCard.hit": "\u0425\u0456\u0442 \u{1F525}",
  "itemCard.outOfStock": "\u041F\u0440\u043E\u0434\u0430\u043D\u043E",
  "itemCard.preorder": "\u041F\u0440\u043E\u0434\u0430\u043D\u043E",
  "itemCard.telegram": "\u0423\u0442\u043E\u0447\u043D\u0438\u0442\u0438 \u0446\u0456\u043D\u0443",
  // Особистий кабінет
  "account.badge": "\u{1F464} \u041E\u0441\u043E\u0431\u0438\u0441\u0442\u0438\u0439 \u043A\u0430\u0431\u0456\u043D\u0435\u0442",
  "account.title": "\u041C\u0456\u0439 \u043A\u0430\u0431\u0456\u043D\u0435\u0442",
  "account.subtitle": "\u0412\u0430\u0448 \u043F\u0440\u043E\u0444\u0456\u043B\u044C, \u0440\u0435\u0439\u0442\u0438\u043D\u0433 \u0442\u0430 \u0430\u043A\u0442\u0438\u0432\u043D\u0456\u0441\u0442\u044C \u043D\u0430 \u0441\u0430\u0439\u0442\u0456",
  "account.logout": "\u0412\u0438\u0439\u0442\u0438",
  "account.signingOut": "\u0412\u0438\u0445\u0456\u0434\u2026",
  "account.memberSince": "\u0417 \u043D\u0430\u043C\u0438 \u0437",
  "account.lastLogin": "\u041E\u0441\u0442\u0430\u043D\u043D\u0456\u0439 \u0432\u0445\u0456\u0434",
  "account.statusActive": "\u0410\u043A\u0430\u0443\u043D\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u0438\u0439",
  "account.ratingTitle": "\u041C\u0456\u0439 \u0440\u0435\u0439\u0442\u0438\u043D\u0433",
  "account.ratingHint": "\u041E\u0446\u0456\u043D\u043A\u0443 \u0441\u0442\u0430\u0432\u0438\u0442\u044C \u0432\u043B\u0430\u0441\u043D\u0438\u043A \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0443 \u2014 \u0432\u043E\u043D\u0430 \u0437\u0440\u043E\u0441\u0442\u0430\u0454 \u0437 \u043A\u043E\u0436\u043D\u0438\u043C \u0432\u0434\u0430\u043B\u0438\u043C \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F\u043C.",
  "account.ratingNone": "\u041E\u0446\u0456\u043D\u043A\u0438 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454. \u0417\u0440\u043E\u0431\u0456\u0442\u044C \u043F\u0435\u0440\u0448\u0435 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u2014 \u0456 \u0432\u043B\u0430\u0441\u043D\u0438\u043A \u043F\u043E\u0441\u0442\u0430\u0432\u0438\u0442\u044C \u0432\u0430\u043C \u0440\u0435\u0439\u0442\u0438\u043D\u0433.",
  "account.toCatalog": "\u0414\u043E \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443",
  "account.activityTitle": "\u0410\u043A\u0442\u0438\u0432\u043D\u0456\u0441\u0442\u044C",
  "account.activityEmpty": "\u0422\u0443\u0442 \u0437\u2019\u044F\u0432\u043B\u044F\u0442\u044C\u0441\u044F \u0432\u0430\u0448\u0456 \u0434\u0456\u0457 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456",
  "account.guestTitle": "\u0421\u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C",
  "account.guestText": "\u041E\u0441\u043E\u0431\u0438\u0441\u0442\u0438\u0439 \u043A\u0430\u0431\u0456\u043D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u043F\u0456\u0441\u043B\u044F \u0432\u0445\u043E\u0434\u0443. \u0423\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u0441\u0432\u0456\u0439 \u0430\u043A\u0430\u0443\u043D\u0442 \u0430\u0431\u043E \u0441\u0442\u0432\u043E\u0440\u0456\u0442\u044C \u043D\u043E\u0432\u0438\u0439 \u2014 \u0446\u0435 \u0437\u0430\u0439\u043C\u0435 \u0445\u0432\u0438\u043B\u0438\u043D\u0443.",
  "account.guestLogin": "\u0423\u0432\u0456\u0439\u0442\u0438",
  "account.guestRegister": "\u0417\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u0443\u0432\u0430\u0442\u0438\u0441\u044F",
  "account.event.registered": "\u0410\u043A\u0430\u0443\u043D\u0442 \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u043E",
  "account.event.registeredText": "\u0412\u0438 \u0437\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u0443\u0432\u0430\u043B\u0438\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 Market",
  "account.event.lastLogin": "\u041E\u0441\u0442\u0430\u043D\u043D\u0456\u0439 \u0432\u0445\u0456\u0434",
  "account.event.lastLoginText": "\u0412\u0438 \u0443\u0432\u0456\u0439\u0448\u043B\u0438 \u0443 \u0441\u0432\u0456\u0439 \u043A\u0430\u0431\u0456\u043D\u0435\u0442",
  "account.event.rating": "\u041E\u0442\u0440\u0438\u043C\u0430\u043D\u043E \u0440\u0435\u0439\u0442\u0438\u043D\u0433",
  "account.event.ratingText": "\u0412\u043B\u0430\u0441\u043D\u0438\u043A \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0443 \u043F\u043E\u0441\u0442\u0430\u0432\u0438\u0432 \u0432\u0430\u043C \u043E\u0446\u0456\u043D\u043A\u0443",
  "account.tabsLabel": "\u0420\u043E\u0437\u0434\u0456\u043B\u0438 \u043A\u0430\u0431\u0456\u043D\u0435\u0442\u0443",
  "account.tabOverview": "\u041E\u0433\u043B\u044F\u0434",
  "account.tabSettings": "\u041D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F",
  "account.loginLabel": "\u041B\u043E\u0433\u0456\u043D",
  "account.settings.title": "\u041D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F",
  "account.settings.subtitle": "\u0417\u043C\u0456\u043D\u0456\u0442\u044C \u043B\u043E\u0433\u0456\u043D, \u0456\u043C\u2019\u044F, \u0442\u0435\u043B\u0435\u0444\u043E\u043D \u0430\u0431\u043E \u043F\u0430\u0440\u043E\u043B\u044C. \u041F\u043E\u0448\u0442\u0443 \u0437\u043C\u0456\u043D\u044E\u0454 \u043B\u0438\u0448\u0435 \u0442\u0435\u0445\u043D\u0456\u0447\u043D\u0430 \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u043A\u0430.",
  "account.settings.login": "\u041B\u043E\u0433\u0456\u043D",
  "account.settings.loginHint": "\u041D\u0438\u043C \u043C\u043E\u0436\u043D\u0430 \u0432\u0445\u043E\u0434\u0438\u0442\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442 \u0437\u0430\u043C\u0456\u0441\u0442\u044C \u043F\u043E\u0448\u0442\u0438",
  "account.settings.loginPlaceholder": "my-login",
  "account.settings.name": "\u0406\u043C\u2019\u044F",
  "account.settings.namePlaceholder": "\u0412\u0430\u0448\u0435 \u0456\u043C\u2019\u044F",
  "account.settings.phone": "\u0422\u0435\u043B\u0435\u0444\u043E\u043D",
  "account.settings.phoneHint": "\u0429\u043E\u0431 \u043C\u0438 \u043C\u043E\u0433\u043B\u0438 \u0437\u0432\u2019\u044F\u0437\u0430\u0442\u0438\u0441\u044F \u0449\u043E\u0434\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F",
  "account.settings.phonePlaceholder": "+380 67 123 45 67",
  "account.settings.email": "\u0415\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u0430 \u043F\u043E\u0448\u0442\u0430",
  "account.settings.emailHint": "\u041F\u043E\u0448\u0442\u0443 \u0437\u043C\u0456\u043D\u044E\u0454 \u043B\u0438\u0448\u0435 \u0442\u0435\u0445\u043D\u0456\u0447\u043D\u0430 \u043F\u0456\u0434\u0442\u0440\u0438\u043C\u043A\u0430 \u2014 \u043D\u0430\u043F\u0438\u0448\u0456\u0442\u044C \u043D\u0430\u043C \u0443 Telegram",
  "account.settings.passwordTitle": "\u0417\u043C\u0456\u043D\u0430 \u043F\u0430\u0440\u043E\u043B\u044F",
  "account.settings.passwordHint": "\u0417\u0430\u043F\u043E\u0432\u043D\u0456\u0442\u044C, \u043B\u0438\u0448\u0435 \u044F\u043A\u0449\u043E \u0445\u043E\u0447\u0435\u0442\u0435 \u0437\u043C\u0456\u043D\u0438\u0442\u0438 \u043F\u0430\u0440\u043E\u043B\u044C. \u0406\u043D\u0430\u043A\u0448\u0435 \u0437\u0430\u043B\u0438\u0448\u0442\u0435 \u043F\u043E\u043B\u044F \u043F\u043E\u0440\u043E\u0436\u043D\u0456\u043C\u0438.",
  "account.settings.currentPassword": "\u041F\u043E\u0442\u043E\u0447\u043D\u0438\u0439 \u043F\u0430\u0440\u043E\u043B\u044C",
  "account.settings.newPassword": "\u041D\u043E\u0432\u0438\u0439 \u043F\u0430\u0440\u043E\u043B\u044C",
  "account.settings.repeatPassword": "\u041F\u043E\u0432\u0442\u043E\u0440\u0456\u0442\u044C \u043F\u0430\u0440\u043E\u043B\u044C",
  "account.settings.passwordPlaceholder": "\u2022\u2022\u2022\u2022\u2022\u2022",
  "account.settings.save": "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438",
  "account.settings.saving": "\u0417\u0431\u0435\u0440\u0456\u0433\u0430\u0454\u043C\u043E\u2026",
  "account.settings.saved": "\u0417\u043C\u0456\u043D\u0438 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E",
  "account.settings.saveError": "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438",
  "account.settings.footnote": "\u0417\u043C\u0456\u043D\u0438 \u0437\u0430\u0441\u0442\u043E\u0441\u043E\u0432\u0443\u044E\u0442\u044C\u0441\u044F \u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0441\u043B\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043D\u044F.",
  "account.settings.loginError": "3\u201332 \u0441\u0438\u043C\u0432\u043E\u043B\u0438: \u043B\u0430\u0442\u0438\u043D\u0441\u044C\u043A\u0456 \u043B\u0456\u0442\u0435\u0440\u0438, \u0446\u0438\u0444\u0440\u0438, \u043A\u0440\u0430\u043F\u043A\u0430, \u0434\u0435\u0444\u0456\u0441 \u0430\u0431\u043E \u043F\u0456\u0434\u043A\u0440\u0435\u0441\u043B\u0435\u043D\u043D\u044F",
  "account.settings.nameError": "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0456\u043C\u2019\u044F (\u043C\u0456\u043D\u0456\u043C\u0443\u043C 2 \u0441\u0438\u043C\u0432\u043E\u043B\u0438)",
  "account.settings.phoneError": "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043D\u043E\u043C\u0435\u0440 \u043F\u043E\u0432\u043D\u0456\u0441\u0442\u044E: +380 XX XXX XX XX",
  "account.settings.passwordError": "\u041D\u043E\u0432\u0438\u0439 \u043F\u0430\u0440\u043E\u043B\u044C \u043C\u0430\u0454 \u043C\u0456\u0441\u0442\u0438\u0442\u0438 \u0449\u043E\u043D\u0430\u0439\u043C\u0435\u043D\u0448\u0435 6 \u0441\u0438\u043C\u0432\u043E\u043B\u0456\u0432",
  "account.settings.repeatError": "\u041F\u0430\u0440\u043E\u043B\u0456 \u043D\u0435 \u0437\u0431\u0456\u0433\u0430\u044E\u0442\u044C\u0441\u044F",
  "account.settings.currentRequired": "\u0412\u0432\u0435\u0434\u0456\u0442\u044C \u043F\u043E\u0442\u043E\u0447\u043D\u0438\u0439 \u043F\u0430\u0440\u043E\u043B\u044C, \u0449\u043E\u0431 \u0437\u043C\u0456\u043D\u0438\u0442\u0438 \u0439\u043E\u0433\u043E",
  // Вхід і реєстрація
  "auth.backHome": "\u041D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0443",
  "auth.field.identifier": "\u041F\u043E\u0448\u0442\u0430 \u0430\u0431\u043E \u043B\u043E\u0433\u0456\u043D",
  "auth.field.password": "\u041F\u0430\u0440\u043E\u043B\u044C",
  "auth.field.name": "\u0406\u043C'\u044F",
  "auth.field.email": "\u0415\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u0430 \u043F\u043E\u0448\u0442\u0430",
  "auth.field.repeat": "\u041F\u043E\u0432\u0442\u043E\u0440\u0456\u0442\u044C \u043F\u0430\u0440\u043E\u043B\u044C",
  "auth.placeholder.identifier": "you@example.com",
  "auth.placeholder.password": "\u0412\u0430\u0448 \u043F\u0430\u0440\u043E\u043B\u044C",
  "auth.placeholder.name": "\u041E\u043B\u0435\u043D\u0430 \u041A\u043E\u0432\u0430\u043B\u044C\u0447\u0443\u043A",
  "auth.placeholder.email": "you@example.com",
  "auth.placeholder.passwordNew": "\u041C\u0456\u043D\u0456\u043C\u0443\u043C 6 \u0441\u0438\u043C\u0432\u043E\u043B\u0456\u0432",
  "auth.placeholder.passwordRepeat": "\u0429\u0435 \u0440\u0430\u0437 \u043F\u0430\u0440\u043E\u043B\u044C",
  "auth.login.badge": "\u0412\u0445\u0456\u0434",
  "auth.login.title": "\u0412\u0445\u0456\u0434 \u0432 \u0430\u043A\u0430\u0443\u043D\u0442",
  "auth.login.subtitle": "\u0423\u0432\u0456\u0439\u0434\u0456\u0442\u044C, \u0449\u043E\u0431 \u0431\u0430\u0447\u0438\u0442\u0438 \u0441\u0432\u0456\u0439 \u0440\u0435\u0439\u0442\u0438\u043D\u0433 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044E \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0456.",
  "auth.login.noAccount": "\u0429\u0435 \u043D\u0435\u043C\u0430\u0454 \u0430\u043A\u0430\u0443\u043D\u0442\u0430?",
  "auth.login.registerLink": "\u0417\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u0443\u0432\u0430\u0442\u0438\u0441\u044F",
  "auth.login.submit": "\u0423\u0432\u0456\u0439\u0442\u0438",
  "auth.login.submitting": "\u0412\u0445\u043E\u0434\u0438\u043C\u043E\u2026",
  "auth.login.wrong": "\u041D\u0435\u0432\u0456\u0440\u043D\u0430 \u043F\u043E\u0448\u0442\u0430, \u043B\u043E\u0433\u0456\u043D \u0430\u0431\u043E \u043F\u0430\u0440\u043E\u043B\u044C",
  "auth.login.blocked": "\u0410\u043A\u0430\u0443\u043D\u0442 \u0437\u0430\u0431\u043B\u043E\u043A\u043E\u0432\u0430\u043D\u043E. \u0417\u0432\u0435\u0440\u043D\u0456\u0442\u044C\u0441\u044F \u0434\u043E \u0430\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u0430.",
  "auth.login.genericError": "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0443\u0432\u0456\u0439\u0442\u0438",
  "auth.login.identifierError": "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043F\u043E\u0448\u0442\u0443 \u0430\u0431\u043E \u043B\u043E\u0433\u0456\u043D",
  "auth.login.passwordRequired": "\u0412\u0432\u0435\u0434\u0456\u0442\u044C \u043F\u0430\u0440\u043E\u043B\u044C",
  "auth.register.badge": "\u0420\u0435\u0454\u0441\u0442\u0440\u0430\u0446\u0456\u044F",
  "auth.register.title": "\u0421\u0442\u0432\u043E\u0440\u0456\u0442\u044C \u0430\u043A\u0430\u0443\u043D\u0442",
  "auth.register.subtitle": "\u0410\u043A\u0430\u0443\u043D\u0442 \u0430\u043A\u0442\u0438\u0432\u0443\u0454\u0442\u044C\u0441\u044F \u043E\u0434\u0440\u0430\u0437\u0443 \u2014 \u0431\u0435\u0437 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043D\u044F \u043F\u043E\u0448\u0442\u043E\u044E. \u0423 \u043D\u044C\u043E\u043C\u0443 \u0432\u0438 \u0431\u0430\u0447\u0438\u0442\u0435 \u0441\u0432\u0456\u0439 \u0440\u0435\u0439\u0442\u0438\u043D\u0433 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044E.",
  "auth.register.haveAccount": "\u0412\u0436\u0435 \u043C\u0430\u0454\u0442\u0435 \u0430\u043A\u0430\u0443\u043D\u0442?",
  "auth.register.loginLink": "\u0423\u0432\u0456\u0439\u0442\u0438",
  "auth.register.submit": "\u0417\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u0443\u0432\u0430\u0442\u0438\u0441\u044F",
  "auth.register.submitting": "\u0421\u0442\u0432\u043E\u0440\u044E\u0454\u043C\u043E \u0430\u043A\u0430\u0443\u043D\u0442\u2026",
  "auth.register.nameError": "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0456\u043C\u2019\u044F (\u043C\u0456\u043D\u0456\u043C\u0443\u043C 2 \u0441\u0438\u043C\u0432\u043E\u043B\u0438)",
  "auth.register.emailError": "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0443 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u0443 \u043F\u043E\u0448\u0442\u0443",
  "auth.register.passwordError": "\u041F\u0430\u0440\u043E\u043B\u044C \u043C\u0430\u0454 \u043C\u0456\u0441\u0442\u0438\u0442\u0438 \u0449\u043E\u043D\u0430\u0439\u043C\u0435\u043D\u0448\u0435 6 \u0441\u0438\u043C\u0432\u043E\u043B\u0456\u0432",
  "auth.register.repeatError": "\u041F\u0430\u0440\u043E\u043B\u0456 \u043D\u0435 \u0437\u0431\u0456\u0433\u0430\u044E\u0442\u044C\u0441\u044F",
  "auth.register.genericError": "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0441\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0430\u043A\u0430\u0443\u043D\u0442",
  // Сторінки сайту
  "page.notFoundTitle": "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E",
  "page.notFoundText": "\u041C\u043E\u0436\u043B\u0438\u0432\u043E, \u0457\u0457 \u043F\u0435\u0440\u0435\u0439\u043C\u0435\u043D\u0443\u0432\u0430\u043B\u0438 \u0430\u0431\u043E \u0432\u0438\u0434\u0430\u043B\u0438\u043B\u0438",
  "page.backHome": "\u041D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0443",
  "page.emptyText": "\u041E\u043F\u0438\u0441 \u0446\u0456\u0454\u0457 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0449\u0435 \u043D\u0435 \u0434\u043E\u0434\u0430\u043D\u043E",
  "page.ctaTitle": "\u0417\u0430\u043B\u0438\u0448\u0438\u043B\u0438\u0441\u044C \u043F\u0438\u0442\u0430\u043D\u043D\u044F?",
  "page.ctaText": "\u041D\u0430\u043F\u0438\u0448\u0456\u0442\u044C \u043D\u0430\u043C \u0443 Telegram \u2014 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u043C\u043E \u0437\u0430 \u0445\u0432\u0438\u043B\u0438\u043D\u0443",
  "page.otherTitle": "\u0406\u043D\u0448\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438"
};
var SiteTextsContext = createContext(null);
function SiteTextsProvider({ children }) {
  const [texts, setTexts] = useState({});
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const records = await list("siteTexts");
      const map = {};
      (Array.isArray(records) ? records : []).forEach((r) => {
        if (r && r.key) map[r.key] = r.value != null ? String(r.value) : "";
      });
      setTexts(map);
    } catch (err) {
      console.error("Failed to load site texts:", err);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const t = useCallback(
    (key, fallback = "") => {
      if (key == null) return fallback;
      if (texts[key] !== void 0) return texts[key];
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) return DEFAULTS[key];
      return fallback;
    },
    [texts]
  );
  const value = useMemo(
    () => ({ texts, t, loading, refresh: load }),
    [texts, t, loading, load]
  );
  return /* @__PURE__ */ jsx2(SiteTextsContext.Provider, { value, children });
}
function useSiteTexts() {
  const ctx = useContext(SiteTextsContext);
  if (!ctx) throw new Error("useSiteTexts must be used inside <SiteTextsProvider>");
  return ctx;
}

// src/features/catalog/TopLegend.jsx
import { jsx as jsx3, jsxs as jsxs2 } from "react/jsx-runtime";
function TopLegend({ count = 0, className = "" }) {
  const { t } = useSiteTexts();
  const total = Math.max(0, Math.round(Number(count) || 0));
  if (total <= 0) return null;
  return /* @__PURE__ */ jsxs2(
    "div",
    {
      className: `mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b border-line pb-2.5 ${className}`,
      children: [
        /* @__PURE__ */ jsx3(TierMark, { tier: "top" }),
        /* @__PURE__ */ jsxs2("p", { className: "min-w-0 font-sans text-[11px] leading-snug text-text-muted", children: [
          t(
            "catalog.topLegend",
            "\u0422\u041E\u041F: {count} \u2014 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0435 \u043F\u0456\u0434\u043D\u044F\u0442\u0442\u044F, \u0446\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0441\u0442\u043E\u044F\u0442\u044C \u043F\u0435\u0440\u0448\u0438\u043C\u0438 \u0443 \u0432\u0438\u0434\u0430\u0447\u0456."
          ).replace("{count}", String(total)),
          " ",
          /* @__PURE__ */ jsx3("span", { className: "hidden sm:inline", children: t(
            "catalog.topLegend.vip",
            "VIP-\u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0432 \u0431\u043B\u043E\u0446\u0456 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439 \u0456 \u043D\u0435 \u043F\u0456\u0434\u043D\u0456\u043C\u0430\u0454 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456."
          ) })
        ] })
      ]
    }
  );
}

// src/features/home/PromotedRow.jsx
import { useMemo as useMemo5 } from "react";
import { Link as Link2 } from "react-router-dom";

// src/store/authStore.jsx
import { createContext as createContext2, useCallback as useCallback2, useContext as useContext2, useEffect as useEffect3, useMemo as useMemo2, useState as useState2 } from "react";

// src/lib/deviceId.js
var KEY = "bp_device_id";
function randomId() {
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function getDeviceId() {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored && stored.length >= 16) return stored;
    const fresh = randomId();
    localStorage.setItem(KEY, fresh);
    return fresh;
  } catch {
    return "";
  }
}
function deviceHeaders() {
  const id = getDeviceId();
  return id ? { "X-Device-Id": id } : {};
}

// src/services/authApi.js
var TOKEN_KEY = "bp_user_token";
function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
}
function setStoredToken(token2) {
  try {
    if (token2) localStorage.setItem(TOKEN_KEY, token2);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
  }
}
async function request2(path, { method = "GET", body, token: token2 } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...body ? { "Content-Type": "application/json" } : {},
      ...token2 ? { Authorization: `Bearer ${token2}` } : {},
      // The browser's own handle — the server stores it with the account so the
      // owner sees «Chrome · Windows · комп’ютер» and can block that device.
      ...deviceHeaders()
    },
    ...body ? { body: JSON.stringify(body) } : {}
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0438\u043A\u043E\u043D\u0430\u0442\u0438 \u0437\u0430\u043F\u0438\u0442");
    error.status = response.status;
    error.captchaRequired = Boolean(data?.captchaRequired);
    error.retryAfter = data?.retryAfter ?? null;
    throw error;
  }
  return data;
}
async function register({ name, email, phone, password, login: login2, captchaId, captchaAnswer }) {
  const data = await request2("/auth/register", {
    method: "POST",
    body: { name, email, phone, password, login: login2, captchaId, captchaAnswer }
  });
  setStoredToken(data.token);
  return data.user;
}
async function login({ email, password, login: login2, captchaId, captchaAnswer }) {
  const data = await request2("/auth/login", {
    method: "POST",
    body: { email, login: login2, password, captchaId, captchaAnswer }
  });
  setStoredToken(data.token);
  return data.user;
}
async function updateProfile({ login: login2, name, phone, avatarUrl, currentPassword, newPassword }) {
  const token2 = getStoredToken();
  if (!token2) throw new Error("\u041F\u043E\u0442\u0440\u0456\u0431\u043D\u043E \u0443\u0432\u0456\u0439\u0442\u0438 \u0432 \u0430\u043A\u0430\u0443\u043D\u0442");
  return request2("/auth/profile", {
    method: "PATCH",
    token: token2,
    body: { login: login2, name, phone, avatarUrl, currentPassword, newPassword }
  });
}
async function uploadAvatar(file) {
  const token2 = getStoredToken();
  if (!token2) throw new Error("\u041F\u043E\u0442\u0440\u0456\u0431\u043D\u043E \u0443\u0432\u0456\u0439\u0442\u0438 \u0432 \u0430\u043A\u0430\u0443\u043D\u0442");
  const form = new FormData();
  form.append("file", file);
  const response = await fetch("/api/me/avatar", {
    method: "POST",
    headers: { Authorization: `Bearer ${token2}` },
    body: form
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u0444\u043E\u0442\u043E");
  return data;
}
async function me() {
  const token2 = getStoredToken();
  if (!token2) return null;
  try {
    return await request2("/auth/me", { token: token2 });
  } catch (error) {
    if (error.status === 401 || error.status === 403) setStoredToken(null);
    return null;
  }
}
async function logout() {
  const token2 = getStoredToken();
  setStoredToken(null);
  if (!token2) return;
  try {
    await request2("/auth/logout", { method: "POST", token: token2 });
  } catch {
  }
}

// src/services/sessionClient.js
async function sessionRequest(path, { method = "GET", body } = {}) {
  const token2 = getStoredToken();
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...body ? { "Content-Type": "application/json" } : {},
      ...token2 ? { Authorization: `Bearer ${token2}` } : {},
      // Which browser this is — the server turns it into the device key the
      // owner sees in the panel and can block.
      ...deviceHeaders()
    },
    ...body ? { body: JSON.stringify(body) } : {}
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0438\u043A\u043E\u043D\u0430\u0442\u0438 \u0437\u0430\u043F\u0438\u0442");
    error.status = response.status;
    error.captchaRequired = Boolean(data?.captchaRequired);
    error.retryAfter = data?.retryAfter ?? null;
    error.code = data?.code || "";
    error.needsPlan = Boolean(data?.needsPlan);
    error.quota = data?.quota || null;
    throw error;
  }
  return data;
}

// src/services/sellersApi.js
var registerSeller = (payload) => sessionRequest("/seller/register", { method: "POST", body: payload });
var getMyShop = () => sessionRequest("/seller/me");

// src/hooks/usePresenceHeartbeat.js
import { useEffect as useEffect2 } from "react";

// src/services/presenceApi.js
async function sendHeartbeat(path) {
  const token2 = getStoredToken();
  if (!token2) return null;
  try {
    const response = await fetch("/api/presence/heartbeat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token2}`,
        // The heartbeat is what keeps the panel's «Пристрій» line current.
        ...deviceHeaders()
      },
      body: JSON.stringify({ path: String(path || "/") })
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

// src/hooks/usePresenceHeartbeat.js
var INTERVAL_MS = 6e4;
function usePresenceHeartbeat(user) {
  const userId = user?.id || null;
  useEffect2(() => {
    if (!userId) return void 0;
    let stopped = false;
    const ping = () => {
      if (stopped) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      sendHeartbeat(window.location.pathname);
    };
    ping();
    const timer = setInterval(ping, INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") ping();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [userId]);
}

// src/store/authStore.jsx
import { jsx as jsx4 } from "react/jsx-runtime";
var AuthContext = createContext2(null);
function AuthProvider({ children }) {
  const [user, setUser] = useState2(null);
  const [loading, setLoading] = useState2(true);
  const [seller, setSeller] = useState2(null);
  const [sellerLoading, setSellerLoading] = useState2(false);
  const refreshSeller = useCallback2(async () => {
    setSellerLoading(true);
    try {
      const data = await getMyShop();
      const shop = data?.seller || null;
      setSeller(shop);
      return shop;
    } catch {
      setSeller(null);
      return null;
    } finally {
      setSellerLoading(false);
    }
  }, []);
  const refresh = useCallback2(async () => {
    try {
      const current = await me();
      setUser(current || null);
      if (current) await refreshSeller();
      else setSeller(null);
      return current || null;
    } catch {
      setUser(null);
      setSeller(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [refreshSeller]);
  useEffect3(() => {
    refresh();
  }, [refresh]);
  usePresenceHeartbeat(user);
  const register2 = useCallback2(
    async ({ name, email, phone, password, login: login3, captchaId, captchaAnswer }) => {
      const created = await register({
        name,
        email,
        phone,
        password,
        login: login3,
        captchaId,
        captchaAnswer
      });
      setUser(created);
      await refreshSeller();
      return created;
    },
    [refreshSeller]
  );
  const login2 = useCallback2(
    async ({ email, password, login: login3, captchaId, captchaAnswer }) => {
      const signedIn = await login({ email, password, login: login3, captchaId, captchaAnswer });
      setUser(signedIn);
      await refreshSeller();
      return signedIn;
    },
    [refreshSeller]
  );
  const updateProfile2 = useCallback2(async (changes) => {
    const updated = await updateProfile(changes);
    setUser(updated);
    return updated;
  }, []);
  const uploadAvatar2 = useCallback2(async (file) => {
    const data = await uploadAvatar(file);
    if (data?.user) setUser(data.user);
    return data;
  }, []);
  const registerSeller2 = useCallback2(async (payload) => {
    const data = await registerSeller(payload);
    const shop = data?.seller || null;
    setSeller(shop);
    if (data?.user) setUser(data.user);
    else {
      const current = await me().catch(() => null);
      if (current) setUser(current);
    }
    return shop;
  }, []);
  const logout2 = useCallback2(async () => {
    await logout();
    setUser(null);
    setSeller(null);
  }, []);
  const value = useMemo2(
    () => ({
      user,
      seller,
      sellerStatus: seller?.status || null,
      isSeller: Boolean(seller),
      loading,
      sellerLoading,
      register: register2,
      login: login2,
      logout: logout2,
      refresh,
      refreshSeller,
      registerSeller: registerSeller2,
      updateProfile: updateProfile2,
      uploadAvatar: uploadAvatar2
    }),
    [
      user,
      seller,
      loading,
      sellerLoading,
      register2,
      login2,
      logout2,
      refresh,
      refreshSeller,
      registerSeller2,
      updateProfile2,
      uploadAvatar2
    ]
  );
  return /* @__PURE__ */ jsx4(AuthContext.Provider, { value, children });
}
function useAuth() {
  const ctx = useContext2(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

// src/lib/cn.js
function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

// src/components/ui/Container.jsx
import { jsx as jsx5 } from "react/jsx-runtime";

// src/components/ui/ListingCard.jsx
import { Link } from "react-router-dom";

// src/lib/media.js
var VIDEO_RE = /\.(mp4|mov|avi|webm)$/i;
function normalizeImage(media) {
  if (!media) return null;
  if (typeof media === "string") {
    return { url: media, type: VIDEO_RE.test(media) ? "video" : "image" };
  }
  if (typeof media === "object" && media.url) {
    return {
      ...media,
      type: VIDEO_RE.test(media.url) ? "video" : "image"
    };
  }
  return null;
}
function normalizeMedia(images, videos) {
  const items = [];
  (Array.isArray(images) ? images : []).forEach((img) => {
    const m = normalizeImage(img);
    if (m) items.push(m);
  });
  (Array.isArray(videos) ? videos : []).forEach((v) => {
    const m = normalizeImage(typeof v === "string" ? v : v && v.url);
    if (m) items.push({ ...m, type: "video" });
  });
  return items;
}

// src/lib/format.js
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

// src/components/ui/PriceTag.jsx
import { jsx as jsx6, jsxs as jsxs3 } from "react/jsx-runtime";
var SIZES2 = {
  sm: "text-base",
  md: "text-lg sm:text-xl",
  lg: "text-3xl sm:text-4xl"
};
function PriceTag({ value, size = "md", className = "" }) {
  const amount = Number(value) || 0;
  return /* @__PURE__ */ jsxs3(
    "span",
    {
      className: `inline-flex items-baseline gap-1.5 font-sans font-extrabold leading-none tabular-nums text-price ${SIZES2[size] || SIZES2.md} ${className}`,
      children: [
        amount.toLocaleString("uk-UA"),
        /* @__PURE__ */ jsx6("span", { className: "price-mark", "aria-hidden": "true", children: /* @__PURE__ */ jsx6("span", { children: "\u20B4" }) }),
        /* @__PURE__ */ jsx6("span", { className: "sr-only", children: "\u20B4" })
      ]
    }
  );
}

// src/components/ui/FavoriteButton.jsx
import { useCallback as useCallback4, useState as useState4 } from "react";
import { useNavigate } from "react-router-dom";

// src/store/favoritesStore.jsx
import { createContext as createContext3, useContext as useContext3, useCallback as useCallback3, useEffect as useEffect4, useMemo as useMemo3, useState as useState3 } from "react";

// src/services/favoritesApi.js
var getFavorites = () => sessionRequest("/me/favorites");
var addFavorite = (entry) => sessionRequest("/me/favorites", { method: "POST", body: entry });
var removeFavorite = (productId, kind) => sessionRequest(
  `/me/favorites/${encodeURIComponent(productId)}${kind ? `?kind=${encodeURIComponent(kind)}` : ""}`,
  { method: "DELETE" }
);

// src/store/favoritesStore.jsx
import { jsx as jsx7 } from "react/jsx-runtime";
var FavoritesContext = createContext3(null);
function FavoritesProvider({ children }) {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState3([]);
  const [loading, setLoading] = useState3(true);
  useEffect4(() => {
    let alive = true;
    setLoading(true);
    if (!user) {
      setFavorites([]);
      setLoading(false);
      return;
    }
    getFavorites().then((rows) => {
      if (!alive) return;
      setFavorites(Array.isArray(rows) ? rows : []);
      setLoading(false);
    }).catch(() => {
      if (alive) {
        setFavorites([]);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [user]);
  const isFavorite = useCallback3(
    (productId, kind = "box") => {
      return favorites.some(
        (f) => String(f.productId) === String(productId) && f.kind === kind
      );
    },
    [favorites]
  );
  const toggleFavorite = useCallback3(
    async (productId, kind = "box", product = {}) => {
      if (!user) return;
      const existing = favorites.find(
        (f) => String(f.productId) === String(productId) && f.kind === kind
      );
      if (existing) {
        await removeFavorite(productId, kind);
        setFavorites((prev) => prev.filter((f) => f.id !== existing.id));
      } else {
        const saved = await addFavorite({
          productId: String(productId),
          kind,
          productName: product.name || "",
          productImage: product.imageUrl || product.image || "",
          productPrice: Number(product.price) || 0,
          productSlug: product.slug || ""
        });
        setFavorites((prev) => [...prev, saved]);
      }
    },
    [user, favorites]
  );
  const value = useMemo3(
    () => ({
      favorites,
      loading,
      isFavorite,
      toggleFavorite,
      count: favorites.length
    }),
    [favorites, loading, isFavorite, toggleFavorite]
  );
  return /* @__PURE__ */ jsx7(FavoritesContext.Provider, { value, children });
}
function useFavorites() {
  const ctx = useContext3(FavoritesContext);
  if (!ctx) throw new Error("useFavorites must be used inside <FavoritesProvider>");
  return ctx;
}

// src/components/ui/FavoriteButton.jsx
import { jsx as jsx8 } from "react/jsx-runtime";
function FavoriteButton({ productId, kind = "box", product = {}, size = "sm", className = "" }) {
  const { user } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();
  const navigate = useNavigate();
  const [animating, setAnimating] = useState4(false);
  const liked = isFavorite(productId, kind);
  const handleClick = useCallback4(
    async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!user) {
        navigate("/login");
        return;
      }
      setAnimating(true);
      try {
        await toggleFavorite(productId, kind, product);
      } catch {
      }
      setTimeout(() => setAnimating(false), 300);
    },
    [user, productId, kind, product, toggleFavorite, navigate]
  );
  const sizes = {
    sm: { btn: "h-8 w-8", icon: 16 },
    md: { btn: "h-9 w-9", icon: 18 },
    lg: { btn: "h-10 w-10", icon: 20 }
  };
  const s = sizes[size] || sizes.sm;
  return /* @__PURE__ */ jsx8(
    "button",
    {
      type: "button",
      onClick: handleClick,
      "aria-label": liked ? "\u041F\u0440\u0438\u0431\u0440\u0430\u0442\u0438 \u0437 \u043E\u0431\u0440\u0430\u043D\u043E\u0433\u043E" : "\u0414\u043E\u0434\u0430\u0442\u0438 \u0432 \u043E\u0431\u0440\u0430\u043D\u0435",
      title: user ? liked ? "\u041F\u0440\u0438\u0431\u0440\u0430\u0442\u0438 \u0437 \u043E\u0431\u0440\u0430\u043D\u043E\u0433\u043E" : "\u0414\u043E\u0434\u0430\u0442\u0438 \u0432 \u043E\u0431\u0440\u0430\u043D\u0435" : "\u0423\u0432\u0456\u0439\u0434\u0456\u0442\u044C, \u0449\u043E\u0431 \u0434\u043E\u0434\u0430\u0432\u0430\u0442\u0438 \u0432 \u043E\u0431\u0440\u0430\u043D\u0435",
      className: `${s.btn} grid place-items-center rounded-lg border transition-all duration-200 active:scale-90 ${liked ? "border-red-500 bg-red-500 text-white shadow-sm shadow-red-500/30 hover:bg-red-600 hover:border-red-600" : "border-line text-text-muted hover:border-red-300 hover:text-red-400 hover:bg-red-50/50"} ${animating ? "scale-110" : ""} ${className}`,
      children: /* @__PURE__ */ jsx8(
        "svg",
        {
          width: s.icon,
          height: s.icon,
          viewBox: "0 0 24 24",
          fill: liked ? "currentColor" : "none",
          stroke: "currentColor",
          strokeWidth: "2",
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": "true",
          className: `transition-transform duration-200 ${animating ? "scale-125" : ""}`,
          children: /* @__PURE__ */ jsx8("path", { d: "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" })
        }
      )
    }
  );
}

// src/components/ui/ListingCard.jsx
import { jsx as jsx9, jsxs as jsxs4 } from "react/jsx-runtime";
function ListingCard({
  listing,
  to = "",
  seller = null,
  favorite = true,
  className = ""
}) {
  if (!listing) return null;
  const name = listing.name || listing.title || "\u041E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F";
  const price = Number(listing.price) || 0;
  const free = price <= 0;
  const cover = normalizeMedia(listing.images, listing.video)[0] || (listing.imageUrl ? { url: listing.imageUrl, type: "image" } : null);
  const href = to || (listing.basePath ? `${listing.basePath}/${listing.slug}` : `/product/${listing.slug || listing.id}`);
  const presenceSource = seller || listing;
  const online = isOnlineNow(presenceSource);
  const hasPresence = Boolean(presenceSource?.lastSeenAt || presenceSource?.isOnline);
  const sellerName = seller?.name || listing.sellerName || "Market";
  const sellerHref = seller?.slug ? `/seller/${seller.slug}` : "";
  const collection = listing.collection || listing.kind || "other";
  const publishedLabel = listing.createdAt ? relativeTimeUk(listing.createdAt) : "";
  const sold = listing.inStock === false;
  return /* @__PURE__ */ jsxs4(
    "article",
    {
      className: `group card-lit relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-colors duration-200 hover:border-gold/40 ${className}`,
      children: [
        /* @__PURE__ */ jsxs4(
          Link,
          {
            to: href,
            className: "relative block overflow-hidden bg-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
            "aria-label": name,
            children: [
              /* @__PURE__ */ jsx9("div", { className: "aspect-[4/3] overflow-hidden", children: cover?.type === "video" ? /* @__PURE__ */ jsx9(
                "video",
                {
                  src: cover.url,
                  muted: true,
                  playsInline: true,
                  preload: "metadata",
                  style: { backgroundColor: cover.avgColor || "#EFEDE8" },
                  className: "h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                }
              ) : cover?.url ? /* @__PURE__ */ jsx9(
                "img",
                {
                  src: cover.url,
                  alt: name,
                  width: cover.width || listing.imageWidth || 940,
                  height: cover.height || listing.imageHeight || 650,
                  loading: "lazy",
                  style: { backgroundColor: cover.avgColor || listing.avgColor || "#EFEDE8" },
                  className: "h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                }
              ) : /* @__PURE__ */ jsx9("span", { className: "grid h-full w-full place-items-center bg-bg text-text-muted/40", children: /* @__PURE__ */ jsxs4(
                "svg",
                {
                  width: "30",
                  height: "30",
                  viewBox: "0 0 24 24",
                  fill: "none",
                  stroke: "currentColor",
                  strokeWidth: "1.5",
                  strokeLinecap: "round",
                  strokeLinejoin: "round",
                  "aria-hidden": "true",
                  children: [
                    /* @__PURE__ */ jsx9("rect", { x: "3", y: "3", width: "18", height: "18", rx: "2.5" }),
                    /* @__PURE__ */ jsx9("circle", { cx: "8.5", cy: "9", r: "1.6" }),
                    /* @__PURE__ */ jsx9("path", { d: "M21 15.5 16.5 11 6 21" })
                  ]
                }
              ) }) }),
              /* @__PURE__ */ jsx9("div", { className: "pointer-events-none absolute left-1.5 top-1.5 flex max-w-[calc(100%-2.75rem)] flex-wrap gap-1", children: /* @__PURE__ */ jsx9(PromotedBadge, { listing }) }),
              sold && /* @__PURE__ */ jsx9("span", { className: "absolute inset-0 grid place-items-center bg-white/70", children: /* @__PURE__ */ jsx9("span", { className: "rounded-full border border-sold/40 bg-surface px-2.5 py-1 font-sans text-[10px] font-extrabold uppercase tracking-[0.12em] text-sold", children: "\u041F\u0440\u043E\u0434\u0430\u043D\u043E" }) })
            ]
          }
        ),
        favorite && /* @__PURE__ */ jsx9("div", { className: "absolute right-1.5 top-1.5 z-10 rounded-lg bg-surface/95 shadow-sm", children: /* @__PURE__ */ jsx9(
          FavoriteButton,
          {
            productId: listing.id,
            kind: collection,
            product: {
              id: listing.id,
              name,
              price,
              image: cover?.url || "",
              kind: collection,
              slug: listing.slug,
              city: listing.city,
              country: listing.country
            },
            size: "sm"
          }
        ) }),
        /* @__PURE__ */ jsxs4("div", { className: "flex flex-1 flex-col p-2.5 sm:p-3", children: [
          /* @__PURE__ */ jsx9(Link, { to: href, className: "focus:outline-none", children: /* @__PURE__ */ jsx9("h3", { className: "line-clamp-2 font-sans text-[13px] font-semibold leading-snug text-text transition-colors duration-200 group-hover:text-primary sm:text-[13.5px]", children: name }) }),
          /* @__PURE__ */ jsx9("div", { className: "mt-1.5 min-w-0", children: free ? /* @__PURE__ */ jsx9("span", { className: "font-sans text-[13px] font-extrabold leading-none text-buy", children: "\u0411\u0435\u0437\u043A\u043E\u0448\u0442\u043E\u0432\u043D\u043E" }) : /* @__PURE__ */ jsx9(PriceTag, { value: price, size: "sm" }) }),
          /* @__PURE__ */ jsxs4("p", { className: "mt-1.5 flex min-w-0 items-center gap-1.5 font-sans text-[10.5px] leading-tight text-text-muted", children: [
            listing.city && /* @__PURE__ */ jsxs4("span", { className: "inline-flex min-w-0 items-center gap-0.5", children: [
              /* @__PURE__ */ jsxs4(
                "svg",
                {
                  width: "10",
                  height: "10",
                  viewBox: "0 0 24 24",
                  fill: "none",
                  stroke: "currentColor",
                  strokeWidth: "2",
                  strokeLinecap: "round",
                  strokeLinejoin: "round",
                  "aria-hidden": "true",
                  className: "shrink-0",
                  children: [
                    /* @__PURE__ */ jsx9("path", { d: "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" }),
                    /* @__PURE__ */ jsx9("circle", { cx: "12", cy: "10", r: "2.6" })
                  ]
                }
              ),
              /* @__PURE__ */ jsx9("span", { className: "truncate", children: listing.city })
            ] }),
            listing.city && publishedLabel && /* @__PURE__ */ jsx9("span", { "aria-hidden": "true", className: "shrink-0 text-line", children: "\xB7" }),
            publishedLabel && /* @__PURE__ */ jsx9(
              "span",
              {
                className: "shrink-0",
                title: listing.createdAt ? formatDateUk(listing.createdAt) : "",
                children: publishedLabel
              }
            )
          ] }),
          /* @__PURE__ */ jsx9("div", { className: "mt-auto pt-2", children: /* @__PURE__ */ jsxs4("div", { className: "flex items-center gap-1.5 border-t border-line/70 pt-1.5", children: [
            /* @__PURE__ */ jsx9(
              "span",
              {
                "aria-hidden": "true",
                className: "grid h-4 w-4 shrink-0 place-items-center rounded-full bg-dark font-sans text-[9px] font-extrabold text-gold",
                children: initialsOf(sellerName).slice(0, 1)
              }
            ),
            sellerHref ? /* @__PURE__ */ jsx9(
              Link,
              {
                to: sellerHref,
                className: "min-w-0 flex-1 truncate font-sans text-[10.5px] font-semibold text-text-muted transition-colors duration-200 hover:text-primary",
                title: sellerName,
                children: sellerName
              }
            ) : /* @__PURE__ */ jsx9(
              "span",
              {
                className: "min-w-0 flex-1 truncate font-sans text-[10.5px] font-semibold text-text-muted",
                title: sellerName,
                children: sellerName
              }
            ),
            /* @__PURE__ */ jsxs4(
              "span",
              {
                className: "relative flex h-1.5 w-1.5 shrink-0 items-center justify-center",
                title: hasPresence ? lastSeenLabel(presenceSource) : void 0,
                children: [
                  online && /* @__PURE__ */ jsx9("span", { className: "absolute inline-flex h-full w-full animate-ping rounded-full bg-buy opacity-60" }),
                  /* @__PURE__ */ jsx9(
                    "span",
                    {
                      className: `relative inline-flex h-1.5 w-1.5 rounded-full ${online ? "bg-buy" : "bg-line"}`
                    }
                  ),
                  /* @__PURE__ */ jsx9("span", { className: "sr-only", children: online ? "\u041F\u0440\u043E\u0434\u0430\u0432\u0435\u0446\u044C \u043D\u0430 \u0441\u0430\u0439\u0442\u0456" : hasPresence ? lastSeenLabel(presenceSource) : `\u041F\u0440\u043E\u0434\u0430\u0432\u0435\u0446\u044C: ${sellerName}` })
                ]
              }
            )
          ] }) })
        ] })
      ]
    }
  );
}

// src/features/home/Reveal.jsx
import { useEffect as useEffect5, useRef, useState as useState5 } from "react";
import { jsx as jsx10 } from "react/jsx-runtime";
function Reveal({ as: Tag = "div", delay = 0, className = "", children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState5(false);
  useEffect5(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return /* @__PURE__ */ jsx10(
    Tag,
    {
      ref,
      className: `reveal ${visible ? "is-visible" : ""} ${className}`,
      style: delay ? { transitionDelay: `${delay}ms` } : void 0,
      children
    }
  );
}

// src/components/ui/Eyebrow.jsx
import { jsx as jsx11, jsxs as jsxs5 } from "react/jsx-runtime";
var TONE_CLASS = {
  paper: "text-primary",
  dark: "text-gold",
  "paper-muted": "text-text-muted",
  "dark-muted": "text-pewter"
};
function Eyebrow({
  as: Tag = "p",
  tone = "paper",
  rule = false,
  className = "",
  children,
  ...rest
}) {
  return /* @__PURE__ */ jsxs5(
    Tag,
    {
      className: cn(
        "flex items-center gap-2 font-sans text-[11px] font-semibold uppercase leading-none tracking-[0.12em]",
        TONE_CLASS[tone] || TONE_CLASS.paper,
        className
      ),
      ...rest,
      children: [
        rule ? /* @__PURE__ */ jsx11("span", { "aria-hidden": "true", className: "h-[2px] w-5 shrink-0 rounded-full bg-gold" }) : null,
        /* @__PURE__ */ jsx11("span", { className: "min-w-0", children })
      ]
    }
  );
}

// src/features/home/SectionHead.jsx
import { jsx as jsx12, jsxs as jsxs6 } from "react/jsx-runtime";

// src/features/home/useHomeFeed.js
import { useEffect as useEffect6, useMemo as useMemo4, useState as useState6 } from "react";

// src/lib/homeBlocks.js
var DEFAULTS2 = [
  {
    key: "hero",
    label: "\u0413\u043E\u043B\u043E\u0432\u043D\u0438\u0439 \u0431\u0430\u043D\u0435\u0440",
    hint: "\u041F\u0435\u0440\u0448\u0438\u0439 \u0435\u043A\u0440\u0430\u043D: \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A, \u0434\u0432\u0456 \u043A\u043D\u043E\u043F\u043A\u0438, \u0436\u0438\u0432\u0456 \u0446\u0438\u0444\u0440\u0438. \u0422\u0435\u043A\u0441\u0442\u0438 \u0439 \u0444\u043E\u0442\u043E \u043F\u0440\u0430\u0432\u043B\u044F\u0442\u044C\u0441\u044F \u0432 \xAB\u0411\u0430\u043D\u0435\u0440 \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0457\xBB.",
    tone: "dark",
    itemsLimit: 0
  },
  {
    key: "categories",
    label: "\u041F\u043E\u043F\u0443\u043B\u044F\u0440\u043D\u0456 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0457",
    hint: "\u041F\u043B\u0438\u0442\u043A\u0438 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0439 \u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0434 \u0431\u0430\u043D\u0435\u0440\u043E\u043C. \u041F\u043E\u0440\u044F\u0434\u043E\u043A \u0456 \u0432\u0438\u0434\u0438\u043C\u0456\u0441\u0442\u044C \u043A\u043E\u0436\u043D\u043E\u0457 \u043F\u043B\u0438\u0442\u043A\u0438 \u2014 \u0443 \xAB\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0457 \u0433\u043E\u043B\u043E\u0432\u043D\u043E\u0457\xBB.",
    tone: "paper",
    // Eighteen sections are seeded (16 from the brief + Бокси and Палети, the
    // shop's own stock), so the default shows the whole index; the owner lowers
    // it in the panel if the grid grows beyond one glance.
    itemsLimit: 20,
    layout: "grid"
  },
  {
    key: "quickActions",
    label: "\u0428\u0432\u0438\u0434\u043A\u0456 \u0434\u0456\u0457",
    hint: "\u041F\u0440\u043E\u0434\u0430\u0442\u0438 \xB7 \u041A\u0443\u043F\u0438\u0442\u0438 \xB7 \u041E\u0440\u0435\u043D\u0434\u0430 \xB7 \u041E\u0431\u043C\u0456\u043D \xB7 \u0414\u0430\u0440\u043E\u043C \xB7 \u0420\u043E\u0431\u043E\u0442\u0430. \u0427\u0435\u0440\u0435\u0437 \u043A\u043E\u043C\u0443 \u2014 \u044F\u043A\u0456 \u0441\u0430\u043C\u0435 \u0434\u0456\u0457 \u043F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u0442\u0438.",
    tone: "dark",
    itemsLimit: 6,
    actions: "sell,buy,rent,exchange,give,job"
  },
  {
    key: "newListings",
    label: "\u041D\u043E\u0432\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
    hint: "VIP-\u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F, \u044F\u043A\u0456 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0456 \u043F\u0456\u0434\u043D\u044F\u043B\u0438 \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0443. \u0417\u0432\u0438\u0447\u0430\u0439\u043D\u0456 \u0442\u0430 \u0422\u041E\u041F-\u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u044E\u0442\u044C\u0441\u044F.",
    tone: "paper",
    itemsLimit: 8,
    layout: "grid"
  },
  {
    key: "promoted",
    label: "\u0420\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u043E\u0432\u0430\u043D\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
    hint: "\u0411\u043B\u043E\u043A VIP \u043D\u0430 \u0433\u043E\u043B\u043E\u0432\u043D\u0456\u0439. \u0421\u044E\u0434\u0438 \u043F\u043E\u0442\u0440\u0430\u043F\u043B\u044F\u0454 \u043B\u0438\u0448\u0435 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0437 \u0447\u0438\u043D\u043D\u0438\u043C \u043A\u0443\u043F\u043B\u0435\u043D\u0438\u043C VIP \u2014 \u0422\u041E\u041F \u0441\u0442\u043E\u0457\u0442\u044C \u043F\u0435\u0440\u0448\u0438\u043C \u0443 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456.",
    tone: "paper",
    itemsLimit: 6,
    layout: "rows"
  },
  {
    key: "adSlotTop",
    label: "\u0420\u0435\u043A\u043B\u0430\u043C\u0430 \u043F\u0456\u0434 \u0431\u0430\u043D\u0435\u0440\u043E\u043C",
    hint: "\u041C\u0456\u0441\u0446\u0435 \u0434\u043B\u044F \u043F\u043B\u0430\u0442\u043D\u043E\u0433\u043E \u0431\u0430\u043D\u0435\u0440\u0430. \u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u0442\u043E\u0434\u0456, \u043A\u043E\u043B\u0438 \u0454 \u0431\u0430\u043D\u0435\u0440 \u0456\u0437 \u0447\u0438\u043D\u043D\u0438\u043C \u0441\u0442\u0440\u043E\u043A\u043E\u043C.",
    tone: "paper",
    itemsLimit: 1,
    slotKey: "home_top",
    layout: "strip"
  },
  {
    key: "howItWorks",
    label: "\u042F\u043A \u043F\u0440\u0430\u0446\u044E\u0454 MARKET",
    hint: "\u041A\u043E\u0440\u043E\u0442\u043A\u0456 \u043A\u0440\u043E\u043A\u0438: \u0440\u0435\u0454\u0441\u0442\u0440\u0430\u0446\u0456\u044F \u2192 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u2192 \u0437\u0432\u2019\u044F\u0437\u043E\u043A \u2192 \u0434\u043E\u043C\u043E\u0432\u043B\u0435\u043D\u0456\u0441\u0442\u044C.",
    tone: "dark",
    itemsLimit: 4
  },
  {
    key: "sellerCta",
    label: "\u041F\u0440\u043E\u043F\u043E\u0437\u0438\u0446\u0456\u044F \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044E",
    hint: "\u0410\u0440\u043A\u0443\u0448-\u0437\u0430\u043F\u0440\u043E\u0448\u0435\u043D\u043D\u044F: \u043F\u043E\u0434\u0430\u0442\u0438 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0430\u0431\u043E \u043F\u043E\u0434\u0438\u0432\u0438\u0442\u0438\u0441\u044F \u0442\u0430\u0440\u0438\u0444\u0438.",
    tone: "paper",
    itemsLimit: 0
  },
  {
    key: "benefits",
    label: "\u041F\u0435\u0440\u0435\u0432\u0430\u0433\u0438 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u0438",
    hint: "\u0428\u0456\u0441\u0442\u044C \u043A\u043E\u0440\u043E\u0442\u043A\u0438\u0445 \u043F\u0440\u0438\u0447\u0438\u043D \u043A\u043E\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0442\u0438\u0441\u044F MARKET.",
    tone: "paper",
    itemsLimit: 6
  },
  {
    key: "adSlotMid",
    label: "\u0420\u0435\u043A\u043B\u0430\u043C\u0430 \u0432\u0441\u0435\u0440\u0435\u0434\u0438\u043D\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438",
    hint: "\u0414\u0440\u0443\u0433\u0435 \u043F\u043B\u0430\u0442\u043D\u0435 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435 \u2014 \u043C\u0456\u0436 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u043E\u043C \u0456 \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430\u043C\u0438.",
    tone: "paper",
    itemsLimit: 1,
    slotKey: "home_mid",
    layout: "strip"
  },
  {
    key: "sellers",
    label: "\u041C\u0430\u0433\u0430\u0437\u0438\u043D\u0438 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0456\u0432",
    hint: "\u0420\u0435\u0439\u0442\u0438\u043D\u0433 \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0456\u0432. \u0425\u043E\u0432\u0430\u0454\u0442\u044C\u0441\u044F \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E, \u044F\u043A\u0449\u043E \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0456\u0432 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435\u043C\u0430\u0454.",
    tone: "paper",
    itemsLimit: 6
  },
  {
    key: "faq",
    label: "\u0427\u0430\u0441\u0442\u0456 \u043F\u0438\u0442\u0430\u043D\u043D\u044F",
    hint: "\u041A\u043E\u0440\u043E\u0442\u043A\u0438\u0439 \u0432\u0438\u0431\u0456\u0440 \u043F\u0438\u0442\u0430\u043D\u044C \u043F\u0435\u0440\u0435\u0434 \u0441\u043C\u0443\u0433\u043E\u044E \u0437\u0432\u2019\u044F\u0437\u043A\u0443.",
    tone: "paper",
    itemsLimit: 6
  },
  {
    key: "cta",
    label: "\u0421\u043C\u0443\u0433\u0430 \u0437\u0432\u2019\u044F\u0437\u043A\u0443",
    hint: "\u041E\u0441\u0442\u0430\u043D\u043D\u044F \u0442\u0435\u043C\u043D\u0430 \u0441\u043C\u0443\u0433\u0430 \u043F\u0435\u0440\u0435\u0434 \u043F\u0456\u0434\u0432\u0430\u043B\u043E\u043C: Telegram \u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u043F\u0438\u0442\u0430\u043D\u044C.",
    tone: "dark",
    itemsLimit: 0
  }
];
var MAX_ITEMS = 60;
var ORDER = {
  hero: 10,
  adSlotTop: 15,
  categories: 20,
  quickActions: 30,
  newListings: 40,
  promoted: 50,
  howItWorks: 60,
  sellerCta: 70,
  adSlotMid: 80,
  sellers: 90,
  faq: 100,
  benefits: 110,
  cta: 120
};
var defaultSortOrder = (key, index) => ORDER[key] ?? (index + 1) * 10;
var str = (value, fallback = "") => value == null ? fallback : String(value).trim() || fallback;
var bool = (value, fallback) => {
  if (value === true || value === "true" || value === 1 || value === "1") return true;
  if (value === false || value === "false" || value === 0 || value === "0") return false;
  return fallback;
};
var clampLimit = (value, fallback) => {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return value === 0 || value === "0" ? 0 : fallback;
  return Math.min(MAX_ITEMS, Math.round(number));
};
function splitList(value) {
  if (Array.isArray(value)) return value.map((entry) => String(entry).trim()).filter(Boolean);
  return String(value || "").split(",").map((entry) => entry.trim()).filter(Boolean);
}
function normalizeHomeBlock(raw = {}, fallback = {}) {
  const record = raw || {};
  const key = str(record.key, fallback.key);
  if (!key) return null;
  const base = fallback.key === key ? fallback : {};
  const order = Number(record.sortOrder);
  const settings = record.settings || {};
  return {
    key,
    id: record.id != null && record.id !== "" ? String(record.id) : key,
    label: str(record.label, str(base.label, key)),
    hint: str(record.hint, str(base.hint)),
    tone: str(record.tone, str(base.tone, "paper")),
    visible: bool(record.visible, bool(base.visible, true)),
    sortOrder: Number.isFinite(order) ? order : Number(base.sortOrder) || 0,
    itemsLimit: clampLimit(record.itemsLimit, Number(base.itemsLimit) || 0),
    title: str(record.titleOverride, str(record.title, str(base.titleOverride))),
    settings: {
      slotKey: str(record.slotKey, str(settings.slotKey, str(base.slotKey))),
      actions: splitList(
        record.actions != null ? record.actions : settings.actions != null ? settings.actions : base.actions
      ),
      layout: str(record.layout, str(settings.layout, str(base.layout, "grid")))
    },
    // What the defaults said, so a screen can show «як було» next to an edit.
    defaults: {
      visible: bool(base.visible, true),
      sortOrder: Number(base.sortOrder) || 0,
      itemsLimit: Number(base.itemsLimit) || 0,
      title: str(base.titleOverride),
      slotKey: str(base.slotKey),
      actions: splitList(base.actions),
      layout: str(base.layout, "grid")
    }
  };
}
function sanitizeHomeBlock(input = {}) {
  const block = normalizeHomeBlock(input);
  if (!block) return null;
  return {
    id: block.id,
    key: block.key,
    label: block.label,
    hint: block.hint,
    tone: block.tone,
    visible: block.visible,
    sortOrder: block.sortOrder,
    itemsLimit: block.itemsLimit,
    titleOverride: block.title,
    slotKey: block.settings.slotKey,
    actions: block.settings.actions.join(","),
    layout: block.settings.layout
  };
}
var HOME_BLOCK_DEFAULTS = DEFAULTS2.map(
  (block, index) => sanitizeHomeBlock({ ...block, sortOrder: defaultSortOrder(block.key, index) })
);
var HOME_BLOCK_KEYS = DEFAULTS2.map((block) => block.key);

// src/features/home/useHomeFeed.js
var FEED_TTL_MS = 20 * 1e3;

// src/features/home/homeListing.js
function cardListing(row) {
  if (!row || typeof row !== "object") return row;
  if (!row.tier) return row;
  return {
    ...row,
    promotionTier: row.tier,
    promotionExpiresAt: row.tierEndsAt || ""
  };
}
function cardSeller(row, shop = null) {
  if (shop) return shop;
  if (!row || !row.sellerName && !row.sellerSlug) return null;
  return {
    name: row.sellerName || "",
    slug: row.sellerSlug || "",
    lastSeenAt: row.sellerLastSeenAt || "",
    isOnline: row.sellerOnline === true
  };
}
var listingKey2 = (row) => `${row?.collection || row?.kind || "item"}-${row?.id ?? row?.slug ?? row?.name ?? "row"}`;

// src/features/home/PromotedRow.jsx
import { jsx as jsx13, jsxs as jsxs7 } from "react/jsx-runtime";
var TONES = {
  vip: {
    label: "VIP",
    title: "VIP-\u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
    hint: "\u041F\u043B\u0430\u0442\u0435\u0442\u0435 \u2014 \u0456 \u0432\u0430\u0448\u0435 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u0442\u0443\u0442",
    frame: "bg-gradient-to-br from-gold via-champagne/70 to-gold/25"
  },
  top: {
    label: "\u0422\u041E\u041F",
    title: "\u0422\u041E\u041F-\u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F",
    hint: "\u041F\u0435\u0440\u0448\u0456 \u0443 \u0432\u0438\u0434\u0430\u0447\u0456 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443",
    frame: "bg-gradient-to-br from-dark via-dark to-gold/45"
  }
};
function PaidCard({ tier, row, index }) {
  const tone = TONES[tier];
  return /* @__PURE__ */ jsx13(Reveal, { delay: index * 40, className: "h-full", children: /* @__PURE__ */ jsx13("div", { className: `flex h-full rounded-xl p-[2px] ${tone.frame}`, children: /* @__PURE__ */ jsx13("div", { className: "h-full w-full overflow-hidden rounded-[10px] bg-surface", children: /* @__PURE__ */ jsx13(ListingCard, { listing: cardListing(row), seller: cardSeller(row), to: row.href || "" }) }) }) });
}
function PromotedTierRow({ tier, items = [], className = "" }) {
  const tone = TONES[tier];
  if (!tone || items.length === 0) return null;
  return /* @__PURE__ */ jsxs7("section", { "aria-label": tone.title, className: `border-t border-line pt-2.5 ${className}`, children: [
    /* @__PURE__ */ jsxs7("header", { className: "flex flex-wrap items-center gap-x-2.5 gap-y-1.5", children: [
      /* @__PURE__ */ jsx13(TierMark, { tier }),
      /* @__PURE__ */ jsx13("h3", { className: "font-display text-[12px] font-extrabold uppercase tracking-[-0.01em] text-text sm:text-[13px]", children: tone.title }),
      /* @__PURE__ */ jsx13("p", { className: "hidden font-sans text-[11px] text-text-muted sm:block", children: tone.hint }),
      /* @__PURE__ */ jsx13("span", { className: "ml-auto font-sans text-[11px] font-semibold tabular-nums text-text-muted", children: items.length })
    ] }),
    /* @__PURE__ */ jsx13("div", { className: "mt-2.5 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4", children: items.map((row, index) => /* @__PURE__ */ jsx13(PaidCard, { tier, row, index }, `${tier}-${listingKey2(row)}`)) })
  ] });
}

// src/components/ads/ProductBannerSlot.jsx
import { Link as Link3 } from "react-router-dom";

// src/hooks/useProductBanner.js
import { useEffect as useEffect7, useState as useState7 } from "react";

// src/lib/adBanners.js
var isExternalHref = (url) => /^(https?:)?\/\//i.test(String(url || ""));
var DAY = 24 * 60 * 60 * 1e3;

// src/lib/productBanner.js
var PRODUCT_BANNER_SIZES = {
  desktop: { width: 1200, height: 200 },
  mobile: { width: 600, height: 300 }
};
var DAY2 = 24 * 60 * 60 * 1e3;
var str2 = (value, fallback = "") => value == null ? fallback : String(value).trim() || fallback;
function timeOf2(value) {
  if (value == null || value === "") return NaN;
  if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
  const text = String(value).trim();
  if (!text) return NaN;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(text) ? (/* @__PURE__ */ new Date(`${text}T00:00:00`)).getTime() : new Date(text).getTime();
  return Number.isFinite(parsed) ? parsed : NaN;
}
function mediaUrl(value) {
  const raw = str2(value);
  if (!raw) return "";
  if (/^\/uploads\/[\w.-]+$/i.test(raw)) return raw;
  if (/^https:\/\/[^\s]+$/i.test(raw)) return raw;
  return "";
}
function productBannerStatus(banner, now2 = Date.now()) {
  const record = banner || {};
  if (record.enabled === false) return "disabled";
  const start = timeOf2(record.startsAt);
  if (Number.isFinite(start) && now2 < start) return "scheduled";
  const end = timeOf2(record.endsAt);
  if (Number.isFinite(end)) {
    const lastMoment = String(record.endsAt).length === 10 ? end + DAY2 - 1 : end;
    if (now2 > lastMoment) return "expired";
  }
  return "active";
}
var isProductBannerLive = (banner, now2 = Date.now()) => productBannerStatus(banner, now2) === "active";
function productBannerImages(banner) {
  const record = banner || {};
  const desktop = mediaUrl(record.imageDesktopUrl);
  const mobile = mediaUrl(record.imageMobileUrl);
  return { desktop: desktop || mobile, mobile: mobile || desktop };
}

// src/hooks/useProductBanner.js
var MAX_WATCH = 24 * 60 * 60 * 1e3;

// src/components/ads/ProductBannerSlot.jsx
import { jsx as jsx14, jsxs as jsxs8 } from "react/jsx-runtime";
function ProductBanner({ banner, className = "" }) {
  if (!banner || !isProductBannerLive(banner)) return null;
  const images = productBannerImages(banner);
  if (!images.desktop) return null;
  const external = isExternalHref(banner.linkUrl) || banner.external === true;
  const alt = banner.name ? `\u0420\u0435\u043A\u043B\u0430\u043C\u0430: ${banner.name}` : "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0439 \u0431\u0430\u043D\u0435\u0440";
  const picture = /* @__PURE__ */ jsxs8("picture", { children: [
    images.mobile && images.mobile !== images.desktop && /* @__PURE__ */ jsx14("source", { media: "(max-width: 639px)", srcSet: images.mobile }),
    /* @__PURE__ */ jsx14(
      "img",
      {
        src: images.desktop,
        alt,
        width: PRODUCT_BANNER_SIZES.desktop.width,
        height: PRODUCT_BANNER_SIZES.desktop.height,
        loading: "lazy",
        decoding: "async",
        className: "block h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.015]"
      }
    )
  ] });
  const frame = "group block overflow-hidden rounded-xl border border-line bg-surface transition-colors duration-200 hover:border-gold/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2";
  const inner = /* @__PURE__ */ jsx14("div", { className: "aspect-[2/1] w-full overflow-hidden sm:aspect-[6/1]", children: picture });
  return /* @__PURE__ */ jsxs8("aside", { "aria-label": "\u0420\u0435\u043A\u043B\u0430\u043C\u0430", className: `mt-6 sm:mt-8 ${className}`, children: [
    /* @__PURE__ */ jsx14(Eyebrow, { tone: "paper-muted", className: "mb-2", children: "\u0420\u0435\u043A\u043B\u0430\u043C\u0430" }),
    !banner.linkUrl ? /* @__PURE__ */ jsx14("div", { className: frame, children: inner }) : external ? /* @__PURE__ */ jsx14(
      "a",
      {
        href: banner.linkUrl,
        target: "_blank",
        rel: "noopener noreferrer sponsored",
        className: frame,
        "aria-label": alt,
        children: inner
      }
    ) : /* @__PURE__ */ jsx14(Link3, { to: banner.linkUrl, className: frame, "aria-label": alt, children: inner })
  ] });
}

// ../tmp/market-task2-23pKSy/entry.jsx
import { MemoryRouter } from "react-router-dom";
var wrap = (node) => React.createElement(
  MemoryRouter,
  null,
  React.createElement(
    AuthProvider,
    null,
    React.createElement(
      FavoritesProvider,
      null,
      React.createElement(SiteTextsProvider, null, node)
    )
  )
);
var draw = (node) => renderToStaticMarkup(wrap(node));
var now = Date.now();
var day = 24 * 60 * 60 * 1e3;
var vip = { id: "1", name: "iPhone 15 Pro", price: 42e3, slug: "iphone-15", collection: "electronics", basePath: "/electronics", promotionTier: "vip", promotionExpiresAt: new Date(now + day * 3).toISOString(), createdAt: new Date(now - day).toISOString(), city: "\u041A\u0438\u0457\u0432" };
var top = { ...vip, id: "2", name: "\u041D\u043E\u0443\u0442\u0431\u0443\u043A ASUS", slug: "asus", promotionTier: "top", promotionExpiresAt: new Date(now + day * 2).toISOString() };
var plain = { ...vip, id: "3", name: "\u041D\u0430\u0432\u0443\u0448\u043D\u0438\u043A\u0438", slug: "buds", promotionTier: "", promotionExpiresAt: "" };
var expired = { ...vip, id: "4", name: "\u0421\u0442\u0430\u0440\u0438\u0439 \u0422\u041E\u041F", slug: "old", promotionTier: "top", promotionExpiresAt: new Date(now - day).toISOString() };
var out = {
  markVip: draw(React.createElement(TierMark, { tier: "vip" })),
  markTop: draw(React.createElement(TierMark, { tier: "top" })),
  markNone: draw(React.createElement(TierMark, { tier: "none" })),
  badgeVip: draw(React.createElement(PromotedBadge, { listing: vip })),
  badgePlain: draw(React.createElement(PromotedBadge, { listing: plain })),
  badgeExpired: draw(React.createElement(PromotedBadge, { listing: expired })),
  legend: draw(React.createElement(TopLegend, { count: 2 })),
  legendNone: draw(React.createElement(TopLegend, { count: 0 })),
  rowTop: draw(React.createElement(PromotedTierRow, { tier: "top", items: [top] })),
  rowVip: draw(React.createElement(PromotedTierRow, { tier: "vip", items: [vip] })),
  banner: draw(React.createElement(ProductBanner, { banner: { id: "b1", name: "\u0422\u0435\u0441\u0442", imageUrl: "/uploads/a.jpg", mobileImageUrl: "/uploads/b.jpg", startsAt: new Date(now - day).toISOString(), endsAt: new Date(now + day).toISOString(), enabled: true } })),
  bannerExpired: draw(React.createElement(ProductBanner, { banner: { id: "b2", imageUrl: "/uploads/a.jpg", startsAt: new Date(now - day * 3).toISOString(), endsAt: new Date(now - day).toISOString(), enabled: true } })),
  card: draw(React.createElement(ListingCard, { listing: top, to: "/electronics/asus" }))
};
export {
  out
};
