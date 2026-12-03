// ../tmp/banner-recalc-H3gcC2/entry.jsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

// src/features/admin/bannerAds/BannerScheduleFields.jsx
import { useId } from "react";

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
function toInputMoment(value) {
  const ms = parseMoment(value);
  if (!Number.isFinite(ms)) return "";
  const date = new Date(ms);
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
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
function bannerStatus(raw = {}, now = Date.now()) {
  const intent = bannerIntent(raw);
  if (intent === BANNER_INTENT.DRAFT) return BANNER_STATUS.DRAFT;
  if (intent === BANNER_INTENT.READY) return BANNER_STATUS.READY;
  if (intent === BANNER_INTENT.PAUSED) return BANNER_STATUS.PAUSED;
  if (intent === BANNER_INTENT.UNPUBLISHED) return BANNER_STATUS.UNPUBLISHED;
  const start = parseMoment(raw?.startsAt);
  const end = parseMoment(raw?.endsAt, { end: true });
  if (Number.isFinite(start) && now < start) return BANNER_STATUS.SCHEDULED;
  if (Number.isFinite(end) && now > end) return BANNER_STATUS.EXPIRED;
  return BANNER_STATUS.ACTIVE;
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
function normalizeMomentInput(value) {
  const ms = parseMoment(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : "";
}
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
function bannerAvailableActions(raw = {}, now = Date.now(), derivedStatus = "") {
  if (bannerIsArchived(raw)) return [];
  const status = text2(derivedStatus) || bannerStatus(raw, now);
  if (status === BANNER_STATUS.DRAFT) return ["prepare", "publish"];
  if (status === BANNER_STATUS.READY) return ["publish"];
  if (status === BANNER_STATUS.PAUSED) return ["resume", "unpublish"];
  if (status === BANNER_STATUS.UNPUBLISHED) return ["publish"];
  if (status === BANNER_STATUS.EXPIRED) return ["publish", "unpublish"];
  return ["pause", "unpublish"];
}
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

// src/features/admin/bannerAds/bannerAdsUi.js
var PANEL = "rounded-xl border border-line-dark bg-dark text-white";
var PANEL_HEAD = "flex flex-wrap items-start justify-between gap-2 border-b border-line-dark bg-gradient-to-r from-graphite via-graphite/60 to-dark px-3 py-2";
var EYEBROW = "text-[10px] font-extrabold uppercase tracking-[0.16em] text-gold";
var HEAD_TITLE = "mt-0.5 font-serif text-[13.5px] font-extrabold tracking-tight text-white";
var HEAD_HINT = "mt-0.5 max-w-prose text-[10.5px] leading-snug text-pewter";
var PANEL_BODY = "px-3 py-2.5";
var LABEL = "mb-0.5 block text-[10px] font-extrabold uppercase tracking-[0.14em] text-pewter";
var FIELD = "w-full rounded-lg border border-line-dark bg-graphite px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-pewter/70 outline-none transition focus:border-gold/60 focus:ring-2 focus:ring-gold/20 disabled:opacity-60";
var FIELD_BAD = "border-danger/60 focus:border-danger focus:ring-danger/25";
var HINT = "mt-1 text-[10px] leading-snug text-pewter";
var ERROR_TEXT = "mt-1 rounded-md border border-danger/40 bg-danger/15 px-2 py-1 text-[10.5px] font-semibold leading-snug text-white";
var NOTE_TEXT = "mt-1 rounded-md border border-line-dark bg-graphite/60 px-2 py-1 text-[10px] leading-snug text-pewter";
var fieldClass = (bad) => bad ? `${FIELD} ${FIELD_BAD}` : FIELD;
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
var pricingServiceDef = (code) => PRICING_SERVICES.find((service) => service.code === String(code ?? "").trim()) || null;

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

// src/lib/bannerLifecycle.js
var text4 = (value) => value == null ? "" : String(value).trim();
var DAY_MS4 = 24 * 60 * 60 * 1e3;
var BANNER_LIFECYCLE_TIMEZONE = "Europe/Kyiv";
var LIFECYCLE_TRANSITIONS = {
  ACTIVATE: "activate",
  COMPLETE: "complete"
};
var CARRIES_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i;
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
function withKyivWindow(row = {}) {
  const source = row && typeof row === "object" ? row : {};
  const window = bannerWindow(source);
  if (!window.hasStart && !window.hasEnd) return source;
  const next = { ...source };
  if (window.startsAt && !CARRIES_ZONE.test(window.startsAt) && window.hasStart) {
    next.startsAt = new Date(window.startMs).toISOString();
  }
  if (window.endsAt && !CARRIES_ZONE.test(window.endsAt) && window.hasEnd) {
    next.endsAt = new Date(window.endMs).toISOString();
  }
  return next;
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
function bannerLifecycle(row = {}, options = {}) {
  const source = row && typeof row === "object" ? row : {};
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const archived = bannerIsArchived(source);
  const intent = bannerIntent(source);
  const window = bannerWindow(source);
  const normalized = withKyivWindow(source);
  const paid = paidWindowOf(source, options);
  const effective = effectiveBannerWindow(window, paid);
  const status = statusOverWindow({ archived, intent, effective, now });
  const rowStatus = archived ? ARCHIVED_STATUS : bannerStatus(normalized, now);
  const stored = source.lifecycle && typeof source.lifecycle === "object" ? source.lifecycle : {};
  const payment = bannerPaymentVerdict(source, {
    orders: options.orders || [],
    adOrders: options.adOrders || []
  });
  const activatedFor = text4(stored.activatedFor);
  const completedFor = text4(stored.completedFor);
  const expiredFor = text4(source.expiredFor);
  const legacyCompleted = !completedFor && source.expiredRecorded === true && (expiredFor ? expiredFor === effective.endKey : effective.hasEnd && now > effective.endMs);
  const activated = Boolean(activatedFor) && activatedFor === effective.startKey;
  const completed = Boolean(completedFor) && completedFor === effective.endKey || legacyCompleted;
  const next = nextTransitionOf({ status, window, effective, now });
  return {
    id: text4(source.id),
    now,
    timezone: BANNER_LIFECYCLE_TIMEZONE,
    archived,
    intent,
    status,
    rowStatus,
    statusLabel: bannerStatusLabel(status),
    schedule: scheduleLabel(source),
    window,
    effective,
    paid,
    payment,
    activated,
    completed,
    // The countdown the card and the list print: when the clock does the next
    // thing, and how long that is from now.
    next,
    remainingMs: next ? next.at - now : NaN,
    last: {
      action: text4(stored.lastTransitionAction),
      at: text4(stored.lastTransitionAt),
      source: text4(stored.derivationSource)
    },
    activatedAt: text4(stored.activatedAt),
    completedAt: text4(stored.completedAt),
    // A banner the clock can move on its own: published, not archived, with a
    // readable window. Everything else is the owner's decision to make.
    automatic: !archived && intent === BANNER_INTENT.PUBLISHED && !window.broken && !window.inverted
  };
}
function nextTransitionOf({ status, window, effective, now }) {
  if (status === BANNER_STATUS.SCHEDULED) {
    return {
      action: LIFECYCLE_TRANSITIONS.ACTIVATE,
      at: effective.hasStart ? effective.startMs : NaN,
      label: effective.hasStart ? `\u041F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F ${formatKyivDateTime2(effective.startMs)}` : ""
    };
  }
  if (status === BANNER_STATUS.ACTIVE && effective.hasEnd) {
    return {
      action: LIFECYCLE_TRANSITIONS.COMPLETE,
      at: effective.endMs,
      label: `\u041F\u043E\u043A\u0430\u0437 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C\u0441\u044F ${formatKyivDateTime2(effective.endMs)}`
    };
  }
  return null;
}
function remainingLabel(ms) {
  if (!Number.isFinite(ms)) return "";
  if (ms <= 0) return "\u043E\u0441\u044C-\u043E\u0441\u044C";
  const minutes = Math.round(ms / 6e4);
  if (minutes < 1) return "\u043C\u0435\u043D\u0448\u0435 \u0445\u0432\u0438\u043B\u0438\u043D\u0438";
  if (minutes < 60) return `${minutes} \u0445\u0432`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) {
    const rest = minutes % 60;
    return rest ? `${hours} \u0433\u043E\u0434 ${rest} \u0445\u0432` : `${hours} \u0433\u043E\u0434`;
  }
  return `${Math.floor(hours / 24)} ${plural(Math.floor(hours / 24), "\u0434\u0435\u043D\u044C", "\u0434\u043D\u0456", "\u0434\u043D\u0456\u0432")}`;
}
function plural(count, one, few, many) {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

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
var DAY_MS5 = 24 * 60 * 60 * 1e3;
var WINDOW_SLACK_MS = 60 * 1e3;
function termDaysForWindow({ startsAt, endsAt } = {}, now = Date.now()) {
  const start = parseMoment(startsAt);
  const end = parseMoment(endsAt, { end: true });
  if (!Number.isFinite(end)) return 0;
  const from = Number.isFinite(start) ? start : now;
  const span = end - from;
  if (!(span > 0)) return 0;
  return Math.max(1, Math.ceil((span - WINDOW_SLACK_MS) / DAY_MS5));
}

// src/features/admin/bannerAds/bannerFormDraft.js
var DAY_MS6 = 24 * 60 * 60 * 1e3;
var DATE_PRESETS = [
  { id: "7", label: "7 \u0434\u043D\u0456\u0432", days: 7 },
  { id: "14", label: "14 \u0434\u043D\u0456\u0432", days: 14 },
  { id: "30", label: "30 \u0434\u043D\u0456\u0432", days: 30 },
  { id: "0", label: "\u0411\u0435\u0437 \u043A\u0456\u043D\u0446\u044F", days: 0 }
];
function endAfterDays(days, now = Date.now()) {
  if (!Number(days)) return "";
  return toInputMoment(now + Number(days) * DAY_MS6);
}
function sameInputMoment(a, b) {
  return toInputMoment(a) === toInputMoment(b);
}
function presetOf(draft = {}, now = Date.now()) {
  const end = String(draft?.endsAt || "").trim();
  if (!end) return "0";
  const ms = Date.parse(end.length <= 16 ? `${end}:00` : end);
  if (!Number.isFinite(ms)) return "";
  const days = Math.round((ms - now) / DAY_MS6);
  const found = DATE_PRESETS.find((preset) => preset.days && Math.abs(preset.days - days) < 0.5);
  return found ? found.id : "";
}
function termDaysOfDraft(draft = {}, now = Date.now()) {
  const explicit = Math.round(Number(draft?.termDays));
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  return termDaysForWindow({ startsAt: draft?.startsAt, endsAt: draft?.endsAt }, now);
}
function draftLifecycle(draft = {}, { banner = null, now = Date.now() } = {}) {
  const stored = banner && typeof banner === "object" ? banner : null;
  const startsAt = normalizeMomentInput(draft?.startsAt);
  const endsAt = normalizeMomentInput(draft?.endsAt);
  const storedStart = normalizeMomentInput(stored?.startsAt);
  const storedEnd = normalizeMomentInput(stored?.endsAt);
  const row = {
    ...stored || {},
    startsAt,
    endsAt,
    // The question is «а що буде, коли я це опублікую?», so the owner's current
    // intent (a draft, a paused banner) is not part of the answer.
    status: "published",
    enabled: true
  };
  const info = bannerLifecycle(row, { now });
  const effectiveStart = info.effective.hasStart ? new Date(info.effective.startMs).toISOString() : "";
  const effectiveEnd = info.effective.hasEnd ? new Date(info.effective.endMs).toISOString() : "";
  return {
    status: info.status,
    statusLabel: bannerStatusLabel(info.status),
    startsAt,
    endsAt,
    startsAtLabel: startsAt ? formatMoment(startsAt) : "\u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0441\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457",
    endsAtLabel: endsAt ? formatMoment(endsAt) : "\u0431\u0435\u0437 \u0434\u0430\u0442\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F",
    // What will actually happen, which is what the band promises.
    effectiveStart,
    effectiveEnd,
    effectiveStartLabel: effectiveStart ? formatMoment(effectiveStart) : "\u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0441\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457",
    effectiveEndLabel: effectiveEnd ? formatMoment(effectiveEnd) : "\u0431\u0435\u0437 \u0434\u0430\u0442\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F",
    datesChanged: Boolean(stored) && (!sameInputMoment(startsAt, storedStart) || !sameInputMoment(endsAt, storedEnd)),
    clampedByPaid: info.effective.clampedByPaid,
    // A start typed BEFORE the paid period begins is held back by the same
    // clamp, and the sentence the owner needs is a different one.
    clampedStartByPaid: info.effective.clampedStartByPaid,
    // The two moments the engine will use. `effectiveEndMs` used to be called
    // `paidEndMs` — the rename says what the number is: the END of the window
    // the site will draw in, whether the money shortened it or not.
    effectiveStartMs: info.effective.hasStart ? info.effective.startMs : NaN,
    effectiveEndMs: info.effective.hasEnd ? info.effective.endMs : NaN,
    // Kept for the callers written before the rename: the same number.
    paidEndMs: info.effective.hasEnd ? info.effective.endMs : NaN,
    next: info.next && Number.isFinite(info.next.at) ? { action: info.next.action, at: new Date(info.next.at).toISOString(), label: info.next.label } : null,
    remaining: info.next && Number.isFinite(info.next.at) ? remainingLabel(info.next.at - now) : ""
  };
}

// src/features/admin/bannerAds/BannerScheduleFields.jsx
import { Fragment, jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
var text5 = (value) => String(value ?? "").trim();
function daysLabel2(count) {
  const value = Math.abs(Math.round(Number(count) || 0));
  const mod10 = value % 10;
  const mod100 = value % 100;
  const word = mod10 === 1 && mod100 !== 11 ? "\u0434\u0435\u043D\u044C" : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? "\u0434\u043D\u0456" : "\u0434\u043D\u0456\u0432";
  return `${value} ${word}`;
}
function periodLabel(days) {
  const value = Math.round(Number(days) || 0);
  return value > 0 ? daysLabel2(value) : "\u0431\u0435\u0437 \u043A\u0456\u043D\u0446\u044F";
}
function schedulePreview(draft = {}, now = Date.now()) {
  const startsAt = text5(draft?.startsAt);
  const endsAt = text5(draft?.endsAt);
  const start = parseMoment(startsAt);
  const end = parseMoment(endsAt, { end: true });
  const backwards = Number.isFinite(start) && Number.isFinite(end) && end <= start;
  if (backwards) {
    return { backwards: true, status: "", label: "", tone: "neutral", sentence: "", left: "" };
  }
  const status = bannerStatus({ status: "published", startsAt, endsAt }, now);
  const left = status === BANNER_STATUS.ACTIVE || status === BANNER_STATUS.SCHEDULED ? bannerTimeLeft({ startsAt, endsAt }, now).label : "";
  const sentence = status === BANNER_STATUS.SCHEDULED ? `\u0414\u043E ${formatMoment(startsAt)} \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u043D\u0435 \u0432\u0438\u0434\u043D\u043E: \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0441\u0430\u043C \u0443 \u0446\u044E \u0445\u0432\u0438\u043B\u0438\u043D\u0443.` : status === BANNER_STATUS.EXPIRED ? `\u0414\u0430\u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0432\u0436\u0435 \u043F\u043E\u0437\u0430\u0434\u0443 (${formatMoment(endsAt)}) \u2014 \u0441\u0430\u0439\u0442 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043F\u043E\u043A\u0430\u0436\u0435. \u041F\u043E\u0441\u0442\u0430\u0432\u0442\u0435 \u043D\u043E\u0432\u0443 \u0434\u0430\u0442\u0443, \u0449\u043E\u0431 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438.` : Number.isFinite(end) ? `\u041F\u043E\u043A\u0430\u0437 \u0456\u0434\u0435 \u0432\u0456\u0434 \u043F\u0435\u0440\u0448\u043E\u0457 \u0445\u0432\u0438\u043B\u0438\u043D\u0438 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u0439 \u0437\u0430\u043A\u0456\u043D\u0447\u0443\u0454\u0442\u044C\u0441\u044F \u0441\u0430\u043C ${formatMoment(endsAt)} \u2014 \u0434\u0430\u043B\u0456 \u0441\u0430\u0439\u0442 \u0439\u043E\u0433\u043E \u043D\u0435 \u043F\u043E\u043A\u0430\u0436\u0435.` : "\u041F\u043E\u043A\u0430\u0437 \u0456\u0434\u0435 \u0432\u0456\u0434 \u043F\u0435\u0440\u0448\u043E\u0457 \u0445\u0432\u0438\u043B\u0438\u043D\u0438 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u0439 \u0442\u0440\u0438\u0432\u0430\u0454, \u0434\u043E\u043A\u0438 \u0432\u0438 \u043D\u0435 \u0437\u043D\u0456\u043C\u0435\u0442\u0435 \u0431\u0430\u043D\u0435\u0440 \u2014 \u0434\u0430\u0442\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u043D\u0435\u043C\u0430\u0454.";
  return {
    backwards: false,
    status,
    label: bannerStatusLabel(status),
    tone: bannerStatusTone(status),
    sentence,
    left
  };
}
function BannerScheduleFields({
  draft = {},
  setField = () => {
  },
  errors = {},
  saving = false,
  now = Date.now(),
  banner = null
}) {
  const startId = useId();
  const endId = useId();
  const noteId = useId();
  const start = parseMoment(draft?.startsAt);
  const base = Number.isFinite(start) ? start : now;
  const preview = schedulePreview(draft, now);
  const days = termDaysOfDraft(draft, now);
  const presetOn = presetOf(draft, base);
  const recalc = draftLifecycle(draft, { banner, now });
  const paidEndLabel = Number.isFinite(recalc.effectiveEndMs) ? formatMoment(recalc.effectiveEndMs) : "";
  const paidStartLabel = Number.isFinite(recalc.effectiveStartMs) ? formatMoment(recalc.effectiveStartMs) : "";
  const showRecalc = recalc.datesChanged || recalc.clampedByPaid || recalc.clampedStartByPaid;
  return /* @__PURE__ */ jsxs2("section", { className: PANEL, children: [
    /* @__PURE__ */ jsxs2("header", { className: PANEL_HEAD, children: [
      /* @__PURE__ */ jsxs2("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx2("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 08 \xB7 \u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443" }),
        /* @__PURE__ */ jsx2("h3", { className: HEAD_TITLE, children: "\u041A\u043E\u043B\u0438 \u0431\u0430\u043D\u0435\u0440 \u0441\u0442\u043E\u0457\u0442\u044C \u043D\u0430 \u0441\u0430\u0439\u0442\u0456" }),
        /* @__PURE__ */ jsx2("p", { className: HEAD_HINT, children: "\u0414\u0432\u0456 \u0434\u0430\u0442\u0438 \u2014 \u0446\u0435 \u0432\u0435\u0441\u044C \u0441\u0442\u0440\u043E\u043A, \u0456 \u0437\u0430 \u043D\u0438\u043C \u0436\u0435 \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0446\u0456\u043D\u0430. \u0421\u0430\u0439\u0442 \u0441\u0430\u043C \u0432\u0456\u0434\u043A\u0440\u0438\u0432\u0430\u0454 \u043F\u043E\u043A\u0430\u0437 \u0443 \u0445\u0432\u0438\u043B\u0438\u043D\u0443 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u0439 \u0437\u043D\u0456\u043C\u0430\u0454 \u0431\u0430\u043D\u0435\u0440, \u043A\u043E\u043B\u0438 \u0441\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0430\u0454." })
      ] }),
      /* @__PURE__ */ jsx2("span", { className: CHIP_QUIET, children: periodLabel(days) })
    ] }),
    /* @__PURE__ */ jsxs2("div", { className: PANEL_BODY, children: [
      /* @__PURE__ */ jsxs2("div", { className: "grid gap-2 sm:grid-cols-2", children: [
        /* @__PURE__ */ jsxs2("div", { children: [
          /* @__PURE__ */ jsx2("label", { htmlFor: startId, className: LABEL, children: "\u041F\u043E\u0447\u0430\u0442\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443" }),
          /* @__PURE__ */ jsxs2("div", { className: "flex items-center gap-1", children: [
            /* @__PURE__ */ jsx2(
              "input",
              {
                id: startId,
                type: "datetime-local",
                value: draft?.startsAt || "",
                onChange: (event) => setField("startsAt", event.target.value),
                disabled: saving,
                className: `${fieldClass(Boolean(errors?.startsAt))} min-w-0 flex-1`
              }
            ),
            /* @__PURE__ */ jsx2(
              "button",
              {
                type: "button",
                onClick: () => setField("startsAt", toInputMoment(Date.now())),
                disabled: saving,
                title: "\u041F\u043E\u0441\u0442\u0430\u0432\u0438\u0442\u0438 \u043F\u043E\u0442\u043E\u0447\u043D\u0438\u0439 \u043C\u043E\u043C\u0435\u043D\u0442",
                className: `${TAB_OFF} shrink-0 whitespace-nowrap`,
                children: "\u0417\u0430\u0440\u0430\u0437"
              }
            )
          ] }),
          errors?.startsAt ? /* @__PURE__ */ jsx2("p", { className: ERROR_TEXT, children: errors.startsAt }) : /* @__PURE__ */ jsx2("p", { className: HINT, children: "\u041F\u043E\u0440\u043E\u0436\u043D\u044C\u043E \u2014 \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0441\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457." })
        ] }),
        /* @__PURE__ */ jsxs2("div", { children: [
          /* @__PURE__ */ jsx2("label", { htmlFor: endId, className: LABEL, children: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u043F\u043E\u043A\u0430\u0437\u0443" }),
          /* @__PURE__ */ jsx2(
            "input",
            {
              id: endId,
              type: "datetime-local",
              value: draft?.endsAt || "",
              onChange: (event) => setField("endsAt", event.target.value),
              disabled: saving,
              className: `${fieldClass(Boolean(errors?.endsAt))} min-w-0`
            }
          ),
          errors?.endsAt ? /* @__PURE__ */ jsx2("p", { className: ERROR_TEXT, children: errors.endsAt }) : /* @__PURE__ */ jsx2("p", { className: HINT, children: "\u041F\u043E\u0440\u043E\u0436\u043D\u044C\u043E \u2014 \u0431\u0430\u043D\u0435\u0440 \u0441\u0442\u043E\u0457\u0442\u044C, \u0434\u043E\u043A\u0438 \u0432\u0438 \u0439\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0456\u043C\u0435\u0442\u0435." })
        ] })
      ] }),
      /* @__PURE__ */ jsxs2("div", { className: "mt-2 flex flex-wrap items-center gap-1", children: [
        /* @__PURE__ */ jsx2("span", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: "\u0421\u0442\u0440\u043E\u043A" }),
        DATE_PRESETS.map((preset) => {
          const on = presetOn === preset.id;
          return /* @__PURE__ */ jsx2(
            "button",
            {
              type: "button",
              onClick: () => setField("endsAt", preset.days ? endAfterDays(preset.days, base) : ""),
              disabled: saving,
              "aria-pressed": on,
              title: preset.days ? `\u041F\u043E\u0441\u0442\u0430\u0432\u0438\u0442\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0447\u0435\u0440\u0435\u0437 ${preset.days} \u0434\u043D\u0456\u0432 \u0432\u0456\u0434 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u043F\u043E\u043A\u0430\u0437\u0443` : "\u0417\u043D\u044F\u0442\u0438 \u0434\u0430\u0442\u0443 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F",
              className: on ? TAB_ON : TAB_OFF,
              children: preset.label
            },
            preset.id
          );
        }),
        /* @__PURE__ */ jsx2("span", { className: "ml-1 min-w-0 truncate text-[10px] text-pewter", children: text5(draft?.endsAt) ? `\u0434\u043E ${formatMoment(draft.endsAt)}` : "\u0431\u0435\u0437 \u0434\u0430\u0442\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F" })
      ] }),
      /* @__PURE__ */ jsxs2("div", { className: "mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-line-dark bg-graphite/40 px-2 py-1.5", children: [
        /* @__PURE__ */ jsx2("span", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: "\u041F\u0456\u0441\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457" }),
        preview.status ? /* @__PURE__ */ jsxs2(Fragment, { children: [
          /* @__PURE__ */ jsx2(StatusChip, { tone: preview.tone, size: "xs", children: preview.label }),
          /* @__PURE__ */ jsx2(
            "p",
            {
              className: "min-w-0 flex-1 text-[10.5px] leading-snug text-pewter",
              title: bannerStatusHint(preview.status),
              "data-status": preview.status,
              children: preview.sentence
            }
          ),
          preview.left ? /* @__PURE__ */ jsx2("span", { className: "shrink-0 text-[10px] font-bold tabular-nums text-champagne", children: preview.left }) : null
        ] }) : /* @__PURE__ */ jsx2("p", { className: "min-w-0 flex-1 text-[10.5px] leading-snug text-champagne", children: "\u0414\u0430\u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0440\u0430\u043D\u0456\u0448\u0435 \u0437\u0430 \u0434\u0430\u0442\u0443 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u2014 \u0432\u0438\u043F\u0440\u0430\u0432\u0442\u0435 \u043E\u0434\u043D\u0443 \u0437 \u043D\u0438\u0445, \u0456 \u0441\u0442\u0440\u043E\u043A \u0441\u0442\u0430\u043D\u0435 \u0447\u0438\u043D\u043D\u0438\u043C." })
      ] }),
      errors?.termDays ? /* @__PURE__ */ jsx2("p", { className: ERROR_TEXT, children: errors.termDays }) : null,
      showRecalc ? /* @__PURE__ */ jsxs2(
        "div",
        {
          "data-recalc": recalc.datesChanged ? "dates" : recalc.clampedByPaid || recalc.clampedStartByPaid ? "paid" : "dates",
          className: "mt-2 rounded-lg border border-line-dark bg-graphite/40 px-2 py-1.5",
          children: [
            /* @__PURE__ */ jsx2("p", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: "\u041F\u0456\u0441\u043B\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043D\u044F" }),
            recalc.datesChanged ? /* @__PURE__ */ jsx2("p", { className: "mt-0.5 text-[10.5px] leading-snug text-pewter", children: `\u0414\u0430\u0442\u0438 \u0437\u043C\u0456\u043D\u0435\u043D\u043E \u2014 \u0441\u0435\u0440\u0432\u0435\u0440 \u043F\u0435\u0440\u0435\u0440\u0430\u0445\u0443\u0454 \u043E\u0431\u0438\u0434\u0432\u0430 \u043C\u043E\u043C\u0435\u043D\u0442\u0438: \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F ${recalc.effectiveStart ? recalc.effectiveStartLabel : "\u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0441\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457"}, \u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C\u0441\u044F ${recalc.effectiveEnd ? recalc.effectiveEndLabel : "\u0442\u043E\u0434\u0456, \u043A\u043E\u043B\u0438 \u0432\u0438 \u0437\u043D\u0456\u043C\u0435\u0442\u0435 \u0431\u0430\u043D\u0435\u0440"}.` }) : null,
            recalc.clampedStartByPaid && paidStartLabel ? /* @__PURE__ */ jsx2("p", { className: "mt-0.5 text-[10.5px] font-semibold leading-snug text-champagne", children: `\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u043F\u043E\u0447\u0438\u043D\u0430\u0454\u0442\u044C\u0441\u044F \u043F\u0456\u0437\u043D\u0456\u0448\u0435: \u043F\u043E\u043A\u0430\u0437 \u043D\u0435 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0440\u0430\u043D\u0456\u0448\u0435 \u0437\u0430 ${paidStartLabel}. \u0417\u043C\u0456\u043D\u0430 \u0434\u0430\u0442 \u043D\u0435 \u043F\u043E\u0434\u043E\u0432\u0436\u0443\u0454 \u043E\u043F\u043B\u0430\u0442\u0443 \u2014 \u043D\u043E\u0432\u0438\u0439 \u043F\u0435\u0440\u0456\u043E\u0434 \u043F\u043E\u0447\u0438\u043D\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u043D\u043E\u0432\u043E\u0457 \u043E\u043F\u043B\u0430\u0442\u0438.` }) : null,
            recalc.clampedByPaid && paidEndLabel ? /* @__PURE__ */ jsx2("p", { className: "mt-0.5 text-[10.5px] font-semibold leading-snug text-champagne", children: `\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u043A\u043E\u0440\u043E\u0442\u0448\u0438\u0439 \u0437\u0430 \u0446\u0456 \u0434\u0430\u0442\u0438: \u043F\u043E\u043A\u0430\u0437 \u0437\u0443\u043F\u0438\u043D\u0438\u0442\u044C\u0441\u044F ${paidEndLabel}. \u0417\u043C\u0456\u043D\u0430 \u0434\u0430\u0442 \u043D\u0435 \u043F\u043E\u0434\u043E\u0432\u0436\u0443\u0454 \u043E\u043F\u043B\u0430\u0442\u0443 \u2014 \u043D\u043E\u0432\u0438\u0439 \u043F\u0435\u0440\u0456\u043E\u0434 \u043F\u043E\u0447\u0438\u043D\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u043D\u043E\u0432\u043E\u0457 \u043E\u043F\u043B\u0430\u0442\u0438.` }) : null,
            recalc.next ? /* @__PURE__ */ jsx2("p", { className: "mt-0.5 text-[10px] leading-snug text-pewter/80", children: recalc.remaining ? `${recalc.next.label} \xB7 \u0437\u0430 ${recalc.remaining}` : recalc.next.label }) : null
          ]
        }
      ) : null,
      /* @__PURE__ */ jsxs2("div", { className: "mt-2", children: [
        /* @__PURE__ */ jsx2("label", { htmlFor: noteId, className: LABEL, children: "\u041D\u043E\u0442\u0430\u0442\u043A\u0430 \u0434\u043B\u044F \u0441\u0435\u0431\u0435" }),
        /* @__PURE__ */ jsx2(
          "textarea",
          {
            id: noteId,
            rows: 2,
            value: draft?.note || "",
            onChange: (event) => setField("note", event.target.value),
            disabled: saving,
            placeholder: "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434: \u0440\u0435\u043A\u043B\u0430\u043C\u043E\u0434\u0430\u0432\u0435\u0446\u044C \xAB\u0411\u043E\u043A\u0441\u041C\u0430\u0440\u043A\u0435\u0442\xBB, \u043E\u043F\u043B\u0430\u0442\u0430 \u0437\u0430 \u043C\u0456\u0441\u044F\u0446\u044C",
            className: FIELD
          }
        )
      ] }),
      /* @__PURE__ */ jsx2("p", { className: NOTE_TEXT, children: "\u0427\u0430\u0441 \u0431\u0435\u0440\u0435\u0442\u044C\u0441\u044F \u0437 \u0433\u043E\u0434\u0438\u043D\u043D\u0438\u043A\u0430 \u0432\u0430\u0448\u043E\u0433\u043E \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0430: \u0441\u0430\u0439\u0442 \u0432\u0456\u0434\u043A\u0440\u0438\u0432\u0430\u0454 \u0439 \u0437\u0430\u043A\u0440\u0438\u0432\u0430\u0454 \u043F\u043E\u043A\u0430\u0437 \u0443 \u0442\u0443 \u0441\u0430\u043C\u0443 \u0445\u0432\u0438\u043B\u0438\u043D\u0443, \u0430 \xAB\u0421\u0442\u0440\u043E\u043A\xBB \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0432\u0456\u0434 \u0434\u0430\u0442\u0438 \u043F\u043E\u0447\u0430\u0442\u043A\u0443. \u0417\u043C\u0456\u043D\u0438 \u0432 \u0446\u044C\u043E\u043C\u0443 \u0431\u043B\u043E\u0446\u0456 \u0437\u0431\u0435\u0440\u0456\u0433\u0430\u044E\u0442\u044C\u0441\u044F \u043A\u043D\u043E\u043F\u043A\u0430\u043C\u0438 \u0432\u043D\u0438\u0437\u0443 \u2014 \xAB\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443\xBB \u0430\u0431\u043E \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB." })
    ] })
  ] });
}

// src/features/admin/bannerAds/bannerStatusActions.js
var BTN_ROW_GOLD = "inline-flex items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-champagne via-gold to-primary px-2 py-1 text-[10.5px] font-extrabold text-dark shadow-sm shadow-gold/20 transition hover:brightness-110 active:scale-[.99] disabled:cursor-wait disabled:opacity-50";
var BTN_ROW = "inline-flex items-center justify-center gap-1 rounded-lg border border-line-dark px-2 py-1 text-[10.5px] font-bold text-pewter transition-colors hover:border-gold/40 hover:text-champagne disabled:cursor-wait disabled:opacity-50";
var BTN_ROW_DANGER = "inline-flex items-center justify-center gap-1 rounded-lg border border-line-dark px-2 py-1 text-[10.5px] font-bold text-pewter/90 transition-colors hover:border-danger/50 hover:text-danger disabled:cursor-wait disabled:opacity-50";
var ACTION_META = {
  // «Позначити готовим» is the gate's verdict written down — a CHECK, not a
  // publication. It is quiet on purpose: the gold of a screen belongs to the one
  // move that puts the banner on a page, and a draft offering two gold buttons
  // would make «перевірити» look like «опублікувати».
  prepare: {
    id: "prepare",
    label: "\u041F\u043E\u0437\u043D\u0430\u0447\u0438\u0442\u0438 \u0433\u043E\u0442\u043E\u0432\u0438\u043C",
    tone: "neutral",
    className: BTN_ROW,
    hint: "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0432\u0441\u0456 \u0432\u0456\u0441\u0456\u043C \u0443\u043C\u043E\u0432 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u0439 \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u0438 \u0441\u0442\u0430\u043D \xAB\u0413\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457\xBB. \u041D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0431\u0430\u043D\u0435\u0440 \u0449\u0435 \u043D\u0435 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F.",
    confirm: ""
  },
  publish: {
    id: "publish",
    label: "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438",
    tone: "gold",
    className: BTN_ROW_GOLD,
    hint: "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0431\u0430\u043D\u0435\u0440 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u2014 \u043E\u0434\u0440\u0430\u0437\u0443 \u0430\u0431\u043E \u0437 \u0434\u0430\u0442\u0438 \u043F\u043E\u0447\u0430\u0442\u043A\u0443, \u044F\u043A\u0449\u043E \u0432\u043E\u043D\u0430 \u0432 \u043C\u0430\u0439\u0431\u0443\u0442\u043D\u044C\u043E\u043C\u0443.",
    confirm: ""
  },
  resume: {
    id: "resume",
    label: "\u0412\u0456\u0434\u043D\u043E\u0432\u0438\u0442\u0438",
    tone: "gold",
    className: BTN_ROW_GOLD,
    hint: "\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u0431\u0430\u043D\u0435\u0440 \u043D\u0430 \u0441\u0430\u0439\u0442 \u0443 \u043C\u0435\u0436\u0430\u0445 \u0439\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0443.",
    confirm: ""
  },
  pause: {
    id: "pause",
    label: "\u041F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0438\u0442\u0438",
    tone: "warn",
    className: BTN_ROW,
    hint: "\u0417\u043D\u044F\u0442\u0438 \u0437 \u043F\u043E\u043A\u0430\u0437\u0443, \u043D\u0435 \u0432\u0442\u0440\u0430\u0447\u0430\u044E\u0447\u0438 \u043D\u0456 \u0434\u0430\u043D\u0438\u0445, \u043D\u0456 \u0456\u0441\u0442\u043E\u0440\u0456\u0457.",
    confirm: ""
  },
  unpublish: {
    id: "unpublish",
    label: "\u0417\u043D\u044F\u0442\u0438",
    tone: "danger",
    className: BTN_ROW,
    hint: "\u0411\u0430\u043D\u0435\u0440 \u0431\u0456\u043B\u044C\u0448\u0435 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F. \u0414\u0430\u043D\u0456 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u043B\u0438\u0448\u0430\u044E\u0442\u044C\u0441\u044F.",
    confirm: "\u0417\u043D\u044F\u0442\u0438 \u0431\u0430\u043D\u0435\u0440 \u0456\u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457? \u0412\u0456\u043D \u0437\u043D\u0438\u043A\u043D\u0435 \u0437 \u0441\u0430\u0439\u0442\u0443, \u0430\u043B\u0435 \u0434\u0430\u043D\u0456, \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0439 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0430\u043B\u0438\u0448\u0430\u0442\u044C\u0441\u044F \u2014 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u043C\u043E\u0436\u043D\u0430 \u043A\u043D\u043E\u043F\u043A\u043E\u044E \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB."
  }
};
function actionMeta(action) {
  const id = String(action || "").trim();
  const base = ACTION_META[id] || ARCHIVE_META[id];
  if (base) return { className: BTN_GHOST, tone: "neutral", hint: "", confirm: "", ...base };
  return {
    id,
    label: bannerActionLabel(id),
    tone: "neutral",
    className: BTN_GHOST,
    hint: "",
    confirm: ""
  };
}
function bannerRowActions(row, now = Date.now()) {
  return bannerAvailableActions(row, now, bannerListLiveStatus(row, now)).map((id) => ({
    ...actionMeta(id),
    primary: id === "publish" || id === "resume"
  }));
}
var ARCHIVE_META = {
  archive: {
    id: "archive",
    label: "\u0410\u0440\u0445\u0456\u0432\u0443\u0432\u0430\u0442\u0438",
    className: BTN_ROW,
    hint: "\u041F\u0440\u0438\u0431\u0440\u0430\u0442\u0438 \u0437\u0456 \u0441\u043F\u0438\u0441\u043A\u0443 \u0439 \u0437 \u0441\u0430\u0439\u0442\u0443. \u0414\u0430\u043D\u0456, \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F, \u043E\u043F\u043B\u0430\u0442\u0438 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0443\u0442\u044C\u0441\u044F.",
    confirm: "\u041F\u0440\u0438\u0431\u0440\u0430\u0442\u0438 \u0431\u0430\u043D\u0435\u0440 \u0443 \u0430\u0440\u0445\u0456\u0432? \u0412\u0456\u043D \u0437\u043D\u0438\u043A\u043D\u0435 \u0437\u0456 \u0441\u043F\u0438\u0441\u043A\u0443 \u0442\u0430 \u0456\u0437 \u0441\u0430\u0439\u0442\u0443, \u0430\u043B\u0435 \u0434\u0430\u043D\u0456, \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F, \u043E\u043F\u043B\u0430\u0442\u0430 \u0439 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0430\u043B\u0438\u0448\u0430\u0442\u044C\u0441\u044F \u2014 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u043C\u043E\u0436\u043D\u0430 \u043A\u043D\u043E\u043F\u043A\u043E\u044E \xAB\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u0437 \u0430\u0440\u0445\u0456\u0432\u0443\xBB."
  },
  restore: {
    id: "restore",
    label: "\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u0437 \u0430\u0440\u0445\u0456\u0432\u0443",
    className: BTN_ROW,
    hint: "\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u0431\u0430\u043D\u0435\u0440 \u0443 \u0441\u043F\u0438\u0441\u043E\u043A \u2014 \u0443 \u0442\u043E\u043C\u0443 \u0441\u0442\u0430\u043D\u0456, \u044F\u043A\u0438\u0439 \u043E\u043F\u0438\u0441\u0443\u044E\u0442\u044C \u0439\u043E\u0433\u043E \u0434\u0430\u0442\u0438.",
    confirm: ""
  },
  delete: {
    id: "delete",
    label: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438",
    className: BTN_ROW_DANGER,
    hint: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u043D\u0430\u0437\u0430\u0432\u0436\u0434\u0438. \u0414\u043E\u0441\u0442\u0443\u043F\u043D\u043E \u043B\u0438\u0448\u0435 \u0434\u043B\u044F \u0431\u0430\u043D\u0435\u0440\u0430 \u0431\u0435\u0437 \u043E\u043F\u043B\u0430\u0442 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u0457.",
    confirm: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0431\u0430\u043D\u0435\u0440 \u043D\u0430\u0437\u0430\u0432\u0436\u0434\u0438? \u0426\u044E \u0434\u0456\u044E \u043D\u0435 \u043C\u043E\u0436\u043D\u0430 \u0441\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438. \u042F\u043A\u0449\u043E \u0431\u0430\u043D\u0435\u0440 \u043A\u043E\u043B\u0438\u0441\u044C \u0441\u0442\u043E\u044F\u0432 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0430\u0431\u043E \u043C\u0430\u0454 \u043E\u043F\u043B\u0430\u0442\u0443, \u0439\u043E\u0433\u043E \u0431\u0443\u0434\u0435 \u043F\u0440\u0438\u0431\u0440\u0430\u043D\u043E \u0432 \u0430\u0440\u0445\u0456\u0432, \u0430 \u043D\u0435 \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E."
  }
};
function bannerRowSafeActions(row) {
  const archived = bannerIsArchived(row);
  const list = [{ ...ARCHIVE_META[archived ? "restore" : "archive"], primary: false, safe: true }];
  if (!archived && row?.canDelete) list.push({ ...ARCHIVE_META.delete, primary: false, safe: true });
  return list;
}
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
var OWNER_DECISION_NOTE = {
  draft: "\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0430: \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430 \u043D\u0435 \u0447\u0456\u043F\u0430\u0454 \u0431\u0430\u043D\u0435\u0440, \u0434\u043E\u043A\u0438 \u0439\u043E\u0433\u043E \u043D\u0435 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u044E\u0442\u044C.",
  ready: "\u0413\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457: \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u043F\u0456\u0441\u043B\u044F \u043A\u043D\u043E\u043F\u043A\u0438 \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB.",
  paused: "\u041F\u043E\u043A\u0430\u0437 \u043F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E \u0432\u043B\u0430\u0441\u043D\u0438\u043A\u043E\u043C \u2014 \u0434\u0430\u0442\u0438 \u0439\u0434\u0443\u0442\u044C, \u0430\u043B\u0435 \u0441\u0430\u043C \u0431\u0430\u043D\u0435\u0440 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430 \u043D\u0435 \u043F\u043E\u043D\u043E\u0432\u043B\u044E\u0454.",
  unpublished: "\u0411\u0430\u043D\u0435\u0440 \u0437\u043D\u044F\u0442\u043E \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u2014 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430 \u0439\u043E\u0433\u043E \u043D\u0435 \u043F\u043E\u0432\u0435\u0440\u0442\u0430\u0454.",
  archived: "\u0411\u0430\u043D\u0435\u0440 \u0432 \u0430\u0440\u0445\u0456\u0432\u0456 \u2014 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430 \u043D\u0438\u043C \u043D\u0435 \u043A\u0435\u0440\u0443\u0454."
};
function bannerAutomationNote(row, now = Date.now()) {
  const lifecycle = row?.lifecycle;
  if (!lifecycle || typeof lifecycle !== "object") return null;
  const payment = lifecycle.payment || null;
  const dates = lifecycle.dates || {};
  const status = String(lifecycle.status || "").trim();
  const next = lifecycle.next || null;
  const last = lifecycle.last && lifecycle.last.action ? `${lifecycle.last.label || lifecycle.last.action} \xB7 ${formatMoment(lifecycle.last.at)}` : "";
  if (payment && payment.blocked) {
    return {
      tone: "danger",
      text: `\u0410\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430 \u043D\u0435 \u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u044C \u043F\u043E\u043A\u0430\u0437: ${String(payment.label || "\u043E\u043F\u043B\u0430\u0442\u0443 \u043D\u0435 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E").toLowerCase()}.`,
      hint: payment.reason || "\u0411\u0430\u043D\u0435\u0440 \u0432\u0438\u0439\u0434\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442 \u043F\u0456\u0441\u043B\u044F \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043D\u044F \u043E\u043F\u043B\u0430\u0442\u0438.",
      last
    };
  }
  if (dates.broken) {
    return {
      tone: "warn",
      text: "\u0423 \u0441\u0442\u0440\u043E\u0446\u0456 \u043F\u043E\u043A\u0430\u0437\u0443 \u043D\u0435 \u0447\u0438\u0442\u0430\u0454\u0442\u044C\u0441\u044F \u0434\u0430\u0442\u0430 \u2014 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430 \u043D\u0435 \u0437\u0430\u043F\u0443\u0441\u043A\u0430\u0454 \u0431\u0430\u043D\u0435\u0440, \u0434\u043E\u043A\u0438 \u0434\u0430\u0442\u0438 \u043D\u0435 \u0432\u0438\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0456.",
      hint: "\u041F\u043E\u0441\u0442\u0430\u0432\u0442\u0435 \u043E\u0431\u0438\u0434\u0432\u0456 \u0434\u0430\u0442\u0438 \u0443 \u043A\u0440\u043E\u0446\u0456 08 \u2014 \u0430\u0431\u043E \u043E\u0447\u0438\u0441\u0442\u044C\u0442\u0435 \u043F\u043E\u043B\u0435, \u044F\u043A\u0449\u043E \u0441\u0442\u0440\u043E\u043A \u043D\u0435\u043E\u0431\u043C\u0435\u0436\u0435\u043D\u0438\u0439.",
      last
    };
  }
  if (dates.inverted) {
    return {
      tone: "warn",
      text: "\u0414\u0430\u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0440\u0430\u043D\u0456\u0448\u0435 \u0437\u0430 \u0434\u0430\u0442\u0443 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u2014 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430 \u043D\u0435 \u0437\u0430\u043F\u0443\u0441\u043A\u0430\u0454 \u0446\u0435\u0439 \u0431\u0430\u043D\u0435\u0440.",
      hint: "\u0412\u0438\u043F\u0440\u0430\u0432\u0442\u0435 \u043E\u0434\u043D\u0443 \u0437 \u0434\u0430\u0442 \u0443 \u043A\u0440\u043E\u0446\u0456 08: \u0441\u0442\u0440\u043E\u043A, \u0449\u043E \u0437\u0430\u043A\u0456\u043D\u0447\u0443\u0454\u0442\u044C\u0441\u044F \u0434\u043E \u043F\u043E\u0447\u0430\u0442\u043A\u0443, \u043D\u0435 \u0456\u0441\u043D\u0443\u0454.",
      last
    };
  }
  if (OWNER_DECISION_NOTE[status]) {
    return { tone: "neutral", text: OWNER_DECISION_NOTE[status], hint: "", last };
  }
  if (next && next.at) {
    const at = Date.parse(next.at);
    const left = Number.isFinite(at) ? remainingLabel(at - now) : "";
    const waiting = next.action === "activate";
    return {
      tone: waiting ? "gold" : "buy",
      text: left && left !== "\u043E\u0441\u044C-\u043E\u0441\u044C" ? `${next.label} \xB7 \u0437\u0430 ${left}` : next.label,
      hint: waiting ? "\u0414\u043E \u0446\u0456\u0454\u0457 \u0445\u0432\u0438\u043B\u0438\u043D\u0438 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u0432\u0438\u0434\u043D\u043E \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u2014 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430 \u0432\u0456\u0434\u043A\u0440\u0438\u0454 \u043F\u043E\u043A\u0430\u0437 \u0441\u0430\u043C\u0430, \u0431\u0435\u0437 \u0432\u0445\u043E\u0434\u0443 \u0432 \u043F\u0430\u043D\u0435\u043B\u044C." : "\u041F\u0456\u0441\u043B\u044F \u0446\u0456\u0454\u0457 \u0445\u0432\u0438\u043B\u0438\u043D\u0438 \u0431\u0430\u043D\u0435\u0440 \u0437\u043D\u0438\u043A\u043D\u0435 \u0456\u0437 \u0441\u0430\u0439\u0442\u0443 \u0441\u0430\u043C, \u0430 \u0437\u0430\u043F\u0438\u0441 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0430\u043B\u0438\u0448\u0430\u0442\u044C\u0441\u044F \u0432 \u043F\u0430\u043D\u0435\u043B\u0456.",
      last
    };
  }
  if (lifecycle.completed || status === "expired") {
    return {
      tone: "danger",
      text: lifecycle.completedAt ? `\u041F\u043E\u043A\u0430\u0437 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E ${formatMoment(lifecycle.completedAt)} \u2014 \u0437\u0430\u043F\u0438\u0441 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456.` : "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u043C\u0438\u043D\u0443\u0432 \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0431\u0430\u043D\u0435\u0440\u0430 \u043D\u0435\u043C\u0430\u0454.",
      hint: "\u0429\u043E\u0431 \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0439\u043E\u0433\u043E \u0437\u043D\u043E\u0432\u0443, \u043F\u043E\u0441\u0442\u0430\u0432\u0442\u0435 \u043D\u043E\u0432\u0443 \u0434\u0430\u0442\u0443 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0439 \u043D\u0430\u0442\u0438\u0441\u043D\u0456\u0442\u044C \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB.",
      last
    };
  }
  return null;
}
var STATUS_RANK = Object.fromEntries([
  ...BANNER_STATUS_LIST.map((item, index) => [item.id, index]),
  // The archive is last: what is running, then what waits, then what is over,
  // and only at the end what the owner has already put away.
  [ARCHIVED_STATUS, BANNER_STATUS_LIST.length]
]);

// src/features/admin/bannerAds/BannerStateBar.jsx
import { jsx as jsx3, jsxs as jsxs3 } from "react/jsx-runtime";
var PILL = {
  buy: "border-buy/50 bg-buy/15 text-white",
  gold: "border-gold/45 bg-gold/10 text-champagne",
  warn: "border-warn/50 bg-warn/15 text-champagne",
  danger: "border-danger/50 bg-danger/15 text-white",
  neutral: "border-line-dark bg-graphite text-pewter"
};
var DOT = {
  buy: "bg-buy",
  gold: "bg-gold",
  warn: "bg-warn",
  danger: "bg-danger",
  neutral: "bg-pewter"
};
function stateNote(banner, state) {
  const readiness = banner?.readiness || null;
  if (state.status === "ready") {
    const at = String(banner?.preparedAt || "").trim();
    const when = at ? `\u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u043E ${formatMoment(at)}` : "\u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u043E";
    return `\u0423\u0441\u0456 \u0443\u043C\u043E\u0432\u0438 \u0432\u0438\u043A\u043E\u043D\u0430\u043D\u0456, ${when} \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0431\u0430\u043D\u0435\u0440\u0430 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454`;
  }
  if (readiness && !readiness.ok && Number(readiness.required) > 0) {
    return `\u0433\u043E\u0442\u043E\u0432\u043D\u0456\u0441\u0442\u044C ${Number(readiness.done) || 0} \u0437 ${Number(readiness.required)}`;
  }
  return state.schedule;
}
function BannerStateBar({
  banner = null,
  now = Date.now(),
  busyId = "",
  disabled = false,
  onMove,
  onHistory,
  onTick,
  ticking = false,
  clock = null
}) {
  if (!banner || !banner.id) return null;
  const state = bannerRowState(banner, now);
  const moves = bannerRowActions(banner, now);
  const restores = bannerRowSafeActions(banner).filter((meta) => meta.id === "restore");
  const note = stateNote(banner, state);
  const prepare = moves.find((meta) => meta.id === "prepare") || null;
  const automation = bannerAutomationNote(banner, now);
  const lastTick = String(clock?.stored?.lastTickAt || clock?.lastRun?.ranAt || "").trim();
  return /* @__PURE__ */ jsxs3(
    "section",
    {
      "aria-label": `\u0421\u0442\u0430\u043D \u0431\u0430\u043D\u0435\u0440\u0430: ${bannerStatusLabel(state.status)}`,
      className: "flex flex-wrap items-center gap-1.5 rounded-xl border border-line-dark bg-graphite px-2.5 py-1.5",
      children: [
        /* @__PURE__ */ jsx3("p", { className: `${EYEBROW} mr-0.5`, children: "\u0421\u0442\u0430\u043D \u0431\u0430\u043D\u0435\u0440\u0430" }),
        /* @__PURE__ */ jsxs3(
          "span",
          {
            title: state.hint,
            "data-status": state.status,
            className: `inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-[3px] text-[10px] font-extrabold uppercase tracking-[0.1em] ${PILL[state.tone] || PILL.neutral}`,
            children: [
              /* @__PURE__ */ jsx3("span", { "aria-hidden": "true", className: "h-1 w-1 rounded-full bg-current" }),
              state.label
            ]
          }
        ),
        prepare ? /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            onClick: () => onMove?.(actionMeta("prepare")),
            disabled: disabled || Boolean(busyId),
            title: prepare.hint,
            className: BTN_GHOST,
            children: busyId === "prepare" ? "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u044F\u0454\u043C\u043E\u2026" : "\u041F\u043E\u0437\u043D\u0430\u0447\u0438\u0442\u0438 \u0433\u043E\u0442\u043E\u0432\u0438\u043C"
          }
        ) : null,
        [...moves.filter((meta) => meta.id !== "prepare"), ...restores].map((meta) => /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            onClick: () => onMove?.(meta),
            disabled: disabled || Boolean(busyId),
            title: meta.hint,
            className: meta.className || BTN_GHOST,
            children: busyId === meta.id ? "\u0425\u0432\u0438\u043B\u0438\u043D\u043A\u0443\u2026" : meta.label
          },
          meta.id
        )),
        /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            onClick: () => onHistory?.(),
            disabled: disabled || Boolean(busyId),
            title: "\u0423\u0441\u0456 \u0437\u043C\u0456\u043D\u0438 \u0446\u044C\u043E\u0433\u043E \u0431\u0430\u043D\u0435\u0440\u0430: \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u043D\u044F, \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u043A\u0430 \u0433\u043E\u0442\u043E\u0432\u043D\u043E\u0441\u0442\u0456, \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u044F, \u043F\u0430\u0443\u0437\u0430, \u043F\u0440\u0430\u0432\u043A\u0438, \u043A\u0456\u043D\u0435\u0446\u044C \u0441\u0442\u0440\u043E\u043A\u0443",
            className: BTN_GHOST,
            children: "\u0406\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u043C\u0456\u043D"
          }
        ),
        /* @__PURE__ */ jsxs3("p", { className: "ml-auto min-w-0 text-right text-[10.5px] leading-snug text-pewter", children: [
          note,
          note !== state.schedule ? /* @__PURE__ */ jsx3("span", { className: "block text-[10px] text-pewter/80", children: state.schedule }) : null
        ] }),
        automation ? /* @__PURE__ */ jsxs3("div", { className: "flex w-full basis-full flex-wrap items-center gap-1.5 border-t border-line-dark/70 pt-1.5", children: [
          /* @__PURE__ */ jsx3(
            "span",
            {
              "aria-hidden": "true",
              className: `h-1.5 w-1.5 shrink-0 rounded-full ${DOT[automation.tone] || DOT.neutral}`
            }
          ),
          /* @__PURE__ */ jsx3("span", { "aria-hidden": "true", className: `${EYEBROW} shrink-0`, children: "\u0410\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430" }),
          /* @__PURE__ */ jsx3(
            "p",
            {
              "data-automation": automation.tone,
              title: automation.hint || "",
              className: `min-w-0 flex-1 text-[10.5px] leading-snug ${automation.tone === "danger" ? "font-semibold text-danger/90" : automation.tone === "warn" ? "font-semibold text-champagne" : automation.tone === "buy" ? "font-semibold text-white/90" : "text-pewter"}`,
              children: automation.text
            }
          ),
          automation.last ? /* @__PURE__ */ jsx3(
            "span",
            {
              title: "\u041E\u0441\u0442\u0430\u043D\u043D\u0456\u0439 \u043F\u0435\u0440\u0435\u0445\u0456\u0434, \u044F\u043A\u0438\u0439 \u0437\u0430\u043F\u0438\u0441\u0430\u043B\u0430 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430. \u0423\u0441\u044F \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u2014 \u0443 \xAB\u0406\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u043C\u0456\u043D\xBB.",
              className: "shrink-0 text-[10px] text-pewter/80",
              children: automation.last
            }
          ) : null,
          onTick ? /* @__PURE__ */ jsx3(
            "button",
            {
              type: "button",
              onClick: () => onTick(),
              disabled: disabled || ticking || Boolean(busyId),
              title: lastTick ? `\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0441\u0442\u0440\u043E\u043A\u0438 \u043F\u043E\u043A\u0430\u0437\u0443 \u0437\u0430\u0440\u0430\u0437 \u2014 \u0442\u0435 \u0441\u0430\u043C\u0435, \u0449\u043E \u0441\u0435\u0440\u0432\u0435\u0440 \u0440\u043E\u0431\u0438\u0442\u044C \u0449\u043E\u0445\u0432\u0438\u043B\u0438\u043D\u0438. \u041E\u0441\u0442\u0430\u043D\u043D\u044F \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u0430 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u043A\u0430: ${formatMoment(lastTick)}` : "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0441\u0442\u0440\u043E\u043A\u0438 \u043F\u043E\u043A\u0430\u0437\u0443 \u0437\u0430\u0440\u0430\u0437 \u2014 \u0442\u0435 \u0441\u0430\u043C\u0435, \u0449\u043E \u0441\u0435\u0440\u0432\u0435\u0440 \u0440\u043E\u0431\u0438\u0442\u044C \u0449\u043E\u0445\u0432\u0438\u043B\u0438\u043D\u0438, \u0431\u0435\u0437 \u0432\u0445\u043E\u0434\u0443 \u0432 \u043F\u0430\u043D\u0435\u043B\u044C.",
              className: `${BTN_GHOST} shrink-0`,
              children: ticking ? "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u044F\u0454\u043C\u043E\u2026" : "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0441\u0442\u0440\u043E\u043A\u0438 \u0437\u0430\u0440\u0430\u0437"
            }
          ) : null
        ] }) : null
      ]
    }
  );
}

