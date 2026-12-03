// ../tmp/publish-gate-5laq8A/entry.jsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// src/features/admin/bannerAds/BannerPublishGate.jsx
import { useState } from "react";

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
function bannerIsArchived(raw = {}) {
  return Boolean(text2(raw?.archivedAt));
}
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

// src/features/admin/bannerAds/BannerPublishGate.jsx
import { jsx, jsxs } from "react/jsx-runtime";
function Mark({ ok }) {
  return /* @__PURE__ */ jsx(
    "span",
    {
      "aria-hidden": "true",
      className: `mt-[1px] grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full text-[9px] font-black leading-none text-white ${ok ? "bg-buy/40" : "bg-danger/60"}`,
      children: ok ? "\u2713" : "\u2715"
    }
  );
}
function GateRow({ row }) {
  return /* @__PURE__ */ jsxs(
    "li",
    {
      "data-check": row.key,
      className: `flex items-start gap-1.5 rounded-lg border px-2 py-1 ${row.ok ? "border-line-dark bg-graphite/40" : "border-danger/45 bg-danger/12"}`,
      children: [
        /* @__PURE__ */ jsx(Mark, { ok: row.ok }),
        /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx("p", { className: "text-[9px] font-extrabold uppercase tracking-[0.13em] text-pewter", children: row.label }),
          /* @__PURE__ */ jsx(
            "p",
            {
              title: row.value,
              className: `truncate text-[10.5px] font-semibold leading-snug ${row.ok ? "text-white/90" : "text-white"}`,
              children: row.value
            }
          ),
          row.message ? /* @__PURE__ */ jsx("p", { className: "text-[10px] font-semibold leading-snug text-champagne", children: row.message }) : row.hint ? /* @__PURE__ */ jsx("p", { className: "text-[10px] leading-snug text-pewter/90", children: row.hint }) : null
        ] })
      ]
    }
  );
}
function GateGroup({ id, title, note, rows }) {
  if (!rows.length) return null;
  return /* @__PURE__ */ jsxs("div", { className: "space-y-1", "data-group": id, children: [
    /* @__PURE__ */ jsx("p", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-champagne", children: title }),
    /* @__PURE__ */ jsx("ul", { className: "grid gap-1 sm:grid-cols-2", children: rows.map((row) => /* @__PURE__ */ jsx(GateRow, { row }, row.id)) }),
    note ? /* @__PURE__ */ jsx("p", { className: "text-[10px] leading-snug text-pewter", children: note }) : null
  ] });
}
var CountChip = ({ checklist, ready }) => /* @__PURE__ */ jsxs("span", { className: ready ? CHIP_GOLD : CHIP_QUIET, title: "\u0421\u043A\u0456\u043B\u044C\u043A\u0438 \u0437 \u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u0438\u0445 \u0443\u043C\u043E\u0432 \u0432\u0438\u043A\u043E\u043D\u0430\u043D\u043E", children: [
  checklist.done,
  " \u0437 ",
  checklist.required
] });
function BannerPublishGate({
  checklist = null,
  saving = false,
  banner = null,
  now = Date.now(),
  preparing = false,
  onPrepare
}) {
  const [open, setOpen] = useState(false);
  if (!checklist || !Array.isArray(checklist.rows) || !checklist.rows.length) return null;
  const ready = Boolean(checklist.ready);
  const draftReady = Boolean(checklist.draftReady);
  const shown = ready && !open ? [] : checklist.rows;
  const draftBlockers = shown.filter((row) => row.blocksDraft);
  const publishOnly = shown.filter((row) => !row.blocksDraft);
  const justSaved = saving;
  const status = banner ? bannerStatus(banner, now) : "";
  const canPrepare = Boolean(banner?.id) && ready && !preparing && !saving && bannerAvailableActions(banner, now).includes("prepare");
  const wasPrepared = status === "ready";
  const onSite = status === "active" || status === "scheduled";
  return /* @__PURE__ */ jsxs("section", { className: PANEL, "aria-label": "\u0413\u043E\u0442\u043E\u0432\u043D\u0456\u0441\u0442\u044C \u0431\u0430\u043D\u0435\u0440\u0430 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457", children: [
    /* @__PURE__ */ jsxs("header", { className: `${PANEL_HEAD} items-center`, children: [
      /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx("p", { className: EYEBROW, children: "\u041F\u0435\u0440\u0435\u0434 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0454\u044E" }),
        /* @__PURE__ */ jsx("h3", { className: HEAD_TITLE, children: justSaved ? "\u0417\u0431\u0435\u0440\u0456\u0433\u0430\u0454\u043C\u043E\u2026" : ready ? "\u0411\u0430\u043D\u0435\u0440 \u0433\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457" : "\u0411\u0430\u043D\u0435\u0440 \u0449\u0435 \u043D\u0435 \u0433\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457" }),
        /* @__PURE__ */ jsxs("p", { className: HEAD_HINT, children: [
          ready ? checklist.summary : draftReady ? checklist.summary : checklist.draftSummary,
          ready && !onSite ? " \u041D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u2014 \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0437 \u043A\u043D\u043E\u043F\u043A\u0438 \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB." : null
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex shrink-0 flex-wrap items-center justify-end gap-1.5", children: [
        !ready && draftReady ? /* @__PURE__ */ jsx("span", { className: CHIP_QUIET, title: "\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u043C\u043E\u0436\u043D\u0430 \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u043F\u0440\u043E\u0441\u0442\u043E \u0437\u0430\u0440\u0430\u0437", children: "\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u2014 \u043C\u043E\u0436\u043D\u0430" }) : null,
        wasPrepared ? /* @__PURE__ */ jsx("span", { className: CHIP_GOLD, title: "\u0421\u0442\u0430\u043D \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u0432 \u043A\u0430\u0440\u0442\u043A\u0443 \u0431\u0430\u043D\u0435\u0440\u0430 \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442 \u0446\u0435 \u0439\u043E\u0433\u043E \u043D\u0435 \u0432\u0438\u0432\u043E\u0434\u0438\u0442\u044C", children: "\u041F\u043E\u0437\u043D\u0430\u0447\u0435\u043D\u043E \u0433\u043E\u0442\u043E\u0432\u0438\u043C" }) : null,
        /* @__PURE__ */ jsx(CountChip, { checklist, ready }),
        canPrepare ? /* @__PURE__ */ jsx(
          "button",
          {
            type: "button",
            onClick: () => onPrepare?.(),
            className: BTN_GHOST,
            title: "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0443\u043C\u043E\u0432\u0438 \u0449\u0435 \u0440\u0430\u0437 \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0456 \u0439 \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u0438 \u0441\u0442\u0430\u043D \xAB\u0413\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457\xBB. \u041D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F.",
            children: "\u041F\u043E\u0437\u043D\u0430\u0447\u0438\u0442\u0438 \u0433\u043E\u0442\u043E\u0432\u0438\u043C"
          }
        ) : null,
        preparing ? /* @__PURE__ */ jsx("span", { className: "rounded-lg border border-line-dark px-2 py-1 text-[10px] font-bold text-pewter", children: "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u044F\u0454\u043C\u043E\u2026" }) : null,
        /* @__PURE__ */ jsx(
          "button",
          {
            type: "button",
            onClick: () => setOpen((value) => !value),
            "aria-expanded": open,
            className: "rounded-lg border border-line-dark px-2 py-1 text-[10px] font-bold text-pewter transition-colors hover:border-gold/40 hover:text-champagne",
            children: open ? "\u0417\u0433\u043E\u0440\u043D\u0443\u0442\u0438" : ready ? "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u043F\u0443\u043D\u043A\u0442\u0438" : "\u0423\u0441\u0456 \u043F\u0443\u043D\u043A\u0442\u0438"
          }
        )
      ] })
    ] }),
    shown.length ? /* @__PURE__ */ jsxs("div", { className: `${PANEL_BODY} space-y-2`, children: [
      /* @__PURE__ */ jsx(
        GateGroup,
        {
          id: "draft",
          title: "\u041D\u0435 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u0442\u044C\u0441\u044F \u043D\u0430\u0432\u0456\u0442\u044C \u044F\u043A \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0430",
          note: "\u041D\u0430\u0437\u0432\u0430, \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u0439 \u043C\u0456\u0441\u0446\u0435 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0456 \u0437\u0430\u0432\u0436\u0434\u0438: \u0431\u0435\u0437 \u043D\u0438\u0445 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043C\u0430\u0454 \u043D\u0456 \u0430\u0434\u0440\u0435\u0441\u0438, \u043D\u0456 \u043F\u043E\u043B\u0438\u0446\u0456.",
          rows: draftBlockers
        }
      ),
      /* @__PURE__ */ jsx(
        GateGroup,
        {
          id: "publish",
          title: draftReady ? "\u0411\u0440\u0430\u043A\u0443\u0454 \u043B\u0438\u0448\u0435 \u0434\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457" : "\u0422\u0430\u043A\u043E\u0436 \u0431\u0440\u0430\u043A\u0443\u0454 \u0434\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457",
          note: draftReady ? "\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u0432\u0436\u0435 \u043C\u043E\u0436\u043D\u0430 \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u2014 \u0446\u0456 \u043F\u0443\u043D\u043A\u0442\u0438 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0456, \u0449\u043E\u0431 \u0431\u0430\u043D\u0435\u0440 \u0432\u0438\u0439\u0448\u043E\u0432 \u043D\u0430 \u0441\u0430\u0439\u0442." : "\u041A\u043E\u0436\u0435\u043D \u043F\u0443\u043D\u043A\u0442 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0439 \u0441\u043B\u043E\u0432\u0430\u043C\u0438 \u0432\u0430\u043B\u0456\u0434\u0430\u0442\u043E\u0440\u0430 \u2014 \u0432\u0438\u043F\u0440\u0430\u0432\u0442\u0435 \u0439\u043E\u0433\u043E \u0443 \u0441\u0432\u043E\u0454\u043C\u0443 \u043F\u043E\u043B\u0456 \u0444\u043E\u0440\u043C\u0438.",
          rows: publishOnly
        }
      )
    ] }) : null
  ] });
}

// ../tmp/publish-gate-5laq8A/entry.jsx
var strip = (props) => renderToStaticMarkup(React.createElement(BannerPublishGate, props));
export {
  strip
};
