// ../tmp/public-delivery-jQFUJ8/entry.jsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

// src/hooks/useActiveBanners.js
import { useEffect, useMemo, useState } from "react";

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
var apiRequest = request;

// src/services/bannersApi.js
var BANNERS_COLLECTION = "banners";
var BANNER_SLOTS = [
  { value: "left", label: "\u0417\u043B\u0456\u0432\u0430 \u2014 \u0432\u0443\u0437\u044C\u043A\u0438\u0439 \u0431\u0430\u043D\u0435\u0440 \u0443 \u043F\u043E\u043B\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438" },
  { value: "right", label: "\u0421\u043F\u0440\u0430\u0432\u0430 \u2014 \u0432\u0443\u0437\u044C\u043A\u0438\u0439 \u0431\u0430\u043D\u0435\u0440 \u0443 \u043F\u043E\u043B\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438" },
  { value: "bottom", label: "\u0412\u043D\u0438\u0437\u0443 \u2014 \u0448\u0438\u0440\u043E\u043A\u0438\u0439 \u0431\u0430\u043D\u0435\u0440 \u043D\u0430\u0434 \u043F\u0456\u0434\u0432\u0430\u043B\u043E\u043C" }
];
var SLOT_VALUES = BANNER_SLOTS.map((s) => s.value);
function firstImage(value) {
  if (Array.isArray(value)) {
    const found = value.find(Boolean);
    if (!found) return "";
    return typeof found === "string" ? found : found.url || "";
  }
  if (value && typeof value === "object") return value.url || "";
  return typeof value === "string" ? value : "";
}
function normalizeLink(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\s*(javascript|data|vbscript|blob|file)\s*:/i.test(raw)) return "";
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith("/") || raw.startsWith("mailto:") || raw.startsWith("tel:")) {
    return raw;
  }
  return `https://${raw}`;
}
function isExternalLink(url) {
  return /^(https?:)?\/\//i.test(String(url || ""));
}
function normalizeBanner(raw) {
  const record = raw || {};
  const slot = SLOT_VALUES.includes(record.slot) ? record.slot : "bottom";
  return {
    ...record,
    id: record.id != null ? String(record.id) : "",
    slot,
    title: String(record.title || "").trim(),
    imageUrl: firstImage(record.imageUrl),
    linkUrl: normalizeLink(record.linkUrl),
    enabled: record.enabled !== false,
    order: Number(record.order) || 0
  };
}
var byOrder = (a, b) => a.order - b.order || String(a.id).localeCompare(String(b.id));
async function listBanners() {
  const items = await list(BANNERS_COLLECTION);
  return (Array.isArray(items) ? items : []).map(normalizeBanner).sort(byOrder);
}
async function listActiveBanners() {
  const items = await listBanners();
  return items.filter((banner) => banner.enabled);
}
function groupBySlot(banners) {
  const groups = { left: [], right: [], bottom: [] };
  for (const banner of banners || []) {
    if (groups[banner.slot]) groups[banner.slot].push(banner);
  }
  return groups;
}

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
function fitModeLabel(id) {
  return (FIT_MODES.find((mode) => mode.id === text(id)) || FIT_MODES[0]).label;
}
var DEVICE_KEYS = ["desktop", "tablet", "mobile"];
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
function containBox(container = {}, source = {}) {
  const frameWidth = Math.round(Number(container?.width) || 0);
  const frameHeight = Math.round(Number(container?.height) || 0);
  if (!frameWidth || !frameHeight) return null;
  const sourceWidth = Math.round(Number(source?.width) || 0);
  const sourceHeight = Math.round(Number(source?.height) || 0);
  if (!sourceWidth || !sourceHeight) {
    return {
      width: frameWidth,
      height: frameHeight,
      bandWidth: 0,
      bandHeight: 0,
      share: 1,
      known: false
    };
  }
  const scale = Math.min(frameWidth / sourceWidth, frameHeight / sourceHeight);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  return {
    width,
    height,
    bandWidth: Math.max(0, Math.round((frameWidth - width) / 2)),
    bandHeight: Math.max(0, Math.round((frameHeight - height) / 2)),
    // How much of the strip's width the advert fills — «100%» when the
    // proportions agree, less when the file is taller than the place.
    share: Math.min(1, width / frameWidth),
    known: true
  };
}
function displaySizes(size) {
  return {
    desktop: displayBox(size, "desktop"),
    tablet: displayBox(size, "tablet"),
    mobile: displayBox(size, "mobile")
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
function defaultAdStatus(type) {
  const entry = TYPE_BY_ID[String(type || "")];
  if (!entry) return false;
  return entry.ad !== false;
}
var AD_AVAILABILITY = [
  { id: "open", label: "\u0414\u043E\u0441\u0442\u0443\u043F\u043D\u0430 \u0434\u043B\u044F \u0440\u0435\u043A\u043B\u0430\u043C\u0438", short: "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u0430", tone: "open" },
  { id: "hidden", label: "\u041F\u0440\u0438\u0445\u043E\u0432\u0430\u043D\u0430 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456", short: "\u041F\u0440\u0438\u0445\u043E\u0432\u0430\u043D\u0430", tone: "warn" },
  { id: "removed", label: "\u0412\u0438\u0434\u0430\u043B\u0435\u043D\u0430 \u0437 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443", short: "\u0412\u0438\u0434\u0430\u043B\u0435\u043D\u0430", tone: "closed" },
  { id: "closed", label: "\u0420\u0435\u043A\u043B\u0430\u043C\u0438 \u043D\u0435\u043C\u0430\u0454", short: "\u0417\u0430\u043A\u0440\u0438\u0442\u0430", tone: "closed" }
];
var AVAILABILITY_BY_ID = Object.fromEntries(AD_AVAILABILITY.map((item) => [item.id, item]));

// src/lib/bannerImageRules.js
var text2 = (value) => value == null ? "" : String(value).trim();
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
  const mime = text2(value).toLowerCase();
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
  const stored = text3(row.status).toLowerCase();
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
function isBannerLive(row, now = Date.now()) {
  if (bannerIsArchived(row)) return false;
  if (!text3(row?.imageUrl)) return false;
  return bannerStatus(row, now) === BANNER_STATUS.ACTIVE;
}
var FAMILY_PAGE_PREFIX = "type:";
var isFamilyPageId = (pageId) => text3(pageId).startsWith(FAMILY_PAGE_PREFIX);
function familyPageType(pageId) {
  return isFamilyPageId(pageId) ? text3(pageId).slice(FAMILY_PAGE_PREFIX.length) : "";
}
var PAGE_TYPE_IDS = new Set(PAGE_TYPES.map((type) => type.id));
function bannerMatchesPage(row = {}, target = {}) {
  const pageId = text3(row.pageId);
  const pageType = text3(row.pageType);
  const pagePath = text3(row.pagePath);
  const wantedId = text3(target.pageId);
  const wantedType = text3(target.pageType);
  const wantedPath = text3(target.path);
  if (!pageId && !pageType && !pagePath) return true;
  if (pageId && wantedId && pageId === wantedId) return true;
  if (pagePath && wantedPath && pagePath === wantedPath) return true;
  const family = familyPageType(pageId) || (pageId ? "" : pageType);
  if (family && (!wantedType || family === wantedType)) return true;
  return false;
}
function slotServesPage(slot, target = {}) {
  if (!slot) return false;
  const kinds = Array.isArray(slot.pageTypes) ? slot.pageTypes : [slot.pageType].filter(Boolean);
  if (kinds.includes("global")) return true;
  const wantedType = text3(target.pageType);
  if (!wantedType) return false;
  if (kinds.includes(wantedType)) return true;
  return false;
}
function publicBanner(row = {}) {
  const banner = row || {};
  return {
    id: text3(banner.id),
    slotKey: text3(banner.slotKey || banner.slot),
    pageId: text3(banner.pageId),
    pageType: text3(banner.pageType),
    title: text3(banner.title),
    imageUrl: text3(banner.imageUrl),
    imageWidth: Number(banner.imageWidth) || 0,
    imageHeight: Number(banner.imageHeight) || 0,
    avgColor: text3(banner.avgColor),
    href: bannerHref(banner.href ?? banner.linkUrl)
  };
}
function bannerHref(value) {
  const raw = text3(value);
  if (!raw) return "";
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith("/") || /^(mailto|tel):/i.test(raw)) return raw;
  return `https://${raw}`;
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
var ARCHIVED_STATUS = "archived";
function bannerIsArchived(raw = {}) {
  return Boolean(text3(raw?.archivedAt));
}
var BANNER_ARCHIVE_META = {
  id: ARCHIVED_STATUS,
  label: "\u0412 \u0430\u0440\u0445\u0456\u0432\u0456",
  tone: "neutral",
  hint: "\u041F\u0440\u0438\u0431\u0440\u0430\u043D\u043E \u0437\u0456 \u0441\u043F\u0438\u0441\u043A\u0443 \u0439 \u0437 \u0441\u0430\u0439\u0442\u0443. \u0414\u0430\u043D\u0456, \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F, \u043E\u043F\u043B\u0430\u0442\u0438 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456."
};
function text3(value) {
  return value == null ? "" : String(value).trim();
}

// src/lib/adBanners.js
var AD_BANNERS_COLLECTION = "adBanners";
function safeHref(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\s*(javascript|data|vbscript|blob|file)\s*:/i.test(raw)) return "";
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith("/") || raw.startsWith("mailto:") || raw.startsWith("tel:")) {
    return raw;
  }
  return `https://${raw}`;
}
var isExternalHref = (url) => /^(https?:)?\/\//i.test(String(url || ""));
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
var text4 = (value) => value == null ? "" : String(value).trim();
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
  const word = text4(value).toLowerCase();
  if (!word) return "";
  if (PAID_STORED.has(word)) return BANNER_PAYMENT_STATE.PAID;
  if (REVIEW_STORED.has(word)) return BANNER_PAYMENT_STATE.REVIEW;
  if (REJECTED_STORED.has(word)) return BANNER_PAYMENT_STATE.REJECTED;
  if (UNPAID_STORED.has(word)) return BANNER_PAYMENT_STATE.UNPAID;
  return "";
}
function orderOfBanner(row = {}, { orders = [], adOrders = [] } = {}) {
  const ref = text4(row.orderId || row.bannerOrderId || row.paymentId);
  const bannerId = text4(row.id);
  const pools = [
    { list: Array.isArray(orders) ? orders : [], kind: "banner" },
    { list: Array.isArray(adOrders) ? adOrders : [], kind: "ad" }
  ];
  for (const pool of pools) {
    const found = pool.list.find((order) => {
      if (!order || typeof order !== "object") return false;
      if (ref) {
        const keys = [order.id, order.orderNumber, order.number];
        if (keys.some((key) => text4(key) && text4(key) === ref)) return true;
      }
      return Boolean(bannerId) && text4(order.bannerId) === bannerId;
    });
    if (found) return { order: found, kind: pool.kind };
  }
  return null;
}
function bannerPaymentVerdict(row = {}, { orders = [], adOrders = [] } = {}) {
  const banner = row && typeof row === "object" ? row : {};
  const linked = orderOfBanner(banner, { orders, adOrders });
  const orderRef = text4(banner.orderId || banner.bannerOrderId || banner.paymentId);
  let state = "";
  let order = null;
  if (linked) {
    order = linked.order;
    state = linked.kind === "banner" ? bannerOrderPaymentState(linked.order) : paymentStateOfWord(linked.order?.paymentStatus) || (text4(linked.order?.paidAt) ? BANNER_PAYMENT_STATE.PAID : BANNER_PAYMENT_STATE.UNPAID);
    if (linked.kind === "banner" && text4(linked.order?.status) === "cancelled") {
      state = BANNER_PAYMENT_STATE.REJECTED;
    }
  } else {
    const stored = paymentStateOfWord(banner.paymentStatus);
    if (stored) state = stored;
    else if (banner.paid === true || text4(banner.paidAt)) state = BANNER_PAYMENT_STATE.PAID;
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
    orderId: text4(order?.id) || orderRef,
    order: order || null
  };
}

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