// src/features/admin/bannerAds/BannerHistoryDialog.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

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

// src/features/admin/bannerAds/BannerHistoryDialog.jsx
import { jsx as jsx4, jsxs as jsxs4 } from "react/jsx-runtime";
var STEP_DOT = {
  buy: "bg-buy",
  gold: "bg-gold",
  warn: "bg-warn",
  danger: "bg-danger",
  neutral: "bg-pewter"
};
function BannerTimeline({ steps = [] }) {
  if (!steps.length) return null;
  return /* @__PURE__ */ jsx4(
    "ol",
    {
      "aria-label": "\u0425\u0440\u043E\u043D\u043E\u043B\u043E\u0433\u0456\u044F \u0431\u0430\u043D\u0435\u0440\u0430",
      "data-timeline": steps.length,
      className: "flex flex-wrap items-center gap-x-1 gap-y-1 text-[10px] leading-snug",
      children: steps.map((step, index) => /* @__PURE__ */ jsxs4("li", { className: "flex min-w-0 items-center gap-1", children: [
        index ? /* @__PURE__ */ jsx4("span", { "aria-hidden": "true", className: "h-px w-2.5 shrink-0 bg-line-dark" }) : null,
        /* @__PURE__ */ jsx4(
          "span",
          {
            "aria-hidden": "true",
            className: `h-1.5 w-1.5 shrink-0 rounded-full ${step.pending ? "border border-pewter/60" : STEP_DOT[step.tone] || STEP_DOT.neutral}`
          }
        ),
        /* @__PURE__ */ jsx4(
          "span",
          {
            className: step.pending ? "truncate font-semibold text-pewter" : "truncate font-bold text-white/90",
            children: step.label
          }
        ),
        step.moment ? /* @__PURE__ */ jsx4("span", { className: "shrink-0 tabular-nums text-pewter/70", children: step.moment }) : null
      ] }, step.id))
    }
  );
}

// ../tmp/banner-recalc-H3gcC2/entry.jsx
var wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element));
var band = (props) => wrap(React.createElement(BannerScheduleFields, props));
var stateBar = (props) => renderToStaticMarkup(
  React.createElement(BannerStateBar, {
    banner: props.banner,
    now: props.now,
    onMove: () => {
    },
    onHistory: () => {
    },
    onTick: () => {
    }
  })
);
var timeline = (props) => renderToStaticMarkup(React.createElement(BannerTimeline, props));
export {
  band,
  stateBar,
  timeline
};