// src/data/homeCategories.js
var CATALOG_PATH = "/catalog";
function catalogHref(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value == null || value === "" || value === "all") return;
    search.set(key, String(value));
  });
  const queryString = search.toString();
  return queryString ? `${CATALOG_PATH}?${queryString}` : CATALOG_PATH;
}
var HOME_CATEGORIES = [
  {
    slug: "boxes",
    name: "\u0411\u043E\u043A\u0441\u0438",
    hint: "\u0417\u0431\u0456\u0440\u043D\u0456 \u043D\u0430\u0431\u043E\u0440\u0438",
    icon: "boxes",
    sections: ["boxes"],
    params: { category: "boxes" },
    match: [],
    subcategories: [
      { slug: "boxes-electronics", label: "\u041C\u0456\u043A\u0441 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0438", q: "\u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A" },
      { slug: "boxes-gadgets", label: "\u0410\u0443\u0434\u0456\u043E \u0442\u0430 \u0433\u0430\u0434\u0436\u0435\u0442\u0438", q: "\u0433\u0430\u0434\u0436\u0435\u0442" },
      { slug: "boxes-appliances", label: "\u041F\u043E\u0431\u0443\u0442\u043E\u0432\u0430 \u0442\u0435\u0445\u043D\u0456\u043A\u0430", q: "\u043F\u043E\u0431\u0443\u0442\u043E\u0432" },
      { slug: "boxes-accessories", label: "\u0410\u043A\u0441\u0435\u0441\u0443\u0430\u0440\u0438", q: "\u0430\u043A\u0441\u0435\u0441\u0443\u0430\u0440" },
      { slug: "boxes-home", label: "\u0414\u043B\u044F \u0434\u043E\u043C\u0443", q: "\u0434\u0456\u043C" }
    ]
  },
  {
    slug: "pallets",
    name: "\u041F\u0430\u043B\u0435\u0442\u0438",
    hint: "\u041E\u043F\u0442 \u0434\u043B\u044F \u0431\u0456\u0437\u043D\u0435\u0441\u0443",
    icon: "pallets",
    sections: ["pallets"],
    params: { category: "pallets" },
    match: [],
    subcategories: [
      { slug: "pallets-electronics", label: "\u041C\u0456\u043A\u0441 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0438", q: "\u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A" },
      { slug: "pallets-appliances", label: "\u041F\u043E\u0431\u0443\u0442\u043E\u0432\u0430 \u0442\u0435\u0445\u043D\u0456\u043A\u0430", q: "\u043F\u043E\u0431\u0443\u0442\u043E\u0432" },
      { slug: "pallets-tools", label: "\u0406\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u0438", q: "\u0456\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442" },
      { slug: "pallets-resale", label: "\u0414\u043B\u044F \u043F\u0435\u0440\u0435\u043F\u0440\u043E\u0434\u0430\u0436\u0443", q: "\u043F\u0435\u0440\u0435\u043F\u0440\u043E\u0434\u0430\u0436" }
    ]
  },
  {
    slug: "cars",
    name: "\u0410\u0432\u0442\u043E\u043C\u043E\u0431\u0456\u043B\u0456",
    hint: "\u0410\u0432\u0442\u043E \u0439 \u0437\u0430\u043F\u0447\u0430\u0441\u0442\u0438\u043D\u0438",
    icon: "car",
    sections: ["cars"],
    params: { category: "cars" },
    match: [],
    subcategories: [
      { slug: "cars-suv", label: "\u041F\u043E\u0437\u0430\u0448\u043B\u044F\u0445\u043E\u0432\u0438\u043A\u0438", q: "\u043F\u043E\u0437\u0430\u0448\u043B\u044F\u0445\u043E\u0432\u0438\u043A" },
      { slug: "cars-sedan", label: "\u0421\u0435\u0434\u0430\u043D\u0438", q: "\u0441\u0435\u0434\u0430\u043D" },
      { slug: "cars-moto", label: "\u041C\u043E\u0442\u043E", q: "\u043C\u043E\u0442\u043E" },
      { slug: "cars-parts", label: "\u0417\u0430\u043F\u0447\u0430\u0441\u0442\u0438\u043D\u0438", q: "\u0437\u0430\u043F\u0447\u0430\u0441\u0442\u0438\u043D" },
      { slug: "cars-wheels", label: "\u0414\u0438\u0441\u043A\u0438", q: "\u0434\u0438\u0441\u043A\u0438" }
    ]
  },
  {
    slug: "realestate",
    name: "\u041D\u0435\u0440\u0443\u0445\u043E\u043C\u0456\u0441\u0442\u044C",
    hint: "\u041F\u0440\u043E\u0434\u0430\u0436 \u0442\u0430 \u043E\u0440\u0435\u043D\u0434\u0430",
    icon: "home",
    sections: ["realestate"],
    params: { category: "realestate" },
    match: [],
    subcategories: [
      { slug: "realestate-flats", label: "\u041A\u0432\u0430\u0440\u0442\u0438\u0440\u0438", q: "\u043A\u0432\u0430\u0440\u0442\u0438\u0440" },
      { slug: "realestate-houses", label: "\u0411\u0443\u0434\u0438\u043D\u043A\u0438", q: "\u0431\u0443\u0434\u0438\u043D" },
      { slug: "realestate-land", label: "\u0414\u0456\u043B\u044F\u043D\u043A\u0438", q: "\u0434\u0456\u043B\u044F\u043D\u043A" },
      { slug: "realestate-commercial", label: "\u041A\u043E\u043C\u0435\u0440\u0446\u0456\u0439\u043D\u0430", q: "\u043A\u043E\u043C\u0435\u0440\u0446\u0456\u0439\u043D" },
      { slug: "realestate-rent", label: "\u041E\u0440\u0435\u043D\u0434\u0430", deal: "\u041E\u0440\u0435\u043D\u0434\u0430" },
      { slug: "realestate-sale", label: "\u041F\u0440\u043E\u0434\u0430\u0436", deal: "\u041F\u0440\u043E\u0434\u0430\u0436" }
    ]
  },
  {
    slug: "jobs",
    name: "\u0420\u043E\u0431\u043E\u0442\u0430",
    hint: "\u0412\u0430\u043A\u0430\u043D\u0441\u0456\u0457",
    icon: "briefcase",
    path: "/jobs",
    params: {},
    sections: ["jobs"],
    match: [],
    subcategories: [],
    note: "\u0412\u0430\u043A\u0430\u043D\u0441\u0456\u0457 \u043C\u0430\u044E\u0442\u044C \u0432\u043B\u0430\u0441\u043D\u0443 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u0437 \u043F\u043E\u0448\u0443\u043A\u043E\u043C \u0437\u0430 \u043C\u0456\u0441\u0442\u043E\u043C, \u0442\u0438\u043F\u043E\u043C \u0437\u0430\u0439\u043D\u044F\u0442\u043E\u0441\u0442\u0456 \u0442\u0430 \u0437\u0430\u0440\u043F\u043B\u0430\u0442\u043E\u044E."
  },
  {
    slug: "electronics",
    name: "\u0415\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u0456\u043A\u0430",
    hint: "\u0422\u0435\u0445\u043D\u0456\u043A\u0430 \u0442\u0430 \u0433\u0430\u0434\u0436\u0435\u0442\u0438",
    icon: "chip",
    sections: ["electronics"],
    params: { category: "electronics" },
    match: [],
    subcategories: [
      { slug: "electronics-phones", label: "\u0421\u043C\u0430\u0440\u0442\u0444\u043E\u043D\u0438", q: "\u0441\u043C\u0430\u0440\u0442\u0444\u043E\u043D" },
      { slug: "electronics-laptops", label: "\u041D\u043E\u0443\u0442\u0431\u0443\u043A\u0438", q: "\u043D\u043E\u0443\u0442\u0431\u0443\u043A" },
      { slug: "electronics-tv", label: "\u0422\u0435\u043B\u0435\u0432\u0456\u0437\u043E\u0440\u0438", q: "\u0442\u0435\u043B\u0435\u0432\u0456\u0437\u043E\u0440" },
      { slug: "electronics-audio", label: "\u041D\u0430\u0432\u0443\u0448\u043D\u0438\u043A\u0438", q: "\u043D\u0430\u0432\u0443\u0448\u043D\u0438\u043A" },
      { slug: "electronics-appliances", label: "\u041F\u043E\u0431\u0443\u0442\u043E\u0432\u0430 \u0442\u0435\u0445\u043D\u0456\u043A\u0430", q: "\u043F\u043E\u0431\u0443\u0442\u043E\u0432" }
    ]
  },
  {
    slug: "phones",
    name: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D\u0438",
    hint: "\u0421\u043C\u0430\u0440\u0442\u0444\u043E\u043D\u0438 \u0439 \u043F\u043B\u0430\u043D\u0448\u0435\u0442\u0438",
    icon: "phone",
    sections: ["electronics"],
    params: { category: "electronics" },
    match: ["\u0441\u043C\u0430\u0440\u0442\u0444\u043E\u043D", "\u0442\u0435\u043B\u0435\u0444\u043E\u043D", "iphone", "samsung", "xiaomi", "redmi", "pixel", "galaxy", "\u043F\u043B\u0430\u043D\u0448\u0435\u0442"],
    subcategories: [
      { slug: "phones-apple", label: "Apple iPhone", q: "iphone" },
      { slug: "phones-samsung", label: "Samsung", q: "samsung" },
      { slug: "phones-xiaomi", label: "Xiaomi / Redmi", q: "xiaomi" },
      { slug: "phones-rugged", label: "Google Pixel", q: "pixel" },
      { slug: "phones-tablets", label: "\u041F\u043B\u0430\u043D\u0448\u0435\u0442\u0438", q: "\u043F\u043B\u0430\u043D\u0448\u0435\u0442" },
      { slug: "phones-accessories", label: "\u0410\u043A\u0441\u0435\u0441\u0443\u0430\u0440\u0438", q: "\u0430\u043A\u0441\u0435\u0441\u0443\u0430\u0440" }
    ]
  },
  {
    slug: "computers",
    name: "\u041A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0438",
    hint: "\u041D\u043E\u0443\u0442\u0431\u0443\u043A\u0438 \u0442\u0430 \u041F\u041A",
    icon: "laptop",
    sections: ["electronics"],
    params: { category: "electronics" },
    match: ["\u043D\u043E\u0443\u0442\u0431\u0443\u043A", "\u043A\u043E\u043C\u043F", "\u043C\u043E\u043D\u0456\u0442\u043E\u0440", "\u043F\u0435\u0440\u0438\u0444\u0435\u0440", "\u043F\u0440\u043E\u0446\u0435\u0441\u043E\u0440", "\u0432\u0456\u0434\u0435\u043E\u043A\u0430\u0440\u0442", "ssd", "\u043A\u043B\u0430\u0456\u0432"],
    subcategories: [
      { slug: "computers-laptops", label: "\u041D\u043E\u0443\u0442\u0431\u0443\u043A\u0438", q: "\u043D\u043E\u0443\u0442\u0431\u0443\u043A" },
      { slug: "computers-desktops", label: "\u0421\u0442\u0430\u0446\u0456\u043E\u043D\u0430\u0440\u043D\u0456 \u041F\u041A", q: "\u043F\u043A" },
      { slug: "computers-monitors", label: "\u041C\u043E\u043D\u0456\u0442\u043E\u0440\u0438", q: "\u043C\u043E\u043D\u0456\u0442\u043E\u0440" },
      { slug: "computers-parts", label: "\u041A\u043E\u043C\u043F\u043B\u0435\u043A\u0442\u0443\u044E\u0447\u0456", q: "\u043A\u043E\u043C\u043F\u043B\u0435\u043A\u0442\u0443\u044E\u0447" },
      { slug: "computers-peripherals", label: "\u041F\u0435\u0440\u0438\u0444\u0435\u0440\u0456\u044F", q: "\u043F\u0435\u0440\u0438\u0444\u0435\u0440" }
    ]
  },
  {
    slug: "kids",
    name: "\u0414\u0438\u0442\u044F\u0447\u0438\u0439 \u0441\u0432\u0456\u0442",
    hint: "\u0406\u0433\u0440\u0430\u0448\u043A\u0438 \u0442\u0430 \u043A\u043E\u043B\u044F\u0441\u043A\u0438",
    icon: "toy",
    sections: ["kids"],
    params: { category: "kids" },
    match: [],
    subcategories: [
      { slug: "kids-toys", label: "\u0406\u0433\u0440\u0430\u0448\u043A\u0438", q: "\u0456\u0433\u0440\u0430\u0448\u043A" },
      { slug: "kids-strollers", label: "\u041A\u043E\u043B\u044F\u0441\u043A\u0438", q: "\u043A\u043E\u043B\u044F\u0441\u043A" },
      { slug: "kids-seats", label: "\u0410\u0432\u0442\u043E\u043A\u0440\u0456\u0441\u043B\u0430", q: "\u0430\u0432\u0442\u043E\u043A\u0440\u0456\u0441\u043B" },
      { slug: "kids-clothes", label: "\u0414\u0438\u0442\u044F\u0447\u0438\u0439 \u043E\u0434\u044F\u0433", q: "\u043E\u0434\u044F\u0433" },
      { slug: "kids-bikes", label: "\u0412\u0435\u043B\u043E\u0441\u0438\u043F\u0435\u0434\u0438", q: "\u0432\u0435\u043B\u043E\u0441\u0438\u043F\u0435\u0434" }
    ]
  },
  {
    slug: "apparel",
    name: "\u041E\u0434\u044F\u0433 \u0456 \u0432\u0437\u0443\u0442\u0442\u044F",
    hint: "\u0416\u0456\u043D\u043E\u0447\u0435, \u0447\u043E\u043B\u043E\u0432\u0456\u0447\u0435",
    icon: "hanger",
    sections: ["clothing", "shoes"],
    params: { category: "clothing" },
    match: [],
    subcategories: [
      { slug: "apparel-women", label: "\u0416\u0456\u043D\u043E\u0447\u0438\u0439 \u043E\u0434\u044F\u0433", q: "\u0436\u0456\u043D\u043E\u0447" },
      { slug: "apparel-men", label: "\u0427\u043E\u043B\u043E\u0432\u0456\u0447\u0438\u0439 \u043E\u0434\u044F\u0433", q: "\u0447\u043E\u043B\u043E\u0432\u0456\u0447" },
      { slug: "apparel-dresses", label: "\u0421\u0443\u043A\u043D\u0456", q: "\u0441\u0443\u043A\u043D" },
      { slug: "apparel-sneakers", label: "\u041A\u0440\u043E\u0441\u0456\u0432\u043A\u0438", params: { category: "shoes", q: "\u043A\u0440\u043E\u0441\u0456\u0432\u043A" } },
      { slug: "apparel-shoes", label: "\u0423\u0441\u0435 \u0432\u0437\u0443\u0442\u0442\u044F", params: { category: "shoes" } }
    ]
  },
  {
    slug: "homeGarden",
    name: "\u0414\u0456\u043C \u0456 \u0441\u0430\u0434",
    hint: "\u041C\u0435\u0431\u043B\u0456 \u0442\u0430 \u0434\u0435\u043A\u043E\u0440",
    icon: "sofa",
    sections: ["furniture"],
    params: { category: "furniture" },
    match: [],
    subcategories: [
      { slug: "homeGarden-sofas", label: "\u0414\u0438\u0432\u0430\u043D\u0438 \u0442\u0430 \u043A\u0440\u0456\u0441\u043B\u0430", q: "\u0434\u0438\u0432\u0430\u043D" },
      { slug: "homeGarden-beds", label: "\u041B\u0456\u0436\u043A\u0430", q: "\u043B\u0456\u0436\u043A" },
      { slug: "homeGarden-wardrobes", label: "\u0428\u0430\u0444\u0438", q: "\u0448\u0430\u0444" },
      { slug: "homeGarden-tables", label: "\u0421\u0442\u043E\u043B\u0438", q: "\u0441\u0442\u0456\u043B" },
      { slug: "homeGarden-decor", label: "\u0414\u0435\u043A\u043E\u0440", q: "\u0434\u0435\u043A\u043E\u0440" },
      { slug: "homeGarden-lighting", label: "\u041E\u0441\u0432\u0456\u0442\u043B\u0435\u043D\u043D\u044F", q: "\u043E\u0441\u0432\u0456\u0442\u043B" }
    ]
  },
  {
    slug: "building",
    name: "\u0411\u0443\u0434\u0456\u0432\u043D\u0438\u0446\u0442\u0432\u043E \u0456 \u0440\u0435\u043C\u043E\u043D\u0442",
    hint: "\u0406\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u0438 \u0439 \u043C\u0430\u0442\u0435\u0440\u0456\u0430\u043B\u0438",
    icon: "tools",
    sections: ["other"],
    params: { category: "other" },
    match: ["\u0456\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442", "\u0431\u0443\u0434\u043C\u0430\u0442\u0435\u0440\u0456\u0430\u043B", "\u0441\u0430\u043D\u0442\u0435\u0445\u043D\u0456\u043A", "\u0440\u0435\u043C\u043E\u043D\u0442", "\u0431\u0443\u0434\u0456\u0432\u043D\u0438\u0446", "\u043F\u043B\u0438\u0442\u043A", "\u0446\u0435\u043C\u0435\u043D\u0442"],
    subcategories: [
      { slug: "building-tools", label: "\u0406\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u0438", q: "\u0456\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442" },
      { slug: "building-materials", label: "\u0411\u0443\u0434\u043C\u0430\u0442\u0435\u0440\u0456\u0430\u043B\u0438", q: "\u0431\u0443\u0434\u043C\u0430\u0442\u0435\u0440\u0456\u0430\u043B" },
      { slug: "building-plumbing", label: "\u0421\u0430\u043D\u0442\u0435\u0445\u043D\u0456\u043A\u0430", q: "\u0441\u0430\u043D\u0442\u0435\u0445\u043D\u0456\u043A" },
      { slug: "building-masters", label: "\u041C\u0430\u0439\u0441\u0442\u0440\u0438 \u0442\u0430 \u0440\u0435\u043C\u043E\u043D\u0442", params: { category: "services", q: "\u0440\u0435\u043C\u043E\u043D\u0442" } }
    ]
  },
  {
    slug: "tires",
    name: "\u0428\u0438\u043D\u0438 \u0442\u0430 \u0434\u0438\u0441\u043A\u0438",
    hint: "\u041A\u043E\u043B\u0435\u0441\u0430 \u0442\u0430 \u0434\u0438\u0441\u043A\u0438",
    icon: "wheel",
    sections: ["cars"],
    params: { category: "cars" },
    match: ["\u0448\u0438\u043D", "\u0434\u0438\u0441\u043A", "\u043A\u043E\u043B\u0435\u0441"],
    subcategories: [
      { slug: "tires-tyres", label: "\u0428\u0438\u043D\u0438", q: "\u0448\u0438\u043D\u0438" },
      { slug: "tires-rims", label: "\u0414\u0438\u0441\u043A\u0438", q: "\u0434\u0438\u0441\u043A\u0438" },
      { slug: "tires-sets", label: "\u041A\u043E\u043B\u0435\u0441\u0430 \u0432 \u0437\u0431\u043E\u0440\u0456", q: "\u043A\u043E\u043B\u0435\u0441" },
      { slug: "tires-moto", label: "\u041C\u043E\u0442\u043E\u0448\u0438\u043D\u0438", q: "\u043C\u043E\u0442\u043E" }
    ]
  },
  {
    slug: "services",
    name: "\u041F\u043E\u0441\u043B\u0443\u0433\u0438",
    hint: "\u0420\u0435\u043C\u043E\u043D\u0442, \u043F\u0435\u0440\u0435\u0432\u0435\u0437\u0435\u043D\u043D\u044F",
    icon: "gear",
    sections: ["services"],
    params: { category: "services" },
    match: [],
    subcategories: [
      { slug: "services-repair", label: "\u0420\u0435\u043C\u043E\u043D\u0442 \u0456 \u0431\u0443\u0434\u0456\u0432\u043D\u0438\u0446\u0442\u0432\u043E", q: "\u0440\u0435\u043C\u043E\u043D\u0442" },
      { slug: "services-moving", label: "\u041F\u0435\u0440\u0435\u0432\u0435\u0437\u0435\u043D\u043D\u044F", q: "\u043F\u0435\u0440\u0435\u0432\u0435\u0437\u0435\u043D" },
      { slug: "services-cleaning", label: "\u041F\u0440\u0438\u0431\u0438\u0440\u0430\u043D\u043D\u044F", q: "\u043F\u0440\u0438\u0431\u0438\u0440\u0430\u043D" },
      { slug: "services-beauty", label: "\u041A\u0440\u0430\u0441\u0430 \u0442\u0430 \u0437\u0434\u043E\u0440\u043E\u0432\u2019\u044F", q: "\u043A\u0440\u0430\u0441\u0430" },
      { slug: "services-tutoring", label: "\u041D\u0430\u0432\u0447\u0430\u043D\u043D\u044F", q: "\u043D\u0430\u0432\u0447\u0430\u043D" },
      { slug: "services-auto", label: "\u0410\u0432\u0442\u043E\u0441\u0435\u0440\u0432\u0456\u0441", q: "\u0430\u0432\u0442\u043E\u0441\u0435\u0440\u0432\u0456\u0441" }
    ]
  },
  {
    slug: "animals",
    name: "\u0422\u0432\u0430\u0440\u0438\u043D\u0438",
    hint: "\u0417\u043E\u043E\u0442\u043E\u0432\u0430\u0440\u0438 \u0442\u0430 \u043A\u043E\u0440\u043C",
    icon: "paw",
    sections: ["other"],
    params: { category: "other" },
    match: ["\u0442\u0432\u0430\u0440\u0438\u043D", "\u0437\u043E\u043E\u0442\u043E\u0432\u0430\u0440", "\u043A\u043E\u0440\u043C", "\u0430\u043A\u0432\u0430\u0440\u0456\u0443\u043C", "\u0441\u043E\u0431\u0430\u043A", "\u043A\u043E\u0442", "\u043F\u0442\u0430\u0445"],
    subcategories: [
      { slug: "animals-goods", label: "\u0417\u043E\u043E\u0442\u043E\u0432\u0430\u0440\u0438", q: "\u0437\u043E\u043E\u0442\u043E\u0432\u0430\u0440" },
      { slug: "animals-food", label: "\u041A\u043E\u0440\u043C", q: "\u043A\u043E\u0440\u043C" },
      { slug: "animals-aquarium", label: "\u0410\u043A\u0432\u0430\u0440\u0456\u0443\u043C\u0438", q: "\u0430\u043A\u0432\u0430\u0440\u0456\u0443\u043C" },
      { slug: "animals-dogs", label: "\u0414\u043B\u044F \u0441\u043E\u0431\u0430\u043A", q: "\u0441\u043E\u0431\u0430\u043A" },
      { slug: "animals-cats", label: "\u0414\u043B\u044F \u043A\u043E\u0442\u0456\u0432", q: "\u043A\u043E\u0442" }
    ]
  },
  {
    slug: "sport",
    name: "\u0421\u043F\u043E\u0440\u0442 \u0456 \u0432\u0456\u0434\u043F\u043E\u0447\u0438\u043D\u043E\u043A",
    hint: "\u0412\u0435\u043B\u043E\u0441\u0438\u043F\u0435\u0434\u0438, \u0442\u0443\u0440\u0438\u0437\u043C",
    icon: "dumbbell",
    sections: ["other"],
    params: { category: "other" },
    match: ["\u0441\u043F\u043E\u0440\u0442", "\u0432\u0435\u043B\u043E\u0441\u0438\u043F\u0435\u0434", "\u0442\u0440\u0435\u043D\u0430\u0436\u0435\u0440", "\u0442\u0443\u0440\u0438\u0437\u043C", "\u0440\u0438\u0431\u043E\u043B\u043E\u0432", "\u043A\u0435\u043C\u043F\u0456\u043D\u0433", "\u0441\u0430\u043C\u043E\u043A\u0430\u0442"],
    subcategories: [
      { slug: "sport-bikes", label: "\u0412\u0435\u043B\u043E\u0441\u0438\u043F\u0435\u0434\u0438", q: "\u0432\u0435\u043B\u043E\u0441\u0438\u043F\u0435\u0434" },
      { slug: "sport-gym", label: "\u0422\u0440\u0435\u043D\u0430\u0436\u0435\u0440\u0438", q: "\u0442\u0440\u0435\u043D\u0430\u0436\u0435\u0440" },
      { slug: "sport-tourism", label: "\u0422\u0443\u0440\u0438\u0437\u043C", q: "\u0442\u0443\u0440\u0438\u0437\u043C" },
      { slug: "sport-fishing", label: "\u0420\u0438\u0431\u043E\u043B\u043E\u0432\u043B\u044F", q: "\u0440\u0438\u0431\u043E\u043B\u043E\u0432" }
    ]
  },
  {
    slug: "accessories",
    name: "\u0410\u043A\u0441\u0435\u0441\u0443\u0430\u0440\u0438",
    hint: "\u0421\u0443\u043C\u043A\u0438, \u0433\u043E\u0434\u0438\u043D\u043D\u0438\u043A\u0438",
    icon: "bag",
    sections: ["clothing"],
    params: { category: "clothing" },
    match: ["\u0430\u043A\u0441\u0435\u0441\u0443\u0430\u0440", "\u0441\u0443\u043C\u043A", "\u0440\u044E\u043A\u0437\u0430\u043A", "\u0433\u043E\u0434\u0438\u043D\u043D\u0438\u043A", "\u043F\u0440\u0438\u043A\u0440\u0430\u0441", "\u043E\u043A\u0443\u043B\u044F\u0440", "\u0440\u0435\u043C\u0435\u043D", "\u0431\u0456\u0436\u0443\u0442\u0435\u0440"],
    subcategories: [
      { slug: "accessories-bags", label: "\u0421\u0443\u043C\u043A\u0438 \u0442\u0430 \u0440\u044E\u043A\u0437\u0430\u043A\u0438", q: "\u0441\u0443\u043C\u043A" },
      { slug: "accessories-watches", label: "\u0413\u043E\u0434\u0438\u043D\u043D\u0438\u043A\u0438", q: "\u0433\u043E\u0434\u0438\u043D\u043D\u0438\u043A" },
      { slug: "accessories-jewelry", label: "\u041F\u0440\u0438\u043A\u0440\u0430\u0441\u0438", q: "\u043F\u0440\u0438\u043A\u0440\u0430\u0441" },
      { slug: "accessories-glasses", label: "\u041E\u043A\u0443\u043B\u044F\u0440\u0438", q: "\u043E\u043A\u0443\u043B\u044F\u0440" },
      { slug: "accessories-belts", label: "\u0420\u0435\u043C\u0435\u043D\u0456", q: "\u0440\u0435\u043C\u0435\u043D" }
    ]
  },
  {
    slug: "other",
    name: "\u0406\u043D\u0448\u0456 \u0442\u043E\u0432\u0430\u0440\u0438",
    hint: "\u0425\u043E\u0431\u0456 \u0442\u0430 \u043E\u0431\u043B\u0430\u0434\u043D\u0430\u043D\u043D\u044F",
    icon: "grid",
    sections: ["other"],
    params: { category: "other" },
    match: [],
    subcategories: [
      { slug: "other-hobby", label: "\u0425\u043E\u0431\u0456", q: "\u0445\u043E\u0431\u0456" },
      { slug: "other-music", label: "\u041C\u0443\u0437\u0438\u0447\u043D\u0456 \u0456\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u0438", q: "\u043C\u0443\u0437\u0438\u0447\u043D" },
      { slug: "other-books", label: "\u041A\u043D\u0438\u0433\u0438", q: "\u043A\u043D\u0438\u0433" },
      { slug: "other-equipment", label: "\u041E\u0431\u043B\u0430\u0434\u043D\u0430\u043D\u043D\u044F", q: "\u043E\u0431\u043B\u0430\u0434\u043D\u0430\u043D" }
    ]
  }
];
function categoryHref(category) {
  if (!category) return CATALOG_PATH;
  if (category.path && category.path !== CATALOG_PATH) {
    return catalogHref(category.params) === CATALOG_PATH ? category.path : `${category.path}${catalogHref(category.params).slice(CATALOG_PATH.length)}`;
  }
  return catalogHref(category.params);
}
function subcategoryHref(category, subcategory) {
  if (!subcategory) return categoryHref(category);
  if (subcategory.params) return catalogHref(subcategory.params);
  const section = category?.params?.category;
  return catalogHref({
    category: section,
    q: subcategory.q,
    deal: subcategory.deal
  });
}

// src/lib/sitePages.js
var words = (value) => String(value || "").replace(/^\//, "").split("?")[0];
function pageKey(path) {
  const raw = String(path || "").trim() || "/";
  const [base, query = ""] = raw.split("?");
  const clean2 = (value) => value.replace(/^\/+/, "").replace(/[:?=&]+/g, "-").replace(/\/+/g, "-").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase();
  return [clean2(base) || "home", clean2(query)].filter(Boolean).join("-");
}
function readableAddress(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    return decodeURI(raw);
  } catch {
    return raw;
  }
}
function pageParams(path) {
  const raw = String(path || "");
  const [base, query = ""] = raw.split("?");
  const routeParams = [...base.matchAll(/:([A-Za-z0-9_]+)/g)].map((match) => match[1]);
  const queryParams = query ? [...new URLSearchParams(query).keys()] : [];
  return [...routeParams, ...queryParams];
}
function guessType(path) {
  const clean2 = words(path);
  if (!clean2) return "home";
  if (clean2 === "/catalog") return "catalog";
  if (clean2.startsWith("/catalog")) return "catalog";
  if (clean2.startsWith("/seller/")) return "shop";
  if (clean2.startsWith("/sellers")) return "seller";
  if (clean2.startsWith("/jobs")) return "jobs";
  if (clean2.startsWith("/account") || clean2.startsWith("/payment") || clean2.startsWith("/cart") || clean2.startsWith("/checkout") || clean2.startsWith("/login") || clean2.startsWith("/register") || clean2.startsWith("/messages") || clean2.startsWith("/favorites")) {
    return "service";
  }
  if (clean2.includes("/:")) return "listing";
  return "content";
}
function guessName(path) {
  const segments = words(path).split("/").filter(Boolean).filter((segment) => !segment.startsWith(":"));
  const last = segments[segments.length - 1] || "";
  if (!last) return "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430";
  const spaced = last.replace(/[-_]+/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
var memo = null;
var siteRoutes = [];
function registerSiteRoutes(routes) {
  siteRoutes = Array.isArray(routes) ? routes : [];
  memo = null;
  if (typeof targetCache?.clear === "function") targetCache.clear();
}
function getSitePages() {
  if (memo) return memo;
  const pages = [];
  const seenAddress = /* @__PURE__ */ new Set();
  const add = (record) => {
    const path = readableAddress(record.path);
    if (!path || seenAddress.has(path)) return;
    seenAddress.add(path);
    const type = record.type || guessType(path);
    const adEnabled = record.adEnabled != null ? Boolean(record.adEnabled) : defaultAdStatus(type);
    pages.push({
      key: record.key || pageKey(path),
      name: String(record.name || "").trim() || guessName(path),
      type,
      path,
      params: Array.isArray(record.params) ? record.params : pageParams(path),
      adEnabled,
      // The same word the inventory uses (src/lib/pageTypes.js): a page is
      // either open for advertising or closed with a reason. Kept next to
      // `adEnabled` so a screen can read either without a second rule.
      availability: adEnabled ? "open" : "closed",
      source: "routes",
      // A closed page says WHY in one sentence: «не для реклами» alone reads
      // like an unfinished setting, not like a decision.
      note: String(record.note || "") || (adEnabled ? "" : "\u0421\u043B\u0443\u0436\u0431\u043E\u0432\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u2014 \u0440\u0435\u043A\u043B\u0430\u043C\u0430 \u0442\u0443\u0442 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F: \u0431\u0430\u043D\u0435\u0440 \u0437\u0430\u0432\u0430\u0436\u0430\u0432 \u0431\u0438 \u043F\u043E\u043A\u0443\u043F\u0446\u044E.")
    });
  };
  const routes = siteRoutes;
  routes.forEach((route) => {
    const declared = route?.page || {};
    const path = String(route?.path || "");
    if (!path) return;
    const type = declared.type || guessType(path);
    add({
      path,
      type,
      name: declared.name || guessName(path),
      params: declared.params,
      adEnabled: declared.adEnabled != null ? declared.adEnabled : defaultAdStatus(type),
      note: declared.note || (route.page ? "" : "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u043F\u0456\u0434\u0445\u043E\u043F\u043B\u0435\u043D\u043E \u0437 \u043C\u0430\u0440\u0448\u0440\u0443\u0442\u0456\u0432 \u0441\u0430\u0439\u0442\u0443 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E \u2014 \u043D\u0430\u0437\u0432\u0443 \u0439 \u0442\u0438\u043F \u0432\u0438\u0432\u0435\u0434\u0435\u043D\u043E \u0437 \u0430\u0434\u0440\u0435\u0441\u0438.")
    });
    if (declared.search) {
      add({
        path: `${path}?q=\u2026`,
        type: "search",
        name: "\u0420\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u0438 \u043F\u043E\u0448\u0443\u043A\u0443",
        params: ["q"],
        adEnabled: true,
        note: "\u041E\u043A\u0440\u0435\u043C\u043E\u0433\u043E \u043F\u043E\u0448\u0443\u043A\u0443 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435\u043C\u0430\u0454: \u0444\u043E\u0440\u043C\u0430 \u0432 \u0448\u0430\u043F\u0446\u0456 \u0432\u0456\u0434\u043A\u0440\u0438\u0432\u0430\u0454 \u043A\u0430\u0442\u0430\u043B\u043E\u0433 \u0456\u0437 \u043F\u0456\u0434\u0456\u0431\u0440\u0430\u043D\u0438\u043C\u0438 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u0430\u043C\u0438 \u0437\u0430 \u0430\u0434\u0440\u0435\u0441\u043E\u044E /catalog?q=\u2026"
      });
    }
  });
  CATALOG_SECTIONS.forEach((section) => {
    add({
      key: `category-${section.collection}`,
      path: catalogHref({ category: section.collection }),
      type: "category",
      name: `\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u2014 ${section.label}`,
      params: ["category"],
      adEnabled: true
    });
  });
  HOME_CATEGORIES.forEach((tile) => {
    ;
    (tile.subcategories || []).forEach((sub) => {
      add({
        key: `subcategory-${tile.slug}-${sub.slug}`,
        path: subcategoryHref(tile, sub),
        type: "subcategory",
        name: `${tile.name} \u2014 ${sub.label}`,
        adEnabled: true
      });
    });
  });
  const sorted = pages.map((page, index) => ({ page, index })).sort(
    (a, b) => (TYPE_RANK[a.page.type] ?? 99) - (TYPE_RANK[b.page.type] ?? 99) || a.index - b.index
  ).map((entry) => entry.page);
  memo = sorted;
  return memo;
}
var escapeSegment = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var tidyPath = (value) => {
  const path = String(value || "").replace(/\/+$/, "");
  return path || "/";
};
function pathPattern(pagePath) {
  const segments = tidyPath(pagePath).split("/").filter(Boolean);
  if (!segments.length) return /^\/$/;
  const body = segments.map((segment) => segment.startsWith(":") ? "[^/]+" : escapeSegment(segment)).join("/");
  return new RegExp(`^/${body}$`);
}
var targetCache = /* @__PURE__ */ new Map();
function pageTargetOf(location = "/") {
  const raw = String(location || "/").trim() || "/";
  if (targetCache.has(raw)) return targetCache.get(raw);
  const [rawPath, rawQuery = ""] = raw.split("?");
  const pathname = tidyPath(rawPath);
  const current = new URLSearchParams(rawQuery);
  let best = null;
  let bestScore = -1;
  getSitePages().forEach((page) => {
    if (!pathPattern(String(page.path || "").split("?")[0]).test(pathname)) return;
    const [, pageQuery = ""] = String(page.path || "").split("?");
    const declared = [...new URLSearchParams(pageQuery)];
    const matches = declared.every(([key, value]) => {
      if (!current.has(key)) return false;
      const wanted = String(value || "");
      if (!wanted || wanted.startsWith(":") || wanted === "\u2026" || wanted === "*") return true;
      return current.get(key) === wanted;
    });
    if (!matches) return;
    if (declared.length > bestScore) {
      bestScore = declared.length;
      best = page;
    }
  });
  const answer = best ? { pageId: best.key, pageType: best.type, path: raw } : null;
  if (targetCache.size > 64) targetCache.clear();
  targetCache.set(raw, answer);
  return answer;
}

// src/hooks/useActiveBanners.js
var EMPTY = { left: [], right: [], bottom: [] };
var TICK_MS = 60 * 1e3;
var pending = null;
function load() {
  if (!pending) {
    pending = listActiveBanners().catch((error) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}
function addressNow() {
  if (typeof window === "undefined" || !window?.location) return "";
  const { pathname = "/", search = "" } = window.location;
  return `${pathname}${search}`;
}
function useActiveBanners() {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const address = addressNow();
  const target = useMemo(() => address ? pageTargetOf(address) : null, [address]);
  useEffect(() => {
    let alive = true;
    load().then((rows) => {
      if (!alive) return;
      setBanners(Array.isArray(rows) ? rows : []);
      setLoading(false);
    }).catch(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!banners.length) return void 0;
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, [banners.length]);
  const groups = useMemo(() => {
    const live = banners.filter((banner) => isBannerLive(banner, now)).filter((banner) => !bannerPaymentVerdict(banner).blocked).filter((banner) => !target || bannerMatchesPage(banner, target));
    return { ...EMPTY, ...groupBySlot(live) };
  }, [banners, now, target]);
  return { groups, loading };
}

// src/hooks/useAdSlotBanners.js
import { useCallback, useEffect as useEffect2, useMemo as useMemo2, useState as useState2 } from "react";

// src/services/publicBannersApi.js
var PUBLIC_BANNERS_PATH = "/public/banners";
var text5 = (value) => value == null ? "" : String(value).trim();
var isRecord = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
var UNSAFE_SCHEME = /^\s*(javascript|data|vbscript|blob|file)\s*:/i;
function safeBannerHref(value) {
  const raw = text5(value);
  if (!raw) return "";
  if (UNSAFE_SCHEME.test(raw)) return "";
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith("/") || /^(mailto|tel):/i.test(raw)) return raw;
  return `https://${raw}`;
}
function publicBannersQuery(target = {}) {
  const params = new URLSearchParams();
  if (text5(target.path)) params.set("path", text5(target.path));
  if (text5(target.pageId)) params.set("pageId", text5(target.pageId));
  if (text5(target.pageType)) params.set("pageType", text5(target.pageType));
  const query = params.toString();
  return query ? `${PUBLIC_BANNERS_PATH}?${query}` : PUBLIC_BANNERS_PATH;
}
function isPublicResolution(body) {
  if (!isRecord(body)) return false;
  if (!Array.isArray(body.slots)) return false;
  if (!isRecord(body.banners)) return false;
  return true;
}
function slotOfEntry(entry = {}) {
  const key = text5(entry.slotKey);
  const size = isRecord(entry.size) ? entry.size : {};
  const width = Number(size.width) || 0;
  const height = Number(size.height) || 0;
  return {
    key,
    id: text5(entry.slotId) || key,
    name: text5(entry.name),
    position: text5(entry.position),
    positionLabel: text5(entry.positionLabel),
    pageTypes: Array.isArray(entry.pageTypes) ? entry.pageTypes.filter(Boolean).map(text5) : [],
    width,
    height,
    size: { width, height },
    // The three display boxes the place sells (src/lib/bannerSize.js) — passed
    // through as they arrived, because they are the owner's numbers.
    sizes: entry.sizes || null,
    sizeSet: entry.sizeSet !== false,
    deviceDesktop: entry.deviceDesktop !== false,
    deviceMobile: entry.deviceMobile !== false,
    // The server has already applied the owner's switch: a place it closed
    // arrives with `emptyReason: 'slot-closed'` and never with a banner, so the
    // drawing component gets the same word it uses for a closed place.
    status: text5(entry.emptyReason) === "slot-closed" ? "disabled" : "active",
    orphan: false,
    // Why this place is empty — kept for the checks and for the panel's own
    // preview; the visitor never sees it.
    emptyReason: text5(entry.emptyReason)
  };
}
function normalizePublicResolution(body) {
  if (!isPublicResolution(body)) return null;
  const seen = /* @__PURE__ */ new Set();
  const slots = [];
  body.slots.forEach((entry) => {
    if (!isRecord(entry)) return;
    const slot = slotOfEntry(entry);
    if (!slot.key || seen.has(slot.key)) return;
    seen.add(slot.key);
    slots.push(slot);
  });
  const banners = {};
  Object.entries(body.banners).forEach(([key, banner]) => {
    const wanted = text5(key);
    if (!wanted || !isRecord(banner) || !seen.has(wanted)) return;
    if (text5(banner.slotKey) && text5(banner.slotKey) !== wanted) return;
    const picture = text5(banner.imageUrl);
    if (!picture || UNSAFE_SCHEME.test(picture)) return;
    banners[wanted] = {
      ...banner,
      imageUrl: picture,
      href: safeBannerHref(banner.href ?? banner.linkUrl)
    };
  });
  const page = isRecord(body.page) ? body.page : {};
  return {
    page: {
      pageId: text5(page.pageId),
      pageType: text5(page.pageType),
      path: text5(page.path)
    },
    pageKey: text5(body.pageKey),
    slots,
    banners,
    counts: isRecord(body.counts) ? body.counts : { slots: slots.length, filled: Object.keys(banners).length }
  };
}
async function fetchPublicBanners(target = {}, options = {}) {
  try {
    const body = await apiRequest(publicBannersQuery(target), {
      headers: { Accept: "application/json" },
      // The paid window is part of the answer: yesterday's advert must not be
      // served from a cache on this very page load.
      cache: "no-store",
      signal: options.signal
    });
    return normalizePublicResolution(body);
  } catch {
    return null;
  }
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

// src/lib/adSlotRegistry.js
var text6 = (value) => value == null ? "" : String(value).trim();
function boolOr(value, fallback = false) {
  if (value === true || value === "true" || value === 1 || value === "1") return true;
  if (value === false || value === "false" || value === 0 || value === "0") return false;
  return fallback;
}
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
function slotPositionLabel(id) {
  return POSITION_BY_ID[text6(id)]?.label || text6(id) || "\u041D\u0435 \u0432\u043A\u0430\u0437\u0430\u043D\u043E";
}
function deviceSupportLabel(slot) {
  const desktop = slot?.deviceDesktop !== false;
  const mobile = slot?.deviceMobile !== false;
  if (desktop && mobile) return "Desktop \u0456 Mobile";
  if (desktop) return "\u041B\u0438\u0448\u0435 Desktop";
  if (mobile) return "\u041B\u0438\u0448\u0435 Mobile";
  return "\u041D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F";
}
var SLOT_STATUS = [
  { id: "active", label: "\u0410\u043A\u0442\u0438\u0432\u043D\u0435", hint: "\u0411\u0430\u043D\u0435\u0440 \u0446\u044C\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456." },
  {
    id: "disabled",
    label: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u0435",
    hint: "\u041C\u0456\u0441\u0446\u0435 \u043B\u0438\u0448\u0430\u0454\u0442\u044C\u0441\u044F \u0432 \u043F\u0430\u043D\u0435\u043B\u0456 \u0437 \u0443\u0441\u0456\u0454\u044E \u0456\u0441\u0442\u043E\u0440\u0456\u0454\u044E, \u0430\u043B\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u043D\u0435\u043C\u0430\u0454."
  }
];
var STATUS_BY_ID = Object.fromEntries(SLOT_STATUS.map((item) => [item.id, item]));
function slotStatusLabel(status) {
  return (STATUS_BY_ID[text6(status)] || STATUS_BY_ID.disabled).label;
}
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
function slotPageTypeLabel(id) {
  return PAGE_TYPE_BY_ID[text6(id)]?.label || TYPE_BY_ID[text6(id)]?.label || text6(id) || "\u2014";
}
function routePatternOf(pageType) {
  const type = text6(pageType);
  if (type === "global") return "\u0443\u0441\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0441\u0430\u0439\u0442\u0443";
  if (type === "listing") {
    const paths = CATALOG_SECTIONS.map((section) => `${section.basePath}/:slug`);
    const head = paths.slice(0, 3).join(" \xB7 ");
    const rest = paths.length - 3;
    return rest > 0 ? `${head} \u0442\u0430 \u0449\u0435 ${rest}` : head;
  }
  return TYPE_BY_ID[type]?.routePattern || "";
}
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
function parseRatio(ratio) {
  const [width, height] = text6(ratio).split("/").map((part) => Number(text6(part)));
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  return { width, height };
}
function desktopSize(maxWidth, ratio) {
  const width = Number(maxWidth) || 0;
  const parsed = parseRatio(ratio);
  if (!width || !parsed) return null;
  return { width, height: Math.max(1, Math.round(width * parsed.height / parsed.width)) };
}
function deviceBox(slot, device = "desktop") {
  const box = slot?.sizes?.[device];
  if (box) return box;
  const width = device === "desktop" ? Number(slot?.maxWidth) : 0;
  return width ? desktopSize(width, slot?.ratio) : null;
}
function mobileSizeLabel(slot) {
  if (slot?.deviceMobile === false) return "\u041D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F";
  const box = deviceBox(slot, "mobile");
  return box ? `\u043D\u0430 \u0432\u0441\u044E \u0448\u0438\u0440\u0438\u043D\u0443 \xB7 ${sizeLabel(box)}` : "\u043D\u0430 \u0432\u0441\u044E \u0448\u0438\u0440\u0438\u043D\u0443";
}
function mobileSizeHint(slot) {
  if (slot?.deviceMobile === false) {
    return slot?.position === "sidebar" ? "\u0440\u0435\u0439\u043A\u0430 \u043B\u0438\u0448\u0435 \u0432\u0456\u0434 1560 px" : "\u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u0434\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456\u0432";
  }
  return "\u0442\u0435 \u0441\u0430\u043C\u0435 \u0444\u043E\u0442\u043E, \u0431\u0435\u0437 \u043E\u0431\u0440\u0456\u0437\u0430\u043D\u043D\u044F";
}
function statusOf(row, fallback = true) {
  if (row && row.visible !== void 0 && row.visible !== null && row.visible !== "") {
    return boolOr(row.visible, fallback) ? "active" : "disabled";
  }
  const stored = text6(row?.status);
  if (stored) return stored === "disabled" ? "disabled" : "active";
  return fallback ? "active" : "disabled";
}
function devicesOf(row, fallback) {
  const list2 = Array.isArray(row?.devices) ? row.devices.map((item) => text6(item)) : null;
  const fromList = (id) => list2 ? list2.includes(id) : null;
  return {
    desktop: fromList("desktop") ?? boolOr(row?.deviceDesktop, fallback.desktop),
    mobile: fromList("mobile") ?? boolOr(row?.deviceMobile, fallback.mobile)
  };
}
function pagesOf(pageTypes, pages) {
  const list2 = Array.isArray(pages) ? pages : [];
  if (pageTypes.includes("global")) {
    return { pageRoutes: ["\u0443\u0441\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0441\u0430\u0439\u0442\u0443"], pageCount: list2.length };
  }
  const wanted = new Set(pageTypes);
  const routes = [];
  let count = 0;
  list2.forEach((page) => {
    if (!wanted.has(text6(page?.type))) return;
    const path = text6(page?.path);
    if (!path) return;
    count += 1;
    if (routes.length < 6 && !routes.includes(path)) routes.push(path);
  });
  return { pageRoutes: routes, pageCount: count };
}
function pageRouteOf(pageTypes = []) {
  const patterns = [...new Set((Array.isArray(pageTypes) ? pageTypes : []).map(routePatternOf))].filter(
    Boolean
  );
  if (!patterns.length) return "";
  if (patterns.length <= 2) return patterns.join(" \xB7 ");
  return `${patterns[0]} \u0442\u0430 \u0449\u0435 ${patterns.length - 1}`;
}
function withSizeLabels(slot, size) {
  const boxes = displaySizes(size);
  slot.size = size;
  slot.sizes = boxes;
  slot.sizeDesktop = sizeLabel(boxes.desktop);
  slot.sizeTablet = sizeLabel(boxes.tablet);
  slot.sizeMobile = mobileSizeLabel(slot);
  slot.sizeMobileHint = mobileSizeHint(slot);
  slot.sourceSize = sizeLabel({ width: size.width, height: size.height });
  slot.proportionLabel = size.proportion;
  slot.deviceSupport = deviceSupportLabel(slot);
  slot.pageTypeLabel = slotPageTypeLabel(slot.pageType);
  slot.pageLabel = slotPageTypesText(slot.pageTypes);
  return slot;
}
function slotFromTemplate(template, row, pages) {
  const stored = Boolean(row);
  const name = text6(row?.name) || text6(row?.label) || template.name;
  const status = statusOf(row, true);
  const devices = devicesOf(row, {
    desktop: true,
    mobile: template.mobile !== false
  });
  const sortOrder = Number(row?.sortOrder);
  const pageTypes = [...template.pageTypes];
  const { pageRoutes, pageCount } = pagesOf(pageTypes, pages);
  const size = resolveSlotSize(row, template);
  const slot = {
    id: text6(row?.id) || template.key,
    key: template.key,
    name,
    // The legacy field the storefront and the older panels read (`label`).
    label: name,
    description: text6(row?.description) || template.description,
    pageType: pageTypes[0],
    pageTypes,
    pageKey: pageTypes[0],
    pageRoute: pageRouteOf(pageTypes),
    pageRoutes,
    pageCount,
    placement: template.placement,
    position: template.position,
    positionLabel: slotPositionLabel(template.position),
    // The picture's own size and the three display caps.
    width: size.width,
    height: size.height,
    maxWidth: size.maxWidth,
    tabletMaxWidth: size.tabletMaxWidth,
    mobileMaxWidth: size.mobileMaxWidth,
    maxHeight: size.maxHeight,
    fitMode: size.fitMode,
    fitModeLabel: fitModeLabel(size.fitMode),
    containerWidth: size.containerWidth,
    // The proportion in the three forms the app needs (see bannerSize.js).
    ratio: size.ratio,
    ratioCss: size.ratioCss,
    proportion: size.proportion,
    customSize: size.custom,
    // The room the layout reserved for the band's floor height.
    minHeight: template.minHeight,
    deviceDesktop: devices.desktop,
    deviceMobile: devices.mobile,
    devices: [devices.desktop ? "desktop" : "", devices.mobile ? "mobile" : ""].filter(Boolean),
    status,
    statusLabel: slotStatusLabel(status),
    // `visible` mirrors the status for every screen that already reads it.
    visible: status === "active",
    sortOrder: Number.isFinite(sortOrder) ? sortOrder : template.sortOrder,
    isSystem: true,
    stored,
    orphan: false,
    createdAt: text6(row?.createdAt),
    updatedAt: text6(row?.updatedAt)
  };
  return withSizeLabels(slot, size);
}
function slotFromRow(row) {
  const key = text6(row?.key) || text6(row?.id);
  const pageType = text6(row?.pageType) || text6(row?.placement) || "global";
  const status = statusOf(row, false);
  const devices = devicesOf(row, { desktop: true, mobile: true });
  const size = resolveSlotSize(row, {
    maxWidth: Number(row?.maxWidth) || 1240,
    ratio: text6(row?.ratio) || "8/1"
  });
  const slot = {
    id: text6(row?.id) || key,
    key,
    name: text6(row?.name) || text6(row?.label) || key,
    label: text6(row?.label) || text6(row?.name) || key,
    description: text6(row?.description),
    pageType,
    pageTypes: [pageType],
    pageKey: pageType,
    pageRoute: text6(row?.pageRoute) || routePatternOf(pageType),
    pageRoutes: [],
    pageCount: 0,
    placement: text6(row?.placement) || pageType,
    position: text6(row?.position),
    positionLabel: slotPositionLabel(row?.position),
    width: size.width,
    height: size.height,
    maxWidth: size.maxWidth,
    tabletMaxWidth: size.tabletMaxWidth,
    mobileMaxWidth: size.mobileMaxWidth,
    maxHeight: size.maxHeight,
    fitMode: size.fitMode,
    fitModeLabel: fitModeLabel(size.fitMode),
    containerWidth: size.containerWidth,
    ratio: size.ratio,
    ratioCss: size.ratioCss,
    proportion: size.proportion,
    customSize: size.custom,
    minHeight: Number(row?.minHeight) || 0,
    deviceDesktop: devices.desktop,
    deviceMobile: devices.mobile,
    devices: [devices.desktop ? "desktop" : "", devices.mobile ? "mobile" : ""].filter(Boolean),
    status,
    statusLabel: slotStatusLabel(status),
    visible: status === "active",
    sortOrder: Number(row?.sortOrder) || 999,
    isSystem: false,
    stored: true,
    // The page that reserved this strip is gone. The history is not.
    orphan: true,
    createdAt: text6(row?.createdAt),
    updatedAt: text6(row?.updatedAt)
  };
  return withSizeLabels(slot, size);
}
function slotPageTypesText(pageTypes = []) {
  return (Array.isArray(pageTypes) ? pageTypes : []).map(slotPageTypeLabel).join(" \xB7 ");
}
function buildAdSlotRegistry({ rows = [], pages = [] } = {}) {
  const stored = (Array.isArray(rows) ? rows : []).filter((row) => row && (row.key || row.id));
  const byKey = /* @__PURE__ */ new Map();
  stored.forEach((row) => {
    const key = text6(row?.key) || text6(row?.id);
    if (key && !byKey.has(key)) byKey.set(key, row);
  });
  const slots = SLOT_TEMPLATES.map(
    (template) => slotFromTemplate(template, byKey.get(template.key) || null, pages)
  );
  stored.forEach((row) => {
    const key = text6(row?.key) || text6(row?.id);
    if (!key || TEMPLATE_BY_KEY[key]) return;
    slots.push(slotFromRow(row));
  });
  const sorted = slots.sort(
    (a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || a.key.localeCompare(b.key)
  );
  return {
    slots: sorted,
    summary: slotRegistrySummary(sorted),
    sources: {
      templates: SLOT_TEMPLATES.length,
      rows: stored.length,
      stored: sorted.filter((slot) => slot.stored).length,
      orphan: sorted.filter((slot) => slot.orphan).length
    },
    generatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
var memo2 = null;
function defaultSlotRegistry() {
  if (!memo2) memo2 = buildAdSlotRegistry();
  return memo2;
}
function adSlotByKey(slots, key) {
  const wanted = text6(key);
  if (!wanted) return null;
  return (Array.isArray(slots) ? slots : []).find((slot) => slot.key === wanted) || null;
}
function slotRegistrySummary(slots = []) {
  const rows = Array.isArray(slots) ? slots : [];
  const count = (predicate) => rows.filter(predicate).length;
  return {
    total: rows.length,
    active: count((slot) => slot.status === "active"),
    disabled: count((slot) => slot.status === "disabled"),
    desktopOnly: count((slot) => slot.deviceDesktop && !slot.deviceMobile),
    mobileReady: count((slot) => slot.deviceMobile),
    orphan: count((slot) => slot.orphan),
    pageTypes: new Set(rows.map((slot) => slot.pageType).filter(Boolean)).size,
    // How many places carry a real measured size, and how many of those the
    // owner has already changed from the room the layout reserves.
    sized: count((slot) => Number(slot.width) > 0 && Number(slot.height) > 0),
    customSize: count((slot) => slot.customSize === true)
  };
}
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
var text7 = (value) => value == null ? "" : String(value).trim();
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
  const startsAt = text7(row?.startsAt);
  const endsAt = text7(row?.endsAt);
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
  const window2 = bannerWindow(source);
  if (!window2.hasStart && !window2.hasEnd) return source;
  const next = { ...source };
  if (window2.startsAt && !CARRIES_ZONE.test(window2.startsAt) && window2.hasStart) {
    next.startsAt = new Date(window2.startMs).toISOString();
  }
  if (window2.endsAt && !CARRIES_ZONE.test(window2.endsAt) && window2.hasEnd) {
    next.endsAt = new Date(window2.endMs).toISOString();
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
    orderId: text7(order.id),
    orderNumber: text7(order.orderNumber || order.number),
    paid: verdict.state === "paid",
    startMs: Number.isFinite(startMs) ? startMs : NaN,
    endMs: Number.isFinite(endMs) ? endMs : NaN
  };
}
function effectiveBannerWindow(window2, paid = null) {
  const strict = paid && paid.paid === true ? paid : null;
  const startCandidates = [window2.hasStart ? window2.startMs : NaN, strict && Number.isFinite(strict.startMs) ? strict.startMs : NaN].filter((ms) => Number.isFinite(ms));
  const endCandidates = [window2.hasEnd ? window2.endMs : NaN, strict && Number.isFinite(strict.endMs) ? strict.endMs : NaN].filter((ms) => Number.isFinite(ms));
  const startMs = startCandidates.length ? Math.max(...startCandidates) : NaN;
  const endMs = endCandidates.length ? Math.min(...endCandidates) : NaN;
  const clampedByPaid = Boolean(strict) && (Number.isFinite(strict.endMs) && window2.hasEnd && strict.endMs < window2.endMs || !window2.hasEnd && Number.isFinite(strict.endMs));
  const clampedStartByPaid = Boolean(strict) && (Number.isFinite(strict.startMs) && window2.hasStart && strict.startMs > window2.startMs || !window2.hasStart && Number.isFinite(strict.startMs));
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
    orderId: text7(stamped.orderId),
    orderNumber: text7(stamped.orderNumber),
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
function bannerLifecycle(row = {}, options = {}) {
  const source = row && typeof row === "object" ? row : {};
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const archived = bannerIsArchived(source);
  const intent = bannerIntent(source);
  const window2 = bannerWindow(source);
  const normalized = withKyivWindow(source);
  const paid = paidWindowOf(source, options);
  const effective = effectiveBannerWindow(window2, paid);
  const status = statusOverWindow({ archived, intent, effective, now });
  const rowStatus = archived ? ARCHIVED_STATUS : bannerStatus(normalized, now);
  const stored = source.lifecycle && typeof source.lifecycle === "object" ? source.lifecycle : {};
  const payment = bannerPaymentVerdict(source, {
    orders: options.orders || [],
    adOrders: options.adOrders || []
  });
  const activatedFor = text7(stored.activatedFor);
  const completedFor = text7(stored.completedFor);
  const expiredFor = text7(source.expiredFor);
  const legacyCompleted = !completedFor && source.expiredRecorded === true && (expiredFor ? expiredFor === effective.endKey : effective.hasEnd && now > effective.endMs);
  const activated = Boolean(activatedFor) && activatedFor === effective.startKey;
  const completed = Boolean(completedFor) && completedFor === effective.endKey || legacyCompleted;
  const next = nextTransitionOf({ status, window: window2, effective, now });
  return {
    id: text7(source.id),
    now,
    timezone: BANNER_LIFECYCLE_TIMEZONE,
    archived,
    intent,
    status,
    rowStatus,
    statusLabel: bannerStatusLabel(status),
    schedule: scheduleLabel(source),
    window: window2,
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
      action: text7(stored.lastTransitionAction),
      at: text7(stored.lastTransitionAt),
      source: text7(stored.derivationSource)
    },
    activatedAt: text7(stored.activatedAt),
    completedAt: text7(stored.completedAt),
    // A banner the clock can move on its own: published, not archived, with a
    // readable window. Everything else is the owner's decision to make.
    automatic: !archived && intent === BANNER_INTENT.PUBLISHED && !window2.broken && !window2.inverted
  };
}
function nextTransitionOf({ status, window: window2, effective, now }) {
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

// src/lib/bannerFit.js
var text8 = (value) => value == null ? "" : String(value).trim();
var int = (value) => Math.max(0, Math.round(Number(value) || 0));
var px = (value) => `${Math.max(1, Math.round(Number(value) || 0))}px`;
var AD_CAP_CLASS = "w-full max-w-(--ad-w-mobile) md:max-w-(--ad-w-tablet) lg:max-w-(--ad-w-desktop)";
var AD_FRAME_CLASS = "group relative mx-auto block max-w-full overflow-hidden rounded-xl border border-line bg-surface transition-colors duration-200 hover:border-gold/50";
var AD_IMAGE_CLASS = "mx-auto block h-full w-full max-w-full object-contain";
var AD_CARD_IMAGE_CLASS = "mx-auto block h-auto w-full max-w-full object-contain";
var AD_STRIP_CLASS = "ad-strip";
function carriesSize(source) {
  if (!source || typeof source !== "object") return false;
  const nested = source.size && typeof source.size === "object" ? source.size : {};
  if (source.sizes) return true;
  if (text8(source.ratio || nested.ratio).includes("/")) return true;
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
    fitMode: text8(size.fitMode) || "contain",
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
function pictureFit(place, file = null) {
  const naturalWidth = int(file?.width ?? file?.imageWidth);
  const naturalHeight = int(file?.height ?? file?.imageHeight);
  const known = naturalWidth > 0 && naturalHeight > 0;
  const natural = { width: naturalWidth, height: naturalHeight, known };
  const frames = {};
  DEVICE_KEYS.forEach((device) => {
    const box = place?.boxes?.[device];
    if (!box) {
      frames[device] = null;
      return;
    }
    const boxWidth = int(box.width);
    const boxHeight = int(box.height);
    const ceiling = known ? Math.min(boxWidth, naturalWidth) : boxWidth;
    const frame = { width: ceiling, height: boxHeight };
    const inside = containBox(frame, natural);
    const centring = Math.max(0, Math.round((boxWidth - ceiling) / 2));
    const pictureWidth = inside?.width || ceiling;
    const pictureHeight = inside?.height || boxHeight;
    frames[device] = {
      device,
      box: { width: boxWidth, height: boxHeight },
      frame,
      picture: { width: pictureWidth, height: pictureHeight },
      bandWidth: (inside?.bandWidth || 0) + centring,
      bandHeight: inside?.bandHeight || 0,
      share: boxWidth ? Math.min(1, pictureWidth / boxWidth) : 1,
      pictureKnown: Boolean(inside?.known),
      maxWidth: ceiling,
      // Never true for a sane record: the ceiling above already stops the
      // browser from enlarging a file past its own pixels.
      upscaled: known ? pictureWidth > naturalWidth + 1 : false
    };
  });
  return { natural, known, frames };
}
function bannerFit({ slot = null, banner = null, image = null } = {}) {
  const place = placeFit(slot);
  const file = image || (banner ? { width: banner.imageWidth ?? banner.width, height: banner.imageHeight ?? banner.height } : null);
  const picture = pictureFit(place, file);
  const background = text8(banner?.avgColor);
  const imageStyle = picture.known ? { maxWidth: `${picture.natural.width}px`, backgroundColor: background || void 0 } : background ? { backgroundColor: background } : void 0;
  return {
    known: place.known,
    place,
    picture,
    size: place.size,
    label: place.label,
    proportion: place.proportion,
    aspectRatio: place.aspectRatio,
    intrinsic: place.intrinsic,
    boxes: place.boxes,
    caps: place.caps,
    styles: { ...place.styles, image: imageStyle }
  };
}

// src/lib/adSlotMount.js
var text9 = (value) => value == null ? "" : String(value).trim();
var AD_MOUNT_LABEL = "\u0420\u0435\u043A\u043B\u0430\u043C\u0430";
function slotIsOpen(slot) {
  if (!slot) return false;
  if (slot.orphan) return false;
  if (text9(slot.status) !== "active") return false;
  if (slot.deviceDesktop === false && slot.deviceMobile === false) return false;
  return true;
}
function slotVisibilityClass(slot) {
  const desktop = slot?.deviceDesktop !== false;
  const mobile = slot?.deviceMobile !== false;
  if (desktop && mobile) return "";
  if (desktop) return "hidden md:block";
  if (mobile) return "md:hidden";
  return "hidden";
}
function bannerCaption(banner) {
  return text9(banner?.title);
}

// src/lib/bannerVisibility.js
var text10 = (value) => value == null ? "" : String(value).trim();
function normalizeTarget(target = {}) {
  const source = target && typeof target === "object" ? target : {};
  const path = text10(source.path || source.url || source.location);
  const pageId = text10(source.pageId || source.page);
  const pageType = text10(source.pageType);
  return {
    pageId,
    pageType,
    path,
    // Did the CALLER name the page? A type filled in later by `inferPageType()`
    // is evidence about the address, not the visitor's own page id — so it may
    // not switch off the address comparison below. An object that already went
    // through this function keeps its own answer.
    named: typeof source.named === "boolean" ? source.named : Boolean(pageId || pageType)
  };
}
var cleanBase = (value) => text10(value).replace(/\/+$/, "") || "/";
function pageAddressWithin(pagePath, visitorPath) {
  const [pageBase, pageQuery = ""] = text10(pagePath).split("?");
  const [visitBase, visitQuery = ""] = text10(visitorPath).split("?");
  if (!text10(pagePath) || !text10(visitorPath)) return false;
  if (cleanBase(pageBase) !== cleanBase(visitBase)) return false;
  const wanted = [...new URLSearchParams(pageQuery)].filter(([key]) => key);
  const given = new URLSearchParams(visitQuery);
  if (!wanted.length) return [...given.keys()].length === 0;
  return wanted.every(([key, value]) => given.get(key) === value);
}
function bannerBelongsToPage(row = {}, target = {}) {
  const page = normalizeTarget(target);
  if (bannerMatchesPage(row, page)) return true;
  if (page.named) return false;
  return pageAddressWithin(row?.pagePath, page.path);
}
var PUBLIC_BANNER_REFUSALS = {
  archived: "\u0411\u0430\u043D\u0435\u0440 \u0432 \u0430\u0440\u0445\u0456\u0432\u0456 \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0432\u0456\u043D \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F.",
  draft: "\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u043C\u043E: \u0431\u0430\u043D\u0435\u0440 \u0449\u0435 \u043D\u0435 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u043E.",
  ready: "\u0411\u0430\u043D\u0435\u0440 \u0433\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457, \u0430\u043B\u0435 \u043D\u0435 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u0438\u0439 \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u0449\u0435 \u043D\u0435\u043C\u0430\u0454.",
  paused: "\u041F\u043E\u043A\u0430\u0437 \u043F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E \u0432\u043B\u0430\u0441\u043D\u0438\u043A\u043E\u043C.",
  unpublished: "\u0411\u0430\u043D\u0435\u0440 \u0437\u043D\u044F\u0442\u043E \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457.",
  scheduled: "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u0449\u0435 \u043D\u0435 \u043F\u043E\u0447\u0430\u0432\u0441\u044F.",
  expired: "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u0432\u0436\u0435 \u043C\u0438\u043D\u0443\u0432.",
  "paid-window": "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u0432\u0438\u0447\u0435\u0440\u043F\u0430\u043D\u043E \u2014 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u0432\u0438\u0445\u043E\u0434\u0438\u0442\u044C \u0437\u0430 \u0439\u043E\u0433\u043E \u043C\u0435\u0436\u0456.",
  "no-image": "\u0423 \u0431\u0430\u043D\u0435\u0440\u0456 \u043D\u0435\u043C\u0430\u0454 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u2014 \u043F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u0442\u0438 \u043D\u0456\u0447\u043E\u0433\u043E.",
  // The picture has an address the site serves, but the bytes are gone: a broken
  // frame between two rows of goods is not something a visitor should meet.
  "image-missing": "\u0424\u0430\u0439\u043B \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0432\u0456\u0434\u0441\u0443\u0442\u043D\u0456\u0439 \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0456 \u2014 \u043F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u0442\u0438 \u043D\u0456\u0447\u043E\u0433\u043E.",
  "no-page": "\u0411\u0430\u043D\u0435\u0440 \u043D\u0435 \u043F\u0440\u0438\u0432\u2019\u044F\u0437\u0430\u043D\u0438\u0439 \u0434\u043E \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0441\u0430\u0439\u0442\u0443 \u2014 \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0439\u043E\u0433\u043E \u043D\u0456\u0434\u0435.",
  "unknown-page": "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0438, \u0434\u043B\u044F \u044F\u043A\u043E\u0457 \u043A\u0443\u043F\u043B\u0435\u043D\u043E \u0431\u0430\u043D\u0435\u0440, \u0431\u0456\u043B\u044C\u0448\u0435 \u043D\u0435\u043C\u0430\u0454 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456.",
  "other-page": "\u0411\u0430\u043D\u0435\u0440 \u043A\u0443\u043F\u043B\u0435\u043D\u043E \u0434\u043B\u044F \u0456\u043D\u0448\u043E\u0457 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438.",
  "unknown-slot": "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u0437 \u0442\u0430\u043A\u0438\u043C \u043A\u043B\u044E\u0447\u0435\u043C \u043D\u0435\u043C\u0430\u0454 \u0432 \u0440\u0435\u0454\u0441\u0442\u0440\u0456 \u043C\u0456\u0441\u0446\u044C.",
  "other-slot-page": "\u0426\u0435 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435 \u043D\u0435 \u0441\u0442\u043E\u0457\u0442\u044C \u043D\u0430 \u0446\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456.",
  "slot-closed": "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0435 \u0432 \u043F\u0430\u043D\u0435\u043B\u0456.",
  payment: "\u041E\u043F\u043B\u0430\u0442\u0443 \u043D\u0435 \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043E.",
  // The readiness gate of part 7.1, asked again at the moment of drawing. Each
  // sentence names the fact, and the gate's own message (handed through as
  // `label`) says what to fix and where the fix lives.
  "bad-link": "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440\u0430 \u043D\u0435\u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0435 \u2014 \u0440\u0435\u043A\u043B\u0430\u043C\u0430 \u0431\u0435\u0437 \u0440\u043E\u0431\u043E\u0447\u043E\u0433\u043E \u043F\u0435\u0440\u0435\u0445\u043E\u0434\u0443 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F.",
  "size-unset": "\u0414\u043B\u044F \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u043E \u0440\u043E\u0437\u043C\u0456\u0440 \u2014 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043C\u0430\u0454 \u0434\u0435 \u0441\u0442\u043E\u044F\u0442\u0438.",
  "no-price": "\u0412\u0430\u0440\u0442\u0456\u0441\u0442\u044C \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u043D\u0435 \u0437\u0430\u0444\u0456\u043A\u0441\u043E\u0432\u0430\u043D\u0430 \u2014 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043F\u0440\u043E\u0439\u0448\u043E\u0432 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u043A\u0443 \u0433\u043E\u0442\u043E\u0432\u043D\u043E\u0441\u0442\u0456.",
  "not-ready": "\u0411\u0430\u043D\u0435\u0440 \u043D\u0435 \u043F\u0440\u043E\u0439\u0448\u043E\u0432 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u043A\u0443 \u0433\u043E\u0442\u043E\u0432\u043D\u043E\u0441\u0442\u0456 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457.",
  // Two banners in one place: the place draws the first in the owner's order and
  // the second waits. There is no rotation system in this project, and none is
  // invented here — the waiting banner says exactly that.
  queued: "\u0423 \u0446\u044C\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u0432\u0436\u0435 \u0441\u0442\u043E\u0457\u0442\u044C \u0456\u043D\u0448\u0438\u0439 \u0431\u0430\u043D\u0435\u0440 \u2014 \u0446\u0435\u0439 \u043F\u043E\u043A\u0430\u0436\u0435\u0442\u044C\u0441\u044F, \u043A\u043E\u043B\u0438 \u0442\u043E\u0439 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C\u0441\u044F."
};
var STATUS_REFUSAL = {
  [BANNER_STATUS.DRAFT]: "draft",
  [BANNER_STATUS.READY]: "ready",
  [BANNER_STATUS.PAUSED]: "paused",
  [BANNER_STATUS.UNPUBLISHED]: "unpublished",
  [BANNER_STATUS.SCHEDULED]: "scheduled",
  [BANNER_STATUS.EXPIRED]: "expired"
};
function publicSlotBanner(row = {}, slot = null, options = {}) {
  const thin = publicBanner(row);
  const size = slotSizeOf(slot);
  const sizes = displaySizes(size);
  const { now = Date.now(), orders = [], adOrders = [] } = options || {};
  const lifecycle = bannerLifecycle(row, { now, orders, adOrders });
  const { effective } = lifecycle;
  return {
    ...thin,
    // The place's own size — what the frame is proportioned by. The creative's
    // own pixels stay beside it (`imageWidth`/`imageHeight`), so a renderer can
    // put `width`/`height` on the <img> without ever stretching the file.
    width: size.width,
    height: size.height,
    sizes,
    // «Кросівки» — the picture's alt text; the place name is the fallback.
    alt: text10(thin.title) || text10(slot?.name) || "\u0420\u0435\u043A\u043B\u0430\u043C\u0430",
    external: /^(https?:)?\/\//i.test(text10(thin.href)),
    // THE PAID WINDOW, IN THE VISITOR'S COPY OF THE ADVERT — and nowhere else
    // is it needed: the page draws the banner the server approved and re-checks
    // only ONE thing on its own, the clock. Without these two instants a tab
    // left open overnight would keep an advert that ended at midnight until the
    // visitor reloaded, and the queued banner behind it could not take its turn
    // without asking the server at the right second. They are the advert's own
    // running hours — not the order, not the price, not the owner's note.
    startsAt: effective.hasStart ? new Date(effective.startMs).toISOString() : "",
    endsAt: effective.hasEnd ? new Date(effective.endMs).toISOString() : ""
  };
}
function browserPublicBannerVerdict(row = {}, options = {}) {
  const banner = row && typeof row === "object" ? row : {};
  const { slot = null, target = null, now = Date.now() } = options || {};
  const lifecycle = bannerLifecycle(banner, { now });
  const refuse = (reason) => ({
    visible: false,
    reason,
    label: PUBLIC_BANNER_REFUSALS[reason] || "\u0411\u0430\u043D\u0435\u0440 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F.",
    payment: lifecycle.payment,
    status: lifecycle.status
  });
  if (lifecycle.archived) return refuse("archived");
  if (lifecycle.status !== BANNER_STATUS.ACTIVE) {
    const paidEnded = lifecycle.status === BANNER_STATUS.EXPIRED && lifecycle.effective.clampedByPaid;
    return refuse(paidEnded ? "paid-window" : STATUS_REFUSAL[lifecycle.status] || "draft");
  }
  if (!text10(banner.imageUrl)) return refuse("no-image");
  if (target && !bannerBelongsToPage(banner, target)) return refuse("other-page");
  if (lifecycle.payment.blocked) return refuse("payment");
  const key = text10(banner.slotKey || banner.slot);
  if (!key || !AD_SLOT_KEYS.includes(key)) return refuse("unknown-slot");
  if (slot) {
    if (target && !slotServesPage(slot, normalizeTarget(target))) return refuse("other-slot-page");
    if (!slotIsOpen(slot)) return refuse("slot-closed");
  }
  return { visible: true, reason: "", label: "", payment: lifecycle.payment, status: lifecycle.status };
}

// src/data/adSlots.js
var AD_SLOTS_COLLECTION = "adSlots";
var AD_SLOTS = defaultSlotRegistry().slots;
var str = (value, fallback = "") => value == null ? fallback : String(value).trim() || fallback;
var bool = (value, fallback) => {
  if (value === true || value === "true" || value === 1 || value === "1") return true;
  if (value === false || value === "false" || value === 0 || value === "0") return false;
  return fallback;
};
function normalizeAdSlot(raw = {}, fallback = {}) {
  const record = raw || {};
  const key = str(record.key, str(fallback.key));
  if (!key) return null;
  const base = (fallback.key === key ? fallback : null) || adSlotByKey(AD_SLOTS, key) || SLOT_TEMPLATES.find((slot) => slot.key === key) || {};
  const status = str(record.status);
  const visible = record.visible !== void 0 && record.visible !== null && record.visible !== "" ? bool(record.visible, true) : status ? status !== "disabled" : bool(base.visible, true);
  const order = Number(record.sortOrder);
  return {
    ...base,
    key,
    id: record.id != null && record.id !== "" ? String(record.id) : str(base.id, key),
    name: str(record.name, str(record.label, str(base.name, key))),
    label: str(record.label, str(base.label, key)),
    description: str(record.description, str(base.description)),
    placement: str(record.placement, str(base.placement, "home")),
    maxWidth: Number(base.maxWidth) || 1240,
    ratio: str(base.ratio, "6/1"),
    minHeight: Number(base.minHeight) || 64,
    visible,
    status: visible ? "active" : "disabled",
    sortOrder: Number.isFinite(order) ? order : Number(base.sortOrder) || 0
  };
}
var AD_SLOT_DEFAULTS = SLOT_TEMPLATES.map((template) => {
  const slot = adSlotByKey(AD_SLOTS, template.key);
  return slot || normalizeAdSlot({ ...template, key: template.key });
});

// src/hooks/useAdSlotBanners.js
var TICK_MS2 = 60 * 1e3;
var STALE_AFTER_MS = 60 * 1e3;
var NAVIGATION_STALE_MS = 20 * 1e3;
var text11 = (value) => value == null ? "" : String(value).trim();
var emptyValue = (address = "") => ({
  source: "none",
  address,
  page: null,
  slots: [],
  banners: {},
  rows: []
});
var cache = null;
var pending2 = null;
var listeners = /* @__PURE__ */ new Set();
function addressNow2() {
  if (typeof window === "undefined" || !window?.location) return "";
  const { pathname = "/", search = "" } = window.location;
  return `${pathname}${search}`;
}
function targetOf(address) {
  if (!address) return null;
  return pageTargetOf(address) || null;
}
function fallbackAnswer(rows, slotRows, target, address) {
  const slots = buildAdSlotRegistry({ rows: Array.isArray(slotRows) ? slotRows : [] }).slots;
  const now = Date.now();
  const banners = {};
  const ordered = (Array.isArray(rows) ? rows : []).filter((row) => row && typeof row === "object").sort(
    (a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || String(a.id || "").localeCompare(String(b.id || ""))
  );
  ordered.forEach((row) => {
    const key = text11(row.slotKey || row.slot);
    if (!key || banners[key]) return;
    const slot = slots.find((candidate) => candidate.key === key) || null;
    const verdict = browserPublicBannerVerdict(row, { slot, target, now });
    if (!verdict.visible) return;
    banners[key] = publicSlotBanner(row, slot, { now });
  });
  return {
    source: "browser",
    address,
    page: target,
    slots,
    banners,
    rows: []
  };
}
async function readAddress(address) {
  const target = targetOf(address);
  const answer = await fetchPublicBanners({
    path: address,
    pageId: target?.pageId || "",
    pageType: target?.pageType || ""
  });
  if (answer) {
    return {
      source: "server",
      address,
      page: answer.page,
      slots: answer.slots,
      banners: answer.banners,
      rows: []
    };
  }
  const [rows, slotRows] = await Promise.all([
    list(AD_BANNERS_COLLECTION).catch(() => []),
    list(AD_SLOTS_COLLECTION).catch(() => [])
  ]);
  return fallbackAnswer(rows, slotRows, target, address);
}
function publish(value) {
  cache = { address: value.address, at: Date.now(), value };
  listeners.forEach((notify) => {
    try {
      notify(value);
    } catch {
    }
  });
}
function startRead(address) {
  pending2 = {
    address,
    promise: readAddress(address).then((value) => {
      publish(value);
      pending2 = null;
      return value;
    }).catch((error) => {
      pending2 = null;
      throw error;
    })
  };
  return pending2.promise;
}
function load2(address = addressNow2()) {
  if (cache && cache.address === address) return Promise.resolve(cache.value);
  if (pending2 && pending2.address === address) return pending2.promise;
  return startRead(address);
}
function refreshAdSlotBanners() {
  const address = addressNow2();
  if (pending2 && pending2.address === address) return pending2.promise;
  return startRead(address);
}
var ticks = /* @__PURE__ */ new Set();
var ticker = null;
function subscribeToClock(callback) {
  ticks.add(callback);
  if (!ticker) {
    ticker = setInterval(() => {
      const now = Date.now();
      ticks.forEach((fn) => fn(now));
    }, TICK_MS2);
  }
  return () => {
    ticks.delete(callback);
    if (!ticks.size && ticker) {
      clearInterval(ticker);
      ticker = null;
    }
  };
}
function nextWindowBoundary(rows = [], now = Date.now()) {
  let best = 0;
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    const start = parseMoment(row?.startsAt);
    const end = parseMoment(row?.endsAt, { end: true });
    [start, end + 1].forEach((ms) => {
      if (!Number.isFinite(ms) || ms <= now) return;
      if (!best || ms < best) best = ms;
    });
  });
  return best;
}
function useAdSlotBanners() {
  const address = addressNow2();
  const [data, setData] = useState2(
    () => cache && cache.address === addressNow2() ? cache.value : null
  );
  const [now, setNow] = useState2(() => Date.now());
  const target = useMemo2(() => targetOf(address), [address]);
  const value = data && data.address === address ? data : null;
  useEffect2(() => {
    if (!address) return void 0;
    const held = cache && cache.address === address ? cache.value : null;
    if (held) {
      if (data !== held) setData(held);
      return void 0;
    }
    let alive = true;
    load2(address).then((next) => {
      if (alive) setData(next);
    }).catch(() => {
      if (alive) setData(emptyValue(address));
    });
    return () => {
      alive = false;
    };
  }, [address]);
  useEffect2(() => {
    listeners.add(setData);
    return () => {
      listeners.delete(setData);
    };
  }, []);
  useEffect2(() => {
    if (!address || !cache || cache.address !== address) return;
    if (Date.now() - cache.at < NAVIGATION_STALE_MS) return;
    refreshAdSlotBanners().catch(() => {
    });
  }, [address]);
  useEffect2(() => {
    if (typeof document === "undefined") return void 0;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      setNow(Date.now());
      if (!cache || !address || cache.address !== address) return;
      if (Date.now() - cache.at < STALE_AFTER_MS) return;
      refreshAdSlotBanners().catch(() => {
      });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [address]);
  const watched = useMemo2(() => {
    if (!value) return [];
    return Object.values(value.banners);
  }, [value]);
  const hasBanners = watched.length > 0;
  useEffect2(() => {
    if (!hasBanners) return void 0;
    return subscribeToClock(setNow);
  }, [hasBanners]);
  const boundary = useMemo2(() => nextWindowBoundary(watched, now), [watched, now]);
  useEffect2(() => {
    if (!boundary) return void 0;
    const delay = Math.max(200, Math.min(boundary - Date.now() + 100, TICK_MS2));
    const id = setTimeout(() => {
      setNow(Date.now());
      if (value?.source === "server") refreshAdSlotBanners().catch(() => {
      });
    }, delay);
    return () => clearTimeout(id);
  }, [boundary, value]);
  const liveBySlot = useMemo2(() => {
    if (!value) return {};
    const byKey = {};
    Object.entries(value.banners).forEach(([key, banner]) => {
      if (!banner) return;
      if (text11(banner.slotKey) && text11(banner.slotKey) !== text11(key)) return;
      if (!text11(banner.imageUrl)) return;
      if (!isBannerLive(banner, now)) return;
      byKey[key] = banner;
    });
    return byKey;
  }, [value, now]);
  const slotFor = useCallback(
    (key) => {
      const wanted = text11(key);
      if (!wanted || !value) return null;
      return value.slots.find((slot) => slot.key === wanted) || null;
    },
    [value]
  );
  const bannerFor = useCallback(
    (key) => {
      const wanted = text11(key);
      if (!wanted || !value) return null;
      const banner = liveBySlot[wanted] || null;
      return banner && text11(banner.imageUrl) ? banner : null;
    },
    [liveBySlot]
  );
  const slots = useMemo2(() => value ? value.slots : [], [value]);
  return {
    slotFor,
    bannerFor,
    slots,
    page: value?.page || target,
    target,
    loading: !value
  };
}
function preloadAdSlotBanners(address = addressNow2()) {
  return load2(address);
}
function resetAdSlotBannerCache() {
  cache = null;
  pending2 = null;
}

// src/components/ads/BannerSlot.jsx
import { Link } from "react-router-dom";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
function BannerSlot({ banner, variant = "rail", slot = null }) {
  if (!banner) return null;
  if (!isBannerLive(banner)) return null;
  const isRail = variant === "rail";
  const linkUrl = String(banner.href || banner.linkUrl || "").trim();
  const external = isExternalLink(linkUrl);
  const hasLink = Boolean(linkUrl);
  if (!String(banner.imageUrl || "").trim()) return null;
  const naturalWidth = Math.round(Number(banner.imageWidth) || 0);
  const naturalHeight = Math.round(Number(banner.imageHeight) || 0);
  const place = slot && typeof slot === "object" ? slot : naturalWidth > 0 && naturalHeight > 0 ? { width: naturalWidth, height: naturalHeight } : null;
  const fit = place ? bannerFit({ slot: place, banner }) : null;
  const image = /* @__PURE__ */ jsx(
    "img",
    {
      src: banner.imageUrl,
      alt: banner.title || "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0439 \u0431\u0430\u043D\u0435\u0440",
      width: naturalWidth || void 0,
      height: naturalHeight || void 0,
      loading: "lazy",
      decoding: "async",
      style: fit?.styles.image || (banner.avgColor ? { backgroundColor: banner.avgColor } : void 0),
      className: `${AD_CARD_IMAGE_CLASS} transition-[filter,opacity] duration-300 group-hover:brightness-[1.03] ${isRail ? "max-h-96" : "max-h-56"}`
    }
  );
  const body = /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx("span", { className: "inline-block text-[10px] font-bold uppercase tracking-[0.22em] text-accent", children: "\u0420\u0435\u043A\u043B\u0430\u043C\u0430" }),
    isRail ? /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("div", { className: "mt-2 overflow-hidden rounded-xl border border-black/10 bg-white", children: image }),
      banner.title && /* @__PURE__ */ jsx("p", { className: "mt-3 text-sm leading-snug text-text group-hover:text-primary transition-colors duration-200", children: /* @__PURE__ */ jsx("span", { className: "bg-gradient-to-r from-accent to-accent bg-[length:0%_1px] bg-left-bottom bg-no-repeat transition-[background-size] duration-300 group-hover:bg-[length:100%_1px]", children: banner.title }) })
    ] }) : /* @__PURE__ */ jsxs("div", { className: "mt-3 flex flex-col gap-4 sm:flex-row sm:items-center", children: [
      /* @__PURE__ */ jsx("div", { className: "w-full shrink-0 overflow-hidden rounded-xl border border-black/10 bg-white sm:w-64 md:w-80", children: image }),
      /* @__PURE__ */ jsxs("div", { className: "min-w-0 flex-1", children: [
        banner.title && /* @__PURE__ */ jsx("p", { className: "font-serif text-lg md:text-2xl font-semibold leading-snug text-text group-hover:text-primary transition-colors duration-200", children: banner.title }),
        hasLink && /* @__PURE__ */ jsxs("span", { className: "mt-3 inline-flex items-center gap-2 text-sm font-semibold text-accent", children: [
          "\u041F\u0435\u0440\u0435\u0439\u0442\u0438",
          /* @__PURE__ */ jsxs(
            "svg",
            {
              width: "16",
              height: "16",
              viewBox: "0 0 24 24",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: "2",
              strokeLinecap: "round",
              strokeLinejoin: "round",
              className: "transition-transform duration-200 group-hover:translate-x-1",
              "aria-hidden": "true",
              children: [
                /* @__PURE__ */ jsx("line", { x1: "5", y1: "12", x2: "19", y2: "12" }),
                /* @__PURE__ */ jsx("polyline", { points: "12 5 19 12 12 19" })
              ]
            }
          )
        ] })
      ] })
    ] })
  ] });
  const frame = `group block max-w-full rounded-2xl border border-black/10 bg-surface/80 transition-all duration-300 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10 ${isRail ? "p-3" : "p-4 md:p-5"}`;
  const capStyle = fit?.styles?.caps;
  const wrapped = (card) => capStyle ? /* @__PURE__ */ jsx("div", { className: `${AD_STRIP_CLASS} mx-auto ${AD_CAP_CLASS}`, style: capStyle, children: card }) : card;
  if (!hasLink) {
    return wrapped(/* @__PURE__ */ jsx("div", { className: frame, children: body }));
  }
  if (external) {
    return wrapped(
      /* @__PURE__ */ jsx(
        "a",
        {
          href: linkUrl,
          target: "_blank",
          rel: "noopener noreferrer sponsored",
          className: frame,
          "aria-label": banner.title || "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F",
          children: body
        }
      )
    );
  }
  return wrapped(
    /* @__PURE__ */ jsx(Link, { to: linkUrl, className: frame, "aria-label": banner.title || "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F", children: body })
  );
}

// src/components/ads/AdSlotMount.jsx
import { useState as useState3 } from "react";
import { Link as Link2 } from "react-router-dom";

// src/lib/cn.js
function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

// src/components/ui/Container.jsx
import { jsx as jsx2 } from "react/jsx-runtime";
var WIDTH_CLASS = {
  page: "max-w-page",
  narrow: "max-w-narrow",
  wide: "max-w-wide"
};
var VARIANT_CLASS = {
  page: "",
  narrow: "page-col--narrow",
  wide: "page-col--wide"
};
function Container({
  as: Tag = "div",
  width = "page",
  className = "",
  children,
  ...rest
}) {
  return /* @__PURE__ */ jsx2(
    Tag,
    {
      className: cn(
        "page-col",
        VARIANT_CLASS[width] || VARIANT_CLASS.page,
        WIDTH_CLASS[width] || WIDTH_CLASS.page,
        className
      ),
      ...rest,
      children
    }
  );
}

// src/components/ads/AdSlotMount.jsx
import { Fragment as Fragment2, jsx as jsx3, jsxs as jsxs2 } from "react/jsx-runtime";
function SlotFrame({ banner, fit, caption, onBroken }) {
  const href = safeHref(banner.href);
  const external = isExternalHref(href);
  const body = /* @__PURE__ */ jsxs2(Fragment2, { children: [
    /* @__PURE__ */ jsx3("div", { className: "w-full overflow-hidden bg-bg", style: fit.styles.box, children: /* @__PURE__ */ jsx3(
      "img",
      {
        src: banner.imageUrl,
        alt: caption || "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0439 \u0431\u0430\u043D\u0435\u0440",
        width: fit.intrinsic.width,
        height: fit.intrinsic.height,
        loading: "lazy",
        decoding: "async",
        onError: onBroken,
        style: fit.styles.image,
        className: AD_IMAGE_CLASS
      }
    ) }),
    /* @__PURE__ */ jsx3("span", { className: "pointer-events-none absolute left-1.5 top-1.5 rounded bg-dark/70 px-1.5 py-0.5 font-sans text-[9px] font-bold uppercase tracking-[0.16em] text-white/85", children: AD_MOUNT_LABEL })
  ] });
  const frame = AD_FRAME_CLASS;
  const style = fit.styles.frame;
  if (!href) {
    return /* @__PURE__ */ jsx3("div", { className: frame, style, children: body });
  }
  if (external) {
    return /* @__PURE__ */ jsx3(
      "a",
      {
        href,
        target: "_blank",
        rel: "noopener noreferrer sponsored",
        className: frame,
        style,
        "aria-label": caption || "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F",
        children: body
      }
    );
  }
  return /* @__PURE__ */ jsx3(
    Link2,
    {
      to: href,
      className: frame,
      style,
      "aria-label": caption || "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F",
      children: body
    }
  );
}
function AdSlotMount({ slotKey, variant = "page", className = "" }) {
  const { slotFor, bannerFor } = useAdSlotBanners();
  const [broken, setBroken] = useState3(false);
  const slot = slotFor(slotKey);
  const banner = bannerFor(slotKey);
  if (!slotIsOpen(slot)) return null;
  if (!banner || broken) return null;
  const soldInto = String(banner.slotKey || "").trim();
  if (soldInto && soldInto !== String(slotKey || "").trim()) return null;
  const caption = bannerCaption(banner);
  const visibility = slotVisibilityClass(slot);
  const fit = bannerFit({ slot, banner });
  if (!fit.known) return null;
  const strip = /* @__PURE__ */ jsx3("div", { className: `${AD_STRIP_CLASS} mx-auto ${AD_CAP_CLASS}`, style: fit.styles.caps, children: /* @__PURE__ */ jsx3(SlotFrame, { banner, fit, caption, onBroken: () => setBroken(true) }) });
  if (variant === "grid") {
    return /* @__PURE__ */ jsx3("div", { className: `col-span-full min-w-0 ${visibility} ${className}`.trim(), children: strip });
  }
  if (variant === "inline") {
    return /* @__PURE__ */ jsx3("div", { className: `min-w-0 ${visibility} ${className}`.trim(), children: strip });
  }
  return /* @__PURE__ */ jsx3(
    "section",
    {
      "aria-label": AD_MOUNT_LABEL,
      className: `bg-bg pb-5 pt-1 sm:pb-6 ${visibility} ${className}`.trim(),
      children: /* @__PURE__ */ jsx3(Container, { children: strip })
    }
  );
}

// src/components/ads/SideBanners.jsx
import { jsx as jsx4, jsxs as jsxs3 } from "react/jsx-runtime";
var RAIL_SLOT = "sidebar";
function SideBanners() {
  const { groups } = useActiveBanners();
  const { bannerFor } = useAdSlotBanners();
  const railBanner = bannerFor(RAIL_SLOT);
  const left = groups.left;
  const right = groups.right;
  if (!left.length && !right.length && !railBanner) return null;
  const rail2 = (banners, side) => {
    const place = side === "right" && railBanner;
    if (!banners.length && !place) return null;
    return /* @__PURE__ */ jsx4(
      "div",
      {
        className: `pointer-events-auto absolute top-1/2 w-[132px] -translate-y-1/2 ${side === "left" ? "left-0.5" : "right-0.5"}`,
        children: /* @__PURE__ */ jsxs3("div", { className: "no-scrollbar max-h-[calc(100vh-5rem)] space-y-4 overflow-y-auto overflow-x-hidden px-1.5 pt-[22px]", children: [
          place ? /* @__PURE__ */ jsx4(AdSlotMount, { slotKey: "sidebar", variant: "inline", className: "mx-auto" }) : null,
          banners.map((banner) => /* @__PURE__ */ jsx4(
            "div",
            {
              className: `rail-hang ${side === "left" ? "rail-hang--left" : "rail-hang--right"}`,
              children: /* @__PURE__ */ jsx4(BannerSlot, { banner, variant: "rail" })
            },
            banner.id
          ))
        ] })
      }
    );
  };
  return /* @__PURE__ */ jsxs3("div", { className: "pointer-events-none fixed inset-0 z-30 hidden min-[1560px]:block", children: [
    rail2(left, "left"),
    rail2(right, "right")
  ] });
}

// src/components/ads/BottomBanner.jsx
import { jsx as jsx5 } from "react/jsx-runtime";
function BottomBanner() {
  const { groups } = useActiveBanners();
  const banners = groups.bottom;
  if (!banners.length) return null;
  return /* @__PURE__ */ jsx5("section", { "aria-label": "\u0420\u0435\u043A\u043B\u0430\u043C\u0430", className: "bg-bg", children: /* @__PURE__ */ jsx5("div", { className: "page-col pb-8 sm:pb-10", children: /* @__PURE__ */ jsx5("div", { className: "space-y-4", children: banners.map((banner) => /* @__PURE__ */ jsx5(BannerSlot, { banner, variant: "strip" }, banner.id)) }) }) });
}

// ../tmp/public-delivery-jQFUJ8/entry.jsx
registerSiteRoutes([
  { path: "/", page: { type: "home", name: "\u0413\u043E\u043B\u043E\u0432\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430" } },
  { path: "/catalog", page: { type: "catalog", name: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433", search: true } }
]);
function stand(path, search = "") {
  globalThis.window = { location: { pathname: path, search } };
}
function leave() {
  delete globalThis.window;
}
async function load3() {
  resetAdSlotBannerCache();
  await preloadAdSlotBanners();
}
async function refresh() {
  await refreshAdSlotBanners();
}
var wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element));
function rail() {
  return wrap(React.createElement(SideBanners));
}
function mount(slotKey, variant = "page") {
  return wrap(React.createElement(AdSlotMount, { slotKey, variant }));
}
function bottom() {
  return wrap(React.createElement(BottomBanner));
}
function legacyCard(banner) {
  return wrap(React.createElement(BannerSlot, { banner, variant: "rail" }));
}
export {
  bottom,
  leave,
  legacyCard,
  load3 as load,
  mount,
  rail,
  refresh,
  stand
};
